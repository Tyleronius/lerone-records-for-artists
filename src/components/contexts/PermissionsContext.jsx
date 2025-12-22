import React, { createContext, useContext, useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";

const PermissionsContext = createContext();

export const usePermissions = () => {
  const context = useContext(PermissionsContext);
  if (!context) {
    throw new Error("usePermissions must be used within PermissionsProvider");
  }
  return context;
};

export const PermissionsProvider = ({ children, user }) => {
  const [organizationMembership, setOrganizationMembership] = useState(null);
  const [bandMemberships, setBandMemberships] = useState([]);
  const [customRoles, setCustomRoles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadPermissions();
    } else {
      setLoading(false);
    }
  }, [user?.id]);

  const loadPermissions = async () => {
    if (!user?.id) return;

    try {
      setLoading(true);

      // Fetch organization membership
      const orgMemberships = await base44.entities.OrganizationMembership.filter({
        user_id: user.id,
        status: "active"
      });

      // Check for expired access
      const now = new Date();
      const validOrgMembership = orgMemberships.find(om => {
        if (!om.access_expires_at) return true;
        return new Date(om.access_expires_at) > now;
      });

      if (validOrgMembership) {
        setOrganizationMembership(validOrgMembership);

        // Fetch band memberships
        const allBandMemberships = await base44.entities.BandMembership.filter({
          user_id: user.id
        });

        // Filter out expired memberships
        const validBandMemberships = allBandMemberships.filter(bm => {
          if (bm.status === "expired" || bm.status === "inactive") return false;
          if (!bm.access_expires_at) return true;
          return new Date(bm.access_expires_at) > now;
        });

        setBandMemberships(validBandMemberships);

        // Fetch custom roles
        const roles = await base44.entities.CustomRole.filter({
          organization_id: validOrgMembership.organization_id,
          is_active: true
        });
        setCustomRoles(roles);

        // Auto-expire memberships if needed
        const expiredMemberships = allBandMemberships.filter(bm => {
          if (!bm.access_expires_at) return false;
          return new Date(bm.access_expires_at) <= now && bm.status !== "expired";
        });

        for (const expired of expiredMemberships) {
          await base44.entities.BandMembership.update(expired.id, { status: "expired" });
          
          // Log the expiration
          await base44.entities.PermissionAuditLog.create({
            organization_id: expired.organization_id,
            band_id: expired.band_id,
            actor_id: "system",
            actor_name: "System",
            target_user_id: user.id,
            target_user_email: user.email,
            action: "access_expired",
            details: {
              expiry_date: expired.access_expires_at
            }
          });
        }
      } else {
        setOrganizationMembership(null);
        setBandMemberships([]);
      }
    } catch (error) {
      console.error("Error loading permissions:", error);
    } finally {
      setLoading(false);
    }
  };

  // Get custom role permissions for a user
  const getCustomRolePermissions = (membership) => {
    if (!membership?.custom_role_id) return null;
    const role = customRoles.find(r => r.id === membership.custom_role_id);
    return role?.permissions || null;
  };

  // Check if user has specific permission
  const hasPermission = (area, action, bandId = null) => {
    if (isOwner || isAdmin) return true;

    let membership = organizationMembership;
    if (bandId) {
      membership = bandMemberships.find(bm => bm.band_id === bandId);
    }

    if (!membership) return false;

    const customPerms = getCustomRolePermissions(membership);
    if (customPerms && customPerms[area]) {
      return customPerms[area][action] === true;
    }

    // Default permissions based on role
    if (membership.band_role === "Manager" || membership.org_role === "Manager") {
      return true;
    }

    // Default member permissions
    const defaultMemberPerms = {
      projects: { view: true, create: false, edit: false, delete: false },
      files: { view: true, upload: false, delete: false, download: true },
      tasks: { view: true, create: false, edit: false, delete: false, assign: false },
      calendar: { view: true, create: false, edit: false, delete: false },
      team: { view: true, invite: false, edit: false, remove: false },
      chat: { view: true, send: true },
      branding: { view: true, edit: false },
      analytics: { view: false }
    };

    return defaultMemberPerms[area]?.[action] || false;
  };

  // Basic role checks
  const isOwner = organizationMembership?.org_role === "Owner";
  const isAdmin = user?.role === "admin" || organizationMembership?.org_role === "Admin";
  const canManageOrg = isOwner || isAdmin || organizationMembership?.org_role === "Manager";
  const canCreateBands = isOwner || isAdmin || organizationMembership?.org_role === "Manager";
  const canAccessBilling = isOwner || isAdmin;
  const canInviteUsers = isOwner || isAdmin || organizationMembership?.org_role === "Manager";

  const isBandManager = (bandId) => {
    if (isOwner || isAdmin) return true;
    const membership = bandMemberships.find(bm => bm.band_id === bandId);
    return membership?.band_role === "Manager";
  };

  const canAccessBand = (bandId) => {
    if (isOwner || isAdmin) return true;
    return bandMemberships.some(bm => bm.band_id === bandId && bm.status === "active");
  };

  const getAccessibleBandIds = () => {
    if (isOwner || isAdmin) return "all";
    return bandMemberships.filter(bm => bm.status === "active").map(bm => bm.band_id);
  };

  const getManagedBandIds = () => {
    if (isOwner || isAdmin) return "all";
    return bandMemberships
      .filter(bm => bm.band_role === "Manager" && bm.status === "active")
      .map(bm => bm.band_id);
  };

  const value = {
    organizationMembership,
    bandMemberships,
    customRoles,
    loading,
    isOwner,
    isAdmin,
    canManageOrg,
    canCreateBands,
    canAccessBilling,
    canInviteUsers,
    isBandManager,
    canAccessBand,
    getAccessibleBandIds,
    getManagedBandIds,
    hasPermission,
    getCustomRolePermissions,
    refreshPermissions: loadPermissions
  };

  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
};