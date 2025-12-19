import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit, Trash2, CheckCircle, AlertCircle, ChevronDown, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useTrackAccess } from "./useTrackAccess";

const SPLIT_ROLES = [
  "ARTIST", "PRODUCER", "SONGWRITER", "FEATURED_ARTIST", 
  "MIXER", "ENGINEER", "PUBLISHER", "LABEL", "OTHER"
];

const SPLIT_TYPES = [
  { value: "MASTER", label: "Master" },
  { value: "PUBLISHING", label: "Publishing" },
  { value: "PERFORMANCE", label: "Performance" },
  { value: "MECHANICAL", label: "Mechanical" }
];

export default function TrackSplits({ projectId, artistId, tracks }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSplit, setEditingSplit] = useState(null);
  const [selectedTrack, setSelectedTrack] = useState(null);
  const [expandedTracks, setExpandedTracks] = useState({});
  const [formData, setFormData] = useState({
    contributor_name: "",
    contributor_email: "",
    role: "ARTIST",
    split_type: "MASTER",
    percentage: "",
    notes: ""
  });

  const queryClient = useQueryClient();
  const { accessibleTracks, hasFullAccess } = useTrackAccess(projectId, artistId, tracks);

  const { data: allSplits = [] } = useQuery({
    queryKey: ["trackSplits", projectId],
    queryFn: async () => {
      const splits = await base44.entities.Split.filter({ project_id: projectId });
      return splits.filter(s => s.track_id);
    },
    enabled: !!projectId,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Split.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trackSplits"] });
      setIsDialogOpen(false);
      resetForm();
      toast.success("Split added!");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Split.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trackSplits"] });
      setIsDialogOpen(false);
      setEditingSplit(null);
      resetForm();
      toast.success("Split updated!");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Split.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trackSplits"] });
      toast.success("Split removed!");
    },
  });

  const resetForm = () => {
    setFormData({
      contributor_name: "",
      contributor_email: "",
      role: "ARTIST",
      split_type: "MASTER",
      percentage: "",
      notes: ""
    });
  };

  const handleEdit = (split) => {
    setFormData({
      contributor_name: split.contributor_name || "",
      contributor_email: split.contributor_email || "",
      role: split.role || "ARTIST",
      split_type: split.split_type || "MASTER",
      percentage: split.percentage?.toString() || "",
      notes: split.notes || ""
    });
    setEditingSplit(split);
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.contributor_name || !formData.percentage || !selectedTrack) {
      toast.error("Please fill in required fields");
      return;
    }

    const data = {
      project_id: projectId,
      artist_id: artistId,
      track_id: selectedTrack.id,
      ...formData,
      percentage: parseFloat(formData.percentage)
    };

    if (editingSplit) {
      updateMutation.mutate({ id: editingSplit.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const getTrackSplits = (trackId, splitType) => {
    return allSplits.filter(s => s.track_id === trackId && s.split_type === splitType);
  };

  const getTotalPercentage = (trackId, splitType) => {
    return getTrackSplits(trackId, splitType).reduce((sum, s) => sum + (s.percentage || 0), 0);
  };

  const toggleTrack = (trackId) => {
    setExpandedTracks(prev => ({ ...prev, [trackId]: !prev[trackId] }));
  };

  return (
    <div className="space-y-4">
      {accessibleTracks.map((track) => {
        const isExpanded = expandedTracks[track.id];
        const trackHasSplits = allSplits.some(s => s.track_id === track.id);

        return (
          <Card key={track.id} className="bg-zinc-900/50 border-zinc-800">
            <Collapsible open={isExpanded} onOpenChange={() => toggleTrack(track.id)}>
              <CardHeader className="cursor-pointer" onClick={() => toggleTrack(track.id)}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-400">
                        {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </Button>
                    </CollapsibleTrigger>
                    <CardTitle className="text-white text-base">
                      {track.track_number}. {track.title}
                    </CardTitle>
                    {trackHasSplits && <Badge variant="outline" className="border-green-500/30 text-green-400 text-xs">Has Splits</Badge>}
                  </div>
                  {hasFullAccess && (
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTrack(track);
                        setIsDialogOpen(true);
                      }}
                      size="sm"
                      className="bg-amber-500 hover:bg-amber-600 text-black"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Split
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CollapsibleContent>
                <CardContent className="space-y-4">
                  {SPLIT_TYPES.map((type) => {
                    const typeSplits = getTrackSplits(track.id, type.value);
                    const total = getTotalPercentage(track.id, type.value);
                    const isComplete = total === 100;

                    if (typeSplits.length === 0 && !hasFullAccess) return null;

                    return (
                      <div key={type.value} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-medium text-zinc-400">{type.label}</h4>
                            {isComplete ? (
                              <CheckCircle className="h-3 w-3 text-green-500" />
                            ) : total > 0 ? (
                              <AlertCircle className="h-3 w-3 text-amber-500" />
                            ) : null}
                          </div>
                          <span className={cn(
                            "text-sm font-medium",
                            total === 100 ? "text-green-400" : total > 100 ? "text-red-400" : "text-amber-400"
                          )}>
                            {total}%
                          </span>
                        </div>
                        <Progress value={total} className="h-1.5 bg-zinc-800" />
                        {typeSplits.length > 0 && (
                          <div className="space-y-1 mt-2">
                            {typeSplits.map((split) => (
                              <div
                                key={split.id}
                                className="flex items-center justify-between p-2 rounded-lg bg-zinc-800/50 text-sm"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="text-white">{split.contributor_name}</span>
                                  <Badge variant="outline" className="border-zinc-700 text-zinc-500 text-xs">
                                    {split.role}
                                  </Badge>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-amber-500">{split.percentage}%</span>
                                  {hasFullAccess && (
                                    <>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => {
                                          setSelectedTrack(track);
                                          handleEdit(split);
                                        }}
                                        className="h-6 w-6 text-zinc-500 hover:text-white"
                                      >
                                        <Edit className="h-3 w-3" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => deleteMutation.mutate(split.id)}
                                        className="h-6 w-6 text-zinc-500 hover:text-red-400"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </CollapsibleContent>
            </Collapsible>
          </Card>
        );
      })}

      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsDialogOpen(false);
          setEditingSplit(null);
          setSelectedTrack(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingSplit ? "Edit Split" : "Add Split"} - {selectedTrack?.title}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Contributor Name *</Label>
              <Input
                value={formData.contributor_name}
                onChange={(e) => setFormData({ ...formData, contributor_name: e.target.value })}
                placeholder="John Doe"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Email</Label>
              <Input
                type="email"
                value={formData.contributor_email}
                onChange={(e) => setFormData({ ...formData, contributor_email: e.target.value })}
                placeholder="john@example.com"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Role *</Label>
              <Select
                value={formData.role}
                onValueChange={(value) => setFormData({ ...formData, role: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  {SPLIT_ROLES.map((role) => (
                    <SelectItem key={role} value={role} className="text-zinc-300">
                      {role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Split Type *</Label>
              <Select
                value={formData.split_type}
                onValueChange={(value) => setFormData({ ...formData, split_type: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  {SPLIT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value} className="text-zinc-300">
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Percentage *</Label>
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={formData.percentage}
                onChange={(e) => setFormData({ ...formData, percentage: e.target.value })}
                placeholder="25"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Notes</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional information..."
                className="bg-zinc-800 border-zinc-700 text-white min-h-20"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDialogOpen(false);
                setEditingSplit(null);
                setSelectedTrack(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.contributor_name || !formData.percentage}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingSplit ? "Save Changes" : "Add Split"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}