import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Plus,
  Search,
  FolderOpen,
  MoreVertical,
  Edit,
  Trash2,
  Calendar,
  Filter,
  Music2,
  Mic,
  Radio,
  Video,
  Megaphone,
  LayoutGrid,
  List
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

const PROJECT_TYPES = ["SONG", "ALBUM", "GIG", "TOUR", "CAMPAIGN", "OTHER"];
const PROJECT_STATUSES = ["IDEA", "WRITING", "DEMO", "MIX", "MASTER", "RELEASED", "ARCHIVED"];
const PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

const typeIcons = {
  SONG: Music2,
  ALBUM: Radio,
  GIG: Mic,
  TOUR: Mic,
  CAMPAIGN: Megaphone,
  OTHER: FolderOpen,
};

export default function Projects() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [artistFilter, setArtistFilter] = useState("all");
  const [viewMode, setViewMode] = useState("grid");
  const [isCreateOpen, setIsCreateOpen] = useState(searchParams.get("new") === "true");
  const [editingProject, setEditingProject] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    type: "SONG",
    status: "IDEA",
    priority: "MEDIUM",
    description: "",
    artist_id: "",
    due_date: ""
  });

  const queryClient = useQueryClient();

  const [user, setUser] = useState(null);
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

      setPermissions({ isOrgAdmin, accessibleArtistIds, artistMemberships });
    } catch (e) {
      console.log("Not logged in");
    }
  };

  const isAdmin = permissions?.isOrgAdmin || false;
  const userArtistIds = permissions?.accessibleArtistIds === "all" ? [] : (permissions?.accessibleArtistIds || []);
  const isBandMember = isAdmin || (Array.isArray(userArtistIds) && userArtistIds.length > 0);

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ["projects", userArtistIds],
    queryFn: async () => {
      const allProjects = await base44.entities.Project.list("-created_date");
      if (isAdmin) return allProjects;
      if (!Array.isArray(userArtistIds)) return [];
      return allProjects.filter(p => userArtistIds.includes(p.artist_id));
    },
    enabled: !!user,
  });

  const { data: artists = [] } = useQuery({
    queryKey: ["artists", userArtistIds],
    queryFn: async () => {
      const allArtists = await base44.entities.Artist.list();
      if (isAdmin) return allArtists;
      if (!Array.isArray(userArtistIds)) return [];
      return allArtists.filter(a => userArtistIds.includes(a.id));
    },
    enabled: !!user,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks", userArtistIds],
    queryFn: async () => {
      const allTasks = await base44.entities.Task.list();
      if (isAdmin) return allTasks;
      if (!Array.isArray(userArtistIds)) return [];
      return allTasks.filter(t => userArtistIds.includes(t.artist_id));
    },
    enabled: !!user,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Project.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setIsCreateOpen(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Project.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setEditingProject(null);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Project.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  useEffect(() => {
    if (artists.length > 0 && !formData.artist_id) {
      setFormData(prev => ({ ...prev, artist_id: artists[0].id }));
    }
  }, [artists]);

  const resetForm = () => {
    setFormData({
      name: "",
      type: "SONG",
      status: "IDEA",
      priority: "MEDIUM",
      description: "",
      artist_id: artists[0]?.id || "",
      due_date: ""
    });
  };

  const handleEdit = (project) => {
    setFormData({
      name: project.name || "",
      type: project.type || "SONG",
      status: project.status || "IDEA",
      priority: project.priority || "MEDIUM",
      description: project.description || "",
      artist_id: project.artist_id || "",
      due_date: project.due_date || ""
    });
    setEditingProject(project);
  };

  const handleSubmit = () => {
    if (editingProject) {
      updateMutation.mutate({ id: editingProject.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const filteredProjects = projects.filter((project) => {
    const matchesSearch = project.name?.toLowerCase().includes(search.toLowerCase());
    const matchesType = typeFilter === "all" || project.type === typeFilter;
    const matchesStatus = statusFilter === "all" || project.status === statusFilter;
    const matchesArtist = artistFilter === "all" || project.artist_id === artistFilter;
    return matchesSearch && matchesType && matchesStatus && matchesArtist;
  });

  const getProjectStats = (projectId) => {
    const projectTasks = tasks.filter(t => t.project_id === projectId);
    const completed = projectTasks.filter(t => t.status === "DONE").length;
    return {
      total: projectTasks.length,
      completed,
      progress: projectTasks.length > 0 ? (completed / projectTasks.length) * 100 : 0
    };
  };

  const getStatusColor = (status) => {
    const colors = {
      IDEA: "bg-zinc-500/20 text-zinc-400 border-zinc-500/30",
      WRITING: "bg-blue-500/20 text-blue-400 border-blue-500/30",
      DEMO: "bg-purple-500/20 text-purple-400 border-purple-500/30",
      MIX: "bg-amber-500/20 text-amber-400 border-amber-500/30",
      MASTER: "bg-green-500/20 text-green-400 border-green-500/30",
      RELEASED: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
      ARCHIVED: "bg-zinc-600/20 text-zinc-500 border-zinc-600/30",
    };
    return colors[status] || colors.IDEA;
  };

  const getPriorityColor = (priority) => {
    const colors = {
      HIGH: "bg-red-500/20 text-red-400 border-red-500/30",
      MEDIUM: "bg-amber-500/20 text-amber-400 border-amber-500/30",
      LOW: "bg-green-500/20 text-green-400 border-green-500/30",
    };
    return colors[priority] || colors.MEDIUM;
  };

  const TypeIcon = ({ type }) => {
    const Icon = typeIcons[type] || FolderOpen;
    return <Icon className="h-4 w-4" />;
  };

  if (!isBandMember) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <FolderOpen className="h-16 w-16 text-zinc-700 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">Access Restricted</h2>
          <p className="text-zinc-500">You need to be assigned to an artist to view projects.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Projects</h1>
          <p className="text-zinc-500 mt-1">Manage songs, releases, shows & campaigns</p>
        </div>
        {isBandMember && (
          <Button
            onClick={() => setIsCreateOpen(true)}
            className="bg-gradient-to-r from-[#D4AF37] to-[#C9A66C] hover:from-[#C9A66C] hover:to-[#D4AF37] text-black font-semibold"
          >
            <Plus className="h-4 w-4 mr-2" />
            New Project
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <Input
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-500 focus:border-amber-500"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Select value={artistFilter} onValueChange={setArtistFilter}>
            <SelectTrigger className="w-40 bg-zinc-900 border-zinc-800 text-white">
              <SelectValue placeholder="Artist" />
            </SelectTrigger>
            <SelectContent className="bg-zinc-900 border-zinc-800">
              <SelectItem value="all" className="text-zinc-300">All Artists</SelectItem>
              {artists.map((artist) => (
                <SelectItem key={artist.id} value={artist.id} className="text-zinc-300">
                  {artist.stage_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-36 bg-zinc-900 border-zinc-800 text-white">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent className="bg-zinc-900 border-zinc-800">
              <SelectItem value="all" className="text-zinc-300">All Types</SelectItem>
              {PROJECT_TYPES.map((type) => (
                <SelectItem key={type} value={type} className="text-zinc-300">{type}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36 bg-zinc-900 border-zinc-800 text-white">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="bg-zinc-900 border-zinc-800">
              <SelectItem value="all" className="text-zinc-300">All Status</SelectItem>
              {PROJECT_STATUSES.map((status) => (
                <SelectItem key={status} value={status} className="text-zinc-300">{status}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex rounded-lg border border-zinc-800 overflow-hidden">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setViewMode("grid")}
              className={cn(
                "rounded-none h-10 w-10",
                viewMode === "grid" ? "bg-zinc-800 text-amber-500" : "text-zinc-500"
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setViewMode("list")}
              className={cn(
                "rounded-none h-10 w-10",
                viewMode === "list" ? "bg-zinc-800 text-amber-500" : "text-zinc-500"
              )}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Projects */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="bg-zinc-900/50 border-zinc-800 animate-pulse">
              <CardContent className="p-6">
                <div className="h-5 bg-zinc-800 rounded w-3/4 mb-3" />
                <div className="h-4 bg-zinc-800 rounded w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <FolderOpen className="h-16 w-16 text-zinc-700 mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No projects found</h3>
            <p className="text-zinc-500 text-center mb-6">
              {search ? "Try adjusting your filters" : "Create your first project to get started"}
            </p>
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              <Plus className="h-4 w-4 mr-2" />
              New Project
            </Button>
          </CardContent>
        </Card>
      ) : viewMode === "grid" ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project) => {
            const artist = artists.find(a => a.id === project.artist_id);
            const stats = getProjectStats(project.id);
            return (
              <Card
                key={project.id}
                className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 transition-all group"
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <Link
                      to={createPageUrl("ProjectDetail") + `?id=${project.id}`}
                      className="flex-1"
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <div className="p-2 rounded-lg bg-zinc-800">
                          <TypeIcon type={project.type} />
                        </div>
                        <Badge className={cn("text-xs", getStatusColor(project.status))}>
                          {project.status}
                        </Badge>
                      </div>
                      <h3 className="font-bold text-white text-lg group-hover:text-amber-500 transition-colors">
                        {project.name}
                      </h3>
                      <p className="text-sm text-zinc-500 mt-1">
                        {artist?.stage_name || "No artist"} • {project.type}
                      </p>
                    </Link>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-white">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="bg-zinc-900 border-zinc-800">
                        <DropdownMenuItem
                          onClick={() => handleEdit(project)}
                          className="text-zinc-300 hover:text-white hover:bg-zinc-800"
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => deleteMutation.mutate(project.id)}
                          className="text-red-400 hover:text-red-300 hover:bg-zinc-800"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {project.description && (
                    <p className="text-sm text-zinc-400 mb-4 line-clamp-2">{project.description}</p>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-zinc-500">Progress</span>
                      <span className="text-zinc-400">{stats.completed}/{stats.total} tasks</span>
                    </div>
                    <Progress value={stats.progress} className="h-1.5 bg-zinc-800" />
                  </div>

                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-zinc-800">
                    <Badge className={cn("text-xs", getPriorityColor(project.priority))}>
                      {project.priority}
                    </Badge>
                    {project.due_date && (
                      <div className="flex items-center gap-1 text-xs text-zinc-500">
                        <Calendar className="h-3 w-3" />
                        {format(new Date(project.due_date), "MMM d")}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="bg-zinc-900/50 border-zinc-800 overflow-hidden">
          <div className="divide-y divide-zinc-800">
            {filteredProjects.map((project) => {
              const artist = artists.find(a => a.id === project.artist_id);
              const stats = getProjectStats(project.id);
              return (
                <Link
                  key={project.id}
                  to={createPageUrl("ProjectDetail") + `?id=${project.id}`}
                  className="flex items-center gap-4 p-4 hover:bg-zinc-800/50 transition-colors"
                >
                  <div className="p-2 rounded-lg bg-zinc-800">
                    <TypeIcon type={project.type} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-white truncate">{project.name}</h3>
                    <p className="text-sm text-zinc-500">
                      {artist?.stage_name || "No artist"} • {project.type}
                    </p>
                  </div>
                  <Badge className={cn("text-xs hidden sm:flex", getStatusColor(project.status))}>
                    {project.status}
                  </Badge>
                  <div className="hidden md:flex items-center gap-2 w-32">
                    <Progress value={stats.progress} className="h-1.5 bg-zinc-800" />
                    <span className="text-xs text-zinc-500 w-12">{Math.round(stats.progress)}%</span>
                  </div>
                  {project.due_date && (
                    <div className="hidden lg:flex items-center gap-1 text-xs text-zinc-500">
                      <Calendar className="h-3 w-3" />
                      {format(new Date(project.due_date), "MMM d")}
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        </Card>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={isCreateOpen || !!editingProject} onOpenChange={(open) => {
        if (!open) {
          setIsCreateOpen(false);
          setEditingProject(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle>{editingProject ? "Edit Project" : "New Project"}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 overflow-y-auto px-1">
          <div className="space-y-4 py-2 md:py-4 pr-3">
            <div className="space-y-2">
              <Label className="text-zinc-400">Project Name *</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Summer Anthem, Fall Tour 2025"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Artist *</Label>
                <Select
                  value={formData.artist_id}
                  onValueChange={(value) => setFormData({ ...formData, artist_id: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue placeholder="Select artist" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {artists.map((artist) => (
                      <SelectItem key={artist.id} value={artist.id} className="text-zinc-300">
                        {artist.stage_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({ ...formData, type: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {PROJECT_TYPES.map((type) => (
                      <SelectItem key={type} value={type} className="text-zinc-300">{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {PROJECT_STATUSES.map((status) => (
                      <SelectItem key={status} value={status} className="text-zinc-300">{status}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Priority</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(value) => setFormData({ ...formData, priority: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p} className="text-zinc-300">{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Due Date</Label>
                <Input
                  type="date"
                  value={formData.due_date}
                  onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Project details..."
                className="bg-zinc-800 border-zinc-700 text-white min-h-24"
              />
            </div>
            </div>
            </ScrollArea>
            <DialogFooter className="flex-shrink-0 mt-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsCreateOpen(false);
                setEditingProject(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.name || !formData.artist_id || createMutation.isPending || updateMutation.isPending}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingProject ? "Save Changes" : "Create Project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}