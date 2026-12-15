import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Heart,
  Radio,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Captions,
  Upload,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  MoreVertical,
  Download,
  Gauge,
  PictureInPicture2,
  MessageSquare,
  Send,
  PanelRightClose,
  Sun,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { mediaUrl } from '../api/client';
import EmojiPickerButton from './EmojiPicker';
import { getQuickRepliesForUser } from '../utils/quickReplies';

function formatVideoTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

function srtToVtt(srtText) {
  return (
    'WEBVTT\n\n' +
    srtText
      .replace(/\r\n/g, '\n')
      .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')
  );
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export default function VideoModal({ likedIds, onToggleLike }) {
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [selectedCaptionIdx, setSelectedCaptionIdx] = useState(0); // -1 = Off, 0+ = track index
  const [captionOffset, setCaptionOffset] = useState(0); // seconds
  const [localCaptions, setLocalCaptions] = useState([]); // [{ label, srclang, url }]
  const [showCaptionMenu, setShowCaptionMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isHoveringControls, setIsHoveringControls] = useState(false);
  const [showJamChat, setShowJamChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [hasUnreadChat, setHasUnreadChat] = useState(false);
  const [brightnessBoost, setBrightnessBoost] = useState(1); // 1.0 = 100%, up to 2.5 = 250%
  const [showBrightnessMenu, setShowBrightnessMenu] = useState(false);
  const [activeCueLines, setActiveCueLines] = useState([]);

  const captionInputRef = useRef(null);
  const captionMenuRef = useRef(null);
  const brightnessMenuRef = useRef(null);
  const playerContainerRef = useRef(null);
  const moreMenuRef = useRef(null);
  const hideTimerRef = useRef(null);
  const chatEndRef = useRef(null);
  const lastMsgCountRef = useRef(0);

  const {
    user,
    currentTrack,
    showVideoModal,
    setShowVideoModal,
    videoElementRef,
    pendingSeekRef,
    applyPendingSeek,
    isPlaying,
    setIsPlaying,
    currentTime,
    setCurrentTime,
    duration,
    setDuration,
    togglePlay,
    seekTo,
    handleNext,
    volume,
    setVolume,
    addToQueue,
    jamRoom,
    syncJamPlayback,
    sendJamChat,
  } = usePlayer();

  // Clear local subtitle blobs when switching tracks
  // Track fullscreen state
  useEffect(() => {
    setLocalCaptions((prev) => {
      prev.forEach((c) => URL.revokeObjectURL(c.url));
      return [];
    });
    setSelectedCaptionIdx(0);
    setCaptionOffset(0);
    setPlaybackRate(1);
    setShowMoreMenu(false);
    setShowCaptionMenu(false);
  }, [currentTrack?._id]);

  // Close menus when clicking outside
  useEffect(() => {
    if (!showMoreMenu && !showCaptionMenu && !showBrightnessMenu) return;
    const onDown = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setShowMoreMenu(false);
      }
      if (captionMenuRef.current && !captionMenuRef.current.contains(e.target)) {
        setShowCaptionMenu(false);
      }
      if (brightnessMenuRef.current && !brightnessMenuRef.current.contains(e.target)) {
        setShowBrightnessMenu(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [showMoreMenu, showCaptionMenu, showBrightnessMenu]);

  // Auto-scroll Jam Chat & track unread badge when collapsed
  useEffect(() => {
    const msgs = jamRoom?.messages || [];
    if (msgs.length > lastMsgCountRef.current) {
      const latest = msgs[msgs.length - 1];
      if (!showJamChat && latest && !latest.system) {
        setHasUnreadChat(true);
      }
      if (showJamChat) {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
    lastMsgCountRef.current = msgs.length;
  }, [jamRoom?.messages, showJamChat]);

  useEffect(() => {
    if (!showVideoModal) {
      setShowJamChat(false);
    }
  }, [showVideoModal]);

  useEffect(() => {
    if (showJamChat) {
      setHasUnreadChat(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'auto' }), 50);
    }
  }, [showJamChat]);

  const handleSendJamChat = (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sendJamChat(chatText);
    setChatText('');
  };
  // Track fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // VLC-style auto-hide controls after 10s of inactivity while playing
  const resetControlsTimer = () => {
    setShowControls(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (isPlaying && !isHoveringControls && !showCaptionMenu && !showMoreMenu && !showBrightnessMenu) {
      hideTimerRef.current = setTimeout(() => {
        setShowControls(false);
      }, 10000);
    }
  };

  // Track fullscreen state
  useEffect(() => {
    if (!showVideoModal) return;
    if (!isPlaying || isHoveringControls || showCaptionMenu || showMoreMenu || showBrightnessMenu) {
      setShowControls(true);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      return;
    }
    hideTimerRef.current = setTimeout(() => {
      setShowControls(false);
    }, 10000);
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [showVideoModal, isPlaying, isHoveringControls, showCaptionMenu, showMoreMenu, showBrightnessMenu]);

  const serverCaptions =
    Array.isArray(currentTrack?.captions) && currentTrack.captions.length > 0
      ? currentTrack.captions.map((c) => ({
          label: c.label || 'Captions',
          srclang: c.srclang || 'en',
          url: mediaUrl(c.url),
        }))
      : currentTrack?.captionUrl
      ? [{ label: 'English', srclang: 'en', url: mediaUrl(currentTrack.captionUrl) }]
      : [];

  const availableCaptions = [...serverCaptions, ...localCaptions];

  // Sync play/pause, volume & playbackRate
  // Track fullscreen state
  useEffect(() => {
    const vid = videoElementRef.current;
    if (!vid || !currentTrack || currentTrack.mediaType !== 'video') return;
    vid.volume = volume;
    vid.playbackRate = playbackRate;
    if (isPlaying && vid.paused) {
      vid
        .play()
        .then(() => setAutoplayBlocked(false))
        .catch(() => setAutoplayBlocked(true));
    } else if (!isPlaying && !vid.paused) {
      vid.pause();
      setAutoplayBlocked(false);
    }
  }, [currentTrack, isPlaying, volume, playbackRate, videoElementRef]);

  // Sync caption track cues (use 'hidden' mode + custom crisp overlay so there is zero line gap)
  useEffect(() => {
    const vid = videoElementRef.current;
    if (!vid || !vid.textTracks) return;

    const readActiveCues = () => {
      const tracks = vid.textTracks;
      const activeTrack = selectedCaptionIdx >= 0 ? tracks[selectedCaptionIdx] : null;
      if (!activeTrack || !activeTrack.activeCues) {
        setActiveCueLines([]);
        return;
      }
      const lines = Array.from(activeTrack.activeCues)
        .map((c) => (c.text || '').replace(/<[^>]+>/g, '').trim())
        .filter(Boolean);
      setActiveCueLines(lines);
    };

    const syncTracks = () => {
      const tracks = vid.textTracks;
      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        const isActive = selectedCaptionIdx === i;
        if (track.cues) {
          for (let j = 0; j < track.cues.length; j++) {
            const cue = track.cues[j];
            if (cue.__origStart === undefined) {
              cue.__origStart = cue.startTime;
              cue.__origEnd = cue.endTime;
            }
            cue.startTime = Math.max(0, cue.__origStart + captionOffset);
            cue.endTime = Math.max(0.05, cue.__origEnd + captionOffset);
          }
        }
        // 'hidden' keeps cuechange events firing while letting our custom overlay render cleanly
        track.mode = isActive ? 'hidden' : 'disabled';
        track.oncuechange = isActive ? readActiveCues : null;
      }
      readActiveCues();
    };

    syncTracks();
    const timer = setTimeout(syncTracks, 400);
    vid.textTracks.addEventListener?.('addtrack', syncTracks);
    return () => {
      clearTimeout(timer);
      vid.textTracks?.removeEventListener?.('addtrack', syncTracks);
    };
  }, [selectedCaptionIdx, captionOffset, availableCaptions.length, currentTrack?._id, videoElementRef]);

  // Keyboard shortcuts when video modal is open
  // Track fullscreen state
  useEffect(() => {
    if (!showVideoModal || !currentTrack || currentTrack.mediaType !== 'video') return;
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const vid = videoElementRef.current;
        const pos = vid ? vid.currentTime : currentTime;
        seekTo(Math.max(0, pos - 10));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const vid = videoElementRef.current;
        const pos = vid ? vid.currentTime : currentTime;
        const maxDur = vid?.duration || duration || pos + 10;
        seekTo(Math.min(maxDur, pos + 10));
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showVideoModal, currentTrack, currentTime, duration, seekTo, togglePlay, videoElementRef]);

  // Keep <video> mounted while a video track is active so minimizing the popup
  // continues background playback and reopening resumes seamlessly without resetting to 0:00.
  if (!currentTrack || currentTrack.mediaType !== 'video') {
    return null;
  }

  const isLiked = likedIds.has(currentTrack._id);

  const handleSkip = (deltaSeconds) => {
    const vid = videoElementRef.current;
    const pos = vid ? vid.currentTime : currentTime;
    const maxDur = vid?.duration || duration || pos + Math.max(0, deltaSeconds);
    const nextPos = Math.max(0, Math.min(maxDur, pos + deltaSeconds));
    seekTo(nextPos);
  };

  const handleLoadLocalCaption = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const isSrt = /\.srt$/i.test(file.name);
    const vtt = isSrt ? srtToVtt(text) : text;
    const blob = new Blob([vtt], { type: 'text/vtt' });
    const url = URL.createObjectURL(blob);
    setLocalCaptions((prev) => {
      const next = [...prev, { label: file.name, srclang: 'en', url }];
      setSelectedCaptionIdx(serverCaptions.length + next.length - 1);
      return next;
    });
    setShowCaptionMenu(false);
    e.target.value = '';
  };

  const handleFullscreen = () => {
    const container = playerContainerRef.current;
    const vid = videoElementRef.current;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
      return;
    }
    if (container?.requestFullscreen) {
      container.requestFullscreen().catch(() => {
        vid?.webkitEnterFullscreen?.();
      });
    } else if (vid?.webkitEnterFullscreen) {
      vid.webkitEnterFullscreen();
    }
  };

  const handlePictureInPicture = async () => {
    const vid = videoElementRef.current;
    if (!vid) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled && vid.requestPictureInPicture) {
        await vid.requestPictureInPicture();
      }
    } catch {
      // Ignore if PiP is blocked/unsupported
    }
    setShowMoreMenu(false);
  };

  const handleDownload = () => {
    const url = mediaUrl(currentTrack.fileUrl);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentTrack.title || 'video'}.mp4`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setShowMoreMenu(false);
  };

  const handleSpeedChange = (speed) => {
    setPlaybackRate(speed);
    if (videoElementRef.current) {
      videoElementRef.current.playbackRate = speed;
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      onClick={() => setShowVideoModal(false)}
      onMouseMove={resetControlsTimer}
      onTouchStart={resetControlsTimer}
      className={`fixed inset-0 z-50 bg-black/80 backdrop-blur-2xl flex items-center justify-center p-3 sm:p-4 transition-opacity duration-200 ${
        showVideoModal ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none -z-10'
      }`}
    >
      <div
        ref={playerContainerRef}
        onClick={(e) => e.stopPropagation()}
        onMouseMove={resetControlsTimer}
        onTouchStart={resetControlsTimer}
        onMouseLeave={() => {
          if (isPlaying && !showCaptionMenu && !showMoreMenu) {
            setShowControls(false);
          }
        }}
        className={`w-full apple-glass-elevated overflow-hidden flex flex-col md:flex-row relative ${
          isFullscreen
            ? 'rounded-none max-w-none h-full bg-black'
            : showJamChat && jamRoom
            ? 'max-w-6xl rounded-3xl'
            : 'max-w-4xl rounded-3xl'
        } ${!showControls && isPlaying ? 'cursor-none' : ''}`}
      >
        <div
          className={`bg-black w-full relative overflow-hidden ${
            isFullscreen ? 'flex-1 min-h-0' : 'aspect-video flex-1'
          } ${!showControls && isPlaying ? 'cursor-none' : ''}`}
        >
          {/* Top info bar overlay (auto-hides with bottom bar) */}
          <div
            onMouseEnter={() => {
              setIsHoveringControls(true);
              setShowControls(true);
            }}
            onMouseLeave={() => {
              setIsHoveringControls(false);
              resetControlsTimer();
            }}
            className={`absolute top-0 inset-x-0 z-20 px-4 sm:px-5 pt-3.5 pb-8 bg-gradient-to-b from-black/85 via-black/45 to-transparent flex items-center justify-between gap-2 transition-all duration-300 ${
              showControls
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 -translate-y-2 pointer-events-none'
            }`}
          >
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-white truncate drop-shadow">
                {currentTrack.title}
              </h3>
              <p className="text-xs text-white/65 truncate drop-shadow">
                {currentTrack.artist || 'Single'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => onToggleLike(currentTrack._id)}
                className="p-2 rounded-full bg-black/40 hover:bg-white/20 transition cursor-pointer"
                title={isLiked ? 'Unlike Video' : 'Like Video'}
              >
                <Heart
                  size={18}
                  className={isLiked ? 'fill-[#FA243C] text-[#FA243C]' : 'text-white/85'}
                />
              </button>
              {jamRoom && (
                <button
                  type="button"
                  onClick={() => setShowJamChat((v) => !v)}
                  className={`relative p-2 rounded-full transition cursor-pointer ${
                    showJamChat
                      ? 'bg-[#0A84FF] text-white'
                      : 'bg-black/40 hover:bg-white/20 text-white/85'
                  }`}
                  title={showJamChat ? 'Hide Jam Chat' : 'Show Jam Chat'}
                >
                  <MessageSquare size={18} />
                  {hasUnreadChat && !showJamChat && (
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#FA243C]" />
                  )}
                </button>
              )}
              {jamRoom && (
                <button
                  onClick={() => addToQueue(currentTrack)}
                  className="px-3 py-1.5 rounded-full bg-[#30D158]/25 text-[#30D158] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Radio size={14} />
                  <span className="hidden sm:inline">In Jam</span>
                </button>
              )}
              <button
                onClick={() => {
                  if (document.fullscreenElement) document.exitFullscreen?.();
                  setShowVideoModal(false);
                }}
                className="p-2 rounded-full bg-black/40 hover:bg-white/20 text-white/85 hover:text-white transition cursor-pointer"
                title="Minimize (keep playing in background)"
              >
                <X size={18} />
              </button>
            </div>
          </div>
          <video
            ref={videoElementRef}
            src={mediaUrl(currentTrack.fileUrl)}
            crossOrigin="anonymous"
            preload="metadata"
            playsInline
            onClick={() => {
              resetControlsTimer();
              togglePlay();
            }}
            onLoadedMetadata={(e) => {
              setDuration(e.currentTarget.duration || 0);
              applyPendingSeek(e.currentTarget, currentTrack._id);
            }}
            onCanPlay={(e) => {
              applyPendingSeek(e.currentTarget, currentTrack._id);
              if (isPlaying && e.currentTarget.paused) {
                e.currentTarget
                  .play()
                  .then(() => setAutoplayBlocked(false))
                  .catch(() => setAutoplayBlocked(true));
              }
            }}
            onPlay={(e) => {
              setAutoplayBlocked(false);
              setIsPlaying(true);
              const waitingSeek = pendingSeekRef.current?.trackId === currentTrack._id;
              if (!waitingSeek && e.currentTarget.readyState >= 2) {
                syncJamPlayback({ isPlaying: true, position: e.currentTarget.currentTime || 0 });
              }
            }}
            onPause={(e) => {
              setIsPlaying(false);
              if (!e.currentTarget.ended && e.currentTarget.readyState >= 2) {
                syncJamPlayback({ isPlaying: false, position: e.currentTarget.currentTime || 0 });
              }
            }}
            onSeeked={(e) => {
              if (pendingSeekRef.current?.trackId === currentTrack._id) return;
              syncJamPlayback({ position: e.currentTarget.currentTime || 0 });
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
            onEnded={handleNext}
            style={{
              filter:
                brightnessBoost !== 1
                  ? `brightness(${brightnessBoost}) contrast(1.06)`
                  : undefined,
            }}
            className={`w-full h-full object-contain ${
              !showControls && isPlaying ? 'cursor-none' : 'cursor-pointer'
            }`}
          >
            {availableCaptions.map((cap, idx) => (
              <track
                key={`${cap.url}-${idx}`}
                kind="subtitles"
                src={cap.url}
                label={cap.label}
                srclang={cap.srclang || 'en'}
                default={selectedCaptionIdx === idx}
              />
            ))}
          </video>

          {/* Custom tight cinema subtitle overlay */}
          {selectedCaptionIdx >= 0 && activeCueLines.length > 0 && (
            <div
              className={`pointer-events-none absolute inset-x-4 flex flex-col items-center text-center z-10 transition-all duration-200 ${
                showControls ? 'bottom-20 sm:bottom-24' : 'bottom-4 sm:bottom-6'
              }`}
            >
              {activeCueLines.map((line, i) => (
                <p
                  key={i}
                  className="text-white text-xs sm:text-sm md:text-base font-medium leading-tight whitespace-pre-line max-w-2xl"
                  style={{
                    textShadow:
                      '0 1px 4px rgba(0,0,0,0.98), 0 0 2px rgba(0,0,0,0.98), 1px 1px 2px rgba(0,0,0,0.95)',
                  }}
                >
                  {line}
                </p>
              ))}
            </div>
          )}

          {autoplayBlocked && isPlaying && (
            <button
              type="button"
              onClick={() => {
                applyPendingSeek(videoElementRef.current, currentTrack._id);
                videoElementRef.current?.play().then(() => setAutoplayBlocked(false)).catch(() => {});
              }}
              className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 text-white cursor-pointer"
            >
              <span className="w-14 h-14 rounded-full bg-[#FA243C] flex items-center justify-center shadow-xl">
                <Play size={24} fill="white" className="ml-1" />
              </span>
              <span className="text-xs font-medium text-white/85">Tap to Sync Video Playback</span>
            </button>
          )}

          {/* VLC-style auto-hiding overlay controls bar */}
          <div
            onMouseEnter={() => {
              setIsHoveringControls(true);
              setShowControls(true);
            }}
            onMouseLeave={() => {
              setIsHoveringControls(false);
              resetControlsTimer();
            }}
            className={`absolute bottom-0 inset-x-0 px-4 sm:px-5 pt-8 pb-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent space-y-2.5 transition-all duration-300 ${
              showControls
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-2 pointer-events-none'
            }`}
          >
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] tabular-nums text-white/65 min-w-[44px]">
              {formatVideoTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={1}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => seekTo(Number(e.target.value))}
              style={{ '--progress': `${progressPct}%` }}
              className="sonic-range flex-1"
              aria-label="Seek video"
            />
            <span className="text-[11px] tabular-nums text-white/65 min-w-[44px] text-right">
              {formatVideoTime(duration)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSkip(-10)}
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                title="Rewind 10 seconds"
              >
                <RotateCcw size={14} />
                10s
              </button>

              <button
                type="button"
                onClick={togglePlay}
                className="w-9 h-9 rounded-full bg-white text-black hover:scale-105 flex items-center justify-center transition cursor-pointer"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause size={16} fill="black" /> : <Play size={16} fill="black" className="ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={() => handleSkip(10)}
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                title="Forward 10 seconds"
              >
                10s
                <RotateCw size={14} />
              </button>

              <button
                type="button"
                onClick={() => setVolume(volume > 0 ? 0 : 0.85)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer hidden sm:flex"
                title={volume > 0 ? 'Mute' : 'Unmute'}
              >
                {volume > 0 ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={captionInputRef}
                type="file"
                accept=".vtt,.srt,text/vtt,application/x-subrip"
                onChange={handleLoadLocalCaption}
                className="hidden"
              />

              {/* Software Brightness Booster */}
              <div className="relative" ref={brightnessMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowBrightnessMenu((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                    brightnessBoost > 1
                      ? 'bg-[#FFD60A]/25 text-[#FFD60A] border border-[#FFD60A]/40'
                      : 'bg-white/10 text-white/80 hover:bg-white/20'
                  }`}
                  title="Brightness Booster"
                >
                  <Sun size={14} />
                  <span className="hidden sm:inline">
                    {Math.round(brightnessBoost * 100)}%
                  </span>
                </button>

                {showBrightnessMenu && (
                  <div className="absolute right-0 bottom-11 w-56 rounded-2xl bg-[#1c1c1e] border border-white/15 shadow-2xl p-3 z-50 text-xs text-white space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-white/85 flex items-center gap-1.5">
                        <Sun size={13} className="text-[#FFD60A]" />
                        Brightness Boost
                      </span>
                      <span className="tabular-nums text-[#FFD60A] font-semibold">
                        {Math.round(brightnessBoost * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={2.5}
                      step={0.1}
                      value={brightnessBoost}
                      onChange={(e) => setBrightnessBoost(Number(e.target.value))}
                      style={{ '--progress': `${((brightnessBoost - 1) / 1.5) * 100}%` }}
                      className="sonic-range w-full"
                      aria-label="Brightness boost"
                    />
                    <div className="flex items-center justify-between gap-1">
                      {[1, 1.4, 1.8, 2.2].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setBrightnessBoost(val)}
                          className={`flex-1 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                            Math.abs(brightnessBoost - val) < 0.05
                              ? 'bg-[#FFD60A] text-black'
                              : 'bg-white/8 text-white/75 hover:bg-white/15'
                          }`}
                        >
                          {Math.round(val * 100)}%
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Captions (CC) selector menu */}
              <div className="relative" ref={captionMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowCaptionMenu((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                    selectedCaptionIdx >= 0 && availableCaptions.length > 0
                      ? 'bg-[#FA243C]/25 text-[#FA243C] border border-[#FA243C]/40'
                      : 'bg-white/10 text-white/80 hover:bg-white/20'
                  }`}
                  title="Captions / Subtitles"
                >
                  <Captions size={14} />
                  <span>CC</span>
                </button>

                {showCaptionMenu && (
                  <div className="absolute right-0 bottom-11 w-56 rounded-2xl bg-[#1c1c1e] border border-white/15 shadow-2xl p-1.5 z-50 text-xs text-white">
                    <p className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-white/45 font-semibold">
                      Captions
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCaptionIdx(-1);
                        setShowCaptionMenu(false);
                      }}
                      className={`w-full px-3 py-2 rounded-xl flex items-center justify-between text-left transition cursor-pointer ${
                        selectedCaptionIdx === -1
                          ? 'bg-[#FA243C]/20 text-[#FA243C] font-medium'
                          : 'hover:bg-white/10 text-white/85'
                      }`}
                    >
                      <span>Off</span>
                      {selectedCaptionIdx === -1 && <span>✓</span>}
                    </button>

                    {availableCaptions.map((cap, idx) => (
                      <button
                        key={`${cap.label}-${idx}`}
                        type="button"
                        onClick={() => {
                          setSelectedCaptionIdx(idx);
                          setShowCaptionMenu(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl flex items-center justify-between text-left transition cursor-pointer ${
                          selectedCaptionIdx === idx
                            ? 'bg-[#FA243C]/20 text-[#FA243C] font-medium'
                            : 'hover:bg-white/10 text-white/85'
                        }`}
                      >
                        <span className="truncate">{cap.label}</span>
                        {selectedCaptionIdx === idx && <span className="shrink-0 ml-2">✓</span>}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => captionInputRef.current?.click()}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2 text-left border-t border-white/10 mt-1 text-white/80 transition cursor-pointer"
                    >
                      <Upload size={13} />
                      <span>Load .vtt / .srt file</span>
                    </button>

                    {selectedCaptionIdx >= 0 && availableCaptions.length > 0 && (
                      <div className="px-3 py-2 border-t border-white/10 mt-1">
                        <div className="flex items-center justify-between text-[11px] text-white/65 mb-1.5">
                          <span>Caption sync</span>
                          <span className="tabular-nums text-white/90">
                            {captionOffset > 0 ? `+${captionOffset.toFixed(1)}s` : `${captionOffset.toFixed(1)}s`}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setCaptionOffset((v) => Math.round((v - 0.5) * 10) / 10)}
                            className="flex-1 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-medium cursor-pointer"
                          >
                            -0.5s
                          </button>
                          <button
                            type="button"
                            onClick={() => setCaptionOffset(0)}
                            className="px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] text-white/70 cursor-pointer"
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            onClick={() => setCaptionOffset((v) => Math.round((v + 0.5) * 10) / 10)}
                            className="flex-1 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-medium cursor-pointer"
                          >
                            +0.5s
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleFullscreen}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer"
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              >
                {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
              </button>

              {/* 3-dot Menu: Download, Playback speed, Picture in picture */}
              <div className="relative" ref={moreMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowMoreMenu((v) => !v)}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer"
                  title="More options"
                >
                  <MoreVertical size={15} />
                </button>

                {showMoreMenu && (
                  <div className="absolute right-0 bottom-11 w-56 rounded-2xl bg-[#1c1c1e] border border-white/15 shadow-2xl p-1.5 z-50 text-xs text-white">
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-left transition cursor-pointer"
                    >
                      <Download size={14} className="text-white/75" />
                      <span>Download</span>
                    </button>

                    <div className="px-3 py-2 border-t border-white/10 mt-1">
                      <div className="flex items-center gap-2 text-white/75 mb-1.5">
                        <Gauge size={14} />
                        <span>Playback speed ({playbackRate}x)</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {SPEED_OPTIONS.map((spd) => (
                          <button
                            key={spd}
                            type="button"
                            onClick={() => handleSpeedChange(spd)}
                            className={`py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                              playbackRate === spd
                                ? 'bg-[#FA243C] text-white'
                                : 'bg-white/8 text-white/75 hover:bg-white/15'
                            }`}
                          >
                            {spd}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handlePictureInPicture}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-left border-t border-white/10 mt-1 transition cursor-pointer"
                    >
                      <PictureInPicture2 size={14} className="text-white/75" />
                      <span>Picture in picture</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          </div>
        </div>

        {/* Collapsible YouTube-Live-Chat style Jam Chat sidebar */}
        {jamRoom && showJamChat && (
          <div
            className={`w-full md:w-80 h-64 shrink-0 border-t md:border-t-0 md:border-l border-white/10 bg-[#111113] flex flex-col min-h-0 ${
              isFullscreen ? 'md:h-full' : 'md:h-0 md:min-h-full'
            }`}
          >
            <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-[#30D158] animate-pulse shrink-0" />
                <span className="text-xs font-semibold text-white truncate">Live Jam Chat</span>
                <span className="text-[11px] text-white/45 shrink-0">
                  ({jamRoom.participants?.length || 1})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowJamChat(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
                title="Collapse Chat"
              >
                <PanelRightClose size={15} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2.5 space-y-2">
              {(jamRoom.messages || []).length === 0 ? (
                <p className="text-xs text-white/40 text-center py-6">
                  Say hi to everyone in the Jam!
                </p>
              ) : (
                (jamRoom.messages || []).map((m) =>
                  m.system ? (
                    <p key={m.id} className="text-[11px] text-center text-white/40 py-0.5">
                      {m.text}
                    </p>
                  ) : (
                    <div key={m.id} className="flex items-start gap-2 text-xs leading-snug">
                      <span className="font-semibold text-[#0A84FF] shrink-0">
                        {m.sender}:
                      </span>
                      <span className="text-white/90 break-words">{m.text}</span>
                    </div>
                  )
                )
              )}
              <div ref={chatEndRef} />
            </div>

            {getQuickRepliesForUser(user).length > 0 && (
              <div className="px-2.5 py-1.5 border-t border-white/10 bg-black/20 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                {getQuickRepliesForUser(user).map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    onClick={() => sendJamChat(reply)}
                    className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-[#0A84FF]/30 border border-white/10 text-[11px] text-white/90 whitespace-nowrap transition cursor-pointer shrink-0"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={handleSendJamChat}
              className="p-2.5 border-t border-white/10 flex items-center gap-1.5 bg-black/30"
            >
              <EmojiPickerButton
                align="left"
                onSelect={(emoji) => setChatText((prev) => `${prev}${emoji}`)}
              />
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Chat in Jam..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded-full bg-white/8 border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#0A84FF]"
              />
              <button
                type="submit"
                disabled={!chatText.trim()}
                className="p-2 rounded-full bg-[#0A84FF] hover:bg-[#1e8eff] disabled:opacity-40 text-white transition cursor-pointer shrink-0"
                title="Send"
              >
                <Send size={13} />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
