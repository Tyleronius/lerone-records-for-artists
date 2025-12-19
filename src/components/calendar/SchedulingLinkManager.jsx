import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Copy, Edit, Trash2, ExternalLink, Calendar, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function SchedulingLinkManager({ artistId, userId }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingLink, setEditingLink] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    duration_minutes: 30,
    buffer_minutes: 0,
    description: "",
    meeting_location: "",
    color: "#D4AF37"
  });

  const queryClient = useQueryClient();

  const { data: links = [] } = useQuery({
    queryKey: ["schedulingLinks", userId],
    queryFn: () => base44.entities.SchedulingLink.filter({ user_id: userId }),
    enabled: !!userId,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.SchedulingLink.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schedulingLinks"] });
      setIsDialogOpen(false);
      resetForm();
      toast.success("Scheduling link created!");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.SchedulingLink.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schedulingLinks"] });
      setIsDialogOpen(false);
      setEditingLink(null);
      resetForm();
      toast.success("Link updated!");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.SchedulingLink.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schedulingLinks"] });
      toast.success("Link deleted!");
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      slug: "",
      duration_minutes: 30,
      buffer_minutes: 0,
      description: "",
      meeting_location: "",
      color: "#D4AF37"
    });
  };

  const handleEdit = (link) => {
    setFormData({
      title: link.title || "",
      slug: link.slug || "",
      duration_minutes: link.duration_minutes || 30,
      buffer_minutes: link.buffer_minutes || 0,
      description: link.description || "",
      meeting_location: link.meeting_location || "",
      color: link.color || "#D4AF37"
    });
    setEditingLink(link);
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    const linkData = {
      ...formData,
      user_id: userId,
      artist_id: artistId,
      slug: formData.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-')
    };

    if (editingLink) {
      updateMutation.mutate({ id: editingLink.id, data: linkData });
    } else {
      createMutation.mutate(linkData);
    }
  };

  const copyLink = (slug) => {
    const url = `${window.location.origin}/book/${slug}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copied to clipboard!");
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-white">Scheduling Links</CardTitle>
          <p className="text-sm text-zinc-500 mt-1">Share your availability like Calendly</p>
        </div>
        <Button
          onClick={() => setIsDialogOpen(true)}
          className="bg-amber-500 hover:bg-amber-600 text-black"
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Link
        </Button>
      </CardHeader>
      <CardContent>
        {links.length === 0 ? (
          <div className="text-center py-8">
            <Calendar className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500 mb-4">No scheduling links yet</p>
            <Button
              onClick={() => setIsDialogOpen(true)}
              variant="outline"
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Create your first link
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {links.map((link) => (
              <div
                key={link.id}
                className="p-4 rounded-lg bg-zinc-800/50 border border-zinc-800 hover:border-zinc-700 transition-colors"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <h4 className="font-medium text-white">{link.title}</h4>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="border-zinc-700 text-zinc-400">
                        <Clock className="h-3 w-3 mr-1" />
                        {link.duration_minutes} min
                      </Badge>
                      <Badge variant="outline" className="border-green-500/30 text-green-400">
                        {link.bookings_count || 0} bookings
                      </Badge>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => copyLink(link.slug)}
                      className="h-8 w-8 text-zinc-500 hover:text-white"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleEdit(link)}
                      className="h-8 w-8 text-zinc-500 hover:text-white"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteMutation.mutate(link.id)}
                      className="h-8 w-8 text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <ExternalLink className="h-3 w-3" />
                  <span className="truncate">/book/{link.slug}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsDialogOpen(false);
          setEditingLink(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingLink ? "Edit Link" : "Create Scheduling Link"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Title *</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g., 30 Minute Meeting"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">URL Slug *</Label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-zinc-500">/book/</span>
                <Input
                  value={formData.slug}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="my-meeting"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Duration (minutes)</Label>
                <Select
                  value={formData.duration_minutes.toString()}
                  onValueChange={(value) => setFormData({ ...formData, duration_minutes: parseInt(value) })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="15" className="text-zinc-300">15 min</SelectItem>
                    <SelectItem value="30" className="text-zinc-300">30 min</SelectItem>
                    <SelectItem value="45" className="text-zinc-300">45 min</SelectItem>
                    <SelectItem value="60" className="text-zinc-300">1 hour</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Buffer (minutes)</Label>
                <Select
                  value={formData.buffer_minutes.toString()}
                  onValueChange={(value) => setFormData({ ...formData, buffer_minutes: parseInt(value) })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="0" className="text-zinc-300">None</SelectItem>
                    <SelectItem value="5" className="text-zinc-300">5 min</SelectItem>
                    <SelectItem value="10" className="text-zinc-300">10 min</SelectItem>
                    <SelectItem value="15" className="text-zinc-300">15 min</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Meeting Location</Label>
              <Input
                value={formData.meeting_location}
                onChange={(e) => setFormData({ ...formData, meeting_location: e.target.value })}
                placeholder="Zoom link, address, etc."
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="What is this meeting for?"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDialogOpen(false);
                setEditingLink(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.title || !formData.slug}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingLink ? "Save Changes" : "Create Link"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}