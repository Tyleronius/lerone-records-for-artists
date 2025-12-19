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

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  
  try {
    const body = await req.json();
    const { token } = body;

    if (!token) {
      return Response.json({ error: 'Token is required' }, { status: 400 });
    }

    // Get all pending invites (we'll need to check them all since we don't know which one matches)
    const pendingInvites = await base44.asServiceRole.entities.Invite.filter({
      status: 'email_sent'
    });

    let matchedInvite = null;

    // Check each pending invite to see if the token matches
    for (const invite of pendingInvites) {
      const computedHash = await hashToken(token, invite.salt);
      if (computedHash === invite.token_hash) {
        matchedInvite = invite;
        break;
      }
    }

    if (!matchedInvite) {
      return Response.json({ 
        error: 'Invalid or expired invitation token',
        valid: false 
      }, { status: 400 });
    }

    // Check expiration
    const now = new Date();
    const expiration = new Date(matchedInvite.expiration_date);
    
    if (now > expiration) {
      await base44.asServiceRole.entities.Invite.update(matchedInvite.id, {
        status: 'expired'
      });
      return Response.json({ 
        error: 'This invitation has expired',
        valid: false 
      }, { status: 400 });
    }

    // Check if already accepted
    if (matchedInvite.status === 'accepted') {
      return Response.json({ 
        error: 'This invitation has already been used',
        valid: false 
      }, { status: 400 });
    }

    // Get current user (might be null if not logged in)
    let currentUser = null;
    try {
      currentUser = await base44.auth.me();
    } catch (e) {
      // User not logged in, that's okay
    }

    // Check if user exists with this email
    const existingUsers = await base44.asServiceRole.entities.User.filter({ 
      email: matchedInvite.email 
    });

    if (existingUsers.length > 0 && currentUser) {
      // User exists and is logged in
      const existingUser = existingUsers[0];

      // Verify the logged-in user matches the invited email
      if (currentUser.email !== matchedInvite.email) {
        return Response.json({ 
          error: 'You must be logged in with the invited email address',
          valid: false,
          requiresLogin: true,
          invitedEmail: matchedInvite.email
        }, { status: 400 });
      }

      // Check if already a band member
      const existingBandMembers = await base44.asServiceRole.entities.BandMember.filter({
        user_id: existingUser.id,
        artist_id: matchedInvite.artist_id
      });

      if (existingBandMembers.length === 0) {
        // Create band member
        await base44.asServiceRole.entities.BandMember.create({
          user_id: existingUser.id,
          artist_id: matchedInvite.artist_id,
          name: existingUser.full_name || matchedInvite.email,
          email: matchedInvite.email,
          instrument_role: matchedInvite.role
        });
      }

      // Mark invite as accepted
      await base44.asServiceRole.entities.Invite.update(matchedInvite.id, {
        status: 'accepted',
        accepted_by_user_id: existingUser.id,
        used_date: new Date().toISOString()
      });

      // Get artist info
      const artistData = await base44.asServiceRole.entities.Artist.filter({ 
        id: matchedInvite.artist_id 
      });

      return Response.json({ 
        success: true,
        message: 'Invitation accepted! You are now a member of the team.',
        valid: true,
        userExists: true,
        artistName: artistData[0]?.stage_name || 'the team'
      });

    } else {
      // User doesn't exist or not logged in - need to sign up
      return Response.json({ 
        valid: true,
        userExists: false,
        requiresSignup: true,
        inviteData: {
          email: matchedInvite.email,
          artistId: matchedInvite.artist_id,
          role: matchedInvite.role,
          inviteId: matchedInvite.id
        }
      });
    }

  } catch (error) {
    console.error("Error processing invite acceptance:", error);
    return Response.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
});