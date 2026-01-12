import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import {
  Plus,
  Search,
  Send,
  MessageSquare,
  Hash,
  Users,
  Sparkles,
  Loader2,
  MoreVertical,
  Trash2,
  Video,
  Reply,
  Edit2,
  Paperclip,
  X
} from "lucide-react";
import VideoCallButton from "@/components/video/VideoCallButton";
import CallRecordings from "@/components/video/CallRecordings";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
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
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function Messages() {
  const [user, setUser] = useState(null);
  const [selectedThread, setSelectedThread] = useState(null);
  const [newMessage, setNewMessage] = useState("");
  const [isCreateThreadOpen, setIsCreateThreadOpen] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [threadFormData, setThreadFormData] = useState({
    name: "",
    type: "GENERAL",
    artist_id: ""
  });
  const messagesEndRef = useRef(null);

  const queryClient = useQueryClient();

  useEffect(() => {
    loadUser();
    
    // Check if there's a call to join from URL params
    const urlParams = new URLSearchParams(window.location.search);
    const joinCallId = urlParams.get('joinCall');
    if (joinCallId && user) {
      handleJoinCall(joinCallId);
    }
  }, [user]);

  const handleJoinCall = async (roomId) => {
    try {
      // Find the active call
      const calls = await base44.entities.VideoCall.filter({ room_id: roomId, status: 'active' });
      if (calls.length > 0) {
        const call = calls[0];
        // Open the call - this would need to be implemented with a state to show VideoCallRoom
        toast.info("Joining call...");
      } else {
        toast.error("Call has ended or doesn't exist");
      }
    } catch (error) {
      console.error("Error joining call:", error);
      toast.error("Could not join call");
    }
  };

  const [permissions, setPermissions] = useState(null);

  const loadUser = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);

      // Load permissions
      const orgMemberships = await base44.entities.OrganizationMembership.filter({
        user_id: userData.id,
        status: "active"
      });
      const artistMemberships = await base44.entities.ArtistMembership.filter({
        user_id: userData.id,
        status: "active"
      });

      const isOrgAdmin = orgMemberships.some(m => m.role === "Owner" || m.role === "Admin");
      const accessibleArtistIds = isOrgAdmin ? "all" : artistMemberships.map(m => m.artist_id);

      setPermissions({ isOrgAdmin, accessibleArtistIds, artistMemberships });
    } catch (e) {
      console.log("Not logged in");
    }
  };

  const isAdmin = permissions?.isOrgAdmin || false;
  const userArtistIds = permissions?.accessibleArtistIds === "all" ? [] : (permissions?.accessibleArtistIds || []);
  const isBandMember = isAdmin || (Array.isArray(userArtistIds) && userArtistIds.length > 0);

  const { data: threads = [], isLoading } = useQuery({
    queryKey: ["threads", userArtistIds],
    queryFn: async () => {
      const allThreads = await base44.entities.ChatThread.list("-last_message_at");
      if (isAdmin || userArtistIds.length === 0) {
        return allThreads;
      }
      return allThreads.filter(t => !t.artist_id || userArtistIds.includes(t.artist_id));
    },
    enabled: !!user && !!permissions,
  });

  const { data: messages = [], refetch: refetchMessages } = useQuery({
    queryKey: ["messages", selectedThread?.id],
    queryFn: () => base44.entities.ChatMessage.filter({ thread_id: selectedThread.id }, "created_date"),
    enabled: !!selectedThread,
  });

  const { data: artists = [] } = useQuery({
    queryKey: ["artists", userArtistIds],
    queryFn: async () => {
      const allArtists = await base44.entities.Artist.list();
      return isAdmin ? allArtists : allArtists.filter(a => userArtistIds.includes(a.id));
    },
    enabled: !!user,
  });

  const createThreadMutation = useMutation({
    mutationFn: (data) => base44.entities.ChatThread.create(data),
    onSuccess: (newThread) => {
      queryClient.invalidateQueries({ queryKey: ["threads"] });
      setIsCreateThreadOpen(false);
      setThreadFormData({ name: "", type: "GENERAL", artist_id: "" });
      setSelectedThread(newThread);
    },
  });

  const deleteThreadMutation = useMutation({
    mutationFn: (id) => base44.entities.ChatThread.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["threads"] });
      if (selectedThread) {
        setSelectedThread(null);
      }
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: (data) => base44.entities.ChatMessage.create(data),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["messages", selectedThread?.id] });
      // Update thread's last message time
      if (selectedThread) {
        await base44.entities.ChatThread.update(selectedThread.id, {
          last_message_at: new Date().toISOString()
        });
        queryClient.invalidateQueries({ queryKey: ["threads"] });
      }
      setNewMessage("");
      setReplyingTo(null);
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Real-time message subscription
  useEffect(() => {
    if (!selectedThread?.id) return;

    const unsubscribe = base44.entities.ChatMessage.subscribe((event) => {
      if (event.data.thread_id === selectedThread.id) {
        queryClient.invalidateQueries({ queryKey: ["messages", selectedThread.id] });
      }
    });

    return () => unsubscribe();
  }, [selectedThread?.id, queryClient]);

  const handleSendMessage = () => {
    if (!newMessage.trim() || !selectedThread || sendMessageMutation.isPending) return;
    
    const messageData = {
      thread_id: selectedThread.id,
      content: newMessage.trim(),
      sender_user_id: user?.id,
      sender_name: user?.full_name || user?.email
    };

    if (replyingTo) {
      messageData.reply_to_message_id = replyingTo.id;
    }

    // Extract mentions
    const mentions = newMessage.match(/@\w+/g);
    if (mentions) {
      messageData.mentioned_user_ids = [];
    }

    sendMessageMutation.mutate(messageData);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedThread) return;

    setUploadingFile(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      
      await base44.entities.ChatMessage.create({
        thread_id: selectedThread.id,
        content: `Shared a file: ${file.name}`,
        file_urls: [file_url],
        sender_user_id: user?.id,
        sender_name: user?.full_name || user?.email
      });

      queryClient.invalidateQueries({ queryKey: ["messages", selectedThread?.id] });
      toast.success("File uploaded");
      e.target.value = ""; // Clear input
    } catch (error) {
      toast.error("Failed to upload file");
      e.target.value = ""; // Clear input on error too
    } finally {
      setUploadingFile(false);
    }
  };

  const handleEditMessage = (message) => {
    setEditingMessage(message);
    setNewMessage(message.content);
  };

  const handleUpdateMessage = async () => {
    if (!editingMessage || !newMessage.trim()) return;

    try {
      await base44.entities.ChatMessage.update(editingMessage.id, {
        content: newMessage,
        is_edited: true,
        edited_at: new Date().toISOString()
      });

      queryClient.invalidateQueries({ queryKey: ["messages", selectedThread?.id] });
      setEditingMessage(null);
      setNewMessage("");
      toast.success("Message updated");
    } catch (error) {
      toast.error("Failed to update message");
    }
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      await base44.entities.ChatMessage.delete(messageId);
      queryClient.invalidateQueries({ queryKey: ["messages", selectedThread?.id] });
      toast.success("Message deleted");
    } catch (error) {
      toast.error("Failed to delete message");
    }
  };

  const extractTasksFromMessage = async (message) => {
    setIsExtracting(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Extract any action items or tasks from this message: "${message.content}"
        
        If there are any tasks, events to schedule, or action items mentioned, extract them.
        If there are no clear action items, return empty arrays.`,
        response_json_schema: {
          type: "object",
          properties: {
            tasks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" }
                }
              }
            },
            events: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  suggested_date: { type: "string" }
                }
              }
            }
          }
        }
      });

      if (response.tasks?.length > 0 || response.events?.length > 0) {
        // Create extracted tasks
        for (const task of response.tasks || []) {
          await base44.entities.Task.create({
            title: task.title,
            description: task.description,
            status: "NOT_STARTED",
            artist_id: selectedThread?.artist_id
          });
        }

        // Send confirmation message
        await base44.entities.ChatMessage.create({
          thread_id: selectedThread.id,
          content: `✨ **AI Extracted ${response.tasks?.length || 0} tasks and ${response.events?.length || 0} events from this message.**\n\n` +
            (response.tasks?.length > 0 ? `Tasks created:\n${response.tasks.map(t => `• ${t.title}`).join('\n')}` : ''),
          sender_name: "AI Assistant",
          is_ai_suggestion: true
        });

        refetchMessages();
        queryClient.invalidateQueries({ queryKey: ["tasks"] });
        toast.success(`Extracted ${response.tasks?.length || 0} tasks`);
      } else {
        await base44.entities.ChatMessage.create({
          thread_id: selectedThread.id,
          content: "No clear action items found in this message.",
          sender_name: "AI Assistant",
          is_ai_suggestion: true
        });
        refetchMessages();
      }
    } catch (error) {
      console.error("Error extracting tasks:", error);
      toast.error("Failed to extract tasks");
    } finally {
      setIsExtracting(false);
    }
  };

  const getThreadTypeIcon = (type) => {
    switch (type) {
      case "BAND_CHAT":
        return <Users className="h-4 w-4" />;
      case "PROJECT":
        return <Hash className="h-4 w-4" />;
      default:
        return <MessageSquare className="h-4 w-4" />;
    }
  };

  // Temporarily disabled for testing - allow public access
  // if (!isBandMember) {
  //   return (
  //     <div className="flex items-center justify-center min-h-96">
  //       <div className="text-center">
  //         <MessageSquare className="h-16 w-16 text-zinc-700 mx-auto mb-4" />
  //         <h2 className="text-xl font-semibold text-white mb-2">Access Restricted</h2>
  //         <p className="text-zinc-500">You need to be assigned to an artist to access messages.</p>
  //       </div>
  //     </div>
  //   );
  // }

  return (
    <Tabs defaultValue="chat" className="h-[calc(100vh-8rem)] flex flex-col">
      {/* Header */}
      <div className="flex flex-col gap-3 mb-4 md:mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Chat</h1>
            <p className="text-zinc-500 mt-1 text-sm hidden sm:block">Team communication hub</p>
          </div>
          <Button
            onClick={() => setIsCreateThreadOpen(true)}
            className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-semibold"
            size="sm"
          >
            <Plus className="h-4 w-4 md:mr-2" />
            <span className="hidden md:inline">New Thread</span>
          </Button>
        </div>
        <TabsList className="bg-zinc-900 border border-zinc-800 w-full sm:w-auto">
          <TabsTrigger value="chat" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black flex-1 sm:flex-none">
            <MessageSquare className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Chat</span>
          </TabsTrigger>
          <TabsTrigger value="recordings" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black flex-1 sm:flex-none">
            <Video className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Recordings</span>
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="chat" className="flex-1 min-h-0">
        <div className="h-full flex flex-col lg:grid lg:grid-cols-3 gap-3 md:gap-6">
        {/* Thread List - Hidden on mobile when thread selected */}
        <Card className={cn(
          "lg:col-span-1 bg-zinc-900/50 border-zinc-800 flex flex-col",
          selectedThread && "hidden lg:flex"
        )}>
          <CardHeader className="pb-3 px-3 md:px-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <Input
                placeholder="Search threads..."
                className="pl-10 bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500 text-sm"
              />
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden p-0">
            <ScrollArea className="h-full px-3 md:px-4 pb-4">
              {threads.length === 0 ? (
                <div className="text-center py-8">
                  <MessageSquare className="h-10 w-10 text-zinc-700 mx-auto mb-2" />
                  <p className="text-sm text-zinc-500">No conversations yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {threads.map((thread) => {
                    const artist = artists.find(a => a.id === thread.artist_id);
                    return (
                      <button
                        key={thread.id}
                        onClick={() => setSelectedThread(thread)}
                        className={cn(
                          "w-full text-left p-2.5 md:p-3 rounded-lg transition-colors",
                          selectedThread?.id === thread.id
                            ? "bg-amber-500/20 border border-amber-500/30"
                            : "hover:bg-zinc-800 border border-transparent"
                        )}
                      >
                        <div className="flex items-start gap-2 md:gap-3">
                          <div className={cn(
                            "p-1.5 md:p-2 rounded-lg flex-shrink-0",
                            selectedThread?.id === thread.id ? "bg-amber-500/20" : "bg-zinc-800"
                          )}>
                            {getThreadTypeIcon(thread.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-medium text-white truncate text-sm md:text-base">{thread.name}</h4>
                            <p className="text-xs text-zinc-500 truncate">
                              {artist?.stage_name || "General"} • {thread.type?.replace("_", " ")}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Chat Area - Full screen on mobile when thread selected */}
        <Card className={cn(
          "lg:col-span-2 bg-zinc-900/50 border-zinc-800 flex flex-col",
          !selectedThread && "hidden lg:flex"
        )}>
          {selectedThread ? (
            <>
              <CardHeader className="border-b border-zinc-800 py-3 px-3 md:px-6 md:py-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setSelectedThread(null)}
                      className="lg:hidden text-zinc-400 hover:text-white flex-shrink-0"
                    >
                      <X className="h-5 w-5" />
                    </Button>
                    <div className="p-1.5 md:p-2 rounded-lg bg-zinc-800 flex-shrink-0">
                      {getThreadTypeIcon(selectedThread.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base md:text-lg text-white truncate">{selectedThread.name}</CardTitle>
                      <p className="text-xs text-zinc-500 truncate">{selectedThread.type?.replace("_", " ")}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 md:gap-2 flex-shrink-0">
                    <VideoCallButton
                      threadId={selectedThread.id}
                      artistId={selectedThread.artist_id}
                      userId={user?.id}
                      userName={user?.full_name || user?.email}
                      participants={selectedThread.participant_ids || []}
                    />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="text-zinc-400 hover:text-white h-8 w-8 md:h-10 md:w-10">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="bg-zinc-900 border-zinc-800">
                        <DropdownMenuItem
                          onClick={() => deleteThreadMutation.mutate(selectedThread.id)}
                          className="text-red-400 hover:text-red-300 hover:bg-zinc-800"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete Thread
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-hidden p-0">
                <ScrollArea className="h-full p-3 md:p-4">
                  <div className="space-y-3 md:space-y-4">
                    {messages.map((message) => {
                      const replyToMessage = message.reply_to_message_id 
                        ? messages.find(m => m.id === message.reply_to_message_id)
                        : null;

                      return (
                        <div
                          key={message.id}
                          className={cn(
                            "flex gap-2 md:gap-3",
                            message.sender_user_id === user?.id ? "justify-end" : "justify-start"
                          )}
                        >
                          {message.sender_user_id !== user?.id && (
                            <Avatar className="h-7 w-7 md:h-8 md:w-8 border border-zinc-700 flex-shrink-0">
                              <AvatarFallback className={cn(
                                "text-xs",
                                message.is_ai_suggestion ? "bg-amber-500/20 text-amber-500" : "bg-zinc-800 text-zinc-400"
                              )}>
                                {message.is_ai_suggestion ? "AI" : message.sender_name?.charAt(0) || "?"}
                              </AvatarFallback>
                            </Avatar>
                          )}
                          <div className={cn(
                            "max-w-[85%] md:max-w-[70%]",
                            message.sender_user_id === user?.id ? "items-end" : "items-start"
                          )}>
                            {message.sender_user_id !== user?.id && (
                              <p className="text-xs text-zinc-500 mb-1 px-1">{message.sender_name || "Unknown"}</p>
                            )}
                            {replyToMessage && (
                              <div className="mb-1 px-2 md:px-3 py-1 rounded-lg bg-zinc-800/50 border-l-2 border-amber-500">
                                <p className="text-xs text-zinc-500">{replyToMessage.sender_name}</p>
                                <p className="text-xs text-zinc-400 truncate">{replyToMessage.content}</p>
                              </div>
                            )}
                            <div className={cn(
                              "rounded-2xl px-3 py-2 md:px-4 md:py-2.5 group relative",
                              message.sender_user_id === user?.id
                                ? "bg-amber-500 text-black"
                                : message.is_ai_suggestion
                                  ? "bg-amber-500/10 border border-amber-500/30 text-zinc-300"
                                  : "bg-zinc-800 text-zinc-300"
                            )}>
                              <p className="text-sm whitespace-pre-wrap break-words overflow-wrap-anywhere">{message.content}</p>
                              {message.is_edited && (
                                <span className="text-xs opacity-60 ml-2">(edited)</span>
                              )}
                              {message.file_urls?.length > 0 && (
                                <div className="mt-2 space-y-1">
                                  {message.file_urls.map((url, i) => (
                                    <a
                                      key={i}
                                      href={url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-xs underline block"
                                    >
                                      📎 View file
                                    </a>
                                  ))}
                                </div>
                              )}
                              {message.sender_user_id === user?.id && (
                                <div className="absolute -right-16 top-1 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-zinc-400 hover:text-white"
                                    onClick={() => handleEditMessage(message)}
                                  >
                                    <Edit2 className="h-3 w-3" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-zinc-400 hover:text-red-400"
                                    onClick={() => handleDeleteMessage(message.id)}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <p className="text-xs text-zinc-600">
                                {message.created_date && format(parseISO(message.created_date), "h:mm a")}
                              </p>
                              {message.sender_user_id !== user?.id && !message.is_ai_suggestion && (
                                <>
                                  <button
                                    onClick={() => setReplyingTo(message)}
                                    className="text-xs text-zinc-500 hover:text-amber-400 flex items-center gap-1"
                                  >
                                    <Reply className="h-3 w-3" />
                                    Reply
                                  </button>
                                  <button
                                    onClick={() => extractTasksFromMessage(message)}
                                    disabled={isExtracting}
                                    className="text-xs text-amber-500 hover:text-amber-400 flex items-center gap-1"
                                  >
                                    {isExtracting ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <Sparkles className="h-3 w-3" />
                                    )}
                                    Extract
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                </ScrollArea>
              </CardContent>
              <div className="p-2 md:p-4 border-t border-zinc-800">
                {replyingTo && (
                  <div className="mb-2 flex items-center justify-between px-2 md:px-3 py-1.5 md:py-2 rounded-lg bg-zinc-800 border border-zinc-700">
                    <div className="flex-1 min-w-0 mr-2">
                      <p className="text-xs text-zinc-500">Replying to {replyingTo.sender_name}</p>
                      <p className="text-xs md:text-sm text-zinc-400 truncate">{replyingTo.content}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setReplyingTo(null)}
                      className="h-6 w-6 text-zinc-500 flex-shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                )}
                {editingMessage && (
                  <div className="mb-2 flex items-center justify-between px-2 md:px-3 py-1.5 md:py-2 rounded-lg bg-amber-500/10 border border-amber-500/30">
                    <p className="text-xs md:text-sm text-amber-400">Editing message</p>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditingMessage(null);
                        setNewMessage("");
                      }}
                      className="h-6 w-6 text-amber-500 flex-shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                )}
                <div className="flex gap-1.5 md:gap-2">
                  <input
                    type="file"
                    id="file-upload"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    disabled={uploadingFile}
                    onClick={() => document.getElementById('file-upload').click()}
                    className="border-zinc-700 text-zinc-400 hover:text-white h-9 w-9 md:h-10 md:w-10 flex-shrink-0"
                  >
                    {uploadingFile ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Paperclip className="h-4 w-4" />
                    )}
                  </Button>
                  <Input
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        editingMessage ? handleUpdateMessage() : handleSendMessage();
                      }
                    }}
                    placeholder="Type a message..."
                    className="bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500 text-sm md:text-base h-9 md:h-10"
                  />
                  <Button
                    onClick={editingMessage ? handleUpdateMessage : handleSendMessage}
                    disabled={!newMessage.trim() || sendMessageMutation.isPending}
                    className="bg-amber-500 hover:bg-amber-600 text-black h-9 w-9 md:h-10 md:w-10 flex-shrink-0 p-0"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <CardContent className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <MessageSquare className="h-16 w-16 text-zinc-700 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-white mb-2">Select a conversation</h3>
                <p className="text-zinc-500">Choose a thread to start messaging</p>
              </div>
            </CardContent>
          )}
        </Card>
        </div>
      </TabsContent>

      <TabsContent value="recordings" className="flex-1 min-h-0">
        <Card className="h-full bg-zinc-900/50 border-zinc-800">
          <CardContent className="p-3 md:p-6">
            <CallRecordings />
          </CardContent>
        </Card>
      </TabsContent>

      {/* Create Thread Dialog */}
      <Dialog open={isCreateThreadOpen} onOpenChange={setIsCreateThreadOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle>New Thread</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 overflow-y-auto px-1">
          <div className="space-y-4 py-2 md:py-4 pr-3">
            <div className="space-y-2">
              <Label className="text-zinc-400">Thread Name *</Label>
              <Input
                value={threadFormData.name}
                onChange={(e) => setThreadFormData({ ...threadFormData, name: e.target.value })}
                placeholder="e.g., Band Chat, Show Logistics"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Type</Label>
                <Select
                  value={threadFormData.type}
                  onValueChange={(value) => setThreadFormData({ ...threadFormData, type: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="BAND_CHAT" className="text-zinc-300">Band Chat</SelectItem>
                    <SelectItem value="PROJECT" className="text-zinc-300">Project</SelectItem>
                    <SelectItem value="BRANDING" className="text-zinc-300">Branding</SelectItem>
                    <SelectItem value="GENERAL" className="text-zinc-300">General</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Artist</Label>
                <Select
                  value={threadFormData.artist_id}
                  onValueChange={(value) => setThreadFormData({ ...threadFormData, artist_id: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue placeholder="Select artist" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {artists.map((artist) => (
                      <SelectItem key={artist.id} value={artist.id} className="text-zinc-300">
                        {artist.stage_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            </div>
            </ScrollArea>
            <DialogFooter className="flex-shrink-0 mt-2">
            <Button
              variant="outline"
              onClick={() => setIsCreateThreadOpen(false)}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={() => createThreadMutation.mutate(threadFormData)}
              disabled={!threadFormData.name}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              Create Thread
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Tabs>
  );
}