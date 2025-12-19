import React, { useState, useEffect, useRef } from "react";
import { Video, VideoOff, Mic, MicOff, PhoneOff, Monitor, Users, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function VideoCallRoom({ roomId, userName, onLeave }) {
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [stream, setStream] = useState(null);
  
  const localVideoRef = useRef(null);
  const peerConnections = useRef({});

  useEffect(() => {
    initializeMedia();
    return () => {
      cleanup();
    };
  }, []);

  const initializeMedia = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
        audio: true
      });
      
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

  const cleanup = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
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
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true
        });
        // In production, replace video track with screen track
        setIsScreenSharing(true);
        toast.success("Screen sharing started");
        
        screenStream.getVideoTracks()[0].onended = () => {
          setIsScreenSharing(false);
        };
      } else {
        // Stop screen sharing and resume camera
        setIsScreenSharing(false);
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
        <Button
          variant="outline"
          size="icon"
          className="border-zinc-700 text-zinc-400 hover:text-white"
        >
          <Settings className="h-4 w-4" />
        </Button>
      </div>

      {/* Video Grid */}
      <div className="flex-1 p-4 overflow-auto">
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