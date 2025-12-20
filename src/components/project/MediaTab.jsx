import React, { useState, useMemo, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Upload, Loader2, ThumbsUp, ThumbsDown, ExternalLink, Trash2, MessageSquare, ArrowUpDown } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import CommentSection from "@/components/CommentSection";

export default function MediaTab({ projectId, artistId }) {
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingSocial, setIsUploadingSocial] = useState(false);
  const [socialCaption, setSocialCaption] = useState("");
  const [user, setUser] = useState(null);
  const [coverSortBy, setCoverSortBy] = useState("popular");
  const [socialSortBy, setSocialSortBy] = useState("popular");
  const [socialFilterBy, setSocialFilterBy] = useState("all");
  const [commentingFile, setCommentingFile] = useState(null);
  const [fullscreenFile, setFullscreenFile] = useState(null);
  const [fullscreenCollection, setFullscreenCollection] = useState([]);

  const queryClient = useQueryClient();

  React.useEffect(() => {
    loadUser();
  }, []);

  React.useEffect(() => {
    if (!fullscreenFile) return;

    const handleKeyDown = (e) => {
      if (e.key === "ArrowRight") {
        const currentIndex = fullscreenCollection.findIndex(f => f.id === fullscreenFile.id);
        if (currentIndex < fullscreenCollection.length - 1) {
          setFullscreenFile(fullscreenCollection[currentIndex + 1]);
        }
      } else if (e.key === "ArrowLeft") {
        const currentIndex = fullscreenCollection.findIndex(f => f.id === fullscreenFile.id);
        if (currentIndex > 0) {
          setFullscreenFile(fullscreenCollection[currentIndex - 1]);
        }
      } else if (e.key === "Escape") {
        setFullscreenFile(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [fullscreenFile, fullscreenCollection]);

  const loadUser = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);
    } catch (e) {
      console.log("Not logged in");
    }
  };

  const { data: coverArt = [], isLoading: isLoadingCover } = useQuery({
    queryKey: ["coverArt", projectId],
    queryFn: () => base44.entities.FileAsset.filter({ project_id: projectId, type: "ARTWORK" }),
    enabled: !!projectId,
    staleTime: 30000,
  });

  const { data: socialMedia = [], isLoading: isLoadingSocial } = useQuery({
    queryKey: ["socialMedia", projectId],
    queryFn: () => base44.entities.FileAsset.filter({ project_id: projectId, type: "SOCIAL_MEDIA" }),
    enabled: !!projectId,
    staleTime: 30000,
  });

  const createFileMutation = useMutation({
    mutationFn: (data) => base44.entities.FileAsset.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coverArt", projectId] });
      queryClient.invalidateQueries({ queryKey: ["socialMedia", projectId] });
    },
  });

  const updateFileMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.FileAsset.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coverArt", projectId] });
    },
  });

  const deleteFileMutation = useMutation({
    mutationFn: (id) => base44.entities.FileAsset.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coverArt", projectId] });
      queryClient.invalidateQueries({ queryKey: ["socialMedia", projectId] });
      toast.success("File deleted");
    },
  });

  const handleCoverUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setIsUploadingCover(true);
    try {
      const user = await base44.auth.me();
      for (const file of files) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        await createFileMutation.mutateAsync({
          project_id: projectId,
          artist_id: artistId,
          uploaded_by_user_id: user.id,
          uploaded_by_name: user.full_name || user.email,
          type: "ARTWORK",
          file_url,
          file_name: file.name,
          file_size: file.size,
          tags: ["cover_art"],
          notes: JSON.stringify({ votes: { thumbsUp: 0, thumbsDown: 0, doubleThumbsUp: 0 } })
        });
      }
      toast.success("Cover art uploaded!");
    } catch (error) {
      toast.error("Failed to upload");
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleSocialMediaUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setIsUploadingSocial(true);
    try {
      const user = await base44.auth.me();
      for (const file of files) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        await createFileMutation.mutateAsync({
          project_id: projectId,
          artist_id: artistId,
          uploaded_by_user_id: user.id,
          uploaded_by_name: user.full_name || user.email,
          type: "SOCIAL_MEDIA",
          file_url,
          file_name: file.name,
          file_size: file.size,
          notes: socialCaption,
          votes: []
        });
      }
      setSocialCaption("");
      toast.success("Social media uploaded!");
    } catch (error) {
      toast.error("Failed to upload");
    } finally {
      setIsUploadingSocial(false);
    }
  };

  const handleVote = useCallback(async (file, vote) => {
    const user = await base44.auth.me();
    const votes = file.votes || [];
    const existingVoteIndex = votes.findIndex(v => v.user_id === user.id);
    
    let newVotes;
    if (existingVoteIndex !== -1) {
      if (votes[existingVoteIndex].vote === vote) {
        newVotes = votes.filter((_, i) => i !== existingVoteIndex);
      } else {
        newVotes = [...votes];
        newVotes[existingVoteIndex] = { user_id: user.id, user_name: user.full_name || user.email, vote };
      }
    } else {
      newVotes = [...votes, { user_id: user.id, user_name: user.full_name || user.email, vote }];
    }

    await updateFileMutation.mutateAsync({
      id: file.id,
      data: { votes: newVotes }
    });
  }, [updateFileMutation]);

  const getVoteCounts = useCallback((file) => {
    const votes = file.votes || [];
    const doubleThumbsUp = votes.filter(v => v.vote === "double_thumbs_up").length;
    const thumbsUp = votes.filter(v => v.vote === "approved").length;
    const thumbsDown = votes.filter(v => v.vote === "rejected").length;
    return { doubleThumbsUp, thumbsUp, thumbsDown };
  }, []);

  const getUserVote = useCallback((file, user) => {
    if (!user || !file.votes) return null;
    const userVote = file.votes.find(v => v.user_id === user.id);
    return userVote?.vote || null;
  }, []);

  const getFileScore = useCallback((file) => {
    const counts = getVoteCounts(file);
    return (counts.doubleThumbsUp * 2) + counts.thumbsUp - counts.thumbsDown;
  }, [getVoteCounts]);

  const sortedCoverArt = useMemo(() => {
    const sorted = [...coverArt];
    switch (coverSortBy) {
      case "popular":
        return sorted.sort((a, b) => getFileScore(b) - getFileScore(a));
      case "newest":
        return sorted.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
      case "oldest":
        return sorted.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
      case "name":
        return sorted.sort((a, b) => a.file_name.localeCompare(b.file_name));
      default:
        return sorted;
    }
  }, [coverArt, coverSortBy, getFileScore]);

  const filteredAndSortedSocialMedia = useMemo(() => {
    // Filter by type
    let filtered = [...socialMedia];
    if (socialFilterBy === "photos") {
      filtered = filtered.filter(f => f.file_url.match(/\.(jpg|jpeg|png|gif|webp)$/i));
    } else if (socialFilterBy === "videos") {
      filtered = filtered.filter(f => !f.file_url.match(/\.(jpg|jpeg|png|gif|webp)$/i));
    }
    
    // Sort
    switch (socialSortBy) {
      case "popular":
        return filtered.sort((a, b) => getFileScore(b) - getFileScore(a));
      case "newest":
        return filtered.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
      case "oldest":
        return filtered.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
      case "name":
        return filtered.sort((a, b) => a.file_name.localeCompare(b.file_name));
      default:
        return filtered;
    }
  }, [socialMedia, socialSortBy, socialFilterBy, getFileScore]);

  return (
    <div className="space-y-6">
      {/* Cover Art Section */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="text-lg text-white">Cover Art</CardTitle>
            <div className="flex items-center gap-2">
              <Select value={coverSortBy} onValueChange={setCoverSortBy}>
                <SelectTrigger className="w-40 bg-zinc-800 border-zinc-700 text-white">
                  <ArrowUpDown className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800">
                  <SelectItem value="popular" className="text-zinc-300">Most Popular</SelectItem>
                  <SelectItem value="newest" className="text-zinc-300">Newest First</SelectItem>
                  <SelectItem value="oldest" className="text-zinc-300">Oldest First</SelectItem>
                  <SelectItem value="name" className="text-zinc-300">Name (A-Z)</SelectItem>
                </SelectContent>
              </Select>
              <label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleCoverUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  size="sm"
                  className="bg-amber-500 hover:bg-amber-600 text-black"
                  disabled={isUploadingCover}
                  asChild
                >
                  <span>
                    {isUploadingCover ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 mr-2" />
                    )}
                    Upload
                  </span>
                </Button>
              </label>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingCover ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
            </div>
          ) : coverArt.length === 0 ? (
            <div className="text-center py-12 text-zinc-500">
              No cover art uploaded yet
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedCoverArt.map((file) => {
                const counts = getVoteCounts(file);
                const userVote = getUserVote(file, user);
                return (
                  <div key={file.id} className="relative group">
                    <div 
                      className="aspect-square overflow-hidden rounded-lg border-2 border-zinc-700 hover:border-zinc-600 cursor-pointer"
                      onClick={() => {
                        setFullscreenFile(file);
                        setFullscreenCollection(sortedCoverArt);
                      }}
                    >
                      <img
                        src={file.file_url}
                        alt={file.file_name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                      <Button
                        size="icon"
                        variant="secondary"
                        onClick={() => setCommentingFile(file)}
                        className="h-7 w-7 bg-zinc-900/90 hover:bg-zinc-800"
                      >
                        <MessageSquare className="h-3 w-3" />
                      </Button>
                      <Button
                        size="icon"
                        variant="secondary"
                        onClick={() => deleteFileMutation.mutate(file.id)}
                        className="h-7 w-7 bg-zinc-900/90 hover:bg-red-500"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="mt-2 space-y-2">
                      <p className="text-xs text-zinc-400 truncate">{file.file_name}</p>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleVote(file, "double_thumbs_up")}
                          className={cn(
                            "flex-1 h-8 gap-1",
                            userVote === "double_thumbs_up" ? "bg-amber-500/20 text-amber-400 border-amber-500/40" : "border-zinc-700 hover:border-amber-500 hover:bg-amber-500/10"
                          )}
                        >
                          <ThumbsUp className="h-3 w-3" />
                          <ThumbsUp className="h-3 w-3 -ml-2" />
                          <span className="text-xs">{counts.doubleThumbsUp}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleVote(file, "approved")}
                          className={cn(
                            "flex-1 h-8 gap-1",
                            userVote === "approved" ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40" : "border-zinc-700 hover:border-emerald-500 hover:bg-emerald-500/10"
                          )}
                        >
                          <ThumbsUp className="h-3 w-3" />
                          <span className="text-xs">{counts.thumbsUp}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleVote(file, "rejected")}
                          className={cn(
                            "flex-1 h-8 gap-1",
                            userVote === "rejected" ? "bg-red-500/20 text-red-400 border-red-500/40" : "border-zinc-700 hover:border-red-500 hover:bg-red-500/10"
                          )}
                        >
                          <ThumbsDown className="h-3 w-3" />
                          <span className="text-xs">{counts.thumbsDown}</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Social Media Section */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="text-lg text-white">Social Media Content</CardTitle>
            <div className="flex items-center gap-2">
              <Select value={socialFilterBy} onValueChange={setSocialFilterBy}>
                <SelectTrigger className="w-32 bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800">
                  <SelectItem value="all" className="text-zinc-300">All</SelectItem>
                  <SelectItem value="photos" className="text-zinc-300">Photos</SelectItem>
                  <SelectItem value="videos" className="text-zinc-300">Videos</SelectItem>
                </SelectContent>
              </Select>
              <Select value={socialSortBy} onValueChange={setSocialSortBy}>
                <SelectTrigger className="w-40 bg-zinc-800 border-zinc-700 text-white">
                  <ArrowUpDown className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800">
                  <SelectItem value="popular" className="text-zinc-300">Most Popular</SelectItem>
                  <SelectItem value="newest" className="text-zinc-300">Newest First</SelectItem>
                  <SelectItem value="oldest" className="text-zinc-300">Oldest First</SelectItem>
                  <SelectItem value="name" className="text-zinc-300">Name (A-Z)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Add caption or note..."
              value={socialCaption}
              onChange={(e) => setSocialCaption(e.target.value)}
              className="bg-zinc-800 border-zinc-700 text-white"
            />
            <label>
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={handleSocialMediaUpload}
                className="hidden"
              />
              <Button
                type="button"
                size="sm"
                className="bg-amber-500 hover:bg-amber-600 text-black"
                disabled={isUploadingSocial}
                asChild
              >
                <span>
                  {isUploadingSocial ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                </span>
              </Button>
            </label>
          </div>

          {isLoadingSocial ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
            </div>
          ) : socialMedia.length === 0 ? (
            <div className="text-center py-12 text-zinc-500">
              No social media content yet
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredAndSortedSocialMedia.map((file) => {
                const counts = getVoteCounts(file);
                const userVote = getUserVote(file, user);
                return (
                  <div key={file.id} className="relative group">
                    <div 
                      className="aspect-square overflow-hidden rounded-lg border border-zinc-700 hover:border-zinc-600 cursor-pointer"
                      onClick={() => {
                        setFullscreenFile(file);
                        setFullscreenCollection(filteredAndSortedSocialMedia);
                      }}
                    >
                      {file.file_url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                        <img
                          src={file.file_url}
                          alt={file.file_name}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <video
                          src={file.file_url}
                          className="w-full h-full object-cover"
                          preload="metadata"
                          controls
                          onClick={(e) => e.stopPropagation()}
                        />
                      )}
                    </div>
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                      <Button
                        size="icon"
                        variant="secondary"
                        onClick={() => setCommentingFile(file)}
                        className="h-7 w-7 bg-zinc-900/90 hover:bg-zinc-800"
                      >
                        <MessageSquare className="h-3 w-3" />
                      </Button>
                      <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                        <Button
                          size="icon"
                          variant="secondary"
                          className="h-7 w-7 bg-zinc-900/90 hover:bg-zinc-800"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </a>
                      <Button
                        size="icon"
                        variant="secondary"
                        onClick={() => deleteFileMutation.mutate(file.id)}
                        className="h-7 w-7 bg-zinc-900/90 hover:bg-red-500"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="mt-2 space-y-2">
                      {file.notes && (
                        <p className="text-xs text-zinc-400 line-clamp-2">{file.notes}</p>
                      )}
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleVote(file, "double_thumbs_up")}
                          className={cn(
                            "flex-1 h-8 gap-1",
                            userVote === "double_thumbs_up" ? "bg-amber-500/20 text-amber-400 border-amber-500/40" : "border-zinc-700 hover:border-amber-500 hover:bg-amber-500/10"
                          )}
                        >
                          <ThumbsUp className="h-2.5 w-2.5" />
                          <ThumbsUp className="h-2.5 w-2.5 -ml-1.5" />
                          <span className="text-xs">{counts.doubleThumbsUp}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleVote(file, "approved")}
                          className={cn(
                            "flex-1 h-8 gap-1",
                            userVote === "approved" ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40" : "border-zinc-700 hover:border-emerald-500 hover:bg-emerald-500/10"
                          )}
                        >
                          <ThumbsUp className="h-3 w-3" />
                          <span className="text-xs">{counts.thumbsUp}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleVote(file, "rejected")}
                          className={cn(
                            "flex-1 h-8 gap-1",
                            userVote === "rejected" ? "bg-red-500/20 text-red-400 border-red-500/40" : "border-zinc-700 hover:border-red-500 hover:bg-red-500/10"
                          )}
                        >
                          <ThumbsDown className="h-3 w-3" />
                          <span className="text-xs">{counts.thumbsDown}</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fullscreen Dialog */}
      <Dialog open={!!fullscreenFile} onOpenChange={(open) => !open && setFullscreenFile(null)}>
        <DialogContent className="bg-black border-none text-white max-w-[95vw] max-h-[95vh] w-full h-full p-0">
          {fullscreenFile && (
            <div className="relative w-full h-full flex items-center justify-center">
              <button
                onClick={() => setFullscreenFile(null)}
                className="absolute top-4 right-4 z-50 text-white/70 hover:text-white text-xl font-bold w-10 h-10 flex items-center justify-center bg-black/50 rounded-full"
              >
                ×
              </button>
              {fullscreenFile.file_url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                <img
                  src={fullscreenFile.file_url}
                  alt={fullscreenFile.file_name}
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <video
                  src={fullscreenFile.file_url}
                  className="max-w-full max-h-full object-contain"
                  controls
                  autoPlay
                />
              )}
              {fullscreenCollection.length > 1 && (
                <>
                  <button
                    onClick={() => {
                      const currentIndex = fullscreenCollection.findIndex(f => f.id === fullscreenFile.id);
                      if (currentIndex > 0) {
                        setFullscreenFile(fullscreenCollection[currentIndex - 1]);
                      }
                    }}
                    disabled={fullscreenCollection.findIndex(f => f.id === fullscreenFile.id) === 0}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white text-4xl font-bold w-12 h-12 flex items-center justify-center bg-black/50 rounded-full disabled:opacity-30"
                  >
                    ‹
                  </button>
                  <button
                    onClick={() => {
                      const currentIndex = fullscreenCollection.findIndex(f => f.id === fullscreenFile.id);
                      if (currentIndex < fullscreenCollection.length - 1) {
                        setFullscreenFile(fullscreenCollection[currentIndex + 1]);
                      }
                    }}
                    disabled={fullscreenCollection.findIndex(f => f.id === fullscreenFile.id) === fullscreenCollection.length - 1}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white text-4xl font-bold w-12 h-12 flex items-center justify-center bg-black/50 rounded-full disabled:opacity-30"
                  >
                    ›
                  </button>
                </>
              )}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 px-4 py-2 rounded-full text-sm">
                {fullscreenCollection.findIndex(f => f.id === fullscreenFile.id) + 1} / {fullscreenCollection.length}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Comment Dialog */}
      <Dialog open={!!commentingFile} onOpenChange={(open) => !open && setCommentingFile(null)}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle>Comments - {commentingFile?.file_name}</DialogTitle>
          </DialogHeader>
          {commentingFile && (
            <div className="flex-1 overflow-hidden flex flex-col">
              <div className="flex-shrink-0 mb-4">
                <div className="aspect-video w-full overflow-hidden rounded-lg border border-zinc-700">
                  {commentingFile.file_url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                    <img
                      src={commentingFile.file_url}
                      alt={commentingFile.file_name}
                      className="w-full h-full object-contain bg-zinc-950"
                    />
                  ) : (
                    <video
                      src={commentingFile.file_url}
                      className="w-full h-full object-contain bg-zinc-950"
                      controls
                    />
                  )}
                </div>
              </div>
              <div className="flex-1 overflow-hidden">
                <CommentSection
                  entityType="FileAsset"
                  entityId={commentingFile.id}
                  projectId={projectId}
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}