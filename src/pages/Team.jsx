import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAppContext } from "@/components/contexts/AppContext";
import { toast } from "sonner";
import { Plus, Search, Users, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import MemberCard from "@/components/team/MemberCard";
import MemberForm from "@/components/team/MemberForm";
import PendingInvites from "@/components/team/PendingInvites";
import MemberDetailsDialog from "@/components/team/MemberDetailsDialog";

export default function Team() {
  const { user } = useAppContext();
  const [search, setSearch] = useState("");
  const [artistFilter, setArtistFilter] = useState("all");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [viewingMember, setViewingMember] = useState(null);

  const queryClient = useQueryClient();

  const { data: artists = [], isLoading: isLoadingArtists } = useQuery({
    queryKey: ["artists"],
    queryFn: () => base44.entities.Artist.list(),
    enabled: !!user,
  });

  const { data: artistMembers = [], isLoading: isLoadingMembers } = useQuery({
    queryKey: ["artistMembers"],
    queryFn: async () => {
      const members = await base44.entities.ArtistMembership.list();
      return members.filter(m => m.status !== "removed");
    },
    enabled: !!user,
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ["users"],
    queryFn: () => base44.entities.User.list(),
    enabled: !!user,
  });

  const { data: pendingInvites = [], isLoading: isLoadingInvites } = useQuery({
    queryKey: ["pendingInvites"],
    queryFn: async () => {
      const allInvites = await base44.entities.Invite.list("-created_date");
      return allInvites.filter(inv => 
        inv.status === 'pending' || inv.status === 'email_sent' || inv.status === 'email_failed'
      );
    },
    enabled: !!user,
  });

  const isLoading = isLoadingArtists || isLoadingMembers || isLoadingInvites;

  const inviteMutation = useMutation({
    mutationFn: (data) => {
      return base44.functions.invoke('inviteArtistMember', {
        email: data.email,
        artistId: data.artist_id,
        instrumentRole: data.instrument_role,
        name: data.name,
        role: data.role
      });
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["artistMembers"] });
      queryClient.invalidateQueries({ queryKey: ["pendingInvites"] });
      setIsFormOpen(false);
      setEditingMember(null);
      toast.success(response.data.message || 'Member invited successfully');
    },
    onError: (error) => {
      toast.error(error.response?.data?.error || error.message || 'Failed to invite member');
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.ArtistMembership.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["artistMembers"] });
      setIsFormOpen(false);
      setEditingMember(null);
      toast.success('Member updated successfully');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.ArtistMembership.update(id, { status: "removed" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["artistMembers"] });
      toast.success('Member removed successfully');
    },
  });

  const cancelInviteMutation = useMutation({
    mutationFn: (inviteId) => base44.entities.Invite.delete(inviteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pendingInvites"] });
      queryClient.invalidateQueries({ queryKey: ["artistMembers"] });
      toast.success('Invitation cancelled');
    }
  });

  const resendInviteMutation = useMutation({
    mutationFn: (invite) => {
      return base44.functions.invoke('inviteArtistMember', {
        email: invite.invited_email || invite.email,
        artistId: invite.artist_id,
        instrumentRole: invite.instrument_role || 'Member',
        name: invite.name || invite.invited_email || invite.email,
        role: invite.role_to_assign || invite.role || 'ArtistMember'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pendingInvites"] });
      toast.success('Invitation resent successfully');
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to resend invitation');
    }
  });

  const handleEdit = (member) => {
    setEditingMember(member);
    setIsFormOpen(true);
  };

  const handleFormSubmit = (data) => {
    if (editingMember) {
      updateMutation.mutate({ id: editingMember.id, data });
    } else {
      inviteMutation.mutate(data);
    }
  };

  const filteredMembers = artistMembers.filter((member) => {
    if (!member.artist_id) return false;
    const matchesSearch = member.name?.toLowerCase().includes(search.toLowerCase()) ||
      member.instrument_role?.toLowerCase().includes(search.toLowerCase());
    const matchesArtist = artistFilter === "all" || member.artist_id === artistFilter;
    return matchesSearch && matchesArtist;
  });

  const membersByArtist = artists.reduce((acc, artist) => {
    if (artist.id) {
      acc[artist.id] = artistMembers.filter(m => m.artist_id === artist.id);
    }
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Team</h1>
          <p className="text-zinc-500 mt-1">Manage band members & collaborators</p>
        </div>
        {artists.length > 0 && (
          <Button
            onClick={() => {
              setEditingMember(null);
              setIsFormOpen(true);
            }}
            className="bg-gradient-to-r from-[#D4AF37] to-[#C9A66C] hover:from-[#C9A66C] hover:to-[#D4AF37] text-black font-semibold"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Member
          </Button>
        )}
      </div>

      {/* Pending Invites */}
      <PendingInvites 
        invites={pendingInvites}
        artists={artists}
        onResend={resendInviteMutation.mutate}
        onCancel={cancelInviteMutation.mutate}
        isResending={resendInviteMutation.isPending}
      />

      {/* Search & Filter */}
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

      {/* Members List */}
      <Tabs defaultValue="grid">
        <TabsList className="bg-zinc-900 border border-zinc-800 p-1">
          <TabsTrigger value="grid" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            All Members ({filteredMembers.length})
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
                  {search ? "Try adjusting your search" : "Start by adding members"}
                </p>
                {artists.length > 0 && (
                  <Button
                    onClick={() => setIsFormOpen(true)}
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
                const artist = artists.find(a => a.id === member.artist_id);
                const memberUser = allUsers.find(u => u.id === member.user_id);
                return (
                  <MemberCard
                    key={member.id}
                    member={member}
                    artist={artist}
                    user={user}
                    memberUser={memberUser}
                    onEdit={handleEdit}
                    onDelete={deleteMutation.mutate}
                    onViewDetails={setViewingMember}
                  />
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
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center text-black font-bold text-xl">
                        {artist.stage_name?.charAt(0)}
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-white">{artist.stage_name}</h3>
                        <p className="text-sm text-zinc-500">{members.length} members</p>
                      </div>
                    </div>
                  </div>
                  {members.length === 0 ? (
                    <p className="text-zinc-500 text-sm py-8 text-center">No band members added yet</p>
                  ) : (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {members.map((member) => {
                        const memberUser = allUsers.find(u => u.id === member.user_id);
                        return (
                          <MemberCard
                            key={member.id}
                            member={member}
                            artist={null}
                            user={user}
                            memberUser={memberUser}
                            onEdit={handleEdit}
                            onDelete={deleteMutation.mutate}
                            onViewDetails={setViewingMember}
                          />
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

      {/* Add/Edit Member Dialog */}
      <Dialog open={isFormOpen} onOpenChange={(open) => {
        if (!open) {
          setIsFormOpen(false);
          setEditingMember(null);
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingMember ? "Edit Member" : "Invite Band Member"}</DialogTitle>
            <DialogDescription className="text-zinc-500">
              {editingMember 
                ? "Update member information and permissions" 
                : "Member will be added immediately and invited via email"}
            </DialogDescription>
          </DialogHeader>
          <MemberForm
            artists={artists}
            initialData={editingMember}
            isEditing={!!editingMember}
            onSubmit={handleFormSubmit}
            isPending={inviteMutation.isPending || updateMutation.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Member Details Dialog */}
      <MemberDetailsDialog
        member={viewingMember}
        artist={artists.find(a => a.id === viewingMember?.artist_id)}
        user={user}
        memberUser={allUsers.find(u => u.id === viewingMember?.user_id)}
        open={!!viewingMember}
        onOpenChange={(open) => !open && setViewingMember(null)}
        onEdit={handleEdit}
      />
    </div>
  );
}