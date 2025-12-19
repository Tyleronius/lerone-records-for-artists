import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, CheckCircle, Loader2, Mail } from "lucide-react";
import { format, parseISO, addDays, eachDayOfInterval } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function BookingPage() {
  const urlParams = new URLSearchParams(window.location.search);
  const token = window.location.pathname.split('/book/')[1] || urlParams.get('token');
  
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [formData, setFormData] = useState({
    requester_name: "",
    requester_email: "",
    meeting_title: "",
    notes: "",
    meeting_type: "video"
  });
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);

  const { data: inviteLink, isLoading: linkLoading } = useQuery({
    queryKey: ["booking-link", token],
    queryFn: async () => {
      const links = await base44.entities.BookingInviteLink.filter({ token, active: true });
      return links[0];
    },
    enabled: !!token,
  });

  const { data: availabilityRule } = useQuery({
    queryKey: ["availability-rule", inviteLink?.availability_rule_id],
    queryFn: async () => {
      const rules = await base44.entities.AvailabilityRule.filter({ id: inviteLink.availability_rule_id });
      return rules[0];
    },
    enabled: !!inviteLink?.availability_rule_id,
  });

  const { data: existingEvents = [] } = useQuery({
    queryKey: ["owner-events", availabilityRule?.owner_user_id],
    queryFn: () => base44.entities.CalendarEvent.filter({ created_by_user_id: availabilityRule.owner_user_id }),
    enabled: !!availabilityRule?.owner_user_id,
  });

  const { data: bookedSlots = [] } = useQuery({
    queryKey: ["booked-slots", availabilityRule?.id],
    queryFn: () => base44.entities.BookingRequest.filter({ 
      availability_rule_id: availabilityRule.id,
      status: "pending"
    }),
    enabled: !!availabilityRule?.id,
  });

  useEffect(() => {
    if (!availabilityRule) return;

    const slots = [];
    const now = new Date();
    const startDate = new Date(Math.max(now, new Date(availabilityRule.start_date)));
    const endDate = availabilityRule.end_date 
      ? new Date(availabilityRule.end_date) 
      : addDays(startDate, 30);

    const days = eachDayOfInterval({ start: startDate, end: endDate });

    days.forEach(day => {
      const dayName = format(day, 'EEEE');
      
      if (availabilityRule.recurrence_type === 'weekly' && 
          !availabilityRule.days_of_week?.includes(dayName)) {
        return;
      }

      const [startHour, startMin] = availabilityRule.start_time.split(':');
      const [endHour, endMin] = availabilityRule.end_time.split(':');
      
      let currentTime = new Date(day);
      currentTime.setHours(parseInt(startHour), parseInt(startMin), 0, 0);
      
      const dayEnd = new Date(day);
      dayEnd.setHours(parseInt(endHour), parseInt(endMin), 0, 0);

      while (currentTime < dayEnd) {
        const slotEnd = new Date(currentTime.getTime() + availabilityRule.slot_duration_minutes * 60000);
        
        if (slotEnd <= dayEnd && currentTime >= now) {
          const isConflict = existingEvents.some(event => {
            const eventStart = new Date(event.start_datetime);
            const eventEnd = new Date(event.end_datetime);
            return (currentTime < eventEnd && slotEnd > eventStart);
          });

          const isBooked = bookedSlots.some(booking => {
            const bookingStart = new Date(booking.requested_start_datetime);
            const bookingEnd = new Date(booking.requested_end_datetime);
            return (currentTime < bookingEnd && slotEnd > bookingStart);
          });

          if (!isConflict && !isBooked) {
            slots.push({
              start: currentTime.toISOString(),
              end: slotEnd.toISOString()
            });
          }
        }

        currentTime = new Date(slotEnd.getTime() + 
          (availabilityRule.buffer_before_minutes + availabilityRule.buffer_after_minutes) * 60000);
      }
    });

    setAvailableSlots(slots.slice(0, 50));
  }, [availabilityRule, existingEvents, bookedSlots]);

  const submitMutation = useMutation({
    mutationFn: async (data) => {
      return base44.entities.BookingRequest.create({
        ...data,
        owner_user_id: availabilityRule.owner_user_id,
        availability_rule_id: availabilityRule.id,
        booking_invite_link_id: inviteLink.id,
        requested_start_datetime: selectedSlot.start,
        requested_end_datetime: selectedSlot.end,
        location_or_link: availabilityRule.default_location_or_link,
        status: "pending",
        hold_expires_at: new Date(Date.now() + 30 * 60000).toISOString(),
        email_verified: !inviteLink.require_email_verification
      });
    },
    onSuccess: async () => {
      await base44.entities.BookingInviteLink.update(inviteLink.id, {
        uses_count: (inviteLink.uses_count || 0) + 1
      });
      setIsSubmitted(true);
      toast.success("Booking request submitted!");
    },
  });

  if (linkLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  if (!inviteLink) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <Card className="bg-zinc-900 border-zinc-800 max-w-md w-full">
          <CardContent className="p-8 text-center">
            <h2 className="text-xl font-semibold text-white mb-2">Invalid Link</h2>
            <p className="text-zinc-400">This booking link is invalid or has expired.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <Card className="bg-zinc-900 border-zinc-800 max-w-md w-full">
          <CardContent className="p-8 text-center">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-semibold text-white mb-2">Request Submitted!</h2>
            <p className="text-zinc-400">
              Your booking request has been sent. You'll receive a confirmation email once it's approved.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const groupedSlots = availableSlots.reduce((acc, slot) => {
    const date = slot.start.split('T')[0];
    if (!acc[date]) acc[date] = [];
    acc[date].push(slot);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-zinc-950 p-4">
      <div className="max-w-5xl mx-auto space-y-6">
        <Card className="bg-zinc-900 border-zinc-800">
          <CardHeader>
            <CardTitle className="text-white text-2xl">{inviteLink.label}</CardTitle>
            <p className="text-zinc-400">Select an available time slot to request a booking</p>
          </CardHeader>
          <CardContent>
            {availabilityRule && (
              <div className="flex flex-wrap gap-2 mb-4">
                <Badge className="bg-blue-500/20 text-blue-400">
                  {availabilityRule.slot_duration_minutes} min meetings
                </Badge>
                <Badge className="bg-purple-500/20 text-purple-400">
                  {availabilityRule.default_meeting_type}
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>

        {!selectedSlot ? (
          <Card className="bg-zinc-900 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-white text-lg">Available Time Slots</CardTitle>
            </CardHeader>
            <CardContent>
              {availableSlots.length === 0 ? (
                <div className="text-center py-12">
                  <Calendar className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                  <p className="text-zinc-500">No available slots at this time</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {Object.entries(groupedSlots).map(([date, slots]) => (
                    <div key={date}>
                      <h3 className="font-semibold text-white mb-3">
                        {format(parseISO(date), "EEEE, MMMM d, yyyy")}
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                        {slots.map((slot, i) => (
                          <Button
                            key={i}
                            variant="outline"
                            onClick={() => setSelectedSlot(slot)}
                            className="border-zinc-700 text-zinc-300 hover:bg-amber-500/20 hover:border-amber-500/50 hover:text-amber-400"
                          >
                            {format(parseISO(slot.start), "h:mm a")}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-zinc-900 border-zinc-800">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-white text-lg">Booking Details</CardTitle>
                <Button
                  variant="ghost"
                  onClick={() => setSelectedSlot(null)}
                  className="text-zinc-400 hover:text-white"
                >
                  Change Time
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/30">
                <div className="flex items-center gap-2 text-amber-400">
                  <Calendar className="h-4 w-4" />
                  <span className="font-medium">
                    {format(parseISO(selectedSlot.start), "EEEE, MMMM d, yyyy")}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-amber-400 mt-1">
                  <Clock className="h-4 w-4" />
                  <span>
                    {format(parseISO(selectedSlot.start), "h:mm a")} - 
                    {format(parseISO(selectedSlot.end), "h:mm a")}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-zinc-400">Your Name *</Label>
                <Input
                  value={formData.requester_name}
                  onChange={(e) => setFormData({ ...formData, requester_name: e.target.value })}
                  placeholder="Full name"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-zinc-400">Email *</Label>
                <Input
                  type="email"
                  value={formData.requester_email}
                  onChange={(e) => setFormData({ ...formData, requester_email: e.target.value })}
                  placeholder="your@email.com"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-zinc-400">Meeting Title *</Label>
                <Input
                  value={formData.meeting_title}
                  onChange={(e) => setFormData({ ...formData, meeting_title: e.target.value })}
                  placeholder="What is this meeting about?"
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-zinc-400">Notes / Agenda</Label>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Anything you'd like to discuss..."
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>

              <Button
                onClick={() => submitMutation.mutate(formData)}
                disabled={!formData.requester_name || !formData.requester_email || !formData.meeting_title || submitMutation.isPending}
                className="w-full bg-amber-500 hover:bg-amber-600 text-black"
              >
                {submitMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Request Booking"
                )}
              </Button>

              {inviteLink?.require_email_verification && (
                <p className="text-xs text-zinc-500 text-center">
                  <Mail className="h-3 w-3 inline mr-1" />
                  You'll receive an email verification code before your request is confirmed
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}