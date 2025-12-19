import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    // Get current user
    const currentUser = await base44.auth.me();
    if (!currentUser) {
      return Response.json({ 
        error: 'User not authenticated',
        success: false 
      }, { status: 401 });
    }

    const { inviteId, artistId, role } = await req.json();

    if (!inviteId || !artistId) {
      return Response.json({ 
        error: 'Missing required fields',
        success: false 
      }, { status: 400 });
    }

    // Verify invite exists and is still valid
    const invites = await base44.asServiceRole.entities.Invite.filter({ id: inviteId });
    if (invites.length === 0) {
      return Response.json({ 
        error: 'Invite not found',
        success: false 
      }, { status: 404 });
    }

    const invite = invites[0];

    // Verify email matches
    if (invite.email !== currentUser.email) {
      return Response.json({ 
        error: 'Email mismatch',
        success: false 
      }, { status: 403 });
    }

    // Check if already a band member
    const existingBandMembers = await base44.asServiceRole.entities.BandMember.filter({
      user_id: currentUser.id,
      artist_id: artistId
    });

    if (existingBandMembers.length === 0) {
      // Create band member record
      await base44.asServiceRole.entities.BandMember.create({
        user_id: currentUser.id,
        artist_id: artistId,
        name: currentUser.full_name || currentUser.email,
        email: currentUser.email,
        instrument_role: role || 'Team Member'
      });
    }

    // Mark invite as accepted
    await base44.asServiceRole.entities.Invite.update(inviteId, {
      status: 'accepted',
      accepted_by_user_id: currentUser.id,
      used_date: new Date().toISOString()
    });

    // Get artist info
    const artists = await base44.asServiceRole.entities.Artist.filter({ id: artistId });

    return Response.json({
      success: true,
      message: 'Welcome to the team!',
      artistName: artists[0]?.stage_name || 'the team'
    });

  } catch (error) {
    console.error("Error completing invite signup:", error);
    return Response.json({ 
      error: 'Failed to complete signup',
      success: false 
    }, { status: 500 });
  }
});