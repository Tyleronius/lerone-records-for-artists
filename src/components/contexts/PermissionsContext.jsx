import React, { createContext, useContext } from "react";

const PermissionsContext = createContext();

export const usePermissions = () => {
  const context = useContext(PermissionsContext);
  if (!context) {
    throw new Error("usePermissions must be used within PermissionsProvider");
  }
  return context;
};

export const PermissionsProvider = ({ children, user }) => {
  // NO PERMISSIONS - All users have full access
  const value = {
    organizationMembership: null,
    artistMemberships: [],
    organizations: [],
    artists: [],
    loading: false,
    isOwner: true,
    isAdmin: true,
    isMember: true,
    canManageOrganization: true,
    isArtistAdmin: () => true,
    canAccessArtist: () => true,
    getAccessibleArtistIds: () => null, // null means all artists
    getArtistRole: () => "ArtistAdmin",
    hasPermission: () => true,
    refreshPermissions: () => {}
  };

  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
};