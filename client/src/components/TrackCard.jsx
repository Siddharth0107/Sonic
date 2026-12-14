import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Heart,
  Film,
  ListPlus,
  Plus,
  Share2,
  MoreVertical,
  Pencil,
  Trash2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { shareLink } from '../utils/format';
import CoverArt from './CoverArt';

export default function TrackCard({
  track,
  allTracks,
  isLiked,
  onToggleLike,
  onAddToPlaylist,
  onEditTrack,
  onDeleteTrack,
  onNotify,
}) {
  const { currentTrack, isPlaying, playTrack, togglePlay, addToQueue, jamRoom } = usePlayer();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const isActive = currentTrack?._id === track._id;

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const handlePlay = () => {
    if (isActive) togglePlay();
    else playTrack(track, allTracks);
  };

  return (
    <div className="apple-card rounded-2xl p-3 flex flex-col group relative">
      <div
        onClick={handlePlay}
        className="relative aspect-square rounded-xl overflow-hidden mb-3 bg-white/5 cursor-pointer"
      >
        <CoverArt
          src={track.coverUrl}
          id={track._id}
          title={track.title}
          type={track.mediaType}
          iconSize={34}
          className="w-full h-full transition-transform duration-500 group-hover:scale-105"
        />

        {track.mediaType === 'video' && (
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-[10px] font-semibold text-white flex items-center gap-1">
            <Film size={11} className="text-[#FA243C]" />
            Video
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handlePlay();
          }}
          className={`absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#FA243C] text-white flex items-center justify-center shadow-lg transition-all cursor-pointer ${
            isActive
              ? 'opacity-100 scale-100'
              : 'opacity-100 sm:opacity-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0'
          }`}
        >
          {isActive && isPlaying ? (
            <Pause size={18} fill="white" />
          ) : (
            <Play size={18} fill="white" className="ml-0.5" />
          )}
        </button>
      </div>

      <div onClick={handlePlay} className="min-w-0 flex-1 cursor-pointer">
        <p className={`text-sm font-semibold truncate ${isActive ? 'text-[#FA243C]' : 'text-white'}`}>
          {track.title}
        </p>
        <p className="text-xs text-white/55 truncate mt-0.5">{track.artist || 'Single'}</p>
      </div>

      <div className="mt-2.5 pt-2 border-t border-white/6 flex items-center justify-between">
        <button
          onClick={() => onToggleLike(track._id)}
          className="p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
          title={isLiked ? 'Remove from Liked' : 'Like'}
        >
          <Heart
            size={15}
            className={isLiked ? 'fill-[#FA243C] text-[#FA243C]' : 'text-white/50 hover:text-white'}
          />
        </button>

        <div className="flex items-center gap-1 relative" ref={menuRef}>
          <button
            onClick={() => addToQueue(track)}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title={jamRoom ? 'Add to Jam Queue' : 'Add to Queue'}
          >
            <ListPlus size={16} className={jamRoom ? 'text-[#30D158]' : ''} />
          </button>

          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="More options"
          >
            <MoreVertical size={15} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 bottom-9 w-44 apple-glass-elevated rounded-2xl p-1.5 z-40 shadow-2xl space-y-0.5">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onAddToPlaylist?.(track);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/85 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <Plus size={14} />
                Add to Playlist
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  shareLink({
                    title: track.title,
                    text: `Listen to ${track.title} on Sonic`,
                    url: `${window.location.origin}/?track=${track._id}`,
                    onCopied: onNotify,
                  });
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/85 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <Share2 size={14} />
                Share
              </button>

              {onEditTrack && (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onEditTrack(track);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/85 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <Pencil size={14} />
                  Edit Details
                </button>
              )}

              {onDeleteTrack && (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onDeleteTrack(track._id);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#FF453A] hover:bg-[#FF453A]/15 cursor-pointer"
                >
                  <Trash2 size={14} />
                  Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
