import React from 'react';
import { Play, Pause, Heart, Film, ListPlus, Plus } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { getTrackGradient } from '../utils/format';
import { mediaUrl } from '../api/client';

export default function TrackCard({
  track,
  allTracks,
  isLiked,
  onToggleLike,
  onAddToPlaylist,
}) {
  const { currentTrack, isPlaying, playTrack, togglePlay, addToQueue, jamRoom } = usePlayer();
  const isActive = currentTrack?._id === track._id;

  const handlePlay = () => {
    if (isActive) togglePlay();
    else playTrack(track, allTracks);
  };

  return (
    <div className="apple-card rounded-2xl p-3 flex flex-col group">
      <div className="relative aspect-square rounded-xl overflow-hidden mb-3 bg-white/5">
        {track.coverUrl ? (
          <img
            src={mediaUrl(track.coverUrl)}
            alt={track.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div
            className={`w-full h-full bg-gradient-to-br ${getTrackGradient(
              track._id
            )} flex items-center justify-center text-white/90 text-3xl font-bold`}
          >
            {track.title?.[0]?.toUpperCase() || 'S'}
          </div>
        )}

        {track.mediaType === 'video' && (
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-[10px] font-semibold text-white flex items-center gap-1">
            <Film size={11} className="text-[#FA243C]" />
            Video
          </span>
        )}

        <button
          onClick={handlePlay}
          className={`absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#FA243C] text-white flex items-center justify-center shadow-lg transition-all cursor-pointer ${
            isActive ? 'opacity-100 scale-100' : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'
          }`}
        >
          {isActive && isPlaying ? (
            <Pause size={18} fill="white" />
          ) : (
            <Play size={18} fill="white" className="ml-0.5" />
          )}
        </button>
      </div>

      <div className="min-w-0 flex-1">
        <p className={`text-sm font-semibold truncate ${isActive ? 'text-[#FA243C]' : 'text-white'}`}>
          {track.title}
        </p>
        <p className="text-xs text-white/55 truncate mt-0.5">{track.artist}</p>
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

