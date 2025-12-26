import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

async function sendEmail({ to, subject, htmlContent }) {
  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) throw new Error("BREVO_API_KEY not configured");

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "accept": "application/json",
      "api-key": apiKey,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      sender: {
        name: Deno.env.get("DEFAULT_SENDER_NAME") || "One Stop",
        email: Deno.env.get("DEFAULT_SENDER_EMAIL") || "noreply@onestop.com"
      },
      to: [{ email: to }],
      subject,
      htmlContent
    })
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Brevo API error: ${error}`);
  }

  return response.json();
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // NO PERMISSION CHECKS - All authenticated users can invite

    const { email, artistId, instrumentRole, name, role = "ArtistMember" } = await req.json();

    if (!email || !artistId || !instrumentRole || !name) {
      return Response.json({ 
        error: 'Missing required fields: email, artistId, instrumentRole, name' 
      }, { status: 400 });
    }

    // Get artist and verify it exists
    const artist = await base44.asServiceRole.entities.Artist.get(artistId);
    if (!artist) {
      return Response.json({ error: 'Artist not found' }, { status: 404 });
    }

    // Permission check: user must be Org Owner/Admin OR ArtistAdmin for this artist
    let hasPermission = false;
    let canAssignAdmin = false;

    // Check OrganizationMembership
    if (artist.organization_id) {
      const orgMemberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
        user_id: user.id,
        organization_id: artist.organization_id,
        status: "active"
      });
      const isOrgAdmin = orgMemberships.some(m => m.org_role === "Owner" || m.org_role === "Admin");
      if (isOrgAdmin) {
        hasPermission = true;
        canAssignAdmin = true;
      }
    }

    // Check ArtistMembership
    if (!hasPermission) {
      const artistMemberships = await base44.asServiceRole.entities.ArtistMembership.filter({
        user_id: user.id,
        artist_id: artistId,
        status: "active"
      });
      const isArtistAdmin = artistMemberships.some(m => m.role === "ArtistAdmin");
      if (isArtistAdmin) {
        hasPermission = true;
        canAssignAdmin = false; // ArtistAdmins cannot assign other ArtistAdmins
      }
    }

    if (!hasPermission) {
      return Response.json({ 
        error: 'You do not have permission to invite members to this artist' 
      }, { status: 403 });
    }

    // Only org admins can assign ArtistAdmin role
    const roleToAssign = (role === "ArtistAdmin" && !canAssignAdmin) ? "ArtistMember" : role;

    // Check if user is already a member
    const existingMembers = await base44.asServiceRole.entities.ArtistMembership.filter({
      artist_id: artistId,
      email: email.toLowerCase(),
      status: "active"
    });

    if (existingMembers.length > 0) {
      return Response.json({ 
        error: 'This user is already a member of this artist' 
      }, { status: 400 });
    }

    // Check for existing pending invites
    const existingInvites = await base44.asServiceRole.entities.Invite.filter({
      artist_id: artistId,
      invited_email: email.toLowerCase()
    });
    const pendingInvite = existingInvites.find(inv => 
      inv.status === 'pending' || inv.status === 'email_sent' || inv.status === 'email_failed'
    );

    if (pendingInvite) {
      // Cancel old invite
      await base44.asServiceRole.entities.Invite.update(pendingInvite.id, {
        status: 'disabled'
      });
    }

    // Create invite token
    const token = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    // Create invite record
    const invite = await base44.asServiceRole.entities.Invite.create({
      organization_id: artist.organization_id,
      artist_id: artistId,
      invited_email: email.toLowerCase(),
      role_to_assign: roleToAssign,
      instrument_role: instrumentRole,
      name,
      invited_by_user_id: user.id,
      invited_by_name: user.full_name || user.email,
      token,
      status: "pending",
      expires_at: expiresAt.toISOString()
    });

    // Send invitation email with APP_PUBLIC_URL
    const appUrl = Deno.env.get("APP_PUBLIC_URL") || req.headers.get('origin') || 'https://your-app.base44.com';
    const inviteLink = `${appUrl}/#/accept-invite?token=${token}`;

    try {
      await sendEmail({
        to: email,
        subject: `You've been invited to join ${artist.stage_name}`,
        htmlContent: `
          <h2>Welcome to One Stop for Artists!</h2>
          <p>You've been invited by ${user.full_name || user.email} to join <strong>${artist.stage_name}</strong> as ${instrumentRole}.</p>
          <p>Click the button below to accept your invitation:</p>
          <a href="${inviteLink}" style="display: inline-block; padding: 12px 24px; background-color: #D4AF37; color: black; text-decoration: none; border-radius: 8px; font-weight: bold;">Accept Invitation</a>
          <p>Or copy and paste this link: ${inviteLink}</p>
          <p>This invitation expires in 7 days.</p>
        `
      });

      await base44.asServiceRole.entities.Invite.update(invite.id, {
        status: "email_sent"
      });

      return Response.json({
        success: true,
        message: `Invitation sent to ${email}`
      });

    } catch (emailError) {
      console.error('Email sending failed:', emailError);
      
      await base44.asServiceRole.entities.Invite.update(invite.id, {
        status: "email_failed"
      });

      return Response.json({
        success: true,
        message: `Invite created but email failed to send. You can resend from the Team page.`,
        warning: true
      });
    }

  } catch (error) {
    console.error('[InviteArtistMember] Error:', error);
    return Response.json({ 
      error: error.message || 'Failed to invite member' 
    }, { status: 500 });
  }
});