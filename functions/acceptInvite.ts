import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    // Check for Base44 headers before initializing client
    const appId = req.headers.get('Base44-App-Id');
    if (!appId) {
      return Response.json({ 
        error: 'This endpoint must be called from the app. Please use the invite link from your email.' 
      }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { token } = await req.json();

    if (!token) {
      return Response.json({ error: 'Token is required' }, { status: 400 });
    }

    console.log(`[AcceptInvite] User ${user.email} attempting to accept invite`);

    // Fetch invite by token
    const invites = await base44.asServiceRole.entities.Invite.filter({ token });
    const invite = invites.find(inv => inv.status === 'pending' || inv.status === 'email_sent');

    if (!invite) {
      console.log(`[AcceptInvite] Invalid or already accepted token`);
      return Response.json({ 
        error: 'Invalid or expired invite link. It may have already been used.' 
      }, { status: 404 });
    }

    // Check expiration
    if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
      console.log(`[AcceptInvite] Expired invite for ${invite.invited_email || invite.email}`);
      await base44.asServiceRole.entities.Invite.update(invite.id, { status: 'expired' });
      return Response.json({ 
        error: 'This invite has expired. Please request a new invitation.' 
      }, { status: 400 });
    }

    // Check max uses
    if (invite.max_uses && invite.uses_count >= invite.max_uses) {
      console.log(`[AcceptInvite] Max uses exceeded for invite`);
      return Response.json({ 
        error: 'This invite link has reached its maximum number of uses' 
      }, { status: 400 });
    }

    // Validate email match (use invite.email or invite.invited_email)
    const invitedEmail = (invite.invited_email || invite.email).toLowerCase();
    if (user.email.toLowerCase() !== invitedEmail) {
      console.log(`[AcceptInvite] Email mismatch: ${user.email} vs ${invitedEmail}`);
      return Response.json({ 
        error: `This invite is for ${invitedEmail}. Please log in with that email.`,
        requires_different_email: true
      }, { status: 403 });
    }

    // Check if already a band member (idempotent)
    const existingMembers = await base44.asServiceRole.entities.BandMember.filter({ 
      user_id: user.id,
      artist_id: invite.artist_id 
    });

    if (existingMembers.length > 0) {
      console.log(`[AcceptInvite] User already a member, marking invite as accepted`);
      await base44.asServiceRole.entities.Invite.update(invite.id, { 
        status: 'accepted',
        accepted_at: new Date().toISOString()
      });
      
      return Response.json({ 
        success: true,
        already_member: true,
        artist_id: invite.artist_id,
        message: 'You are already a member of this team'
      });
    }

    // Create band member
    await base44.asServiceRole.entities.BandMember.create({
      user_id: user.id,
      artist_id: invite.artist_id,
      name: user.full_name || user.email,
      email: user.email,
      instrument_role: invite.role || 'Member'
    });

    // Update invite status and increment uses
    await base44.asServiceRole.entities.Invite.update(invite.id, {
      status: 'accepted',
      accepted_at: new Date().toISOString(),
      uses_count: (invite.uses_count || 0) + 1
    });

    console.log(`[AcceptInvite] Successfully added ${user.email} to artist ${invite.artist_id}`);

    // Create notification for the inviter
    try {
      await base44.asServiceRole.entities.Notification.create({
        user_id: invite.inviter_id,
        title: "Team Invite Accepted",
        message: `${user.full_name || user.email} accepted your invitation`,
        type: "general",
        is_read: false
      });
    } catch (notifError) {
      console.log("[AcceptInvite] Failed to create notification:", notifError);
    }

    return Response.json({
      success: true,
      artist_id: invite.artist_id,
      message: 'Welcome to the team! You now have access to all projects and resources.'
    });

  } catch (error) {
    console.error('[AcceptInvite] Error:', error);
    return Response.json({ 
      error: error.message || 'Failed to accept invite' 
    }, { status: 500 });
  }
});