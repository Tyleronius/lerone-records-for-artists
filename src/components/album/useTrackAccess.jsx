import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

export function useTrackAccess(projectId, artistId, allTracks) {
  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: () => base44.auth.me(),
    staleTime: Infinity,
  });

  const { data: bandMembers = [] } = useQuery({
    queryKey: ["bandMembers"],
    queryFn: () => base44.entities.BandMember.list(),
  });

  const { data: collaborators = [] } = useQuery({
    queryKey: ["collaborators", projectId],
    queryFn: () => base44.entities.ProjectCollaborator.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const accessibleTracks = useMemo(() => {
    if (!user || !allTracks) return [];

    // Check if user is admin
    const isAdmin = user.user_role === "LABEL_ADMIN";
    if (isAdmin) return allTracks;

    // Check if user is a band member of this artist
    const isBandMember = bandMembers.some(
      m => m.user_id === user.id && m.artist_id === artistId
    );
    if (isBandMember) return allTracks;

    // Check if user is a collaborator
    const userCollaborator = collaborators.find(c => c.user_email === user.email);
    if (!userCollaborator) return [];

    // If collaborator has full project access, show all tracks
    if (userCollaborator.has_full_project_access) return allTracks;

    // Filter tracks based on allowed_collaborator_ids
    return allTracks.filter(track => {
      const allowedCollaborators = track.allowed_collaborator_ids || [];
      // If no specific collaborators are set, all collaborators have access
      if (allowedCollaborators.length === 0) return true;
      // Otherwise, check if user's collaborator ID is in the allowed list
      return allowedCollaborators.includes(userCollaborator.id);
    });
  }, [user, allTracks, bandMembers, collaborators, artistId]);

  const hasFullAccess = useMemo(() => {
    if (!user) return false;
    const isAdmin = user.user_role === "LABEL_ADMIN";
    const isBandMember = bandMembers.some(
      m => m.user_id === user.id && m.artist_id === artistId
    );
    return isAdmin || isBandMember;
  }, [user, bandMembers, artistId]);

  return { accessibleTracks, hasFullAccess };
}