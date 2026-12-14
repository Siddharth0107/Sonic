import React from 'react';
import { Play, Pause, Heart, Film, ListPlus, Plus, Share2 } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { shareLink } from '../utils/format';
import CoverArt from './CoverArt';

export default function TrackCard({
  track,
  allTracks,
  isLiked,
  onToggleLike,
  onAddToPlaylist,
  onNotify,
}) {
  const { currentTrack, isPlaying, playTrack, togglePlay, addToQueue, jamRoom } = usePlayer();
  const isActive = currentTrack?._id === track._id;

  const handlePlay = () => {
    if (isActive) togglePlay();
    else playTrack(track, allTracks);
  };

  return (
    <div className="apple-card rounded-2xl p-3 flex flex-col group">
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

        <div className="flex items-center gap-1">
          <button
            onClick={() =>
              shareLink({
                title: track.title,
                text: `Listen to ${track.title} on Sonic`,
                url: `${window.location.origin}/?track=${track._id}`,
                onCopied: onNotify,
              })
            }
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="Share"
          >
            <Share2 size={14} />
          </button>
          <button
            onClick={() => addToQueue(track)}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title={jamRoom ? 'Add to Jam Queue' : 'Add to Queue'}
          >
            <ListPlus size={16} className={jamRoom ? 'text-[#30D158]' : ''} />
          </button>
          <button
            onClick={() => onAddToPlaylist(track)}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="Add to Playlist"
          >
            <Plus size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

