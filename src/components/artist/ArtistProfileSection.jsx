import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Edit, Save, X, Plus, Trash2, Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function ArtistProfileSection({ artist }) {
  const [isEditing, setIsEditing] = useState(false);
  const [isContactDialogOpen, setIsContactDialogOpen] = useState(false);
  const [isUploadingProfile, setIsUploadingProfile] = useState(false);
  const [formData, setFormData] = useState({
    stage_name: artist?.stage_name || "",
    real_name: artist?.real_name || "",
    primary_genre: artist?.primary_genre || "",
    bio: artist?.bio || "",
    status: artist?.status || "active",
    social_links: artist?.social_links || {},
    key_contacts: artist?.key_contacts || []
  });
  const [newContact, setNewContact] = useState({ name: "", role: "", email: "", phone: "" });

  const queryClient = useQueryClient();

  const updateArtistMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Artist.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["artist", artist.id] });
      toast.success("Profile updated successfully!");
      setIsEditing(false);
    },
  });

  const handleSave = () => {
    updateArtistMutation.mutate({ id: artist.id, data: formData });
  };

  const handleCancel = () => {
    setFormData({
      stage_name: artist.stage_name || "",
      real_name: artist.real_name || "",
      primary_genre: artist.primary_genre || "",
      bio: artist.bio || "",
      status: artist.status || "active",
      social_links: artist.social_links || {},
      key_contacts: artist.key_contacts || []
    });
    setIsEditing(false);
  };

  const handleSocialLinkChange = (platform, value) => {
    setFormData({
      ...formData,
      social_links: { ...formData.social_links, [platform]: value }
    });
  };

  const handleAddContact = () => {
    if (!newContact.name || !newContact.role) return;
    
    setFormData({
      ...formData,
      key_contacts: [...formData.key_contacts, newContact]
    });
    setNewContact({ name: "", role: "", email: "", phone: "" });
    setIsContactDialogOpen(false);
  };

  const handleRemoveContact = (index) => {
    setFormData({
      ...formData,
      key_contacts: formData.key_contacts.filter((_, i) => i !== index)
    });
  };

  const handleProfileImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingProfile(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      await base44.entities.Artist.update(artist.id, {
        ...artist,
        profile_image: file_url
      });
      queryClient.invalidateQueries({ queryKey: ["artist", artist.id] });
      toast.success("Profile image updated!");
    } catch (error) {
      toast.error("Failed to upload image");
    } finally {
      setIsUploadingProfile(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Edit Button */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-white">Artist Profile</h2>
        {!isEditing ? (
          <Button
            onClick={() => setIsEditing(true)}
            variant="outline"
            className="border-zinc-700 text-zinc-400 hover:text-white"
          >
            <Edit className="h-4 w-4 mr-2" />
            Edit Profile
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button
              onClick={handleCancel}
              variant="outline"
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={updateArtistMutation.isPending}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              <Save className="h-4 w-4 mr-2" />
              Save Changes
            </Button>
          </div>
        )}
      </div>

      {/* Basic Information */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-white">Basic Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-6">
            <div className="relative">
              <div className="h-24 w-24 rounded-full overflow-hidden bg-zinc-800 border-2 border-zinc-700">
                {artist.profile_image ? (
                  <img src={artist.profile_image} alt={artist.stage_name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-3xl text-amber-500">
                    {artist.stage_name?.charAt(0)}
                  </div>
                )}
              </div>
              {isEditing && (
                <label className="absolute bottom-0 right-0 cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProfileImageUpload}
                    className="hidden"
                    disabled={isUploadingProfile}
                  />
                  <div className="h-7 w-7 rounded-full bg-amber-500 hover:bg-amber-600 text-black flex items-center justify-center border-2 border-zinc-900 transition-colors">
                    {isUploadingProfile ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Upload className="h-3 w-3" />
                    )}
                  </div>
                </label>
              )}
            </div>
            {!isEditing && (
              <div>
                <h3 className="text-2xl font-bold text-white">{artist.stage_name}</h3>
                {artist.real_name && (
                  <p className="text-zinc-500 mt-1">Legal Name: {artist.real_name}</p>
                )}
                <Badge className={cn(
                  "mt-2",
                  artist.status === "active" ? "bg-green-500/20 text-green-400" :
                  artist.status === "developing" ? "bg-blue-500/20 text-blue-400" :
                  "bg-zinc-500/20 text-zinc-400"
                )}>
                  {artist.status}
                </Badge>
              </div>
            )}
          </div>

          {isEditing && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Stage Name *</Label>
                <Input
                  value={formData.stage_name}
                  onChange={(e) => setFormData({ ...formData, stage_name: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Legal Name</Label>
                <Input
                  value={formData.real_name}
                  onChange={(e) => setFormData({ ...formData, real_name: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Primary Genre *</Label>
                <Input
                  value={formData.primary_genre}
                  onChange={(e) => setFormData({ ...formData, primary_genre: e.target.value })}
                  placeholder="e.g., Pop, Hip-Hop, Rock"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="active" className="text-zinc-300">Active</SelectItem>
                    <SelectItem value="developing" className="text-zinc-300">Developing</SelectItem>
                    <SelectItem value="inactive" className="text-zinc-300">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label className="text-zinc-400">Biography</Label>
            {isEditing ? (
              <Textarea
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                placeholder="Artist biography..."
                className="bg-zinc-800 border-zinc-700 text-white min-h-32"
              />
            ) : (
              <p className="text-zinc-300 leading-relaxed">
                {artist.bio || <span className="text-zinc-600">No biography added</span>}
              </p>
            )}
          </div>

          {!isEditing && artist.primary_genre && (
            <div>
              <Label className="text-zinc-400 mb-2 block">Genre</Label>
              <Badge className="bg-amber-500/20 text-amber-400">{artist.primary_genre}</Badge>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Social Media Links */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-white">Social Media Links</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 gap-4">
            {['instagram', 'tiktok', 'youtube', 'spotify', 'soundcloud', 'website'].map((platform) => (
              <div key={platform} className="space-y-2">
                <Label className="text-zinc-400 capitalize">{platform}</Label>
                {isEditing ? (
                  <Input
                    value={formData.social_links?.[platform] || ""}
                    onChange={(e) => handleSocialLinkChange(platform, e.target.value)}
                    placeholder={`https://${platform}.com/...`}
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                ) : (
                  <div>
                    {artist.social_links?.[platform] ? (
                      <a
                        href={artist.social_links[platform]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-amber-500 hover:text-amber-400 text-sm truncate block"
                      >
                        {artist.social_links[platform]}
                      </a>
                    ) : (
                      <p className="text-zinc-600 text-sm">Not added</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Key Contacts */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-white">Key Contacts</CardTitle>
          {isEditing && (
            <Button
              onClick={() => setIsContactDialogOpen(true)}
              size="sm"
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Contact
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {formData.key_contacts?.length > 0 ? (
            <div className="space-y-3">
              {formData.key_contacts.map((contact, index) => (
                <div key={index} className="p-4 rounded-lg bg-zinc-800 border border-zinc-700">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-medium text-white">{contact.name}</h4>
                      <p className="text-sm text-zinc-500">{contact.role}</p>
                      {contact.email && (
                        <p className="text-sm text-zinc-400 mt-1">{contact.email}</p>
                      )}
                      {contact.phone && (
                        <p className="text-sm text-zinc-400">{contact.phone}</p>
                      )}
                    </div>
                    {isEditing && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveContact(index)}
                        className="text-zinc-500 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-zinc-600 text-center py-8">No contacts added yet</p>
          )}
        </CardContent>
      </Card>

      {/* Add Contact Dialog */}
      <Dialog open={isContactDialogOpen} onOpenChange={setIsContactDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white">
          <DialogHeader>
            <DialogTitle>Add Key Contact</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Name *</Label>
              <Input
                value={newContact.name}
                onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                placeholder="Contact name"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Role *</Label>
              <Input
                value={newContact.role}
                onChange={(e) => setNewContact({ ...newContact, role: e.target.value })}
                placeholder="e.g., Manager, Agent, Publicist"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Email</Label>
              <Input
                type="email"
                value={newContact.email}
                onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
                placeholder="email@example.com"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Phone</Label>
              <Input
                value={newContact.phone}
                onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                placeholder="+1 234 567 8900"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsContactDialogOpen(false);
                setNewContact({ name: "", role: "", email: "", phone: "" });
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddContact}
              disabled={!newContact.name || !newContact.role}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              Add Contact
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}