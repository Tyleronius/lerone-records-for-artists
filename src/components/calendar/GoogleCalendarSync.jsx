import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, RefreshCw, Download, Upload, Unplug, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function GoogleCalendarSync({ user }) {
  const [isConnected, setIsConnected] = useState(false);
  const queryClient = useQueryClient();

  const syncToGoogleMutation = useMutation({
    mutationFn: () => base44.functions.invoke('syncGoogleCalendar', { action: 'sync_to_google' }),
    onSuccess: (response) => {
      toast.success(response.data.message || 'Events synced to Google Calendar');
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (error) => {
      toast.error('Failed to sync to Google Calendar');
      console.error(error);
    }
  });

  const syncFromGoogleMutation = useMutation({
    mutationFn: () => base44.functions.invoke('syncGoogleCalendar', { action: 'sync_from_google' }),
    onSuccess: (response) => {
      toast.success(response.data.message || 'Events imported from Google Calendar');
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['booking-requests'] });
    },
    onError: (error) => {
      toast.error('Failed to sync from Google Calendar');
      console.error(error);
    }
  });

  const disconnectMutation = useMutation({
    mutationFn: () => base44.functions.invoke('syncGoogleCalendar', { action: 'disconnect' }),
    onSuccess: () => {
      toast.success('Disconnected from Google Calendar');
      setIsConnected(false);
    },
    onError: (error) => {
      toast.error('Failed to disconnect');
      console.error(error);
    }
  });

  const handleConnect = async () => {
    try {
      // Test connection by syncing
      await syncToGoogleMutation.mutateAsync();
      setIsConnected(true);
    } catch (error) {
      setIsConnected(false);
    }
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-500/20">
              <Calendar className="h-5 w-5 text-blue-400" />
            </div>
            <div>
              <CardTitle className="text-white text-lg">Google Calendar Sync</CardTitle>
              <p className="text-sm text-zinc-500 mt-1">
                Sync your bookings and events with Google Calendar
              </p>
            </div>
          </div>
          {isConnected && (
            <Badge className="bg-green-500/20 text-green-400">
              Connected
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {!isConnected ? (
          <Button
            onClick={handleConnect}
            disabled={syncToGoogleMutation.isPending}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white"
          >
            {syncToGoogleMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Connecting...
              </>
            ) : (
              <>
                <Calendar className="h-4 w-4 mr-2" />
                Connect Google Calendar
              </>
            )}
          </Button>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Button
              onClick={() => syncToGoogleMutation.mutate()}
              disabled={syncToGoogleMutation.isPending}
              variant="outline"
              className="border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-800"
            >
              {syncToGoogleMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 mr-2" />
              )}
              Push to Google
            </Button>
            <Button
              onClick={() => syncFromGoogleMutation.mutate()}
              disabled={syncFromGoogleMutation.isPending}
              variant="outline"
              className="border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-800"
            >
              {syncFromGoogleMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Download className="h-4 w-4 mr-2" />
              )}
              Pull from Google
            </Button>
            <Button
              onClick={() => disconnectMutation.mutate()}
              disabled={disconnectMutation.isPending}
              variant="outline"
              className="border-red-500/30 text-red-400 hover:bg-red-500/10"
            >
              {disconnectMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Unplug className="h-4 w-4 mr-2" />
              )}
              Disconnect
            </Button>
          </div>
        )}
        
        <p className="text-xs text-zinc-600 mt-2">
          • Push: Export your approved bookings and events to Google Calendar<br/>
          • Pull: Import your Google Calendar events into the app<br/>
          • Automatic two-way sync keeps everything in sync
        </p>
      </CardContent>
    </Card>
  );
}