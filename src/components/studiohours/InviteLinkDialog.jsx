import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
import { toast } from "sonner";

export default function InviteLinkDialog({ open, onOpenChange, user, editingLink }) {
  const [formData, setFormData] = useState({
    label: "",
    availability_rule_id: "",
    expires_at: "",
    max_uses: "",
    require_email_verification: true,
    allowed_domains: "",
    allowed_emails: "",
    active: true
  });

  const queryClient = useQueryClient();

  const { data: rules = [] } = useQuery({
    queryKey: ["availability-rules", user?.id],
    queryFn: () => base44.entities.AvailabilityRule.filter({ 
      owner_user_id: user?.id,
      external_share_enabled: true,
      active: true
    }),
    enabled: !!user && open,
  });

  useEffect(() => {
    if (editingLink) {
      setFormData({
        label: editingLink.label || "",
        availability_rule_id: editingLink.availability_rule_id || "",
        expires_at: editingLink.expires_at ? editingLink.expires_at.split('T')[0] : "",
        max_uses: editingLink.max_uses?.toString() || "",
        require_email_verification: editingLink.require_email_verification !== false,
        allowed_domains: editingLink.allowed_domains?.join(", ") || "",
        allowed_emails: editingLink.allowed_emails?.join(", ") || "",
        active: editingLink.active !== false
      });
    } else {
      setFormData({
        label: "",
        availability_rule_id: "",
        expires_at: "",
        max_uses: "",
        require_email_verification: true,
        allowed_domains: "",
        allowed_emails: "",
        active: true
      });
    }
  }, [editingLink, open]);

  const saveMutation = useMutation({
    mutationFn: (data) => {
      const payload = {
        ...data,
        owner_user_id: user?.id,
        token: editingLink?.token || `${Date.now()}_${Math.random().toString(36).substr(2, 16)}`,
        uses_count: editingLink?.uses_count || 0,
        max_uses: data.max_uses ? parseInt(data.max_uses) : null,
        expires_at: data.expires_at ? new Date(data.expires_at).toISOString() : null,
        allowed_domains: data.allowed_domains ? data.allowed_domains.split(",").map(d => d.trim()).filter(Boolean) : null,
        allowed_emails: data.allowed_emails ? data.allowed_emails.split(",").map(e => e.trim()).filter(Boolean) : null
      };
      
      if (editingLink) {
        return base44.entities.BookingInviteLink.update(editingLink.id, payload);
      }
      return base44.entities.BookingInviteLink.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["booking-invite-links"] });
      toast.success(editingLink ? "Link updated" : "Link created");
      onOpenChange(false);
    },
  });

  if (rules.length === 0 && open) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white">
          <DialogHeader>
            <DialogTitle>No Availability Rules</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-zinc-400">You need to create an availability rule with external sharing enabled first.</p>
          </div>
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)} className="bg-amber-500 hover:bg-amber-600 text-black">
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle>{editingLink ? "Edit Invite Link" : "New Invite Link"}</DialogTitle>
        </DialogHeader>
        <ScrollArea className="flex-1 overflow-y-auto px-1">
          <div className="space-y-4 py-2 pr-3">
            <div className="space-y-2">
              <Label className="text-zinc-400">Label *</Label>
              <Input
                value={formData.label}
                onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                placeholder="e.g., Client Studio Hours"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-zinc-400">Availability Rule *</Label>
              <Select
                value={formData.availability_rule_id}
                onValueChange={(value) => setFormData({ ...formData, availability_rule_id: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue placeholder="Select rule" />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  {rules.map(rule => (
                    <SelectItem key={rule.id} value={rule.id} className="text-zinc-300">
                      {rule.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Expires On</Label>
                <Input
                  type="date"
                  value={formData.expires_at}
                  onChange={(e) => setFormData({ ...formData, expires_at: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Max Uses</Label>
                <Input
                  type="number"
                  value={formData.max_uses}
                  onChange={(e) => setFormData({ ...formData, max_uses: e.target.value })}
                  placeholder="Unlimited"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-zinc-400">Allowed Domains</Label>
              <Input
                value={formData.allowed_domains}
                onChange={(e) => setFormData({ ...formData, allowed_domains: e.target.value })}
                placeholder="e.g., client.com, partner.com"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
              <p className="text-xs text-zinc-600">Comma-separated list. Leave empty for any domain.</p>
            </div>

            <div className="space-y-2">
              <Label className="text-zinc-400">Allowed Emails</Label>
              <Input
                value={formData.allowed_emails}
                onChange={(e) => setFormData({ ...formData, allowed_emails: e.target.value })}
                placeholder="e.g., john@client.com, jane@client.com"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
              <p className="text-xs text-zinc-600">Comma-separated list. Leave empty for any email.</p>
            </div>

            <div className="space-y-3 pt-4 border-t border-zinc-700">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-white">Email Verification Required</Label>
                  <p className="text-xs text-zinc-600">Require OTP verification before booking</p>
                </div>
                <Switch
                  checked={formData.require_email_verification}
                  onCheckedChange={(checked) => setFormData({ ...formData, require_email_verification: checked })}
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
            disabled={!formData.label || !formData.availability_rule_id}
            className="bg-amber-500 hover:bg-amber-600 text-black"
          >
            {editingLink ? "Save Changes" : "Create Link"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}