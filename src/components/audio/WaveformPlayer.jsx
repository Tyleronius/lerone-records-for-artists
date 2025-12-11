import React, { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Play, Pause, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export default function WaveformPlayer({ 
  file, 
  isActive, 
  onTimeUpdate, 
  syncTime,
  color = "#D4AF37",
  onAddComment,
  comments = []
}) {
  const waveformRef = useRef(null);
  const wavesurferRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(1);
  const [showCommentMarkers, setShowCommentMarkers] = useState(true);

  useEffect(() => {
    console.log('WaveformPlayer - Comments:', comments.length, 'Duration:', duration, 'Comments data:', comments);
  }, [comments, duration]);

  useEffect(() => {
    if (!waveformRef.current) return;

    const isWav = file.file_url.match(/\.wav$/i);

    const wavesurfer = WaveSurfer.create({
      container: waveformRef.current,
      waveColor: "#52525b",
      progressColor: color,
      cursorColor: color,
      barWidth: 2,
      barRadius: 3,
      cursorWidth: 2,
      height: 80,
      barGap: 2,
      normalize: true,
      backend: isWav ? 'MediaElement' : 'WebAudio',
    });

    wavesurfer.load(file.file_url);

    wavesurfer.on("ready", () => {
      const dur = wavesurfer.getDuration();
      console.log('Wavesurfer ready, duration:', dur);
      if (isFinite(dur) && dur > 0) {
        setDuration(dur);
      }
    });

    wavesurfer.on("audioprocess", () => {
      const time = wavesurfer.getCurrentTime();
      if (isFinite(time)) {
        setCurrentTime(time);
        if (onTimeUpdate) onTimeUpdate(time);
      }
    });

    wavesurfer.on("play", () => setIsPlaying(true));
    wavesurfer.on("pause", () => setIsPlaying(false));
    wavesurfer.on("finish", () => setIsPlaying(false));

    wavesurfer.on("interaction", (time) => {
      if (onAddComment && !isPlaying) {
        // User can click to add comment at timestamp
      }
    });

    wavesurferRef.current = wavesurfer;

    return () => {
      wavesurfer.destroy();
    };
  }, [file.file_url, color]);

  useEffect(() => {
    if (wavesurferRef.current && syncTime !== null && !isPlaying && duration > 0) {
      const seekValue = syncTime / duration;
      if (isFinite(seekValue) && seekValue >= 0 && seekValue <= 1) {
        wavesurferRef.current.seekTo(seekValue);
      }
    }
  }, [syncTime, duration, isPlaying]);

  const togglePlay = () => {
    if (wavesurferRef.current) {
      wavesurferRef.current.playPause();
    }
  };

  const handleSeek = (value) => {
    if (wavesurferRef.current && duration > 0) {
      const seekValue = value[0] / duration;
      if (isFinite(seekValue) && seekValue >= 0 && seekValue <= 1) {
        wavesurferRef.current.seekTo(seekValue);
      }
    }
    };

    const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className={cn(
      "space-y-3 p-4 rounded-lg border-2 transition-all",
      isActive ? "bg-zinc-800/80 border-amber-500/50" : "bg-zinc-900/50 border-zinc-800"
    )}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-white truncate">{file.file_name}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-zinc-500">{file.version_label || "v1"}</span>
            {file.uploaded_by_name && (
              <span className="text-xs text-zinc-600">• {file.uploaded_by_name}</span>
            )}
          </div>
        </div>
      </div>

      <div className="relative" style={{ height: '80px' }}>
        <div ref={waveformRef} className="w-full absolute inset-0" />
        
        {/* Comment Markers on Waveform */}
        {comments.length > 0 && duration > 1 && (
          <div className="absolute inset-0 pointer-events-none z-10">
            {comments.map((comment, idx) => {
              const position = (comment.timestamp / duration) * 100;
              console.log('Rendering marker at position:', position, 'for timestamp:', comment.timestamp, 'duration:', duration);
              return (
                <div
                  key={idx}
                  className="absolute top-0 h-full pointer-events-auto group"
                  style={{ left: `${position}%`, width: '2px' }}
                >
                  <div className="relative h-full">
                    <div className="absolute top-0 h-full w-0.5 bg-amber-500/80 group-hover:bg-amber-400 group-hover:w-1" />
                    <div 
                      className="absolute -top-2 -left-3 w-6 h-6 cursor-pointer z-20"
                      onClick={() => {
                        if (wavesurferRef.current && duration > 0) {
                          const seekValue = comment.timestamp / duration;
                          if (isFinite(seekValue) && seekValue >= 0 && seekValue <= 1) {
                            wavesurferRef.current.seekTo(seekValue);
                          }
                        }
                      }}
                    >
                      <MessageSquare className="h-5 w-5 text-amber-500 drop-shadow-[0_2px_8px_rgba(217,119,6,0.5)] group-hover:text-amber-400 group-hover:scale-125 transition-all fill-amber-500/20" />
                    </div>
                    
                    {/* Tooltip on hover */}
                    <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-56 p-3 bg-zinc-900/95 backdrop-blur-sm border border-amber-500/50 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-30 shadow-2xl">
                      <div className="text-xs">
                        <div className="flex items-center justify-between mb-1">
                          <p className="font-semibold text-amber-400">{comment.user_name}</p>
                          <p className="text-amber-500/70 font-mono">{formatTime(comment.timestamp)}</p>
                        </div>
                        <p className="text-zinc-200 leading-relaxed">{comment.content}</p>
                      </div>
                      {/* Arrow pointing down */}
                      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-zinc-900/95 border-r border-b border-amber-500/50 rotate-45" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={togglePlay}
          className="text-white hover:text-amber-500"
        >
          {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </Button>

        <span className="text-xs text-zinc-400 w-12">{formatTime(currentTime)}</span>

        <Slider
          value={[isFinite(currentTime) ? currentTime : 0]}
          max={isFinite(duration) && duration > 0 ? duration : 100}
          step={0.1}
          onValueChange={handleSeek}
          className="flex-1"
        />

        <span className="text-xs text-zinc-400 w-12">{formatTime(duration)}</span>

        {onAddComment && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onAddComment(currentTime)}
            className="text-amber-500 hover:text-amber-400"
            title="Add comment at current time"
          >
            <MessageSquare className="h-4 w-4" />
          </Button>
        )}
        </div>
        </div>
        );
        }