import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Save, MapPin, DollarSign, Clock, Users, Phone, Mail, FileText, Music } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const GIG_STATUSES = ["scheduled", "confirmed", "completed", "cancelled"];

export default function GigDetailsForm({ projectId, artistId }) {
  const queryClient = useQueryClient();
  
  const { data: gigs = [] } = useQuery({
    queryKey: ["gigs", projectId],
    queryFn: () => base44.entities.Gig.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const { data: bandMembers = [] } = useQuery({
    queryKey: ["bandMembers", artistId],
    queryFn: () => base44.entities.BandMember.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const gig = gigs[0];
  const [formData, setFormData] = useState({
    date: "",
    venue: "",
    venue_address: "",
    pay: "",
    currency: "USD",
    status: "scheduled",
    assigned_members: [],
    notes: "",
    soundcheck_time: "",
    door_time: "",
    stage_time: "",
    contact_name: "",
    contact_phone: "",
    contact_email: "",
    technical_requirements: "",
    set_duration: "",
    ticket_price: "",
    expected_attendance: "",
    actual_attendance: "",
    revenue: "",
    expenses: ""
  });

  useEffect(() => {
    if (gig) {
      setFormData({
        date: gig.date ? format(new Date(gig.date), "yyyy-MM-dd'T'HH:mm") : "",
        venue: gig.venue || "",
        venue_address: gig.venue_address || "",
        pay: gig.pay || "",
        currency: gig.currency || "USD",
        status: gig.status || "scheduled",
        assigned_members: gig.assigned_members || [],
        notes: gig.notes || "",
        soundcheck_time: gig.soundcheck_time ? format(new Date(gig.soundcheck_time), "yyyy-MM-dd'T'HH:mm") : "",
        door_time: gig.door_time ? format(new Date(gig.door_time), "yyyy-MM-dd'T'HH:mm") : "",
        stage_time: gig.stage_time ? format(new Date(gig.stage_time), "yyyy-MM-dd'T'HH:mm") : "",
        contact_name: gig.contact_name || "",
        contact_phone: gig.contact_phone || "",
        contact_email: gig.contact_email || "",
        technical_requirements: gig.technical_requirements || "",
        set_duration: gig.set_duration || "",
        ticket_price: gig.ticket_price || "",
        expected_attendance: gig.expected_attendance || "",
        actual_attendance: gig.actual_attendance || "",
        revenue: gig.revenue || "",
        expenses: gig.expenses || ""
      });
    }
  }, [gig]);

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Gig.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gigs"] });
      toast.success("Gig details saved successfully");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Gig.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gigs"] });
      toast.success("Gig details updated successfully");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const gigData = {
      project_id: projectId,
      artist_id: artistId,
      date: formData.date ? new Date(formData.date).toISOString() : null,
      venue: formData.venue,
      venue_address: formData.venue_address,
      pay: formData.pay ? parseFloat(formData.pay) : null,
      currency: formData.currency,
      status: formData.status,
      assigned_members: formData.assigned_members,
      notes: formData.notes,
      soundcheck_time: formData.soundcheck_time ? new Date(formData.soundcheck_time).toISOString() : null,
      door_time: formData.door_time ? new Date(formData.door_time).toISOString() : null,
      stage_time: formData.stage_time ? new Date(formData.stage_time).toISOString() : null,
      contact_name: formData.contact_name,
      contact_phone: formData.contact_phone,
      contact_email: formData.contact_email,
      technical_requirements: formData.technical_requirements,
      set_duration: formData.set_duration ? parseInt(formData.set_duration) : null,
      ticket_price: formData.ticket_price ? parseFloat(formData.ticket_price) : null,
      expected_attendance: formData.expected_attendance ? parseInt(formData.expected_attendance) : null,
      actual_attendance: formData.actual_attendance ? parseInt(formData.actual_attendance) : null,
      revenue: formData.revenue ? parseFloat(formData.revenue) : null,
      expenses: formData.expenses ? parseFloat(formData.expenses) : null
    };

    if (gig) {
      updateMutation.mutate({ id: gig.id, data: gigData });
    } else {
      createMutation.mutate(gigData);
    }
  };

  const toggleMember = (memberId) => {
    setFormData(prev => ({
      ...prev,
      assigned_members: prev.assigned_members.includes(memberId)
        ? prev.assigned_members.filter(id => id !== memberId)
        : [...prev.assigned_members, memberId]
    }));
  };

  const getStatusColor = (status) => {
    const colors = {
      scheduled: "bg-blue-500/20 text-blue-400 border-blue-500/30",
      confirmed: "bg-green-500/20 text-green-400 border-green-500/30",
      completed: "bg-purple-500/20 text-purple-400 border-purple-500/30",
      cancelled: "bg-red-500/20 text-red-400 border-red-500/30",
    };
    return colors[status] || colors.scheduled;
  };

  const netProfit = (formData.revenue ? parseFloat(formData.revenue) : 0) - (formData.expenses ? parseFloat(formData.expenses) : 0);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Status Badge */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Gig Details</h2>
          <p className="text-sm text-zinc-500">Manage all information about this performance</p>
        </div>
        <Badge className={cn("text-sm px-3 py-1", getStatusColor(formData.status))}>
          {formData.status.toUpperCase()}
        </Badge>
      </div>

      {/* Basic Info */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-lg text-white flex items-center gap-2">
            <MapPin className="h-5 w-5 text-amber-500" />
            Basic Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Performance Date & Time *</Label>
              <Input
                type="datetime-local"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="bg-zinc-800 border-zinc-700 text-white"
                required
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Status</Label>
              <Select value={formData.status} onValueChange={(value) => setFormData({ ...formData, status: value })}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  {GIG_STATUSES.map((status) => (
                    <SelectItem key={status} value={status} className="text-zinc-300 capitalize">
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-zinc-400">Venue Name *</Label>
            <Input
              value={formData.venue}
              onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
              placeholder="e.g., Blue Note Jazz Club"
              className="bg-zinc-800 border-zinc-700 text-white"
              required
            />
          </div>
          <div className="space-y-2">
            <Label className="text-zinc-400">Venue Address</Label>
            <Input
              value={formData.venue_address}
              onChange={(e) => setFormData({ ...formData, venue_address: e.target.value })}
              placeholder="Full venue address"
              className="bg-zinc-800 border-zinc-700 text-white"
            />
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Pay Amount</Label>
              <Input
                type="number"
                step="0.01"
                value={formData.pay}
                onChange={(e) => setFormData({ ...formData, pay: e.target.value })}
                placeholder="0.00"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Currency</Label>
              <Select value={formData.currency} onValueChange={(value) => setFormData({ ...formData, currency: value })}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  <SelectItem value="USD" className="text-zinc-300">USD</SelectItem>
                  <SelectItem value="EUR" className="text-zinc-300">EUR</SelectItem>
                  <SelectItem value="GBP" className="text-zinc-300">GBP</SelectItem>
                  <SelectItem value="CAD" className="text-zinc-300">CAD</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Set Duration (min)</Label>
              <Input
                type="number"
                value={formData.set_duration}
                onChange={(e) => setFormData({ ...formData, set_duration: e.target.value })}
                placeholder="60"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Schedule */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-lg text-white flex items-center gap-2">
            <Clock className="h-5 w-5 text-amber-500" />
            Schedule
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Soundcheck Time</Label>
              <Input
                type="datetime-local"
                value={formData.soundcheck_time}
                onChange={(e) => setFormData({ ...formData, soundcheck_time: e.target.value })}
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Door Time</Label>
              <Input
                type="datetime-local"
                value={formData.door_time}
                onChange={(e) => setFormData({ ...formData, door_time: e.target.value })}
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Stage Time</Label>
              <Input
                type="datetime-local"
                value={formData.stage_time}
                onChange={(e) => setFormData({ ...formData, stage_time: e.target.value })}
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Contact Info */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-lg text-white flex items-center gap-2">
            <Phone className="h-5 w-5 text-amber-500" />
            Venue Contact
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Contact Name</Label>
              <Input
                value={formData.contact_name}
                onChange={(e) => setFormData({ ...formData, contact_name: e.target.value })}
                placeholder="John Doe"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Contact Phone</Label>
              <Input
                value={formData.contact_phone}
                onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                placeholder="+1 555 123 4567"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Contact Email</Label>
              <Input
                type="email"
                value={formData.contact_email}
                onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                placeholder="venue@example.com"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Band Members */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-lg text-white flex items-center gap-2">
            <Music className="h-5 w-5 text-amber-500" />
            Assigned Band Members
          </CardTitle>
        </CardHeader>
        <CardContent>
          {bandMembers.length === 0 ? (
            <p className="text-zinc-500 text-sm">No band members available</p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {bandMembers.map((member) => (
                <label
                  key={member.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 cursor-pointer transition-colors border border-zinc-700"
                >
                  <Checkbox
                    checked={formData.assigned_members.includes(member.id)}
                    onCheckedChange={() => toggleMember(member.id)}
                    className="border-zinc-600"
                  />
                  <div className="flex-1">
                    <p className="text-white font-medium">{member.name}</p>
                    <p className="text-xs text-zinc-500">{member.instrument_role}</p>
                  </div>
                </label>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Technical & Attendance */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader>
            <CardTitle className="text-lg text-white flex items-center gap-2">
              <FileText className="h-5 w-5 text-amber-500" />
              Technical Requirements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={formData.technical_requirements}
              onChange={(e) => setFormData({ ...formData, technical_requirements: e.target.value })}
              placeholder="Backline, mics, monitors, etc..."
              className="bg-zinc-800 border-zinc-700 text-white min-h-32"
            />
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader>
            <CardTitle className="text-lg text-white flex items-center gap-2">
              <Users className="h-5 w-5 text-amber-500" />
              Attendance & Tickets
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Ticket Price</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.ticket_price}
                  onChange={(e) => setFormData({ ...formData, ticket_price: e.target.value })}
                  placeholder="0.00"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Expected</Label>
                <Input
                  type="number"
                  value={formData.expected_attendance}
                  onChange={(e) => setFormData({ ...formData, expected_attendance: e.target.value })}
                  placeholder="100"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Actual Attendance</Label>
              <Input
                type="number"
                value={formData.actual_attendance}
                onChange={(e) => setFormData({ ...formData, actual_attendance: e.target.value })}
                placeholder="Fill after the gig"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Financials */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-lg text-white flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-amber-500" />
            Financial Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Total Revenue</Label>
              <Input
                type="number"
                step="0.01"
                value={formData.revenue}
                onChange={(e) => setFormData({ ...formData, revenue: e.target.value })}
                placeholder="0.00"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Total Expenses</Label>
              <Input
                type="number"
                step="0.01"
                value={formData.expenses}
                onChange={(e) => setFormData({ ...formData, expenses: e.target.value })}
                placeholder="0.00"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Net Profit</Label>
              <div className={cn(
                "px-3 py-2 rounded-lg bg-zinc-800 border border-zinc-700 text-lg font-bold",
                netProfit >= 0 ? "text-green-400" : "text-red-400"
              )}>
                {formData.currency} {netProfit.toFixed(2)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notes */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-lg text-white">Additional Notes</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Any additional information about the gig..."
            className="bg-zinc-800 border-zinc-700 text-white min-h-24"
          />
        </CardContent>
      </Card>

      {/* Submit */}
      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={createMutation.isPending || updateMutation.isPending}
          className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-semibold"
        >
          <Save className="h-4 w-4 mr-2" />
          Save Gig Details
        </Button>
      </div>
    </form>
  );
}