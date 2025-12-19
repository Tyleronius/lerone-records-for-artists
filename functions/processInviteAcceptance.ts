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
  try {
    console.log("=== Processing Invite Acceptance v2 ===");
    
    // Parse request body safely
    let body;
    try {
      body = await req.json();
      console.log("Request body parsed successfully");
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      return Response.json({ 
        error: 'Invalid request format',
        valid: false 
      }, { status: 400 });
    }

    const { token } = body;
    console.log("Token received:", token ? "YES" : "NO", "Length:", token?.length);

    // Validate token presence and format
    if (!token || typeof token !== 'string') {
      console.error("Token validation failed: missing or wrong type");
      return Response.json({ 
        error: 'Token is required',
        valid: false 
      }, { status: 400 });
    }

    if (token.length < 20 || token.length > 100) {
      console.error("Token validation failed: invalid length", token.length);
      return Response.json({ 
        error: 'Invalid token format',
        valid: false 
      }, { status: 400 });
    }

    // Initialize Base44 client AFTER validating the request
    const base44 = createClientFromRequest(req);

    // Get all pending invites safely
    let pendingInvites;
    try {
      pendingInvites = await base44.asServiceRole.entities.Invite.filter({
        status: 'email_sent'
      });
      console.log("Pending invites found:", pendingInvites.length);
    } catch (dbError) {
      console.error("Database error fetching invites:", dbError);
      return Response.json({ 
        error: 'Unable to process invitation at this time',
        valid: false 
      }, { status: 503 });
    }

    if (!pendingInvites || pendingInvites.length === 0) {
      console.log("No pending invitations found");
      return Response.json({ 
        error: 'No pending invitations found',
        valid: false 
      }, { status: 404 });
    }

    // Find matching invite by hashing token with each salt
    let matchedInvite = null;
    try {
      for (const invite of pendingInvites) {
        if (!invite.salt || !invite.token_hash) continue;
        
        const computedHash = await hashToken(token, invite.salt);
        if (computedHash === invite.token_hash) {
          matchedInvite = invite;
          console.log("Matching invite found for:", invite.email);
          break;
        }
      }
    } catch (hashError) {
      console.error("Token hashing error:", hashError);
      return Response.json({ 
        error: 'Unable to validate token',
        valid: false 
      }, { status: 500 });
    }

    if (!matchedInvite) {
      console.log("No matching invite found for token");
      return Response.json({ 
        error: 'Invalid invitation token',
        valid: false 
      }, { status: 404 });
    }

    // Check expiration
    const now = new Date();
    const expiration = new Date(matchedInvite.expiration_date);
    
    if (now > expiration) {
      console.log("Invite expired:", matchedInvite.email);
      try {
        await base44.asServiceRole.entities.Invite.update(matchedInvite.id, {
          status: 'expired'
        });
      } catch (updateError) {
        console.error("Failed to mark invite as expired:", updateError);
      }
      
      return Response.json({ 
        error: 'This invitation has expired',
        valid: false 
      }, { status: 410 });
    }

    // Check if already accepted
    if (matchedInvite.status === 'accepted') {
      console.log("Invite already used:", matchedInvite.email);
      return Response.json({ 
        error: 'This invitation has already been used',
        valid: false 
      }, { status: 410 });
    }

    // Get current user safely
    let currentUser = null;
    try {
      currentUser = await base44.auth.me();
      console.log("Current user:", currentUser?.email || "Not logged in");
    } catch (authError) {
      console.log("User not logged in");
    }

    // Check if user exists with this email
    let existingUsers = [];
    try {
      existingUsers = await base44.asServiceRole.entities.User.filter({ 
        email: matchedInvite.email 
      });
      console.log("Existing users with email:", existingUsers.length);
    } catch (userFetchError) {
      console.error("Error fetching users:", userFetchError);
      return Response.json({ 
        error: 'Unable to process invitation',
        valid: false 
      }, { status: 503 });
    }

    if (existingUsers.length > 0 && currentUser) {
      // User exists and is logged in
      const existingUser = existingUsers[0];
      console.log("Processing for existing logged-in user:", existingUser.email);

      // Verify the logged-in user matches the invited email
      if (currentUser.email !== matchedInvite.email) {
        console.log("Email mismatch. Current:", currentUser.email, "Invited:", matchedInvite.email);
        return Response.json({ 
          error: 'You must be logged in with the invited email address',
          valid: false,
          requiresLogin: true,
          invitedEmail: matchedInvite.email
        }, { status: 403 });
      }

      try {
        // Check if already a band member
        const existingBandMembers = await base44.asServiceRole.entities.BandMember.filter({
          user_id: existingUser.id,
          artist_id: matchedInvite.artist_id
        });

        if (existingBandMembers.length === 0) {
          console.log("Creating new band member record");
          await base44.asServiceRole.entities.BandMember.create({
            user_id: existingUser.id,
            artist_id: matchedInvite.artist_id,
            name: existingUser.full_name || matchedInvite.email,
            email: matchedInvite.email,
            instrument_role: matchedInvite.role
          });
          console.log("Band member created successfully");
        } else {
          console.log("User already a band member");
        }

        // Mark invite as accepted (single-use)
        await base44.asServiceRole.entities.Invite.update(matchedInvite.id, {
          status: 'accepted',
          accepted_by_user_id: existingUser.id,
          used_date: new Date().toISOString()
        });
        console.log("Invite marked as accepted");

        // Get artist info
        const artistData = await base44.asServiceRole.entities.Artist.filter({
          id: matchedInvite.artist_id
        });

        console.log("=== Invite acceptance completed successfully ===");
        return Response.json({
          success: true,
          message: 'Invitation accepted! You are now a member of the team.',
          valid: true,
          userExists: true,
          artistName: artistData[0]?.stage_name || 'the team'
        });
      } catch (memberCreationError) {
        console.error("Error in member creation/update process:", memberCreationError);
        return Response.json({ 
          error: 'Unable to complete invitation acceptance',
          valid: false 
        }, { status: 500 });
      }

    } else {
      // User doesn't exist or not logged in - need to sign up
      console.log("User needs to sign up:", matchedInvite.email);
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
    console.error("=== UNEXPECTED ERROR ===", error);
    return Response.json({ 
      error: 'An unexpected error occurred',
      valid: false 
    }, { status: 500 });
  }
});