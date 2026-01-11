import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Mail, Phone, Music, MoreVertical, Edit, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

export default function MemberCard({ member, artist, user, memberUser, onEdit, onDelete, onViewDetails }) {
  return (
    <Card className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 transition-all group">
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div 
            className="flex items-center gap-4 flex-1 min-w-0 cursor-pointer"
            onClick={() => onViewDetails(member)}
          >
            <Avatar className="h-12 w-12 border border-zinc-700 shrink-0">
              <AvatarImage src={(member.user_id === user?.id ? user?.profile_image : member.profile_image) || memberUser?.profile_image} />
              <AvatarFallback className="bg-zinc-800 text-amber-500">
                {member.name?.charAt(0) || member.email?.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-white group-hover:text-amber-500 transition-colors truncate">
                {member.name}
              </h3>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <Badge className={cn("text-xs truncate max-w-[200px]", getRoleColor(member.instrument_role))}>
                  {member.instrument_role}
                </Badge>
                {member.role === "ArtistAdmin" && (
                  <Badge className="text-xs bg-blue-500/20 text-blue-400 border-blue-500/30">
                    Admin
                  </Badge>
                )}
              </div>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-white shrink-0">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="bg-zinc-900 border-zinc-800">
              <DropdownMenuItem
                onClick={() => onEdit(member)}
                className="text-zinc-300 hover:text-white hover:bg-zinc-800"
              >
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onDelete(member.id)}
                className="text-red-400 hover:text-red-300 hover:bg-zinc-800"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {artist && (
          <div className="flex items-center gap-2 mb-3 text-sm text-zinc-500 min-w-0">
            <Music className="h-3 w-3 shrink-0" />
            <span className="truncate">{artist.stage_name}</span>
          </div>
        )}

        <div className="space-y-2 text-sm">
          {member.email && (
            <div className="flex items-center gap-2 text-zinc-400">
              <Mail className="h-3 w-3 shrink-0" />
              <span className="truncate">{member.email}</span>
            </div>
          )}
          {member.phone && (
            <div className="flex items-center gap-2 text-zinc-400">
              <Phone className="h-3 w-3 shrink-0" />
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
}