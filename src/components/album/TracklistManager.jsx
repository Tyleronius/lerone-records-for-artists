import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit, Trash2, GripVertical, Music2, Save, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useTrackAccess } from "./useTrackAccess";

const TRACK_STATUSES = ["WRITING", "DEMO", "RECORDING", "MIX", "MASTER", "COMPLETE"];

export default function TracklistManager({ projectId, artistId }) {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTrack, setEditingTrack] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    duration: "",
    isrc: "",
    writers: "",
    producers: "",
    status: "WRITING",
    notes: ""
  });

  const { data: tracks = [] } = useQuery({
    queryKey: ["tracks", projectId],
    queryFn: () => base44.entities.Track.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const { accessibleTracks, hasFullAccess } = useTrackAccess(projectId, artistId, tracks);
  const sortedTracks = [...accessibleTracks].sort((a, b) => a.track_number - b.track_number);

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Track.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tracks"] });
      toast.success("Track added");
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Track.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tracks"] });
      toast.success("Track updated");
      setEditingTrack(null);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Track.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tracks"] });
      toast.success("Track deleted");
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      duration: "",
      isrc: "",
      writers: "",
      producers: "",
      status: "WRITING",
      notes: ""
    });
    setIsDialogOpen(false);
  };

  const handleEdit = (track) => {
    setFormData({
      title: track.title || "",
      duration: track.duration || "",
      isrc: track.isrc || "",
      writers: track.writers?.join(", ") || "",
      producers: track.producers?.join(", ") || "",
      status: track.status || "WRITING",
      notes: track.notes || ""
    });
    setEditingTrack(track);
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    const trackData = {
      project_id: projectId,
      artist_id: artistId,
      track_number: editingTrack ? editingTrack.track_number : tracks.length + 1,
      title: formData.title,
      duration: formData.duration,
      isrc: formData.isrc,
      writers: formData.writers ? formData.writers.split(",").map(w => w.trim()) : [],
      producers: formData.producers ? formData.producers.split(",").map(p => p.trim()) : [],
      status: formData.status,
      notes: formData.notes,
      allowed_collaborator_ids: editingTrack?.allowed_collaborator_ids || []
    };

    if (editingTrack) {
      updateMutation.mutate({ id: editingTrack.id, data: trackData });
    } else {
      createMutation.mutate(trackData);
    }
  };

  const handleDragEnd = async (result) => {
    if (!result.destination) return;

    const reordered = Array.from(sortedTracks);
    const [moved] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, moved);

    // Update track numbers
    for (let i = 0; i < reordered.length; i++) {
      if (reordered[i].track_number !== i + 1) {
        await base44.entities.Track.update(reordered[i].id, {
          ...reordered[i],
          track_number: i + 1
        });
      }
    }
    queryClient.invalidateQueries({ queryKey: ["tracks"] });
  };

  const getStatusColor = (status) => {
    const colors = {
      WRITING: "bg-zinc-500/20 text-zinc-400",
      DEMO: "bg-blue-500/20 text-blue-400",
      RECORDING: "bg-purple-500/20 text-purple-400",
      MIX: "bg-amber-500/20 text-amber-400",
      MASTER: "bg-green-500/20 text-green-400",
      COMPLETE: "bg-emerald-500/20 text-emerald-400",
    };
    return colors[status] || colors.WRITING;
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="text-lg text-white flex items-center gap-2">
          <Music2 className="h-5 w-5 text-amber-500" />
          Tracklist ({tracks.length} tracks)
        </CardTitle>
        {hasFullAccess && (
          <Button
            onClick={() => {
              resetForm();
              setEditingTrack(null);
              setIsDialogOpen(true);
            }}
            size="sm"
            className="bg-amber-500 hover:bg-amber-600 text-black"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Track
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {sortedTracks.length === 0 ? (
          <div className="text-center py-8">
            <Music2 className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No tracks yet</p>
            <p className="text-sm text-zinc-600 mt-1">Add tracks to build your album</p>
          </div>
        ) : (
          <DragDropContext onDragEnd={handleDragEnd}>
            <Droppable droppableId="tracklist">
              {(provided) => (
                <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-2">
                  {sortedTracks.map((track, index) => (
                    <Draggable key={track.id} draggableId={track.id} index={index}>
                      {(provided) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          className="flex items-center gap-3 p-3 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 border border-zinc-700 transition-colors"
                        >
                          <div {...provided.dragHandleProps}>
                            <GripVertical className="h-5 w-5 text-zinc-500 cursor-grab" />
                          </div>
                          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-zinc-700 text-white text-sm font-bold">
                            {track.track_number}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-semibold text-white truncate">{track.title}</h4>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <Badge className={cn("text-xs", getStatusColor(track.status))}>
                                {track.status}
                              </Badge>
                              {track.duration && (
                                <span className="text-xs text-zinc-500">{track.duration}</span>
                              )}
                              {track.writers?.length > 0 && (
                                <span className="text-xs text-zinc-500">
                                  Writers: {track.writers.join(", ")}
                                </span>
                              )}
                            </div>
                          </div>
                          {hasFullAccess && (
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEdit(track)}
                                className="text-zinc-400 hover:text-white h-8 w-8"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => deleteMutation.mutate(track.id)}
                                className="text-zinc-400 hover:text-red-400 h-8 w-8"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        )}
      </CardContent>

      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsDialogOpen(false);
          setEditingTrack(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingTrack ? "Edit Track" : "Add Track"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Track Title *</Label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., Summer Nights"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Duration</Label>
                <Input
                  value={formData.duration}
                  onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                  placeholder="e.g., 3:45"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Status</Label>
                <Select value={formData.status} onValueChange={(value) => setFormData({ ...formData, status: value })}>
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {TRACK_STATUSES.map((status) => (
                      <SelectItem key={status} value={status} className="text-zinc-300">
                        {status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">ISRC Code</Label>
                <Input
                  value={formData.isrc}
                  onChange={(e) => setFormData({ ...formData, isrc: e.target.value })}
                  placeholder="e.g., USRC17607839"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Writers (comma-separated)</Label>
              <Input
                value={formData.writers}
                onChange={(e) => setFormData({ ...formData, writers: e.target.value })}
                placeholder="e.g., John Doe, Jane Smith"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Producers (comma-separated)</Label>
              <Input
                value={formData.producers}
                onChange={(e) => setFormData({ ...formData, producers: e.target.value })}
                placeholder="e.g., Producer A, Producer B"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Notes</Label>
              <Input
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional notes..."
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDialogOpen(false);
                setEditingTrack(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.title || createMutation.isPending || updateMutation.isPending}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              <Save className="h-4 w-4 mr-2" />
              {editingTrack ? "Update" : "Add"} Track
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}