import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAppContext } from "@/components/contexts/AppContext";
import {
  Music2,
  TrendingUp,
  Users,
  BarChart3,
  RefreshCw,
  Link as LinkIcon,
  Unlink,
  AlertCircle,
  CheckCircle2,
  Clock,
  Globe,
  Headphones,
  Star,
  Calendar
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format } from "date-fns";

export default function StreamingAnalytics() {
  const { user, artists } = useAppContext();
  const [permissions, setPermissions] = React.useState(null);
  
  React.useEffect(() => {
    if (user?.id) {
      loadPermissions();
    }
  }, [user?.id]);

  const loadPermissions = async () => {
    try {
      const orgMemberships = await base44.entities.OrganizationMembership.filter({
        user_id: user.id,
        status: "active"
      });
      const artistMemberships = await base44.entities.ArtistMembership.filter({
        user_id: user.id,
        status: "active"
      });

      const isOrgAdmin = orgMemberships.some(m => m.role === "Owner" || m.role === "Admin");
      const accessibleArtistIds = isOrgAdmin ? "all" : artistMemberships.map(m => m.artist_id);

      setPermissions({ isOrgAdmin, accessibleArtistIds, isBandMember: isOrgAdmin || artistMemberships.length > 0 });
    } catch (e) {
      console.log("Error loading permissions");
    }
  };

  const isAdmin = permissions?.isOrgAdmin || false;
  const userArtistIds = permissions?.accessibleArtistIds === "all" ? [] : (permissions?.accessibleArtistIds || []);
  const isBandMember = permissions?.isBandMember || false;
  const [selectedArtist, setSelectedArtist] = useState(null);
  const queryClient = useQueryClient();

  const filteredArtists = isAdmin ? artists : artists.filter(a => userArtistIds.includes(a.id));

  React.useEffect(() => {
    if (filteredArtists.length > 0 && !selectedArtist) {
      setSelectedArtist(filteredArtists[0].id);
    }
  }, [filteredArtists]);

  const { data: connections = [], isLoading: connectionsLoading } = useQuery({
    queryKey: ["platformConnections", selectedArtist],
    queryFn: () => base44.entities.MusicPlatformConnection.filter({ artist_id: selectedArtist }),
    enabled: !!selectedArtist,
  });

  const { data: analytics = [] } = useQuery({
    queryKey: ["platformAnalytics", selectedArtist],
    queryFn: () => base44.entities.PlatformAnalytics.filter({ artist_id: selectedArtist }, "-date"),
    enabled: !!selectedArtist,
  });

  const connectSpotifyMutation = useMutation({
    mutationFn: async () => {
      const response = await base44.functions.invoke("spotifyAuthInit", { artist_id: selectedArtist });
      window.open(response.data.auth_url, "_blank", "width=600,height=800");
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async (connectionId) => {
      await base44.functions.invoke("spotifyDisconnect", { connection_id: connectionId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platformConnections"] });
    },
  });

  const syncAnalyticsMutation = useMutation({
    mutationFn: async () => {
      return await base44.functions.invoke("spotifyFetchAnalytics", { artist_id: selectedArtist });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platformAnalytics"] });
      queryClient.invalidateQueries({ queryKey: ["platformConnections"] });
    },
  });

  if (!isBandMember) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <Music2 className="h-16 w-16 text-zinc-700 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">Access Restricted</h2>
          <p className="text-zinc-500">You need to be assigned to an artist to access streaming analytics.</p>
        </div>
      </div>
    );
  }

  const spotifyConnection = connections.find(c => c.platform === "spotify");
  const latestAnalytics = analytics[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Streaming Analytics</h1>
          <p className="text-zinc-500 mt-1">Connect your streaming platforms and view analytics</p>
        </div>
        {filteredArtists.length > 1 && (
          <Select value={selectedArtist} onValueChange={setSelectedArtist}>
            <SelectTrigger className="w-64 bg-zinc-900 border-zinc-800 text-white">
              <SelectValue placeholder="Select Artist" />
            </SelectTrigger>
            <SelectContent className="bg-zinc-900 border-zinc-800">
              {filteredArtists.map((artist) => (
                <SelectItem key={artist.id} value={artist.id} className="text-zinc-300">
                  {artist.stage_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Connection Status Cards */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Spotify Card */}
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-green-500/10">
                  <Music2 className="h-6 w-6 text-green-500" />
                </div>
                <div>
                  <CardTitle className="text-lg text-white">Spotify</CardTitle>
                  <p className="text-xs text-zinc-500 mt-1">Connect your Spotify for Artists</p>
                </div>
              </div>
              {spotifyConnection?.status === "connected" && (
                <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  Connected
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {spotifyConnection?.status === "connected" ? (
              <>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Account:</span>
                    <span className="text-white">{spotifyConnection.platform_artist_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Last Synced:</span>
                    <span className="text-white">
                      {spotifyConnection.last_sync_date 
                        ? format(new Date(spotifyConnection.last_sync_date), "MMM d, h:mm a")
                        : "Never"}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => syncAnalyticsMutation.mutate()}
                    disabled={syncAnalyticsMutation.isPending}
                    className="flex-1 bg-green-500 hover:bg-green-600 text-black"
                  >
                    {syncAnalyticsMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Syncing...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Sync Now
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={() => disconnectMutation.mutate(spotifyConnection.id)}
                    variant="outline"
                    disabled={disconnectMutation.isPending}
                    className="border-zinc-700 text-zinc-400 hover:text-red-400 hover:border-red-400"
                  >
                    <Unlink className="h-4 w-4" />
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-zinc-400">
                  Connect your Spotify account to view streaming data, top tracks, and listener insights.
                </p>
                <Button
                  onClick={() => connectSpotifyMutation.mutate()}
                  disabled={connectSpotifyMutation.isPending}
                  className="w-full bg-green-500 hover:bg-green-600 text-black"
                >
                  <LinkIcon className="h-4 w-4 mr-2" />
                  Connect Spotify
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        {/* Apple Music Card - Coming Soon */}
        <Card className="bg-zinc-900/50 border-zinc-800 opacity-60">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-pink-500/10">
                  <Music2 className="h-6 w-6 text-pink-500" />
                </div>
                <div>
                  <CardTitle className="text-lg text-white">Apple Music</CardTitle>
                  <p className="text-xs text-zinc-500 mt-1">Connect your Apple Music for Artists</p>
                </div>
              </div>
              <Badge variant="outline" className="border-zinc-700 text-zinc-500">
                Coming Soon
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-zinc-500">
              Apple Music for Artists integration will be available soon.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* API Limitation Notice */}
      {spotifyConnection?.status === "connected" && (
        <Alert className="bg-blue-500/10 border-blue-500/30">
          <AlertCircle className="h-4 w-4 text-blue-400" />
          <AlertDescription className="text-blue-300 text-sm">
            Note: The current integration uses Spotify's standard Web API, which provides limited analytics data. 
            Full Spotify for Artists analytics (streams, listeners, demographics) require special API access from Spotify.
          </AlertDescription>
        </Alert>
      )}

      {/* Analytics Dashboard */}
      {spotifyConnection?.status === "connected" && analytics.length > 0 && (
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-zinc-900 border border-zinc-800">
            <TabsTrigger value="overview" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
              <BarChart3 className="h-4 w-4 mr-2" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="tracks" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
              <Music2 className="h-4 w-4 mr-2" />
              Top Tracks
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="bg-zinc-900/50 border-zinc-800">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-blue-500/10">
                      <Users className="h-5 w-5 text-blue-500" />
                    </div>
                    <div>
                      <p className="text-xs text-zinc-500">Followers</p>
                      <p className="text-2xl font-bold text-white">
                        {latestAnalytics.followers?.toLocaleString() || "N/A"}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-zinc-900/50 border-zinc-800">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-purple-500/10">
                      <Headphones className="h-5 w-5 text-purple-500" />
                    </div>
                    <div>
                      <p className="text-xs text-zinc-500">Recent Plays</p>
                      <p className="text-2xl font-bold text-white">
                        {latestAnalytics.listeners || "N/A"}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-zinc-900/50 border-zinc-800">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-amber-500/10">
                      <Star className="h-5 w-5 text-amber-500" />
                    </div>
                    <div>
                      <p className="text-xs text-zinc-500">Top Tracks</p>
                      <p className="text-2xl font-bold text-white">
                        {latestAnalytics.top_tracks?.length || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-zinc-900/50 border-zinc-800">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-green-500/10">
                      <Calendar className="h-5 w-5 text-green-500" />
                    </div>
                    <div>
                      <p className="text-xs text-zinc-500">Last Updated</p>
                      <p className="text-sm font-medium text-white">
                        {format(new Date(latestAnalytics.date), "MMM d, yyyy")}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="tracks" className="space-y-4">
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-white">Your Top Tracks</CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[500px] pr-4">
                  <div className="space-y-3">
                    {latestAnalytics.top_tracks?.map((track, index) => (
                      <div key={track.track_id} className="flex items-center gap-4 p-3 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 transition-colors">
                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-500/20 text-amber-400 font-bold text-sm">
                          {index + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white font-medium truncate">{track.track_name}</p>
                          <p className="text-xs text-zinc-500 truncate">{track.artist} • {track.album}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium text-amber-400">{track.popularity || 0}</p>
                          <p className="text-xs text-zinc-500">Popularity</p>
                        </div>
                      </div>
                    ))}
                    {(!latestAnalytics.top_tracks || latestAnalytics.top_tracks.length === 0) && (
                      <div className="text-center py-12">
                        <Music2 className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                        <p className="text-zinc-500">No top tracks data available</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* Empty State */}
      {(!spotifyConnection || spotifyConnection.status !== "connected") && (
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="p-4 rounded-full bg-zinc-800 mb-4">
              <TrendingUp className="h-12 w-12 text-zinc-600" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">No Analytics Data</h3>
            <p className="text-zinc-500 text-center max-w-md">
              Connect your Spotify account to start viewing your streaming analytics and track performance.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}