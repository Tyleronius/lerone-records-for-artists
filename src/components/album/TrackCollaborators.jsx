import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Users, Lock, Unlock, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useTrackAccess } from "./useTrackAccess";

export default function TrackCollaborators({ projectId, artistId, tracks }) {
  const queryClient = useQueryClient();
  const [trackPermissions, setTrackPermissions] = useState({});
  const { accessibleTracks, hasFullAccess } = useTrackAccess(projectId, artistId, tracks);

  const { data: collaborators = [] } = useQuery({
    queryKey: ["collaborators", projectId],
    queryFn: () => base44.entities.ProjectCollaborator.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const updateTrackMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Track.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tracks"] });
      toast.success("Track permissions updated");
    },
  });

  const toggleCollaboratorAccess = (trackId, collaboratorId) => {
    setTrackPermissions(prev => {
      const current = prev[trackId] || [];
      const updated = current.includes(collaboratorId)
        ? current.filter(id => id !== collaboratorId)
        : [...current, collaboratorId];
      return { ...prev, [trackId]: updated };
    });
  };

  const savePermissions = async (track) => {
    const allowedCollaborators = trackPermissions[track.id] || track.allowed_collaborator_ids || [];
    await updateTrackMutation.mutateAsync({
      id: track.id,
      data: {
        ...track,
        allowed_collaborator_ids: allowedCollaborators
      }
    });
  };

  React.useEffect(() => {
    const initialPermissions = {};
    tracks.forEach(track => {
      initialPermissions[track.id] = track.allowed_collaborator_ids || [];
    });
    setTrackPermissions(initialPermissions);
  }, [tracks]);

  if (collaborators.length === 0) {
    return (
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Users className="h-12 w-12 text-zinc-700 mb-3" />
          <p className="text-zinc-500">No collaborators added yet</p>
        </CardContent>
      </Card>
    );
  }

  if (!hasFullAccess) {
    return (
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Lock className="h-12 w-12 text-zinc-700 mb-3" />
          <p className="text-zinc-500">You don't have permission to manage track access</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {tracks.map((track) => {
        const trackCollaboratorIds = trackPermissions[track.id] || [];
        const hasChanges = JSON.stringify(trackCollaboratorIds.sort()) !== JSON.stringify((track.allowed_collaborator_ids || []).sort());

        return (
          <Card key={track.id} className="bg-zinc-900/50 border-zinc-800">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-500/20 text-amber-500 text-sm font-bold">
                    {track.track_number}
                  </div>
                  <div>
                    <CardTitle className="text-lg text-white">{track.title}</CardTitle>
                    <p className="text-xs text-zinc-500 mt-1">
                      {trackCollaboratorIds.length === 0 ? (
                        <span className="flex items-center gap-1">
                          <Unlock className="h-3 w-3" />
                          All collaborators have access
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <Lock className="h-3 w-3" />
                          Limited to {trackCollaboratorIds.length} collaborator{trackCollaboratorIds.length !== 1 ? 's' : ''}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                {hasChanges && (
                  <Button
                    onClick={() => savePermissions(track)}
                    size="sm"
                    className="bg-amber-500 hover:bg-amber-600 text-black"
                  >
                    <Save className="h-4 w-4 mr-2" />
                    Save
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-2 gap-3">
                {collaborators.map((collaborator) => {
                  const hasAccess = trackCollaboratorIds.includes(collaborator.id) || trackCollaboratorIds.length === 0;

                  return (
                    <label
                      key={collaborator.id}
                      className={cn(
                        "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors border",
                        hasAccess
                          ? "bg-green-500/5 border-green-500/30 hover:bg-green-500/10"
                          : "bg-zinc-800/50 border-zinc-700 hover:bg-zinc-800"
                      )}
                    >
                      <Checkbox
                        checked={trackCollaboratorIds.includes(collaborator.id)}
                        onCheckedChange={() => toggleCollaboratorAccess(track.id, collaborator.id)}
                        className="border-zinc-600"
                      />
                      <Avatar className="h-8 w-8 border border-zinc-700">
                        <AvatarImage src={collaborator.profile_image} />
                        <AvatarFallback className="bg-zinc-800 text-amber-500 text-xs">
                          {collaborator.name?.charAt(0)?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-medium text-sm truncate">{collaborator.name}</p>
                        <p className="text-xs text-zinc-500">{collaborator.role || "Collaborator"}</p>
                      </div>
                      {hasAccess && trackCollaboratorIds.length > 0 && (
                        <Badge className="bg-green-500/20 text-green-400 text-xs">Access</Badge>
                      )}
                    </label>
                  );
                })}
              </div>
              <p className="text-xs text-zinc-500 mt-4">
                💡 Tip: Leave all unchecked to grant access to all collaborators, or select specific collaborators to limit access to this track only.
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}