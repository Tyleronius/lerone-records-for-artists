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

    // Check if invite has a pre-created BandMembership
    let bandMembership;
    if (invite.band_member_id) {
      console.log(`[AcceptInvite] Found band_member_id in invite, activating membership ${invite.band_member_id}`);
      
      // Directly update the pre-created BandMembership
      await base44.asServiceRole.entities.BandMembership.update(invite.band_member_id, {
        user_id: user.id,
        status: 'active'
      });
      
      bandMembership = await base44.asServiceRole.entities.BandMembership.get(invite.band_member_id);
    } else {
      // Fallback: Check if already a band member using BandMembership
      const existingMemberships = await base44.asServiceRole.entities.BandMembership.filter({ 
        email: user.email.toLowerCase(),
        band_id: invite.artist_id 
      });

      if (existingMemberships.length > 0) {
        console.log(`[AcceptInvite] Found existing BandMembership, updating with user_id`);
        bandMembership = existingMemberships[0];
        
        // Update the existing membership with user_id and set status to active
        await base44.asServiceRole.entities.BandMembership.update(bandMembership.id, {
          user_id: user.id,
          status: 'active'
        });
      } else {
        // Create new BandMembership if none exists
        console.log(`[AcceptInvite] Creating new BandMembership`);
        
        // Get the artist to find organization_id
        const artist = await base44.asServiceRole.entities.Artist.get(invite.artist_id);
        
        bandMembership = await base44.asServiceRole.entities.BandMembership.create({
          user_id: user.id,
          band_id: invite.artist_id,
          organization_id: artist?.organization_id,
          email: user.email.toLowerCase(),
          name: user.full_name || user.email,
          instrument_role: invite.role || 'Member',
          band_role: invite.band_role || 'Member',
          status: 'active'
        });
      }
    }

    // Also ensure OrganizationMembership exists
    // Fetch the artist to get organization_id if not in invite
    let orgId = invite.organization_id;
    if (!orgId) {
      const artist = await base44.asServiceRole.entities.Artist.get(invite.artist_id);
      orgId = artist?.organization_id;
    }

    if (orgId) {
      const existingOrgMemberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
        user_id: user.id,
        organization_id: orgId
      });

      if (existingOrgMemberships.length === 0) {
        console.log(`[AcceptInvite] Creating OrganizationMembership for user ${user.email}`);
        await base44.asServiceRole.entities.OrganizationMembership.create({
          user_id: user.id,
          organization_id: orgId,
          org_role: 'Member',
          status: 'active'
        });
      } else {
        console.log(`[AcceptInvite] OrganizationMembership already exists for user ${user.email}`);
      }
    } else {
      console.log(`[AcceptInvite] Warning: No organization_id found for artist ${invite.artist_id}`);
    }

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