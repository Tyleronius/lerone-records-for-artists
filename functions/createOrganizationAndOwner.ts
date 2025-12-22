import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { organization_name } = await req.json();

        if (!organization_name || !organization_name.trim()) {
            return Response.json({ error: 'Organization name is required' }, { status: 400 });
        }

        // Check if user already belongs to an organization
        const existingMemberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
            user_id: user.id,
            status: "active"
        });

        if (existingMemberships.length > 0) {
            return Response.json({ error: 'User already belongs to an organization' }, { status: 400 });
        }

        // Create the organization
        const organization = await base44.asServiceRole.entities.Organization.create({
            name: organization_name.trim(),
            status: "active",
            billing_enabled: false
        });

        // Create organization membership with Owner role
        const membership = await base44.asServiceRole.entities.OrganizationMembership.create({
            organization_id: organization.id,
            user_id: user.id,
            org_role: "Owner",
            status: "active",
            joined_at: new Date().toISOString()
        });

        return Response.json({
            success: true,
            organization,
            membership
        });

    } catch (error) {
        console.error('Error creating organization:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});