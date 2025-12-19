import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Music, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function CollaboratorTrackSelector({ collaborator, tracks, onSuccess }) {
  const [selectedTracks, setSelectedTracks] = useState([]);
  const queryClient = useQueryClient();

  useEffect(() => {
    // Initialize with tracks that already include this collaborator
    const initialSelection = tracks
      .filter(track => (track.allowed_collaborator_ids || []).includes(collaborator.id))
      .map(track => track.id);
    setSelectedTracks(initialSelection);
  }, [collaborator, tracks]);

  const updateTracksMutation = useMutation({
    mutationFn: async () => {
      // Update all tracks
      const updates = tracks.map(track => {
        const currentCollaborators = track.allowed_collaborator_ids || [];
        const shouldInclude = selectedTracks.includes(track.id);
        const isCurrentlyIncluded = currentCollaborators.includes(collaborator.id);

        if (shouldInclude && !isCurrentlyIncluded) {
          return base44.entities.Track.update(track.id, {
            allowed_collaborator_ids: [...currentCollaborators, collaborator.id]
          });
        } else if (!shouldInclude && isCurrentlyIncluded) {
          return base44.entities.Track.update(track.id, {
            allowed_collaborator_ids: currentCollaborators.filter(id => id !== collaborator.id)
          });
        }
        return Promise.resolve();
      });

      await Promise.all(updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tracks"] });
      toast.success("Track access updated!");
      if (onSuccess) onSuccess();
    },
  });

  const toggleTrack = (trackId) => {
    setSelectedTracks(prev =>
      prev.includes(trackId)
        ? prev.filter(id => id !== trackId)
        : [...prev, trackId]
    );
  };

  const selectAll = () => {
    setSelectedTracks(tracks.map(t => t.id));
  };

  const selectNone = () => {
    setSelectedTracks([]);
  };

  const hasChanges = () => {
    const current = tracks
      .filter(track => (track.allowed_collaborator_ids || []).includes(collaborator.id))
      .map(track => track.id)
      .sort()
      .join(',');
    const selected = [...selectedTracks].sort().join(',');
    return current !== selected;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-zinc-400">
          Select tracks that <span className="text-white font-medium">{collaborator.name}</span> can access
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={selectAll}
            className="border-zinc-700 text-zinc-400 hover:text-white text-xs"
          >
            Select All
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={selectNone}
            className="border-zinc-700 text-zinc-400 hover:text-white text-xs"
          >
            Clear
          </Button>
        </div>
      </div>

      <ScrollArea className="h-[300px] rounded-lg border border-zinc-800 bg-zinc-800/30 p-3">
        <div className="space-y-2">
          {tracks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Music className="h-10 w-10 text-zinc-700 mb-2" />
              <p className="text-sm text-zinc-500">No tracks available</p>
            </div>
          ) : (
            tracks.map((track) => {
              const isSelected = selectedTracks.includes(track.id);
              return (
                <div
                  key={track.id}
                  onClick={() => toggleTrack(track.id)}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all",
                    isSelected
                      ? "bg-amber-500/20 border border-amber-500/30"
                      : "bg-zinc-800/50 border border-zinc-800 hover:bg-zinc-800"
                  )}
                >
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => toggleTrack(track.id)}
                    className={cn(
                      isSelected && "border-amber-500 bg-amber-500"
                    )}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-zinc-500 font-mono">{track.track_number}</span>
                      <p className="text-sm font-medium text-white truncate">{track.title}</p>
                    </div>
                    {track.duration && (
                      <p className="text-xs text-zinc-500">{track.duration}</p>
                    )}
                  </div>
                  {isSelected && <Check className="h-4 w-4 text-amber-500" />}
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>

      <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
        <p className="text-sm text-zinc-500">
          {selectedTracks.length} of {tracks.length} tracks selected
        </p>
        <Button
          onClick={() => updateTracksMutation.mutate()}
          disabled={!hasChanges() || updateTracksMutation.isPending}
          className="bg-amber-500 hover:bg-amber-600 text-black"
        >
          {updateTracksMutation.isPending ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}