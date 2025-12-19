import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const error = url.searchParams.get('error');

    if (error) {
      return new Response(`<html><body><script>window.close();</script><p>Authorization cancelled. You can close this window.</p></body></html>`, {
        headers: { 'Content-Type': 'text/html' }
      });
    }

    if (!code || !state) {
      return Response.json({ error: 'Missing code or state' }, { status: 400 });
    }

    const { artist_id, user_id } = JSON.parse(atob(state));
    
    const clientId = Deno.env.get('SPOTIFY_CLIENT_ID');
    const clientSecret = Deno.env.get('SPOTIFY_CLIENT_SECRET');
    const redirectUri = `${url.origin}/api/functions/spotifyAuthCallback`;
    
    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${btoa(`${clientId}:${clientSecret}`)}`
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: redirectUri
      })
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      throw new Error(tokenData.error_description || 'Failed to get access token');
    }

    const profileResponse = await fetch('https://api.spotify.com/v1/me', {
      headers: { 'Authorization': `Bearer ${tokenData.access_token}` }
    });
    
    const profileData = await profileResponse.json();

    const base44 = createClientFromRequest(req);
    const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString();

    const existingConnections = await base44.asServiceRole.entities.MusicPlatformConnection.filter({
      artist_id,
      platform: 'spotify'
    });

    if (existingConnections.length > 0) {
      await base44.asServiceRole.entities.MusicPlatformConnection.update(existingConnections[0].id, {
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token,
        token_expires_at: expiresAt,
        status: 'connected',
        platform_artist_id: profileData.id,
        platform_artist_name: profileData.display_name,
        last_sync_date: new Date().toISOString(),
        scopes: tokenData.scope.split(' ')
      });
    } else {
      await base44.asServiceRole.entities.MusicPlatformConnection.create({
        artist_id,
        platform: 'spotify',
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token,
        token_expires_at: expiresAt,
        status: 'connected',
        platform_artist_id: profileData.id,
        platform_artist_name: profileData.display_name,
        last_sync_date: new Date().toISOString(),
        scopes: tokenData.scope.split(' ')
      });
    }

    return new Response(`
      <html>
        <body style="font-family: system-ui; padding: 40px; text-align: center; background: #0a0a0a; color: white;">
          <h1 style="color: #1DB954;">✓ Spotify Connected Successfully</h1>
          <p>You can close this window and return to the app.</p>
          <script>
            setTimeout(() => window.close(), 2000);
          </script>
        </body>
      </html>
    `, {
      headers: { 'Content-Type': 'text/html' }
    });
  } catch (error) {
    return new Response(`
      <html>
        <body style="font-family: system-ui; padding: 40px; text-align: center; background: #0a0a0a; color: white;">
          <h1 style="color: #ef4444;">Connection Failed</h1>
          <p>${error.message}</p>
          <p>You can close this window.</p>
        </body>
      </html>
    `, {
      headers: { 'Content-Type': 'text/html' }
    });
  }
});