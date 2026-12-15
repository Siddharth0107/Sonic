import JamRoom from '../models/JamRoom.js';

// Transient map of roomCode -> Map<socketId, participantInfo>
const roomParticipants = new Map();

const generateRoomCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
};

const serializeRoom = (doc, syncPlayback = false, syncReason = 'state') => {
  const participantsMap = roomParticipants.get(doc.code);
  let livePosition = doc.position || 0;
  // Only extrapolate elapsed time when a new participant joins mid-song;
  // for live playback events, doc.position is already the exact timestamp.
  if (syncReason === 'join' && doc.isPlaying && doc.playbackUpdatedAt) {
    const elapsedSec = Math.max(0, (Date.now() - new Date(doc.playbackUpdatedAt).getTime()) / 1000);
    livePosition = livePosition + elapsedSec;
    if (doc.currentTrack?.duration > 0) {
      livePosition = Math.min(livePosition, doc.currentTrack.duration);
    }
  }

  // Deduplicate participants by userId so same account on multiple tabs/devices counts as 1 listener
  const uniqueParticipants = [];
  const seenUserIds = new Set();
  if (participantsMap) {
    for (const p of participantsMap.values()) {
      const key = String(p.userId || p.socketId);
      if (!seenUserIds.has(key)) {
        seenUserIds.add(key);
        uniqueParticipants.push(p);
      }
    }
  }

  return {
    code: doc.code,
    name: doc.name,
    hostId: doc.hostId,
    hostName: doc.hostName,
    currentTrack: doc.currentTrack,
    isPlaying: doc.isPlaying,
    position: livePosition,
    updatedAt: doc.updatedAt,
    queue: doc.queue || [],
    participants: uniqueParticipants,
    messages: (doc.messages || []).slice(-40),
    isActive: doc.isActive,
    syncPlayback,
    syncReason,
  };
};

export function setupJamSocket(io) {
  io.on('connection', (socket) => {
    let currentRoomCode = null;

    socket.on('jam:create', async ({ user, name, initialTrack }, callback) => {
      try {
        let code = generateRoomCode();
        while (await JamRoom.exists({ code })) {
          code = generateRoomCode();
        }

        const participant = {
          socketId: socket.id,
          userId: user?.id || socket.id,
          displayName: user?.displayName || user?.username || 'Host',
          avatarColor: user?.avatarColor || '#FA243C',
          isHost: true,
        };

        const roomDoc = await JamRoom.create({
          code,
          name: (name || `${participant.displayName}'s Jam`).trim(),
          hostId: String(participant.userId),
          hostName: participant.displayName,
          participantIds: [String(participant.userId)],
          currentTrack: initialTrack || null,
          isPlaying: Boolean(initialTrack),
          position: 0,
          playbackUpdatedAt: new Date(),
          queue: initialTrack ? [initialTrack] : [],
          messages: [
            {
              id: Date.now().toString(),
              system: true,
              text: `${participant.displayName} started the Jam`,
              timestamp: Date.now(),
            },
          ],
          isActive: true,
        });

        roomParticipants.set(code, new Map([[socket.id, participant]]));
        currentRoomCode = code;
        socket.join(code);

        const state = serializeRoom(roomDoc);
        if (typeof callback === 'function') callback({ ok: true, room: state });
        io.to(code).emit('jam:state', state);
      } catch (err) {
        console.error('jam:create error:', err);
        if (typeof callback === 'function') callback({ ok: false, error: 'Failed to create Jam' });
      }
    });

    socket.on('jam:join', async ({ code, user }, callback) => {
      try {
        const normalized = (code || '').trim().toUpperCase();
        const roomDoc = await JamRoom.findOne({ code: normalized, isActive: true });
        if (!roomDoc) {
          if (typeof callback === 'function') {
            callback({ ok: false, error: 'Jam room not found or has ended' });
          }
          return;
        }

        const participant = {
          socketId: socket.id,
          userId: user?.id || socket.id,
          displayName: user?.displayName || user?.username || 'Listener',
          avatarColor: user?.avatarColor || '#0A84FF',
          isHost: String(roomDoc.hostId) === String(user?.id),
        };

        if (!roomParticipants.has(normalized)) {
          roomParticipants.set(normalized, new Map());
        }
        const pMap = roomParticipants.get(normalized);

        // Avoid duplicate system message on quick page refresh by the same user
        const alreadyIn = Array.from(pMap.values()).some(
          (p) => String(p.userId) === String(participant.userId)
        );

        pMap.set(socket.id, participant);
        currentRoomCode = normalized;
        socket.join(normalized);

        if (!alreadyIn) {
          roomDoc.messages.push({
            id: `${Date.now()}-${socket.id}`,
            system: true,
            text: `${participant.displayName} joined the Jam`,
            timestamp: Date.now(),
          });
          if (roomDoc.messages.length > 80) {
            roomDoc.messages = roomDoc.messages.slice(-80);
          }
        }
        if (user?.id && !roomDoc.participantIds.includes(String(user.id))) {
          roomDoc.participantIds.push(String(user.id));
        }
        await roomDoc.save();

        const state = serializeRoom(roomDoc, true, 'join');
        if (typeof callback === 'function') callback({ ok: true, room: state });
        io.to(normalized).emit('jam:state', serializeRoom(roomDoc, false, 'state'));
      } catch (err) {
        console.error('jam:join error:', err);
        if (typeof callback === 'function') callback({ ok: false, error: 'Failed to join Jam' });
      }
    });

    socket.on('jam:sync_playback', async ({ code, currentTrack, isPlaying, position }) => {
      try {
        const normalized = (code || currentRoomCode || '').toUpperCase();
        if (!normalized) return;

        const update = { playbackUpdatedAt: new Date() };
        if (currentTrack !== undefined) update.currentTrack = currentTrack;
        if (isPlaying !== undefined) update.isPlaying = isPlaying;
        if (position !== undefined) update.position = position;

        const roomDoc = await JamRoom.findOneAndUpdate(
          { code: normalized, isActive: true },
          { $set: update },
          { new: true }
        );
        if (!roomDoc) return;

        // Broadcast to other participants only (avoid echoing back to sender)
        socket.to(normalized).emit('jam:state', serializeRoom(roomDoc, true, 'playback'));
      } catch (err) {
        console.error('jam:sync_playback error:', err);
      }
    });

    socket.on('jam:add_to_queue', async ({ code, track, addedBy }) => {
      try {
        const normalized = (code || currentRoomCode || '').toUpperCase();
        if (!normalized || !track) return;

        const roomDoc = await JamRoom.findOne({ code: normalized, isActive: true });
        if (!roomDoc) return;

        const exists = roomDoc.queue.some((t) => (t._id || t.id) === (track._id || track.id));
        if (!exists) {
          roomDoc.queue.push(track);
        }
        if (!roomDoc.currentTrack) {
          roomDoc.currentTrack = track;
          roomDoc.isPlaying = true;
          roomDoc.position = 0;
        }

        roomDoc.messages.push({
          id: `${Date.now()}-${Math.random()}`,
          system: true,
          text: `${addedBy || 'Someone'} added "${track.title}" to the Jam queue`,
          timestamp: Date.now(),
        });
        await roomDoc.save();

        io.to(normalized).emit('jam:state', serializeRoom(roomDoc));
      } catch (err) {
        console.error('jam:add_to_queue error:', err);
      }
    });

    socket.on('jam:remove_from_queue', async ({ code, trackId }) => {
      try {
        const normalized = (code || currentRoomCode || '').toUpperCase();
        if (!normalized) return;

        const roomDoc = await JamRoom.findOne({ code: normalized, isActive: true });
        if (!roomDoc) return;

        roomDoc.queue = roomDoc.queue.filter((t) => (t._id || t.id) !== trackId);
        await roomDoc.save();

        io.to(normalized).emit('jam:state', serializeRoom(roomDoc));
      } catch (err) {
        console.error('jam:remove_from_queue error:', err);
      }
    });

    socket.on('jam:reorder_queue', async ({ code, fromIndex, toIndex }) => {
      try {
        const normalized = (code || currentRoomCode || '').toUpperCase();
        if (!normalized) return;

        const roomDoc = await JamRoom.findOne({ code: normalized, isActive: true });
        if (!roomDoc || !Array.isArray(roomDoc.queue)) return;
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= roomDoc.queue.length ||
          toIndex >= roomDoc.queue.length ||
          fromIndex === toIndex
        ) {
          return;
        }

        const updated = [...roomDoc.queue];
        const [moved] = updated.splice(fromIndex, 1);
        updated.splice(toIndex, 0, moved);
        roomDoc.queue = updated;
        await roomDoc.save();

        io.to(normalized).emit('jam:state', serializeRoom(roomDoc));
      } catch (err) {
        console.error('jam:reorder_queue error:', err);
      }
    });

    socket.on('jam:chat', async ({ code, user, text }) => {
      try {
        const normalized = (code || currentRoomCode || '').toUpperCase();
        if (!normalized || !text?.trim()) return;

        const roomDoc = await JamRoom.findOne({ code: normalized, isActive: true });
        if (!roomDoc) return;

        roomDoc.messages.push({
          id: `${Date.now()}-${socket.id}`,
          system: false,
          sender: user?.displayName || user?.username || 'Listener',
          avatarColor: user?.avatarColor || '#0A84FF',
          text: text.trim().slice(0, 300),
          timestamp: Date.now(),
        });
        if (roomDoc.messages.length > 80) {
          roomDoc.messages = roomDoc.messages.slice(-80);
        }
        await roomDoc.save();

        io.to(normalized).emit('jam:state', serializeRoom(roomDoc));
      } catch (err) {
        console.error('jam:chat error:', err);
      }
    });

    // Only remove socket from active participants; NEVER end the DB Jam room on refresh/sleep!
    const detachSocket = async () => {
      if (!currentRoomCode) return;
      const pMap = roomParticipants.get(currentRoomCode);
      if (pMap) {
        pMap.delete(socket.id);
      }
      socket.leave(currentRoomCode);
      const roomDoc = await JamRoom.findOne({ code: currentRoomCode, isActive: true }).catch(() => null);
      if (roomDoc) {
        io.to(currentRoomCode).emit('jam:state', serializeRoom(roomDoc));
      }
      currentRoomCode = null;
    };

    // Explicitly end the Jam (only allowed for the host who created it)
    socket.on('jam:end', async ({ code, userId }, callback) => {
      try {
        const normalized = (code || currentRoomCode || '').toUpperCase();
        if (!normalized) return;

        const roomDoc = await JamRoom.findOne({ code: normalized, isActive: true });
        if (!roomDoc) {
          if (typeof callback === 'function') callback({ ok: false, error: 'Jam not found' });
          return;
        }
        if (String(roomDoc.hostId) !== String(userId || socket.id)) {
          if (typeof callback === 'function') {
            callback({ ok: false, error: 'Only the Jam host can end this Jam' });
          }
          return;
        }

        roomDoc.isActive = false;
        await roomDoc.save();
        roomParticipants.delete(normalized);
        io.to(normalized).emit('jam:ended', { code: normalized });
        currentRoomCode = null;
        if (typeof callback === 'function') callback({ ok: true });
      } catch (err) {
        console.error('jam:end error:', err);
        if (typeof callback === 'function') callback({ ok: false, error: 'Failed to end Jam' });
      }
    });

    socket.on('jam:find_active', async ({ userId }, callback) => {
      try {
        if (!userId) {
          if (typeof callback === 'function') callback({ ok: false });
          return;
        }
        const uid = String(userId);
        const roomDoc = await JamRoom.findOne({
          isActive: true,
          $or: [{ hostId: uid }, { participantIds: uid }],
        }).sort({ updatedAt: -1 });

        if (!roomDoc) {
          if (typeof callback === 'function') callback({ ok: false });
          return;
        }
        if (typeof callback === 'function') callback({ ok: true, code: roomDoc.code });
      } catch (err) {
        console.error('jam:find_active error:', err);
        if (typeof callback === 'function') callback({ ok: false });
      }
    });

    socket.on('jam:leave', async ({ userId } = {}) => {
      if (currentRoomCode && userId) {
        await JamRoom.updateOne(
          { code: currentRoomCode },
          { $pull: { participantIds: String(userId) } }
        ).catch(() => {});
      }
      await detachSocket();
    });
    socket.on('disconnect', detachSocket);
  });
}
