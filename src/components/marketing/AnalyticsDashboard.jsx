import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  TrendingUp,
  Music2,
  Users,
  Play,
  Plus,
  ExternalLink,
  Loader2,
  Sparkles
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const PLATFORMS = [
  { value: "spotify", label: "Spotify", color: "text-green-500" },
  { value: "apple_music", label: "Apple Music", color: "text-pink-500" },
  { value: "youtube_music", label: "YouTube Music", color: "text-red-500" },
  { value: "soundcloud", label: "SoundCloud", color: "text-orange-500" },
  { value: "tidal", label: "Tidal", color: "text-blue-500" },
  { value: "amazon_music", label: "Amazon Music", color: "text-cyan-500" },
];

export default function AnalyticsDashboard({ artistId }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isGeneratingSample, setIsGeneratingSample] = useState(false);
  const [formData, setFormData] = useState({
    platform: "spotify",
    track_name: "",
    date: new Date().toISOString().split('T')[0],
    streams: 0,
    listeners: 0,
    saves: 0
  });

  const queryClient = useQueryClient();

  const { data: analytics = [] } = useQuery({
    queryKey: ["analytics", artistId],
    queryFn: () => base44.entities.StreamingAnalytics.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["artistProjects", artistId],
    queryFn: () => base44.entities.Project.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const createAnalyticsMutation = useMutation({
    mutationFn: (data) => base44.entities.StreamingAnalytics.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["analytics", artistId] });
      setIsDialogOpen(false);
      resetForm();
      toast.success("Analytics entry added!");
    },
  });

  const resetForm = () => {
    setFormData({
      platform: "spotify",
      track_name: "",
      date: new Date().toISOString().split('T')[0],
      streams: 0,
      listeners: 0,
      saves: 0
    });
  };

  const handleSubmit = () => {
    createAnalyticsMutation.mutate({
      artist_id: artistId,
      ...formData
    });
  };

  const generateSampleData = async () => {
    setIsGeneratingSample(true);
    try {
      const releasedTracks = projects.filter(p => p.status === "RELEASED");
      if (releasedTracks.length === 0) {
        toast.error("No released tracks found");
        return;
      }

      const sampleData = [];
      const platforms = ["spotify", "apple_music", "youtube_music"];
      
      for (const track of releasedTracks.slice(0, 3)) {
        for (const platform of platforms) {
          sampleData.push({
            artist_id: artistId,
            project_id: track.id,
            platform,
            track_name: track.name,
            date: new Date().toISOString().split('T')[0],
            streams: Math.floor(Math.random() * 50000) + 10000,
            listeners: Math.floor(Math.random() * 20000) + 5000,
            saves: Math.floor(Math.random() * 1000) + 100,
            playlist_adds: Math.floor(Math.random() * 500) + 50,
            revenue: parseFloat((Math.random() * 500 + 100).toFixed(2))
          });
        }
      }

      for (const data of sampleData) {
        await base44.entities.StreamingAnalytics.create(data);
      }

      queryClient.invalidateQueries({ queryKey: ["analytics", artistId] });
      toast.success("Sample analytics generated!");
    } catch (error) {
      toast.error("Failed to generate sample data");
    } finally {
      setIsGeneratingSample(false);
    }
  };

  const totalStreams = analytics.reduce((sum, a) => sum + (a.streams || 0), 0);
  const totalListeners = analytics.reduce((sum, a) => sum + (a.listeners || 0), 0);
  const totalRevenue = analytics.reduce((sum, a) => sum + (a.revenue || 0), 0);
  const totalSaves = analytics.reduce((sum, a) => sum + (a.saves || 0), 0);

  const groupedByPlatform = analytics.reduce((acc, item) => {
    if (!acc[item.platform]) {
      acc[item.platform] = { streams: 0, count: 0 };
    }
    acc[item.platform].streams += item.streams || 0;
    acc[item.platform].count += 1;
    return acc;
  }, {});

  const groupedByTrack = analytics.reduce((acc, item) => {
    if (!acc[item.track_name]) {
      acc[item.track_name] = { streams: 0, platforms: new Set() };
    }
    acc[item.track_name].streams += item.streams || 0;
    acc[item.track_name].platforms.add(item.platform);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Streaming Analytics</h2>
          <p className="text-sm text-zinc-500 mt-1">Track performance across platforms</p>
        </div>
        <div className="flex gap-2">
          {analytics.length === 0 && (
            <Button
              onClick={generateSampleData}
              disabled={isGeneratingSample}
              variant="outline"
              className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
            >
              {isGeneratingSample ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2" />
              )}
              Generate Sample
            </Button>
          )}
          <Button
            onClick={() => setIsDialogOpen(true)}
            className="bg-amber-500 hover:bg-amber-600 text-black"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Data
          </Button>
        </div>
      </div>

      {analytics.length === 0 ? (
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <TrendingUp className="h-16 w-16 text-zinc-700 mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No analytics data yet</h3>
            <p className="text-zinc-500 text-center mb-6">
              Start tracking streaming performance across platforms
            </p>
            <div className="flex gap-3">
              <Button
                onClick={generateSampleData}
                disabled={isGeneratingSample}
                variant="outline"
                className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
              >
                {isGeneratingSample ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                Generate Sample
              </Button>
              <Button
                onClick={() => setIsDialogOpen(true)}
                className="bg-amber-500 hover:bg-amber-600 text-black"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Data Manually
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Summary Stats */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-purple-500/10">
                    <Play className="h-5 w-5 text-purple-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{totalStreams.toLocaleString()}</p>
                    <p className="text-xs text-zinc-500">Total Streams</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-blue-500/10">
                    <Users className="h-5 w-5 text-blue-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{totalListeners.toLocaleString()}</p>
                    <p className="text-xs text-zinc-500">Total Listeners</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-green-500/10">
                    <TrendingUp className="h-5 w-5 text-green-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">${totalRevenue.toFixed(2)}</p>
                    <p className="text-xs text-zinc-500">Estimated Revenue</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-500/10">
                    <Music2 className="h-5 w-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{totalSaves.toLocaleString()}</p>
                    <p className="text-xs text-zinc-500">Total Saves</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Platform Breakdown */}
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-white">Performance by Platform</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Object.entries(groupedByPlatform).map(([platform, data]) => {
                  const platformConfig = PLATFORMS.find(p => p.value === platform);
                  return (
                    <div key={platform} className="flex items-center justify-between p-3 rounded-lg bg-zinc-800/50">
                      <div className="flex items-center gap-3">
                        <Music2 className={cn("h-5 w-5", platformConfig?.color || "text-zinc-500")} />
                        <div>
                          <p className="font-medium text-white">{platformConfig?.label || platform}</p>
                          <p className="text-xs text-zinc-500">{data.count} tracks</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-white">{data.streams.toLocaleString()}</p>
                        <p className="text-xs text-zinc-500">streams</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Top Tracks */}
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-white">Top Tracks</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Object.entries(groupedByTrack)
                  .sort((a, b) => b[1].streams - a[1].streams)
                  .slice(0, 5)
                  .map(([trackName, data], index) => (
                    <div key={trackName} className="flex items-center justify-between p-3 rounded-lg bg-zinc-800/50">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center">
                          <span className="text-amber-500 font-bold text-sm">#{index + 1}</span>
                        </div>
                        <div>
                          <p className="font-medium text-white">{trackName}</p>
                          <p className="text-xs text-zinc-500">{data.platforms.size} platforms</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-white">{data.streams.toLocaleString()}</p>
                        <p className="text-xs text-zinc-500">streams</p>
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Add Data Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white">
          <DialogHeader>
            <DialogTitle>Add Analytics Data</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Platform</Label>
                <Select
                  value={formData.platform}
                  onValueChange={(value) => setFormData({ ...formData, platform: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {PLATFORMS.map((platform) => (
                      <SelectItem key={platform.value} value={platform.value} className="text-zinc-300">
                        {platform.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Date</Label>
                <Input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Track Name</Label>
              <Input
                value={formData.track_name}
                onChange={(e) => setFormData({ ...formData, track_name: e.target.value })}
                placeholder="Enter track name"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Streams</Label>
                <Input
                  type="number"
                  value={formData.streams}
                  onChange={(e) => setFormData({ ...formData, streams: parseInt(e.target.value) || 0 })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Listeners</Label>
                <Input
                  type="number"
                  value={formData.listeners}
                  onChange={(e) => setFormData({ ...formData, listeners: parseInt(e.target.value) || 0 })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Saves</Label>
                <Input
                  type="number"
                  value={formData.saves}
                  onChange={(e) => setFormData({ ...formData, saves: parseInt(e.target.value) || 0 })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDialogOpen(false)}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.track_name || createAnalyticsMutation.isPending}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              Add Data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}