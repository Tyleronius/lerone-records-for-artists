import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is admin
    if (user.user_role !== 'LABEL_ADMIN') {
      return Response.json({ error: 'Only admins can invite band members' }, { status: 403 });
    }

    const { email, artistId, instrumentRole, name } = await req.json();

    if (!email || !artistId || !instrumentRole || !name) {
      return Response.json({ 
        error: 'Missing required fields: email, artistId, instrumentRole, name' 
      }, { status: 400 });
    }

    // Get artist details
    const artist = await base44.asServiceRole.entities.Artist.get(artistId);
    if (!artist) {
      return Response.json({ error: 'Artist not found' }, { status: 404 });
    }

    // Check if band member already exists
    const existingMembers = await base44.asServiceRole.entities.BandMember.filter({
      artist_id: artistId,
      email: email.toLowerCase()
    });

    if (existingMembers.length > 0) {
      return Response.json({ 
        error: 'This email is already a member of this band' 
      }, { status: 400 });
    }

    // Generate unique invite token
    const token = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiration

    // Create the BandMember record immediately (pending status)
    const bandMember = await base44.asServiceRole.entities.BandMember.create({
      artist_id: artistId,
      email: email.toLowerCase(),
      name,
      instrument_role: instrumentRole,
      status: 'pending' // Will be updated to 'active' when they accept
    });

    // Create invite record
    const invite = await base44.asServiceRole.entities.Invite.create({
      email: email.toLowerCase(),
      invited_email: email.toLowerCase(),
      artist_id: artistId,
      inviter_id: user.id,
      inviter_name: user.full_name || user.email,
      role: instrumentRole,
      token,
      status: 'pending',
      expires_at: expiresAt.toISOString(),
      band_member_id: bandMember.id
    });

    // Use the app domain for invite links
    const inviteLink = `https://artists.leronerecords.com/#/AcceptInvite?token=${token}`;

    // Send invitation email using Brevo directly
    const brevoApiKey = Deno.env.get("BREVO_API_KEY");
    const defaultSenderEmail = Deno.env.get("DEFAULT_SENDER_EMAIL") || "noreply@leronerecords.com";
    const defaultSenderName = Deno.env.get("DEFAULT_SENDER_NAME") || "Lerone Records";

    try {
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
      <p><strong>${user.full_name || user.email}</strong> has invited you to join <strong>${artist.stage_name}</strong> as a <strong>${instrumentRole}</strong> on Lerone Records.</p>
      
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
      <p>© 2025 Lerone Records. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
      `;

      const textContent = `
You've Been Invited to Join ${artist.stage_name}!

Hi ${name},

${user.full_name || user.email} has invited you to join ${artist.stage_name} as a ${instrumentRole} on Lerone Records.

Accept your invitation here: ${inviteLink}

This invitation expires in 7 days. If you didn't expect this invitation, you can safely ignore this email.

© 2025 Lerone Records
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
          subject: `You've been invited to join ${artist.stage_name}`,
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
      bandMemberId: bandMember.id,
      inviteId: invite.id
    });
  } catch (error) {
    console.error('Error inviting band member:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});