import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function AvailabilityRuleDialog({ open, onOpenChange, user, editingRule }) {
  const [formData, setFormData] = useState({
    title: "",
    recurrence_type: "weekly",
    days_of_week: [],
    start_time: "09:00",
    end_time: "17:00",
    slot_duration_minutes: 30,
    buffer_before_minutes: 0,
    buffer_after_minutes: 0,
    start_date: new Date().toISOString().split('T')[0],
    end_date: "",
    default_meeting_type: "video",
    default_location_or_link: "",
    approval_required: true,
    internal_share_enabled: true,
    external_share_enabled: false,
    active: true,
    timezone: "America/New_York"
  });

  const queryClient = useQueryClient();

  useEffect(() => {
    if (editingRule) {
      setFormData({
        title: editingRule.title || "",
        recurrence_type: editingRule.recurrence_type || "weekly",
        days_of_week: editingRule.days_of_week || [],
        start_time: editingRule.start_time || "09:00",
        end_time: editingRule.end_time || "17:00",
        slot_duration_minutes: editingRule.slot_duration_minutes || 30,
        buffer_before_minutes: editingRule.buffer_before_minutes || 0,
        buffer_after_minutes: editingRule.buffer_after_minutes || 0,
        start_date: editingRule.start_date || new Date().toISOString().split('T')[0],
        end_date: editingRule.end_date || "",
        default_meeting_type: editingRule.default_meeting_type || "video",
        default_location_or_link: editingRule.default_location_or_link || "",
        approval_required: editingRule.approval_required !== false,
        internal_share_enabled: editingRule.internal_share_enabled !== false,
        external_share_enabled: editingRule.external_share_enabled || false,
        active: editingRule.active !== false,
        timezone: editingRule.timezone || "America/New_York"
      });
    } else {
      setFormData({
        title: "",
        recurrence_type: "weekly",
        days_of_week: [],
        start_time: "09:00",
        end_time: "17:00",
        slot_duration_minutes: 30,
        buffer_before_minutes: 0,
        buffer_after_minutes: 0,
        start_date: new Date().toISOString().split('T')[0],
        end_date: "",
        default_meeting_type: "video",
        default_location_or_link: "",
        approval_required: true,
        internal_share_enabled: true,
        external_share_enabled: false,
        active: true,
        timezone: "America/New_York"
      });
    }
  }, [editingRule, open]);

  const saveMutation = useMutation({
    mutationFn: (data) => {
      if (editingRule) {
        return base44.entities.AvailabilityRule.update(editingRule.id, data);
      }
      return base44.entities.AvailabilityRule.create({ ...data, owner_user_id: user?.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["availability-rules"] });
      toast.success(editingRule ? "Rule updated" : "Rule created");
      onOpenChange(false);
    },
  });

  const toggleDay = (day) => {
    setFormData(prev => ({
      ...prev,
      days_of_week: prev.days_of_week.includes(day)
        ? prev.days_of_week.filter(d => d !== day)
        : [...prev.days_of_week, day]
    }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle>{editingRule ? "Edit Availability Rule" : "New Availability Rule"}</DialogTitle>
        </DialogHeader>
        <ScrollArea className="flex-1 overflow-y-auto px-1">
          <div className="space-y-4 py-2 pr-3">
            <div className="space-y-2">
              <Label className="text-zinc-400">Title *</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g., Studio Hours"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Recurrence</Label>
                <Select
                  value={formData.recurrence_type}
                  onValueChange={(value) => setFormData({ ...formData, recurrence_type: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="none" className="text-zinc-300">One-time</SelectItem>
                    <SelectItem value="weekly" className="text-zinc-300">Weekly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Slot Duration</Label>
                <Select
                  value={formData.slot_duration_minutes.toString()}
                  onValueChange={(value) => setFormData({ ...formData, slot_duration_minutes: parseInt(value) })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="15" className="text-zinc-300">15 min</SelectItem>
                    <SelectItem value="30" className="text-zinc-300">30 min</SelectItem>
                    <SelectItem value="45" className="text-zinc-300">45 min</SelectItem>
                    <SelectItem value="60" className="text-zinc-300">60 min</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {formData.recurrence_type === "weekly" && (
              <div className="space-y-2">
                <Label className="text-zinc-400">Available Days</Label>
                <div className="flex flex-wrap gap-2">
                  {DAYS_OF_WEEK.map(day => (
                    <Button
                      key={day}
                      size="sm"
                      variant={formData.days_of_week.includes(day) ? "default" : "outline"}
                      className={cn(
                        formData.days_of_week.includes(day)
                          ? "bg-amber-500 text-black hover:bg-amber-600"
                          : "border-zinc-700 text-zinc-400 hover:text-white"
                      )}
                      onClick={() => toggleDay(day)}
                    >
                      {day.slice(0, 3)}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Start Time</Label>
                <Input
                  type="time"
                  value={formData.start_time}
                  onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">End Time</Label>
                <Input
                  type="time"
                  value={formData.end_time}
                  onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Buffer Before (min)</Label>
                <Input
                  type="number"
                  value={formData.buffer_before_minutes}
                  onChange={(e) => setFormData({ ...formData, buffer_before_minutes: parseInt(e.target.value) || 0 })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Buffer After (min)</Label>
                <Input
                  type="number"
                  value={formData.buffer_after_minutes}
                  onChange={(e) => setFormData({ ...formData, buffer_after_minutes: parseInt(e.target.value) || 0 })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Start Date</Label>
                <Input
                  type="date"
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">End Date (Optional)</Label>
                <Input
                  type="date"
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-zinc-400">Default Meeting Type</Label>
              <Select
                value={formData.default_meeting_type}
                onValueChange={(value) => setFormData({ ...formData, default_meeting_type: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  <SelectItem value="video" className="text-zinc-300">Video Call</SelectItem>
                  <SelectItem value="phone" className="text-zinc-300">Phone</SelectItem>
                  <SelectItem value="in-person" className="text-zinc-300">In-Person</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-zinc-400">Default Location/Link</Label>
              <Input
                value={formData.default_location_or_link}
                onChange={(e) => setFormData({ ...formData, default_location_or_link: e.target.value })}
                placeholder="Zoom link, address, etc."
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>

            <div className="space-y-3 pt-4 border-t border-zinc-700">
              <div className="flex items-center justify-between">
                <Label className="text-white">Approval Required</Label>
                <Switch
                  checked={formData.approval_required}
                  onCheckedChange={(checked) => setFormData({ ...formData, approval_required: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-white">Internal Share</Label>
                <Switch
                  checked={formData.internal_share_enabled}
                  onCheckedChange={(checked) => setFormData({ ...formData, internal_share_enabled: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-white">External Share</Label>
                <Switch
                  checked={formData.external_share_enabled}
                  onCheckedChange={(checked) => setFormData({ ...formData, external_share_enabled: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-white">Active</Label>
                <Switch
                  checked={formData.active}
                  onCheckedChange={(checked) => setFormData({ ...formData, active: checked })}
                />
              </div>
            </div>
          </div>
        </ScrollArea>
        <DialogFooter className="flex-shrink-0 mt-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-zinc-700 text-zinc-400 hover:text-white"
          >
            Cancel
          </Button>
          <Button
            onClick={() => saveMutation.mutate(formData)}
            disabled={!formData.title || !formData.start_time || !formData.end_time}
            className="bg-amber-500 hover:bg-amber-600 text-black"
          >
            {editingRule ? "Save Changes" : "Create Rule"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}