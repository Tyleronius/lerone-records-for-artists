import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, X, Clock, Calendar, Mail, MessageSquare, Inbox } from "lucide-react";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export default function BookingRequests({ user }) {
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [rejectMessage, setRejectMessage] = useState("");
  const queryClient = useQueryClient();

  const { data: requests = [] } = useQuery({
    queryKey: ["booking-requests", user?.id],
    queryFn: () => base44.entities.BookingRequest.filter({ owner_user_id: user?.id }),
    enabled: !!user,
    refetchInterval: 30000
  });

  const approveMutation = useMutation({
    mutationFn: async (request) => {
      // Create calendar event
      const event = await base44.entities.CalendarEvent.create({
        title: request.meeting_title,
        description: request.notes,
        type: request.meeting_type === "video" ? "VIRTUAL_MEETING" : "MEETING",
        start_datetime: request.requested_start_datetime,
        end_datetime: request.requested_end_datetime,
        location: request.location_or_link,
        artist_id: request.artist_id,
        visibility: "TEAM",
        is_virtual_meeting: request.meeting_type === "video",
        created_by_user_id: user?.id
      });

      // Update request
      return base44.entities.BookingRequest.update(request.id, {
        status: "approved",
        decision_by_user_id: user?.id,
        decision_at: new Date().toISOString(),
        calendar_event_id: event.id
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["booking-requests"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast.success("Booking approved and added to calendar");
      setSelectedRequest(null);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (request) => {
      return base44.entities.BookingRequest.update(request.id, {
        status: "rejected",
        decision_by_user_id: user?.id,
        decision_at: new Date().toISOString(),
        decision_message: rejectMessage
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["booking-requests"] });
      toast.success("Booking rejected");
      setIsRejectDialogOpen(false);
      setSelectedRequest(null);
      setRejectMessage("");
    },
  });

  const pendingRequests = requests.filter(r => r.status === "pending");
  const pastRequests = requests.filter(r => r.status !== "pending");

  const RequestCard = ({ request }) => (
    <Card 
      className="bg-zinc-800/50 border-zinc-700 hover:bg-zinc-800 transition-colors cursor-pointer"
      onClick={() => setSelectedRequest(request)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <h3 className="font-semibold text-white">{request.meeting_title}</h3>
            <p className="text-sm text-zinc-400 mt-1">{request.requester_name}</p>
          </div>
          <Badge className={cn(
            "text-xs",
            request.status === "pending" && "bg-amber-500/20 text-amber-400",
            request.status === "approved" && "bg-green-500/20 text-green-400",
            request.status === "rejected" && "bg-red-500/20 text-red-400",
            request.status === "expired" && "bg-zinc-500/20 text-zinc-400"
          )}>
            {request.status}
          </Badge>
        </div>
        <div className="space-y-2 text-sm text-zinc-500">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            {format(parseISO(request.requested_start_datetime), "MMM d, yyyy 'at' h:mm a")}
          </div>
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            {request.requester_email}
          </div>
          {request.notes && (
            <div className="flex items-start gap-2">
              <MessageSquare className="h-4 w-4 mt-0.5" />
              <p className="line-clamp-2">{request.notes}</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <>
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-white text-lg">Booking Requests</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="pending">
            <TabsList className="bg-zinc-800 border border-zinc-700 mb-4">
              <TabsTrigger value="pending" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
                Pending ({pendingRequests.length})
              </TabsTrigger>
              <TabsTrigger value="past" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
                Past
              </TabsTrigger>
            </TabsList>

            <TabsContent value="pending" className="space-y-3">
              {pendingRequests.length === 0 ? (
                <div className="text-center py-12">
                  <Inbox className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                  <p className="text-zinc-500">No pending requests</p>
                </div>
              ) : (
                pendingRequests.map(request => <RequestCard key={request.id} request={request} />)
              )}
            </TabsContent>

            <TabsContent value="past" className="space-y-3">
              {pastRequests.length === 0 ? (
                <div className="text-center py-12">
                  <Clock className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                  <p className="text-zinc-500">No past requests</p>
                </div>
              ) : (
                pastRequests.map(request => <RequestCard key={request.id} request={request} />)
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Request Detail Dialog */}
      <Dialog open={!!selectedRequest} onOpenChange={(open) => !open && setSelectedRequest(null)}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>Booking Request Details</DialogTitle>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4 py-4">
              <div>
                <Label className="text-zinc-500 text-xs">Meeting Title</Label>
                <p className="text-white font-medium">{selectedRequest.meeting_title}</p>
              </div>
              <div>
                <Label className="text-zinc-500 text-xs">Requested By</Label>
                <p className="text-white">{selectedRequest.requester_name}</p>
                <p className="text-zinc-400 text-sm">{selectedRequest.requester_email}</p>
              </div>
              <div>
                <Label className="text-zinc-500 text-xs">Date & Time</Label>
                <p className="text-white">
                  {format(parseISO(selectedRequest.requested_start_datetime), "EEEE, MMMM d, yyyy")}
                </p>
                <p className="text-zinc-400">
                  {format(parseISO(selectedRequest.requested_start_datetime), "h:mm a")} - 
                  {format(parseISO(selectedRequest.requested_end_datetime), "h:mm a")}
                </p>
              </div>
              <div>
                <Label className="text-zinc-500 text-xs">Meeting Type</Label>
                <Badge className="mt-1">{selectedRequest.meeting_type}</Badge>
              </div>
              {selectedRequest.notes && (
                <div>
                  <Label className="text-zinc-500 text-xs">Notes</Label>
                  <p className="text-white text-sm">{selectedRequest.notes}</p>
                </div>
              )}
              {selectedRequest.decision_message && (
                <div>
                  <Label className="text-zinc-500 text-xs">Decision Message</Label>
                  <p className="text-white text-sm">{selectedRequest.decision_message}</p>
                </div>
              )}
            </div>
          )}
          {selectedRequest?.status === "pending" && (
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setIsRejectDialogOpen(true);
                }}
                className="border-red-500/30 text-red-400 hover:bg-red-500/10"
              >
                <X className="h-4 w-4 mr-2" />
                Reject
              </Button>
              <Button
                onClick={() => approveMutation.mutate(selectedRequest)}
                className="bg-green-500 hover:bg-green-600 text-white"
              >
                <Check className="h-4 w-4 mr-2" />
                Approve
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={isRejectDialogOpen} onOpenChange={setIsRejectDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white">
          <DialogHeader>
            <DialogTitle>Reject Booking Request</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Message to Requester</Label>
              <Textarea
                value={rejectMessage}
                onChange={(e) => setRejectMessage(e.target.value)}
                placeholder="Let them know why..."
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsRejectDialogOpen(false)}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={() => rejectMutation.mutate(selectedRequest)}
              className="bg-red-500 hover:bg-red-600 text-white"
            >
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}