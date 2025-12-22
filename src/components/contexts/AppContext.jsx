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

  const { data: artists = [] } = useQuery({
    queryKey: ["artists"],
    queryFn: () => base44.entities.Artist.list(),
  });

  const { data: bandMembers = [] } = useQuery({
    queryKey: ["bandMembers"],
    queryFn: () => base44.entities.BandMember.list(),
  });

  useEffect(() => {
    loadUser();
  }, []);

  useEffect(() => {
    if (artists.length > 0 && !selectedArtist) {
      setSelectedArtist(artists[0]);
    }
  }, [artists]);

  const loadUser = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);
    } catch (e) {
      console.log("Not logged in - using guest access for testing");
      // Temporary: Allow guest access for testing
      setUser({
        id: 'guest',
        email: 'guest@testing.com',
        full_name: 'Guest User',
        user_role: 'LABEL_ADMIN'
      });
    } finally {
      setIsLoadingUser(false);
    }
  };

  const isAdmin = user?.user_role === "LABEL_ADMIN" || !user?.user_role;
  const userArtistIds = isAdmin ? [] : bandMembers.filter(m => m.user_id === user?.id).map(m => m.artist_id);
  const isBandMember = isAdmin || userArtistIds.length > 0;

  const value = {
    user,
    setUser,
    selectedArtist,
    setSelectedArtist,
    artists,
    bandMembers,
    isLoadingUser,
    isAdmin,
    isBandMember,
    userArtistIds,
    refreshUser: loadUser,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};