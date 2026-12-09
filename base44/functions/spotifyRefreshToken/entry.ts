import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { connection_id } = await req.json();
    
    const connection = await base44.entities.MusicPlatformConnection.filter({ id: connection_id });
    
    if (!connection || connection.length === 0) {
      return Response.json({ error: 'Connection not found' }, { status: 404 });
    }

    const conn = connection[0];
    const clientId = Deno.env.get('SPOTIFY_CLIENT_ID');
    const clientSecret = Deno.env.get('SPOTIFY_CLIENT_SECRET');
    
    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${btoa(`${clientId}:${clientSecret}`)}`
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: conn.refresh_token
      })
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      await base44.asServiceRole.entities.MusicPlatformConnection.update(connection_id, {
        status: 'error',
        error_message: tokenData.error_description || 'Failed to refresh token'
      });
      throw new Error(tokenData.error_description || 'Failed to refresh token');
    }

    const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString();

    await base44.asServiceRole.entities.MusicPlatformConnection.update(connection_id, {
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token || conn.refresh_token,
      token_expires_at: expiresAt,
      status: 'connected',
      error_message: null
    });

    return Response.json({ success: true, expires_at: expiresAt });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});