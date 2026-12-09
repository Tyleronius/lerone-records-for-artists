import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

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

        // Check if user already exists
        const existingUsers = await base44.asServiceRole.entities.User.filter({ email });
        
        let bandMemberData = {
            artist_id,
            name,
            instrument_role,
            email,
            phone: phone || '',
            notes: notes || `Invited by ${requestingUser.full_name || requestingUser.email}`
        };

        if (existingUsers.length > 0) {
            // User exists, link directly
            const existingUser = existingUsers[0];
            bandMemberData.user_id = existingUser.id;

            // Check if already a band member
            const existingBandMembers = await base44.asServiceRole.entities.BandMember.filter({
                user_id: existingUser.id,
                artist_id: artist_id
            });
            
            if (existingBandMembers.length > 0) {
                return Response.json({ 
                    message: 'User is already a member of this artist.', 
                    bandMember: existingBandMembers[0] 
                });
            }

            const newBandMember = await base44.asServiceRole.entities.BandMember.create(bandMemberData);
            return Response.json({ 
                message: 'User added to the band successfully!', 
                bandMember: newBandMember 
            });
        } else {
            // User doesn't exist, create band member record anyway so admin can track invitations
            const pendingMember = await base44.asServiceRole.entities.BandMember.create(bandMemberData);
            
            // Try to send email but don't fail if it doesn't work
            try {
                const signupUrl = `${new URL(req.url).origin}/?inviteEmail=${encodeURIComponent(email)}&inviteArtistId=${encodeURIComponent(artist_id)}&inviteName=${encodeURIComponent(name)}&inviteRole=${encodeURIComponent(instrument_role)}#signup`;

                const artistData = await base44.asServiceRole.entities.Artist.filter({ id: artist_id });
                const artistName = artistData[0]?.stage_name || 'the team';

                await base44.asServiceRole.integrations.Core.SendEmail({
                    to: email,
                    from_name: 'Lerone Records',
                    subject: `You're invited to join ${artistName} on Lerone Records!`,
                    body: `Hi ${name},\n\n${requestingUser.full_name || requestingUser.email} has invited you to join ${artistName} as a ${instrument_role} on Lerone Records.\n\nSign up here: ${signupUrl}\n\nOnce you sign up, you'll automatically be added to the team and gain access to all projects and collaboration tools.`
                });

                return Response.json({ 
                    message: `Member added and invitation email sent to ${email}!`, 
                    bandMember: pendingMember,
                    inviteSent: true 
                });
            } catch (emailError) {
                console.error("Email send failed:", emailError);
                return Response.json({ 
                    message: `Member added! (Note: Could not send email - please share signup link manually)`,
                    bandMember: pendingMember,
                    inviteSent: false,
                    signupUrl: `${new URL(req.url).origin}/?inviteEmail=${encodeURIComponent(email)}&inviteArtistId=${encodeURIComponent(artist_id)}&inviteName=${encodeURIComponent(name)}&inviteRole=${encodeURIComponent(instrument_role)}#signup`
                });
            }
        }
    } catch (error) {
        console.error("Error inviting band member:", error);
        return Response.json({ error: error.message || 'Internal server error' }, { status: 500 });
    }
});