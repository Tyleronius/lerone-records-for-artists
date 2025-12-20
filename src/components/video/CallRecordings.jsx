import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Video, Download, Calendar, Clock, User, Loader2, Sparkles, FileText } from "lucide-react";
import { toast } from "sonner";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

export default function CallRecordings({ artistId }) {
  const [user, setUser] = useState(null);

  React.useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const { data: recordings = [], isLoading } = useQuery({
    queryKey: ["call-recordings", artistId],
    queryFn: async () => {
      const allCalls = await base44.entities.VideoCall.list("-started_at");
      return allCalls.filter(call => 
        call.recording_url && 
        (!artistId || call.artist_id === artistId)
      );
    },
    enabled: !!user,
  });

  const { data: artists = [] } = useQuery({
    queryKey: ["artists"],
    queryFn: () => base44.entities.Artist.list(),
  });

  const getDuration = (call) => {
    if (!call.started_at || !call.ended_at) return "N/A";
    const start = new Date(call.started_at);
    const end = new Date(call.ended_at);
    const minutes = Math.floor((end - start) / 60000);
    return `${minutes} min`;
  };

  const downloadRecording = async (url, roomId) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `recording_${roomId}.webm`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(downloadUrl);
      a.remove();
    } catch (error) {
      console.error("Error downloading recording:", error);
    }
  };

  const generateSummary = async (callId) => {
    toast.loading("Generating meeting summary...");
    try {
      const response = await base44.functions.invoke("generateMeetingSummary", { callId });
      if (response.data.success) {
        toast.success(`Summary generated! Created ${response.data.tasks_created} task(s) from action items.`);
      } else {
        toast.error("Failed to generate summary");
      }
    } catch (error) {
      toast.error("Error generating summary");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-white">Call Recordings</h2>
        <Badge variant="outline" className="border-zinc-700 text-zinc-400">
          {recordings.length} recording{recordings.length !== 1 ? 's' : ''}
        </Badge>
      </div>

      {recordings.length === 0 ? (
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="py-12 text-center">
            <Video className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No recordings yet</p>
          </CardContent>
        </Card>
      ) : (
        <ScrollArea className="h-[600px]">
          <div className="space-y-3">
            {recordings.map((call) => {
              const artist = artists.find(a => a.id === call.artist_id);
              return (
                <Card key={call.id} className="bg-zinc-900/50 border-zinc-800 hover:bg-zinc-900 transition-colors">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3 flex-1">
                        <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center">
                          <Video className="h-5 w-5 text-red-400" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-medium text-white mb-1">
                            Call Recording
                          </h3>
                          <div className="flex flex-wrap gap-3 text-xs text-zinc-500">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {format(parseISO(call.started_at), "MMM d, yyyy")}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {format(parseISO(call.started_at), "h:mm a")}
                            </span>
                            <span className="flex items-center gap-1">
                              Duration: {getDuration(call)}
                            </span>
                            {artist && (
                              <span className="flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {artist.stage_name}
                              </span>
                            )}
                          </div>
                          {call.participants && call.participants.length > 0 && (
                            <div className="mt-2">
                              <p className="text-xs text-zinc-600">
                                Participants: {call.participants.map(p => p.user_name).join(", ")}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {call.meeting_summary ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              // Show summary in a modal or navigate to detail view
                              toast.info("Summary available - view in call details");
                            }}
                            className="border-green-700 text-green-400 hover:text-green-300"
                          >
                            <FileText className="h-3 w-3 mr-2" />
                            View Summary
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => generateSummary(call.id)}
                            className="border-amber-700 text-amber-400 hover:text-amber-300"
                          >
                            <Sparkles className="h-3 w-3 mr-2" />
                            Generate Summary
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => window.open(call.recording_url, '_blank')}
                          className="border-zinc-700 text-zinc-400 hover:text-white"
                        >
                          <Video className="h-3 w-3 mr-2" />
                          Watch
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => downloadRecording(call.recording_url, call.room_id)}
                          className="bg-amber-500 hover:bg-amber-600 text-black"
                        >
                          <Download className="h-3 w-3 mr-2" />
                          Download
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}