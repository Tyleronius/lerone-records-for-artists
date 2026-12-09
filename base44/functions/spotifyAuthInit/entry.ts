import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { artist_id } = await req.json();
    
    if (!artist_id) {
      return Response.json({ error: 'artist_id is required' }, { status: 400 });
    }

    const clientId = Deno.env.get('SPOTIFY_CLIENT_ID');
    const redirectUri = `${new URL(req.url).origin}/api/functions/spotifyAuthCallback`;
    
    const scopes = [
      'user-read-email',
      'user-read-private',
      'user-top-read',
      'user-read-recently-played'
    ].join(' ');
    
    const state = btoa(JSON.stringify({ artist_id, user_id: user.id }));
    
    const authUrl = `https://accounts.spotify.com/authorize?` +
      `client_id=${clientId}&` +
      `response_type=code&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `scope=${encodeURIComponent(scopes)}&` +
      `state=${encodeURIComponent(state)}`;
    
    return Response.json({ auth_url: authUrl });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});