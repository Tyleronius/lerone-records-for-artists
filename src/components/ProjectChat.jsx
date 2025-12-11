import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Send, MessageSquare } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function ProjectChat({ projectId, projectName }) {
  const [message, setMessage] = useState("");
  const [user, setUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const { data: threads = [] } = useQuery({
    queryKey: ["threads", projectId],
    queryFn: () => base44.entities.ChatThread.filter({ project_id: projectId }),
  });

  const projectThread = threads[0];

  const { data: messages = [] } = useQuery({
    queryKey: ["messages", projectThread?.id],
    queryFn: () => base44.entities.ChatMessage.filter({ thread_id: projectThread.id }),
    enabled: !!projectThread,
    refetchInterval: 5000,
  });

  const createThreadMutation = useMutation({
    mutationFn: (data) => base44.entities.ChatThread.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["threads", projectId] });
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: (data) => base44.entities.ChatMessage.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages", projectThread?.id] });
      setMessage("");
    },
  });

  const handleSend = async () => {
    if (!message.trim() || !user) return;

    let threadId = projectThread?.id;
    
    if (!threadId) {
      const newThread = await createThreadMutation.mutateAsync({
        project_id: projectId,
        name: `${projectName} Discussion`,
        type: "PROJECT",
      });
      threadId = newThread.id;
    }

    sendMessageMutation.mutate({
      thread_id: threadId,
      sender_user_id: user.id,
      sender_name: user.full_name || user.email,
      content: message,
    });
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800 flex flex-col h-[500px]">
      <CardHeader className="border-b border-zinc-800 pb-3">
        <CardTitle className="text-white flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-amber-500" />
          Project Chat
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col p-0">
        <ScrollArea className="flex-1 p-4">
          {messages.length === 0 ? (
            <div className="text-center py-8">
              <MessageSquare className="h-10 w-10 text-zinc-700 mx-auto mb-2" />
              <p className="text-zinc-500 text-sm">No messages yet</p>
              <p className="text-zinc-600 text-xs mt-1">Start the conversation</p>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg) => (
                <div key={msg.id} className="flex items-start gap-3">
                  <Avatar className="h-8 w-8 border border-zinc-700">
                    <AvatarFallback className="bg-zinc-800 text-amber-500 text-xs">
                      {msg.sender_name?.charAt(0)?.toUpperCase() || "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-medium text-white text-sm">
                        {msg.sender_name}
                      </span>
                      <span className="text-xs text-zinc-600">
                        {format(new Date(msg.created_date), "MMM d, h:mm a")}
                      </span>
                    </div>
                    <p className="text-zinc-300 text-sm mt-1 whitespace-pre-wrap">
                      {msg.content}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
        <div className="p-4 border-t border-zinc-800">
          <div className="flex gap-2">
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Type a message... (Enter to send)"
              className="bg-zinc-800 border-zinc-700 text-white resize-none"
              rows={2}
            />
            <Button
              onClick={handleSend}
              disabled={!message.trim()}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}