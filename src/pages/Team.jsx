import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAppContext } from "@/components/contexts/AppContext";
import {
  Plus,
  Search,
  Users,
  MoreVertical,
  Edit,
  Trash2,
  Mail,
  Phone,
  Music
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export default function Team() {
  const { user } = useAppContext();
  const [search, setSearch] = useState("");
  const [artistFilter, setArtistFilter] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    artist_id: "",
    instrument_role: "",
    notes: ""
  });

  const queryClient = useQueryClient();

  const { data: bandMembers = [], isLoading } = useQuery({
    queryKey: ["bandMembers"],
    queryFn: () => base44.entities.BandMember.list(),
  });

  const { data: artists = [] } = useQuery({
    queryKey: ["artists"],
    queryFn: () => base44.entities.Artist.list(),
  });

  const { data: users = [] } = useQuery({
    queryKey: ["users"],
    queryFn: () => base44.entities.User.list(),
  });

  const inviteMutation = useMutation({
    mutationFn: (data) => base44.functions.invoke('sendBandMemberInvite', data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["bandMembers"] });
      setIsCreateOpen(false);
      resetForm();
      if (response.data.inviteSent) {
        alert(response.data.message);
      } else {
        alert(response.data.message + "\n\nInvite Link:\n" + response.data.inviteLink);
      }
    },
    onError: (error) => {
      alert("Failed to send invite: " + (error.response?.data?.error || error.message));
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.BandMember.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bandMembers"] });
      setEditingMember(null);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.BandMember.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bandMembers"] });
    },
  });

  useEffect(() => {
    if (artists.length > 0 && !formData.artist_id) {
      setFormData(prev => ({ ...prev, artist_id: artists[0].id }));
    }
  }, [artists]);

  // Auto-add band member from invite URL parameters
  useEffect(() => {
    if (!user || bandMembers.length === 0) return;
    
    const urlParams = new URLSearchParams(window.location.search);
    const inviteEmail = urlParams.get('inviteEmail');
    const inviteArtistId = urlParams.get('inviteArtistId');
    const inviteName = urlParams.get('inviteName');
    const inviteRole = urlParams.get('inviteRole');

    if (inviteEmail && inviteArtistId && inviteName && inviteRole) {
      // Check if already a member
      const alreadyMember = bandMembers.some(bm => 
        bm.user_id === user.id && bm.artist_id === inviteArtistId
      );
      
      if (!alreadyMember) {
        inviteMutation.mutate({
          email: user.email,
          artist_id: inviteArtistId,
          name: user.full_name || user.email,
          instrument_role: inviteRole
        }, {
          onSuccess: () => {
            // Clear URL params
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        });
      } else {
        // Clear params if already member
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, [user, bandMembers]);

  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      phone: "",
      artist_id: artists[0]?.id || "",
      instrument_role: "",
      notes: ""
    });
  };

  const handleEdit = (member) => {
    setFormData({
      name: member.name || "",
      email: member.email || "",
      phone: member.phone || "",
      artist_id: member.artist_id || "",
      instrument_role: member.instrument_role || "",
      notes: member.notes || ""
    });
    setEditingMember(member);
  };

  const handleSubmit = () => {
    if (editingMember) {
      updateMutation.mutate({ id: editingMember.id, data: formData });
    } else {
      inviteMutation.mutate(formData);
    }
  };

  const filteredMembers = bandMembers.filter((member) => {
    const matchesSearch = member.name?.toLowerCase().includes(search.toLowerCase()) ||
      member.instrument_role?.toLowerCase().includes(search.toLowerCase());
    const matchesArtist = artistFilter === "all" || member.artist_id === artistFilter;
    return matchesSearch && matchesArtist;
  });

  // Group members by artist
  const membersByArtist = artists.reduce((acc, artist) => {
    acc[artist.id] = bandMembers.filter(m => m.artist_id === artist.id);
    return acc;
  }, {});

  const getRoleColor = (role) => {
    const colors = {
      "Vocals": "bg-pink-500/20 text-pink-400 border-pink-500/30",
      "Lead Vocals": "bg-pink-500/20 text-pink-400 border-pink-500/30",
      "Guitar": "bg-amber-500/20 text-amber-400 border-amber-500/30",
      "Bass": "bg-purple-500/20 text-purple-400 border-purple-500/30",
      "Drums": "bg-red-500/20 text-red-400 border-red-500/30",
      "Keys": "bg-blue-500/20 text-blue-400 border-blue-500/30",
      "Keyboard": "bg-blue-500/20 text-blue-400 border-blue-500/30",
      "Producer": "bg-green-500/20 text-green-400 border-green-500/30",
      "DJ": "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
    };
    return colors[role] || "bg-zinc-500/20 text-zinc-400 border-zinc-500/30";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Team</h1>
          <p className="text-zinc-500 mt-1">Manage band members & collaborators</p>
        </div>
        <Button
          onClick={() => setIsCreateOpen(true)}
          className="bg-gradient-to-r from-[#D4AF37] to-[#C9A66C] hover:from-[#C9A66C] hover:to-[#D4AF37] text-black font-semibold"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Member
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <Input
            placeholder="Search members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-500 focus:border-amber-500"
          />
        </div>
        <Select value={artistFilter} onValueChange={setArtistFilter}>
          <SelectTrigger className="w-full sm:w-48 bg-zinc-900 border-zinc-800 text-white">
            <SelectValue placeholder="Filter by artist" />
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
      </div>

      {/* Tabs View */}
      <Tabs defaultValue="grid">
        <TabsList className="bg-zinc-900 border border-zinc-800 p-1">
          <TabsTrigger value="grid" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            All Members
          </TabsTrigger>
          <TabsTrigger value="byArtist" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            By Artist
          </TabsTrigger>
        </TabsList>

        {/* Grid View */}
        <TabsContent value="grid" className="mt-6">
          {isLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="bg-zinc-900/50 border-zinc-800 animate-pulse">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-zinc-800" />
                      <div className="flex-1">
                        <div className="h-4 bg-zinc-800 rounded w-24 mb-2" />
                        <div className="h-3 bg-zinc-800 rounded w-16" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : filteredMembers.length === 0 ? (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <Users className="h-16 w-16 text-zinc-700 mb-4" />
                <h3 className="text-xl font-semibold text-white mb-2">No team members found</h3>
                <p className="text-zinc-500 text-center mb-6">
                  {search ? "Try adjusting your search" : "Start by adding band members"}
                </p>
                <Button
                  onClick={() => setIsCreateOpen(true)}
                  className="bg-amber-500 hover:bg-amber-600 text-black"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Member
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMembers.map((member) => {
                const artist = artists.find(a => a.id === member.artist_id);
                return (
                  <Card
                    key={member.id}
                    className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 transition-all"
                  >
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-4">
                          <Avatar className="h-12 w-12 border border-zinc-700">
                            <AvatarImage src={member.profile_image} />
                            <AvatarFallback className="bg-zinc-800 text-amber-500">
                              {member.name?.charAt(0)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <h3 className="font-bold text-white">{member.name}</h3>
                            <Badge className={cn("mt-1", getRoleColor(member.instrument_role))}>
                              {member.instrument_role}
                            </Badge>
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-white">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent className="bg-zinc-900 border-zinc-800">
                            <DropdownMenuItem
                              onClick={() => handleEdit(member)}
                              className="text-zinc-300 hover:text-white hover:bg-zinc-800"
                            >
                              <Edit className="h-4 w-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => deleteMutation.mutate(member.id)}
                              className="text-red-400 hover:text-red-300 hover:bg-zinc-800"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      {artist && (
                        <div className="flex items-center gap-2 mb-3 text-sm text-zinc-500">
                          <Music className="h-3 w-3" />
                          {artist.stage_name}
                        </div>
                      )}

                      <div className="space-y-2 text-sm">
                        {member.email && (
                          <div className="flex items-center gap-2 text-zinc-400">
                            <Mail className="h-3 w-3" />
                            <span className="truncate">{member.email}</span>
                          </div>
                        )}
                        {member.phone && (
                          <div className="flex items-center gap-2 text-zinc-400">
                            <Phone className="h-3 w-3" />
                            {member.phone}
                          </div>
                        )}
                      </div>

                      {member.notes && (
                        <p className="text-xs text-zinc-500 mt-3 line-clamp-2">{member.notes}</p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* By Artist View */}
        <TabsContent value="byArtist" className="mt-6 space-y-6">
          {artists.map((artist) => {
            const members = membersByArtist[artist.id] || [];
            if (artistFilter !== "all" && artist.id !== artistFilter) return null;
            
            return (
              <Card key={artist.id} className="bg-zinc-900/50 border-zinc-800">
                <CardHeader className="flex flex-row items-center gap-4 pb-4">
                  <Avatar className="h-12 w-12 border border-zinc-700">
                    <AvatarImage src={artist.profile_image} />
                    <AvatarFallback className="bg-zinc-800 text-amber-500">
                      {artist.stage_name?.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-white">{artist.stage_name}</CardTitle>
                    <p className="text-sm text-zinc-500">{members.length} members</p>
                  </div>
                </CardHeader>
                <CardContent>
                  {members.length === 0 ? (
                    <p className="text-zinc-500 text-sm py-4 text-center">No band members added yet</p>
                  ) : (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {members.map((member) => (
                        <div
                          key={member.id}
                          className="flex items-center gap-3 p-3 rounded-lg bg-zinc-800/50 border border-zinc-800"
                        >
                          <Avatar className="h-10 w-10 border border-zinc-700">
                            <AvatarFallback className="bg-zinc-800 text-amber-500 text-sm">
                              {member.name?.charAt(0)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-white truncate">{member.name}</p>
                            <p className="text-xs text-zinc-500">{member.instrument_role}</p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(member)}
                            className="text-zinc-500 hover:text-white shrink-0"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>
      </Tabs>

      {/* Create/Edit Dialog */}
      <Dialog open={isCreateOpen || !!editingMember} onOpenChange={(open) => {
        if (!open) {
          setIsCreateOpen(false);
          setEditingMember(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingMember ? "Edit Member" : "Add Band Member"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') })}
                  placeholder="Full name"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Role / Instrument *</Label>
                <Input
                  value={formData.instrument_role}
                  onChange={(e) => setFormData({ ...formData, instrument_role: e.target.value })}
                  placeholder="e.g., Guitar, Vocals"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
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
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Email {!editingMember && "*"}</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="email@example.com"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Phone</Label>
                <Input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+1 234 567 8900"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Notes</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional notes..."
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsCreateOpen(false);
                setEditingMember(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.name || !formData.artist_id || !formData.instrument_role || (!formData.email && !editingMember) || inviteMutation.isPending}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingMember ? "Save Changes" : (inviteMutation.isPending ? "Sending..." : "Invite Member")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}