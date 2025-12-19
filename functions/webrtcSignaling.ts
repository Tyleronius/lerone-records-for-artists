import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

const connections = new Map();

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { action, roomId, signal, targetUserId, userData } = await req.json();

    switch (action) {
      case 'join':
        // User joins a room
        if (!connections.has(roomId)) {
          connections.set(roomId, new Map());
        }
        connections.get(roomId).set(user.id, { 
          userId: user.id, 
          userName: user.full_name,
          ...userData 
        });
        
        // Get all participants
        const participants = Array.from(connections.get(roomId).values());
        
        return Response.json({
          success: true,
          participants: participants.filter(p => p.userId !== user.id)
        });

      case 'signal':
        // Forward WebRTC signal to target user
        return Response.json({
          success: true,
          message: 'Signal would be forwarded via WebSocket in production'
        });

      case 'leave':
        // User leaves the room
        if (connections.has(roomId)) {
          connections.get(roomId).delete(user.id);
          if (connections.get(roomId).size === 0) {
            connections.delete(roomId);
          }
        }
        
        return Response.json({ success: true });

      default:
        return Response.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('WebRTC signaling error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});