import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import {
  ArrowLeft,
  FolderOpen,
  Calendar,
  Users,
  Sparkles,
  ExternalLink,
  Instagram,
  Youtube,
  Music2,
  Globe,
  Loader2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export default function ArtistDetail() {
  const urlParams = new URLSearchParams(window.location.search);
  const artistId = urlParams.get("id");

  const { data: artist, isLoading } = useQuery({
    queryKey: ["artist", artistId],
    queryFn: () => base44.entities.Artist.filter({ id: artistId }),
    select: (data) => data[0],
    enabled: !!artistId,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["artistProjects", artistId],
    queryFn: () => base44.entities.Project.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const { data: bandMembers = [] } = useQuery({
    queryKey: ["artistMembers", artistId],
    queryFn: () => base44.entities.BandMember.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const { data: events = [] } = useQuery({
    queryKey: ["artistEvents", artistId],
    queryFn: () => base44.entities.CalendarEvent.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => base44.entities.Task.list(),
  });

  const { data: brandProfile } = useQuery({
    queryKey: ["brandProfile", artistId],
    queryFn: () => base44.entities.BrandProfile.filter({ artist_id: artistId }),
    select: (data) => data[0],
    enabled: !!artistId,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  if (!artist) {
    return (
      <div className="text-center py-16">
        <h2 className="text-xl font-semibold text-white mb-2">Artist not found</h2>
        <Link to={createPageUrl("Artists")}>
          <Button className="mt-4">Back to Artists</Button>
        </Link>
      </div>
    );
  }

  const activeProjects = projects.filter(p => !["RELEASED", "ARCHIVED"].includes(p.status));
  const upcomingEvents = events
    .filter(e => new Date(e.start_datetime) >= new Date())
    .sort((a, b) => new Date(a.start_datetime) - new Date(b.start_datetime))
    .slice(0, 5);

  const getStatusColor = (status) => {
    const colors = {
      IDEA: "bg-zinc-500/20 text-zinc-400",
      WRITING: "bg-blue-500/20 text-blue-400",
      DEMO: "bg-purple-500/20 text-purple-400",
      MIX: "bg-amber-500/20 text-amber-400",
      MASTER: "bg-green-500/20 text-green-400",
      RELEASED: "bg-emerald-500/20 text-emerald-400",
      ARCHIVED: "bg-zinc-600/20 text-zinc-500",
    };
    return colors[status] || colors.IDEA;
  };

  const getEventTypeColor = (type) => {
    const colors = {
      REHEARSAL: "bg-blue-500/20 text-blue-400",
      STUDIO: "bg-purple-500/20 text-purple-400",
      SHOW: "bg-amber-500/20 text-amber-400",
      MEETING: "bg-green-500/20 text-green-400",
      CONTENT_DAY: "bg-pink-500/20 text-pink-400",
      OTHER: "bg-zinc-500/20 text-zinc-400",
    };
    return colors[type] || colors.OTHER;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Link to={createPageUrl("Artists")}>
          <Button variant="ghost" size="icon" className="text-zinc-400 hover:text-white">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-start gap-6">
            <Avatar className="h-24 w-24 border-2 border-zinc-700">
              <AvatarImage src={artist.profile_image} />
              <AvatarFallback className="bg-zinc-800 text-amber-500 text-3xl">
                {artist.stage_name?.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-white tracking-tight">{artist.stage_name}</h1>
                <Badge className={cn(
                  artist.status === "active" ? "bg-green-500/20 text-green-400" :
                  artist.status === "developing" ? "bg-blue-500/20 text-blue-400" :
                  "bg-zinc-500/20 text-zinc-400"
                )}>
                  {artist.status}
                </Badge>
              </div>
              <p className="text-zinc-500 mb-3">
                {artist.primary_genre}
                {artist.real_name && ` • ${artist.real_name}`}
              </p>
              {artist.bio && (
                <p className="text-zinc-400 text-sm max-w-2xl">{artist.bio}</p>
              )}
              
              {/* Social Links */}
              {artist.social_links && Object.keys(artist.social_links).some(k => artist.social_links[k]) && (
                <div className="flex items-center gap-3 mt-4">
                  {artist.social_links.instagram && (
                    <a href={artist.social_links.instagram} target="_blank" rel="noopener noreferrer"
                      className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white transition-colors">
                      <Instagram className="h-4 w-4" />
                    </a>
                  )}
                  {artist.social_links.youtube && (
                    <a href={artist.social_links.youtube} target="_blank" rel="noopener noreferrer"
                      className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white transition-colors">
                      <Youtube className="h-4 w-4" />
                    </a>
                  )}
                  {artist.social_links.spotify && (
                    <a href={artist.social_links.spotify} target="_blank" rel="noopener noreferrer"
                      className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white transition-colors">
                      <Music2 className="h-4 w-4" />
                    </a>
                  )}
                  {artist.social_links.website && (
                    <a href={artist.social_links.website} target="_blank" rel="noopener noreferrer"
                      className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white transition-colors">
                      <Globe className="h-4 w-4" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <FolderOpen className="h-5 w-5 text-purple-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{activeProjects.length}</p>
                <p className="text-xs text-zinc-500">Active Projects</p>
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
                <p className="text-2xl font-bold text-white">{bandMembers.length}</p>
                <p className="text-xs text-zinc-500">Band Members</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <Calendar className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{upcomingEvents.length}</p>
                <p className="text-xs text-zinc-500">Upcoming Events</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <Music2 className="h-5 w-5 text-emerald-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">
                  {projects.filter(p => p.status === "RELEASED").length}
                </p>
                <p className="text-xs text-zinc-500">Released</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="projects" className="space-y-6">
        <TabsList className="bg-zinc-900 border border-zinc-800 p-1">
          <TabsTrigger value="projects" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            Projects
          </TabsTrigger>
          <TabsTrigger value="team" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            Band Members
          </TabsTrigger>
          <TabsTrigger value="schedule" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            Schedule
          </TabsTrigger>
          <TabsTrigger value="brand" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            Brand
          </TabsTrigger>
        </TabsList>

        {/* Projects Tab */}
        <TabsContent value="projects" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Projects</h2>
            <Link to={createPageUrl("Projects") + "?new=true"}>
              <Button className="bg-amber-500 hover:bg-amber-600 text-black">
                New Project
              </Button>
            </Link>
          </div>
          {projects.length === 0 ? (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FolderOpen className="h-12 w-12 text-zinc-700 mb-3" />
                <p className="text-zinc-500">No projects yet</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {projects.map((project) => {
                const projectTasks = tasks.filter(t => t.project_id === project.id);
                const completed = projectTasks.filter(t => t.status === "DONE").length;
                const progress = projectTasks.length > 0 ? (completed / projectTasks.length) * 100 : 0;
                
                return (
                  <Link key={project.id} to={createPageUrl("ProjectDetail") + `?id=${project.id}`}>
                    <Card className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 transition-all h-full">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h3 className="font-semibold text-white">{project.name}</h3>
                            <p className="text-sm text-zinc-500">{project.type}</p>
                          </div>
                          <Badge className={getStatusColor(project.status)}>
                            {project.status}
                          </Badge>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs text-zinc-500">
                            <span>Progress</span>
                            <span>{completed}/{projectTasks.length} tasks</span>
                          </div>
                          <Progress value={progress} className="h-1.5 bg-zinc-800" />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Team Tab */}
        <TabsContent value="team" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Band Members</h2>
            <Link to={createPageUrl("Team")}>
              <Button variant="outline" className="border-zinc-700 text-zinc-400 hover:text-white">
                Manage Team
              </Button>
            </Link>
          </div>
          {bandMembers.length === 0 ? (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Users className="h-12 w-12 text-zinc-700 mb-3" />
                <p className="text-zinc-500">No band members added</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {bandMembers.map((member) => (
                <Card key={member.id} className="bg-zinc-900/50 border-zinc-800">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <Avatar className="h-12 w-12 border border-zinc-700">
                        <AvatarFallback className="bg-zinc-800 text-amber-500">
                          {member.name?.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h3 className="font-medium text-white">{member.name}</h3>
                        <p className="text-sm text-zinc-500">{member.instrument_role}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Schedule Tab */}
        <TabsContent value="schedule" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Upcoming Events</h2>
            <Link to={createPageUrl("Calendar")}>
              <Button variant="outline" className="border-zinc-700 text-zinc-400 hover:text-white">
                View Calendar
              </Button>
            </Link>
          </div>
          {upcomingEvents.length === 0 ? (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Calendar className="h-12 w-12 text-zinc-700 mb-3" />
                <p className="text-zinc-500">No upcoming events</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {upcomingEvents.map((event) => (
                <Card key={event.id} className="bg-zinc-900/50 border-zinc-800">
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="text-center min-w-16">
                      <p className="text-2xl font-bold text-white">
                        {format(parseISO(event.start_datetime), "d")}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {format(parseISO(event.start_datetime), "MMM")}
                      </p>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-white">{event.title}</h3>
                      <p className="text-sm text-zinc-500">
                        {format(parseISO(event.start_datetime), "h:mm a")}
                        {event.location && ` • ${event.location}`}
                      </p>
                    </div>
                    <Badge className={getEventTypeColor(event.type)}>
                      {event.type?.replace("_", " ")}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Brand Tab */}
        <TabsContent value="brand" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Brand Profile</h2>
            <Link to={createPageUrl("BrandTools")}>
              <Button className="bg-amber-500 hover:bg-amber-600 text-black">
                <Sparkles className="h-4 w-4 mr-2" />
                Brand Tools
              </Button>
            </Link>
          </div>
          {!brandProfile ? (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Sparkles className="h-12 w-12 text-zinc-700 mb-3" />
                <p className="text-zinc-500 mb-4">No brand profile created yet</p>
                <Link to={createPageUrl("BrandTools")}>
                  <Button variant="outline" className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10">
                    Generate with AI
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {brandProfile.brand_summary && (
                <Card className="bg-zinc-900/50 border-zinc-800 md:col-span-2">
                  <CardHeader>
                    <CardTitle className="text-white text-lg">Brand Summary</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-zinc-300 leading-relaxed">{brandProfile.brand_summary}</p>
                  </CardContent>
                </Card>
              )}
              {brandProfile.tone_of_voice?.length > 0 && (
                <Card className="bg-zinc-900/50 border-zinc-800">
                  <CardHeader>
                    <CardTitle className="text-white text-lg">Tone of Voice</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {brandProfile.tone_of_voice.map((tone, i) => (
                        <Badge key={i} className="bg-amber-500/20 text-amber-400">{tone}</Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              {brandProfile.visual_keywords?.length > 0 && (
                <Card className="bg-zinc-900/50 border-zinc-800">
                  <CardHeader>
                    <CardTitle className="text-white text-lg">Visual Keywords</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {brandProfile.visual_keywords.map((keyword, i) => (
                        <Badge key={i} variant="outline" className="border-zinc-700 text-zinc-400">{keyword}</Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              {brandProfile.color_palette?.length > 0 && (
                <Card className="bg-zinc-900/50 border-zinc-800">
                  <CardHeader>
                    <CardTitle className="text-white text-lg">Color Palette</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-3">
                      {brandProfile.color_palette.map((color, i) => (
                        <div
                          key={i}
                          className="w-12 h-12 rounded-lg border border-zinc-700"
                          style={{ backgroundColor: color }}
                          title={color}
                        />
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              {brandProfile.tagline_ideas?.length > 0 && (
                <Card className="bg-zinc-900/50 border-zinc-800">
                  <CardHeader>
                    <CardTitle className="text-white text-lg">Taglines</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {brandProfile.tagline_ideas.map((tagline, i) => (
                        <li key={i} className="text-zinc-300 text-sm">• {tagline}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}