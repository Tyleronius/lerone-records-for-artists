import React, { useState } from "react";
import { Music2, FileText, ExternalLink, CheckCircle2, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useTrackAccess } from "./useTrackAccess";

export default function TrackPRORegistration({ tracks, projectId, artistId }) {
  const [expandedTrack, setExpandedTrack] = useState(null);
  const { accessibleTracks } = useTrackAccess(projectId, artistId, tracks);

  const displayTracks = accessibleTracks.length > 0 ? accessibleTracks : tracks;

  const getTrackCompleteness = (track) => {
    const fields = {
      isrc: !!track.isrc,
      writers: track.writers?.length > 0,
      producers: track.producers?.length > 0,
      duration: !!track.duration,
    };
    const completed = Object.values(fields).filter(Boolean).length;
    const total = Object.keys(fields).length;
    return { completed, total, percentage: (completed / total) * 100, fields };
  };

  const overallCompleteness = displayTracks.reduce((acc, track) => {
    const { completed, total } = getTrackCompleteness(track);
    return {
      completed: acc.completed + completed,
      total: acc.total + total
    };
  }, { completed: 0, total: 0 });

  const overallPercentage = overallCompleteness.total > 0
    ? (overallCompleteness.completed / overallCompleteness.total) * 100
    : 0;

  return (
    <div className="space-y-6">
      {/* Overview */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-lg text-white">Album Registration Overview</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-zinc-400">Overall Completion</p>
            <p className="text-lg font-bold text-white">{Math.round(overallPercentage)}%</p>
          </div>
          <Progress value={overallPercentage} className="h-2 bg-zinc-800" />
          <p className="text-xs text-zinc-500">
            {overallCompleteness.completed} of {overallCompleteness.total} fields completed across all tracks
          </p>
          <div className="flex gap-2 pt-4 border-t border-zinc-800">
            <Button
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 text-white"
              onClick={() => window.open("https://www.ascap.com", "_blank")}
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              ASCAP
            </Button>
            <Button
              size="sm"
              className="bg-purple-600 hover:bg-purple-700 text-white"
              onClick={() => window.open("https://www.bmi.com", "_blank")}
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              BMI
            </Button>
            <Button
              size="sm"
              className="bg-green-600 hover:bg-green-700 text-white"
              onClick={() => window.open("https://www.sesac.com", "_blank")}
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              SESAC
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Track-by-Track */}
      {displayTracks.map((track) => {
        const { completed, total, percentage, fields } = getTrackCompleteness(track);
        const isExpanded = expandedTrack === track.id;
        const isComplete = percentage === 100;

        return (
          <Card key={track.id} className="bg-zinc-900/50 border-zinc-800">
            <CardHeader className="pb-3">
              <div
                className="flex items-center justify-between cursor-pointer"
                onClick={() => setExpandedTrack(isExpanded ? null : track.id)}
              >
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-500/20 text-amber-500 text-sm font-bold">
                    {track.track_number}
                  </div>
                  <div>
                    <CardTitle className="text-lg text-white">{track.title}</CardTitle>
                    <p className="text-xs text-zinc-500 mt-1">
                      {completed}/{total} fields • {Math.round(percentage)}% complete
                    </p>
                  </div>
                </div>
                {isComplete ? (
                  <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Ready
                  </Badge>
                ) : (
                  <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">
                    <AlertCircle className="h-3 w-3 mr-1" />
                    Incomplete
                  </Badge>
                )}
              </div>
              <Progress value={percentage} className="h-1.5 bg-zinc-800 mt-3" />
            </CardHeader>
            {isExpanded && (
              <CardContent className="space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className={cn(
                    "p-3 rounded-lg border",
                    fields.isrc ? "bg-green-500/5 border-green-500/30" : "bg-zinc-800/50 border-zinc-700"
                  )}>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-medium text-white">ISRC Code</p>
                      {fields.isrc ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-amber-500" />
                      )}
                    </div>
                    <p className="text-xs text-zinc-400">
                      {track.isrc || "Not provided"}
                    </p>
                  </div>

                  <div className={cn(
                    "p-3 rounded-lg border",
                    fields.duration ? "bg-green-500/5 border-green-500/30" : "bg-zinc-800/50 border-zinc-700"
                  )}>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-medium text-white">Duration</p>
                      {fields.duration ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-amber-500" />
                      )}
                    </div>
                    <p className="text-xs text-zinc-400">
                      {track.duration || "Not provided"}
                    </p>
                  </div>

                  <div className={cn(
                    "p-3 rounded-lg border",
                    fields.writers ? "bg-green-500/5 border-green-500/30" : "bg-zinc-800/50 border-zinc-700"
                  )}>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-medium text-white">Writers</p>
                      {fields.writers ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-amber-500" />
                      )}
                    </div>
                    <p className="text-xs text-zinc-400">
                      {track.writers?.length > 0 ? track.writers.join(", ") : "None listed"}
                    </p>
                  </div>

                  <div className={cn(
                    "p-3 rounded-lg border",
                    fields.producers ? "bg-green-500/5 border-green-500/30" : "bg-zinc-800/50 border-zinc-700"
                  )}>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-medium text-white">Producers</p>
                      {fields.producers ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-amber-500" />
                      )}
                    </div>
                    <p className="text-xs text-zinc-400">
                      {track.producers?.length > 0 ? track.producers.join(", ") : "None listed"}
                    </p>
                  </div>
                </div>
                <div className="pt-3 border-t border-zinc-800">
                  <p className="text-xs text-zinc-500">
                    💡 Edit track details in the Tracklist Manager to complete missing information
                  </p>
                </div>
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}