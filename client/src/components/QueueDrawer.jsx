import React, { useState } from 'react';
import { X, Play, Menu } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { getTrackGradient } from '../utils/format';
import { mediaUrl } from '../api/client';

export default function QueueDrawer() {
  const { showQueue, setShowQueue, queue, currentTrack, playTrack, reorderQueue } = usePlayer();
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);

  if (!showQueue) return null;

  return (
    <>
      <div onClick={() => setShowQueue(false)} className="fixed inset-0 z-20" />
      <div className="fixed right-4 bottom-24 top-4 w-80 z-30 apple-glass-elevated rounded-3xl p-4 flex flex-col">
      <div className="flex items-center justify-between pb-3 border-b border-white/10">
        <h3 className="text-sm font-semibold">Up Next Queue</h3>
        <button
          onClick={() => setShowQueue(false)}
          className="p-1.5 rounded-full hover:bg-white/10 text-white/60 hover:text-white cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto mt-3 space-y-1.5 pr-1">
        {queue.length === 0 ? (
          <p className="text-xs text-white/45 py-6 text-center">Queue is empty</p>
        ) : (
          queue.map((track, idx) => {
            const active = currentTrack?._id === track._id;
            const isOver = overIdx === idx && dragIdx !== idx;
            return (
              <div
                key={`${track._id}-${idx}`}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverIdx(idx);
                }}
                onDragLeave={() => setOverIdx(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIdx !== null && dragIdx !== idx) {
                    reorderQueue(dragIdx, idx);
                  }
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                className={`w-full flex items-center gap-2.5 p-2 rounded-xl transition ${
                  active ? 'bg-white/14' : 'hover:bg-white/8'
                } ${isOver ? 'border-t-2 border-[#FA243C]' : ''}`}
              >
                <span
                  className="text-white/35 hover:text-white/75 cursor-grab active:cursor-grabbing shrink-0"
                  title="Drag to reorder"
                >
                  <Menu size={15} />
                </span>

                <button
                  onClick={() => playTrack(track, queue)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div
                    className={`w-9 h-9 rounded-lg bg-gradient-to-br ${getTrackGradient(
                      track._id
                    )} flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden`}
                  >
                    {track.coverUrl ? (
                      <img src={mediaUrl(track.coverUrl)} alt="" className="w-full h-full object-cover" />
                    ) : (
                      track.title?.[0]
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`text-xs font-medium truncate ${active ? 'text-[#FA243C]' : 'text-white'}`}>
                      {track.title}
                    </p>
                    <p className="text-[11px] text-white/50 truncate">{track.artist}</p>
                  </div>
                  {active && <Play size={13} className="text-[#FA243C] shrink-0" />}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
    </>
  );
}
