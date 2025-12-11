import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, MessageSquare, Upload, Loader2, ChevronDown, ChevronUp, ThumbsUp, ThumbsDown, GitCompare, Trash2, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import WaveformPlayer from "@/components/audio/WaveformPlayer";
import AudioComparison from "@/components/audio/AudioComparison";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { notifyFileUpload, notifyNewComment } from "@/components/notifications/NotificationHelper";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const MAIN_COLUMNS = [
  { id: "DEMO", label: "Demo", color: "bg-blue-500/10 border-blue-500/30" },
  { id: "MIX", label: "Mixed", color: "bg-purple-500/10 border-purple-500/30" },
  { id: "MASTER", label: "Mastered", color: "bg-amber-500/10 border-amber-500/30" }
];

const STEM_COLUMN = { id: "STEM", label: "Stems", color: "bg-cyan-500/10 border-cyan-500/30" };

export default function FileColumnsView({ files, projectId, onUpload, isUploading, collaborators = [] }) {
  const [expandedColumnId, setExpandedColumnId] = useState(null);
  const [uploadColumn, setUploadColumn] = useState("DEMO");
  const [versionLabel, setVersionLabel] = useState("");
  const [notes, setNotes] = useState("");
  const [user, setUser] = useState(null);
  const [showComparison, setShowComparison] = useState(false);
  const [comparisonFiles, setComparisonFiles] = useState([]);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [fileToDelete, setFileToDelete] = useState(null);
  const [commentTimestamp, setCommentTimestamp] = useState(null);
  const [selectedFileForComment, setSelectedFileForComment] = useState(null);
  const [commentText, setCommentText] = useState("");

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

  const toggleColumn = (columnId) => {
    setExpandedColumnId(prevId => (prevId === columnId ? null : columnId));
  };

  const { data: comments = [] } = useQuery({
    queryKey: ["fileComments", projectId],
    queryFn: async () => {
      return base44.entities.Comment.filter({ project_id: projectId }, "-created_date");
    },
    refetchInterval: 5000,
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

  const getVoteCounts = (file) => {
    const votes = file.votes || [];
    const doubleThumbsUp = votes.filter(v => v.vote === "double_thumbs_up").length;
    const thumbsUp = votes.filter(v => v.vote === "approved").length;
    const thumbsDown = votes.filter(v => v.vote === "rejected").length;
    return { doubleThumbsUp, thumbsUp, thumbsDown };
  };

  const getUserVote = (file) => {
    if (!user || !file.votes) return null;
    const userVote = file.votes.find(v => v.user_id === user.id);
    return userVote?.vote || null;
  };

  const getFileScore = (file) => {
    const counts = getVoteCounts(file);
    return (counts.doubleThumbsUp * 2) + counts.thumbsUp - counts.thumbsDown;
  };

  const deleteFileMutation = useMutation({
    mutationFn: (fileId) => base44.entities.FileAsset.delete(fileId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["files", projectId] });
      setDeleteDialogOpen(false);
      setFileToDelete(null);
    },
  });

  const createCommentMutation = useMutation({
    mutationFn: async ({ fileId, content, timestamp }) => {
      return base44.entities.Comment.create({
        file_id: fileId,
        project_id: projectId,
        user_id: user?.id,
        user_name: user?.full_name || user?.email || "User",
        content,
        metadata: timestamp !== null ? { timestamp } : undefined
      });
    },
    onSuccess: async (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["fileComments"] });
      setCommentText("");
      setCommentTimestamp(null);
      setSelectedFileForComment(null);

      // Send notifications
      await notifyNewComment({
        projectId,
        fileId: variables.fileId,
        commentBy: user?.full_name || user?.email || "Someone",
        commentText: variables.content,
        collaborators
      });
    },
  });

  const handleUpload = async (e, columnType) => {
    const uploadedFiles = Array.from(e.target.files);
    if (uploadedFiles.length === 0) return;

    await onUpload(uploadedFiles, columnType, versionLabel, notes);

    // Send notifications
    for (const file of uploadedFiles) {
      await notifyFileUpload({
        projectId,
        fileName: file.name,
        uploadedBy: user?.full_name || user?.email || "Someone",
        collaborators
      });
    }

    setVersionLabel("");
    setNotes("");
  };

  const handleDeleteFile = (file) => {
    setFileToDelete(file);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (fileToDelete) {
      deleteFileMutation.mutate(fileToDelete.id);
    }
  };

  const handleAddComment = (fileId, timestamp) => {
    setSelectedFileForComment(fileId);
    setCommentTimestamp(timestamp);
  };

  const getFileComments = (fileId) => {
    const fileComments = comments.filter(c => c.file_id === fileId && c.metadata?.timestamp !== undefined);
    console.log('Getting comments for file:', fileId, 'Found:', fileComments.length, fileComments);
    return fileComments.map(c => ({
      ...c,
      timestamp: c.metadata.timestamp
    }));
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

  const renderFileCard = (file, column) => {
    if (!file || !file.file_name) return null;

    const isStem = column.id === "STEM";
    const isAudio = file.file_name.match(/\.(mp3|wav|ogg|m4a)$/i);
    const fileComments = getFileComments(file.id);
    const allFileComments = comments.filter(c => c.file_id === file.id);

    return (
      <div
        key={file.id}
        className="rounded-lg bg-zinc-900/50 border border-zinc-800 transition-all duration-200"
      >
        <div className="p-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-white truncate">
                {file.file_name}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="outline" className="border-zinc-700 text-zinc-400 text-xs h-4 px-1">
                  {file.version_label || "v1"}
                </Badge>
                {file.uploaded_by_name && (
                  <span className="text-xs text-zinc-600">by {file.uploaded_by_name}</span>
                )}
              </div>
            </div>
            <div className="flex gap-1">
              <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-zinc-500 hover:text-white"
                >
                  <ExternalLink className="h-3 w-3" />
                </Button>
              </a>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleDeleteFile(file)}
                className="h-6 w-6 text-zinc-500 hover:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>

          {file.notes && (
            <div className="p-2 rounded bg-zinc-800/50 border border-zinc-700">
              <p className="text-xs text-zinc-400">{file.notes}</p>
            </div>
          )}

          {isAudio ? (
            <WaveformPlayer 
              file={file}
              isActive={false}
              color="#D4AF37"
              onAddComment={(timestamp) => handleAddComment(file.id, timestamp)}
              comments={getFileComments(file.id)}
            />
          ) : null}

          {!isStem && user && (
            <div className="p-2 rounded-lg bg-zinc-800/50 border border-zinc-700 space-y-1">
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => voteOnFileMutation.mutate({ fileId: file.id, vote: "double_thumbs_up", file })}
                  className={cn(
                    "flex-1 h-7 gap-1",
                    getUserVote(file) === "double_thumbs_up" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "hover:border-amber-500 hover:bg-amber-500/10"
                  )}
                >
                  <ThumbsUp className="h-3 w-3" />
                  <ThumbsUp className="h-3 w-3 -ml-2" />
                  <span className="text-xs">{getVoteCounts(file).doubleThumbsUp}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => voteOnFileMutation.mutate({ fileId: file.id, vote: "approved", file })}
                  className={cn(
                    "flex-1 h-7 gap-1",
                    getUserVote(file) === "approved" ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40" : "hover:border-emerald-500 hover:bg-emerald-500/10"
                  )}
                >
                  <ThumbsUp className="h-3 w-3" />
                  <span className="text-xs">{getVoteCounts(file).thumbsUp}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => voteOnFileMutation.mutate({ fileId: file.id, vote: "rejected", file })}
                  className={cn(
                    "flex-1 h-7 gap-1",
                    getUserVote(file) === "rejected" ? "bg-red-500/20 text-red-400 border border-red-500/40" : "hover:border-red-500 hover:bg-red-500/10"
                  )}
                >
                  <ThumbsDown className="h-3 w-3" />
                  <span className="text-xs">{getVoteCounts(file).thumbsDown}</span>
                </Button>
              </div>
            </div>
          )}
        </div>



        {allFileComments.length > 0 && (
          <div className="border-t border-zinc-800 p-3 bg-zinc-900/80 space-y-2">
            <div className="flex items-center gap-2 mb-2">
              <MessageSquare className="h-4 w-4 text-zinc-500" />
              <span className="text-xs font-medium text-zinc-400">Comments ({allFileComments.length})</span>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {allFileComments.map((comment) => (
                <div key={comment.id} className="p-2 rounded bg-zinc-800/50 border border-zinc-700">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-white">{comment.user_name}</span>
                  </div>
                  <p className="text-xs text-zinc-300">{comment.content}</p>
                  <span className="text-xs text-zinc-600 mt-1 block">
                    {format(new Date(comment.created_date), "MMM d 'at' h:mm a")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const handleCompareVersions = (columnType) => {
    const columnFiles = files.filter(f => f && f.type === columnType && f.file_name && f.file_url);
    if (columnFiles.length >= 2) {
      setComparisonFiles(columnFiles);
      setShowComparison(true);
    }
  };

  return (
    <div className="space-y-4">
      {showComparison && (
        <AudioComparison
          files={comparisonFiles}
          projectId={projectId}
          onClose={() => setShowComparison(false)}
        />
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-zinc-900 border-zinc-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Delete File</AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              Are you sure you want to delete "{fileToDelete?.file_name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-zinc-400 hover:bg-zinc-700 hover:text-white">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-red-500 hover:bg-red-600 text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white">Audio Files</h3>
      </div>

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

      {/* Main Columns Row */}
      <div className="grid grid-cols-1 lg:grid-cols-6 gap-4">
        {MAIN_COLUMNS.map((column) => {
          const columnFiles = files.filter(f => f && f.type === column.id && f.file_name);
          const isExpanded = expandedColumnId === column.id;
          const isAnotherMainColumnExpanded = expandedColumnId && !MAIN_COLUMNS.every(c => c.id !== expandedColumnId) && expandedColumnId !== column.id;

          return (
            <Card 
              key={column.id} 
              className={cn(
                "border-2 transition-all duration-2000 ease-in-out",
                column.color,
                isExpanded 
                  ? "lg:col-span-4 min-h-[600px]" 
                  : isAnotherMainColumnExpanded 
                    ? "lg:col-span-1 opacity-60" 
                    : "lg:col-span-2"
              )}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base text-white">{column.label}</CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-zinc-700 text-zinc-400">
                      {columnFiles.length}
                    </Badge>
                    {columnFiles.length >= 2 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleCompareVersions(column.id)}
                        className="h-6 w-6 text-zinc-500 hover:text-amber-500"
                        title="Compare versions"
                      >
                        <GitCompare className="h-3 w-3" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => toggleColumn(column.id)}
                      className="h-6 w-6 text-zinc-500 hover:text-white"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              {isExpanded && (
                <CardContent className="space-y-3 max-h-[500px] overflow-y-auto">
                  {/* Upload Section */}
                  <div className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-700 space-y-2">
                  <Input
                    placeholder="Version (e.g., v1)"
                    value={uploadColumn === column.id ? versionLabel : ""}
                    onChange={(e) => {
                      setUploadColumn(column.id);
                      setVersionLabel(e.target.value);
                    }}
                    className="bg-zinc-900 border-zinc-700 text-white text-xs h-8"
                  />
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      multiple
                      onChange={(e) => {
                        setUploadColumn(column.id);
                        handleUpload(e, column.id);
                      }}
                      className="hidden"
                      accept="audio/*"
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="w-full bg-zinc-700 hover:bg-zinc-600 text-white h-8"
                      disabled={isUploading}
                      asChild
                    >
                      <span>
                        {isUploading && uploadColumn === column.id ? (
                          <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                        ) : (
                          <Upload className="h-3 w-3 mr-2" />
                        )}
                        Upload
                      </span>
                    </Button>
                  </label>
                </div>

                {/* Files List */}
                <div className="space-y-2">
                  {columnFiles.length === 0 ? (
                    <div className="text-center py-8 text-zinc-600 text-xs">
                      No files yet
                    </div>
                  ) : (
                    [...columnFiles].sort((a, b) => getFileScore(b) - getFileScore(a)).filter(f => f && f.file_name).map((file) => renderFileCard(file, column))
                  )}
                </div>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      {/* Stems Row */}
      <Card 
        className={cn(
          "border-2 transition-all duration-2000 ease-in-out",
          STEM_COLUMN.color,
          expandedColumnId === STEM_COLUMN.id && "min-h-[600px]"
        )}
      >
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base text-white">{STEM_COLUMN.label}</CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border-zinc-700 text-zinc-400">
                {files.filter(f => f.type === STEM_COLUMN.id).length}
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => toggleColumn(STEM_COLUMN.id)}
                className="h-6 w-6 text-zinc-500 hover:text-white"
              >
                {expandedColumnId === STEM_COLUMN.id ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        {expandedColumnId === STEM_COLUMN.id && (
          <CardContent className="space-y-3 max-h-[500px] overflow-y-auto">
            {/* Upload Section */}
            <div className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-700 space-y-2">
              <Input
                placeholder="Version (e.g., v1)"
                value={uploadColumn === STEM_COLUMN.id ? versionLabel : ""}
                onChange={(e) => {
                  setUploadColumn(STEM_COLUMN.id);
                  setVersionLabel(e.target.value);
                }}
                className="bg-zinc-900 border-zinc-700 text-white text-xs h-8"
              />
              <label className="cursor-pointer">
                <input
                  type="file"
                  multiple
                  onChange={(e) => {
                    setUploadColumn(STEM_COLUMN.id);
                    handleUpload(e, STEM_COLUMN.id);
                  }}
                  className="hidden"
                  accept="audio/*"
                />
                <Button
                  type="button"
                  size="sm"
                  className="w-full bg-zinc-700 hover:bg-zinc-600 text-white h-8"
                  disabled={isUploading}
                  asChild
                >
                  <span>
                    {isUploading && uploadColumn === STEM_COLUMN.id ? (
                      <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                    ) : (
                      <Upload className="h-3 w-3 mr-2" />
                    )}
                    Upload
                  </span>
                </Button>
              </label>
            </div>

            {/* Files Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {files.filter(f => f && f.type === STEM_COLUMN.id && f.file_name).length === 0 ? (
                <div className="col-span-full text-center py-8 text-zinc-600 text-xs">
                  No stems yet
                </div>
              ) : (
                [...files].sort((a, b) => getFileScore(b) - getFileScore(a)).filter(f => f && f.type === STEM_COLUMN.id && f.file_name).map((file) => renderFileCard(file, STEM_COLUMN))
              )}
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}