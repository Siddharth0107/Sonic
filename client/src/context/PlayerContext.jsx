import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { api, API_ORIGIN, mediaUrl } from '../api/client';

const PlayerContext = createContext(null);

export function PlayerProvider({ children, user }) {
  const audioRef = useRef(new Audio());
  const videoElementRef = useRef(null);
  const socketRef = useRef(null);
  const isRemoteSyncRef = useRef(false);
  const pendingSeekRef = useRef(null); // { trackId, position }
  const currentTrackIdRef = useRef(null);

  const [currentTrack, setCurrentTrack] = useState(null);
  const [queue, setQueue] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // 'off' | 'all' | 'one'
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [showNowPlaying, setShowNowPlaying] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [playbackError, setPlaybackError] = useState('');

  const [jamRoom, setJamRoom] = useState(null);
  const libraryTracksRef = useRef([]);

  useEffect(() => {
    api.tracks
      .list()
      .then((res) => {
        if (Array.isArray(res.tracks)) {
          libraryTracksRef.current = res.tracks;
          setCurrentTrack((prev) => {
            if (!prev) return prev;
            const fresh = res.tracks.find((t) => t._id === prev._id);
            if (fresh && !prev.captions?.length && fresh.captions?.length) {
              return { ...prev, captions: fresh.captions, captionUrl: fresh.captionUrl };
            }
            return prev;
          });
        }
      })
      .catch(() => {});
  }, []);

  const getActiveMediaEl = useCallback(() => {
    if (currentTrack?.mediaType === 'video' && videoElementRef.current) {
      return videoElementRef.current;
    }
    return audioRef.current;
  }, [currentTrack]);

  const applyPendingSeek = useCallback((el, trackId) => {
    const pending = pendingSeekRef.current;
    if (!el || !pending || !trackId || pending.trackId !== trackId) return false;
    if (el.readyState >= 1) {
      const target =
        Number.isFinite(el.duration) && el.duration > 0
          ? Math.min(pending.position, el.duration)
          : pending.position;
      if (Math.abs((el.currentTime || 0) - target) > 1.5) {
        el.currentTime = target;
        setCurrentTime(target);
      }
      pendingSeekRef.current = null;
      return true;
    }
    return false;
  }, []);

  const applyRoomState = useCallback((roomState) => {
    if (!roomState) return;
    setJamRoom(roomState);
    if (Array.isArray(roomState.queue)) {
      setQueue(roomState.queue);
    }
    if (roomState.syncPlayback && roomState.currentTrack) {
      isRemoteSyncRef.current = true;
      const incomingId = roomState.currentTrack._id;
      const freshMatch = libraryTracksRef.current.find((t) => t._id === incomingId);
      const enrichedTrack =
        freshMatch && !roomState.currentTrack.captions?.length && freshMatch.captions?.length
          ? {
              ...roomState.currentTrack,
              captions: freshMatch.captions,
              captionUrl: freshMatch.captionUrl,
            }
          : roomState.currentTrack;
      const isSameTrack = Boolean(currentTrackIdRef.current && currentTrackIdRef.current === incomingId);
      currentTrackIdRef.current = incomingId;
      setCurrentTrack((prev) => {
        if (prev && prev._id === incomingId) {
          if (!prev.captions?.length && enrichedTrack.captions?.length) {
            return { ...prev, captions: enrichedTrack.captions, captionUrl: enrichedTrack.captionUrl };
          }
          return prev;
        }
        return enrichedTrack;
      });

      const shouldPlay = Boolean(roomState.isPlaying);
      setIsPlaying(shouldPlay);

      const targetPos = Number(roomState.position) || 0;
      const shouldSeek =
        roomState.syncReason === 'playback' ||
        roomState.syncReason === 'join' ||
        !isSameTrack;

      if (shouldSeek && targetPos > 0) {
        pendingSeekRef.current = { trackId: incomingId, position: targetPos };
      }

      setTimeout(() => {
        const el =
          roomState.currentTrack.mediaType === 'video' && videoElementRef.current
            ? videoElementRef.current
            : audioRef.current;
        if (el) {
          if (shouldSeek && el.readyState >= 1) {
            if (Math.abs((el.currentTime || 0) - targetPos) > 2) {
              el.currentTime = targetPos;
              setCurrentTime(targetPos);
            }
            pendingSeekRef.current = null;
          }
          if (shouldPlay && el.paused) {
            el.play().catch(() => {});
          } else if (!shouldPlay && !el.paused) {
            el.pause();
          }
        }
        setTimeout(() => {
          isRemoteSyncRef.current = false;
        }, 500);
      }, 150);
    }
  }, []);

  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Connect Socket.io once & auto-rejoin persisted Jam (or active account Jam) on connect/reconnect
  useEffect(() => {
    const socket = io(API_ORIGIN || '/', { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    const tryAutoRejoin = () => {
      const savedCode = localStorage.getItem('sonic_jam_code');
      const currUser = userRef.current;

      if (savedCode) {
        socket.emit('jam:join', { code: savedCode, user: currUser }, (res) => {
          if (res?.ok) {
            applyRoomState(res.room);
          } else {
            localStorage.removeItem('sonic_jam_code');
            setJamRoom(null);
          }
        });
        return;
      }

      if (currUser?.id) {
        socket.emit('jam:find_active', { userId: currUser.id }, (found) => {
          if (found?.ok && found.code) {
            socket.emit('jam:join', { code: found.code, user: currUser }, (res) => {
              if (res?.ok) {
                localStorage.setItem('sonic_jam_code', res.room.code);
                applyRoomState(res.room);
              }
            });
          }
        });
      }
    };

    socket.on('connect', tryAutoRejoin);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (!socket.connected) socket.connect();
        tryAutoRejoin();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    socket.on('jam:ended', () => {
      localStorage.removeItem('sonic_jam_code');
      setJamRoom(null);
    });

    socket.on('jam:state', applyRoomState);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      socket.disconnect();
    };
  }, [applyRoomState]);

  // When user signs in (or socket finishes connecting after user loads), auto-join any active Jam on that account
  useEffect(() => {
    const socket = socketRef.current;
    if (!user?.id || !socket || jamRoom) return;
    if (localStorage.getItem('sonic_jam_code')) return;

    const findAndJoinActive = () => {
      if (localStorage.getItem('sonic_jam_code')) return;
      socket.emit('jam:find_active', { userId: user.id }, (found) => {
        if (found?.ok && found.code) {
          socket.emit('jam:join', { code: found.code, user }, (res) => {
            if (res?.ok) {
              localStorage.setItem('sonic_jam_code', res.room.code);
              applyRoomState(res.room);
            }
          });
        }
      });
    };

    if (socket.connected) {
      findAndJoinActive();
    } else {
      socket.once('connect', findAndJoinActive);
      return () => socket.off('connect', findAndJoinActive);
    }
  }, [user, jamRoom, applyRoomState]);

  // Auto-open VideoModal only when switching to a different video track
  useEffect(() => {
    currentTrackIdRef.current = currentTrack?._id || null;
    if (currentTrack?.mediaType === 'video') {
      setShowVideoModal(true);
    } else {
      setShowVideoModal(false);
    }
  }, [currentTrack?._id, currentTrack?.mediaType]);

  // Load track into audio element (when audio) or pause audio when video
  useEffect(() => {
    const audio = audioRef.current;
    if (!currentTrack) {
      audio.pause();
      return;
    }

    if (currentTrack.mediaType === 'video') {
      audio.pause();
    } else {
      const resolvedUrl = new URL(mediaUrl(currentTrack.fileUrl), window.location.origin).href;
      if (audio.src !== resolvedUrl) {
        audio.src = resolvedUrl;
        audio.load();
      }
      audio.volume = volume;
      if (isPlaying) {
        audio.play().catch(() => {
          setIsPlaying(false);
        });
      } else {
        audio.pause();
      }
    }
  }, [currentTrack, isPlaying]);

  // Sync volume
  useEffect(() => {
    audioRef.current.volume = volume;
    if (videoElementRef.current) {
      videoElementRef.current.volume = volume;
    }
  }, [volume]);

  const handleNext = useCallback(async () => {
    if (!currentTrack) return;
    if (repeat === 'one') {
      const el = getActiveMediaEl();
      if (el) {
        el.currentTime = 0;
        el.play().catch(() => {});
      }
      return;
    }

    const idx = queue.findIndex((t) => t._id === currentTrack._id);
    let nextIdx = idx + 1;
    let nextTrack = null;

    if (shuffle && queue.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * queue.length);
      } while (nextIdx === idx);
      nextTrack = queue[nextIdx];
    } else if (nextIdx < queue.length) {
      nextTrack = queue[nextIdx];
    } else if (repeat === 'all' && queue.length > 0) {
      nextTrack = queue[0];
    } else {
      // Queue ended and loop is off -> pick a shuffled track from the library (preferring same genre & mediaType)
      let lib = libraryTracksRef.current;
      if (!lib.length) {
        try {
          const res = await api.tracks.list();
          lib = res.tracks || [];
          libraryTracksRef.current = lib;
        } catch {
          lib = [];
        }
      }
      const others = lib.filter((t) => t._id !== currentTrack._id);
      const sameType = others.filter((t) => t.mediaType === currentTrack.mediaType);
      const sameGenre = sameType.filter(
        (t) => currentTrack.genre && t.genre === currentTrack.genre
      );
      const pool = sameGenre.length ? sameGenre : sameType.length ? sameType : others;

      if (pool.length > 0) {
        nextTrack = pool[Math.floor(Math.random() * pool.length)];
        setQueue((prev) => (prev.some((t) => t._id === nextTrack._id) ? prev : [...prev, nextTrack]));
        if (jamRoom && socketRef.current) {
          socketRef.current.emit('jam:add_to_queue', {
            code: jamRoom.code,
            track: nextTrack,
            addedBy: 'Autoplay',
          });
        }
      } else {
        setIsPlaying(false);
        return;
      }
    }

    if (nextTrack) {
      setCurrentTrack(nextTrack);
      setIsPlaying(true);
      api.tracks.recordPlay(nextTrack._id).catch(() => {});
      if (jamRoom && socketRef.current) {
        setJamRoom((prev) => (prev ? { ...prev, currentTrack: nextTrack, isPlaying: true } : prev));
        socketRef.current.emit('jam:sync_playback', {
          code: jamRoom.code,
          currentTrack: nextTrack,
          isPlaying: true,
          position: 0,
        });
      }
    }
  }, [queue, currentTrack, repeat, shuffle, jamRoom, getActiveMediaEl]);

  const handlePrev = useCallback(() => {
    const el = getActiveMediaEl();
    if (el && el.currentTime > 3) {
      el.currentTime = 0;
      return;
    }
    if (!queue.length || !currentTrack) return;
    const idx = queue.findIndex((t) => t._id === currentTrack._id);
    const prevIdx = idx <= 0 ? queue.length - 1 : idx - 1;
    const prevTrack = queue[prevIdx];
    if (prevTrack) {
      setCurrentTrack(prevTrack);
      setIsPlaying(true);
      if (jamRoom && socketRef.current) {
        socketRef.current.emit('jam:sync_playback', {
          code: jamRoom.code,
          currentTrack: prevTrack,
          isPlaying: true,
          position: 0,
        });
      }
    }
  }, [queue, currentTrack, jamRoom, getActiveMediaEl]);

  // Audio event listeners
  useEffect(() => {
    const audio = audioRef.current;
    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onMeta = () => {
      setDuration(audio.duration || 0);
      applyPendingSeek(audio, currentTrackIdRef.current);
    };
    const onEnded = () => handleNext();
    const onPlay = () => setPlaybackError('');
    const onError = () => {
      setIsPlaying(false);
      setPlaybackError('Could not load this audio file (it may no longer exist on the server).');
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('playing', onPlay);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('playing', onPlay);
      audio.removeEventListener('error', onError);
    };
  }, [handleNext]);

  const playTrack = useCallback(
    (track, list = null) => {
      if (!track) return;
      if (list && Array.isArray(list)) {
        setQueue(list);
      } else {
        setQueue((prev) => (prev.some((t) => t._id === track._id) ? prev : [track, ...prev]));
      }
      setCurrentTrack(track);
      setIsPlaying(true);
      setCurrentTime(0);
      api.tracks.recordPlay(track._id).catch(() => {});

      if (jamRoom && socketRef.current && !isRemoteSyncRef.current) {
        setJamRoom((prev) => (prev ? { ...prev, currentTrack: track, isPlaying: true } : prev));
        socketRef.current.emit('jam:sync_playback', {
          code: jamRoom.code,
          currentTrack: track,
          isPlaying: true,
          position: 0,
        });
      }
    },
    [jamRoom]
  );

  const togglePlay = useCallback(() => {
    if (!currentTrack) return;
    const next = !isPlaying;
    setIsPlaying(next);

    if (currentTrack.mediaType === 'video' && videoElementRef.current) {
      if (next) videoElementRef.current.play().catch(() => {});
      else videoElementRef.current.pause();
    }

    if (jamRoom && socketRef.current && !isRemoteSyncRef.current) {
      const el = getActiveMediaEl();
      socketRef.current.emit('jam:sync_playback', {
        code: jamRoom.code,
        isPlaying: next,
        position: el ? el.currentTime : currentTime,
      });
    }
  }, [currentTrack, isPlaying, jamRoom, currentTime, getActiveMediaEl]);

  const syncJamPlayback = useCallback(
    ({ isPlaying: nextPlaying, position }) => {
      if (jamRoom && socketRef.current && !isRemoteSyncRef.current) {
        socketRef.current.emit('jam:sync_playback', {
          code: jamRoom.code,
          ...(nextPlaying !== undefined ? { isPlaying: nextPlaying } : {}),
          ...(position !== undefined ? { position } : {}),
        });
      }
    },
    [jamRoom]
  );

  const seekTo = useCallback(
    (time) => {
      const el = getActiveMediaEl();
      if (el) {
        el.currentTime = time;
        setCurrentTime(time);
      }
      if (jamRoom && socketRef.current && !isRemoteSyncRef.current) {
        socketRef.current.emit('jam:sync_playback', {
          code: jamRoom.code,
          position: time,
        });
      }
    },
    [jamRoom, getActiveMediaEl]
  );

  const addToQueue = useCallback(
    (track) => {
      setQueue((prev) => (prev.some((t) => t._id === track._id) ? prev : [...prev, track]));
      if (jamRoom && socketRef.current) {
        socketRef.current.emit('jam:add_to_queue', {
          code: jamRoom.code,
          track,
          addedBy: user?.displayName || user?.username || 'Someone',
        });
      }
    },
    [jamRoom, user]
  );

  const createJam = (name) =>
    new Promise((resolve, reject) => {
      socketRef.current?.emit(
        'jam:create',
        { user, name, initialTrack: currentTrack },
        (res) => {
          if (res?.ok) {
            localStorage.setItem('sonic_jam_code', res.room.code);
            setJamRoom(res.room);
            resolve(res.room);
          } else {
            reject(new Error(res?.error || 'Failed to create Jam'));
          }
        }
      );
    });

  const joinJam = (code) =>
    new Promise((resolve, reject) => {
      socketRef.current?.emit('jam:join', { code, user }, (res) => {
        if (res?.ok) {
          localStorage.setItem('sonic_jam_code', res.room.code);
          applyRoomState(res.room);
          resolve(res.room);
        } else {
          reject(new Error(res?.error || 'Jam not found'));
        }
      });
    });

  const leaveJam = () => {
    localStorage.removeItem('sonic_jam_code');
    socketRef.current?.emit('jam:leave', { userId: userRef.current?.id });
    setJamRoom(null);
  };

  const endJam = () => {
    if (!jamRoom) return;
    socketRef.current?.emit(
      'jam:end',
      { code: jamRoom.code, userId: userRef.current?.id },
      (res) => {
        if (res?.ok) {
          localStorage.removeItem('sonic_jam_code');
          setJamRoom(null);
        }
      }
    );
  };

  const sendJamChat = (text) => {
    if (!jamRoom || !text.trim()) return;
    socketRef.current?.emit('jam:chat', { code: jamRoom.code, user, text });
  };

  const removeFromJamQueue = (trackId) => {
    if (!jamRoom) return;
    socketRef.current?.emit('jam:remove_from_queue', { code: jamRoom.code, trackId });
  };

  const reorderQueue = useCallback((fromIndex, toIndex) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
    setQueue((prev) => {
      if (fromIndex >= prev.length || toIndex >= prev.length) return prev;
      const updated = [...prev];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      return updated;
    });
  }, []);

  const reorderJamQueue = useCallback(
    (fromIndex, toIndex) => {
      if (!jamRoom || fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
      reorderQueue(fromIndex, toIndex);
      socketRef.current?.emit('jam:reorder_queue', {
        code: jamRoom.code,
        fromIndex,
        toIndex,
      });
    },
    [jamRoom, reorderQueue]
  );

  // Media Session API for OS notification bar & lock-screen background controls
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;

    const artwork = currentTrack.coverUrl
      ? [
          {
            src: new URL(mediaUrl(currentTrack.coverUrl), window.location.origin).href,
            sizes: '512x512',
            type: 'image/png',
          },
        ]
      : [];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title || 'Unknown Track',
      artist: currentTrack.artist || 'Sonic',
      album: currentTrack.album || 'Sonic Free Music',
      artwork,
    });

    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    const handlers = {
      play: () => {
        if (!isPlaying) togglePlay();
      },
      pause: () => {
        if (isPlaying) togglePlay();
      },
      previoustrack: () => handlePrev(),
      nexttrack: () => handleNext(),
      seekto: (details) => {
        if (typeof details.seekTime === 'number') {
          seekTo(details.seekTime);
        }
      },
      seekbackward: (details) => {
        const offset = details.seekOffset || 10;
        seekTo(Math.max(0, currentTime - offset));
      },
      seekforward: (details) => {
        const offset = details.seekOffset || 10;
        seekTo(Math.min(duration || currentTime + offset, currentTime + offset));
      },
    };

    Object.entries(handlers).forEach(([action, fn]) => {
      try {
        navigator.mediaSession.setActionHandler(action, fn);
      } catch {
        // Ignore unsupported action on older browsers
      }
    });

    if (duration > 0 && 'setPositionState' in navigator.mediaSession) {
      try {
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate: 1,
          position: Math.min(currentTime, duration),
        });
      } catch {
        // Ignore invalid position state
      }
    }
  }, [isPlaying, togglePlay, handlePrev, handleNext, seekTo, currentTime, duration]);

  return (
    <PlayerContext.Provider
      value={{
        user,
        currentTrack,
        queue,
        setQueue,
        isPlaying,
        setIsPlaying,
        currentTime,
        setCurrentTime,
        duration,
        setDuration,
        volume,
        setVolume,
        shuffle,
        setShuffle,
        repeat,
        setRepeat,
        showVideoModal,
        setShowVideoModal,
        showNowPlaying,
        setShowNowPlaying,
        showQueue,
        setShowQueue,
        playbackError,
        setPlaybackError,
        videoElementRef,
        pendingSeekRef,
        applyPendingSeek,
        playTrack,
        togglePlay,
        seekTo,
        syncJamPlayback,
        handleNext,
        handlePrev,
        addToQueue,
        jamRoom,
        createJam,
        joinJam,
        leaveJam,
        endJam,
        sendJamChat,
        removeFromJamQueue,
        reorderQueue,
        reorderJamQueue,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export const usePlayer = () => useContext(PlayerContext);

