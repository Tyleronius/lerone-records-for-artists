import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

// Store room connections and pending signals
const rooms = new Map();
const pendingSignals = new Map();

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
        if (!rooms.has(roomId)) {
          rooms.set(roomId, new Map());
          pendingSignals.set(roomId, []);
        }
        
        rooms.get(roomId).set(user.id, { 
          userId: user.id, 
          userName: user.full_name || user.email,
          joinedAt: Date.now(),
          ...userData 
        });
        
        // Get all other participants
        const participants = Array.from(rooms.get(roomId).values())
          .filter(p => p.userId !== user.id);
        
        return Response.json({
          success: true,
          participants,
          userId: user.id
        });

      case 'signal':
        // Store signal for target user to poll
        if (!pendingSignals.has(roomId)) {
          pendingSignals.set(roomId, []);
        }
        
        pendingSignals.get(roomId).push({
          from: user.id,
          to: targetUserId,
          signal,
          timestamp: Date.now()
        });
        
        // Clean old signals (older than 30 seconds)
        const signals = pendingSignals.get(roomId);
        const now = Date.now();
        pendingSignals.set(
          roomId, 
          signals.filter(s => now - s.timestamp < 30000)
        );
        
        return Response.json({ success: true });

      case 'poll':
        // Get pending signals for this user
        const userSignals = (pendingSignals.get(roomId) || [])
          .filter(s => s.to === user.id);
        
        // Remove returned signals
        if (pendingSignals.has(roomId)) {
          pendingSignals.set(
            roomId,
            pendingSignals.get(roomId).filter(s => s.to !== user.id)
          );
        }
        
        // Get current participants
        const currentParticipants = rooms.has(roomId) 
          ? Array.from(rooms.get(roomId).values()).filter(p => p.userId !== user.id)
          : [];
        
        return Response.json({
          success: true,
          signals: userSignals,
          participants: currentParticipants
        });

      case 'leave':
        // User leaves the room
        if (rooms.has(roomId)) {
          rooms.get(roomId).delete(user.id);
          if (rooms.get(roomId).size === 0) {
            rooms.delete(roomId);
            pendingSignals.delete(roomId);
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