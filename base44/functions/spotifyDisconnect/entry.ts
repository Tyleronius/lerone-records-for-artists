import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { connection_id } = await req.json();
    
    if (!connection_id) {
      return Response.json({ error: 'connection_id is required' }, { status: 400 });
    }

    // Update connection status to disconnected
    await base44.asServiceRole.entities.MusicPlatformConnection.update(connection_id, {
      status: 'disconnected',
      access_token: '',
      refresh_token: ''
    });

    return Response.json({ success: true, message: 'Spotify disconnected successfully' });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});