import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Video, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import VideoCallRoom from "./VideoCallRoom";

export default function VideoCallButton({ threadId, artistId, userId, userName, participants = [], scheduledRoomId = null }) {
  const [isInCall, setIsInCall] = useState(false);
  const [roomId, setRoomId] = useState(null);

  const startCall = async () => {
    try {
      const newRoomId = scheduledRoomId || `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Create video call record
      await base44.entities.VideoCall.create({
        room_id: newRoomId,
        artist_id: artistId,
        host_id: userId,
        initiated_by: userId,
        participants: [{
          user_id: userId,
          user_name: userName,
          joined_at: new Date().toISOString(),
          is_muted: false,
          is_video_off: false,
          role: "host",
          hand_raised: false
        }],
        status: "active",
        started_at: new Date().toISOString(),
        lobby_enabled: false
      });

      setRoomId(newRoomId);
      setIsInCall(true);

      // Send notifications to thread participants
      if (threadId && participants.length > 0) {
        try {
          // Import notification helper at runtime
          const { createNotification } = await import("@/components/notifications/NotificationHelper");
          
          // Notify all thread participants except the host
          const notifications = participants
            .filter(pId => pId !== userId)
            .map(participantId => 
              createNotification({
                userId: participantId,
                title: "Video Call Started",
                message: `${userName} started a video call`,
                type: "message",
                link: `/Messages?joinCall=${newRoomId}`,
                relatedEntityId: newRoomId
              })
            );
          
          await Promise.all(notifications);
        } catch (error) {
          console.error("Error sending call notifications:", error);
        }
      }
      
      toast.success("Call started!");
    } catch (error) {
      console.error("Error starting call:", error);
      toast.error("Could not start call");
    }
  };

  const endCall = async () => {
    try {
      if (roomId) {
        // Update call status
        const calls = await base44.entities.VideoCall.filter({ room_id: roomId });
        if (calls.length > 0) {
          await base44.entities.VideoCall.update(calls[0].id, {
            status: "ended",
            ended_at: new Date().toISOString()
          });
        }
      }
      
      setIsInCall(false);
      setRoomId(null);
      toast.success("Call ended");
    } catch (error) {
      console.error("Error ending call:", error);
    }
  };

  if (isInCall && roomId) {
    return (
      <VideoCallRoom
        roomId={roomId}
        userName={userName}
        userId={userId}
        onLeave={endCall}
      />
    );
  }

  return (
    <Button
      onClick={startCall}
      variant="outline"
      className="border-zinc-700 text-zinc-400 hover:text-white hover:border-amber-500"
    >
      <Video className="h-4 w-4 mr-2" />
      Start Call
    </Button>
  );
}