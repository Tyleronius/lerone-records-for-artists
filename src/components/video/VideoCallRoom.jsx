import React, { useState, useEffect, useRef } from "react";
import { Video, VideoOff, Mic, MicOff, PhoneOff, Monitor, Users, Settings, MessageSquare, Send, Hand, UserCog, UserCheck, Shield, Clock, Circle, Square, Bot, Sparkles, CheckCircle, Lightbulb, Paperclip } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function VideoCallRoom({ roomId, userName, userId, onLeave }) {
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isNoiseSuppressionEnabled, setIsNoiseSuppressionEnabled] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const [chatMessages, setChatMessages] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [lobbyParticipants, setLobbyParticipants] = useState([]);
  const [handRaised, setHandRaised] = useState(false);
  const [myRole, setMyRole] = useState("participant");
  const [stream, setStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingBlob, setRecordingBlob] = useState(null);
  const [videoCallRecord, setVideoCallRecord] = useState(null);
  const [aiAssistantEnabled, setAiAssistantEnabled] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [aiInsights, setAiInsights] = useState({
    summary: "",
    actionItems: [],
    keyPoints: [],
    suggestions: []
  });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  const localVideoRef = useRef(null);
  const screenPreviewRef = useRef(null);
  const peerConnections = useRef({});
  const dataChannels = useRef({});
  const remoteVideos = useRef({});
  const chatEndRef = useRef(null);
  const mediaRecorder = useRef(null);
  const recordedChunks = useRef([]);
  const recognition = useRef(null);
  const analysisInterval = useRef(null);
  const aiPanelEndRef = useRef(null);
  const pollingInterval = useRef(null);

  useEffect(() => {
    initializeMedia();
    loadVideoCallRecord();
    joinRoom();
    startPolling();
    return () => {
      cleanup();
    };
  }, []);

  const loadVideoCallRecord = async () => {
    try {
      const calls = await base44.entities.VideoCall.filter({ room_id: roomId });
      if (calls.length > 0) {
        const call = calls[0];
        setVideoCallRecord(call);
        setIsRecording(call.recording_enabled || false);
        
        // Set user role based on call data
        if (call.host_id === userId) {
          setMyRole("host");
        } else {
          // Check if user is in participants list with a specific role
          const participant = call.participants?.find(p => p.user_id === userId);
          if (participant && participant.role) {
            setMyRole(participant.role);
          } else {
            setMyRole("participant");
          }
        }
      }
    } catch (error) {
      console.error("Error loading call record:", error);
    }
  };

  const isHost = myRole === "host";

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
    aiPanelEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [aiInsights]);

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

  const cleanup = async () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
    }
    Object.values(peerConnections.current).forEach(pc => pc.close());
    
    // Stop AI assistant
    if (recognition.current) {
      recognition.current.stop();
    }
    if (analysisInterval.current) {
      clearInterval(analysisInterval.current);
    }
    if (pollingInterval.current) {
      clearInterval(pollingInterval.current);
    }
    
    // Leave room
    try {
      await base44.functions.invoke('webrtcSignaling', {
        action: 'leave',
        roomId
      });
    } catch (error) {
      console.error('Error leaving room:', error);
    }
  };

  const toggleVideo = () => {
    if (stream) {
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoEnabled(videoTrack.enabled);
        
        // Broadcast status change
        broadcastToDataChannels({
          type: "participant_status",
          userId,
          userName,
          videoOff: !videoTrack.enabled
        });
      }
    }
  };

  const toggleAudio = () => {
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioEnabled(audioTrack.enabled);
        
        // Broadcast status change
        broadcastToDataChannels({
          type: "participant_status",
          userId,
          userName,
          muted: !audioTrack.enabled
        });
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
      userId,
      content: chatMessage,
      timestamp: new Date().toLocaleTimeString(),
      type: "message"
    };
    
    setChatMessages([...chatMessages, newMessage]);
    setChatMessage("");
    
    // Broadcast via WebRTC data channel
    broadcastToDataChannels({
      type: "chat",
      message: newMessage
    });
  };

  const addSystemMessage = (content) => {
    const systemMessage = {
      id: Date.now(),
      userName: "System",
      content,
      timestamp: new Date().toLocaleTimeString(),
      type: "system"
    };
    setChatMessages(prev => [...prev, systemMessage]);
  };

  const toggleRaiseHand = () => {
    const newHandRaisedState = !handRaised;
    setHandRaised(newHandRaisedState);
    toast.success(newHandRaisedState ? "Hand raised" : "Hand lowered");
    
    // Broadcast via WebRTC data channel
    broadcastToDataChannels({
      type: "participant_status",
      userId,
      userName,
      handRaised: newHandRaisedState
    });
  };

  const muteAllParticipants = () => {
    if (!isHost) return;
    broadcastToDataChannels({
      type: "host_command",
      command: "mute_all"
    });
    toast.success("All participants muted");
    addSystemMessage("Host muted all participants");
  };

  const muteParticipant = (participantId) => {
    if (!isHost) return;
    broadcastToDataChannels({
      type: "host_command",
      command: "mute_participant",
      targetUserId: participantId
    });
    toast.success("Participant muted");
  };

  const makeCoHost = (participantId) => {
    if (!isHost) return;
    setParticipants(prev => prev.map(p => 
      p.user_id === participantId ? { ...p, role: "co-host" } : p
    ));
    broadcastToDataChannels({
      type: "role_change",
      userId: participantId,
      role: "co-host"
    });
    const participant = participants.find(p => p.user_id === participantId);
    if (participant) {
      addSystemMessage(`${participant.user_name} is now a co-host`);
    }
  };

  const shareFile = async (file) => {
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      
      const fileMessage = {
        id: Date.now(),
        userName,
        userId,
        content: `📎 Shared file: ${file.name}`,
        fileUrl: file_url,
        fileName: file.name,
        timestamp: new Date().toLocaleTimeString(),
        type: "file"
      };
      
      setChatMessages(prev => [...prev, fileMessage]);
      
      broadcastToDataChannels({
        type: "file_share",
        file: fileMessage
      });
      
      toast.success("File shared");
    } catch (error) {
      console.error("Error sharing file:", error);
      toast.error("Failed to share file");
    }
  };

  const admitFromLobby = (participantId) => {
    setLobbyParticipants(prev => prev.filter(p => p.user_id !== participantId));
    const admitted = lobbyParticipants.find(p => p.user_id === participantId);
    if (admitted) {
      setParticipants(prev => [...prev, { ...admitted, role: "participant", hand_raised: false }]);
      addSystemMessage(`${admitted.user_name} joined the call`);
    }
  };

  const changeParticipantRole = (participantId, newRole) => {
    setParticipants(prev => prev.map(p => 
      p.user_id === participantId ? { ...p, role: newRole } : p
    ));
    const participant = participants.find(p => p.user_id === participantId);
    if (participant) {
      addSystemMessage(`${participant.user_name} is now a ${newRole}`);
    }
  };

  const removeParticipant = (participantId) => {
    const participant = participants.find(p => p.user_id === participantId);
    setParticipants(prev => prev.filter(p => p.user_id !== participantId));
    if (participant) {
      addSystemMessage(`${participant.user_name} was removed from the call`);
    }
  };

  // WebRTC Data Channel Functions
  const setupDataChannel = (peerId, peerConnection) => {
    try {
      const dataChannel = peerConnection.createDataChannel("chat");
      
      dataChannel.onopen = () => {
        console.log(`Data channel opened with ${peerId}`);
      };
      
      dataChannel.onmessage = (event) => {
        handleDataChannelMessage(event.data);
      };
      
      dataChannels.current[peerId] = dataChannel;
    } catch (error) {
      console.error("Error setting up data channel:", error);
    }
  };

  const handleDataChannelMessage = (data) => {
    try {
      const message = JSON.parse(data);
      
      switch (message.type) {
        case "chat":
          setChatMessages(prev => [...prev, message.message]);
          break;
        case "participant_status":
          updateParticipantStatus(message);
          break;
        case "file_share":
          setChatMessages(prev => [...prev, message.file]);
          break;
        case "host_command":
          handleHostCommand(message);
          break;
        case "role_change":
          if (message.userId === userId) {
            setMyRole(message.role);
            toast.success(`You are now a ${message.role}`);
          }
          setParticipants(prev => prev.map(p =>
            p.user_id === message.userId ? { ...p, role: message.role } : p
          ));
          break;
        default:
          console.log("Unknown message type:", message.type);
      }
    } catch (error) {
      console.error("Error handling data channel message:", error);
    }
  };

  const handleHostCommand = (command) => {
    if (command.command === "mute_all") {
      if (stream) {
        const audioTrack = stream.getAudioTracks()[0];
        if (audioTrack) {
          audioTrack.enabled = false;
          setIsAudioEnabled(false);
          toast.info("Host muted all participants");
        }
      }
    } else if (command.command === "mute_participant" && command.targetUserId === userId) {
      if (stream) {
        const audioTrack = stream.getAudioTracks()[0];
        if (audioTrack) {
          audioTrack.enabled = false;
          setIsAudioEnabled(false);
          toast.info("Host muted you");
        }
      }
    }
  };

  const broadcastToDataChannels = (data) => {
    const message = JSON.stringify(data);
    Object.values(dataChannels.current).forEach(channel => {
      if (channel.readyState === "open") {
        channel.send(message);
      }
    });
  };

  const updateParticipantStatus = (statusUpdate) => {
    setParticipants(prev => prev.map(p => {
      if (p.user_id === statusUpdate.userId) {
        return {
          ...p,
          ...(statusUpdate.muted !== undefined && { is_muted: statusUpdate.muted }),
          ...(statusUpdate.videoOff !== undefined && { is_video_off: statusUpdate.videoOff }),
          ...(statusUpdate.handRaised !== undefined && { hand_raised: statusUpdate.handRaised })
        };
      }
      return p;
    }));
  };

  const handleFileTransfer = (fileData) => {
    // Handle received file
    addSystemMessage(`${fileData.senderName} sent a file: ${fileData.fileName}`);
  };

  // WebRTC Connection Management
  const joinRoom = async () => {
    try {
      const response = await base44.functions.invoke('webrtcSignaling', {
        action: 'join',
        roomId,
        userData: { userName, userId }
      });
      
      if (response.data.success && response.data.participants) {
        // Update participants list
        setParticipants(response.data.participants.map(p => ({
          user_id: p.userId,
          user_name: p.userName,
          is_muted: false,
          is_video_off: false,
          hand_raised: false,
          role: 'participant'
        })));
        
        // Create peer connections for existing participants
        response.data.participants.forEach(participant => {
          createPeerConnection(participant.userId, true);
        });
      }
    } catch (error) {
      console.error('Error joining room:', error);
      toast.error('Failed to join call');
    }
  };

  const startPolling = () => {
    pollingInterval.current = setInterval(async () => {
      try {
        const response = await base44.functions.invoke('webrtcSignaling', {
          action: 'poll',
          roomId
        });
        
        if (response.data.success) {
          // Process pending signals
          response.data.signals?.forEach(({ from, signal }) => {
            handleSignal(from, signal);
          });
          
          // Update participants
          if (response.data.participants) {
            const newParticipantIds = response.data.participants.map(p => p.userId);
            const currentParticipantIds = participants.map(p => p.user_id);
            
            // Add new participants
            newParticipantIds.forEach(id => {
              if (!currentParticipantIds.includes(id) && !peerConnections.current[id]) {
                const participant = response.data.participants.find(p => p.userId === id);
                createPeerConnection(id, false);
                addSystemMessage(`${participant.userName} joined the call`);
              }
            });
            
            // Update participants state
            setParticipants(response.data.participants.map(p => ({
              user_id: p.userId,
              user_name: p.userName,
              is_muted: false,
              is_video_off: false,
              hand_raised: false,
              role: 'participant'
            })));
          }
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    }, 2000); // Poll every 2 seconds
  };

  const createPeerConnection = (peerId, isInitiator) => {
    try {
      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' }
        ]
      });

      // Add local stream tracks
      if (stream) {
        stream.getTracks().forEach(track => {
          pc.addTrack(track, stream);
        });
      }

      // Handle incoming tracks
      pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          remoteVideos.current[peerId] = event.streams[0];
          // Trigger re-render to show remote video
          setParticipants(prev => [...prev]);
        }
      };

      // Handle ICE candidates
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal(peerId, {
            type: 'candidate',
            candidate: event.candidate
          });
        }
      };

      // Create data channel for chat
      if (isInitiator) {
        const dataChannel = pc.createDataChannel('chat');
        setupDataChannelHandlers(dataChannel, peerId);
        dataChannels.current[peerId] = dataChannel;
      } else {
        pc.ondatachannel = (event) => {
          setupDataChannelHandlers(event.channel, peerId);
          dataChannels.current[peerId] = event.channel;
        };
      }

      peerConnections.current[peerId] = pc;

      // If initiator, create and send offer
      if (isInitiator) {
        pc.createOffer()
          .then(offer => pc.setLocalDescription(offer))
          .then(() => {
            sendSignal(peerId, {
              type: 'offer',
              sdp: pc.localDescription
            });
          })
          .catch(err => console.error('Error creating offer:', err));
      }
    } catch (error) {
      console.error('Error creating peer connection:', error);
    }
  };

  const setupDataChannelHandlers = (channel, peerId) => {
    channel.onopen = () => {
      console.log(`Data channel opened with ${peerId}`);
    };
    
    channel.onmessage = (event) => {
      handleDataChannelMessage(event.data);
    };
  };

  const sendSignal = async (targetUserId, signal) => {
    try {
      await base44.functions.invoke('webrtcSignaling', {
        action: 'signal',
        roomId,
        targetUserId,
        signal
      });
    } catch (error) {
      console.error('Error sending signal:', error);
    }
  };

  const handleSignal = async (fromUserId, signal) => {
    try {
      const pc = peerConnections.current[fromUserId];
      
      if (signal.type === 'offer') {
        // Create peer connection if it doesn't exist
        if (!pc) {
          createPeerConnection(fromUserId, false);
        }
        
        const connection = peerConnections.current[fromUserId];
        await connection.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        const answer = await connection.createAnswer();
        await connection.setLocalDescription(answer);
        
        sendSignal(fromUserId, {
          type: 'answer',
          sdp: connection.localDescription
        });
      } else if (signal.type === 'answer' && pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      } else if (signal.type === 'candidate' && pc) {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      }
    } catch (error) {
      console.error('Error handling signal:', error);
    }
  };

  // Recording Functions
  const startRecording = async () => {
    try {
      if (!stream) {
        toast.error("No media stream available");
        return;
      }

      // Ensure VideoCall record exists
      if (!videoCallRecord) {
        toast.error("Call record not found. Please wait and try again.");
        return;
      }
      
      // Check browser support for recording
      let options;
      if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
        options = { mimeType: 'video/webm;codecs=vp9,opus' };
      } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) {
        options = { mimeType: 'video/webm;codecs=vp8,opus' };
      } else if (MediaRecorder.isTypeSupported('video/webm')) {
        options = { mimeType: 'video/webm' };
      } else {
        toast.error("Recording not supported in this browser");
        return;
      }
      
      const recorder = new MediaRecorder(stream, options);
      
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunks.current.push(event.data);
        }
      };
      
      recorder.onstop = async () => {
        const blob = new Blob(recordedChunks.current, { type: 'video/webm' });
        setRecordingBlob(blob);
        
        // Upload recording
        const file = new File([blob], `recording_${roomId}_${Date.now()}.webm`, { type: 'video/webm' });
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        
        // Update VideoCall record
        if (videoCallRecord) {
          await base44.entities.VideoCall.update(videoCallRecord.id, {
            recording_url: file_url,
            recording_stopped_at: new Date().toISOString(),
            recording_enabled: false
          });
        }
        
        toast.success("Recording saved successfully");
        recordedChunks.current = [];
      };
      
      recorder.start(1000);
      mediaRecorder.current = recorder;
      setIsRecording(true);
      
      // Update VideoCall record
      if (videoCallRecord) {
        await base44.entities.VideoCall.update(videoCallRecord.id, {
          recording_enabled: true,
          recording_started_at: new Date().toISOString()
        });
      }
      
      addSystemMessage("🔴 Recording started");
      toast.success("Recording started");
      
      // Notify all participants
      broadcastToDataChannels({
        type: "recording_status",
        recording: true
      });
    } catch (error) {
      console.error("Error starting recording:", error);
      toast.error("Could not start recording");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder.current && mediaRecorder.current.state !== "inactive") {
      mediaRecorder.current.stop();
      setIsRecording(false);
      
      addSystemMessage("Recording stopped");
      
      // Notify all participants
      broadcastToDataChannels({
        type: "recording_status",
        recording: false
      });
    }
  };

  // AI Assistant Functions
  const startAiAssistant = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      toast.error("Speech recognition not supported in this browser");
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition.current = new SpeechRecognition();
    recognition.current.continuous = true;
    recognition.current.interimResults = true;
    recognition.current.lang = 'en-US';

    recognition.current.onresult = (event) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript + ' ';
        } else {
          interimTranscript += transcript;
        }
      }

      if (finalTranscript) {
        setTranscript(prev => prev + finalTranscript);
      }
    };

    recognition.current.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'no-speech') {
        // Silently restart
        recognition.current.start();
      }
    };

    recognition.current.onend = () => {
      if (aiAssistantEnabled) {
        recognition.current.start();
      }
    };

    recognition.current.start();
    setAiAssistantEnabled(true);
    setShowAiPanel(true);
    addSystemMessage("🤖 AI Meeting Assistant activated");
    toast.success("AI Assistant started");

    // Start periodic analysis
    analysisInterval.current = setInterval(() => {
      analyzeTranscript();
    }, 30000); // Analyze every 30 seconds
  };

  const stopAiAssistant = async () => {
    if (recognition.current) {
      recognition.current.stop();
    }
    if (analysisInterval.current) {
      clearInterval(analysisInterval.current);
    }

    // Final analysis
    if (transcript) {
      await analyzeTranscript(true);
    }

    setAiAssistantEnabled(false);
    addSystemMessage("AI Meeting Assistant deactivated");
    toast.success("AI Assistant stopped");
  };

  const analyzeTranscript = async (isFinal = false) => {
    if (!transcript || isAnalyzing) return;

    setIsAnalyzing(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Analyze this ongoing meeting transcript and provide insights:

"${transcript}"

Provide:
1. A brief summary of what has been discussed so far (2-3 sentences)
2. Key discussion points (list up to 5)
3. Action items mentioned (with person if specified)
4. Suggestions for improving meeting engagement or productivity

${isFinal ? 'This is the final transcript. Provide a comprehensive summary.' : 'This is an interim update. Focus on recent developments.'}`,
        response_json_schema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            keyPoints: {
              type: "array",
              items: { type: "string" }
            },
            actionItems: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  task: { type: "string" },
                  assignedTo: { type: "string" }
                }
              }
            },
            suggestions: {
              type: "array",
              items: { type: "string" }
            }
          }
        }
      });

      setAiInsights({
        summary: response.summary || "",
        keyPoints: response.keyPoints || [],
        actionItems: response.actionItems || [],
        suggestions: response.suggestions || []
      });

      // If final analysis, save to VideoCall record
      if (isFinal && videoCallRecord) {
        await base44.entities.VideoCall.update(videoCallRecord.id, {
          meeting_summary: {
            overview: response.summary,
            key_points: response.keyPoints,
            action_items: response.actionItems,
            decisions: [],
            follow_up: [],
            next_steps: response.suggestions
          }
        });
      }
    } catch (error) {
      console.error("Error analyzing transcript:", error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    // Add call started message
    addSystemMessage("Call started");
    return () => {
      // Stop recording if active
      if (isRecording) {
        stopRecording();
      }
      // Stop AI assistant if active
      if (aiAssistantEnabled) {
        stopAiAssistant();
      }
      // Add call ended message when component unmounts
      addSystemMessage("Call ended");
    };
  }, []);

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
          {isRecording && (
            <Badge className="bg-red-500 text-white animate-pulse">
              <Circle className="h-3 w-3 mr-1 fill-current" />
              Recording
            </Badge>
          )}
          {lobbyParticipants.length > 0 && isHost && (
            <Badge className="bg-amber-500 text-black">
              <Clock className="h-3 w-3 mr-1" />
              {lobbyParticipants.length} waiting
            </Badge>
          )}
          {aiAssistantEnabled && (
            <Button
              variant="outline"
              size="icon"
              onClick={() => setShowAiPanel(!showAiPanel)}
              className={cn(
                "border-zinc-700 hover:text-white hidden lg:flex",
                showAiPanel ? "text-purple-500" : "text-zinc-400"
              )}
            >
              <Sparkles className="h-4 w-4" />
            </Button>
          )}
          <Button
            variant="outline"
            size="icon"
            onClick={() => setShowParticipants(!showParticipants)}
            className={cn(
              "border-zinc-700 hover:text-white",
              showParticipants ? "text-amber-500" : "text-zinc-400"
            )}
          >
            <Users className="h-4 w-4" />
          </Button>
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
        <div className={cn("flex-1 p-4 overflow-auto", (isChatOpen || showParticipants || showAiPanel) && "lg:mr-80")}>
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
                {myRole === "host" && " (Host)"}
                {myRole === "presenter" && " (Presenter)"}
              </Badge>
              {handRaised && (
                <Badge className="bg-amber-500 text-black animate-pulse">
                  <Hand className="h-3 w-3" />
                </Badge>
              )}
            </div>
          </Card>

          {/* Remote Videos */}
          {participants.map((participant, index) => {
            const remoteStream = remoteVideos.current[participant.user_id];
            return (
              <Card key={index} className="relative bg-zinc-900 border-zinc-800 overflow-hidden aspect-video">
                {remoteStream ? (
                  <video
                    ref={(el) => {
                      if (el && remoteStream) {
                        el.srcObject = remoteStream;
                      }
                    }}
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="w-16 h-16 rounded-full bg-blue-500/20 flex items-center justify-center">
                      <span className="text-2xl text-blue-500 font-bold">
                        {participant.user_name?.charAt(0)?.toUpperCase()}
                      </span>
                    </div>
                  </div>
                )}
                <div className="absolute bottom-3 left-3 flex items-center gap-2">
                  <Badge className="bg-zinc-900/90 text-white border-zinc-700">
                    {participant.user_name} {participant.is_muted && "🔇"}
                    {participant.role === "host" && " (Host)"}
                    {participant.role === "presenter" && " (Presenter)"}
                  </Badge>
                  {participant.hand_raised && (
                    <Badge className="bg-amber-500 text-black animate-pulse">
                      <Hand className="h-3 w-3" />
                    </Badge>
                  )}
                </div>
              </Card>
            );
          })}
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

        {/* Participants Panel */}
        {showParticipants && (
          <div className="w-80 bg-zinc-900 border-l border-zinc-800 flex flex-col">
            <div className="p-4 border-b border-zinc-800">
              <h3 className="font-medium text-white">Participants ({participants.length + 1})</h3>
            </div>
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-3">
                {/* Lobby Section */}
                {isHost && lobbyParticipants.length > 0 && (
                  <div className="mb-4">
                    <h4 className="text-xs font-medium text-zinc-500 mb-2">Waiting Room</h4>
                    {lobbyParticipants.map((p) => (
                      <div key={p.user_id} className="flex items-center justify-between p-2 rounded-lg bg-zinc-800/50 mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center">
                            <span className="text-sm text-amber-500 font-medium">
                              {p.user_name?.charAt(0)?.toUpperCase()}
                            </span>
                          </div>
                          <span className="text-sm text-zinc-300">{p.user_name}</span>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => admitFromLobby(p.user_id)}
                          className="bg-green-500 hover:bg-green-600 text-white h-7 text-xs"
                        >
                          Admit
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Current Participant (You) */}
                <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-800/50">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center">
                      <span className="text-sm text-amber-500 font-medium">
                        {userName?.charAt(0)?.toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center gap-1">
                        <span className="text-sm text-white font-medium">You</span>
                        {myRole === "host" && <Shield className="h-3 w-3 text-amber-500" />}
                      </div>
                      <span className="text-xs text-zinc-500">{myRole}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {!isAudioEnabled && <MicOff className="h-3 w-3 text-red-400" />}
                    {!isVideoEnabled && <VideoOff className="h-3 w-3 text-red-400" />}
                    {handRaised && <Hand className="h-3 w-3 text-amber-500" />}
                  </div>
                </div>

                {/* Other Participants */}
                {participants.map((p) => (
                  <div key={p.user_id} className="flex items-center justify-between p-2 rounded-lg hover:bg-zinc-800/50 group">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center">
                        <span className="text-sm text-blue-500 font-medium">
                          {p.user_name?.charAt(0)?.toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-1">
                          <span className="text-sm text-white">{p.user_name}</span>
                          {p.role === "host" && <Shield className="h-3 w-3 text-amber-500" />}
                        </div>
                        <span className="text-xs text-zinc-500">{p.role}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {p.is_muted && <MicOff className="h-3 w-3 text-red-400" />}
                      {p.is_video_off && <VideoOff className="h-3 w-3 text-red-400" />}
                      {p.hand_raised && <Hand className="h-3 w-3 text-amber-500" />}
                      {(isHost || myRole === "co-host") && (
                        <div className="opacity-0 group-hover:opacity-100">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-6 w-6">
                                <UserCog className="h-3 w-3" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="bg-zinc-900 border-zinc-800">
                              {isHost && (
                                <DropdownMenuItem
                                  onClick={() => makeCoHost(p.user_id)}
                                  className="text-amber-400 hover:text-amber-300 hover:bg-zinc-800"
                                >
                                  Make Co-Host
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onClick={() => changeParticipantRole(p.user_id, "presenter")}
                                className="text-zinc-300 hover:text-white hover:bg-zinc-800"
                              >
                                Make Presenter
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => changeParticipantRole(p.user_id, "participant")}
                                className="text-zinc-300 hover:text-white hover:bg-zinc-800"
                              >
                                Make Participant
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => muteParticipant(p.user_id)}
                                className="text-blue-400 hover:text-blue-300 hover:bg-zinc-800"
                              >
                                Mute Participant
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => removeParticipant(p.user_id)}
                                className="text-red-400 hover:text-red-300 hover:bg-zinc-800"
                              >
                                Remove
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            {isHost && (
              <div className="p-4 border-t border-zinc-800">
                <Button
                  onClick={muteAllParticipants}
                  variant="outline"
                  className="w-full border-zinc-700 text-zinc-400 hover:text-white"
                >
                  <MicOff className="h-4 w-4 mr-2" />
                  Mute All
                </Button>
              </div>
            )}
          </div>
        )}

        {/* In-Call Chat Panel */}
        {isChatOpen && (
          <div className="w-80 bg-zinc-900 border-l border-zinc-800 flex flex-col">
            <div className="p-4 border-b border-zinc-800">
              <h3 className="font-medium text-white">Chat</h3>
            </div>
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-3">
                {chatMessages.map((msg) => (
                  <div key={msg.id} className={cn("space-y-1", msg.type === "system" && "text-center")}>
                    {msg.type === "system" ? (
                      <div className="py-2">
                        <span className="text-xs text-zinc-500 italic">{msg.content}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-zinc-400">{msg.userName}</span>
                          <span className="text-xs text-zinc-600">{msg.timestamp}</span>
                        </div>
                        <div className="bg-zinc-800 rounded-lg p-2">
                          <p className="text-sm text-zinc-300">{msg.content}</p>
                        </div>
                      </>
                    )}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
            </ScrollArea>
            <div className="p-4 border-t border-zinc-800 space-y-2">
              <input
                type="file"
                id="call-file-upload"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) shareFile(file);
                  e.target.value = '';
                }}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => document.getElementById('call-file-upload').click()}
                className="w-full border-zinc-700 text-zinc-400 hover:text-white"
              >
                <Paperclip className="h-4 w-4 mr-2" />
                Share File
              </Button>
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

        {/* AI Assistant Panel */}
        {showAiPanel && aiAssistantEnabled && (
          <div className="w-80 bg-zinc-900 border-l border-zinc-800 flex flex-col">
            <div className="p-4 border-b border-zinc-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bot className="h-5 w-5 text-purple-500" />
                  <h3 className="font-medium text-white">AI Assistant</h3>
                </div>
                {isAnalyzing && (
                  <Badge className="bg-purple-500/20 text-purple-400">
                    Analyzing...
                  </Badge>
                )}
              </div>
            </div>
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {/* Real-time Summary */}
                {aiInsights.summary && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-amber-500" />
                      <h4 className="text-sm font-medium text-white">Summary</h4>
                    </div>
                    <p className="text-sm text-zinc-300 leading-relaxed">{aiInsights.summary}</p>
                  </div>
                )}

                {/* Key Points */}
                {aiInsights.keyPoints.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-blue-500" />
                      <h4 className="text-sm font-medium text-white">Key Points</h4>
                    </div>
                    <ul className="space-y-1">
                      {aiInsights.keyPoints.map((point, idx) => (
                        <li key={idx} className="text-sm text-zinc-300 flex gap-2">
                          <span className="text-blue-500">•</span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Action Items */}
                {aiInsights.actionItems.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <h4 className="text-sm font-medium text-white">Action Items</h4>
                    </div>
                    <div className="space-y-2">
                      {aiInsights.actionItems.map((item, idx) => (
                        <div key={idx} className="bg-green-500/10 border border-green-500/30 rounded-lg p-2">
                          <p className="text-sm text-zinc-300 font-medium">{item.task}</p>
                          {item.assignedTo && (
                            <p className="text-xs text-zinc-500 mt-1">→ {item.assignedTo}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Suggestions */}
                {aiInsights.suggestions.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Lightbulb className="h-4 w-4 text-yellow-500" />
                      <h4 className="text-sm font-medium text-white">Suggestions</h4>
                    </div>
                    <ul className="space-y-1">
                      {aiInsights.suggestions.map((suggestion, idx) => (
                        <li key={idx} className="text-sm text-zinc-300 flex gap-2">
                          <span className="text-yellow-500">💡</span>
                          <span>{suggestion}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Transcript Preview */}
                {transcript && (
                  <div className="space-y-2 border-t border-zinc-800 pt-4">
                    <h4 className="text-sm font-medium text-white">Live Transcript</h4>
                    <div className="bg-zinc-800/50 rounded-lg p-3 max-h-40 overflow-y-auto">
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        {transcript.slice(-500)}
                        {transcript.length > 500 && "..."}
                      </p>
                    </div>
                  </div>
                )}

                {!aiInsights.summary && !isAnalyzing && (
                  <div className="text-center py-8">
                    <Bot className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                    <p className="text-sm text-zinc-500">
                      AI is listening... Analysis will appear shortly
                    </p>
                  </div>
                )}

                <div ref={aiPanelEndRef} />
              </div>
            </ScrollArea>
          </div>
        )}

        {/* Settings Panel */}
        {showSettings && (
          <div className="absolute top-16 right-4 w-72 bg-zinc-900 border border-zinc-800 rounded-lg p-4 shadow-xl z-20">
            <h3 className="font-medium text-white mb-4">Settings</h3>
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
              
              {isHost && (
                <>
                  <div className="border-t border-zinc-700 pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-white">AI Meeting Assistant</Label>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          {aiAssistantEnabled 
                            ? "Real-time transcription active" 
                            : "Enable AI transcription"}
                        </p>
                      </div>
                      <Switch
                        checked={aiAssistantEnabled}
                        onCheckedChange={(checked) => 
                          checked ? startAiAssistant() : stopAiAssistant()
                        }
                      />
                    </div>
                  </div>
                  
                  {aiAssistantEnabled && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowAiPanel(true);
                        setShowSettings(false);
                      }}
                      className="w-full border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
                    >
                      <Sparkles className="h-4 w-4 mr-2" />
                      View AI Insights
                    </Button>
                  )}
                </>
              )}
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
            variant="outline"
            size="icon"
            onClick={toggleRaiseHand}
            className={cn(
              "h-12 w-12 rounded-full",
              handRaised ? "bg-amber-500 hover:bg-amber-600 border-amber-500 text-black" : "border-zinc-700 text-zinc-400 hover:text-white"
            )}
          >
            <Hand className="h-5 w-5" />
          </Button>

          <Button
            variant="outline"
            size="lg"
            onClick={isRecording ? stopRecording : startRecording}
            className={cn(
              "h-12 px-6 rounded-full gap-2 font-semibold",
              isRecording 
                ? "bg-red-500 hover:bg-red-600 border-red-500 text-white animate-pulse" 
                : "border-amber-500 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300"
            )}
          >
            {isRecording ? (
              <>
                <Square className="h-5 w-5 fill-current" />
                Stop Recording
              </>
            ) : (
              <>
                <Circle className="h-5 w-5" />
                Start Recording
              </>
            )}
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