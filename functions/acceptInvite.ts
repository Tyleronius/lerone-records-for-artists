import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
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
      inv.status === 'pending' || inv.status === 'email_sent' || inv.status === 'email_failed'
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
    if (user.email.toLowerCase() !== invite.invited_email.toLowerCase()) {
      return Response.json({ 
        error: `This invite is for ${invite.invited_email}. Please log in with that email.`,
        requires_different_email: true
      }, { status: 403 });
    }

    // Check if already a member
    const existingMemberships = await base44.asServiceRole.entities.ArtistMembership.filter({
      artist_id: invite.artist_id,
      user_id: user.id,
      status: "active"
    });

    if (existingMemberships.length > 0) {
      // Mark invite as accepted anyway
      await base44.asServiceRole.entities.Invite.update(invite.id, {
        status: 'accepted',
        accepted_at: new Date().toISOString()
      });
      
      return Response.json({
        success: true,
        artist_id: invite.artist_id,
        message: 'You already have access to this artist.'
      });
    }

    // Create ArtistMembership
    await base44.asServiceRole.entities.ArtistMembership.create({
      artist_id: invite.artist_id,
      user_id: user.id,
      email: user.email.toLowerCase(),
      name: invite.name || user.full_name || user.email,
      instrument_role: invite.instrument_role || "Member",
      role: invite.role_to_assign,
      status: 'active',
      joined_at: new Date().toISOString()
    });

    // Get artist to find organization
    const artist = await base44.asServiceRole.entities.Artist.get(invite.artist_id);
    
    // Ensure OrganizationMembership exists as Member (if not already Owner/Admin)
    if (artist?.organization_id) {
      const existingOrgMemberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
        user_id: user.id,
        organization_id: artist.organization_id,
        status: "active"
      });

      if (existingOrgMemberships.length === 0) {
        // Auto-create as Member for basic org presence
        await base44.asServiceRole.entities.OrganizationMembership.create({
          organization_id: artist.organization_id,
          user_id: user.id,
          org_role: "Member",
          status: "active",
          joined_at: new Date().toISOString()
        });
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
        user_id: invite.invited_by_user_id,
        band_id: invite.artist_id,
        organization_id: invite.organization_id,
        type: "invitation",
        title: "Team Invite Accepted",
        message: `${user.full_name || user.email} accepted your invitation to ${artist?.stage_name || 'the artist'}`,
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