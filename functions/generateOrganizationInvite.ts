import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { organization_id, email, org_role = "Member" } = await req.json();

        if (!organization_id || !email) {
            return Response.json({ error: 'Organization ID and email are required' }, { status: 400 });
        }

        // Verify user has permission (Owner or Admin)
        const memberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
            organization_id,
            user_id: user.id,
            status: "active"
        });

        const membership = memberships[0];
        if (!membership || !["Owner", "Admin"].includes(membership.org_role)) {
            return Response.json({ error: 'Insufficient permissions' }, { status: 403 });
        }

        // Get organization details
        const organization = await base44.asServiceRole.entities.Organization.get(organization_id);

        // Generate unique token
        const token = crypto.randomUUID();
        const normalizedEmail = email.toLowerCase().trim();

        // Create invite
        const invite = await base44.asServiceRole.entities.Invite.create({
            invite_type: "organization",
            email: normalizedEmail,
            invited_email: normalizedEmail,
            organization_id,
            org_role,
            inviter_id: user.id,
            inviter_name: user.full_name || user.email,
            token,
            status: "pending",
            expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
            max_uses: 1,
            uses_count: 0
        });

        // Send invite email
        const inviteUrl = `${req.headers.get('origin')}/accept-invite?token=${token}`;
        
        try {
            await base44.asServiceRole.integrations.Core.SendEmail({
                from_name: Deno.env.get("DEFAULT_SENDER_NAME") || organization.name,
                to: normalizedEmail,
                subject: `You've been invited to join ${organization.name}`,
                body: `
                    <h2>You've been invited to join ${organization.name}</h2>
                    <p>${user.full_name || user.email} has invited you to join their organization as a ${org_role}.</p>
                    <p>Click the link below to accept the invitation:</p>
                    <p><a href="${inviteUrl}" style="background: #D4AF37; color: #000; padding: 12px 24px; text-decoration: none; border-radius: 8px; display: inline-block;">Accept Invitation</a></p>
                    <p>Or use this invite code: <strong>${token}</strong></p>
                    <p>This invitation will expire in 7 days.</p>
                `
            });

            await base44.asServiceRole.entities.Invite.update(invite.id, { status: "email_sent" });
        } catch (emailError) {
            console.error('Email error:', emailError);
            await base44.asServiceRole.entities.Invite.update(invite.id, { status: "email_failed" });
        }

        return Response.json({
            success: true,
            invite,
            invite_url: inviteUrl
        });

    } catch (error) {
        console.error('Error generating invite:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});