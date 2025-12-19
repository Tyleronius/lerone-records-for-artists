import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { artistId, projectId, eventId, platform, tone, customPrompt } = await req.json();

    // Gather context
    let artist = null;
    let project = null;
    let event = null;

    if (artistId) {
      const artists = await base44.entities.Artist.filter({ id: artistId });
      artist = artists[0];
    }

    if (projectId) {
      const projects = await base44.entities.Project.filter({ id: projectId });
      project = projects[0];
    }

    if (eventId) {
      const events = await base44.entities.CalendarEvent.filter({ id: eventId });
      event = events[0];
    }

    // Get brand profile if available
    let brandProfile = null;
    if (artistId) {
      const profiles = await base44.entities.BrandProfile.filter({ artist_id: artistId });
      if (profiles.length > 0) {
        brandProfile = profiles[0];
      }
    }

    // Build prompt
    let context = `Create a ${platform || 'social media'} post`;
    
    if (artist) {
      context += ` for ${artist.stage_name}`;
      if (artist.primary_genre) {
        context += ` (${artist.primary_genre} artist)`;
      }
    }

    context += ':\n\n';

    if (project) {
      context += `Project: ${project.name}\n`;
      context += `Type: ${project.type}\n`;
      context += `Status: ${project.status}\n`;
      if (project.description) {
        context += `Description: ${project.description}\n`;
      }
    }

    if (event) {
      context += `Event: ${event.title}\n`;
      context += `Type: ${event.type}\n`;
      context += `Date: ${new Date(event.start_datetime).toLocaleDateString()}\n`;
      if (event.location) {
        context += `Location: ${event.location}\n`;
      }
    }

    if (brandProfile) {
      context += `\nBrand Voice: ${brandProfile.tone_of_voice?.join(', ')}\n`;
      if (brandProfile.brand_summary) {
        context += `Brand Summary: ${brandProfile.brand_summary}\n`;
      }
    }

    if (customPrompt) {
      context += `\nAdditional Instructions: ${customPrompt}\n`;
    }

    context += `\nTone: ${tone || 'engaging and authentic'}`;

    context += `\n\nGenerate 3 variations of the post:
1. Short version (suitable for Twitter/X)
2. Medium version (Instagram/Facebook)
3. Longer version with more detail

Each should include:
- Engaging copy that matches the brand voice
- Relevant hashtags (2-5)
- Call to action
- Emoji where appropriate

Be creative, authentic, and platform-appropriate.`;

    const response = await base44.integrations.Core.InvokeLLM({
      prompt: context,
      response_json_schema: {
        type: "object",
        properties: {
          short_version: {
            type: "object",
            properties: {
              text: { type: "string" },
              hashtags: { type: "array", items: { type: "string" } },
              character_count: { type: "number" }
            }
          },
          medium_version: {
            type: "object",
            properties: {
              text: { type: "string" },
              hashtags: { type: "array", items: { type: "string" } }
            }
          },
          long_version: {
            type: "object",
            properties: {
              text: { type: "string" },
              hashtags: { type: "array", items: { type: "string" } }
            }
          },
          image_suggestions: {
            type: "array",
            items: { type: "string" }
          }
        }
      }
    });

    return Response.json({
      success: true,
      drafts: response
    });

  } catch (error) {
    console.error("Social post draft error:", error);
    return Response.json({ 
      error: 'Failed to generate post',
      details: error.message
    }, { status: 500 });
  }
});