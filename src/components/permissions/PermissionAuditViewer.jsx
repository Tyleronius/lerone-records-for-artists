import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { useAppContext } from "@/components/contexts/AppContext";
import { usePermissions } from "@/components/contexts/PermissionsContext";
import {
  Shield,
  Clock,
  User,
  ChevronDown,
  Filter
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";

const actionColors = {
  role_assigned: "bg-green-500/20 text-green-400 border-green-500/30",
  role_removed: "bg-red-500/20 text-red-400 border-red-500/30",
  role_changed: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  permissions_updated: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  access_granted: "bg-green-500/20 text-green-400 border-green-500/30",
  access_revoked: "bg-red-500/20 text-red-400 border-red-500/30",
  access_expired: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  custom_role_created: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  custom_role_updated: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  custom_role_deleted: "bg-red-500/20 text-red-400 border-red-500/30"
};

export default function PermissionAuditViewer() {
  const { organizationMembership, isOwner, isAdmin } = usePermissions();
  const [actionFilter, setActionFilter] = useState("all");
  const [limit, setLimit] = useState(50);

  const { data: auditLogs = [], isLoading } = useQuery({
    queryKey: ["permissionAudits", organizationMembership?.organization_id, actionFilter, limit],
    queryFn: async () => {
      const filters = {
        organization_id: organizationMembership?.organization_id
      };
      
      if (actionFilter !== "all") {
        filters.action = actionFilter;
      }

      return base44.entities.PermissionAuditLog.filter(filters, "-created_date", limit);
    },
    enabled: !!(isOwner || isAdmin) && !!organizationMembership?.organization_id
  });

  if (!(isOwner || isAdmin)) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Permission Audit Log</h2>
          <p className="text-zinc-500">Track all permission changes and access events</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger className="w-64 bg-zinc-900 border-zinc-800 text-white">
            <SelectValue placeholder="Filter by action" />
          </SelectTrigger>
          <SelectContent className="bg-zinc-900 border-zinc-800">
            <SelectItem value="all">All Actions</SelectItem>
            <SelectItem value="role_assigned">Role Assigned</SelectItem>
            <SelectItem value="role_removed">Role Removed</SelectItem>
            <SelectItem value="role_changed">Role Changed</SelectItem>
            <SelectItem value="permissions_updated">Permissions Updated</SelectItem>
            <SelectItem value="access_granted">Access Granted</SelectItem>
            <SelectItem value="access_revoked">Access Revoked</SelectItem>
            <SelectItem value="access_expired">Access Expired</SelectItem>
            <SelectItem value="custom_role_created">Custom Role Created</SelectItem>
            <SelectItem value="custom_role_updated">Custom Role Updated</SelectItem>
            <SelectItem value="custom_role_deleted">Custom Role Deleted</SelectItem>
          </SelectContent>
        </Select>

        <Select value={limit.toString()} onValueChange={(v) => setLimit(parseInt(v))}>
          <SelectTrigger className="w-32 bg-zinc-900 border-zinc-800 text-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-zinc-900 border-zinc-800">
            <SelectItem value="50">Last 50</SelectItem>
            <SelectItem value="100">Last 100</SelectItem>
            <SelectItem value="200">Last 200</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Audit Log */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-zinc-500">Loading audit logs...</div>
          ) : auditLogs.length === 0 ? (
            <div className="p-8 text-center text-zinc-500">No audit logs found</div>
          ) : (
            <div className="divide-y divide-zinc-800">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-4 hover:bg-zinc-800/50 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge className={actionColors[log.action] || "bg-zinc-700/50"}>
                          {log.action.replace(/_/g, " ")}
                        </Badge>
                        {log.actor_name !== "System" && (
                          <span className="text-xs text-zinc-500">
                            by {log.actor_name}
                          </span>
                        )}
                      </div>

                      {log.target_user_email && (
                        <div className="flex items-center gap-2 text-sm text-zinc-400 mb-1">
                          <User className="h-3 w-3" />
                          <span>{log.target_user_email}</span>
                        </div>
                      )}

                      {log.details && (
                        <div className="text-xs text-zinc-500 space-y-1 mt-2">
                          {log.details.old_role && (
                            <div>Old role: {log.details.old_role}</div>
                          )}
                          {log.details.new_role && (
                            <div>New role: {log.details.new_role}</div>
                          )}
                          {log.details.role_name && (
                            <div>Role: {log.details.role_name}</div>
                          )}
                          {log.details.expiry_date && (
                            <div>Expired on: {format(new Date(log.details.expiry_date), "PPP")}</div>
                          )}
                          {log.details.reason && (
                            <div>Reason: {log.details.reason}</div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <Clock className="h-3 w-3" />
                      {format(new Date(log.created_date), "MMM d, yyyy HH:mm")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}