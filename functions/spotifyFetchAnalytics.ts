import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { artist_id } = await req.json();
    
    const connections = await base44.entities.MusicPlatformConnection.filter({
      artist_id,
      platform: 'spotify'
    });

    if (connections.length === 0) {
      return Response.json({ error: 'No Spotify connection found for this artist' }, { status: 404 });
    }

    const connection = connections[0];
    
    // Check if token is expired
    const expiresAt = new Date(connection.token_expires_at);
    if (expiresAt <= new Date()) {
      const refreshResult = await base44.functions.invoke('spotifyRefreshToken', {
        connection_id: connection.id
      });
      
      if (!refreshResult.data.success) {
        throw new Error('Failed to refresh token');
      }
      
      const updatedConnections = await base44.entities.MusicPlatformConnection.filter({ id: connection.id });
      connection.access_token = updatedConnections[0].access_token;
    }

    // Fetch user's top tracks
    const topTracksResponse = await fetch('https://api.spotify.com/v1/me/top/tracks?limit=10&time_range=short_term', {
      headers: { 'Authorization': `Bearer ${connection.access_token}` }
    });

    const topTracksData = await topTracksResponse.json();

    // Fetch recently played
    const recentlyPlayedResponse = await fetch('https://api.spotify.com/v1/me/player/recently-played?limit=50', {
      headers: { 'Authorization': `Bearer ${connection.access_token}` }
    });

    const recentlyPlayedData = await recentlyPlayedResponse.json();

    // Fetch user profile for follower count
    const profileResponse = await fetch('https://api.spotify.com/v1/me', {
      headers: { 'Authorization': `Bearer ${connection.access_token}` }
    });

    const profileData = await profileResponse.json();

    // Process top tracks
    const topTracks = topTracksData.items ? topTracksData.items.map(track => ({
      track_id: track.id,
      track_name: track.name,
      artist: track.artists[0]?.name,
      album: track.album?.name,
      popularity: track.popularity
    })) : [];

    // Create normalized analytics data
    const analyticsData = {
      artist_id,
      connection_id: connection.id,
      platform: 'spotify',
      date: new Date().toISOString().split('T')[0],
      period: 'daily',
      listeners: recentlyPlayedData.items?.length || 0,
      followers: profileData.followers?.total || 0,
      top_tracks: topTracks,
      raw_data: {
        top_tracks: topTracksData,
        recently_played: recentlyPlayedData,
        profile: profileData
      }
    };

    // Save analytics
    await base44.asServiceRole.entities.PlatformAnalytics.create(analyticsData);

    // Update last sync date
    await base44.asServiceRole.entities.MusicPlatformConnection.update(connection.id, {
      last_sync_date: new Date().toISOString(),
      status: 'connected'
    });

    return Response.json({ 
      success: true, 
      analytics: analyticsData,
      note: 'Note: Spotify Web API provides limited analytics. Full Spotify for Artists analytics require special API access.'
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});