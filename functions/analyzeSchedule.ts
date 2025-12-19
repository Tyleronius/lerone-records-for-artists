import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { userId, artistId } = await req.json();

    // Get last 30 days of events
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));

    const events = await base44.asServiceRole.entities.CalendarEvent.filter({
      created_by_user_id: userId
    });

    const recentEvents = events.filter(event => {
      const eventStart = new Date(event.start_datetime);
      return eventStart >= thirtyDaysAgo && eventStart <= now;
    });

    // Calculate time breakdown by type
    const timeBreakdown = {
      rehearsal_hours: 0,
      studio_hours: 0,
      show_hours: 0,
      meeting_hours: 0,
      content_hours: 0,
      other_hours: 0
    };

    const dayActivity = {};
    
    recentEvents.forEach(event => {
      const start = new Date(event.start_datetime);
      const end = new Date(event.end_datetime || event.start_datetime);
      const hours = (end - start) / (1000 * 60 * 60);
      
      const typeKey = `${event.type.toLowerCase()}_hours`;
      if (timeBreakdown.hasOwnProperty(typeKey)) {
        timeBreakdown[typeKey] += hours;
      } else {
        timeBreakdown.other_hours += hours;
      }

      // Track daily activity
      const dateKey = start.toISOString().split('T')[0];
      dayActivity[dateKey] = (dayActivity[dateKey] || 0) + 1;
    });

    // Find busiest day
    let busiestDay = null;
    let maxEvents = 0;
    Object.entries(dayActivity).forEach(([day, count]) => {
      if (count > maxEvents) {
        maxEvents = count;
        busiestDay = day;
      }
    });

    // Calculate streak
    let streak = 0;
    const sortedDates = Object.keys(dayActivity).sort().reverse();
    const today = new Date().toISOString().split('T')[0];
    
    if (sortedDates[0] === today || sortedDates[0] === new Date(now.getTime() - 24*60*60*1000).toISOString().split('T')[0]) {
      for (let i = 0; i < sortedDates.length; i++) {
        const currentDate = new Date(sortedDates[i]);
        const prevDate = sortedDates[i + 1] ? new Date(sortedDates[i + 1]) : null;
        
        if (!prevDate || (currentDate - prevDate) / (1000 * 60 * 60 * 24) <= 1) {
          streak++;
        } else {
          break;
        }
      }
    }

    // Calculate productivity score
    const totalHours = Object.values(timeBreakdown).reduce((a, b) => a + b, 0);
    const productiveHours = timeBreakdown.rehearsal_hours + timeBreakdown.studio_hours + timeBreakdown.show_hours;
    const productivityScore = totalHours > 0 ? Math.round((productiveHours / totalHours) * 100) : 0;

    // Save analytics
    await base44.asServiceRole.entities.CalendarAnalytics.create({
      user_id: userId,
      artist_id: artistId,
      period_start: thirtyDaysAgo.toISOString().split('T')[0],
      period_end: now.toISOString().split('T')[0],
      total_events: recentEvents.length,
      time_breakdown: timeBreakdown,
      productivity_score: productivityScore,
      busiest_day: busiestDay,
      average_daily_events: recentEvents.length / 30,
      streak_days: streak
    });

    return Response.json({
      success: true,
      analytics: {
        total_events: recentEvents.length,
        time_breakdown: timeBreakdown,
        productivity_score: productivityScore,
        busiest_day: busiestDay,
        streak_days: streak,
        average_daily_events: (recentEvents.length / 30).toFixed(1)
      }
    });
  } catch (error) {
    console.error('Error analyzing schedule:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});