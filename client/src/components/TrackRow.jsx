import React from 'react';
import { Play, Pause, Heart, Film, Plus, ListPlus, Trash2, Pencil, Share2 } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatTime, shareLink } from '../utils/format';
import CoverArt from './CoverArt';

export default function TrackRow({
  track,
  index,
  allTracks,
  isLiked,
  onToggleLike,
  onAddToPlaylist,
  onDeleteTrack,
  onEditTrack,
  canDelete,
  onRemoveFromPlaylist,
  onNotify,
}) {
  const { currentTrack, isPlaying, playTrack, togglePlay, addToQueue, jamRoom } = usePlayer();
  const isActive = currentTrack?._id === track._id;

  return (
    <div
      className={`group flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl transition-all ${
        isActive ? 'bg-white/12' : 'hover:bg-white/6'
      }`}
    >
      <div
        onClick={() => (isActive ? togglePlay() : playTrack(track, allTracks))}
        className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
      >
        <button
          type="button"
          className="w-7 text-center text-xs text-white/45 group-hover:text-white cursor-pointer shrink-0"
        >
          {isActive && isPlaying ? (
            <Pause size={15} className="mx-auto text-[#FA243C]" />
          ) : (
            <>
              <span className="group-hover:hidden">{index + 1}</span>
              <Play size={15} className="hidden group-hover:block mx-auto text-white" />
            </>
          )}
        </button>

        <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0">
          <CoverArt
            src={track.coverUrl}
            id={track._id}
            title={track.title}
            type={track.mediaType}
            iconSize={16}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className={`text-sm font-medium truncate ${isActive ? 'text-[#FA243C]' : 'text-white'}`}>
              {track.title}
            </p>
            {track.mediaType === 'video' && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] text-white/80 shrink-0">
                <Film size={10} className="text-[#FA243C]" />
                Video
              </span>
            )}
          </div>
          <p className="text-xs text-white/50 truncate">
            {[track.artist, track.album].filter(Boolean).join(' • ') || 'Single'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <span className="hidden sm:inline text-xs text-white/40 tabular-nums mr-2">
          {track.duration ? formatTime(track.duration) : '--:--'}
        </span>

        <button
          onClick={() => onToggleLike(track._id)}
          className="p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
          title={isLiked ? 'Unlike' : 'Like'}
        >
          <Heart
            size={15}
            className={isLiked ? 'fill-[#FA243C] text-[#FA243C]' : 'text-white/45 hover:text-white'}
          />
        </button>

        <button
          onClick={() =>
            shareLink({
              title: track.title,
              text: `Listen to ${track.title} on Sonic`,
              url: `${window.location.origin}/?track=${track._id}`,
              onCopied: onNotify,
            })
          }
          className="p-1.5 rounded-lg text-white/45 hover:text-white hover:bg-white/10 transition cursor-pointer"
          title="Share"
        >
          <Share2 size={14} />
        </button>

        <button
          onClick={() => addToQueue(track)}
          className="p-1.5 rounded-lg text-white/45 hover:text-white hover:bg-white/10 transition cursor-pointer"
          title={jamRoom ? 'Add to Jam Queue' : 'Add to Queue'}
        >
          <ListPlus size={16} className={jamRoom ? 'text-[#30D158]' : ''} />
        </button>

        {onAddToPlaylist && (
          <button
            onClick={() => onAddToPlaylist(track)}
            className="p-1.5 rounded-lg text-white/45 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="Add to Playlist"
          >
            <Plus size={15} />
          </button>
        )}

        {canDelete && onEditTrack && (
          <button
            onClick={() => onEditTrack(track)}
            className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="Edit Track"
          >
            <Pencil size={14} />
          </button>
        )}

        {(canDelete || onRemoveFromPlaylist) && (
          <button
            onClick={() => (onRemoveFromPlaylist ? onRemoveFromPlaylist(track._id) : onDeleteTrack(track._id))}
            className="p-1.5 rounded-lg text-white/40 hover:text-[#FF453A] hover:bg-white/10 transition cursor-pointer"
            title={onRemoveFromPlaylist ? 'Remove from Playlist' : 'Delete Upload'}
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>
    </div>
  );
}

