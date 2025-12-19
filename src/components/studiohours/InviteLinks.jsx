import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Copy, Edit, Trash2, Link as LinkIcon, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import InviteLinkDialog from "./InviteLinkDialog";

export default function InviteLinks({ user }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingLink, setEditingLink] = useState(null);
  const queryClient = useQueryClient();

  const { data: links = [] } = useQuery({
    queryKey: ["booking-invite-links", user?.id],
    queryFn: () => base44.entities.BookingInviteLink.filter({ owner_user_id: user?.id }),
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.BookingInviteLink.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["booking-invite-links"] });
      toast.success("Invite link deleted");
    },
  });

  const copyLink = (token) => {
    const url = `${window.location.origin}/book/${token}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copied to clipboard");
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-white text-lg">Invite Links</CardTitle>
          <p className="text-sm text-zinc-500 mt-1">Share booking links with external clients</p>
        </div>
        <Button
          onClick={() => setIsDialogOpen(true)}
          className="bg-amber-500 hover:bg-amber-600 text-black"
          size="sm"
        >
          <Plus className="h-4 w-4 mr-2" />
          <span className="hidden sm:inline">New Link</span>
        </Button>
      </CardHeader>
      <CardContent>
        {links.length === 0 ? (
          <div className="text-center py-12">
            <LinkIcon className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500 mb-4">No invite links yet</p>
            <Button
              onClick={() => setIsDialogOpen(true)}
              variant="outline"
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Create Your First Link
            </Button>
          </div>
        ) : (
          <div className="grid gap-4">
            {links.map((link) => (
              <Card key={link.id} className="bg-zinc-800/50 border-zinc-700">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h3 className="font-semibold text-white">{link.label}</h3>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {link.active ? (
                          <Badge className="bg-green-500/20 text-green-400 text-xs">Active</Badge>
                        ) : (
                          <Badge className="bg-zinc-500/20 text-zinc-400 text-xs">Inactive</Badge>
                        )}
                        {link.max_uses && (
                          <Badge className="bg-blue-500/20 text-blue-400 text-xs">
                            {link.uses_count || 0}/{link.max_uses} uses
                          </Badge>
                        )}
                        {link.expires_at && (
                          <Badge className="bg-amber-500/20 text-amber-400 text-xs">
                            Expires {format(parseISO(link.expires_at), "MMM d, yyyy")}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => copyLink(link.token)}
                        className="h-8 w-8 text-zinc-400 hover:text-white"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => window.open(`/book/${link.token}`, '_blank')}
                        className="h-8 w-8 text-zinc-400 hover:text-white"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingLink(link);
                          setIsDialogOpen(true);
                        }}
                        className="h-8 w-8 text-zinc-400 hover:text-white"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteMutation.mutate(link.id)}
                        className="h-8 w-8 text-zinc-400 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="text-xs text-zinc-500 bg-zinc-900/50 rounded px-3 py-2 font-mono break-all">
                    {window.location.origin}/book/{link.token}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>

      <InviteLinkDialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) setEditingLink(null);
        }}
        user={user}
        editingLink={editingLink}
      />
    </Card>
  );
}