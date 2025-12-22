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
            return Response.json({ error: 'Invite token is required' }, { status: 400 });
        }

        // Find the invite
        const invites = await base44.asServiceRole.entities.Invite.filter({
            token,
            invite_type: "organization"
        });

        if (invites.length === 0) {
            return Response.json({ error: 'Invalid invite token' }, { status: 404 });
        }

        const invite = invites[0];

        // Validate invite
        if (invite.status === "accepted") {
            return Response.json({ error: 'Invite already used' }, { status: 400 });
        }

        if (invite.status === "expired" || new Date(invite.expires_at) < new Date()) {
            return Response.json({ error: 'Invite has expired' }, { status: 400 });
        }

        if (invite.uses_count >= invite.max_uses) {
            return Response.json({ error: 'Invite has reached maximum uses' }, { status: 400 });
        }

        // Check if user already belongs to this organization
        const existingMemberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
            organization_id: invite.organization_id,
            user_id: user.id
        });

        if (existingMemberships.length > 0) {
            return Response.json({ error: 'User already belongs to this organization' }, { status: 400 });
        }

        // Create organization membership
        const membership = await base44.asServiceRole.entities.OrganizationMembership.create({
            organization_id: invite.organization_id,
            user_id: user.id,
            org_role: invite.org_role || "Member",
            status: "active",
            joined_at: new Date().toISOString()
        });

        // Update invite
        await base44.asServiceRole.entities.Invite.update(invite.id, {
            status: "accepted",
            accepted_at: new Date().toISOString(),
            uses_count: invite.uses_count + 1
        });

        // Get organization details
        const organization = await base44.asServiceRole.entities.Organization.get(invite.organization_id);

        return Response.json({
            success: true,
            membership,
            organization
        });

    } catch (error) {
        console.error('Error accepting invite:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});