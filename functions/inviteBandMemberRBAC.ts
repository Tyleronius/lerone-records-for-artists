import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { email, bandId, instrumentRole, name, orgRole, bandRole } = await req.json();

    // Get the band first
    const band = await base44.asServiceRole.entities.Artist.get(bandId);
    if (!band) {
      return Response.json({ error: 'Band not found' }, { status: 404 });
    }

    // Check if user has admin role (built-in User.role)
    const isBuiltInAdmin = user.role === 'admin';

    // Check organization membership and role
    const orgMemberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
      user_id: user.id,
      status: 'active'
    });

    let canInvite = isBuiltInAdmin;
    let organizationId = band.organization_id;

    if (orgMemberships.length > 0) {
      const orgMembership = orgMemberships[0];
      if (!organizationId) organizationId = orgMembership.organization_id;
      const isOrgAdmin = ['Owner', 'Admin'].includes(orgMembership.org_role);
      
      if (isOrgAdmin) {
        canInvite = true;
      }
    }

    // Check if user is Band Manager for this specific band
    if (!canInvite) {
      const userBandMemberships = await base44.asServiceRole.entities.BandMembership.filter({
        user_id: user.id,
        band_id: bandId,
        status: 'active'
      });
      canInvite = userBandMemberships.some(bm => bm.band_role === 'Manager');
      if (userBandMemberships.length > 0 && !organizationId) {
        organizationId = userBandMemberships[0].organization_id;
      }
    }

    // If still no permission, check if band has no organization (legacy) - allow anyone to invite
    if (!canInvite && !band.organization_id) {
      canInvite = true;
      // Try to get any organization from user's memberships
      if (orgMemberships.length > 0) {
        organizationId = orgMemberships[0].organization_id;
      }
    }

    if (!canInvite) {
      return Response.json({ 
        error: 'Insufficient permissions to invite to this band',
        debug: {
          isBuiltInAdmin,
          hasOrgMembership: orgMemberships.length > 0,
          orgRole: orgMemberships[0]?.org_role,
          userId: user.id,
          bandId
        }
      }, { status: 403 });
    }

    if (!email || !bandId || !instrumentRole || !name) {
      return Response.json({ 
        error: 'Missing required fields: email, bandId, instrumentRole, name' 
      }, { status: 400 });
    }

    // Get organization if we have an ID
    let organization = null;
    if (organizationId) {
      organization = await base44.asServiceRole.entities.Organization.get(organizationId);
    }
    
    // If no organization, create a default one for legacy support
    if (!organization) {
      organization = { name: 'Default Organization', id: 'default' };
    }

    // Check if already exists
    const existingBandMembers = await base44.asServiceRole.entities.BandMembership.filter({
      band_id: bandId,
      email: email.toLowerCase()
    });

    if (existingBandMembers.length > 0) {
      return Response.json({ 
        error: 'This email is already a member of this band' 
      }, { status: 400 });
    }

    // Generate invite token
    const token = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    // Create BandMembership record
    const bandMembership = await base44.asServiceRole.entities.BandMembership.create({
      organization_id: organization.id,
      band_id: bandId,
      email: email.toLowerCase(),
      name,
      instrument_role: instrumentRole,
      band_role: bandRole || 'Member',
      status: 'pending'
    });

    // Create invite record
    const invite = await base44.asServiceRole.entities.Invite.create({
      email: email.toLowerCase(),
      invited_email: email.toLowerCase(),
      artist_id: bandId,
      inviter_id: user.id,
      inviter_name: user.full_name || user.email,
      role: instrumentRole,
      token,
      status: 'pending',
      expires_at: expiresAt.toISOString(),
      band_member_id: bandMembership.id
    });

    // Send invitation email using Brevo
    const brevoApiKey = Deno.env.get("BREVO_API_KEY");
    const defaultSenderEmail = Deno.env.get("DEFAULT_SENDER_EMAIL") || "noreply@leronerecords.com";
    const defaultSenderName = Deno.env.get("DEFAULT_SENDER_NAME") || "Lerone Records";

    try {
      const inviteLink = `https://artists.leronerecords.com/#/AcceptInvite?token=${token}`;
      
      const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #D4AF37 0%, #C9A66C 100%); padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { color: #000; margin: 0; font-size: 24px; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
    .button { display: inline-block; padding: 14px 32px; background: linear-gradient(135deg, #D4AF37 0%, #C9A66C 100%); color: #000; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 20px 0; }
    .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
    .info-box { background: #fff; border-left: 4px solid #D4AF37; padding: 15px; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🎵 You've Been Invited!</h1>
    </div>
    <div class="content">
      <p>Hi ${name},</p>
      <p><strong>${user.full_name || user.email}</strong> has invited you to join <strong>${band.stage_name}</strong> as a <strong>${instrumentRole}</strong> on ${organization.name}.</p>
      
      <div class="info-box">
        <strong>What happens next:</strong>
        <ul>
          <li>Click the button below to accept the invitation</li>
          <li>Sign up or log in to your account</li>
          <li>Start collaborating with the team immediately</li>
        </ul>
      </div>

      <center>
        <a href="${inviteLink}" class="button">Accept Invitation</a>
      </center>

      <p style="color: #666; font-size: 14px; margin-top: 30px;">
        This invitation expires in 7 days. If you didn't expect this invitation, you can safely ignore this email.
      </p>

      <p style="color: #999; font-size: 12px; margin-top: 20px;">
        Or copy and paste this link into your browser:<br>
        <a href="${inviteLink}" style="color: #D4AF37;">${inviteLink}</a>
      </p>
    </div>
    <div class="footer">
      <p>© 2025 ${organization.name}. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
      `;

      const textContent = `
You've Been Invited to Join ${band.stage_name}!

Hi ${name},

${user.full_name || user.email} has invited you to join ${band.stage_name} as a ${instrumentRole} on ${organization.name}.

Accept your invitation here: ${inviteLink}

This invitation expires in 7 days. If you didn't expect this invitation, you can safely ignore this email.

© 2025 ${organization.name}
      `;

      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: defaultSenderName, email: defaultSenderEmail },
          to: [{ email: email }],
          subject: `You've been invited to join ${band.stage_name}`,
          htmlContent: htmlContent,
          textContent: textContent,
          params: {
            DISABLE_CLICK_TRACKING: true
          }
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Failed to send email: ${response.status} - ${JSON.stringify(errorData)}`);
      }

      await base44.asServiceRole.entities.Invite.update(invite.id, {
        status: 'email_sent'
      });
    } catch (emailError) {
      console.error('Email error:', emailError);
      await base44.asServiceRole.entities.Invite.update(invite.id, {
        status: 'email_failed'
      });
    }

    return Response.json({
      success: true,
      message: 'Band member added and invitation sent',
      bandMembershipId: bandMembership.id,
      inviteId: invite.id
    });
  } catch (error) {
    console.error('Error inviting band member:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});