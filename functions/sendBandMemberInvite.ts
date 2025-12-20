import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

// Helper function to hash tokens
async function hashToken(token, salt) {
  const encoder = new TextEncoder();
  const data = encoder.encode(token + salt);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashedToken = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashedToken;
}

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
  const base44 = createClientFromRequest(req);
  
  try {
    const requestingUser = await base44.auth.me();
    
    if (!requestingUser) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { email, artist_id, name, instrument_role, phone, notes } = body;

    if (!email || !artist_id || !name || !instrument_role) {
      return Response.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Check if user already exists and is already a band member
    const existingUsers = await base44.asServiceRole.entities.User.filter({ email });
    
    if (existingUsers.length > 0) {
      const existingUser = existingUsers[0];
      const existingBandMembers = await base44.asServiceRole.entities.BandMember.filter({
        user_id: existingUser.id,
        artist_id: artist_id
      });
      
      if (existingBandMembers.length > 0) {
        return Response.json({ 
          error: 'User is already a member of this artist.',
          bandMember: existingBandMembers[0] 
        }, { status: 400 });
      }
    }

    // Check for existing pending invites
    const existingInvites = await base44.asServiceRole.entities.Invite.filter({
      invited_email: email.toLowerCase(),
      artist_id: artist_id
    });
    
    const pendingInvite = existingInvites.find(inv => 
      inv.status === 'pending' || inv.status === 'email_sent'
    );

    if (pendingInvite) {
      return Response.json({ 
        error: 'An invitation has already been sent to this email for this artist.',
        invite: pendingInvite
      }, { status: 400 });
    }

    // Generate secure single-use token (simple unguessable string)
    const inviteToken = `${Date.now()}_${crypto.randomUUID()}_${Math.random().toString(36).substr(2, 16)}`;

    console.log("Generated invite token");

    // Set expiration (72 hours)
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    // Create invite record
    const inviteData = {
      email,
      invited_email: email.toLowerCase(),
      artist_id,
      inviter_id: requestingUser.id,
      inviter_name: requestingUser.full_name || requestingUser.email,
      role: instrument_role,
      token: inviteToken,
      expires_at: expiresAt,
      status: 'pending',
      max_uses: 1,
      uses_count: 0
    };

    const invite = await base44.asServiceRole.entities.Invite.create(inviteData);

    // Get artist info
    const artistData = await base44.asServiceRole.entities.Artist.filter({ id: artist_id });
    const artistName = artistData[0]?.stage_name || 'the team';

    // Construct invite link using canonical public URL format
    const baseUrl = new URL(req.url).origin;
    const inviteLink = `${baseUrl}/#/AcceptInvite?token=${inviteToken}`;

    console.log("[SendInvite] Invite link generated for", email);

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
      <h1>🎵 You've Been Invited!</h1>
    </div>
    <div class="content">
      <p>Hi ${name},</p>
      <p><strong>${inviteData.inviter_name}</strong> has invited you to join <strong>${artistName}</strong> as a <strong>${instrument_role}</strong> on Lerone Records.</p>
      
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
        This invitation expires in 72 hours. If you didn't expect this invitation, you can safely ignore this email.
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
You've been invited to join ${artistName}!

Hi ${name},

${inviteData.inviter_name} has invited you to join ${artistName} as a ${instrument_role} on Lerone Records.

Accept your invitation here: ${inviteLink}

This invitation expires in 72 hours.

If you didn't expect this invitation, you can safely ignore this email.

© 2025 Lerone Records
    `;

    // Send email
    try {
      await sendEmail({
        to: email,
        subject: `You've been invited to join ${artistName} on Lerone Records!`,
        htmlContent,
        textContent
      });

      // Update invite status
      await base44.asServiceRole.entities.Invite.update(invite.id, {
        status: 'email_sent'
      });

      return Response.json({ 
        success: true,
        message: `Invitation sent successfully to ${email}!`,
        invite: invite,
        inviteSent: true 
      });

    } catch (emailError) {
      console.error("Email send failed:", emailError);
      
      // Update invite status to email_failed
      await base44.asServiceRole.entities.Invite.update(invite.id, {
        status: 'email_failed'
      });

      return Response.json({ 
        success: true,
        message: `Invitation created but email failed to send. Share this link manually: ${inviteLink}`,
        invite: invite,
        inviteSent: false,
        inviteLink: inviteLink,
        error: emailError.message
      }, { status: 200 });
    }

  } catch (error) {
    console.error("Error creating invite:", error);
    return Response.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
});