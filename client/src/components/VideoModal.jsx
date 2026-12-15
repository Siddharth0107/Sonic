import React, { useEffect } from 'react';
import { X, Heart, Radio } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { mediaUrl } from '../api/client';

export default function VideoModal({ likedIds, onToggleLike }) {
  const {
    currentTrack,
    showVideoModal,
    setShowVideoModal,
    videoElementRef,
    isPlaying,
    setIsPlaying,
    setCurrentTime,
    setDuration,
    handleNext,
    volume,
    addToQueue,
    jamRoom,
    syncJamPlayback,
  } = usePlayer();

  useEffect(() => {
    const vid = videoElementRef.current;
    if (!vid || !currentTrack || currentTrack.mediaType !== 'video') return;
    vid.volume = volume;
    if (isPlaying && vid.paused) {
      vid.play().catch(() => {});
    } else if (!isPlaying && !vid.paused) {
      vid.pause();
    }
  }, [currentTrack, isPlaying, volume, videoElementRef]);

  // Keep <video> mounted while a video track is active so minimizing the popup
  // continues background playback and reopening resumes seamlessly without resetting to 0:00.
  if (!currentTrack || currentTrack.mediaType !== 'video') {
    return null;
  }

  const isLiked = likedIds.has(currentTrack._id);

  return (
    <div
      onClick={() => setShowVideoModal(false)}
      className={`fixed inset-0 z-50 bg-black/80 backdrop-blur-2xl flex items-center justify-center p-4 transition-opacity duration-200 ${
        showVideoModal ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none -z-10'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl apple-glass-elevated rounded-3xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">{currentTrack.title}</h3>
            <p className="text-xs text-white/55">{currentTrack.artist || 'Single'}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onToggleLike(currentTrack._id)}
              className="p-2 rounded-full bg-white/8 hover:bg-white/15 transition cursor-pointer"
              title={isLiked ? 'Unlike Video' : 'Like Video'}
            >
              <Heart
                size={18}
                className={isLiked ? 'fill-[#FA243C] text-[#FA243C]' : 'text-white/75'}
              />
            </button>
            {jamRoom && (
              <button
                onClick={() => addToQueue(currentTrack)}
                className="px-3 py-1.5 rounded-full bg-[#30D158]/20 text-[#30D158] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Radio size={14} />
                In Jam
              </button>
            )}
            <button
              onClick={() => setShowVideoModal(false)}
              className="p-2 rounded-full bg-white/8 hover:bg-white/15 text-white/80 hover:text-white transition cursor-pointer"
              title="Minimize (keep playing in background)"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="bg-black aspect-video w-full">
          <video
            ref={videoElementRef}
            src={mediaUrl(currentTrack.fileUrl)}
            controls
            preload="metadata"
            playsInline
            onPlay={(e) => {
              setIsPlaying(true);
              if (e.currentTarget.readyState >= 2) {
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
              syncJamPlayback({ position: e.currentTarget.currentTime || 0 });
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
            onEnded={handleNext}
            className="w-full h-full object-contain"
          />
        </div>
      </div>
    </div>
  );
}
