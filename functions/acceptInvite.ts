import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const appId = req.headers.get('Base44-App-Id');
    if (!appId) {
      return Response.json({ 
        error: 'This endpoint must be called from the app' 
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

    // Fetch invite
    const invites = await base44.asServiceRole.entities.Invite.filter({ token });
    const invite = invites.find(inv => 
      inv.status === 'pending' || inv.status === 'email_sent'
    );

    if (!invite) {
      return Response.json({ 
        error: 'Invalid or expired invite' 
      }, { status: 404 });
    }

    // Check expiration
    if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
      await base44.asServiceRole.entities.Invite.update(invite.id, { 
        status: 'expired' 
      });
      return Response.json({ 
        error: 'This invite has expired' 
      }, { status: 400 });
    }

    // Validate email match
    if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
      return Response.json({ 
        error: `This invite is for ${invite.email}. Please log in with that email.`,
        requires_different_email: true
      }, { status: 403 });
    }

    // Activate the pre-created ArtistMembership
    if (!invite.artist_membership_id) {
      return Response.json({ 
        error: 'Invalid invite: missing membership reference' 
      }, { status: 400 });
    }

    await base44.asServiceRole.entities.ArtistMembership.update(
      invite.artist_membership_id,
      {
        user_id: user.id,
        status: 'active',
        joined_at: new Date().toISOString()
      }
    );

    // Get artist to find organization
    const artist = await base44.asServiceRole.entities.Artist.get(invite.artist_id);
    
    // Ensure OrganizationMembership exists (auto-create as basic member)
    if (artist?.organization_id) {
      const existingOrgMemberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
        user_id: user.id,
        organization_id: artist.organization_id,
        status: "active"
      });

      if (existingOrgMemberships.length === 0) {
        // Note: We don't create OrganizationMembership for regular members
        // Only Owner/Admin roles get OrganizationMembership
        // Artist access is controlled solely by ArtistMembership
      }
    }

    // Mark invite as accepted
    await base44.asServiceRole.entities.Invite.update(invite.id, {
      status: 'accepted',
      accepted_at: new Date().toISOString()
    });

    // Create notification for inviter
    try {
      await base44.asServiceRole.entities.Notification.create({
        user_id: invite.inviter_id,
        band_id: invite.artist_id,
        type: "invitation",
        title: "Team Invite Accepted",
        message: `${user.full_name || user.email} accepted your invitation`,
        is_read: false
      });
    } catch (notifError) {
      console.log("Failed to create notification:", notifError);
    }

    return Response.json({
      success: true,
      artist_id: invite.artist_id,
      message: 'Welcome! You now have full access to this artist.'
    });

  } catch (error) {
    console.error('[AcceptInvite] Error:', error);
    return Response.json({ 
      error: error.message || 'Failed to accept invite' 
    }, { status: 500 });
  }
});