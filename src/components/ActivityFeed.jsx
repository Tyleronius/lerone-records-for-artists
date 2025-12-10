import React from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  CheckCircle2,
  FileUp,
  MessageSquare,
  ListChecks,
  Edit,
  UserPlus,
  Activity as ActivityIcon
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export default function ActivityFeed({ projectId, limit = 20 }) {
  const { data: activities = [] } = useQuery({
    queryKey: ["activities", projectId],
    queryFn: () => 
      projectId 
        ? base44.entities.Activity.filter({ project_id: projectId }, "-created_date", limit)
        : base44.entities.Activity.list("-created_date", limit),
    refetchInterval: 5000, // Auto-refresh every 5 seconds
  });

  const getActivityIcon = (type) => {
    const icons = {
      task_created: Edit,
      task_completed: CheckCircle2,
      task_updated: Edit,
      file_uploaded: FileUp,
      comment_added: MessageSquare,
      checklist_completed: ListChecks,
      project_updated: Edit,
      member_added: UserPlus,
    };
    return icons[type] || ActivityIcon;
  };

  const getActivityColor = (type) => {
    const colors = {
      task_created: "text-blue-400 bg-blue-500/10",
      task_completed: "text-green-400 bg-green-500/10",
      task_updated: "text-amber-400 bg-amber-500/10",
      file_uploaded: "text-purple-400 bg-purple-500/10",
      comment_added: "text-cyan-400 bg-cyan-500/10",
      checklist_completed: "text-emerald-400 bg-emerald-500/10",
      project_updated: "text-orange-400 bg-orange-500/10",
      member_added: "text-pink-400 bg-pink-500/10",
    };
    return colors[type] || "text-zinc-400 bg-zinc-800";
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardHeader>
        <CardTitle className="text-lg text-white flex items-center gap-2">
          <ActivityIcon className="h-5 w-5 text-amber-500" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent>
        {activities.length === 0 ? (
          <p className="text-sm text-zinc-500 text-center py-8">No activity yet</p>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {activities.map((activity) => {
              const Icon = getActivityIcon(activity.action_type);
              const colorClass = getActivityColor(activity.action_type);
              
              return (
                <div key={activity.id} className="flex gap-3 items-start">
                  <div className={cn("p-2 rounded-lg", colorClass)}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-zinc-300">{activity.description}</p>
                    <p className="text-xs text-zinc-500 mt-1">
                      {format(new Date(activity.created_date), "MMM d, h:mm a")}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}