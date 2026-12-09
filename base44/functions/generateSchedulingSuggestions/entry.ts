import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { participantIds, durationMinutes, preferredDates } = await req.json();

    if (!participantIds || !durationMinutes) {
      return Response.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Get all participants' calendars
    const allEvents = await base44.asServiceRole.entities.CalendarEvent.list('start_datetime');
    
    // Filter events for the next 14 days
    const now = new Date();
    const twoWeeksLater = new Date(now.getTime() + (14 * 24 * 60 * 60 * 1000));
    
    const relevantEvents = allEvents.filter(event => {
      const eventStart = new Date(event.start_datetime);
      return eventStart >= now && eventStart <= twoWeeksLater;
    });

    // Build availability slots
    const suggestions = [];
    const workingHours = { start: 9, end: 17 }; // 9 AM to 5 PM
    
    for (let day = 0; day < 14; day++) {
      const currentDate = new Date(now);
      currentDate.setDate(currentDate.getDate() + day);
      
      // Skip weekends
      if (currentDate.getDay() === 0 || currentDate.getDay() === 6) continue;
      
      // Check each hour slot
      for (let hour = workingHours.start; hour < workingHours.end; hour++) {
        const slotStart = new Date(currentDate);
        slotStart.setHours(hour, 0, 0, 0);
        
        const slotEnd = new Date(slotStart);
        slotEnd.setMinutes(slotEnd.getMinutes() + durationMinutes);
        
        // Check if all participants are available
        const hasConflict = relevantEvents.some(event => {
          const eventStart = new Date(event.start_datetime);
          const eventEnd = new Date(event.end_datetime || event.start_datetime);
          
          return (slotStart < eventEnd && slotEnd > eventStart);
        });
        
        if (!hasConflict) {
          suggestions.push({
            start_datetime: slotStart.toISOString(),
            end_datetime: slotEnd.toISOString(),
            available_count: participantIds.length,
            confidence: 'high'
          });
        }
      }
    }

    // Return top 10 suggestions
    return Response.json({
      success: true,
      suggestions: suggestions.slice(0, 10),
      total_checked: suggestions.length
    });
  } catch (error) {
    console.error('Error generating scheduling suggestions:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});