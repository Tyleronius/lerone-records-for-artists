import React, { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Play, Pause, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

export default function WaveformPlayer({ 
  file, 
  isActive, 
  onTimeUpdate, 
  syncTime,
  onAddComment,
  comments = [],
  color = "#D4AF37"
}) {
  const waveformRef = useRef(null);
  const wavesurferRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(1);

  useEffect(() => {
    if (!waveformRef.current) return;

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
    });

    wavesurfer.load(file.file_url);

    wavesurfer.on("ready", () => {
      const dur = wavesurfer.getDuration();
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

  const handleAddCommentClick = () => {
    if (onAddComment) {
      onAddComment(currentTime);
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

      <div ref={waveformRef} className="w-full" />

      {/* Timeline Comments */}
      {comments.length > 0 && (
        <div className="relative h-6">
          {comments.map((comment, idx) => {
            const position = (comment.timestamp / duration) * 100;
            return (
              <div
                key={idx}
                className="absolute top-0 bottom-0 w-0.5 bg-amber-500 cursor-pointer group"
                style={{ left: `${position}%` }}
                title={comment.content}
              >
                <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-10">
                  {formatTime(comment.timestamp)}: {comment.content}
                </div>
              </div>
            );
          })}
        </div>
      )}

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

        <Button
          variant="ghost"
          size="icon"
          onClick={handleAddCommentClick}
          className="text-zinc-400 hover:text-amber-500"
          title="Add comment at current time"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}