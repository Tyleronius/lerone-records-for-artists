import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Only allow admins to run migration
    if (user.user_role !== 'LABEL_ADMIN') {
      return Response.json({ error: 'Only admins can run migrations' }, { status: 403 });
    }

    const results = {
      organizations_created: 0,
      org_memberships_created: 0,
      band_memberships_migrated: 0,
      errors: []
    };

    // Step 1: Create default organization
    const organizations = await base44.asServiceRole.entities.Organization.list();
    let organization;
    
    if (organizations.length === 0) {
      organization = await base44.asServiceRole.entities.Organization.create({
        name: "Lerone Records",
        status: "active",
        billing_enabled: false
      });
      results.organizations_created = 1;
    } else {
      organization = organizations[0];
    }

    // Step 2: Migrate all users to OrganizationMembership
    const allUsers = await base44.asServiceRole.entities.User.list();
    
    for (const dbUser of allUsers) {
      try {
        // Check if already has org membership
        const existing = await base44.asServiceRole.entities.OrganizationMembership.filter({
          user_id: dbUser.id,
          organization_id: organization.id
        });

        if (existing.length === 0) {
          // Determine org role based on legacy user_role
          let orgRole = "Member";
          if (dbUser.user_role === "LABEL_ADMIN") {
            orgRole = "Admin";
          }

          await base44.asServiceRole.entities.OrganizationMembership.create({
            organization_id: organization.id,
            user_id: dbUser.id,
            org_role: orgRole,
            status: "active",
            joined_at: dbUser.created_date || new Date().toISOString()
          });
          results.org_memberships_created++;
        }
      } catch (error) {
        results.errors.push(`User ${dbUser.id}: ${error.message}`);
      }
    }

    // Step 3: Migrate BandMember to BandMembership
    const oldBandMembers = await base44.asServiceRole.entities.BandMember.list();
    
    for (const oldMember of oldBandMembers) {
      try {
        // Check if already migrated
        const existing = await base44.asServiceRole.entities.BandMembership.filter({
          band_id: oldMember.artist_id,
          email: oldMember.email
        });

        if (existing.length === 0) {
          await base44.asServiceRole.entities.BandMembership.create({
            organization_id: organization.id,
            band_id: oldMember.artist_id,
            user_id: oldMember.user_id,
            email: oldMember.email,
            name: oldMember.name,
            instrument_role: oldMember.instrument_role,
            band_role: "Member", // Default to Member
            status: oldMember.status || "active",
            profile_image: oldMember.profile_image,
            phone: oldMember.phone,
            notes: oldMember.notes,
            joined_at: oldMember.created_date || new Date().toISOString()
          });
          results.band_memberships_migrated++;
        }
      } catch (error) {
        results.errors.push(`BandMember ${oldMember.id}: ${error.message}`);
      }
    }

    // Step 4: Update Artist entity to include organization_id
    const allArtists = await base44.asServiceRole.entities.Artist.list();
    for (const artist of allArtists) {
      if (!artist.organization_id) {
        await base44.asServiceRole.entities.Artist.update(artist.id, {
          organization_id: organization.id
        });
      }
    }

    return Response.json({
      success: true,
      message: "Migration completed",
      results
    });

  } catch (error) {
    console.error('Migration error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});