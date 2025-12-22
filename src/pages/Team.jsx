import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAppContext } from "@/components/contexts/AppContext";
import { usePermissions } from "@/components/contexts/PermissionsContext";
import { toast } from "sonner";
import {
  Plus,
  Search,
  Users,
  MoreVertical,
  Edit,
  Trash2,
  Mail,
  Phone,
  Music,
  Clock,
  RefreshCw,
  X,
  Building2,
  Key,
  Copy,
  Send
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
  const { 
    isOwner, 
    isAdmin, 
    canInviteUsers, 
    isBandManager, 
    canAccessBand, 
    getAccessibleBandIds,
    getManagedBandIds,
    loading: permissionsLoading
  } = usePermissions();
  
  const [search, setSearch] = useState("");
  const [artistFilter, setArtistFilter] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [isOrgInviteOpen, setIsOrgInviteOpen] = useState(false);
  const [orgInviteEmail, setOrgInviteEmail] = useState("");
  const [orgInviteRole, setOrgInviteRole] = useState("Member");
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    artist_id: "",
    instrument_role: "",
    notes: "",
    band_role: "Member"
  });

  const queryClient = useQueryClient();

  const { data: artists = [], isLoading: isLoadingArtists } = useQuery({
    queryKey: ["artists", getAccessibleBandIds()],
    queryFn: async () => {
      const allArtists = await base44.entities.Artist.list();
      const accessibleBandIds = getAccessibleBandIds();
      if (accessibleBandIds === "all") return allArtists;
      if (!Array.isArray(accessibleBandIds)) return [];
      return allArtists.filter(a => a.id && accessibleBandIds.includes(a.id));
    },
    enabled: !permissionsLoading && !!user,
  });

  const { data: bandMembers = [], isLoading: isLoadingBandMembers } = useQuery({
    queryKey: ["bandMembers", getAccessibleBandIds()],
    queryFn: async () => {
      const allBandMembers = await base44.entities.BandMembership.list();
      const accessibleBandIds = getAccessibleBandIds();
      if (accessibleBandIds === "all") return allBandMembers;
      if (!Array.isArray(accessibleBandIds)) return [];
      return allBandMembers.filter(bm => bm.band_id && accessibleBandIds.includes(bm.band_id));
    },
    enabled: !permissionsLoading && !!user,
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ["users"],
    queryFn: () => base44.entities.User.list(),
    enabled: !permissionsLoading && (isAdmin || isOwner),
  });

  const { data: pendingInvites = [], isLoading: isLoadingInvites } = useQuery({
    queryKey: ["pendingInvites", getManagedBandIds()],
    queryFn: async () => {
      const allInvites = await base44.entities.Invite.list("-created_date");
      const managedBandIds = getManagedBandIds();
      const filtered = allInvites.filter(inv => inv.status === 'pending' || inv.status === 'email_sent' || inv.status === 'email_failed');
      if (isAdmin) return filtered;
      if (!Array.isArray(managedBandIds)) return [];
      return filtered.filter(inv => inv.artist_id && managedBandIds.includes(inv.artist_id));
    },
    enabled: !permissionsLoading && canInviteUsers && !!user,
  });

  const { data: orgMembership } = useQuery({
    queryKey: ["orgMembership", user?.id],
    queryFn: async () => {
      const memberships = await base44.entities.OrganizationMembership.filter({
        user_id: user.id,
        status: "active"
      });
      return memberships[0];
    },
    enabled: !!user,
  });

  const isLoading = permissionsLoading || isLoadingArtists || isLoadingBandMembers || (canInviteUsers && isLoadingInvites);

  const inviteMutation = useMutation({
    mutationFn: (data) => {
      return base44.functions.invoke('inviteBandMemberRBAC', {
        email: data.email,
        bandId: data.artist_id,
        instrumentRole: data.instrument_role,
        name: data.name,
        bandRole: (isAdmin || isOwner) ? data.band_role : 'Member'
      });
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["bandMembers"] });
      queryClient.invalidateQueries({ queryKey: ["pendingInvites"] });
      setIsCreateOpen(false);
      resetForm();
      toast.success(response.data.message || 'Member added and invitation sent successfully');
    },
    onError: (error) => {
      toast.error("Failed to add member: " + (error.message || error.response?.data?.error || 'Unknown error'));
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.BandMembership.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bandMembers"] });
      setEditingMember(null);
      resetForm();
      toast.success('Member updated successfully');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.BandMembership.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bandMembers"] });
      toast.success('Member removed successfully');
    },
  });

  const resendInviteMutation = useMutation({
    mutationFn: (inviteId) => base44.functions.invoke('resendInvite', { inviteId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pendingInvites"] });
      toast.success('Invitation resent successfully!');
    },
    onError: (error) => {
      toast.error("Failed to resend invitation: " + (error.message || error.response?.data?.error || 'Unknown error'));
    }
  });

  const cancelInviteMutation = useMutation({
    mutationFn: (inviteId) => base44.entities.Invite.delete(inviteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pendingInvites"] });
      queryClient.invalidateQueries({ queryKey: ["bandMembers"] });
    },
  });

  const generateOrgInviteMutation = useMutation({
    mutationFn: (data) => base44.functions.invoke('generateOrganizationInvite', data),
    onSuccess: (response) => {
      if (response.data.success) {
        setGeneratedInviteUrl(response.data.invite_url);
        toast.success('Organization invite created successfully!');
      }
    },
    onError: (error) => {
      toast.error("Failed to generate invite: " + (error.message || 'Unknown error'));
    }
  });

  useEffect(() => {
    if (artists.length > 0 && !formData.artist_id) {
      setFormData(prev => ({ ...prev, artist_id: artists[0].id }));
    }
  }, [artists]);



  const resetForm = () => {
    const defaultArtist = artists.find(a => (isAdmin || isOwner || isBandManager(a.id)));
    setFormData({
      name: "",
      email: "",
      phone: "",
      artist_id: defaultArtist?.id || "",
      instrument_role: "",
      notes: "",
      band_role: "Member"
    });
  };

  const handleEdit = (member) => {
    setFormData({
      name: member.name || "",
      email: member.email || "",
      phone: member.phone || "",
      artist_id: member.band_id || "",
      instrument_role: member.instrument_role || "",
      notes: member.notes || "",
      band_role: member.band_role || "Member"
    });
    setEditingMember(member);
  };

  const handleSubmit = () => {
    if (editingMember) {
      updateMutation.mutate({ id: editingMember.id, data: { ...formData, band_id: formData.artist_id } });
    } else {
      inviteMutation.mutate({ ...formData });
    }
  };

  const handleGenerateOrgInvite = () => {
    if (!orgInviteEmail) {
      toast.error("Please enter an email address");
      return;
    }
    if (!orgMembership?.organization_id) {
      toast.error("Organization not found");
      return;
    }
    generateOrgInviteMutation.mutate({
      organization_id: orgMembership.organization_id,
      email: orgInviteEmail,
      org_role: orgInviteRole
    });
  };

  const copyInviteUrl = () => {
    navigator.clipboard.writeText(generatedInviteUrl);
    toast.success("Invite link copied to clipboard!");
  };

  const filteredMembers = bandMembers.filter((member) => {
    if (!member.band_id) return false;
    if (!isAdmin && !isOwner && !canAccessBand(member.band_id)) return false;
    const matchesSearch = member.name?.toLowerCase().includes(search.toLowerCase()) ||
      member.instrument_role?.toLowerCase().includes(search.toLowerCase());
    const matchesArtist = artistFilter === "all" || member.band_id === artistFilter;
    return matchesSearch && matchesArtist;
  });

  // Group members by artist
  const membersByArtist = artists.reduce((acc, artist) => {
    if (artist.id && canAccessBand(artist.id)) {
      acc[artist.id] = bandMembers.filter(m => m.band_id === artist.id);
    }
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
        <div className="flex gap-2">
          {(isOwner || isAdmin) && (
            <Button
              onClick={() => setIsOrgInviteOpen(true)}
              variant="outline"
              className="border-zinc-700 text-zinc-400 hover:text-white hover:bg-zinc-800"
            >
              <Building2 className="h-4 w-4 mr-2" />
              Invite to Organization
            </Button>
          )}
          {(isAdmin || isOwner || canInviteUsers) && (
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="bg-gradient-to-r from-[#D4AF37] to-[#C9A66C] hover:from-[#C9A66C] hover:to-[#D4AF37] text-black font-semibold"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Band Member
            </Button>
          )}
        </div>
      </div>

      {/* Pending Invitations */}
      {canInviteUsers && pendingInvites.length > 0 && (
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-white flex items-center gap-2">
                <Clock className="h-5 w-5 text-amber-500" />
                Pending Invitations
              </CardTitle>
              <Badge variant="outline" className="border-amber-500 text-amber-400">
                {pendingInvites.length} pending
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingInvites.map((invite) => {
                const artist = artists.find(a => a.id === invite.artist_id);
                const isExpired = invite.expires_at && new Date(invite.expires_at) < new Date();
                
                return (
                  <div
                    key={invite.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-zinc-800/50 border border-zinc-800"
                  >
                    <div className="flex items-center gap-3 flex-1">
                      <div className="p-2 rounded-lg bg-amber-500/20">
                        <Mail className="h-4 w-4 text-amber-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-white truncate">{invite.email}</p>
                        <div className="flex items-center gap-2 text-xs text-zinc-500">
                          <span>{artist?.stage_name}</span>
                          <span>•</span>
                          <span>{invite.role}</span>
                          {isExpired && (
                            <>
                              <span>•</span>
                              <span className="text-red-400">Expired</span>
                            </>
                          )}
                          {invite.status === 'email_failed' && (
                            <>
                              <span>•</span>
                              <span className="text-red-400">Email failed</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => resendInviteMutation.mutate(invite.id)}
                        disabled={resendInviteMutation.isPending || isExpired}
                        className="border-zinc-700 text-zinc-400 hover:text-white"
                      >
                        <RefreshCw className="h-3 w-3 mr-1" />
                        {isExpired ? 'Expired' : 'Resend'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => cancelInviteMutation.mutate(invite.id)}
                        className="text-zinc-500 hover:text-red-400"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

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
                  {search ? "Try adjusting your search" : (isAdmin || isOwner || canInviteUsers) ? "Start by adding band members" : "No members found"}
                </p>
                {(isAdmin || isOwner || canInviteUsers) && (
                  <Button
                    onClick={() => setIsCreateOpen(true)}
                    className="bg-amber-500 hover:bg-amber-600 text-black"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Member
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMembers.map((member) => {
                const artist = artists.find(a => a.id === member.band_id);
                const memberUser = allUsers.find(u => u.id === member.user_id);
                const canEditMember = (isAdmin || isOwner) || (isBandManager(member.band_id) && member.band_role === "Member");
                return (
                  <Card
                    key={member.id}
                    className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 transition-all"
                  >
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-4">
                          <Avatar className="h-12 w-12 border border-zinc-700">
                            <AvatarImage src={member.profile_image || memberUser?.profile_image} />
                            <AvatarFallback className="bg-zinc-800 text-amber-500">
                              {member.name?.charAt(0) || member.email?.charAt(0)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <h3 className="font-bold text-white">{member.name}</h3>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge className={cn(getRoleColor(member.instrument_role))}>
                                {member.instrument_role}
                              </Badge>
                              {(member.band_role && member.band_role !== "Member") && (
                                <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">
                                  {member.band_role}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                        {canEditMember && (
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
                        )}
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
            if (!(isAdmin || isOwner || canAccessBand(artist.id))) return null;
            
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
                      {members.map((member) => {
                        const canEditMember = (isAdmin || isOwner) || (isBandManager(member.band_id) && member.band_role === "Member");
                        const memberUser = allUsers.find(u => u.id === member.user_id);
                        
                        return (
                          <div
                            key={member.id}
                            className="flex items-center gap-3 p-3 rounded-lg bg-zinc-800/50 border border-zinc-800"
                          >
                            <Avatar className="h-10 w-10 border border-zinc-700">
                              <AvatarImage src={member.profile_image || memberUser?.profile_image} />
                              <AvatarFallback className="bg-zinc-800 text-amber-500 text-sm">
                                {member.name?.charAt(0) || member.email?.charAt(0)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-white truncate">{member.name}</p>
                              <p className="text-xs text-zinc-500">{member.instrument_role}</p>
                              {(member.band_role && member.band_role !== "Member") && (
                                <Badge className="mt-1 text-xs bg-blue-500/20 text-blue-400 border-blue-500/30">
                                  {member.band_role}
                                </Badge>
                              )}
                            </div>
                            {canEditMember && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEdit(member)}
                                className="text-zinc-500 hover:text-white shrink-0"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        );
                      })}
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
            <DialogTitle>{editingMember ? "Edit Member" : "Invite Band Member"}</DialogTitle>
            <p className="text-sm text-zinc-500">Member will be added immediately and invited via email</p>
            </DialogHeader>
            <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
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
                  {artists.filter(artist => (isAdmin || isOwner || isBandManager(artist.id))).map((artist) => (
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
            {(isAdmin || isOwner) && (
              <div className="space-y-2">
                <Label className="text-zinc-400">Band Role</Label>
                <Select
                  value={formData.band_role || "Member"}
                  onValueChange={(value) => setFormData({ ...formData, band_role: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="Member" className="text-zinc-300">Member</SelectItem>
                    <SelectItem value="Manager" className="text-zinc-300">Manager</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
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
              {editingMember ? "Save Changes" : (inviteMutation.isPending ? "Adding & Sending Invite..." : "Add & Invite Member")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Organization Invite Dialog */}
      <Dialog open={isOrgInviteOpen} onOpenChange={(open) => {
        if (!open) {
          setIsOrgInviteOpen(false);
          setOrgInviteEmail("");
          setOrgInviteRole("Member");
          setGeneratedInviteUrl("");
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#D4AF37]" />
              Invite to Organization
            </DialogTitle>
            <p className="text-sm text-zinc-500">Send an invitation to join your organization</p>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {!generatedInviteUrl ? (
              <>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Email Address *</Label>
                  <Input
                    type="email"
                    value={orgInviteEmail}
                    onChange={(e) => setOrgInviteEmail(e.target.value)}
                    placeholder="colleague@example.com"
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Organization Role</Label>
                  <Select value={orgInviteRole} onValueChange={setOrgInviteRole}>
                    <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-800 border-zinc-700">
                      <SelectItem value="Member" className="text-zinc-300">Member</SelectItem>
                      {isOwner && (
                        <>
                          <SelectItem value="Manager" className="text-zinc-300">Manager</SelectItem>
                          <SelectItem value="Admin" className="text-zinc-300">Admin</SelectItem>
                        </>
                      )}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-zinc-500">
                    {orgInviteRole === "Member" && "Can view and collaborate on projects"}
                    {orgInviteRole === "Manager" && "Can manage bands and invite members"}
                    {orgInviteRole === "Admin" && "Full access to organization settings"}
                  </p>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
                  <div className="flex items-start gap-2">
                    <Mail className="h-5 w-5 text-green-400 mt-0.5" />
                    <div>
                      <p className="text-sm text-green-400 font-medium">Invitation Sent!</p>
                      <p className="text-xs text-zinc-400 mt-1">
                        An email has been sent to {orgInviteEmail}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Invite Link</Label>
                  <div className="flex gap-2">
                    <Input
                      value={generatedInviteUrl}
                      readOnly
                      className="bg-zinc-800 border-zinc-700 text-white text-xs"
                    />
                    <Button
                      onClick={copyInviteUrl}
                      variant="outline"
                      size="icon"
                      className="border-zinc-700 text-zinc-400 hover:text-white shrink-0"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-zinc-500">
                    Share this link with the invitee if they didn't receive the email
                  </p>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            {!generatedInviteUrl ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => setIsOrgInviteOpen(false)}
                  className="border-zinc-700 text-zinc-400 hover:text-white"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleGenerateOrgInvite}
                  disabled={!orgInviteEmail || generateOrgInviteMutation.isPending}
                  className="bg-[#D4AF37] hover:bg-[#C9A66C] text-black"
                >
                  {generateOrgInviteMutation.isPending ? (
                    "Sending..."
                  ) : (
                    <>
                      <Send className="h-4 w-4 mr-2" />
                      Send Invitation
                    </>
                  )}
                </Button>
              </>
            ) : (
              <Button
                onClick={() => {
                  setIsOrgInviteOpen(false);
                  setOrgInviteEmail("");
                  setOrgInviteRole("Member");
                  setGeneratedInviteUrl("");
                }}
                className="w-full bg-[#D4AF37] hover:bg-[#C9A66C] text-black"
              >
                Done
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}