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

      // CRITICAL: Ensure Owner membership exists for organizations created by user
      try {
        await base44.functions.invoke('ensureOwnerMembership');
      } catch (error) {
        console.error("Failed to ensure owner membership:", error);
      }

      // Fetch organization membership (Owner/Admin/Member)
      const orgMemberships = await base44.entities.OrganizationMembership.filter({
        user_id: user.id,
        status: "active"
      });
      setOrganizationMembership(orgMemberships[0] || null);

      // Fetch artist memberships (SINGLE SOURCE OF TRUTH for artist access)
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

  // Organization-level permissions (EXPLICIT: org_role field)
  const isOwner = organizationMembership?.org_role === "Owner";
  const isAdmin = organizationMembership?.org_role === "Admin";
  const canManageOrganization = isOwner || isAdmin;
  const isMember = organizationMembership?.org_role === "Member";

  // Artist-level permissions (EXPLICIT: ArtistMembership is the ONLY way to access artists)
  const isArtistAdmin = (artistId) => {
    // Owner/Admin do NOT automatically have artist access - must be explicit member
    const membership = artistMemberships.find(m => m.artist_id === artistId);
    return membership?.role === "ArtistAdmin";
  };

  const canAccessArtist = (artistId) => {
    // Owner/Admin do NOT automatically have artist access - must be explicit member
    return artistMemberships.some(m => m.artist_id === artistId);
  };

  const getAccessibleArtistIds = () => {
    // ONLY return artists the user is explicitly a member of
    // Owner/Admin do NOT automatically see all artists
    return artistMemberships.map(m => m.artist_id);
  };

  const getArtistRole = (artistId) => {
    if (canManageOrganization) return "ArtistAdmin";
    const membership = artistMemberships.find(m => m.artist_id === artistId);
    return membership?.role || null;
  };

  // Permission check (ArtistMembership is the ONLY source of truth for artist access)
  const hasPermission = (area, action, artistId = null) => {
    // Owner/Admin do NOT automatically have artist permissions
    // They can manage org-level settings but NOT artist data

    // Check artist access
    if (!artistId) return false;
    
    const membership = artistMemberships.find(m => m.artist_id === artistId);
    if (!membership) return false;

    // ArtistAdmin has all permissions for that artist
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
    isMember,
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