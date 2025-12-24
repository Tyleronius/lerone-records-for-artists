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
  const [artistMemberships, setArtistMemberships] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [artists, setArtists] = useState([]);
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

      // Fetch organization membership (Owner/Admin only)
      const orgMemberships = await base44.entities.OrganizationMembership.filter({
        user_id: user.id,
        status: "active"
      });
      setOrganizationMembership(orgMemberships[0] || null);

      // Fetch artist memberships (SINGLE SOURCE OF TRUTH)
      const memberships = await base44.entities.ArtistMembership.filter({
        user_id: user.id,
        status: "active"
      });
      setArtistMemberships(memberships);

      // Fetch organizations and artists for reference
      const orgs = await base44.entities.Organization.list();
      const allArtists = await base44.entities.Artist.list();
      setOrganizations(orgs);
      setArtists(allArtists);

    } catch (error) {
      console.error("Error loading permissions:", error);
    } finally {
      setLoading(false);
    }
  };

  // Organization-level permissions
  const isOwner = organizationMembership?.role === "Owner" || organizationMembership?.org_role === "Owner";
  const isAdmin = organizationMembership?.role === "Admin" || organizationMembership?.org_role === "Admin";
  const canManageOrganization = isOwner || isAdmin;

  // Artist-level permissions
  const isArtistAdmin = (artistId) => {
    if (canManageOrganization) return true;
    const membership = artistMemberships.find(m => m.artist_id === artistId);
    return membership?.role === "ArtistAdmin";
  };

  const canAccessArtist = (artistId) => {
    if (canManageOrganization) return true;
    return artistMemberships.some(m => m.artist_id === artistId);
  };

  const getAccessibleArtistIds = () => {
    // If user is org owner/admin, return all artists in their organization
    if (canManageOrganization && organizationMembership?.organization_id) {
      const orgArtists = artists.filter(a => 
        a.organization_id === organizationMembership.organization_id
      );
      return orgArtists.map(a => a.id);
    }
    // Otherwise return only artists they're directly a member of
    return artistMemberships.map(m => m.artist_id);
  };

  const getArtistRole = (artistId) => {
    if (canManageOrganization) return "ArtistAdmin";
    const membership = artistMemberships.find(m => m.artist_id === artistId);
    return membership?.role || null;
  };

  // Simplified permissions - Artist membership = full access
  const hasPermission = (area, action, artistId = null) => {
    // Organization admins have all permissions
    if (canManageOrganization) return true;

    // Check artist access
    if (!artistId) return false;
    
    const membership = artistMemberships.find(m => m.artist_id === artistId);
    if (!membership) return false;

    // ArtistAdmin has all permissions
    if (membership.role === "ArtistAdmin") return true;

    // ArtistMember has read + basic create/edit
    if (membership.role === "ArtistMember") {
      // Can view everything
      if (action === "view") return true;
      
      // Can create/edit most things
      if (["create", "edit", "upload", "send"].includes(action)) return true;
      
      // Cannot delete or manage team
      if (["delete", "invite", "remove", "manage"].includes(action)) return false;
    }

    return false;
  };

  const value = {
    organizationMembership,
    artistMemberships,
    organizations,
    artists,
    loading,
    isOwner,
    isAdmin,
    canManageOrganization,
    isArtistAdmin,
    canAccessArtist,
    getAccessibleArtistIds,
    getArtistRole,
    hasPermission,
    refreshPermissions: loadPermissions
  };

  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
};