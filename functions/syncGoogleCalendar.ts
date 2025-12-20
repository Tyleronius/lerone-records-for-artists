import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { action } = await req.json();

    // Get Google Calendar access token for this specific user
    const accessToken = await base44.asServiceRole.connectors.getAccessToken("googlecalendar");

    if (action === 'sync_to_google') {
      // Fetch approved booking requests that need calendar events
      const bookings = await base44.entities.BookingRequest.filter({
        owner_user_id: user.id,
        status: 'approved'
      });

      let synced = 0;
      for (const booking of bookings) {
        // Check if already synced
        if (booking.google_event_id) continue;

        // Create Google Calendar event
        const event = {
          summary: booking.meeting_title,
          description: booking.notes || '',
          start: {
            dateTime: booking.requested_start_datetime,
            timeZone: 'UTC'
          },
          end: {
            dateTime: booking.requested_end_datetime,
            timeZone: 'UTC'
          },
          attendees: [
            { email: booking.requester_email }
          ]
        };

        const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(event)
        });

        if (response.ok) {
          const googleEvent = await response.json();
          await base44.asServiceRole.entities.BookingRequest.update(booking.id, {
            google_event_id: googleEvent.id
          });
          synced++;
        }
      }

      // Sync CalendarEvent entities to Google Calendar
      const calendarEvents = await base44.entities.CalendarEvent.filter({
        created_by_user_id: user.id
      });

      for (const event of calendarEvents) {
        if (event.google_event_id) continue;

        const googleEvent = {
          summary: event.title,
          description: event.description || '',
          start: event.all_day 
            ? { date: event.start_datetime.split('T')[0] }
            : { dateTime: event.start_datetime, timeZone: 'UTC' },
          end: event.all_day
            ? { date: event.end_datetime?.split('T')[0] || event.start_datetime.split('T')[0] }
            : { dateTime: event.end_datetime || event.start_datetime, timeZone: 'UTC' },
          location: event.location || ''
        };

        const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(googleEvent)
        });

        if (response.ok) {
          const createdEvent = await response.json();
          await base44.asServiceRole.entities.CalendarEvent.update(event.id, {
            google_event_id: createdEvent.id
          });
          synced++;
        }
      }

      return Response.json({ 
        success: true, 
        message: `Synced ${synced} events to Google Calendar` 
      });
    }

    if (action === 'sync_from_google') {
      // Fetch events from Google Calendar
      const now = new Date();
      const timeMin = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days ago
      const timeMax = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString(); // 90 days ahead

      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${timeMin}&timeMax=${timeMax}&singleEvents=true`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`
          }
        }
      );

      if (!response.ok) {
        throw new Error('Failed to fetch Google Calendar events');
      }

      const data = await response.json();
      const googleEvents = data.items || [];

      let imported = 0;
      for (const gEvent of googleEvents) {
        // Check if event already exists
        const existing = await base44.entities.CalendarEvent.filter({
          google_event_id: gEvent.id
        });

        if (existing.length > 0) continue;

        // Import event
        await base44.asServiceRole.entities.CalendarEvent.create({
          title: gEvent.summary || 'Untitled Event',
          description: gEvent.description || '',
          start_datetime: gEvent.start.dateTime || gEvent.start.date,
          end_datetime: gEvent.end.dateTime || gEvent.end.date,
          all_day: !!gEvent.start.date,
          location: gEvent.location || '',
          created_by_user_id: user.id,
          google_event_id: gEvent.id,
          type: 'OTHER'
        });
        imported++;
      }

      return Response.json({ 
        success: true, 
        message: `Imported ${imported} events from Google Calendar` 
      });
    }

    if (action === 'disconnect') {
      // Remove google_event_id from all user's events
      const events = await base44.entities.CalendarEvent.filter({
        created_by_user_id: user.id
      });

      for (const event of events) {
        if (event.google_event_id) {
          await base44.asServiceRole.entities.CalendarEvent.update(event.id, {
            google_event_id: null
          });
        }
      }

      return Response.json({ 
        success: true, 
        message: 'Disconnected from Google Calendar' 
      });
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });

  } catch (error) {
    console.error('Google Calendar sync error:', error);
    return Response.json({ 
      error: error.message || 'Failed to sync with Google Calendar' 
    }, { status: 500 });
  }
});