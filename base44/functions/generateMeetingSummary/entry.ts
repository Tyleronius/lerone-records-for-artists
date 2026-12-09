import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { callId, recordingUrl } = await req.json();

    if (!callId) {
      return Response.json({ error: 'Call ID required' }, { status: 400 });
    }

    // Get call details
    const calls = await base44.entities.VideoCall.filter({ id: callId });
    if (calls.length === 0) {
      return Response.json({ error: 'Call not found' }, { status: 404 });
    }

    const call = calls[0];

    // Get related event if exists
    let eventDetails = null;
    if (call.calendar_event_id) {
      const events = await base44.entities.CalendarEvent.filter({ id: call.calendar_event_id });
      if (events.length > 0) {
        eventDetails = events[0];
      }
    }

    // Get chat messages during the call if available
    const chatMessages = []; // In production: fetch from VideoCall chat history

    // Build context for AI
    const context = `
Analyze this video call and generate a comprehensive meeting summary:

Call Details:
- Date: ${new Date(call.started_at).toLocaleDateString()}
- Duration: ${call.ended_at ? Math.round((new Date(call.ended_at) - new Date(call.started_at)) / 60000) : 'N/A'} minutes
- Participants: ${call.participants?.map(p => p.user_name).join(', ') || 'Unknown'}
${eventDetails ? `- Meeting Title: ${eventDetails.title}` : ''}
${eventDetails?.description ? `- Meeting Description: ${eventDetails.description}` : ''}

${chatMessages.length > 0 ? `Chat Messages:\n${chatMessages.map(m => `${m.sender}: ${m.message}`).join('\n')}` : ''}

Generate a structured meeting summary including:
1. Brief overview
2. Key discussion points (bullet points)
3. Action items identified (who is responsible if mentioned)
4. Decisions made
5. Follow-up needed
6. Next steps

Be specific and actionable. If information is limited, focus on what can be inferred from the available data.
`;

    const summary = await base44.integrations.Core.InvokeLLM({
      prompt: context,
      response_json_schema: {
        type: "object",
        properties: {
          overview: { type: "string" },
          key_points: {
            type: "array",
            items: { type: "string" }
          },
          action_items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                task: { type: "string" },
                assigned_to: { type: "string" }
              }
            }
          },
          decisions: {
            type: "array",
            items: { type: "string" }
          },
          follow_up: {
            type: "array",
            items: { type: "string" }
          },
          next_steps: {
            type: "array",
            items: { type: "string" }
          }
        }
      }
    });

    // Store the summary
    await base44.asServiceRole.entities.VideoCall.update(callId, {
      meeting_summary: summary
    });

    // Create tasks from action items if any
    if (summary.action_items && summary.action_items.length > 0) {
      for (const item of summary.action_items) {
        await base44.asServiceRole.entities.Task.create({
          title: item.task,
          description: `From meeting on ${new Date(call.started_at).toLocaleDateString()}`,
          artist_id: call.artist_id,
          status: 'NOT_STARTED',
          priority: 'MEDIUM'
        });
      }
    }

    return Response.json({
      success: true,
      summary,
      tasks_created: summary.action_items?.length || 0
    });

  } catch (error) {
    console.error("Meeting summary error:", error);
    return Response.json({ 
      error: 'Failed to generate summary',
      details: error.message
    }, { status: 500 });
  }
});