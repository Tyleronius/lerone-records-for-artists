import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Mail, Phone, Music, Calendar, Edit } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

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

export default function MemberDetailsDialog({ member, artist, user, memberUser, open, onOpenChange, onEdit }) {
  if (!member) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg">
        <DialogHeader>
          <DialogTitle className="sr-only">Member Details</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          {/* Header */}
          <div className="flex items-start gap-4">
            <Avatar className="h-16 w-16 border-2 border-zinc-700">
              <AvatarImage src={(member.user_id === user?.id ? user?.profile_image : member.profile_image) || memberUser?.profile_image} />
              <AvatarFallback className="bg-zinc-800 text-amber-500 text-xl">
                {member.name?.charAt(0) || member.email?.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-white mb-2">{member.name}</h2>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className={cn("text-sm", getRoleColor(member.instrument_role))}>
                  {member.instrument_role}
                </Badge>
                {member.role === "ArtistAdmin" && (
                  <Badge className="text-sm bg-blue-500/20 text-blue-400 border-blue-500/30">
                    Admin
                  </Badge>
                )}
              </div>
            </div>
            <Button
              onClick={() => {
                onEdit(member);
                onOpenChange(false);
              }}
              size="sm"
              variant="outline"
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              <Edit className="h-4 w-4 mr-2" />
              Edit
            </Button>
          </div>

          {/* Info Grid */}
          <div className="space-y-4 pt-4 border-t border-zinc-800">
            {artist && (
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-zinc-800">
                  <Music className="h-4 w-4 text-amber-500" />
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Artist / Band</p>
                  <p className="text-white font-medium">{artist.stage_name}</p>
                </div>
              </div>
            )}

            {member.email && (
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-lg bg-zinc-800 shrink-0">
                  <Mail className="h-4 w-4 text-amber-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-zinc-500">Email</p>
                  <p className="text-white font-medium truncate break-all">{member.email}</p>
                </div>
              </div>
            )}

            {member.phone && (
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-zinc-800">
                  <Phone className="h-4 w-4 text-amber-500" />
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Phone</p>
                  <p className="text-white font-medium">{member.phone}</p>
                </div>
              </div>
            )}

            {member.created_date && (
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-zinc-800">
                  <Calendar className="h-4 w-4 text-amber-500" />
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Member Since</p>
                  <p className="text-white font-medium">
                    {format(new Date(member.created_date), "MMMM d, yyyy")}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Notes */}
          {member.notes && (
            <div className="pt-4 border-t border-zinc-800">
              <p className="text-xs text-zinc-500 mb-2">Notes</p>
              <p className="text-zinc-300 text-sm leading-relaxed">{member.notes}</p>
            </div>
          )}

          {/* Role Description */}
          <div className="pt-4 border-t border-zinc-800">
            <p className="text-xs text-zinc-500 mb-2">Permission Level</p>
            <div className="p-3 rounded-lg bg-zinc-800/50">
              <p className="text-white font-medium mb-1">
                {member.role === "ArtistAdmin" ? "Admin" : "Member"}
              </p>
              <p className="text-xs text-zinc-400">
                {member.role === "ArtistAdmin" 
                  ? "Full management access including member management and project control"
                  : "Can view and edit projects, upload files, and collaborate with the team"
                }
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}