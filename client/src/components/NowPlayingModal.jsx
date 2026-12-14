import React from 'react';
import {
  ChevronDown,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Heart,
  ListOrdered,
  Film,
  Radio,
  Share2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatTime, shareLink } from '../utils/format';
import CoverArt from './CoverArt';

export default function NowPlayingModal({ likedIds, onToggleLike, onNotify }) {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    setShuffle,
    repeat,
    setRepeat,
    togglePlay,
    seekTo,
    handleNext,
    handlePrev,
    showNowPlaying,
    setShowNowPlaying,
    setShowVideoModal,
    setShowQueue,
    jamRoom,
  } = usePlayer();

  if (!showNowPlaying || !currentTrack) return null;

  const isLiked = likedIds.has(currentTrack._id);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const cycleRepeat = () => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  return (
    <div
      onClick={() => setShowNowPlaying(false)}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-3xl flex flex-col items-center justify-center p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md apple-glass-elevated rounded-3xl p-6 flex flex-col gap-5 max-h-[92vh] overflow-y-auto"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setShowNowPlaying(false)}
            className="p-2 rounded-full hover:bg-white/10 text-white/75 hover:text-white cursor-pointer"
            title="Minimize"
          >
            <ChevronDown size={22} />
          </button>

          <div className="text-center">
            <p className="text-[10px] uppercase tracking-widest text-white/50 font-semibold">
              {jamRoom ? `Jam • ${jamRoom.code}` : 'Now Playing'}
            </p>
            <p className="text-xs font-medium text-white/85 truncate max-w-[200px]">
              {currentTrack.album || 'Single'}
            </p>
          </div>

          <button
            onClick={() => {
              setShowNowPlaying(false);
              setShowQueue(true);
            }}
            className="p-2 rounded-full hover:bg-white/10 text-white/75 hover:text-white cursor-pointer"
            title="Open Queue"
          >
            <ListOrdered size={20} />
          </button>
        </div>

        {/* Large Cover Art */}
        <div className="relative aspect-square w-full rounded-2xl overflow-hidden shadow-2xl shadow-black/60">
          <CoverArt
            src={currentTrack.coverUrl}
            id={currentTrack._id}
            title={currentTrack.title}
            type={currentTrack.mediaType}
            iconSize={64}
          />
          {currentTrack.mediaType === 'video' && (
            <button
              onClick={() => {
                setShowNowPlaying(false);
                setShowVideoModal(true);
              }}
              className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-black/70 backdrop-blur-md text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Film size={14} className="text-[#FA243C]" />
              Watch Video
            </button>
          )}
        </div>

        {/* Title, Artist & Like */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold truncate text-white">{currentTrack.title}</h2>
              {jamRoom && <Radio size={14} className="text-[#30D158] shrink-0" />}
            </div>
            <p className="text-sm text-white/60 truncate mt-0.5">
              {currentTrack.artist || 'Single'}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() =>
                shareLink({
                  title: currentTrack.title,
                  text: `Listen to ${currentTrack.title} on Sonic`,
                  url: `${window.location.origin}/?track=${currentTrack._id}`,
                  onCopied: onNotify,
                })
              }
              className="p-2 rounded-full hover:bg-white/10 text-white/60 hover:text-white transition cursor-pointer"
              title="Share"
            >
              <Share2 size={19} />
            </button>
            <button
              onClick={() => onToggleLike(currentTrack._id)}
              className="p-2 rounded-full hover:bg-white/10 transition cursor-pointer"
            >
              <Heart
                size={22}
                className={isLiked ? 'fill-[#FA243C] text-[#FA243C]' : 'text-white/60 hover:text-white'}
              />
            </button>
          </div>
        </div>

        {/* Seek / Progress Bar */}
        <div className="space-y-1.5">
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={currentTime}
            onChange={(e) => seekTo(Number(e.target.value))}
            className="apple-slider w-full"
            style={{
              background: `linear-gradient(to right, #ffffff ${progressPct}%, rgba(255,255,255,0.2) ${progressPct}%)`,
              borderRadius: '9999px',
              height: '4px',
            }}
          />
          <div className="flex items-center justify-between text-[11px] text-white/50 tabular-nums">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center justify-between px-2">
          <button
            onClick={() => setShuffle((s) => !s)}
            className={`p-2 rounded-full cursor-pointer transition ${
              shuffle ? 'text-[#FA243C]' : 'text-white/55 hover:text-white'
            }`}
          >
            <Shuffle size={20} />
          </button>

          <button
            onClick={handlePrev}
            className="p-2 rounded-full text-white/85 hover:text-white cursor-pointer"
          >
            <SkipBack size={26} fill="currentColor" />
          </button>

          <button
            onClick={togglePlay}
            className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition shadow-xl cursor-pointer"
          >
            {isPlaying ? (
              <Pause size={28} fill="black" />
            ) : (
              <Play size={28} fill="black" className="ml-1" />
            )}
          </button>

          <button
            onClick={handleNext}
            className="p-2 rounded-full text-white/85 hover:text-white cursor-pointer"
          >
            <SkipForward size={26} fill="currentColor" />
          </button>

          <button
            onClick={cycleRepeat}
            className={`flex items-center gap-0.5 p-2 rounded-full cursor-pointer transition ${
              repeat !== 'off' ? 'text-[#FA243C]' : 'text-white/55 hover:text-white'
            }`}
          >
            <Repeat size={20} />
            {repeat === 'one' && <span className="text-[10px] font-bold">1</span>}
          </button>
        </div>
      </div>
    </div>
  );
}

