import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { action, message, userId, currentPage, conversationHistory } = await req.json();

    // Get user context
    const [artists, projects, tasks, events, bandMembers] = await Promise.all([
      base44.entities.Artist.list(),
      base44.entities.Project.list('-updated_date', 50),
      base44.entities.Task.list('-updated_date', 50),
      base44.entities.CalendarEvent.list('-start_datetime', 50),
      base44.entities.BandMember.filter({ user_id: user.id })
    ]);

    const isAdmin = user.user_role === "LABEL_ADMIN";
    const userArtistIds = isAdmin ? artists.map(a => a.id) : bandMembers.map(m => m.artist_id);

    // Filter data by user access
    const userProjects = projects.filter(p => userArtistIds.includes(p.artist_id));
    const userTasks = tasks.filter(t => !t.artist_id || userArtistIds.includes(t.artist_id));
    const userEvents = events.filter(e => !e.artist_id || userArtistIds.includes(e.artist_id));
    const userArtists = artists.filter(a => userArtistIds.includes(a.id));

    if (action === 'get_suggestions') {
      const suggestions = [];

      // Check for overdue tasks
      const overdueTasks = userTasks.filter(t => 
        t.due_date && new Date(t.due_date) < new Date() && t.status !== 'DONE'
      );
      if (overdueTasks.length > 0) {
        suggestions.push({
          title: `${overdueTasks.length} overdue task${overdueTasks.length > 1 ? 's' : ''}`,
          description: "Review and update overdue items",
          query: "Show me my overdue tasks and help me prioritize them"
        });
      }

      // Check for upcoming events without reminders
      const upcomingEvents = userEvents.filter(e => 
        new Date(e.start_datetime) > new Date() &&
        new Date(e.start_datetime) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) &&
        !e.reminder_minutes
      );
      if (upcomingEvents.length > 0) {
        suggestions.push({
          title: "Upcoming events need reminders",
          description: `${upcomingEvents.length} event${upcomingEvents.length > 1 ? 's' : ''} this week`,
          query: "Help me set reminders for my upcoming events"
        });
      }

      // Check for projects without recent activity
      const staleProjects = userProjects.filter(p => {
        const updated = new Date(p.updated_date);
        const daysSince = (Date.now() - updated) / (1000 * 60 * 60 * 24);
        return daysSince > 7 && p.status !== 'RELEASED' && p.status !== 'ARCHIVED';
      });
      if (staleProjects.length > 0) {
        suggestions.push({
          title: "Projects need attention",
          description: `${staleProjects.length} project${staleProjects.length > 1 ? 's' : ''} without recent updates`,
          query: "Show me projects that need attention and suggest next steps"
        });
      }

      // Suggest social media posts for recent achievements
      const recentCompletedProjects = userProjects.filter(p => {
        const updated = new Date(p.updated_date);
        const daysSince = (Date.now() - updated) / (1000 * 60 * 60 * 24);
        return daysSince <= 7 && p.status === 'RELEASED';
      });
      if (recentCompletedProjects.length > 0) {
        suggestions.push({
          title: "Share your recent releases",
          description: "Draft social media posts for completed projects",
          query: `Help me create social media posts for ${recentCompletedProjects[0].name}`
        });
      }

      return Response.json({ suggestions });
    }

    if (action === 'chat') {
      // Build context for AI
      const context = `
You are an AI assistant for a music production and artist management platform called One Stop.

Current User: ${user.full_name || user.email}
Current Page: ${currentPage || 'Dashboard'}
User Role: ${user.user_role || 'Band Member'}

User's Artists: ${userArtists.map(a => a.stage_name).join(', ') || 'None'}

Recent Projects (${userProjects.length}):
${userProjects.slice(0, 5).map(p => `- ${p.name} (${p.type}, Status: ${p.status})`).join('\n')}

Active Tasks (${userTasks.filter(t => t.status !== 'DONE').length}):
${userTasks.filter(t => t.status !== 'DONE').slice(0, 5).map(t => `- ${t.title} (${t.status}${t.due_date ? ', Due: ' + t.due_date : ''})`).join('\n')}

Upcoming Events (${userEvents.filter(e => new Date(e.start_datetime) > new Date()).length}):
${userEvents.filter(e => new Date(e.start_datetime) > new Date()).slice(0, 3).map(e => `- ${e.title} (${e.type}, ${new Date(e.start_datetime).toLocaleDateString()})`).join('\n')}

Conversation History:
${conversationHistory?.slice(-4).map(m => `${m.role}: ${m.content}`).join('\n')}

User Message: ${message}

Instructions:
- Be helpful, proactive, and concise
- Provide actionable suggestions
- Reference specific projects, tasks, or events when relevant
- Guide users through the app's features
- Suggest next steps based on their current context
- When drafting social media posts, be creative and engaging
- Format responses with markdown for readability
- If the user asks about creating/editing data, guide them to the right page but don't claim you can do it directly
`;

      const response = await base44.integrations.Core.InvokeLLM({
        prompt: context,
        response_json_schema: {
          type: "object",
          properties: {
            response: { type: "string" },
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  query: { type: "string" }
                }
              }
            }
          }
        }
      });

      return Response.json({
        response: response.response,
        suggestions: response.suggestions || []
      });
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });

  } catch (error) {
    console.error("AI Assistant error:", error);
    return Response.json({ 
      error: 'Failed to process request',
      response: "I apologize, but I encountered an error. Please try again."
    }, { status: 500 });
  }
});