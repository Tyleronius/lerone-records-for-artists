import React, { createContext, useContext, useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";

const AppContext = createContext();

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useAppContext must be used within AppContextProvider");
  }
  return context;
};

export const AppContextProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const [permissions, setPermissions] = useState(null);

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);

      // Load permissions
      const orgMemberships = await base44.entities.OrganizationMembership.filter({
        user_id: userData.id,
        status: "active"
      });
      const artistMemberships = await base44.entities.ArtistMembership.filter({
        user_id: userData.id,
        status: "active"
      });

      const isOrgOwnerOrAdmin = orgMemberships.some(m => m.org_role === "Owner" || m.org_role === "Admin");
      const isArtistAdmin = artistMemberships.some(m => m.artist_role === "ArtistAdmin");
      const accessibleArtistIds = isOrgOwnerOrAdmin ? "all" : artistMemberships.map(m => m.artist_id);

      setPermissions({ 
        isOrgOwnerOrAdmin, 
        isArtistAdmin,
        accessibleArtistIds, 
        artistMemberships,
        orgMemberships
      });
    } catch (e) {
      console.log("Not logged in");
    } finally {
      setIsLoadingUser(false);
    }
  };

  const { data: artists = [] } = useQuery({
    queryKey: ["artists", permissions?.accessibleArtistIds],
    queryFn: async () => {
      const allArtists = await base44.entities.Artist.list();
      // Filter artists based on permissions
      if (permissions?.accessibleArtistIds === "all") {
        return allArtists;
      }
      return allArtists.filter(a => permissions?.accessibleArtistIds?.includes(a.id));
    },
    enabled: !!user && !!permissions,
  });

  useEffect(() => {
    if (artists.length > 0 && !selectedArtist) {
      setSelectedArtist(artists[0]);
    } else if (selectedArtist && !artists.find(a => a.id === selectedArtist.id)) {
      // Reset if currently selected artist is no longer accessible
      setSelectedArtist(artists[0] || null);
    }
  }, [artists]);

  const value = {
    user,
    setUser,
    selectedArtist,
    setSelectedArtist,
    artists,
    isLoadingUser,
    refreshUser: loadUser,
    permissions,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};