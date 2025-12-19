import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const requestingUser = await base44.auth.me();
        
        if (!requestingUser) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { email, artist_id, name, instrument_role, phone, notes } = await req.json();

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
            // User doesn't exist, send invitation
            const signupUrl = `${new URL(req.url).origin}/?inviteEmail=${encodeURIComponent(email)}&inviteArtistId=${encodeURIComponent(artist_id)}&inviteName=${encodeURIComponent(name)}&inviteRole=${encodeURIComponent(instrument_role)}#signup`;

            const artistData = await base44.asServiceRole.entities.Artist.filter({ id: artist_id });
            const artistName = artistData[0]?.stage_name || 'the team';

            await base44.asServiceRole.integrations.Core.SendEmail({
                to: email,
                from_name: 'Lerone Records',
                subject: `You're invited to join ${artistName} on Lerone Records!`,
                body: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                        <h2 style="color: #D4AF37;">You've been invited!</h2>
                        <p>Hi ${name},</p>
                        <p>${requestingUser.full_name || requestingUser.email} has invited you to join <strong>${artistName}</strong> as a <strong>${instrument_role}</strong> on Lerone Records.</p>
                        <p style="margin: 30px 0;">
                            <a href="${signupUrl}" style="background: #D4AF37; color: #000; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
                                Sign Up & Join the Team
                            </a>
                        </p>
                        <p style="color: #666; font-size: 14px;">Once you sign up, you'll automatically be added to the team and gain access to all projects and collaboration tools.</p>
                        <p style="color: #666; font-size: 14px;">See you there!</p>
                    </div>
                `
            });

            return Response.json({ 
                message: `Invitation email sent to ${email}. They will be added to the band once they sign up.`, 
                inviteSent: true 
            });
        }
    } catch (error) {
        console.error("Error inviting band member:", error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});