import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { format } from "date-fns";
import { DollarSign, TrendingUp, Music, MapPin, Calendar, Users, Award } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export default function GigReports({ artistId }) {
  const { data: gigs = [] } = useQuery({
    queryKey: ["gigs", artistId],
    queryFn: () => base44.entities.Gig.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const completedGigs = gigs.filter(g => g.status === "completed");
  const confirmedGigs = gigs.filter(g => g.status === "confirmed");
  const scheduledGigs = gigs.filter(g => g.status === "scheduled");
  const cancelledGigs = gigs.filter(g => g.status === "cancelled");

  const totalEarnings = completedGigs.reduce((sum, g) => sum + (g.pay || 0), 0);
  const totalRevenue = completedGigs.reduce((sum, g) => sum + (g.revenue || 0), 0);
  const totalExpenses = completedGigs.reduce((sum, g) => sum + (g.expenses || 0), 0);
  const netProfit = totalRevenue - totalExpenses;
  const totalAttendance = completedGigs.reduce((sum, g) => sum + (g.actual_attendance || 0), 0);
  const avgAttendance = completedGigs.length > 0 ? Math.round(totalAttendance / completedGigs.length) : 0;

  const upcomingGigs = gigs
    .filter(g => new Date(g.date) >= new Date() && g.status !== "cancelled")
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 5);

  const topVenues = completedGigs.reduce((acc, gig) => {
    const venue = gig.venue;
    if (!acc[venue]) {
      acc[venue] = { count: 0, totalPay: 0, totalAttendance: 0 };
    }
    acc[venue].count++;
    acc[venue].totalPay += gig.pay || 0;
    acc[venue].totalAttendance += gig.actual_attendance || 0;
    return acc;
  }, {});

  const topVenuesList = Object.entries(topVenues)
    .map(([venue, data]) => ({ venue, ...data }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const getStatusColor = (status) => {
    const colors = {
      scheduled: "bg-blue-500/20 text-blue-400 border-blue-500/30",
      confirmed: "bg-green-500/20 text-green-400 border-green-500/30",
      completed: "bg-purple-500/20 text-purple-400 border-purple-500/30",
      cancelled: "bg-red-500/20 text-red-400 border-red-500/30",
    };
    return colors[status] || colors.scheduled;
  };

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <Music className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{completedGigs.length}</p>
                <p className="text-xs text-zinc-500">Completed Gigs</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <DollarSign className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">${totalEarnings.toLocaleString()}</p>
                <p className="text-xs text-zinc-500">Total Earnings</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Users className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{totalAttendance.toLocaleString()}</p>
                <p className="text-xs text-zinc-500">Total Attendance</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <TrendingUp className="h-5 w-5 text-purple-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">${netProfit.toLocaleString()}</p>
                <p className="text-xs text-zinc-500">Net Profit</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Status Breakdown */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-lg text-white">Gig Status Overview</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge className={getStatusColor("completed")}>Completed</Badge>
                <span className="text-sm text-zinc-400">{completedGigs.length} gigs</span>
              </div>
              <span className="text-sm font-bold text-white">
                {gigs.length > 0 ? Math.round((completedGigs.length / gigs.length) * 100) : 0}%
              </span>
            </div>
            <Progress 
              value={gigs.length > 0 ? (completedGigs.length / gigs.length) * 100 : 0} 
              className="h-2 bg-zinc-800" 
            />
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-zinc-800">
            <div className="text-center">
              <p className="text-2xl font-bold text-green-400">{confirmedGigs.length}</p>
              <p className="text-xs text-zinc-500">Confirmed</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-blue-400">{scheduledGigs.length}</p>
              <p className="text-xs text-zinc-500">Scheduled</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-red-400">{cancelledGigs.length}</p>
              <p className="text-xs text-zinc-500">Cancelled</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Upcoming Gigs */}
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader>
            <CardTitle className="text-lg text-white flex items-center gap-2">
              <Calendar className="h-5 w-5 text-amber-500" />
              Upcoming Gigs
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcomingGigs.length === 0 ? (
              <p className="text-zinc-500 text-sm text-center py-8">No upcoming gigs scheduled</p>
            ) : (
              upcomingGigs.map((gig) => (
                <div
                  key={gig.id}
                  className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-700"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h4 className="font-semibold text-white">{gig.venue}</h4>
                      <p className="text-xs text-zinc-500">
                        {format(new Date(gig.date), "MMM d, yyyy 'at' h:mm a")}
                      </p>
                    </div>
                    <Badge className={cn("text-xs", getStatusColor(gig.status))}>
                      {gig.status}
                    </Badge>
                  </div>
                  {gig.pay && (
                    <p className="text-sm text-amber-400 font-medium">
                      ${gig.pay.toLocaleString()} {gig.currency}
                    </p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Top Venues */}
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader>
            <CardTitle className="text-lg text-white flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-500" />
              Top Venues
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topVenuesList.length === 0 ? (
              <p className="text-zinc-500 text-sm text-center py-8">No completed gigs yet</p>
            ) : (
              topVenuesList.map((venue, index) => (
                <div
                  key={venue.venue}
                  className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-700"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center justify-center w-6 h-6 rounded-full bg-amber-500/20 text-amber-500 text-xs font-bold">
                        {index + 1}
                      </div>
                      <div>
                        <h4 className="font-semibold text-white">{venue.venue}</h4>
                        <p className="text-xs text-zinc-500">{venue.count} gigs performed</p>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <p className="text-zinc-500 text-xs">Total Earnings</p>
                      <p className="text-amber-400 font-medium">${venue.totalPay.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-zinc-500 text-xs">Avg Attendance</p>
                      <p className="text-blue-400 font-medium">
                        {Math.round(venue.totalAttendance / venue.count)}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Financial Summary */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-lg text-white">Financial Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-zinc-800/50">
              <p className="text-xs text-zinc-500 mb-1">Total Revenue</p>
              <p className="text-2xl font-bold text-green-400">${totalRevenue.toLocaleString()}</p>
            </div>
            <div className="p-4 rounded-lg bg-zinc-800/50">
              <p className="text-xs text-zinc-500 mb-1">Total Expenses</p>
              <p className="text-2xl font-bold text-red-400">${totalExpenses.toLocaleString()}</p>
            </div>
            <div className="p-4 rounded-lg bg-zinc-800/50">
              <p className="text-xs text-zinc-500 mb-1">Net Profit</p>
              <p className={cn(
                "text-2xl font-bold",
                netProfit >= 0 ? "text-green-400" : "text-red-400"
              )}>
                ${netProfit.toLocaleString()}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-zinc-800/50">
              <p className="text-xs text-zinc-500 mb-1">Avg Attendance</p>
              <p className="text-2xl font-bold text-blue-400">{avgAttendance}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}