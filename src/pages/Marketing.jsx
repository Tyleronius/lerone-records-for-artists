import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar,
  TrendingUp,
  FileText,
  Instagram,
  Music2,
  Loader2,
  Sparkles
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import SocialMediaScheduler from "@/components/marketing/SocialMediaScheduler";
import PressKitGenerator from "@/components/marketing/PressKitGenerator";

import AIMarketingAssistant from "@/components/marketing/AIMarketingAssistant";

export default function Marketing() {
  const [user, setUser] = useState(null);
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [permissions, setPermissions] = useState(null);

  useEffect(() => {
    loadUserAndPermissions();
  }, []);

  const loadUserAndPermissions = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);

      // Load permissions
      const orgMemberships = await base44.entities.OrganizationMembership.filter({
        user_id: userData.id,
        status: "active"
      });
      const artistMemberships = await base44.entities.ArtistMembership.filter({
        user_id: userData.id,
        status: "active"
      });

      const isOrgAdmin = orgMemberships.some(m => m.role === "Owner" || m.role === "Admin");
      const accessibleArtistIds = isOrgAdmin ? "all" : artistMemberships.map(m => m.artist_id);

      setPermissions({ isOrgAdmin, accessibleArtistIds });
    } catch (e) {
      console.log("Not logged in");
    }
  };

  const { data: artists = [] } = useQuery({
    queryKey: ["artists"],
    queryFn: () => base44.entities.Artist.list(),
  });

  const isAdmin = permissions?.isOrgAdmin || false;
  const userArtistIds = permissions?.accessibleArtistIds === "all" ? [] : (permissions?.accessibleArtistIds || []);
  const isBandMember = isAdmin || (Array.isArray(userArtistIds) && userArtistIds.length > 0);

  const filteredArtists = isAdmin ? artists : artists.filter(a => a.id && Array.isArray(userArtistIds) && userArtistIds.includes(a.id));

  useEffect(() => {
    if (filteredArtists.length > 0 && !selectedArtist) {
      setSelectedArtist(filteredArtists[0].id);
    }
  }, [filteredArtists]);

  const { data: posts = [] } = useQuery({
    queryKey: ["socialPosts", selectedArtist],
    queryFn: () => base44.entities.SocialMediaPost.filter({ artist_id: selectedArtist }),
    enabled: !!selectedArtist,
  });

  const { data: analytics = [] } = useQuery({
    queryKey: ["analytics", selectedArtist],
    queryFn: () => base44.entities.StreamingAnalytics.filter({ artist_id: selectedArtist }),
    enabled: !!selectedArtist,
  });

  if (!isBandMember) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <Music2 className="h-16 w-16 text-zinc-700 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">Access Restricted</h2>
          <p className="text-zinc-500">You need to be assigned to an artist to access marketing tools.</p>
        </div>
      </div>
    );
  }

  const scheduledPosts = posts.filter(p => p.status === "scheduled").length;
  const totalStreams = analytics.reduce((sum, a) => sum + (a.streams || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Marketing & Promotion</h1>
          <p className="text-zinc-500 mt-1">Manage social media, press, and analytics</p>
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

      {/* Quick Stats */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Calendar className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{scheduledPosts}</p>
                <p className="text-xs text-zinc-500">Scheduled Posts</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <TrendingUp className="h-5 w-5 text-purple-500" />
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
              <div className="p-2 rounded-lg bg-amber-500/10">
                <Instagram className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{posts.filter(p => p.status === "posted").length}</p>
                <p className="text-xs text-zinc-500">Posts Published</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="social" className="space-y-6">
        <TabsList className="bg-zinc-900 border border-zinc-800 p-1 flex-wrap h-auto gap-1">
          <TabsTrigger value="social" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <Instagram className="h-4 w-4 mr-2" />
            Social Media
          </TabsTrigger>
          <TabsTrigger value="ai" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <Sparkles className="h-4 w-4 mr-2" />
            AI Assistant
          </TabsTrigger>
          <TabsTrigger value="presskit" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <FileText className="h-4 w-4 mr-2" />
            Press Kit
          </TabsTrigger>
        </TabsList>

        <TabsContent value="social">
          <SocialMediaScheduler artistId={selectedArtist} />
        </TabsContent>

        <TabsContent value="ai">
          <AIMarketingAssistant artistId={selectedArtist} />
        </TabsContent>

        <TabsContent value="presskit">
          <PressKitGenerator artistId={selectedArtist} />
        </TabsContent>
      </Tabs>
    </div>
  );
}