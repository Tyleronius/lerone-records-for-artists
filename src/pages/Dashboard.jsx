import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import {
  FolderOpen,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Sparkles
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useAppContext } from "@/components/contexts/AppContext";
import { usePermissions } from "@/components/contexts/PermissionsContext";
import { base44 } from "@/api/base44Client";

export default function Dashboard() {
  const { user } = useAppContext();
  const { isAdmin, canManageOrganization, organizationMembership, getAccessibleArtistIds } = usePermissions();

  const { data: artists = [] } = useQuery({
    queryKey: ["artists"],
    queryFn: async () => {
      const allArtists = await base44.entities.Artist.list();
      if (canManageOrganization && organizationMembership?.organization_id) {
        return allArtists.filter(artist => artist.organization_id === organizationMembership.organization_id);
      }
      const accessibleIds = getAccessibleArtistIds();
      if (!Array.isArray(accessibleIds)) return [];
      return allArtists.filter(a => a.id && accessibleIds.includes(a.id));
    },
    enabled: !!user,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const allProjects = await base44.entities.Project.list("-created_date");
      if (canManageOrganization && organizationMembership?.organization_id) {
        const orgArtistIds = artists.filter(artist => artist.organization_id === organizationMembership.organization_id).map(a => a.id);
        return allProjects.filter(p => p.artist_id && orgArtistIds.includes(p.artist_id));
      }
      const accessibleIds = getAccessibleArtistIds();
      if (!Array.isArray(accessibleIds)) return [];
      return allProjects.filter(p => p.artist_id && accessibleIds.includes(p.artist_id));
    },
    enabled: !!user && artists.length >= 0,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: async () => {
      const allTasks = await base44.entities.Task.list("-created_date");
      if (canManageOrganization && organizationMembership?.organization_id) {
        const orgArtistIds = artists.filter(artist => artist.organization_id === organizationMembership.organization_id).map(a => a.id);
        return allTasks.filter(t => t.artist_id && orgArtistIds.includes(t.artist_id));
      }
      const accessibleIds = getAccessibleArtistIds();
      if (!Array.isArray(accessibleIds)) return [];
      return allTasks.filter(t => t.artist_id && accessibleIds.includes(t.artist_id));
    },
    enabled: !!user && artists.length >= 0,
  });

  const { data: events = [] } = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const allEvents = await base44.entities.CalendarEvent.list("start_datetime");
      if (canManageOrganization && organizationMembership?.organization_id) {
        const orgArtistIds = artists.filter(artist => artist.organization_id === organizationMembership.organization_id).map(a => a.id);
        return allEvents.filter(e => e.artist_id && orgArtistIds.includes(e.artist_id));
      }
      const accessibleIds = getAccessibleArtistIds();
      if (!Array.isArray(accessibleIds)) return [];
      return allEvents.filter(e => e.artist_id && accessibleIds.includes(e.artist_id));
    },
    enabled: !!user && artists.length >= 0,
  });

  const activeProjects = projects.filter(p => !["RELEASED", "ARCHIVED"].includes(p.status));
  const completedTasks = tasks.filter(t => t.status === "DONE").length;
  const totalTasks = tasks.length;
  const taskProgress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  const upcomingEvents = events
    .filter(e => new Date(e.start_datetime) >= new Date())
    .slice(0, 5);

  const overdueTasks = tasks.filter(t => {
    if (!t.due_date || t.status === "DONE") return false;
    return new Date(t.due_date) < new Date();
  });

  const recentProjects = projects.slice(0, 4);

  const getEventDateLabel = (dateStr) => {
    const date = parseISO(dateStr);
    if (format(date, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd')) return "Today";
    if (format(date, 'yyyy-MM-dd') === format(new Date(Date.now() + 86400000), 'yyyy-MM-dd')) return "Tomorrow";
    return format(date, "MMM d");
  };

  const getEventTypeColor = (type) => {
    const colors = {
      REHEARSAL: "bg-blue-500/20 text-blue-400 border-blue-500/30",
      STUDIO: "bg-purple-500/20 text-purple-400 border-purple-500/30",
      SHOW: "bg-amber-500/20 text-amber-400 border-amber-500/30",
      MEETING: "bg-green-500/20 text-green-400 border-green-500/30",
      CONTENT_DAY: "bg-pink-500/20 text-pink-400 border-pink-500/30",
      OTHER: "bg-zinc-500/20 text-zinc-400 border-zinc-500/30",
    };
    return colors[type] || colors.OTHER;
  };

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

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl lg:text-4xl font-bold text-white tracking-tight">
            {isAdmin ? "Label Dashboard" : "My Dashboard"}
          </h1>
          <p className="text-zinc-500 mt-1">
            {format(new Date(), "EEEE, MMMM d, yyyy")}
          </p>
        </div>
        <div className="flex gap-3">
          <Link to={createPageUrl("Projects") + "?new=true"}>
            <Button className="bg-gradient-to-r from-[#D4AF37] to-[#C9A66C] hover:from-[#C9A66C] hover:to-[#D4AF37] text-black font-semibold">
              <FolderOpen className="h-4 w-4 mr-2" />
              New Project
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 transition-colors">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-purple-500/10">
                <FolderOpen className="h-6 w-6 text-purple-500" />
              </div>
              <div>
                <p className="text-3xl font-bold text-white">{activeProjects.length}</p>
                <p className="text-sm text-zinc-500">Active Projects</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 transition-colors">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-green-500/10">
                <CheckCircle2 className="h-6 w-6 text-green-500" />
              </div>
              <div>
                <p className="text-3xl font-bold text-white">{completedTasks}</p>
                <p className="text-sm text-zinc-500">Tasks Done</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 transition-colors">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-red-500/10">
                <AlertTriangle className="h-6 w-6 text-red-500" />
              </div>
              <div>
                <p className="text-3xl font-bold text-white">{overdueTasks.length}</p>
                <p className="text-sm text-zinc-500">Overdue</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Recent Projects */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-lg font-semibold text-white">Recent Projects</CardTitle>
              <Link to={createPageUrl("Projects")}>
                <Button variant="ghost" size="sm" className="text-amber-500 hover:text-amber-400 hover:bg-amber-500/10">
                  View All <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {recentProjects.length === 0 ? (
                <div className="text-center py-8">
                  <FolderOpen className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                  <p className="text-zinc-500">No projects yet</p>
                  <Link to={createPageUrl("Projects") + "?new=true"}>
                    <Button variant="outline" size="sm" className="mt-3 border-zinc-700 text-zinc-400 hover:text-white">
                      Create First Project
                    </Button>
                  </Link>
                </div>
              ) : (
                recentProjects.map((project) => {
                  const artist = artists.find(a => a.id === project.artist_id);
                  const projectTasks = tasks.filter(t => t.project_id === project.id);
                  const completedProjectTasks = projectTasks.filter(t => t.status === "DONE").length;
                  const progress = projectTasks.length > 0 ? (completedProjectTasks / projectTasks.length) * 100 : 0;

                  return (
                    <Link
                      key={project.id}
                      to={createPageUrl("ProjectDetail") + `?id=${project.id}`}
                      className="block"
                    >
                      <div className="p-4 rounded-xl bg-zinc-800/50 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 transition-all group">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-semibold text-white group-hover:text-amber-500 transition-colors">
                                {project.name}
                              </h3>
                              <Badge className={cn("text-xs", getStatusColor(project.status))}>
                                {project.status}
                              </Badge>
                            </div>
                            <p className="text-sm text-zinc-500">
                              {artist?.stage_name || "No artist"} • {project.type}
                            </p>
                          </div>
                          {project.priority === "HIGH" && (
                            <Badge className="bg-red-500/20 text-red-400 border-red-500/30">
                              High Priority
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <Progress value={progress} className="flex-1 h-1.5 bg-zinc-700" />
                          <span className="text-xs text-zinc-500">
                            {completedProjectTasks}/{projectTasks.length} tasks
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Task Progress */}
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-white">Task Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-6 mb-6">
                <div className="relative w-24 h-24">
                  <svg className="w-24 h-24 transform -rotate-90">
                    <circle
                      cx="48"
                      cy="48"
                      r="40"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="none"
                      className="text-zinc-800"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r="40"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="none"
                      strokeDasharray={`${taskProgress * 2.51} 251`}
                      className="text-amber-500 transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-2xl font-bold text-white">{Math.round(taskProgress)}%</span>
                  </div>
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-400">Completed</span>
                    <span className="text-white font-medium">{completedTasks}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-400">In Progress</span>
                    <span className="text-white font-medium">
                      {tasks.filter(t => t.status === "IN_PROGRESS").length}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-400">Not Started</span>
                    <span className="text-white font-medium">
                      {tasks.filter(t => t.status === "NOT_STARTED").length}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-400">Blocked</span>
                    <span className="text-red-400 font-medium">
                      {tasks.filter(t => t.status === "BLOCKED").length}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Upcoming Events */}
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-lg font-semibold text-white">Upcoming</CardTitle>
              <Link to={createPageUrl("Calendar")}>
                <Button variant="ghost" size="sm" className="text-amber-500 hover:text-amber-400 hover:bg-amber-500/10">
                  <Calendar className="h-4 w-4" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {upcomingEvents.length === 0 ? (
                <div className="text-center py-6">
                  <Calendar className="h-10 w-10 text-zinc-700 mx-auto mb-2" />
                  <p className="text-sm text-zinc-500">No upcoming events</p>
                </div>
              ) : (
                upcomingEvents.map((event) => (
                  <div
                    key={event.id}
                    className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-800"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <Badge className={cn("text-xs", getEventTypeColor(event.type))}>
                        {event.type?.replace("_", " ")}
                      </Badge>
                      <span className="text-xs text-zinc-500">
                        {getEventDateLabel(event.start_datetime)}
                      </span>
                    </div>
                    <h4 className="font-medium text-white text-sm">{event.title}</h4>
                    {event.location && (
                      <p className="text-xs text-zinc-500 mt-1">{event.location}</p>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card className="bg-gradient-to-br from-amber-500/10 to-amber-600/5 border-amber-500/20">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-amber-500" />
                AI Tools
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link to={createPageUrl("BrandTools")}>
                <Button
                  variant="outline"
                  className="w-full justify-start border-amber-500/30 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300"
                >
                  Generate Brand Profile
                </Button>
              </Link>
              <Link to={createPageUrl("BrandTools") + "?tab=content"}>
                <Button
                  variant="outline"
                  className="w-full justify-start border-amber-500/30 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300"
                >
                  Content Ideas
                </Button>
              </Link>
              <Link to={createPageUrl("BrandTools") + "?tab=captions"}>
                <Button
                  variant="outline"
                  className="w-full justify-start border-amber-500/30 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300"
                >
                  Caption Generator
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Artists Quick View */}
          {isAdmin && artists.length > 0 && (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-semibold text-white">Artists</CardTitle>
                <Link to={createPageUrl("Artists")}>
                  <Button variant="ghost" size="sm" className="text-amber-500 hover:text-amber-400 hover:bg-amber-500/10">
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {artists.slice(0, 4).map((artist) => (
                  <Link
                    key={artist.id}
                    to={createPageUrl("ArtistDetail") + `?id=${artist.id}`}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-zinc-800/50 transition-colors"
                  >
                    <Avatar className="h-10 w-10 border border-zinc-700">
                      <AvatarImage src={artist.profile_image} />
                      <AvatarFallback className="bg-zinc-800 text-amber-500">
                        {artist.stage_name?.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-white truncate">{artist.stage_name}</p>
                      <p className="text-xs text-zinc-500">{artist.primary_genre}</p>
                    </div>
                    <Badge className={cn(
                      "text-xs",
                      artist.status === "active" ? "bg-green-500/20 text-green-400" : "bg-zinc-500/20 text-zinc-400"
                    )}>
                      {artist.status}
                    </Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}