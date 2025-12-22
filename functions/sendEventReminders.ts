import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    // Use service role to check all events
    const now = new Date();
    const allEvents = await base44.asServiceRole.entities.CalendarEvent.list('start_datetime');
    
    const remindersSent = [];
    
    for (const event of allEvents) {
      // Skip if reminder already sent or no reminder time set
      if (event.reminder_sent || !event.reminder_minutes) continue;
      
      const eventStart = new Date(event.start_datetime);
      const reminderTime = new Date(eventStart.getTime() - (event.reminder_minutes * 60 * 1000));
      
      // Check if it's time to send the reminder (within the last 15 minutes)
      const fifteenMinutesAgo = new Date(now.getTime() - (15 * 60 * 1000));
      
      if (reminderTime <= now && reminderTime >= fifteenMinutesAgo) {
        // Determine who should receive the notification
        let recipientIds = [];
        
        if (event.visibility === 'PERSONAL') {
          // Only notify the creator
          recipientIds = [event.created_by_user_id];
        } else {
          // Notify all team members for this artist
          const bandMembers = await base44.asServiceRole.entities.BandMember.filter({
            artist_id: event.artist_id
          });
          recipientIds = bandMembers.map(m => m.user_id).filter(Boolean);
        }
        
        // Create notifications for each recipient
        for (const userId of recipientIds) {
          if (!userId) continue;
          
          const userSettings = await base44.asServiceRole.entities.UserSettings.filter({
            user_id: userId
          });
          
          const settings = userSettings[0];
          
          // Check if user has notifications enabled
          if (settings?.in_app_notifications_enabled !== false) {
            await base44.asServiceRole.entities.Notification.create({
              user_id: userId,
              title: 'Event Reminder',
              message: `"${event.title}" starts in ${event.reminder_minutes >= 60 ? Math.floor(event.reminder_minutes / 60) + ' hour(s)' : event.reminder_minutes + ' minutes'}`,
              type: 'event',
              link: `/Calendar`,
              related_entity_id: event.id,
              is_read: false
            });
          }
        }
        
        // Mark reminder as sent
        await base44.asServiceRole.entities.CalendarEvent.update(event.id, {
          ...event,
          reminder_sent: true
        });
        
        remindersSent.push({
          eventId: event.id,
          title: event.title,
          recipientCount: recipientIds.length
        });
      }
    }
    
    return Response.json({
      success: true,
      remindersSent: remindersSent.length,
      details: remindersSent
    });
  } catch (error) {
    console.error('Error sending event reminders:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});