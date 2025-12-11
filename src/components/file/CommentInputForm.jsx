import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquare } from "lucide-react";

export default function CommentInputForm({ 
  timestamp, 
  onSubmit, 
  onCancel,
  isSubmitting = false 
}) {
  const [commentText, setCommentText] = useState("");

  const formatTime = (seconds) => {
    if (!seconds && seconds !== 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleSubmit = () => {
    if (commentText.trim()) {
      onSubmit(commentText);
      setCommentText("");
    }
  };

  return (
    <Card className="bg-zinc-900/50 border-amber-500/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm text-white flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-amber-500" />
          {timestamp !== null && timestamp !== undefined ? (
            <>Add Comment at {formatTime(timestamp)}</>
          ) : (
            <>Add Comment</>
          )}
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
              setCommentText("");
              onCancel();
            }}
            className="border-zinc-700 text-zinc-400"
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!commentText.trim() || isSubmitting}
            className="bg-amber-500 hover:bg-amber-600 text-black"
          >
            {isSubmitting ? "Adding..." : "Add Comment"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}