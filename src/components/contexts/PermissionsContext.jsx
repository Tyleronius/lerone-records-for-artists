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
  const [orgMembership, setOrgMembership] = useState(null);
  const [bandMemberships, setBandMemberships] = useState([]);
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadPermissions();
    } else {
      setLoading(false);
    }
  }, [user]);

  const loadPermissions = async () => {
    try {
      // Load organization membership
      const orgMemberships = await base44.entities.OrganizationMembership.filter({
        user_id: user.id,
        status: "active"
      });

      if (orgMemberships.length > 0) {
        const membership = orgMemberships[0];
        setOrgMembership(membership);

        // Load organization
        const org = await base44.entities.Organization.get(membership.organization_id);
        setOrganization(org);

        // Load band memberships
        const bands = await base44.entities.BandMembership.filter({
          user_id: user.id,
          status: "active"
        });
        setBandMemberships(bands);
      }
    } catch (error) {
      console.error("Error loading permissions:", error);
    } finally {
      setLoading(false);
    }
  };

  // Permission checks
  // Check both User.role (built-in) and OrganizationMembership.org_role
  const isOwner = user?.role === "admin" || orgMembership?.org_role === "Owner";
  const isAdmin = user?.role === "admin" || orgMembership?.org_role === "Admin" || isOwner;
  const isOrgManager = orgMembership?.org_role === "Manager";
  const isOrgMember = orgMembership?.org_role === "Member";

  const canAccessBilling = isOwner && organization?.billing_enabled;
  const canManageOrg = isOwner || isAdmin;
  const canCreateBands = isOwner || isAdmin;
  const canInviteUsers = isOwner || isAdmin;

  const isBandManager = (bandId) => {
    if (isAdmin) return true; // Admins can manage all bands
    const membership = bandMemberships.find(m => m.band_id === bandId);
    return membership?.band_role === "Manager";
  };

  const canAccessBand = (bandId) => {
    if (isAdmin) return true;
    return bandMemberships.some(m => m.band_id === bandId);
  };

  const getAccessibleBandIds = () => {
    if (loading) return [];
    if (isAdmin) return "all";
    return bandMemberships.map(m => m.band_id);
  };

  const getManagedBandIds = () => {
    if (loading) return [];
    if (isAdmin) return "all";
    return bandMemberships
      .filter(m => m.band_role === "Manager")
      .map(m => m.band_id);
  };

  const refetchPermissions = () => {
    if (user) {
      loadPermissions();
    }
  };

  return (
    <PermissionsContext.Provider
      value={{
        orgMembership,
        bandMemberships,
        organization,
        loading,
        // Role checks
        isOwner,
        isAdmin,
        isOrgManager,
        isOrgMember,
        // Permission checks
        canAccessBilling,
        canManageOrg,
        canCreateBands,
        canInviteUsers,
        isBandManager,
        canAccessBand,
        getAccessibleBandIds,
        getManagedBandIds,
        refetchPermissions
      }}
    >
      {children}
    </PermissionsContext.Provider>
  );
};