import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { 
      recipientUserId, 
      type, 
      title, 
      message, 
      link, 
      bandId, 
      organizationId,
      metadata 
    } = await req.json();

    if (!recipientUserId || !type || !title || !message) {
      return Response.json({ 
        error: 'Missing required fields: recipientUserId, type, title, message' 
      }, { status: 400 });
    }

    // Get recipient's notification settings
    const settingsList = await base44.asServiceRole.entities.UserSettings.filter({
      user_id: recipientUserId
    });

    const settings = settingsList.length > 0 ? settingsList[0] : {
      email_notifications_enabled: true,
      in_app_notifications_enabled: true,
      notification_preferences: {}
    };

    // Map notification type to preference key
    const typeMap = {
      'invitation': 'invitations',
      'task_assignment': 'task_assignments',
      'project_update': 'project_updates',
      'file_comment': 'file_comments',
      'mention': 'mentions',
      'chat_message': 'chat_messages',
      'video_call': 'video_calls'
    };

    const prefKey = typeMap[type] || type;
    const prefs = settings.notification_preferences?.[prefKey] || { in_app: true, email: true };

    // Create in-app notification if enabled
    let notification = null;
    if (settings.in_app_notifications_enabled && prefs.in_app !== false) {
      notification = await base44.asServiceRole.entities.Notification.create({
        user_id: recipientUserId,
        band_id: bandId,
        organization_id: organizationId,
        type,
        title,
        message,
        link,
        is_read: false,
        email_sent: false,
        metadata: metadata || {}
      });
    }

    // Send email notification if enabled
    let emailSent = false;
    if (settings.email_notifications_enabled && prefs.email !== false) {
      try {
        const recipient = await base44.asServiceRole.entities.User.get(recipientUserId);
        
        const brevoApiKey = Deno.env.get("BREVO_API_KEY");
        const defaultSenderEmail = Deno.env.get("DEFAULT_SENDER_EMAIL") || "noreply@leronerecords.com";
        const defaultSenderName = Deno.env.get("DEFAULT_SENDER_NAME") || "Lerone Records";

        const emailLink = link ? `https://artists.leronerecords.com/#${link}` : null;

        const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #D4AF37 0%, #C9A66C 100%); padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { color: #000; margin: 0; font-size: 20px; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
    .button { display: inline-block; padding: 12px 24px; background: linear-gradient(135deg, #D4AF37 0%, #C9A66C 100%); color: #000; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 20px 0; }
    .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🔔 ${title}</h1>
    </div>
    <div class="content">
      <p>Hi ${recipient.full_name || 'there'},</p>
      <p>${message}</p>
      ${emailLink ? `
      <center>
        <a href="${emailLink}" class="button">View Details</a>
      </center>
      ` : ''}
      <p style="color: #666; font-size: 12px; margin-top: 30px;">
        You received this notification because you're a member of Lerone Records. 
        <a href="https://artists.leronerecords.com/#/Settings" style="color: #D4AF37;">Manage notification preferences</a>
      </p>
    </div>
    <div class="footer">
      <p>© 2025 Lerone Records. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
        `;

        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': brevoApiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sender: { name: defaultSenderName, email: defaultSenderEmail },
            to: [{ email: recipient.email }],
            subject: title,
            htmlContent: htmlContent,
            params: {
              DISABLE_CLICK_TRACKING: true
            }
          }),
        });

        if (response.ok) {
          emailSent = true;
          if (notification) {
            await base44.asServiceRole.entities.Notification.update(notification.id, {
              email_sent: true
            });
          }
        }
      } catch (emailError) {
        console.error('Email notification error:', emailError);
      }
    }

    return Response.json({
      success: true,
      notificationId: notification?.id,
      emailSent
    });
  } catch (error) {
    console.error('Error sending notification:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});