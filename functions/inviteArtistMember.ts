import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

// Email sending function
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

    const { email, artistId, instrumentRole, name, role = "ArtistMember" } = await req.json();

    if (!email || !artistId || !instrumentRole || !name) {
      return Response.json({ 
        error: 'Missing required fields: email, artistId, instrumentRole, name' 
      }, { status: 400 });
    }

    // Verify user has permission to invite
    const artist = await base44.asServiceRole.entities.Artist.get(artistId);
    if (!artist) {
      return Response.json({ error: 'Artist not found' }, { status: 404 });
    }

    // Check if user is Org Admin or ArtistAdmin
    const orgMemberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
      user_id: user.id,
      organization_id: artist.organization_id,
      status: "active"
    });
    const isOrgAdmin = orgMemberships.length > 0;

    const artistMemberships = await base44.asServiceRole.entities.ArtistMembership.filter({
      user_id: user.id,
      artist_id: artistId,
      status: "active"
    });
    const isArtistAdmin = artistMemberships.some(m => m.role === "ArtistAdmin");

    if (!isOrgAdmin && !isArtistAdmin) {
      return Response.json({ 
        error: 'You do not have permission to invite members to this artist' 
      }, { status: 403 });
    }

    // Only org admins can assign ArtistAdmin role
    const roleToAssign = (role === "ArtistAdmin" && !isOrgAdmin) ? "ArtistMember" : role;

    // Create ArtistMembership immediately (in pending state)
    const artistMembership = await base44.asServiceRole.entities.ArtistMembership.create({
      artist_id: artistId,
      user_id: null, // Will be filled when invite is accepted
      email: email.toLowerCase(),
      name,
      instrument_role: instrumentRole,
      role: roleToAssign,
      status: "pending"
    });

    // Create invite token
    const token = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const invite = await base44.asServiceRole.entities.Invite.create({
      email: email.toLowerCase(),
      artist_id: artistId,
      artist_membership_id: artistMembership.id,
      role: roleToAssign,
      instrument_role: instrumentRole,
      inviter_id: user.id,
      inviter_name: user.full_name || user.email,
      token,
      status: "pending",
      expires_at: expiresAt.toISOString()
    });

    // Create OrganizationMembership if needed (auto-add as Member)
    if (artist.organization_id) {
      const existingOrgMembers = await base44.asServiceRole.entities.OrganizationMembership.filter({
        organization_id: artist.organization_id
      });
      
      // Only create if this is a new organization that needs members
      if (existingOrgMembers.length === 0) {
        await base44.asServiceRole.entities.OrganizationMembership.create({
          organization_id: artist.organization_id,
          user_id: user.id,
          role: "Admin",
          status: "active"
        });
      }
    }

    // Send invitation email
    const appUrl = req.headers.get('origin') || 'https://your-app.base44.com';
    const inviteLink = `${appUrl}/accept-invite?token=${token}`;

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
        message: `Member added but email failed to send. You can resend from the Team page.`,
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