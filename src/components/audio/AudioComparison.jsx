import React, { useState, useEffect } from "react";
import { X, RefreshCw, MessageSquare, ThumbsUp, ThumbsDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { base44 } from "@/api/base44Client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import WaveformPlayer from "./WaveformPlayer";
import { cn } from "@/lib/utils";

const COLORS = ["#D4AF37", "#60A5FA", "#34D399", "#F87171", "#A78BFA"];

export default function AudioComparison({ files, onClose, projectId }) {
  const [abMode, setAbMode] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [syncTime, setSyncTime] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [commentTimestamp, setCommentTimestamp] = useState(null);
  const [selectedFileForComment, setSelectedFileForComment] = useState(null);
  const [user, setUser] = useState(null);

  const queryClient = useQueryClient();

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);
    } catch (e) {
      console.log("Not logged in");
    }
  };

  const { data: comments = [] } = useQuery({
    queryKey: ["audioComments", files.map(f => f.id)],
    queryFn: async () => {
      const allComments = await Promise.all(
        files.map(file => 
          base44.entities.Comment.filter({ file_id: file.id, project_id: projectId }, "-created_date")
        )
      );
      return allComments.flat();
    },
    refetchInterval: 5000,
  });

  const createCommentMutation = useMutation({
    mutationFn: async ({ fileId, content, timestamp }) => {
      return base44.entities.Comment.create({
        file_id: fileId,
        project_id: projectId,
        user_id: user?.id,
        user_name: user?.full_name || user?.email || "User",
        content,
        metadata: { timestamp }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["audioComments"] });
      setCommentText("");
      setCommentTimestamp(null);
      setSelectedFileForComment(null);
    },
  });

  const voteOnFileMutation = useMutation({
    mutationFn: async ({ fileId, vote, file }) => {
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

      return base44.entities.FileAsset.update(fileId, { votes: newVotes });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["files", projectId] });
    },
  });

  const handleTimeUpdate = (time) => {
    if (abMode) {
      setSyncTime(time);
    }
  };

  const handleABToggle = () => {
    setAbMode(!abMode);
    if (!abMode) {
      setActiveIndex((activeIndex + 1) % files.length);
    }
  };

  const handleAddComment = (fileId, timestamp) => {
    setSelectedFileForComment(fileId);
    setCommentTimestamp(timestamp);
  };

  const submitComment = () => {
    if (commentText.trim() && selectedFileForComment) {
      createCommentMutation.mutate({
        fileId: selectedFileForComment,
        content: commentText,
        timestamp: commentTimestamp
      });
    }
  };

  const getFileComments = (fileId) => {
    return comments
      .filter(c => c.file_id === fileId && c.metadata?.timestamp !== undefined)
      .map(c => ({
        ...c,
        timestamp: c.metadata.timestamp
      }));
  };

  return (
    <div className="fixed inset-0 bg-black/90 z-50 overflow-auto">
      <div className="min-h-screen p-6">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white">Audio Version Comparison</h2>
              <p className="text-sm text-zinc-500 mt-1">Compare {files.length} versions side-by-side</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={handleABToggle}
                variant={abMode ? "default" : "outline"}
                className={cn(
                  "gap-2",
                  abMode ? "bg-amber-500 text-black hover:bg-amber-600" : "border-zinc-700 text-zinc-400"
                )}
              >
                <RefreshCw className="h-4 w-4" />
                A/B Mode {abMode ? "ON" : "OFF"}
              </Button>
              <Button variant="ghost" size="icon" onClick={onClose} className="text-zinc-400 hover:text-white">
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          <Tabs defaultValue="waveforms" className="space-y-4">
            <TabsList className="bg-zinc-900 border border-zinc-800">
              <TabsTrigger value="waveforms" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
                Waveforms
              </TabsTrigger>
              <TabsTrigger value="metadata" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
                Metadata
              </TabsTrigger>
              <TabsTrigger value="comments" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
                Comments ({comments.length})
              </TabsTrigger>
            </TabsList>

            {/* Waveforms Tab */}
            <TabsContent value="waveforms" className="space-y-4">
              {abMode ? (
                <WaveformPlayer
                  file={files[activeIndex]}
                  isActive={true}
                  onTimeUpdate={handleTimeUpdate}
                  onAddComment={(timestamp) => handleAddComment(files[activeIndex].id, timestamp)}
                  comments={getFileComments(files[activeIndex].id)}
                  color={COLORS[activeIndex % COLORS.length]}
                />
              ) : (
                files.map((file, index) => (
                  <WaveformPlayer
                    key={file.id}
                    file={file}
                    isActive={false}
                    onAddComment={(timestamp) => handleAddComment(file.id, timestamp)}
                    comments={getFileComments(file.id)}
                    color={COLORS[index % COLORS.length]}
                  />
                ))
              )}

              {/* Add Comment Form */}
              {selectedFileForComment && (
                <Card className="bg-zinc-900/50 border-amber-500/30">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm text-white flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-amber-500" />
                      Add Comment at {Math.floor(commentTimestamp / 60)}:{String(Math.floor(commentTimestamp % 60)).padStart(2, "0")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="What do you think about this moment?"
                      className="bg-zinc-800 border-zinc-700 text-white"
                      rows={2}
                    />
                    <div className="flex gap-2 justify-end">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setSelectedFileForComment(null);
                          setCommentText("");
                        }}
                        className="border-zinc-700 text-zinc-400"
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={submitComment}
                        disabled={!commentText.trim()}
                        className="bg-amber-500 hover:bg-amber-600 text-black"
                      >
                        Add Comment
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Voting */}
              <Card className="bg-zinc-900/50 border-zinc-800">
                <CardHeader>
                  <CardTitle className="text-lg text-white">Vote for Your Preferred Version</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3">
                    {files.map((file) => {
                      const votes = file.votes || [];
                      const approvedVotes = votes.filter(v => v.vote === "approved").length;
                      const rejectedVotes = votes.filter(v => v.vote === "rejected").length;
                      const userVote = votes.find(v => v.user_id === user?.id);

                      return (
                        <div key={file.id} className="flex items-center justify-between p-3 rounded-lg bg-zinc-800/50 border border-zinc-700">
                          <div className="flex-1">
                            <p className="text-sm font-medium text-white">{file.file_name}</p>
                            <p className="text-xs text-zinc-500">{file.version_label || "v1"}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => voteOnFileMutation.mutate({ fileId: file.id, vote: "approved", file })}
                              className={cn(
                                "gap-2",
                                userVote?.vote === "approved" ? "bg-emerald-500/20 text-emerald-400" : "text-zinc-400 hover:text-emerald-400"
                              )}
                            >
                              <ThumbsUp className="h-4 w-4" />
                              <span>{approvedVotes}</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => voteOnFileMutation.mutate({ fileId: file.id, vote: "rejected", file })}
                              className={cn(
                                "gap-2",
                                userVote?.vote === "rejected" ? "bg-red-500/20 text-red-400" : "text-zinc-400 hover:text-red-400"
                              )}
                            >
                              <ThumbsDown className="h-4 w-4" />
                              <span>{rejectedVotes}</span>
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Metadata Tab */}
            <TabsContent value="metadata" className="space-y-4">
              <div className="grid lg:grid-cols-2 gap-4">
                {files.map((file, index) => (
                  <Card key={file.id} className="bg-zinc-900/50 border-zinc-800">
                    <CardHeader>
                      <div className="flex items-center gap-3">
                        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                        <CardTitle className="text-base text-white">{file.file_name}</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-zinc-500">Version</p>
                          <p className="text-white font-medium">{file.version_label || "v1"}</p>
                        </div>
                        <div>
                          <p className="text-zinc-500">Type</p>
                          <Badge className="mt-1">{file.type}</Badge>
                        </div>
                        <div>
                          <p className="text-zinc-500">Uploaded By</p>
                          <p className="text-white font-medium">{file.uploaded_by_name || "Unknown"}</p>
                        </div>
                        <div>
                          <p className="text-zinc-500">Upload Date</p>
                          <p className="text-white font-medium">
                            {format(new Date(file.created_date), "MMM d, yyyy")}
                          </p>
                        </div>
                        {file.file_size && (
                          <div>
                            <p className="text-zinc-500">File Size</p>
                            <p className="text-white font-medium">
                              {(file.file_size / 1024 / 1024).toFixed(2)} MB
                            </p>
                          </div>
                        )}
                        <div>
                          <p className="text-zinc-500">Status</p>
                          <Badge className="mt-1" variant={file.approval_status === "approved" ? "default" : "outline"}>
                            {file.approval_status || "pending"}
                          </Badge>
                        </div>
                      </div>
                      {file.notes && (
                        <div>
                          <p className="text-zinc-500 text-sm mb-1">Notes</p>
                          <p className="text-white text-sm p-2 bg-zinc-800/50 rounded">{file.notes}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            {/* Comments Tab */}
            <TabsContent value="comments" className="space-y-4">
              <ScrollArea className="h-[600px]">
                <div className="space-y-4 pr-4">
                  {comments.length === 0 ? (
                    <Card className="bg-zinc-900/50 border-zinc-800">
                      <CardContent className="flex flex-col items-center justify-center py-12">
                        <MessageSquare className="h-12 w-12 text-zinc-700 mb-3" />
                        <p className="text-zinc-500">No comments yet</p>
                        <p className="text-sm text-zinc-600 mt-1">Add timestamped comments on the waveforms</p>
                      </CardContent>
                    </Card>
                  ) : (
                    comments.map((comment) => {
                      const file = files.find(f => f.id === comment.file_id);
                      return (
                        <Card key={comment.id} className="bg-zinc-900/50 border-zinc-800">
                          <CardContent className="p-4">
                            <div className="flex items-start gap-3">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <p className="text-sm font-medium text-white">{comment.user_name}</p>
                                  <span className="text-xs text-zinc-600">•</span>
                                  <p className="text-xs text-zinc-500">
                                    {file?.file_name} ({file?.version_label || "v1"})
                                  </p>
                                  {comment.metadata?.timestamp !== undefined && (
                                    <>
                                      <span className="text-xs text-zinc-600">•</span>
                                      <Badge variant="outline" className="text-xs border-amber-500/30 text-amber-400">
                                        {Math.floor(comment.metadata.timestamp / 60)}:{String(Math.floor(comment.metadata.timestamp % 60)).padStart(2, "0")}
                                      </Badge>
                                    </>
                                  )}
                                </div>
                                <p className="text-sm text-zinc-300">{comment.content}</p>
                                <p className="text-xs text-zinc-600 mt-2">
                                  {format(new Date(comment.created_date), "MMM d, yyyy 'at' h:mm a")}
                                </p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })
                  )}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}