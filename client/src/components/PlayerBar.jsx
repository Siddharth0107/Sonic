import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Heart,
  ListOrdered,
  Volume2,
  VolumeX,
  Film,
  Radio,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../utils/format';
import CoverArt from './CoverArt';

export default function PlayerBar({ likedIds, onToggleLike }) {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    setVolume,
    shuffle,
    setShuffle,
    repeat,
    setRepeat,
    togglePlay,
    seekTo,
    handleNext,
    handlePrev,
    setShowVideoModal,
    setShowNowPlaying,
    showQueue,
    setShowQueue,
    jamRoom,
  } = usePlayer();

  if (!currentTrack) return null;

  const isLiked = likedIds.has(currentTrack._id);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const cycleRepeat = () => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  return (
    <div className="fixed bottom-14 md:bottom-4 left-3 right-3 md:left-68 md:right-5 z-30 apple-glass-elevated rounded-2xl overflow-hidden">
      {/* Thin Spotify-style progress bar on mobile */}
      <div className="sm:hidden w-full h-0.5 bg-white/15">
        <div
          className="h-full bg-[#FA243C] transition-all duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Track Info (click artwork/name to open Now Playing Card) */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 md:flex-none md:w-1/3">
          <button
            onClick={() =>
              currentTrack.mediaType === 'video'
                ? setShowVideoModal(true)
                : setShowNowPlaying(true)
            }
            className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-xl overflow-hidden shrink-0 cursor-pointer"
            title="Open Now Playing"
          >
            <CoverArt
              src={currentTrack.coverUrl}
              id={currentTrack._id}
              title={currentTrack.title}
              type={currentTrack.mediaType}
              iconSize={18}
            />
            {currentTrack.mediaType === 'video' && (
              <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                <Film size={16} className="text-white" />
              </div>
            )}
          </button>

          <button
            onClick={() => setShowNowPlaying(true)}
            className="min-w-0 text-left cursor-pointer flex-1"
            title="Open Now Playing"
          >
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-medium truncate text-white">{currentTrack.title}</p>
              {jamRoom && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#30D158]/20 text-[#30D158] text-[10px] font-medium shrink-0">
                  <Radio size={10} />
                  JAM
                </span>
              )}
            </div>
            <p className="text-xs text-white/55 truncate">{currentTrack.artist || 'Single'}</p>
          </button>

          <button
            onClick={() => onToggleLike(currentTrack._id)}
            className="p-1.5 rounded-full hover:bg-white/10 transition cursor-pointer shrink-0"
            title={isLiked ? 'Unlike' : 'Like'}
          >
            <Heart
              size={17}
              className={isLiked ? 'fill-[#FA243C] text-[#FA243C]' : 'text-white/55 hover:text-white'}
            />
          </button>
        </div>

        {/* Center: Playback Controls & Scrubber */}
        <div className="flex flex-col items-center gap-1.5 md:flex-1 max-w-xl">
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              onClick={() => setShuffle((s) => !s)}
              className={`hidden sm:block p-1 rounded-full transition cursor-pointer ${
                shuffle ? 'text-[#FA243C]' : 'text-white/50 hover:text-white'
              }`}
              title="Shuffle"
            >
              <Shuffle size={15} />
            </button>

            <button
              onClick={handlePrev}
              className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Previous"
            >
              <SkipBack size={18} />
            </button>

            <button
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition shadow-md cursor-pointer"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause size={18} fill="black" /> : <Play size={18} fill="black" className="ml-0.5" />}
            </button>

            <button
              onClick={handleNext}
              className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Next"
            >
              <SkipForward size={18} />
            </button>

            <button
              onClick={cycleRepeat}
              className={`hidden sm:flex items-center gap-0.5 p-1 rounded-full transition cursor-pointer ${
                repeat !== 'off' ? 'text-[#FA243C]' : 'text-white/50 hover:text-white'
              }`}
              title={`Repeat: ${repeat}`}
            >
              <Repeat size={15} />
              {repeat === 'one' && <span className="text-[9px] font-bold">1</span>}
            </button>
          </div>

          <div className="w-full hidden sm:flex items-center gap-2 text-[11px] text-white/45">
            <span className="w-9 text-right tabular-nums">{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.5}
              value={currentTime}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="apple-slider flex-1"
              style={{
                background: `linear-gradient(to right, #FA243C ${progressPct}%, rgba(255,255,255,0.16) ${progressPct}%)`,
                borderRadius: '9999px',
                height: '4px',
              }}
            />
            <span className="w-9 tabular-nums">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Right: Queue (always visible incl. mobile!), Video toggle, Volume */}
        <div className="flex items-center justify-end gap-2 sm:gap-3 md:w-1/4 shrink-0">
          {currentTrack.mediaType === 'video' && (
            <button
              onClick={() => setShowVideoModal(true)}
              className="hidden md:flex px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white items-center gap-1.5 cursor-pointer"
            >
              <Film size={14} />
              Video
            </button>
          )}

          <button
            onClick={() => setShowQueue((q) => !q)}
            className={`p-1.5 rounded-lg transition cursor-pointer ${
              showQueue ? 'bg-white/15 text-[#FA243C]' : 'text-white/65 hover:text-white hover:bg-white/10'
            }`}
            title="Up Next Queue (Drag to Reorder)"
          >
            <ListOrdered size={18} />
          </button>

          <div className="hidden md:flex items-center gap-2 w-28">
            <button
              onClick={() => setVolume((v) => (v > 0 ? 0 : 0.85))}
              className="text-white/60 hover:text-white cursor-pointer"
            >
              {volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="apple-slider w-full"
              style={{
                background: `linear-gradient(to right, #ffffff ${volume * 100}%, rgba(255,255,255,0.16) ${
                  volume * 100
                }%)`,
                borderRadius: '9999px',
                height: '4px',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
