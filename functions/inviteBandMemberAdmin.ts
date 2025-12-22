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

    // Get app URL from environment or use default
    const appUrl = Deno.env.get('APP_URL') || 'https://your-app.base44.app';
    const inviteLink = `${appUrl}/accept-invite?token=${token}`;

    // Send invitation email
    try {
      await base44.asServiceRole.integrations.Core.SendEmail({
        to: email,
        subject: `You've been invited to join ${artist.stage_name}`,
        body: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #D4AF37;">Band Invitation</h2>
            <p>Hi ${name},</p>
            <p>${user.full_name || user.email} has added you to <strong>${artist.stage_name}</strong> as <strong>${instrumentRole}</strong>.</p>
            <p>Click the link below to accept the invitation and get access to all band information:</p>
            <p style="margin: 30px 0;">
              <a href="${inviteLink}" 
                 style="background-color: #D4AF37; color: #000; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block;">
                Accept Invitation
              </a>
            </p>
            <p style="color: #666; font-size: 12px;">
              This invitation will expire in 7 days.<br>
              If you didn't expect this invitation, you can safely ignore this email.
            </p>
          </div>
        `
      });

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