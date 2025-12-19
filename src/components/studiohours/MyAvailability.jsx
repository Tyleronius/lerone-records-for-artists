import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Edit, Trash2, Calendar, Clock, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import AvailabilityRuleDialog from "./AvailabilityRuleDialog";

export default function MyAvailability({ user }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const queryClient = useQueryClient();

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ["availability-rules", user?.id],
    queryFn: () => base44.entities.AvailabilityRule.filter({ owner_user_id: user?.id }),
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.AvailabilityRule.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["availability-rules"] });
      toast.success("Availability rule deleted");
    },
  });

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-white text-lg">Availability Rules</CardTitle>
          <p className="text-sm text-zinc-500 mt-1">Define when you're available for bookings</p>
        </div>
        <Button
          onClick={() => setIsDialogOpen(true)}
          className="bg-amber-500 hover:bg-amber-600 text-black"
          size="sm"
        >
          <Plus className="h-4 w-4 mr-2" />
          <span className="hidden sm:inline">New Rule</span>
        </Button>
      </CardHeader>
      <CardContent>
        {rules.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500 mb-4">No availability rules yet</p>
            <Button
              onClick={() => setIsDialogOpen(true)}
              variant="outline"
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Create Your First Rule
            </Button>
          </div>
        ) : (
          <div className="grid gap-4">
            {rules.map((rule) => (
              <Card key={rule.id} className="bg-zinc-800/50 border-zinc-700">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h3 className="font-semibold text-white">{rule.title}</h3>
                      <div className="flex flex-wrap gap-2 mt-2">
                        <Badge className="bg-blue-500/20 text-blue-400 text-xs">
                          {rule.slot_duration_minutes} min slots
                        </Badge>
                        {rule.approval_required && (
                          <Badge className="bg-amber-500/20 text-amber-400 text-xs">
                            Approval Required
                          </Badge>
                        )}
                        {rule.internal_share_enabled && (
                          <Badge className="bg-green-500/20 text-green-400 text-xs">
                            Internal
                          </Badge>
                        )}
                        {rule.external_share_enabled && (
                          <Badge className="bg-purple-500/20 text-purple-400 text-xs">
                            External
                          </Badge>
                        )}
                        {!rule.active && (
                          <Badge className="bg-zinc-500/20 text-zinc-400 text-xs">
                            Inactive
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingRule(rule);
                          setIsDialogOpen(true);
                        }}
                        className="h-8 w-8 text-zinc-400 hover:text-white"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteMutation.mutate(rule.id)}
                        className="h-8 w-8 text-zinc-400 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm text-zinc-400">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span>
                        {rule.start_time} - {rule.end_time}
                      </span>
                    </div>
                    {rule.recurrence_type === "weekly" && rule.days_of_week && (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        <span>{rule.days_of_week.join(", ")}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4" />
                      <span>{rule.timezone || "Local"}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>

      <AvailabilityRuleDialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) setEditingRule(null);
        }}
        user={user}
        editingRule={editingRule}
      />
    </Card>
  );
}