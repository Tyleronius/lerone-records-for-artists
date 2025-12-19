import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  UserPlus,
  Mail,
  Trash2,
  Edit,
  CheckCircle,
  Clock,
  XCircle,
  Music
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const COLLABORATOR_ROLES = [
  { value: "FEATURED_ARTIST", label: "Featured Artist" },
  { value: "PRODUCER", label: "Producer" },
  { value: "SONGWRITER", label: "Songwriter" },
  { value: "ENGINEER", label: "Engineer" },
  { value: "MIXER", label: "Mixer" },
  { value: "MASTERING", label: "Mastering Engineer" },
  { value: "PHOTOGRAPHER", label: "Photographer" },
  { value: "VIDEOGRAPHER", label: "Videographer" },
  { value: "DESIGNER", label: "Designer" },
  { value: "OTHER", label: "Other" }
];

const ACCESS_LEVELS = [
  { value: "OWNER", label: "Owner", description: "Full control over project" },
  { value: "ADMIN", label: "Admin", description: "Can manage collaborators" },
  { value: "EDITOR", label: "Editor", description: "Can edit and upload" },
  { value: "CONTRIBUTOR", label: "Contributor", description: "Can upload and comment" },
  { value: "VIEWER", label: "Viewer", description: "View only" }
];

export default function CollaboratorManager({ projectId, artistId, projectType }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCollaborator, setEditingCollaborator] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    user_email: "",
    role: "OTHER",
    access_level: "CONTRIBUTOR",
    has_full_project_access: false,
    assigned_track_ids: [],
    notes: "",
    permissions: {
      can_view_files: true,
      can_upload_files: false,
      can_delete_files: false,
      can_comment: true,
      can_edit_tasks: false,
      can_manage_collaborators: false,
      can_edit_project: false
    }
  });

  const queryClient = useQueryClient();

  const { data: collaborators = [] } = useQuery({
    queryKey: ["projectCollaborators", projectId],
    queryFn: () => base44.entities.ProjectCollaborator.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const { data: tracks = [] } = useQuery({
    queryKey: ["tracks", projectId],
    queryFn: () => base44.entities.Track.filter({ project_id: projectId }),
    enabled: !!projectId && projectType === "ALBUM",
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.ProjectCollaborator.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projectCollaborators"] });
      setIsDialogOpen(false);
      resetForm();
      toast.success("Collaborator added!");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.ProjectCollaborator.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projectCollaborators"] });
      setEditingCollaborator(null);
      setIsDialogOpen(false);
      resetForm();
      toast.success("Collaborator updated!");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.ProjectCollaborator.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projectCollaborators"] });
      toast.success("Collaborator removed!");
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      user_email: "",
      role: "OTHER",
      access_level: "CONTRIBUTOR",
      has_full_project_access: false,
      assigned_track_ids: [],
      notes: "",
      permissions: {
        can_view_files: true,
        can_upload_files: false,
        can_delete_files: false,
        can_comment: true,
        can_edit_tasks: false,
        can_manage_collaborators: false,
        can_edit_project: false
      }
    });
  };

  const handleEdit = (collaborator) => {
    setFormData({
      name: collaborator.name || "",
      user_email: collaborator.user_email || "",
      role: collaborator.role || "OTHER",
      access_level: collaborator.access_level || "CONTRIBUTOR",
      has_full_project_access: collaborator.has_full_project_access || false,
      assigned_track_ids: collaborator.assigned_track_ids || [],
      notes: collaborator.notes || "",
      permissions: collaborator.permissions || {
        can_view_files: true,
        can_upload_files: false,
        can_delete_files: false,
        can_comment: true,
        can_edit_tasks: false,
        can_manage_collaborators: false,
        can_edit_project: false
      }
    });
    setEditingCollaborator(collaborator);
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    const data = {
      project_id: projectId,
      artist_id: artistId,
      ...formData
    };

    if (editingCollaborator) {
      updateMutation.mutate({ id: editingCollaborator.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "ACCEPTED":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "PENDING":
        return <Clock className="h-4 w-4 text-amber-500" />;
      case "DECLINED":
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "ACCEPTED":
        return "bg-green-500/20 text-green-400 border-green-500/30";
      case "PENDING":
        return "bg-amber-500/20 text-amber-400 border-amber-500/30";
      case "DECLINED":
        return "bg-red-500/20 text-red-400 border-red-500/30";
      default:
        return "bg-zinc-500/20 text-zinc-400 border-zinc-500/30";
    }
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-white">Collaborators</CardTitle>
        <Button
          onClick={() => setIsDialogOpen(true)}
          size="sm"
          className="bg-amber-500 hover:bg-amber-600 text-black"
        >
          <UserPlus className="h-4 w-4 mr-2" />
          Add Collaborator
        </Button>
      </CardHeader>
      <CardContent>
        {collaborators.length === 0 ? (
          <div className="text-center py-8">
            <UserPlus className="h-10 w-10 text-zinc-700 mx-auto mb-2" />
            <p className="text-sm text-zinc-500">No collaborators added yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {collaborators.map((collaborator) => (
              <div
                key={collaborator.id}
                className="flex items-center gap-4 p-3 rounded-lg bg-zinc-800/50 border border-zinc-800"
              >
                <Avatar className="h-10 w-10 border border-zinc-700">
                  <AvatarFallback className="bg-zinc-700 text-amber-500">
                    {collaborator.name?.charAt(0)?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-medium text-white truncate">{collaborator.name}</h4>
                    {getStatusIcon(collaborator.status)}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="border-zinc-700 text-zinc-400 text-xs">
                      {COLLABORATOR_ROLES.find(r => r.value === collaborator.role)?.label || collaborator.role}
                    </Badge>
                    {collaborator.access_level && (
                      <Badge variant="outline" className="border-amber-500/30 text-amber-400 text-xs">
                        {ACCESS_LEVELS.find(l => l.value === collaborator.access_level)?.label || collaborator.access_level}
                      </Badge>
                    )}
                    <Badge className={cn("text-xs", getStatusColor(collaborator.status))}>
                      {collaborator.status}
                    </Badge>
                    {collaborator.user_email && (
                      <span className="text-xs text-zinc-500 flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        {collaborator.user_email}
                      </span>
                    )}
                    {collaborator.has_full_project_access && (
                      <Badge variant="outline" className="border-green-500/30 text-green-400 text-xs">
                        Full Access
                      </Badge>
                    )}
                    {!collaborator.has_full_project_access && collaborator.assigned_track_ids?.length > 0 && (
                      <Badge variant="outline" className="border-blue-500/30 text-blue-400 text-xs flex items-center gap-1">
                        <Music className="h-3 w-3" />
                        {collaborator.assigned_track_ids.length} {collaborator.assigned_track_ids.length === 1 ? 'Track' : 'Tracks'}
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleEdit(collaborator)}
                    className="h-8 w-8 text-zinc-500 hover:text-white"
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => deleteMutation.mutate(collaborator.id)}
                    className="h-8 w-8 text-zinc-500 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsDialogOpen(false);
          setEditingCollaborator(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingCollaborator ? "Edit Collaborator" : "Add Collaborator"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Name *</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Collaborator's name"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Email (optional)</Label>
              <Input
                type="email"
                value={formData.user_email}
                onChange={(e) => setFormData({ ...formData, user_email: e.target.value })}
                placeholder="collaborator@example.com"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
              <p className="text-xs text-zinc-500">
                If provided, they'll receive an invitation to view this project
              </p>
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
                  {COLLABORATOR_ROLES.map((role) => (
                    <SelectItem key={role.value} value={role.value} className="text-zinc-300">
                      {role.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              </div>
              <div className="space-y-2">
              <Label className="text-zinc-400">Access Level</Label>
              <Select
                value={formData.access_level}
                onValueChange={(value) => setFormData({ ...formData, access_level: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  {ACCESS_LEVELS.map((level) => (
                    <SelectItem key={level.value} value={level.value} className="text-zinc-300">
                      <div>
                        <div className="font-medium">{level.label}</div>
                        <div className="text-xs text-zinc-500">{level.description}</div>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-3 p-3 rounded-lg bg-zinc-800/50 border border-zinc-800">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-white font-medium">Full Project Access</p>
                  <p className="text-xs text-zinc-500">Grant access to entire project (all tracks for albums)</p>
                </div>
                <Switch
                  checked={formData.has_full_project_access}
                  onCheckedChange={(checked) => setFormData({ ...formData, has_full_project_access: checked, assigned_track_ids: checked ? [] : formData.assigned_track_ids })}
                />
              </div>
            </div>
            {projectType === "ALBUM" && tracks.length > 0 && !formData.has_full_project_access && (
              <div className="space-y-2">
                <Label className="text-zinc-400">Assign Tracks</Label>
                <div className="space-y-2 p-3 rounded-lg bg-zinc-800/50 border border-zinc-800 max-h-48 overflow-y-auto">
                  {tracks.sort((a, b) => a.track_number - b.track_number).map((track) => (
                    <div key={track.id} className="flex items-center gap-2">
                      <Checkbox
                        checked={formData.assigned_track_ids.includes(track.id)}
                        onCheckedChange={(checked) => {
                          const newTracks = checked
                            ? [...formData.assigned_track_ids, track.id]
                            : formData.assigned_track_ids.filter(id => id !== track.id);
                          setFormData({ ...formData, assigned_track_ids: newTracks });
                        }}
                      />
                      <label className="text-sm text-white cursor-pointer flex-1">
                        {track.track_number}. {track.title}
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label className="text-zinc-400">Notes</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional notes about their contribution..."
                className="bg-zinc-800 border-zinc-700 text-white min-h-20"
              />
            </div>
            <div className="space-y-3">
              <Label className="text-zinc-400">Permissions</Label>
              <div className="space-y-3 p-3 rounded-lg bg-zinc-800/50 border border-zinc-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-white">View files</p>
                    <p className="text-xs text-zinc-500">Access project files</p>
                  </div>
                  <Switch
                    checked={formData.permissions.can_view_files}
                    onCheckedChange={(checked) => setFormData({
                      ...formData,
                      permissions: { ...formData.permissions, can_view_files: checked }
                    })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-white">Upload files</p>
                    <p className="text-xs text-zinc-500">Add files to the project</p>
                  </div>
                  <Switch
                    checked={formData.permissions.can_upload_files}
                    onCheckedChange={(checked) => setFormData({
                      ...formData,
                      permissions: { ...formData.permissions, can_upload_files: checked }
                    })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-white">Comment</p>
                    <p className="text-xs text-zinc-500">Leave comments on files</p>
                  </div>
                  <Switch
                    checked={formData.permissions.can_comment}
                    onCheckedChange={(checked) => setFormData({
                      ...formData,
                      permissions: { ...formData.permissions, can_comment: checked }
                    })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-white">Edit tasks</p>
                    <p className="text-xs text-zinc-500">Modify task status</p>
                  </div>
                  <Switch
                    checked={formData.permissions.can_edit_tasks}
                    onCheckedChange={(checked) => setFormData({
                      ...formData,
                      permissions: { ...formData.permissions, can_edit_tasks: checked }
                    })}
                  />
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDialogOpen(false);
                setEditingCollaborator(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.name || !formData.role}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingCollaborator ? "Save Changes" : "Add Collaborator"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}