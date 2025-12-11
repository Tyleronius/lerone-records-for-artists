import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, MessageSquare, Trash2, ThumbsUp, ThumbsDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import WaveformPlayer from "@/components/audio/WaveformPlayer";

export default function FileCard({ 
  file, 
  user, 
  isStem = false,
  onVote,
  onDelete,
  onAddComment,
  comments = [],
  allComments = []
}) {
  if (!file || !file.file_name) return null;

  const isAudio = file.file_name.match(/\.(mp3|wav|ogg|m4a)$/i);

  const getVoteCounts = () => {
    const votes = file.votes || [];
    return {
      doubleThumbsUp: votes.filter(v => v.vote === "double_thumbs_up").length,
      thumbsUp: votes.filter(v => v.vote === "approved").length,
      thumbsDown: votes.filter(v => v.vote === "rejected").length,
    };
  };

  const getUserVote = () => {
    if (!user || !file.votes) return null;
    const userVote = file.votes.find(v => v.user_id === user.id);
    return userVote?.vote || null;
  };

  const voteCounts = getVoteCounts();
  const userVote = getUserVote();

  return (
    <div className="rounded-lg bg-zinc-900/50 border border-zinc-800 transition-all duration-200">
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
            {onDelete && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onDelete(file)}
                className="h-6 w-6 text-zinc-500 hover:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>

        {file.notes && (
          <div className="p-2 rounded bg-zinc-800/50 border border-zinc-700">
            <p className="text-xs text-zinc-400">{file.notes}</p>
          </div>
        )}

        {isAudio && (
          <WaveformPlayer 
            file={file}
            isActive={false}
            color="#D4AF37"
            onAddComment={onAddComment ? (timestamp) => onAddComment(file.id, timestamp) : null}
            comments={comments}
          />
        )}

        {!isStem && user && onVote && (
          <div className="p-2 rounded-lg bg-zinc-800/50 border border-zinc-700 space-y-1">
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onVote(file.id, "double_thumbs_up", file)}
                className={cn(
                  "flex-1 h-7 gap-1",
                  userVote === "double_thumbs_up" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "hover:border-amber-500 hover:bg-amber-500/10"
                )}
              >
                <ThumbsUp className="h-3 w-3" />
                <ThumbsUp className="h-3 w-3 -ml-2" />
                <span className="text-xs">{voteCounts.doubleThumbsUp}</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onVote(file.id, "approved", file)}
                className={cn(
                  "flex-1 h-7 gap-1",
                  userVote === "approved" ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40" : "hover:border-emerald-500 hover:bg-emerald-500/10"
                )}
              >
                <ThumbsUp className="h-3 w-3" />
                <span className="text-xs">{voteCounts.thumbsUp}</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onVote(file.id, "rejected", file)}
                className={cn(
                  "flex-1 h-7 gap-1",
                  userVote === "rejected" ? "bg-red-500/20 text-red-400 border border-red-500/40" : "hover:border-red-500 hover:bg-red-500/10"
                )}
              >
                <ThumbsDown className="h-3 w-3" />
                <span className="text-xs">{voteCounts.thumbsDown}</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      {allComments.length > 0 && (
        <div className="border-t border-zinc-800 p-3 bg-zinc-900/80 space-y-2">
          <div className="flex items-center gap-2 mb-2">
            <MessageSquare className="h-4 w-4 text-zinc-500" />
            <span className="text-xs font-medium text-zinc-400">Comments ({allComments.length})</span>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {allComments.map((comment) => (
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
}