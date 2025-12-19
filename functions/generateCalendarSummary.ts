import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { userId, period = 'daily' } = await req.json();

    // Get user's events
    const allEvents = await base44.asServiceRole.entities.CalendarEvent.filter({
      created_by_user_id: userId
    });

    // Filter by period
    const now = new Date();
    let periodStart, periodEnd;
    
    if (period === 'daily') {
      periodStart = new Date(now);
      periodStart.setHours(0, 0, 0, 0);
      periodEnd = new Date(now);
      periodEnd.setHours(23, 59, 59, 999);
    } else if (period === 'weekly') {
      periodStart = new Date(now);
      periodStart.setDate(now.getDate() - now.getDay());
      periodStart.setHours(0, 0, 0, 0);
      periodEnd = new Date(periodStart);
      periodEnd.setDate(periodStart.getDate() + 7);
    }

    const periodEvents = allEvents.filter(event => {
      const eventStart = new Date(event.start_datetime);
      return eventStart >= periodStart && eventStart <= periodEnd;
    });

    // Build event summary text
    const eventsList = periodEvents
      .sort((a, b) => new Date(a.start_datetime) - new Date(b.start_datetime))
      .map(e => `- ${e.title} at ${new Date(e.start_datetime).toLocaleTimeString()} (${e.type})`)
      .join('\n');

    // Use AI to generate summary
    const summary = await base44.integrations.Core.InvokeLLM({
      prompt: `Generate a friendly, concise ${period} calendar summary for a musician/artist. Here are their events:\n\n${eventsList}\n\nProvide insights, highlight important events, and suggest productivity tips. Keep it under 150 words.`,
      response_json_schema: {
        type: "object",
        properties: {
          summary: { type: "string" },
          key_events: {
            type: "array",
            items: { type: "string" }
          },
          productivity_tip: { type: "string" }
        }
      }
    });

    return Response.json({
      success: true,
      period,
      event_count: periodEvents.length,
      ...summary
    });
  } catch (error) {
    console.error('Error generating calendar summary:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});