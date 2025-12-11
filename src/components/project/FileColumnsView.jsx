import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, MessageSquare, Upload, Loader2, ChevronDown, ChevronUp, CheckCircle, XCircle, GitCompare } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import MediaPlayer from "@/components/MediaPlayer";
import CommentSection from "@/components/CommentSection";
import AudioComparison from "@/components/audio/AudioComparison";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const MAIN_COLUMNS = [
  { id: "DEMO", label: "Demo", color: "bg-blue-500/10 border-blue-500/30" },
  { id: "MIX", label: "Mixed", color: "bg-purple-500/10 border-purple-500/30" },
  { id: "MASTER", label: "Mastered", color: "bg-amber-500/10 border-amber-500/30" }
];

const STEM_COLUMN = { id: "STEM", label: "Stems", color: "bg-cyan-500/10 border-cyan-500/30" };

export default function FileColumnsView({ files, projectId, onUpload, isUploading }) {
  const [expandedColumnId, setExpandedColumnId] = useState(null);
  const [uploadColumn, setUploadColumn] = useState("DEMO");
  const [versionLabel, setVersionLabel] = useState("");
  const [notes, setNotes] = useState("");
  const [user, setUser] = useState(null);
  const [showComparison, setShowComparison] = useState(false);
  const [comparisonFiles, setComparisonFiles] = useState([]);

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

  const voteOnFileMutation = useMutation({
    mutationFn: async ({ fileId, vote, file }) => {
      const votes = file.votes || [];
      const existingVoteIndex = votes.findIndex(v => v.user_id === user.id);
      
      let newVotes;
      if (existingVoteIndex !== -1) {
        if (votes[existingVoteIndex].vote === vote) {
          // Remove vote if clicking same button
          newVotes = votes.filter((_, i) => i !== existingVoteIndex);
        } else {
          // Update vote
          newVotes = [...votes];
          newVotes[existingVoteIndex] = { user_id: user.id, user_name: user.full_name || user.email, vote };
        }
      } else {
        // Add new vote
        newVotes = [...votes, { user_id: user.id, user_name: user.full_name || user.email, vote }];
      }

      return base44.entities.FileAsset.update(fileId, { votes: newVotes });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["files", projectId] });
    },
  });

  const handleUpload = async (e, columnType) => {
    const uploadedFiles = Array.from(e.target.files);
    if (uploadedFiles.length === 0) return;
    
    await onUpload(uploadedFiles, columnType, versionLabel, notes);
    setVersionLabel("");
    setNotes("");
  };

  const renderFileCard = (file, column) => {
    const votes = file.votes || [];
    const approvedVotes = votes.filter(v => v.vote === "approved").length;
    const rejectedVotes = votes.filter(v => v.vote === "rejected").length;
    const userVote = votes.find(v => v.user_id === user?.id);
    const isMastered = column.id === "MASTER";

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
            </div>
          </div>

          {file.notes && (
            <div className="p-2 rounded bg-zinc-800/50 border border-zinc-700">
              <p className="text-xs text-zinc-400">{file.notes}</p>
            </div>
          )}

          <MediaPlayer file={file} />

          {isMastered && user && (
            <div className="flex items-center gap-2 p-2 rounded-lg bg-zinc-800/50 border border-zinc-700">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => voteOnFileMutation.mutate({ fileId: file.id, vote: "approved", file })}
                className={cn(
                  "flex-1 h-8 gap-2",
                  userVote?.vote === "approved" ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40" : "text-zinc-400 hover:text-emerald-400"
                )}
              >
                <CheckCircle className="h-4 w-4" />
                <span className="text-xs">{approvedVotes}</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => voteOnFileMutation.mutate({ fileId: file.id, vote: "rejected", file })}
                className={cn(
                  "flex-1 h-8 gap-2",
                  userVote?.vote === "rejected" ? "bg-red-500/20 text-red-400 border border-red-500/40" : "text-zinc-400 hover:text-red-400"
                )}
              >
                <XCircle className="h-4 w-4" />
                <span className="text-xs">{rejectedVotes}</span>
              </Button>
            </div>
          )}
        </div>

        <div className="border-t border-zinc-800 p-3 bg-zinc-900/80">
          <div className="flex items-center gap-2 mb-3">
            <MessageSquare className="h-4 w-4 text-zinc-500" />
            <span className="text-xs font-medium text-zinc-400">Team Feedback</span>
          </div>
          <CommentSection fileId={file.id} projectId={projectId} />
        </div>
      </div>
    );
  };

  const handleCompareVersions = (columnType) => {
    const columnFiles = files.filter(f => f.type === columnType);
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

      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white">Audio Files</h3>
      </div>

      {/* Main Columns Row */}
      <div className="grid grid-cols-1 lg:grid-cols-6 gap-4">
        {MAIN_COLUMNS.map((column) => {
          const columnFiles = files.filter(f => f.type === column.id);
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
                    columnFiles.map((file) => renderFileCard(file, column))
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
              {files.filter(f => f.type === STEM_COLUMN.id).length === 0 ? (
                <div className="col-span-full text-center py-8 text-zinc-600 text-xs">
                  No stems yet
                </div>
              ) : (
                files.filter(f => f.type === STEM_COLUMN.id).map((file) => renderFileCard(file, STEM_COLUMN))
              )}
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}