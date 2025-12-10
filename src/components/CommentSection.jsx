import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { MessageSquare, Send, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export default function CommentSection({ fileId, taskId, projectId }) {
  const [newComment, setNewComment] = useState("");
  const [user, setUser] = useState(null);
  const queryClient = useQueryClient();

  React.useEffect(() => {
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

  const filter = fileId ? { file_id: fileId } : taskId ? { task_id: taskId } : { project_id: projectId };
  const queryKey = fileId ? ["comments", "file", fileId] : taskId ? ["comments", "task", taskId] : ["comments", "project", projectId];

  const { data: comments = [] } = useQuery({
    queryKey,
    queryFn: () => base44.entities.Comment.filter(filter, "-created_date"),
    refetchInterval: 5000, // Auto-refresh every 5 seconds for collaboration
  });

  const createCommentMutation = useMutation({
    mutationFn: async (content) => {
      const comment = await base44.entities.Comment.create({
        content,
        user_id: user?.id,
        user_name: user?.full_name || user?.email || "User",
        file_id: fileId,
        task_id: taskId,
        project_id: projectId
      });

      // Create activity log
      if (projectId) {
        await base44.entities.Activity.create({
          project_id: projectId,
          user_id: user?.id,
          user_name: user?.full_name || user?.email || "User",
          action_type: "comment_added",
          description: `${user?.full_name || "Someone"} commented`,
          related_entity_id: comment.id
        });
      }

      return comment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      setNewComment("");
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (id) => base44.entities.Comment.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (newComment.trim()) {
      createCommentMutation.mutate(newComment);
    }
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardHeader>
        <CardTitle className="text-sm text-white flex items-center gap-2">
          <MessageSquare className="h-4 w-4" />
          Comments ({comments.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Comment List */}
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {comments.length === 0 ? (
            <p className="text-sm text-zinc-500 text-center py-4">No comments yet. Start the conversation!</p>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="flex gap-3 p-3 rounded-lg bg-zinc-800/50">
                <Avatar className="h-8 w-8 border border-zinc-700">
                  <AvatarFallback className="bg-zinc-700 text-zinc-300 text-xs">
                    {comment.user_name?.charAt(0)?.toUpperCase() || "?"}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <p className="text-sm font-medium text-white">{comment.user_name}</p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-zinc-500">
                        {format(new Date(comment.created_date), "MMM d, h:mm a")}
                      </span>
                      {user?.id === comment.user_id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteCommentMutation.mutate(comment.id)}
                          className="h-6 w-6 text-zinc-500 hover:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-zinc-300 whitespace-pre-wrap">{comment.content}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* New Comment Form */}
        <form onSubmit={handleSubmit} className="space-y-2">
          <Textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Add a comment..."
            className="bg-zinc-800 border-zinc-700 text-white resize-none"
            rows={2}
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={!newComment.trim() || createCommentMutation.isPending}
              className="bg-amber-500 hover:bg-amber-600 text-black"
              size="sm"
            >
              <Send className="h-3 w-3 mr-2" />
              Comment
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}