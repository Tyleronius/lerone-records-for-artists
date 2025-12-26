import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const stats = {
      orgsFixed: 0,
      artistMembersMigrated: 0,
      invitesUpdated: 0,
      errors: []
    };

    // 1. Ensure current user has Owner membership for organizations they created
    const orgs = await base44.asServiceRole.entities.Organization.filter({
      created_by: user.id
    });

    for (const org of orgs) {
      const memberships = await base44.asServiceRole.entities.OrganizationMembership.filter({
        organization_id: org.id,
        user_id: user.id,
        status: "active"
      });

      if (memberships.length === 0) {
        await base44.asServiceRole.entities.OrganizationMembership.create({
          organization_id: org.id,
          user_id: user.id,
          org_role: "Owner",
          status: "active",
          joined_at: new Date().toISOString()
        });
        stats.orgsFixed++;
      } else {
        // Ensure role is Owner
        const membership = memberships[0];
        if (membership.role !== "Owner" && membership.org_role !== "Owner") {
          await base44.asServiceRole.entities.OrganizationMembership.update(membership.id, {
            org_role: "Owner"
          });
          stats.orgsFixed++;
        }
      }
    }

    // 2. Migrate old Invite records to use new schema (if needed)
    const allInvites = await base44.asServiceRole.entities.Invite.list();
    for (const invite of allInvites) {
      let needsUpdate = false;
      const updates = {};

      // Map old fields to new fields
      if (invite.email && !invite.invited_email) {
        updates.invited_email = invite.email;
        needsUpdate = true;
      }
      if (invite.role && !invite.role_to_assign) {
        updates.role_to_assign = invite.role;
        needsUpdate = true;
      }
      if (invite.inviter_id && !invite.invited_by_user_id) {
        updates.invited_by_user_id = invite.inviter_id;
        needsUpdate = true;
      }
      if (invite.inviter_name && !invite.invited_by_name) {
        updates.invited_by_name = invite.inviter_name;
        needsUpdate = true;
      }

      // Ensure organization_id is set
      if (!invite.organization_id && invite.artist_id) {
        try {
          const artist = await base44.asServiceRole.entities.Artist.get(invite.artist_id);
          if (artist?.organization_id) {
            updates.organization_id = artist.organization_id;
            needsUpdate = true;
          }
        } catch (e) {
          console.log(`Could not find artist ${invite.artist_id}`);
        }
      }

      if (needsUpdate) {
        try {
          await base44.asServiceRole.entities.Invite.update(invite.id, updates);
          stats.invitesUpdated++;
        } catch (e) {
          stats.errors.push(`Failed to update invite ${invite.id}: ${e.message}`);
        }
      }
    }

    // 3. Ensure all active ArtistMemberships have proper user_id
    const allArtistMemberships = await base44.asServiceRole.entities.ArtistMembership.list();
    for (const membership of allArtistMemberships) {
      if (membership.status === "active" && membership.email && !membership.user_id) {
        // Try to find user by email
        try {
          const users = await base44.asServiceRole.entities.User.filter({
            email: membership.email.toLowerCase()
          });
          if (users.length > 0) {
            await base44.asServiceRole.entities.ArtistMembership.update(membership.id, {
              user_id: users[0].id
            });
            stats.artistMembersMigrated++;
          }
        } catch (e) {
          console.log(`Could not find user for ${membership.email}`);
        }
      }
    }

    return Response.json({
      success: true,
      message: 'RBAC migration completed',
      stats
    });

  } catch (error) {
    console.error('[MigrateToArtistRBAC] Error:', error);
    return Response.json({ 
      error: error.message || 'Failed to migrate RBAC' 
    }, { status: 500 });
  }
});