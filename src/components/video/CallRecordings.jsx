import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Video, Download, Calendar, Clock, User, Loader2, Sparkles, Play, Search, Tag, Edit2, Trash2, X, Save } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";

export default function CallRecordings({ artistId }) {
  const [user, setUser] = useState(null);
  const [selectedRecording, setSelectedRecording] = useState(null);
  const [generatingSummary, setGeneratingSummary] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [editedNotes, setEditedNotes] = useState("");
  const [editedTags, setEditedTags] = useState("");
  const queryClient = useQueryClient();

  React.useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const { data: recordings = [], isLoading, refetch } = useQuery({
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

  const updateRecordingMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.VideoCall.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["call-recordings"] });
      toast.success("Recording updated");
      setIsEditingNotes(false);
    },
  });

  const deleteRecordingMutation = useMutation({
    mutationFn: (id) => base44.entities.VideoCall.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["call-recordings"] });
      toast.success("Recording deleted");
      setSelectedRecording(null);
    },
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
    setGeneratingSummary(callId);
    try {
      const response = await base44.functions.invoke("generateMeetingSummary", { callId });
      if (response.data.success) {
        toast.success(`Summary generated! Created ${response.data.tasks_created} task(s) from action items.`);
        refetch();
      } else {
        toast.error("Failed to generate summary");
      }
    } catch (error) {
      toast.error("Error generating summary");
    } finally {
      setGeneratingSummary(null);
    }
  };

  const handleSaveNotes = () => {
    if (!selectedRecording) return;
    const tags = editedTags.split(",").map(t => t.trim()).filter(t => t);
    updateRecordingMutation.mutate({
      id: selectedRecording.id,
      data: {
        recording_notes: editedNotes,
        recording_tags: tags
      }
    });
  };

  const handleDeleteRecording = (recordingId) => {
    if (window.confirm("Are you sure you want to delete this recording? This action cannot be undone.")) {
      deleteRecordingMutation.mutate(recordingId);
    }
  };

  const filteredRecordings = recordings.filter((call) => {
    const matchesSearch = !searchQuery || 
      call.participants?.some(p => p.user_name?.toLowerCase().includes(searchQuery.toLowerCase())) ||
      call.recording_notes?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesDate = !dateFilter || 
      format(parseISO(call.started_at), "yyyy-MM-dd") === dateFilter;
    
    const matchesTag = !tagFilter || 
      call.recording_tags?.some(tag => tag.toLowerCase().includes(tagFilter.toLowerCase()));
    
    return matchesSearch && matchesDate && matchesTag;
  });

  const allTags = [...new Set(recordings.flatMap(r => r.recording_tags || []))];

  React.useEffect(() => {
    if (selectedRecording) {
      setEditedNotes(selectedRecording.recording_notes || "");
      setEditedTags(selectedRecording.recording_tags?.join(", ") || "");
    }
  }, [selectedRecording]);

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
          {filteredRecordings.length} of {recordings.length} recording{recordings.length !== 1 ? 's' : ''}
        </Badge>
      </div>

      {/* Search and Filter */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <Input
                placeholder="Search by participant or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="bg-zinc-800 border-zinc-700 text-white"
            />
            <Input
              placeholder="Filter by tag..."
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="bg-zinc-800 border-zinc-700 text-white"
            />
          </div>
          {(searchQuery || dateFilter || tagFilter) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setDateFilter("");
                setTagFilter("");
              }}
              className="mt-2 text-zinc-400 hover:text-white"
            >
              <X className="h-3 w-3 mr-1" />
              Clear Filters
            </Button>
          )}
        </CardContent>
      </Card>

      {filteredRecordings.length === 0 ? (
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="py-12 text-center">
            <Video className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">
              {recordings.length === 0 ? "No recordings yet" : "No recordings match your filters"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <ScrollArea className="h-[600px]">
          <div className="space-y-3">
            {filteredRecordings.map((call) => {
              const artist = artists.find(a => a.id === call.artist_id);
              return (
                <Card key={call.id} className="bg-zinc-900/50 border-zinc-800 hover:bg-zinc-900 transition-colors">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 flex-1">
                        <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center flex-shrink-0">
                          <Video className="h-5 w-5 text-red-400" />
                        </div>
                        <div className="flex-1 min-w-0">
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
                          {call.recording_tags && call.recording_tags.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {call.recording_tags.map((tag, idx) => (
                                <Badge key={idx} variant="outline" className="border-amber-500/30 text-amber-400 text-xs">
                                  <Tag className="h-2 w-2 mr-1" />
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 flex-shrink-0">
                        {!call.meeting_summary && (
                          <Button
                            size="sm"
                            onClick={() => generateSummary(call.id)}
                            disabled={generatingSummary === call.id}
                            className="bg-amber-500 hover:bg-amber-600 text-black"
                          >
                            {generatingSummary === call.id ? (
                              <>
                                <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                                Generating...
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-3 w-3 mr-2" />
                                Summarize
                              </>
                            )}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedRecording(call)}
                          className="border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-800"
                        >
                          <Play className="h-3 w-3 mr-2" />
                          View Details
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => downloadRecording(call.recording_url, call.room_id)}
                          variant="outline"
                          className="border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-800"
                        >
                          <Download className="h-3 w-3 mr-2" />
                          Download
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleDeleteRecording(call.id)}
                          variant="outline"
                          className="border-red-500/30 text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-3 w-3 mr-2" />
                          Delete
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

      {/* Recording Detail Modal */}
      <Dialog open={!!selectedRecording} onOpenChange={(open) => {
        if (!open) {
          setSelectedRecording(null);
          setIsEditingNotes(false);
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <div className="flex items-center justify-between">
              <DialogTitle>Recording Details</DialogTitle>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsEditingNotes(!isEditingNotes)}
                className="text-zinc-400 hover:text-white"
              >
                <Edit2 className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>
          <ScrollArea className="flex-1 overflow-y-auto px-1">
          {selectedRecording && (
            <div className="space-y-6 pr-3 py-2">
              <div className="aspect-video rounded-lg overflow-hidden bg-black">
                <video
                  src={selectedRecording.recording_url}
                  controls
                  className="w-full h-full"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-sm text-zinc-500">Date</p>
                  <p className="text-white">
                    {format(parseISO(selectedRecording.started_at), "PPP")}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-zinc-500">Duration</p>
                  <p className="text-white">
                    {getDuration(selectedRecording)}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-zinc-500">Participants</p>
                  <p className="text-white">
                    {selectedRecording.participants?.length || 0} participants
                  </p>
                </div>
              </div>

              {/* Notes and Tags Section */}
              <div className="border-t border-zinc-800 pt-4">
                {isEditingNotes ? (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-zinc-400">Notes</Label>
                      <Textarea
                        value={editedNotes}
                        onChange={(e) => setEditedNotes(e.target.value)}
                        placeholder="Add notes about this recording..."
                        className="bg-zinc-800 border-zinc-700 text-white min-h-[80px]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-zinc-400">Tags (comma separated)</Label>
                      <Input
                        value={editedTags}
                        onChange={(e) => setEditedTags(e.target.value)}
                        placeholder="e.g., planning, rehearsal, important"
                        className="bg-zinc-800 border-zinc-700 text-white"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={handleSaveNotes}
                        disabled={updateRecordingMutation.isPending}
                        className="bg-amber-500 hover:bg-amber-600 text-black"
                      >
                        {updateRecordingMutation.isPending ? (
                          <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                        ) : (
                          <Save className="h-3 w-3 mr-2" />
                        )}
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setIsEditingNotes(false)}
                        className="border-zinc-700 text-zinc-400"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedRecording.recording_notes && (
                      <div>
                        <Label className="text-zinc-400 text-sm">Notes</Label>
                        <p className="text-zinc-300 text-sm mt-1">{selectedRecording.recording_notes}</p>
                      </div>
                    )}
                    {selectedRecording.recording_tags && selectedRecording.recording_tags.length > 0 && (
                      <div>
                        <Label className="text-zinc-400 text-sm">Tags</Label>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {selectedRecording.recording_tags.map((tag, idx) => (
                            <Badge key={idx} variant="outline" className="border-amber-500/30 text-amber-400">
                              <Tag className="h-3 w-3 mr-1" />
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {!selectedRecording.recording_notes && (!selectedRecording.recording_tags || selectedRecording.recording_tags.length === 0) && (
                      <p className="text-zinc-600 text-sm italic">No notes or tags yet. Click the edit icon to add some.</p>
                    )}
                  </div>
                )}
              </div>

              {/* AI Meeting Summary */}
              {selectedRecording.meeting_summary ? (
                <div className="space-y-4 border-t border-zinc-800 pt-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles className="h-5 w-5 text-amber-500" />
                    <h3 className="text-lg font-semibold text-white">AI Meeting Summary</h3>
                  </div>

                  {selectedRecording.meeting_summary.overview && (
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Overview</h4>
                      <p className="text-zinc-300 text-sm">{selectedRecording.meeting_summary.overview}</p>
                    </div>
                  )}

                  {selectedRecording.meeting_summary.key_points?.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Key Discussion Points</h4>
                      <ul className="space-y-1">
                        {selectedRecording.meeting_summary.key_points.map((point, i) => (
                          <li key={i} className="text-zinc-300 text-sm flex gap-2">
                            <span className="text-amber-500">•</span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedRecording.meeting_summary.action_items?.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Action Items</h4>
                      <div className="space-y-2">
                        {selectedRecording.meeting_summary.action_items.map((item, i) => (
                          <div key={i} className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                            <p className="text-zinc-300 text-sm font-medium">{item.task}</p>
                            {item.assigned_to && (
                              <p className="text-xs text-zinc-500 mt-1">Assigned to: {item.assigned_to}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedRecording.meeting_summary.decisions?.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Decisions Made</h4>
                      <ul className="space-y-1">
                        {selectedRecording.meeting_summary.decisions.map((decision, i) => (
                          <li key={i} className="text-zinc-300 text-sm flex gap-2">
                            <span className="text-green-500">✓</span>
                            <span>{decision}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedRecording.meeting_summary.next_steps?.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Next Steps</h4>
                      <ul className="space-y-1">
                        {selectedRecording.meeting_summary.next_steps.map((step, i) => (
                          <li key={i} className="text-zinc-300 text-sm flex gap-2">
                            <span className="text-blue-500">→</span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="border-t border-zinc-800 pt-6">
                  <Button
                    onClick={() => generateSummary(selectedRecording.id)}
                    disabled={generatingSummary === selectedRecording.id}
                    className="w-full bg-amber-500 hover:bg-amber-600 text-black"
                  >
                    {generatingSummary === selectedRecording.id ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Generating AI Summary...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 mr-2" />
                        Generate AI Meeting Summary
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}