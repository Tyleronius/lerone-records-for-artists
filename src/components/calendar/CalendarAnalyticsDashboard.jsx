import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Calendar, Clock, Target, Flame, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export default function CalendarAnalyticsDashboard({ userId, artistId }) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const { data: analytics = [], isLoading } = useQuery({
    queryKey: ["calendarAnalytics", userId],
    queryFn: () => base44.entities.CalendarAnalytics.filter({ user_id: userId }),
    enabled: !!userId,
  });

  const latestAnalytics = analytics.sort((a, b) => 
    new Date(b.created_date) - new Date(a.created_date)
  )[0];

  const runAnalysis = async () => {
    setIsAnalyzing(true);
    try {
      await base44.functions.invoke('analyzeSchedule', { userId, artistId });
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (error) {
      console.error('Analysis error:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (!latestAnalytics) {
    return (
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardContent className="text-center py-12">
          <BarChart3 className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
          <p className="text-zinc-500 mb-4">No analytics available yet</p>
          <button
            onClick={runAnalysis}
            disabled={isAnalyzing}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-black rounded-lg font-medium"
          >
            {isAnalyzing ? 'Analyzing...' : 'Analyze My Schedule'}
          </button>
        </CardContent>
      </Card>
    );
  }

  const timeBreakdown = latestAnalytics.time_breakdown || {};
  const totalHours = Object.values(timeBreakdown).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-zinc-500">Total Events</p>
                <p className="text-2xl font-bold text-white">{latestAnalytics.total_events}</p>
              </div>
              <Calendar className="h-8 w-8 text-amber-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-zinc-500">Total Hours</p>
                <p className="text-2xl font-bold text-white">{totalHours.toFixed(1)}</p>
              </div>
              <Clock className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-zinc-500">Productivity</p>
                <p className="text-2xl font-bold text-white">{latestAnalytics.productivity_score}%</p>
              </div>
              <Target className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-zinc-500">Streak</p>
                <p className="text-2xl font-bold text-white">{latestAnalytics.streak_days} days</p>
              </div>
              <Flame className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Time Breakdown */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-white">Time Allocation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[
            { key: 'rehearsal_hours', label: 'Rehearsals', color: 'bg-blue-500' },
            { key: 'studio_hours', label: 'Studio Sessions', color: 'bg-purple-500' },
            { key: 'show_hours', label: 'Shows', color: 'bg-amber-500' },
            { key: 'meeting_hours', label: 'Meetings', color: 'bg-green-500' },
            { key: 'content_hours', label: 'Content Creation', color: 'bg-pink-500' },
            { key: 'other_hours', label: 'Other', color: 'bg-zinc-500' }
          ].map(({ key, label, color }) => {
            const hours = timeBreakdown[key] || 0;
            const percentage = totalHours > 0 ? (hours / totalHours) * 100 : 0;
            
            return (
              <div key={key}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-zinc-400">{label}</span>
                  <span className="text-sm text-white font-medium">{hours.toFixed(1)}h ({percentage.toFixed(0)}%)</span>
                </div>
                <Progress value={percentage} className={cn("h-2", color)} />
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Insights */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-white">Insights</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-zinc-800/50">
            <TrendingUp className="h-5 w-5 text-green-400 mt-0.5" />
            <div>
              <p className="text-sm text-white font-medium">Busiest Day</p>
              <p className="text-sm text-zinc-400">
                {latestAnalytics.busiest_day ? new Date(latestAnalytics.busiest_day).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) : 'N/A'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 rounded-lg bg-zinc-800/50">
            <Calendar className="h-5 w-5 text-blue-400 mt-0.5" />
            <div>
              <p className="text-sm text-white font-medium">Daily Average</p>
              <p className="text-sm text-zinc-400">
                {latestAnalytics.average_daily_events?.toFixed(1) || 0} events per day
              </p>
            </div>
          </div>
          {latestAnalytics.streak_days > 7 && (
            <div className="flex items-start gap-3 p-3 rounded-lg bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20">
              <Flame className="h-5 w-5 text-orange-400 mt-0.5" />
              <div>
                <p className="text-sm text-white font-medium">Amazing Streak! 🔥</p>
                <p className="text-sm text-zinc-400">
                  You've stayed active for {latestAnalytics.streak_days} consecutive days!
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}