import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

// Email sending function
async function sendEmail({ to, subject, htmlContent, textContent }) {
  const brevoApiKey = Deno.env.get("BREVO_API_KEY");
  const defaultSenderEmail = Deno.env.get("DEFAULT_SENDER_EMAIL") || "noreply@leronerecords.com";
  const defaultSenderName = Deno.env.get("DEFAULT_SENDER_NAME") || "Lerone Records";

  if (!brevoApiKey) {
    throw new Error("Email service not configured. Please set BREVO_API_KEY.");
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': brevoApiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: defaultSenderName, email: defaultSenderEmail },
      to: [{ email: to }],
      subject: subject,
      htmlContent: htmlContent,
      textContent: textContent,
      params: {
        DISABLE_CLICK_TRACKING: true
      }
    }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(`Failed to send email via Brevo: ${response.status} - ${JSON.stringify(errorData)}`);
  }

  return await response.json();
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is admin using built-in role or organization membership
    const isBuiltInAdmin = user.role === 'admin';
    const orgMemberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
      user_id: user.id,
      status: 'active'
    });
    const orgMembership = orgMemberships[0];
    const canResend = isBuiltInAdmin || (orgMembership && ['Owner', 'Admin'].includes(orgMembership.org_role));

    if (!canResend) {
      return Response.json({ error: 'Only admins can resend invitations' }, { status: 403 });
    }

    const { inviteId } = await req.json();

    if (!inviteId) {
      return Response.json({ error: 'Missing inviteId' }, { status: 400 });
    }

    // Get the invite
    const invite = await base44.asServiceRole.entities.Invite.get(inviteId);
    
    if (!invite) {
      return Response.json({ error: 'Invite not found' }, { status: 404 });
    }

    // Check if invite is expired
    if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
      return Response.json({ error: 'Invite has expired. Please create a new invitation.' }, { status: 400 });
    }

    // Check if already accepted
    if (invite.status === 'accepted') {
      return Response.json({ error: 'Invite has already been accepted' }, { status: 400 });
    }

    // Get artist info
    const artist = await base44.asServiceRole.entities.Artist.get(invite.artist_id);
    
    if (!artist) {
      return Response.json({ error: 'Artist not found' }, { status: 404 });
    }

    // Get band member info if available
    let memberName = invite.email;
    if (invite.band_member_id) {
      try {
        const bandMember = await base44.asServiceRole.entities.BandMembership.get(invite.band_member_id);
        if (bandMember && bandMember.name) {
          memberName = bandMember.name;
        }
      } catch (e) {
        console.log('Could not fetch band member:', e.message);
      }
    }

    // Construct invite link
    const inviteLink = `https://artists.leronerecords.com/#/AcceptInvite?token=${invite.token}`;

    // Prepare email content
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
      <h1>🎵 Invitation Reminder</h1>
    </div>
    <div class="content">
      <p>Hi ${memberName},</p>
      <p>This is a reminder that <strong>${invite.inviter_name}</strong> has invited you to join <strong>${artist.stage_name}</strong> as a <strong>${invite.role}</strong> on Lerone Records.</p>
      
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
        This invitation expires soon. If you didn't expect this invitation, you can safely ignore this email.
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
Invitation Reminder - Join ${artist.stage_name}!

Hi ${memberName},

This is a reminder that ${invite.inviter_name} has invited you to join ${artist.stage_name} as a ${invite.role} on Lerone Records.

Accept your invitation here: ${inviteLink}

If you didn't expect this invitation, you can safely ignore this email.

© 2025 Lerone Records
    `;

    // Send email
    await sendEmail({
      to: invite.email,
      subject: `Reminder: You've been invited to join ${artist.stage_name}`,
      htmlContent,
      textContent
    });

    // Update invite status
    await base44.asServiceRole.entities.Invite.update(invite.id, {
      status: 'email_sent'
    });

    return Response.json({
      success: true,
      message: 'Invitation resent successfully'
    });

  } catch (error) {
    console.error('Error resending invite:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});