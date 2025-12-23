import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Edit, AlertCircle, CheckCircle, Settings, Download, History, Save } from "lucide-react";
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
  const [isDefaultsDialogOpen, setIsDefaultsDialogOpen] = useState(false);
  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = useState(false);
  const [historyTrackId, setHistoryTrackId] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [formData, setFormData] = useState({
    collaborator_name: "",
    role: "ARTIST",
    split_percentage: 0,
    split_type: "MASTER",
    notes: "",
    contact_info: "",
    agreement_date: new Date().toISOString().split('T')[0]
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

  const { data: bandMembers = [] } = useQuery({
    queryKey: ["artistMembers", artistId],
    queryFn: () => base44.entities.ArtistMembership.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const { data: defaults = [] } = useQuery({
    queryKey: ["splitDefaults", artistId],
    queryFn: () => base44.entities.SplitDefaults.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const { data: allSplits = [] } = useQuery({
    queryKey: ["allSplits", projectId],
    queryFn: () => base44.entities.Split.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Split.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["splits"] });
      queryClient.invalidateQueries({ queryKey: ["allSplits"] });
      setIsDialogOpen(false);
      resetForm();
      toast.success("Split added!");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, oldData, newData }) => {
      // Create new version
      await base44.entities.Split.update(id, { ...oldData, is_current: false });
      const newSplit = await base44.entities.Split.create({
        ...newData,
        version: (oldData.version || 1) + 1,
        is_current: true
      });
      // Link old to new
      await base44.entities.Split.update(id, { superseded_by: newSplit.id });
      return newSplit;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["splits"] });
      queryClient.invalidateQueries({ queryKey: ["allSplits"] });
      setEditingSplit(null);
      setIsDialogOpen(false);
      resetForm();
      toast.success("Split updated with version history!");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Split.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["splits"] });
      queryClient.invalidateQueries({ queryKey: ["allSplits"] });
      toast.success("Split removed!");
    },
  });

  const saveDefaultMutation = useMutation({
    mutationFn: async ({ role, percentage, splitType }) => {
      const existing = defaults.find(d => d.role === role && d.split_type === splitType);
      if (existing) {
        return base44.entities.SplitDefaults.update(existing.id, { default_percentage: percentage });
      }
      return base44.entities.SplitDefaults.create({
        artist_id: artistId,
        role,
        default_percentage: percentage,
        split_type: splitType
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["splitDefaults"] });
      toast.success("Default saved!");
    },
  });

  const resetForm = () => {
    setFormData({
      collaborator_name: "",
      role: "ARTIST",
      split_percentage: 0,
      split_type: "MASTER",
      notes: "",
      contact_info: "",
      agreement_date: new Date().toISOString().split('T')[0]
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
      contact_info: split.contact_info || "",
      agreement_date: split.agreement_date || new Date().toISOString().split('T')[0]
    });
    setSelectedTrack(split.track_id || null);
    setEditingSplit(split);
    setIsDialogOpen(true);
  };

  const handleRoleChange = (role) => {
    const defaultForRole = defaults.find(d => d.role === role && d.split_type === formData.split_type);
    setFormData({
      ...formData,
      role,
      split_percentage: defaultForRole?.default_percentage || formData.split_percentage
    });
  };

  const exportPDF = async (trackId = null) => {
    setIsExporting(true);
    try {
      const response = await base44.functions.invoke('exportSplitSheet', {
        projectId,
        trackId
      });
      
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `split_sheet_${trackId || 'project'}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      toast.success("Split sheet exported!");
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Failed to export split sheet");
    } finally {
      setIsExporting(false);
    }
  };

  const handleSubmit = () => {
    const data = {
      project_id: projectId,
      artist_id: artistId,
      track_id: selectedTrack || undefined,
      is_current: true,
      version: 1,
      ...formData
    };

    if (editingSplit) {
      updateMutation.mutate({ 
        id: editingSplit.id, 
        oldData: editingSplit,
        newData: data 
      });
    } else {
      createMutation.mutate(data);
    }
  };

  const getSplitsByTrack = (trackId) => {
    return splits.filter(s => s.track_id === trackId && s.is_current !== false);
  };

  const getProjectLevelSplits = () => {
    return splits.filter(s => !s.track_id && s.is_current !== false);
  };

  const getHistoryForTrack = (trackId) => {
    return allSplits
      .filter(s => trackId ? s.track_id === trackId : !s.track_id)
      .sort((a, b) => (b.version || 1) - (a.version || 1));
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
            <div className="flex gap-2">
              <Button
                onClick={() => setIsDefaultsDialogOpen(true)}
                size="sm"
                variant="outline"
                className="border-zinc-700 text-zinc-400 hover:text-white"
              >
                <Settings className="h-4 w-4 mr-2" />
                Defaults
              </Button>
              <Button
                onClick={() => {
                  setHistoryTrackId(null);
                  setIsHistoryDialogOpen(true);
                }}
                size="sm"
                variant="outline"
                className="border-zinc-700 text-zinc-400 hover:text-white"
              >
                <History className="h-4 w-4 mr-2" />
                History
              </Button>
              <Button
                onClick={() => exportPDF()}
                size="sm"
                variant="outline"
                className="border-zinc-700 text-zinc-400 hover:text-white"
                disabled={isExporting}
              >
                <Download className="h-4 w-4 mr-2" />
                Export PDF
              </Button>
              <Button
                onClick={() => setIsDialogOpen(true)}
                size="sm"
                className="bg-amber-500 hover:bg-amber-600 text-black"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Split
              </Button>
            </div>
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
                  <div className="flex gap-2">
                    <Button
                      onClick={() => {
                        setHistoryTrackId(track.id);
                        setIsHistoryDialogOpen(true);
                      }}
                      size="sm"
                      variant="outline"
                      className="border-zinc-700 text-zinc-400 hover:text-white"
                    >
                      <History className="h-4 w-4" />
                    </Button>
                    <Button
                      onClick={() => exportPDF(track.id)}
                      size="sm"
                      variant="outline"
                      className="border-zinc-700 text-zinc-400 hover:text-white"
                      disabled={isExporting}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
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
                  </div>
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
              <Label className="text-zinc-400">Collaborator / Team Member *</Label>
              <Select
                value={formData.collaborator_name}
                onValueChange={(value) => setFormData({ ...formData, collaborator_name: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue placeholder="Select collaborator or team member" />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  {collaborators.length > 0 && (
                    <>
                      <div className="px-2 py-1.5 text-xs font-semibold text-zinc-500">Project Collaborators</div>
                      {collaborators.map((collab) => (
                        <SelectItem key={collab.id} value={collab.name} className="text-zinc-300">
                          {collab.name} ({collab.role})
                        </SelectItem>
                      ))}
                    </>
                  )}
                  {bandMembers.length > 0 && (
                    <>
                      <div className="px-2 py-1.5 text-xs font-semibold text-zinc-500 mt-2">Team Members</div>
                      {bandMembers.map((member) => (
                        <SelectItem key={member.id} value={member.name} className="text-zinc-300">
                          {member.name} ({member.instrument_role})
                        </SelectItem>
                      ))}
                    </>
                  )}
                  {collaborators.length === 0 && bandMembers.length === 0 && (
                    <div className="px-2 py-4 text-center text-sm text-zinc-500">
                      No collaborators or team members found
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Role</Label>
                <Select
                  value={formData.role}
                  onValueChange={handleRoleChange}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {SPLIT_ROLES.map((role) => {
                      const defaultVal = defaults.find(d => d.role === role && d.split_type === formData.split_type);
                      return (
                        <SelectItem key={role} value={role} className="text-zinc-300">
                          {role.replace(/_/g, " ")} {defaultVal && `(default: ${defaultVal.default_percentage}%)`}
                        </SelectItem>
                      );
                    })}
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
            <div className="grid grid-cols-2 gap-4">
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
                <Label className="text-zinc-400">Agreement Date</Label>
                <Input
                  type="date"
                  value={formData.agreement_date}
                  onChange={(e) => setFormData({ ...formData, agreement_date: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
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

      {/* Defaults Dialog */}
      <Dialog open={isDefaultsDialogOpen} onOpenChange={setIsDefaultsDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>Default Split Percentages</DialogTitle>
            <p className="text-sm text-zinc-500">Set default percentages for each role</p>
          </DialogHeader>
          <div className="space-y-4 py-4 max-h-96 overflow-y-auto">
            {SPLIT_ROLES.map((role) => (
              <div key={role} className="space-y-2">
                <Label className="text-zinc-400">{role.replace(/_/g, " ")}</Label>
                <div className="grid grid-cols-2 gap-4">
                  {["MASTER", "PUBLISHING"].map((type) => {
                    const existing = defaults.find(d => d.role === role && d.split_type === type);
                    return (
                      <div key={type} className="flex items-center gap-2">
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          defaultValue={existing?.default_percentage || 0}
                          onBlur={(e) => {
                            const val = parseFloat(e.target.value);
                            if (val > 0) {
                              saveDefaultMutation.mutate({ role, percentage: val, splitType: type });
                            }
                          }}
                          className="bg-zinc-800 border-zinc-700 text-white"
                        />
                        <span className="text-xs text-zinc-500 w-20">{type} %</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button
              onClick={() => setIsDefaultsDialogOpen(false)}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History Dialog */}
      <Dialog open={isHistoryDialogOpen} onOpenChange={setIsHistoryDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-3xl">
          <DialogHeader>
            <DialogTitle>Split History</DialogTitle>
            <p className="text-sm text-zinc-500">
              {historyTrackId 
                ? `For track: ${tracks.find(t => t.id === historyTrackId)?.title}`
                : "Project-level splits"}
            </p>
          </DialogHeader>
          <div className="space-y-3 py-4 max-h-96 overflow-y-auto">
            {getHistoryForTrack(historyTrackId).map((split) => (
              <Card key={split.id} className={cn(
                "bg-zinc-800/50 border-zinc-700",
                !split.is_current && "opacity-60"
              )}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-medium text-white">{split.collaborator_name}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="border-zinc-600 text-zinc-400 text-xs">
                          {split.role}
                        </Badge>
                        <Badge variant="outline" className="border-amber-500/30 text-amber-400 text-xs">
                          {split.split_type}
                        </Badge>
                        <Badge className={cn(
                          "text-xs",
                          split.is_current !== false ? "bg-green-500/20 text-green-400" : "bg-zinc-600/20 text-zinc-500"
                        )}>
                          {split.is_current !== false ? "Current" : `v${split.version || 1}`}
                        </Badge>
                      </div>
                    </div>
                    <span className="text-lg font-bold text-amber-500">{split.split_percentage}%</span>
                  </div>
                  <div className="text-xs text-zinc-500 space-y-1">
                    {split.agreement_date && (
                      <p>Agreement: {new Date(split.agreement_date).toLocaleDateString()}</p>
                    )}
                    {split.contact_info && <p>Contact: {split.contact_info}</p>}
                    {split.notes && <p className="mt-2">{split.notes}</p>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <DialogFooter>
            <Button
              onClick={() => setIsHistoryDialogOpen(false)}
              variant="outline"
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}