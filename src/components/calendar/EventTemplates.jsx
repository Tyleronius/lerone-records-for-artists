import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit, Trash2, Play } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const EVENT_TYPES = ["REHEARSAL", "STUDIO", "SHOW", "MEETING", "CONTENT_DAY", "OTHER"];

export default function EventTemplates({ artistId, userId, onUseTemplate }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    type: "REHEARSAL",
    duration_minutes: 60,
    location: "",
    description: "",
    reminder_minutes: 60,
    visibility: "TEAM"
  });

  const queryClient = useQueryClient();

  const { data: templates = [] } = useQuery({
    queryKey: ["eventTemplates", userId],
    queryFn: () => base44.entities.EventTemplate.filter({ user_id: userId }),
    enabled: !!userId,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.EventTemplate.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["eventTemplates"] });
      setIsDialogOpen(false);
      resetForm();
      toast.success("Template created!");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.EventTemplate.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["eventTemplates"] });
      setIsDialogOpen(false);
      setEditingTemplate(null);
      resetForm();
      toast.success("Template updated!");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.EventTemplate.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["eventTemplates"] });
      toast.success("Template deleted!");
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      type: "REHEARSAL",
      duration_minutes: 60,
      location: "",
      description: "",
      reminder_minutes: 60,
      visibility: "TEAM"
    });
  };

  const handleEdit = (template) => {
    setFormData({
      name: template.name || "",
      type: template.type || "REHEARSAL",
      duration_minutes: template.duration_minutes || 60,
      location: template.location || "",
      description: template.description || "",
      reminder_minutes: template.reminder_minutes || 60,
      visibility: template.visibility || "TEAM"
    });
    setEditingTemplate(template);
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    const templateData = {
      ...formData,
      user_id: userId,
      artist_id: artistId
    };

    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, data: templateData });
    } else {
      createMutation.mutate(templateData);
    }
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-white">Event Templates</CardTitle>
          <p className="text-sm text-zinc-500 mt-1">Quick templates for recurring events</p>
        </div>
        <Button
          onClick={() => setIsDialogOpen(true)}
          size="sm"
          className="bg-amber-500 hover:bg-amber-600 text-black"
        >
          <Plus className="h-4 w-4 mr-2" />
          New
        </Button>
      </CardHeader>
      <CardContent>
        {templates.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-zinc-500">No templates yet</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {templates.map((template) => (
              <div
                key={template.id}
                className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-800 hover:border-zinc-700"
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="font-medium text-white text-sm">{template.name}</h4>
                    <Badge variant="outline" className="border-zinc-700 text-zinc-400 text-xs mt-1">
                      {template.type}
                    </Badge>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onUseTemplate(template)}
                      className="h-7 w-7 text-green-500 hover:text-green-400"
                      title="Use template"
                    >
                      <Play className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleEdit(template)}
                      className="h-7 w-7 text-zinc-500 hover:text-white"
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteMutation.mutate(template.id)}
                      className="h-7 w-7 text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-zinc-500">{template.duration_minutes} min • {template.visibility}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsDialogOpen(false);
          setEditingTemplate(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? "Edit Template" : "New Event Template"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Template Name *</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Weekly Band Rehearsal"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({ ...formData, type: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {EVENT_TYPES.map((type) => (
                      <SelectItem key={type} value={type} className="text-zinc-300">
                        {type.replace("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Duration</Label>
                <Select
                  value={formData.duration_minutes.toString()}
                  onValueChange={(value) => setFormData({ ...formData, duration_minutes: parseInt(value) })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="30" className="text-zinc-300">30 min</SelectItem>
                    <SelectItem value="60" className="text-zinc-300">1 hour</SelectItem>
                    <SelectItem value="120" className="text-zinc-300">2 hours</SelectItem>
                    <SelectItem value="180" className="text-zinc-300">3 hours</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Location</Label>
              <Input
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="Studio address, Zoom link, etc."
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Details..."
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDialogOpen(false);
                setEditingTemplate(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.name}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingTemplate ? "Save" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}