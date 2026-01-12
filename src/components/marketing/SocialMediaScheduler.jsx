import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAppContext } from "@/components/contexts/AppContext";
import { format } from "date-fns";
import {
  Plus,
  Instagram,
  Facebook,
  Linkedin,
  Youtube,
  Music2,
  Calendar,
  Image as ImageIcon,
  Trash2,
  Edit,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  Upload,
  Sparkles
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const PLATFORMS = [
  { value: "instagram", label: "Instagram", icon: Instagram, color: "text-pink-500" },
  { value: "tiktok", label: "TikTok", icon: Music2, color: "text-cyan-500" },
  { value: "twitter", label: "Twitter/X", icon: Music2, color: "text-blue-400" },
  { value: "facebook", label: "Facebook", icon: Facebook, color: "text-blue-600" },
  { value: "linkedin", label: "LinkedIn", icon: Linkedin, color: "text-blue-700" },
  { value: "youtube", label: "YouTube", icon: Youtube, color: "text-red-500" },
];

export default function SocialMediaScheduler({ artistId }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [formData, setFormData] = useState({
    platforms: ["instagram"],
    content: "",
    scheduled_date: "",
    hashtags: [],
    media_urls: []
  });

  const queryClient = useQueryClient();

  const { data: posts = [] } = useQuery({
    queryKey: ["socialPosts", artistId],
    queryFn: () => base44.entities.SocialMediaPost.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["artistProjects", artistId],
    queryFn: () => base44.entities.Project.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const createPostMutation = useMutation({
    mutationFn: (data) => base44.entities.SocialMediaPost.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["socialPosts", artistId] });
      setIsDialogOpen(false);
      resetForm();
      toast.success("Post created!");
    },
  });

  const updatePostMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.SocialMediaPost.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["socialPosts", artistId] });
      setEditingPost(null);
      setIsDialogOpen(false);
      resetForm();
      toast.success("Post updated!");
    },
  });

  const deletePostMutation = useMutation({
    mutationFn: (id) => base44.entities.SocialMediaPost.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["socialPosts", artistId] });
      toast.success("Post deleted!");
    },
  });

  const resetForm = () => {
    setFormData({
      platforms: ["instagram"],
      content: "",
      scheduled_date: "",
      hashtags: [],
      media_urls: []
    });
  };

  const handleEdit = (post) => {
    setFormData({
      platforms: [post.platform] || ["instagram"],
      content: post.content || "",
      scheduled_date: post.scheduled_date ? post.scheduled_date.split('T')[0] + 'T' + post.scheduled_date.split('T')[1].substring(0, 5) : "",
      hashtags: post.hashtags || [],
      media_urls: post.media_urls || []
    });
    setEditingPost(post);
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    // Create a post for each selected platform
    const posts = formData.platforms.map(platform => ({
      artist_id: artistId,
      platform: platform,
      content: formData.content,
      scheduled_date: formData.scheduled_date,
      hashtags: formData.hashtags,
      media_urls: formData.media_urls,
      status: formData.scheduled_date ? "scheduled" : "draft"
    }));

    if (editingPost) {
      updatePostMutation.mutate({ id: editingPost.id, data: posts[0] });
    } else {
      // Create posts for all selected platforms
      Promise.all(posts.map(post => createPostMutation.mutateAsync(post)))
        .then(() => {
          setIsDialogOpen(false);
          resetForm();
          toast.success(`Created ${posts.length} post(s)!`);
        });
    }
  };

  const handleMediaUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setIsUploadingMedia(true);
    try {
      const uploadPromises = files.map(file => 
        base44.integrations.Core.UploadFile({ file })
      );
      const results = await Promise.all(uploadPromises);
      const urls = results.map(r => r.file_url);
      setFormData({ ...formData, media_urls: [...formData.media_urls, ...urls] });
      toast.success("Media uploaded!");
    } catch (error) {
      toast.error("Failed to upload media");
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const generateCaption = async () => {
    setIsGeneratingCaption(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate an engaging social media caption for ${formData.platforms.join(", ")}. 
        The post is for a music artist. Make it creative, authentic, and include relevant hashtags.
        Keep it under 150 characters for Twitter, under 200 for Instagram.
        Return just the caption text with hashtags.`,
      });
      setFormData({ ...formData, content: response });
      toast.success("Caption generated!");
    } catch (error) {
      toast.error("Failed to generate caption");
    } finally {
      setIsGeneratingCaption(false);
    }
  };

  const getPlatformIcon = (platform) => {
    const config = PLATFORMS.find(p => p.value === platform);
    return config ? config.icon : Music2;
  };

  const getPlatformColor = (platform) => {
    const config = PLATFORMS.find(p => p.value === platform);
    return config ? config.color : "text-zinc-500";
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "posted":
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "scheduled":
        return <Clock className="h-4 w-4 text-blue-500" />;
      case "failed":
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Edit className="h-4 w-4 text-zinc-500" />;
    }
  };

  const sortedPosts = [...posts].sort((a, b) => {
    if (a.status === "scheduled" && b.status !== "scheduled") return -1;
    if (a.status !== "scheduled" && b.status === "scheduled") return 1;
    return new Date(b.scheduled_date || b.created_date) - new Date(a.scheduled_date || a.created_date);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Social Media Scheduler</h2>
        <Button
          onClick={() => setIsDialogOpen(true)}
          className="bg-amber-500 hover:bg-amber-600 text-black"
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Post
        </Button>
      </div>

      {posts.length === 0 ? (
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Calendar className="h-16 w-16 text-zinc-700 mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No posts yet</h3>
            <p className="text-zinc-500 text-center mb-6">
              Start scheduling content across all your social platforms
            </p>
            <Button
              onClick={() => setIsDialogOpen(true)}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              <Plus className="h-4 w-4 mr-2" />
              Create First Post
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedPosts.map((post) => {
            const PlatformIcon = getPlatformIcon(post.platform);
            return (
              <Card key={post.id} className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 transition-all">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <PlatformIcon className={cn("h-5 w-5", getPlatformColor(post.platform))} />
                      <Badge className={cn(
                        "text-xs",
                        post.status === "posted" ? "bg-green-500/20 text-green-400" :
                        post.status === "scheduled" ? "bg-blue-500/20 text-blue-400" :
                        post.status === "failed" ? "bg-red-500/20 text-red-400" :
                        "bg-zinc-500/20 text-zinc-400"
                      )}>
                        {getStatusIcon(post.status)}
                        <span className="ml-1">{post.status}</span>
                      </Badge>
                    </div>
                    <div className="flex gap-1">
                      {post.status !== "posted" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(post)}
                          className="h-7 w-7 text-zinc-500 hover:text-white"
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deletePostMutation.mutate(post.id)}
                        className="h-7 w-7 text-zinc-500 hover:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>

                  {post.media_urls?.length > 0 && (
                    <div className="aspect-square overflow-hidden rounded-lg bg-zinc-800">
                      <img
                        src={post.media_urls[0]}
                        alt="Post media"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <p className="text-sm text-zinc-300 line-clamp-3">{post.content}</p>

                  {post.hashtags?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {post.hashtags.slice(0, 3).map((tag, i) => (
                        <Badge key={i} variant="outline" className="border-zinc-700 text-zinc-500 text-xs">
                          #{tag}
                        </Badge>
                      ))}
                      {post.hashtags.length > 3 && (
                        <Badge variant="outline" className="border-zinc-700 text-zinc-500 text-xs">
                          +{post.hashtags.length - 3}
                        </Badge>
                      )}
                    </div>
                  )}

                  {post.scheduled_date && (
                    <div className="flex items-center gap-2 text-xs text-zinc-500 pt-2 border-t border-zinc-800">
                      <Calendar className="h-3 w-3" />
                      {format(new Date(post.scheduled_date), "MMM d, yyyy 'at' h:mm a")}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsDialogOpen(false);
          setEditingPost(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingPost ? "Edit Post" : "Create Social Media Post"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-3">
              <Label className="text-zinc-400">Post to Platforms (select multiple)</Label>
              <div className="grid grid-cols-2 gap-3">
                {PLATFORMS.map((platform) => (
                  <div key={platform.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={platform.value}
                      checked={formData.platforms.includes(platform.value)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setFormData({ ...formData, platforms: [...formData.platforms, platform.value] });
                        } else {
                          setFormData({ ...formData, platforms: formData.platforms.filter(p => p !== platform.value) });
                        }
                      }}
                      className="border-zinc-600 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500"
                    />
                    <Label
                      htmlFor={platform.value}
                      className="text-sm text-zinc-300 cursor-pointer flex items-center gap-2"
                    >
                      <platform.icon className={cn("h-4 w-4", platform.color)} />
                      {platform.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-zinc-400">Caption</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={generateCaption}
                  disabled={isGeneratingCaption}
                  className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                >
                  {isGeneratingCaption ? (
                    <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3 mr-2" />
                  )}
                  AI Generate
                </Button>
              </div>
              <Textarea
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                placeholder="Write your post caption..."
                className="bg-zinc-800 border-zinc-700 text-white min-h-32"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-zinc-400">Media</Label>
              <div className="grid grid-cols-4 gap-3">
                {formData.media_urls.map((url, index) => (
                  <div key={index} className="relative group aspect-square">
                    <img
                      src={url}
                      alt={`Media ${index + 1}`}
                      className="w-full h-full object-cover rounded-lg border border-zinc-700"
                    />
                    <Button
                      size="icon"
                      variant="secondary"
                      className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 bg-zinc-900/90 hover:bg-red-500"
                      onClick={() => setFormData({
                        ...formData,
                        media_urls: formData.media_urls.filter((_, i) => i !== index)
                      })}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
                {formData.media_urls.length < 4 && (
                  <label className="aspect-square border-2 border-dashed border-zinc-700 rounded-lg flex items-center justify-center cursor-pointer hover:border-zinc-600 transition-colors">
                    <input
                      type="file"
                      accept="image/*,video/*"
                      multiple
                      onChange={handleMediaUpload}
                      className="hidden"
                      disabled={isUploadingMedia}
                    />
                    {isUploadingMedia ? (
                      <Loader2 className="h-6 w-6 text-zinc-600 animate-spin" />
                    ) : (
                      <Upload className="h-6 w-6 text-zinc-600" />
                    )}
                  </label>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-zinc-400">Schedule Date & Time</Label>
              <Input
                type="datetime-local"
                value={formData.scheduled_date}
                onChange={(e) => setFormData({ ...formData, scheduled_date: e.target.value })}
                className="bg-zinc-800 border-zinc-700 text-white"
              />
              <p className="text-xs text-zinc-600">Leave empty to save as draft</p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDialogOpen(false);
                setEditingPost(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.content || formData.platforms.length === 0 || createPostMutation.isPending || updatePostMutation.isPending}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingPost ? "Update Post" : `Create Post${formData.platforms.length > 1 ? `s (${formData.platforms.length})` : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}