import React, { useState, useEffect, useRef } from "react";
import { Video, VideoOff, Mic, MicOff, PhoneOff, Monitor, Users, Settings, MessageSquare, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function VideoCallRoom({ roomId, userName, onLeave }) {
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isNoiseSuppressionEnabled, setIsNoiseSuppressionEnabled] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const [chatMessages, setChatMessages] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [stream, setStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  
  const localVideoRef = useRef(null);
  const screenPreviewRef = useRef(null);
  const peerConnections = useRef({});
  const chatEndRef = useRef(null);

  useEffect(() => {
    initializeMedia();
    return () => {
      cleanup();
    };
  }, []);

  const initializeMedia = async () => {
    try {
      const constraints = {
        video: { width: 1280, height: 720 },
        audio: {
          echoCancellation: true,
          noiseSuppression: isNoiseSuppressionEnabled,
          autoGainControl: true
        }
      };
      
      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      
      setStream(mediaStream);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = mediaStream;
      }
      
      toast.success("Connected to call");
    } catch (error) {
      console.error("Media access error:", error);
      toast.error("Could not access camera/microphone");
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  useEffect(() => {
    // Re-initialize audio with noise suppression settings
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.applyConstraints({
          noiseSuppression: isNoiseSuppressionEnabled
        }).catch(err => console.error("Error applying noise suppression:", err));
      }
    }
  }, [isNoiseSuppressionEnabled]);

  useEffect(() => {
    if (screenPreviewRef.current && screenStream) {
      screenPreviewRef.current.srcObject = screenStream;
    }
  }, [screenStream]);

  const cleanup = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
    }
    Object.values(peerConnections.current).forEach(pc => pc.close());
  };

  const toggleVideo = () => {
    if (stream) {
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoEnabled(videoTrack.enabled);
      }
    }
  };

  const toggleAudio = () => {
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioEnabled(audioTrack.enabled);
      }
    }
  };

  const toggleScreenShare = async () => {
    try {
      if (!isScreenSharing) {
        const newScreenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true
        });
        
        setScreenStream(newScreenStream);
        setIsScreenSharing(true);
        
        if (screenPreviewRef.current) {
          screenPreviewRef.current.srcObject = newScreenStream;
        }
        
        toast.success("Screen sharing started");
        
        newScreenStream.getVideoTracks()[0].onended = () => {
          setIsScreenSharing(false);
          setScreenStream(null);
          if (screenPreviewRef.current) {
            screenPreviewRef.current.srcObject = null;
          }
        };
      } else {
        if (screenStream) {
          screenStream.getTracks().forEach(track => track.stop());
        }
        setScreenStream(null);
        setIsScreenSharing(false);
        if (screenPreviewRef.current) {
          screenPreviewRef.current.srcObject = null;
        }
        toast.success("Screen sharing stopped");
      }
    } catch (error) {
      console.error("Screen share error:", error);
      toast.error("Could not share screen");
    }
  };

  const handleLeave = () => {
    cleanup();
    onLeave();
  };

  const sendChatMessage = () => {
    if (!chatMessage.trim()) return;
    
    const newMessage = {
      id: Date.now(),
      userName,
      content: chatMessage,
      timestamp: new Date().toLocaleTimeString()
    };
    
    setChatMessages([...chatMessages, newMessage]);
    setChatMessage("");
    // In production: broadcast via WebRTC data channel
  };

  return (
    <div className="fixed inset-0 bg-zinc-950 z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-zinc-900 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-white font-medium">Call Room</span>
          </div>
          <Badge variant="outline" className="border-zinc-700 text-zinc-400">
            <Users className="h-3 w-3 mr-1" />
            {participants.length + 1}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setIsChatOpen(!isChatOpen)}
            className={cn(
              "border-zinc-700 hover:text-white",
              isChatOpen ? "text-amber-500" : "text-zinc-400"
            )}
          >
            <MessageSquare className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setShowSettings(!showSettings)}
            className="border-zinc-700 text-zinc-400 hover:text-white"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Video Grid */}
        <div className={cn("flex-1 p-4 overflow-auto", isChatOpen && "lg:mr-80")}>
          <div className={cn(
            "grid gap-4 h-full",
            participants.length === 0 ? "grid-cols-1" : 
            participants.length === 1 ? "grid-cols-2" :
            participants.length <= 4 ? "grid-cols-2" : "grid-cols-3"
          )}>
            {/* Local Video */}
            <Card className="relative bg-zinc-900 border-zinc-800 overflow-hidden aspect-video">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
            {!isVideoEnabled && (
              <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
                <div className="w-16 h-16 rounded-full bg-amber-500/20 flex items-center justify-center">
                  <span className="text-2xl text-amber-500 font-bold">
                    {userName?.charAt(0)?.toUpperCase()}
                  </span>
                </div>
              </div>
            )}
            <div className="absolute bottom-3 left-3 flex items-center gap-2">
              <Badge className="bg-zinc-900/90 text-white border-zinc-700">
                You {!isAudioEnabled && "🔇"}
              </Badge>
            </div>
          </Card>

          {/* Remote Videos Placeholder */}
          {participants.map((participant, index) => (
            <Card key={index} className="relative bg-zinc-900 border-zinc-800 overflow-hidden aspect-video">
              <div className="w-full h-full flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-blue-500/20 flex items-center justify-center">
                  <span className="text-2xl text-blue-500 font-bold">
                    {participant.name?.charAt(0)?.toUpperCase()}
                  </span>
                </div>
              </div>
              <div className="absolute bottom-3 left-3">
                <Badge className="bg-zinc-900/90 text-white border-zinc-700">
                  {participant.name}
                </Badge>
              </div>
            </Card>
          ))}
          </div>

          {/* Screen Share Preview (Picture-in-Picture) */}
          {isScreenSharing && (
            <div className="fixed bottom-24 right-4 w-64 rounded-lg overflow-hidden border-2 border-amber-500 shadow-2xl z-10">
              <div className="bg-amber-500 text-black text-xs font-medium px-2 py-1 flex items-center justify-between">
                <span>Your screen (preview)</span>
                <Monitor className="h-3 w-3" />
              </div>
              <video
                ref={screenPreviewRef}
                autoPlay
                muted
                playsInline
                className="w-full aspect-video bg-zinc-900"
              />
            </div>
          )}
        </div>

        {/* In-Call Chat Panel */}
        {isChatOpen && (
          <div className="w-80 bg-zinc-900 border-l border-zinc-800 flex flex-col">
            <div className="p-4 border-b border-zinc-800">
              <h3 className="font-medium text-white">Chat</h3>
            </div>
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-3">
                {chatMessages.map((msg) => (
                  <div key={msg.id} className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-zinc-400">{msg.userName}</span>
                      <span className="text-xs text-zinc-600">{msg.timestamp}</span>
                    </div>
                    <div className="bg-zinc-800 rounded-lg p-2">
                      <p className="text-sm text-zinc-300">{msg.content}</p>
                    </div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
            </ScrollArea>
            <div className="p-4 border-t border-zinc-800">
              <div className="flex gap-2">
                <Input
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendChatMessage()}
                  placeholder="Type a message..."
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
                <Button
                  onClick={sendChatMessage}
                  size="icon"
                  className="bg-amber-500 hover:bg-amber-600 text-black"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Settings Panel */}
        {showSettings && (
          <div className="absolute top-16 right-4 w-72 bg-zinc-900 border border-zinc-800 rounded-lg p-4 shadow-xl">
            <h3 className="font-medium text-white mb-4">Audio Settings</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-white">Noise Suppression</Label>
                  <p className="text-xs text-zinc-500 mt-0.5">Reduce background noise</p>
                </div>
                <Switch
                  checked={isNoiseSuppressionEnabled}
                  onCheckedChange={setIsNoiseSuppressionEnabled}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-4 bg-zinc-900 border-t border-zinc-800">
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={toggleAudio}
            className={cn(
              "h-12 w-12 rounded-full",
              !isAudioEnabled ? "bg-red-500 hover:bg-red-600 border-red-500 text-white" : "border-zinc-700 text-zinc-400 hover:text-white"
            )}
          >
            {isAudioEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={toggleVideo}
            className={cn(
              "h-12 w-12 rounded-full",
              !isVideoEnabled ? "bg-red-500 hover:bg-red-600 border-red-500 text-white" : "border-zinc-700 text-zinc-400 hover:text-white"
            )}
          >
            {isVideoEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={toggleScreenShare}
            className={cn(
              "h-12 w-12 rounded-full",
              isScreenSharing ? "bg-amber-500 hover:bg-amber-600 border-amber-500 text-black" : "border-zinc-700 text-zinc-400 hover:text-white"
            )}
          >
            <Monitor className="h-5 w-5" />
          </Button>

          <Button
            onClick={handleLeave}
            className="h-12 w-12 rounded-full bg-red-500 hover:bg-red-600 text-white"
          >
            <PhoneOff className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}