import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Mail, Clock, RefreshCw, X } from "lucide-react";
import { cn } from "@/lib/utils";

export default function PendingInvites({ invites, artists, onResend, onCancel, isResending }) {
  if (invites.length === 0) return null;

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-white flex items-center gap-2">
            <Clock className="h-5 w-5 text-amber-500" />
            Pending Invitations
          </CardTitle>
          <Badge variant="outline" className="border-amber-500 text-amber-400">
            {invites.length} pending
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {invites.map((invite) => {
            const artist = artists.find(a => a.id === invite.artist_id);
            const isExpired = invite.expires_at && new Date(invite.expires_at) < new Date();
            
            return (
              <div
                key={invite.id}
                className="flex items-center justify-between p-3 rounded-lg bg-zinc-800/50 border border-zinc-800 hover:border-zinc-700 transition-colors"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="p-2 rounded-lg bg-amber-500/20 shrink-0">
                    <Mail className="h-4 w-4 text-amber-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-white truncate break-all">
                      {invite.name || invite.invited_email || invite.email}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-zinc-500 flex-wrap">
                      <span className="truncate max-w-[150px]">{artist?.stage_name || "Unknown Artist"}</span>
                      <span>•</span>
                      <span className="truncate max-w-[100px]">{invite.instrument_role || "Member"}</span>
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
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onResend(invite)}
                    disabled={isResending}
                    className="text-zinc-400 hover:text-white h-8 w-8 p-0"
                    title="Resend invitation email"
                  >
                    <RefreshCw className={cn("h-4 w-4", isResending && "animate-spin")} />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onCancel(invite.id)}
                    className="text-zinc-500 hover:text-red-400 h-8 w-8 p-0"
                    title="Cancel invitation"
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
  );
}