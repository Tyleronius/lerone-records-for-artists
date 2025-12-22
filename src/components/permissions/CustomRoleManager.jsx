import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAppContext } from "@/components/contexts/AppContext";
import { usePermissions } from "@/components/contexts/PermissionsContext";
import { toast } from "sonner";
import {
  Shield,
  Plus,
  Edit,
  Trash2,
  Copy,
  Check,
  X
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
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

const permissionCategories = [
  { key: "projects", label: "Projects", actions: ["view", "create", "edit", "delete"] },
  { key: "files", label: "Files", actions: ["view", "upload", "delete", "download"] },
  { key: "tasks", label: "Tasks", actions: ["view", "create", "edit", "delete", "assign"] },
  { key: "calendar", label: "Calendar", actions: ["view", "create", "edit", "delete"] },
  { key: "team", label: "Team", actions: ["view", "invite", "edit", "remove"] },
  { key: "chat", label: "Chat", actions: ["view", "send"] },
  { key: "branding", label: "Branding", actions: ["view", "edit"] },
  { key: "analytics", label: "Analytics", actions: ["view"] }
];

export default function CustomRoleManager() {
  const { user, selectedArtist } = useAppContext();
  const { organizationMembership, isOwner, isAdmin } = usePermissions();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    scope: "band",
    band_id: selectedArtist?.id || "",
    permissions: {}
  });

  const queryClient = useQueryClient();

  const { data: customRoles = [] } = useQuery({
    queryKey: ["customRoles", organizationMembership?.organization_id],
    queryFn: () => base44.entities.CustomRole.filter({
      organization_id: organizationMembership?.organization_id
    }),
    enabled: !!(isOwner || isAdmin) && !!organizationMembership?.organization_id
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.CustomRole.create(data),
    onSuccess: async (newRole) => {
      queryClient.invalidateQueries({ queryKey: ["customRoles"] });
      
      // Log the creation
      await base44.entities.PermissionAuditLog.create({
        organization_id: organizationMembership.organization_id,
        band_id: formData.scope === "band" ? formData.band_id : null,
        actor_id: user.id,
        actor_name: user.full_name || user.email,
        action: "custom_role_created",
        details: {
          custom_role_id: newRole.id,
          role_name: newRole.name
        }
      });

      setIsDialogOpen(false);
      resetForm();
      toast.success("Custom role created successfully");
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.CustomRole.update(id, data),
    onSuccess: async (updatedRole) => {
      queryClient.invalidateQueries({ queryKey: ["customRoles"] });
      
      // Log the update
      await base44.entities.PermissionAuditLog.create({
        organization_id: organizationMembership.organization_id,
        band_id: updatedRole.band_id,
        actor_id: user.id,
        actor_name: user.full_name || user.email,
        action: "custom_role_updated",
        details: {
          custom_role_id: updatedRole.id,
          role_name: updatedRole.name
        }
      });

      setIsDialogOpen(false);
      setEditingRole(null);
      resetForm();
      toast.success("Custom role updated successfully");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.CustomRole.delete(id),
    onSuccess: async (_, roleId) => {
      queryClient.invalidateQueries({ queryKey: ["customRoles"] });
      
      // Log the deletion
      await base44.entities.PermissionAuditLog.create({
        organization_id: organizationMembership.organization_id,
        actor_id: user.id,
        actor_name: user.full_name || user.email,
        action: "custom_role_deleted",
        details: {
          custom_role_id: roleId
        }
      });

      toast.success("Custom role deleted successfully");
    }
  });

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      scope: "band",
      band_id: selectedArtist?.id || "",
      permissions: {}
    });
  };

  const handleEdit = (role) => {
    setEditingRole(role);
    setFormData({
      name: role.name,
      description: role.description || "",
      scope: role.scope,
      band_id: role.band_id || "",
      permissions: role.permissions
    });
    setIsDialogOpen(true);
  };

  const handleDuplicate = (role) => {
    setEditingRole(null);
    setFormData({
      name: `${role.name} (Copy)`,
      description: role.description || "",
      scope: role.scope,
      band_id: role.band_id || selectedArtist?.id || "",
      permissions: role.permissions
    });
    setIsDialogOpen(true);
  };

  const handlePermissionChange = (category, action, value) => {
    setFormData(prev => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [category]: {
          ...(prev.permissions[category] || {}),
          [action]: value
        }
      }
    }));
  };

  const handleSubmit = () => {
    const data = {
      ...formData,
      organization_id: organizationMembership.organization_id,
      band_id: formData.scope === "band" ? formData.band_id : null,
      is_active: true
    };

    if (editingRole) {
      updateMutation.mutate({ id: editingRole.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  if (!(isOwner || isAdmin)) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Custom Roles</h2>
          <p className="text-zinc-500">Define granular permissions for team members</p>
        </div>
        <Button
          onClick={() => {
            resetForm();
            setEditingRole(null);
            setIsDialogOpen(true);
          }}
          className="bg-amber-500 hover:bg-amber-600 text-black"
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Role
        </Button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {customRoles.map((role) => (
          <Card key={role.id} className="bg-zinc-900/50 border-zinc-800">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-amber-500" />
                  <div>
                    <CardTitle className="text-white text-lg">{role.name}</CardTitle>
                    <Badge variant="outline" className="mt-1">
                      {role.scope === "organization" ? "Organization" : "Band"}
                    </Badge>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleDuplicate(role)}
                    className="h-8 w-8 text-zinc-500 hover:text-white"
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleEdit(role)}
                    className="h-8 w-8 text-zinc-500 hover:text-white"
                  >
                    <Edit className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteMutation.mutate(role.id)}
                    className="h-8 w-8 text-zinc-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {role.description && (
                <p className="text-sm text-zinc-400 mb-3">{role.description}</p>
              )}
              <div className="space-y-2 text-xs">
                {Object.entries(role.permissions || {}).map(([category, perms]) => {
                  const enabledActions = Object.entries(perms)
                    .filter(([_, enabled]) => enabled)
                    .map(([action]) => action);
                  
                  if (enabledActions.length === 0) return null;
                  
                  return (
                    <div key={category}>
                      <span className="text-zinc-500 capitalize">{category}:</span>{" "}
                      <span className="text-zinc-300">{enabledActions.join(", ")}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsDialogOpen(false);
          setEditingRole(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingRole ? "Edit" : "Create"} Custom Role</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            <div className="grid gap-4">
              <div className="space-y-2">
                <Label>Role Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Session Musician, Tour Manager"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe this role's purpose..."
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Scope *</Label>
                  <Select
                    value={formData.scope}
                    onValueChange={(value) => setFormData({ ...formData, scope: value })}
                  >
                    <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-800 border-zinc-700">
                      <SelectItem value="organization">Organization-wide</SelectItem>
                      <SelectItem value="band">Specific Band</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {formData.scope === "band" && (
                  <div className="space-y-2">
                    <Label>Band *</Label>
                    <Input
                      value={formData.band_id}
                      onChange={(e) => setFormData({ ...formData, band_id: e.target.value })}
                      placeholder="Band ID"
                      className="bg-zinc-800 border-zinc-700 text-white"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-semibold text-white">Permissions</h3>
              {permissionCategories.map((category) => (
                <div key={category.key} className="border border-zinc-800 rounded-lg p-4">
                  <h4 className="font-medium text-white mb-3">{category.label}</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {category.actions.map((action) => (
                      <div key={action} className="flex items-center justify-between">
                        <Label className="text-zinc-400 capitalize">{action}</Label>
                        <Switch
                          checked={formData.permissions[category.key]?.[action] || false}
                          onCheckedChange={(checked) => 
                            handlePermissionChange(category.key, action, checked)
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDialogOpen(false);
                setEditingRole(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.name || (formData.scope === "band" && !formData.band_id)}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingRole ? "Save Changes" : "Create Role"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}