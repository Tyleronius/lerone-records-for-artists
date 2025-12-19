import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Edit, AlertCircle, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const SPLIT_ROLES = [
  "ARTIST",
  "FEATURED_ARTIST",
  "PRODUCER",
  "CO_PRODUCER",
  "SONGWRITER",
  "COMPOSER",
  "ENGINEER",
  "MIXER",
  "MASTERING",
  "PUBLISHER",
  "LABEL",
  "OTHER"
];

const SPLIT_TYPES = ["MASTER", "PUBLISHING", "BOTH"];

export default function SplitsManager({ projectId, artistId, tracks = [], projectType }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSplit, setEditingSplit] = useState(null);
  const [selectedTrack, setSelectedTrack] = useState(null);
  const [formData, setFormData] = useState({
    collaborator_name: "",
    role: "ARTIST",
    split_percentage: 0,
    split_type: "MASTER",
    notes: "",
    contact_info: ""
  });

  const queryClient = useQueryClient();

  const { data: splits = [] } = useQuery({
    queryKey: ["splits", projectId],
    queryFn: () => base44.entities.Split.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const { data: collaborators = [] } = useQuery({
    queryKey: ["projectCollaborators", projectId],
    queryFn: () => base44.entities.ProjectCollaborator.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Split.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["splits"] });
      setIsDialogOpen(false);
      resetForm();
      toast.success("Split added!");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Split.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["splits"] });
      setEditingSplit(null);
      setIsDialogOpen(false);
      resetForm();
      toast.success("Split updated!");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Split.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["splits"] });
      toast.success("Split removed!");
    },
  });

  const resetForm = () => {
    setFormData({
      collaborator_name: "",
      role: "ARTIST",
      split_percentage: 0,
      split_type: "MASTER",
      notes: "",
      contact_info: ""
    });
    setSelectedTrack(null);
  };

  const handleEdit = (split) => {
    setFormData({
      collaborator_name: split.collaborator_name || "",
      role: split.role || "ARTIST",
      split_percentage: split.split_percentage || 0,
      split_type: split.split_type || "MASTER",
      notes: split.notes || "",
      contact_info: split.contact_info || ""
    });
    setSelectedTrack(split.track_id || null);
    setEditingSplit(split);
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    const data = {
      project_id: projectId,
      artist_id: artistId,
      track_id: selectedTrack || undefined,
      ...formData
    };

    if (editingSplit) {
      updateMutation.mutate({ id: editingSplit.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const getSplitsByTrack = (trackId) => {
    return splits.filter(s => s.track_id === trackId);
  };

  const getProjectLevelSplits = () => {
    return splits.filter(s => !s.track_id);
  };

  const calculateTotalSplit = (trackSplits) => {
    return trackSplits.reduce((sum, split) => sum + (split.split_percentage || 0), 0);
  };

  const isAlbum = projectType === "ALBUM" && tracks.length > 0;

  return (
    <div className="space-y-6">
      {!isAlbum && (
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-white">Project Splits</CardTitle>
              <p className="text-sm text-zinc-500 mt-1">Revenue and ownership distribution</p>
            </div>
            <Button
              onClick={() => setIsDialogOpen(true)}
              size="sm"
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Split
            </Button>
          </CardHeader>
          <CardContent>
            {getProjectLevelSplits().length === 0 ? (
              <div className="text-center py-8">
                <AlertCircle className="h-10 w-10 text-zinc-700 mx-auto mb-2" />
                <p className="text-sm text-zinc-500">No splits defined yet</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm text-zinc-400">Total Split</span>
                  <div className="flex items-center gap-2">
                    <Progress value={Math.min(calculateTotalSplit(getProjectLevelSplits()), 100)} className="w-32 h-2" />
                    <span className={cn(
                      "text-sm font-medium",
                      calculateTotalSplit(getProjectLevelSplits()) === 100 ? "text-green-400" : "text-amber-400"
                    )}>
                      {calculateTotalSplit(getProjectLevelSplits())}%
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  {getProjectLevelSplits().map((split) => (
                    <div
                      key={split.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-zinc-800/50 border border-zinc-800"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-medium text-white">{split.collaborator_name}</h4>
                          <Badge variant="outline" className="border-zinc-700 text-zinc-400 text-xs">
                            {split.role}
                          </Badge>
                          <Badge variant="outline" className="border-amber-500/30 text-amber-400 text-xs">
                            {split.split_type}
                          </Badge>
                        </div>
                        {split.contact_info && (
                          <p className="text-xs text-zinc-500">{split.contact_info}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-lg font-bold text-amber-500">{split.split_percentage}%</span>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(split)}
                            className="h-8 w-8 text-zinc-500 hover:text-white"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteMutation.mutate(split.id)}
                            className="h-8 w-8 text-zinc-500 hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {isAlbum && (
        <div className="space-y-4">
          {tracks.sort((a, b) => a.track_number - b.track_number).map((track) => {
            const trackSplits = getSplitsByTrack(track.id);
            const totalSplit = calculateTotalSplit(trackSplits);

            return (
              <Card key={track.id} className="bg-zinc-900/50 border-zinc-800">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-white text-base">
                      {track.track_number}. {track.title}
                    </CardTitle>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-zinc-500">Total Split:</span>
                      <Progress value={Math.min(totalSplit, 100)} className="w-24 h-1.5" />
                      <span className={cn(
                        "text-xs font-medium",
                        totalSplit === 100 ? "text-green-400" : "text-amber-400"
                      )}>
                        {totalSplit}%
                      </span>
                    </div>
                  </div>
                  <Button
                    onClick={() => {
                      setSelectedTrack(track.id);
                      setIsDialogOpen(true);
                    }}
                    size="sm"
                    className="bg-amber-500 hover:bg-amber-600 text-black"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Split
                  </Button>
                </CardHeader>
                <CardContent>
                  {trackSplits.length === 0 ? (
                    <div className="text-center py-4">
                      <p className="text-sm text-zinc-500">No splits defined for this track</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {trackSplits.map((split) => (
                        <div
                          key={split.id}
                          className="flex items-center justify-between p-3 rounded-lg bg-zinc-800/50 border border-zinc-800"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-medium text-white text-sm">{split.collaborator_name}</h4>
                              <Badge variant="outline" className="border-zinc-700 text-zinc-400 text-xs">
                                {split.role}
                              </Badge>
                              <Badge variant="outline" className="border-amber-500/30 text-amber-400 text-xs">
                                {split.split_type}
                              </Badge>
                            </div>
                            {split.contact_info && (
                              <p className="text-xs text-zinc-500">{split.contact_info}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-base font-bold text-amber-500">{split.split_percentage}%</span>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEdit(split)}
                                className="h-8 w-8 text-zinc-500 hover:text-white"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => deleteMutation.mutate(split.id)}
                                className="h-8 w-8 text-zinc-500 hover:text-red-400"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsDialogOpen(false);
          setEditingSplit(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingSplit ? "Edit Split" : "Add Split"}</DialogTitle>
            {isAlbum && selectedTrack && (
              <p className="text-sm text-zinc-500">
                For track: {tracks.find(t => t.id === selectedTrack)?.title}
              </p>
            )}
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Collaborator Name *</Label>
              <Select
                value={formData.collaborator_name}
                onValueChange={(value) => setFormData({ ...formData, collaborator_name: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue placeholder="Select or type new" />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  {collaborators.map((collab) => (
                    <SelectItem key={collab.id} value={collab.name} className="text-zinc-300">
                      {collab.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                value={formData.collaborator_name}
                onChange={(e) => setFormData({ ...formData, collaborator_name: e.target.value })}
                placeholder="Or type a name"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Role</Label>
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
                        {role.replace(/_/g, " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Split Type</Label>
                <Select
                  value={formData.split_type}
                  onValueChange={(value) => setFormData({ ...formData, split_type: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {SPLIT_TYPES.map((type) => (
                      <SelectItem key={type} value={type} className="text-zinc-300">
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Percentage *</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={formData.split_percentage}
                  onChange={(e) => setFormData({ ...formData, split_percentage: parseFloat(e.target.value) || 0 })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
                <span className="text-zinc-500">%</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Contact Info</Label>
              <Input
                value={formData.contact_info}
                onChange={(e) => setFormData({ ...formData, contact_info: e.target.value })}
                placeholder="Email, PayPal, etc."
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Notes</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional details..."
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
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.collaborator_name || formData.split_percentage <= 0}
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