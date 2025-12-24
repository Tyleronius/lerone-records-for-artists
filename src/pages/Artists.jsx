import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { useAppContext } from "@/components/contexts/AppContext";
import { usePermissions } from "@/components/contexts/PermissionsContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Music,
  MoreVertical,
  Edit,
  Trash2,
  ExternalLink,
  Users,
  FolderOpen,
  Upload,
  Loader2,
  Camera
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export default function Artists() {
  const { user } = useAppContext();
  const { organizationMembership, canManageOrganization, loading: permissionsLoading } = usePermissions();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingArtist, setEditingArtist] = useState(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingBandImage, setIsUploadingBandImage] = useState(false);
  const [formData, setFormData] = useState({
    stage_name: "",
    real_name: "",
    primary_genre: "",
    bio: "",
    status: "active",
    profile_image: "",
    band_image: "",
    social_links: {},
    organization_id: ""
  });

  const queryClient = useQueryClient();

  const { data: artists = [], isLoading } = useQuery({
    queryKey: ["artists"],
    queryFn: async () => {
      const allArtists = await base44.entities.Artist.list();
      if (canManageOrganization && organizationMembership?.organization_id) {
        return allArtists.filter(artist => artist.organization_id === organizationMembership.organization_id);
      }
      return allArtists;
    },
    enabled: !!user && !permissionsLoading,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: () => base44.entities.Project.list(),
  });

  const { data: bandMembers = [] } = useQuery({
    queryKey: ["artistMembers"],
    queryFn: () => base44.entities.ArtistMembership.list(),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Artist.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["artists"] });
      setIsCreateOpen(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Artist.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["artists"] });
      setEditingArtist(null);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Artist.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["artists"] });
    },
  });

  const resetForm = () => {
    setFormData({
      stage_name: "",
      real_name: "",
      primary_genre: "",
      bio: "",
      status: "active",
      profile_image: "",
      band_image: "",
      social_links: {},
      organization_id: (canManageOrganization && organizationMembership?.organization_id) ? organizationMembership.organization_id : ""
    });
  };

  const handleEdit = (artist) => {
    setFormData({
      stage_name: artist.stage_name || "",
      real_name: artist.real_name || "",
      primary_genre: artist.primary_genre || "",
      bio: artist.bio || "",
      status: artist.status || "active",
      profile_image: artist.profile_image || "",
      band_image: artist.band_image || "",
      social_links: artist.social_links || {},
      organization_id: artist.organization_id || ""
    });
    setEditingArtist(artist);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData({ ...formData, profile_image: file_url });
    } catch (error) {
      console.error("Failed to upload image:", error);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleBandImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingBandImage(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData({ ...formData, band_image: file_url });
    } catch (error) {
      console.error("Failed to upload band image:", error);
    } finally {
      setIsUploadingBandImage(false);
    }
  };

  const handleSubmit = () => {
    const dataToSubmit = { ...formData };
    if (canManageOrganization && organizationMembership?.organization_id && !dataToSubmit.organization_id) {
      dataToSubmit.organization_id = organizationMembership.organization_id;
    }
    
    if (editingArtist) {
      updateMutation.mutate({ id: editingArtist.id, data: dataToSubmit });
    } else {
      createMutation.mutate(dataToSubmit);
    }
  };

  const filteredArtists = artists.filter((artist) => {
    const matchesSearch = artist.stage_name?.toLowerCase().includes(search.toLowerCase()) ||
      artist.primary_genre?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || artist.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getArtistStats = (artistId) => {
    const artistProjects = projects.filter(p => p.artist_id === artistId);
    const artistMembers = bandMembers.filter(m => m.artist_id === artistId);
    return {
      projects: artistProjects.length,
      members: artistMembers.length,
      activeProjects: artistProjects.filter(p => !["RELEASED", "ARCHIVED"].includes(p.status)).length
    };
  };

  if (permissionsLoading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Artists</h1>
          <p className="text-zinc-500 mt-1">Manage your roster</p>
        </div>
        <Button
          onClick={() => setIsCreateOpen(true)}
          className="bg-gradient-to-r from-[#D4AF37] to-[#C9A66C] hover:from-[#C9A66C] hover:to-[#D4AF37] text-black font-semibold"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Artist
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <Input
            placeholder="Search artists..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-500 focus:border-amber-500"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40 bg-zinc-900 border-zinc-800 text-white">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent className="bg-zinc-900 border-zinc-800">
            <SelectItem value="all" className="text-zinc-300">All Status</SelectItem>
            <SelectItem value="active" className="text-zinc-300">Active</SelectItem>
            <SelectItem value="inactive" className="text-zinc-300">Inactive</SelectItem>
            <SelectItem value="developing" className="text-zinc-300">Developing</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Artists Grid */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="bg-zinc-900/50 border-zinc-800 animate-pulse">
              <CardContent className="p-6">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-16 h-16 rounded-full bg-zinc-800" />
                  <div className="flex-1">
                    <div className="h-5 bg-zinc-800 rounded w-32 mb-2" />
                    <div className="h-4 bg-zinc-800 rounded w-24" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredArtists.length === 0 ? (
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Music className="h-16 w-16 text-zinc-700 mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No artists found</h3>
            <p className="text-zinc-500 text-center mb-6">
              {search ? "Try adjusting your search" : "Start by adding your first artist"}
            </p>
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Artist
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredArtists.map((artist) => {
            const stats = getArtistStats(artist.id);
            return (
              <Card
                key={artist.id}
                className="relative bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 transition-all group overflow-hidden h-80"
              >
                {/* Band Image Background - Full Card */}
                <div className="absolute inset-0">
                  {artist.band_image ? (
                    <img 
                      src={artist.band_image} 
                      alt={artist.stage_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-zinc-800 to-zinc-900 flex items-center justify-center">
                      <Music className="h-20 w-20 text-zinc-700" />
                    </div>
                  )}
                  {/* Gradient Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />
                </div>

                {/* Dropdown Menu */}
                <div className="absolute top-3 right-3 z-30">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="secondary" size="icon" className="h-8 w-8 bg-black/80 hover:bg-black text-white backdrop-blur-sm border border-white/20">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="bg-zinc-900 border-zinc-800">
                      <DropdownMenuItem
                        onClick={() => handleEdit(artist)}
                        className="text-zinc-300 hover:text-white hover:bg-zinc-800"
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => deleteMutation.mutate(artist.id)}
                        className="text-red-400 hover:text-red-300 hover:bg-zinc-800"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Content Overlay - Clickable */}
                <Link
                  to={createPageUrl("ArtistDetail") + `?id=${artist.id}`}
                  className="relative z-10 h-full flex flex-col justify-between p-6 cursor-pointer"
                >
                  <div className="flex-1" />
                  
                  {/* Artist Info - Hidden by default on desktop, shown on hover. Always visible on mobile */}
                  <div className="space-y-4 opacity-0 md:group-hover:opacity-100 md:opacity-0 opacity-100 transition-opacity duration-300">
                    <div className="flex items-center gap-4">
                      <Avatar className="h-16 w-16 border-2 border-white/20 group-hover:border-amber-500/50 transition-colors backdrop-blur-sm">
                        <AvatarImage src={artist.profile_image} />
                        <AvatarFallback className="bg-zinc-800/80 text-amber-500 text-xl">
                          {artist.stage_name?.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-white text-xl group-hover:text-amber-400 transition-colors truncate drop-shadow-lg">
                          {artist.stage_name}
                        </h3>
                        <p className="text-sm text-white/80 truncate drop-shadow">{artist.primary_genre || "No genre"}</p>
                        <Badge className={cn(
                          "mt-2 text-xs backdrop-blur-sm",
                          artist.status === "active" ? "bg-green-500/30 text-green-300 border-green-400/30" :
                          artist.status === "developing" ? "bg-blue-500/30 text-blue-300 border-blue-400/30" :
                          "bg-zinc-500/30 text-zinc-300 border-zinc-400/30"
                        )}>
                          {artist.status}
                        </Badge>
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="flex items-center justify-between pt-3 border-t border-white/10">
                      <div className="flex items-center gap-4 text-sm">
                        <div className="flex items-center gap-1.5 text-white/70">
                          <FolderOpen className="h-4 w-4" />
                          <span>{stats.projects}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-white/70">
                          <Users className="h-4 w-4" />
                          <span>{stats.members}</span>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" className="text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 backdrop-blur-sm">
                        View <ExternalLink className="h-3 w-3 ml-1" />
                      </Button>
                    </div>
                  </div>
                </Link>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={isCreateOpen || !!editingArtist} onOpenChange={(open) => {
        if (!open) {
          setIsCreateOpen(false);
          setEditingArtist(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle>{editingArtist ? "Edit Artist" : "Add New Artist"}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 overflow-y-auto px-1">
          <div className="space-y-4 py-2 md:py-4 pr-3">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar className="h-20 w-20 border-2 border-zinc-700">
                  <AvatarImage src={formData.profile_image} />
                  <AvatarFallback className="bg-zinc-800 text-amber-500 text-2xl">
                    {formData.stage_name?.charAt(0) || "A"}
                  </AvatarFallback>
                </Avatar>
                <div className="space-y-2">
                  <Label className="text-zinc-400 text-xs">Profile Photo</Label>
                  <label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                      disabled={isUploadingImage}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-zinc-700 text-zinc-400 hover:text-white"
                      disabled={isUploadingImage}
                      asChild
                    >
                      <span className="cursor-pointer">
                        {isUploadingImage ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <Upload className="h-4 w-4 mr-2" />
                            Upload
                          </>
                        )}
                      </span>
                    </Button>
                  </label>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400 text-xs">Band Photo (Card Background)</Label>
                <div className="flex items-center gap-2">
                  {formData.band_image && (
                    <div className="relative h-20 w-32 rounded-lg overflow-hidden border border-zinc-700">
                      <img src={formData.band_image} alt="Band" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleBandImageUpload}
                      className="hidden"
                      disabled={isUploadingBandImage}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-zinc-700 text-zinc-400 hover:text-white"
                      disabled={isUploadingBandImage}
                      asChild
                    >
                      <span className="cursor-pointer">
                        {isUploadingBandImage ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <Camera className="h-4 w-4 mr-2" />
                            {formData.band_image ? 'Change' : 'Upload'}
                          </>
                        )}
                      </span>
                    </Button>
                  </label>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Stage Name *</Label>
                <Input
                  value={formData.stage_name}
                  onChange={(e) => setFormData({ ...formData, stage_name: e.target.value })}
                  placeholder="Artist name"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Real Name</Label>
                <Input
                  value={formData.real_name}
                  onChange={(e) => setFormData({ ...formData, real_name: e.target.value })}
                  placeholder="Legal name"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Genre</Label>
                <Input
                  value={formData.primary_genre}
                  onChange={(e) => setFormData({ ...formData, primary_genre: e.target.value })}
                  placeholder="e.g., Hip-Hop, R&B"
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
                    <SelectItem value="inactive" className="text-zinc-300">Inactive</SelectItem>
                    <SelectItem value="developing" className="text-zinc-300">Developing</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Bio</Label>
              <Textarea
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                placeholder="Artist biography..."
                className="bg-zinc-800 border-zinc-700 text-white min-h-24"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Social Links</Label>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  value={formData.social_links?.instagram || ""}
                  onChange={(e) => setFormData({
                    ...formData,
                    social_links: { ...formData.social_links, instagram: e.target.value }
                  })}
                  placeholder="Instagram"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
                <Input
                  value={formData.social_links?.spotify || ""}
                  onChange={(e) => setFormData({
                    ...formData,
                    social_links: { ...formData.social_links, spotify: e.target.value }
                  })}
                  placeholder="Spotify"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
            </div>
            </ScrollArea>
            <DialogFooter className="flex-shrink-0 mt-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsCreateOpen(false);
                setEditingArtist(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.stage_name || createMutation.isPending || updateMutation.isPending}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingArtist ? "Save Changes" : "Add Artist"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}