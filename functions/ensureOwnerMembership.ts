import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Find all organizations created by this user
    const organizations = await base44.asServiceRole.entities.Organization.filter({
      created_by: user.id
    });

    const fixed = [];
    
    for (const org of organizations) {
      // Check if Owner membership exists
      const memberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
        organization_id: org.id,
        user_id: user.id,
        org_role: "Owner",
        status: "active"
      });

      if (memberships.length === 0) {
        // Create Owner membership
        await base44.asServiceRole.entities.OrganizationMembership.create({
          organization_id: org.id,
          user_id: user.id,
          org_role: "Owner",
          status: "active",
          joined_at: new Date().toISOString()
        });
        fixed.push(org.name);
      }
    }

    return Response.json({
      success: true,
      fixed: fixed.length,
      organizations: fixed
    });

  } catch (error) {
    console.error('[EnsureOwnerMembership] Error:', error);
    return Response.json({ 
      error: error.message || 'Failed to ensure owner membership' 
    }, { status: 500 });
  }
});