import React, { useState, useRef } from "react";
import { Play, Pause, Volume2, VolumeX, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

export default function MediaPlayer({ file }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(1);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const mediaRef = useRef(null);

  if (!file || !file.file_name || !file.file_url) return null;

  const isAudio = file.file_name.match(/\.(mp3|wav|ogg|m4a)$/i);
  const isVideo = file.file_name.match(/\.(mp4|webm|mov)$/i);

  if (!isAudio && !isVideo) return null;

  const togglePlay = () => {
    if (!mediaRef.current) return;
    if (isPlaying) {
      mediaRef.current.pause();
    } else {
      mediaRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = () => {
    if (mediaRef.current) {
      const time = mediaRef.current.currentTime;
      if (isFinite(time)) {
        setCurrentTime(time);
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (mediaRef.current) {
      const dur = mediaRef.current.duration;
      if (isFinite(dur)) {
        setDuration(dur);
      }
    }
  };

  const handleSeek = (value) => {
    if (mediaRef.current && duration > 0) {
      const seekValue = value[0];
      if (isFinite(seekValue) && seekValue >= 0 && seekValue <= duration) {
        mediaRef.current.currentTime = seekValue;
        setCurrentTime(seekValue);
      }
    }
  };

  const handleVolumeChange = (value) => {
    if (mediaRef.current) {
      const newVolume = value[0];
      mediaRef.current.volume = newVolume;
      setVolume(newVolume);
      setIsMuted(newVolume === 0);
    }
  };

  const toggleMute = () => {
    if (mediaRef.current) {
      const newMuted = !isMuted;
      mediaRef.current.muted = newMuted;
      setIsMuted(newMuted);
    }
  };

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const toggleFullscreen = () => {
    if (mediaRef.current && isVideo) {
      if (mediaRef.current.requestFullscreen) {
        mediaRef.current.requestFullscreen();
      }
    }
  };

  return (
    <div className="space-y-3">
      {isVideo ? (
        <div className="relative rounded-lg overflow-hidden bg-black">
          <video
            ref={mediaRef}
            src={file.file_url}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onEnded={() => setIsPlaying(false)}
            className="w-full max-h-96"
            onClick={togglePlay}
          />
        </div>
      ) : (
        <audio
          ref={mediaRef}
          src={file.file_url}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
      )}

      <div className="bg-zinc-800/50 rounded-lg p-3 space-y-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={togglePlay}
            className="text-white hover:text-[#D4AF37] hover:bg-zinc-700"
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

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleMute}
              className="text-zinc-400 hover:text-white hover:bg-zinc-700"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </Button>

            <Slider
              value={[isMuted ? 0 : volume]}
              max={1}
              step={0.01}
              onValueChange={handleVolumeChange}
              className="w-20"
            />

            {isVideo && (
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleFullscreen}
                className="text-zinc-400 hover:text-white hover:bg-zinc-700"
              >
                <Maximize2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}