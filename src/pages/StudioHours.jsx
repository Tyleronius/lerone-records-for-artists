import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Calendar, Link as LinkIcon, Inbox, Loader2 } from "lucide-react";
import MyAvailability from "@/components/studiohours/MyAvailability";
import InviteLinks from "@/components/studiohours/InviteLinks";
import BookingRequests from "@/components/studiohours/BookingRequests";

export default function StudioHours() {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {}).finally(() => setIsLoading(false));
  }, []);

  const { data: pendingCount = 0 } = useQuery({
    queryKey: ["booking-requests-pending-count", user?.id],
    queryFn: async () => {
      const requests = await base44.entities.BookingRequest.filter({ 
        owner_user_id: user?.id,
        status: "pending"
      });
      return requests.length;
    },
    enabled: !!user,
    refetchInterval: 30000
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Studio Hours</h1>
        <p className="text-zinc-500 mt-1 text-sm md:text-base">Manage your availability and booking requests</p>
      </div>

      <Tabs defaultValue="availability" className="space-y-4 md:space-y-6">
        <TabsList className="bg-zinc-900 border border-zinc-800 w-full sm:w-auto grid grid-cols-3 sm:flex">
          <TabsTrigger value="availability" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black text-xs sm:text-sm">
            <Calendar className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">My Availability</span>
            <span className="sm:hidden">Rules</span>
          </TabsTrigger>
          <TabsTrigger value="links" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black text-xs sm:text-sm">
            <LinkIcon className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Invite Links</span>
            <span className="sm:hidden">Links</span>
          </TabsTrigger>
          <TabsTrigger value="requests" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black relative text-xs sm:text-sm">
            <Inbox className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Requests</span>
            <span className="sm:hidden">Inbox</span>
            {pendingCount > 0 && (
              <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center">
                {pendingCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="availability">
          <MyAvailability user={user} />
        </TabsContent>

        <TabsContent value="links">
          <InviteLinks user={user} />
        </TabsContent>

        <TabsContent value="requests">
          <BookingRequests user={user} />
        </TabsContent>
      </Tabs>
    </div>
  );
}