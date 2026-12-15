import React, { useState } from 'react';
import {
  Radio,
  Copy,
  Check,
  Users,
  Send,
  Play,
  Trash2,
  LogOut,
  Plus,
  Menu,
  Share2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { shareLink } from '../utils/format';
import CoverArt from './CoverArt';
import EmojiPickerButton from './EmojiPicker';
import { getQuickRepliesForUser } from '../utils/quickReplies';

export default function JamView({ allTracks, user, onNotify }) {
  const {
    jamRoom,
    currentTrack,
    createJam,
    joinJam,
    leaveJam,
    endJam,
    sendJamChat,
    addToQueue,
    removeFromJamQueue,
    reorderJamQueue,
    playTrack,
  } = usePlayer();

  const [roomName, setRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await createJam(roomName);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await joinJam(joinCode);
    } catch (err) {
      setError(err.message);
    }
  };

  const copyCode = () => {
    if (!jamRoom) return;
    navigator.clipboard.writeText(jamRoom.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleChat = (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sendJamChat(chatText);
    setChatText('');
  };

  if (!jamRoom) {
    return (
      <div className="max-w-3xl mx-auto py-8">
        <div className="mb-8">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#30D158]/15 text-[#30D158] text-xs font-semibold mb-3">
            <Radio size={14} />
            Live Jam • 100% Free
          </span>
          <h2 className="text-3xl font-bold tracking-tight">Listen together in real time</h2>
          <p className="text-sm text-white/60 mt-1">
            Start a Jam room and share the 6-letter code so friends can sync playback, add songs or videos to the shared queue, and chat live.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <form onSubmit={handleCreate} className="apple-glass rounded-3xl p-6 space-y-4">
            <h3 className="text-lg font-semibold">Start a new Jam</h3>
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Jam name (e.g. Late Night Vibes)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#FA243C] hover:bg-[#ff374e] text-white font-medium text-sm transition cursor-pointer"
            >
              Create Jam Room
            </button>
          </form>

          <form onSubmit={handleJoin} className="apple-glass rounded-3xl p-6 space-y-4">
            <h3 className="text-lg font-semibold">Join with a code</h3>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Enter 6-letter code (e.g. X7K9P2)"
              maxLength={6}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/10 text-sm text-white uppercase tracking-widest focus:outline-none focus:border-[#30D158]"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-white text-black hover:bg-white/90 font-medium text-sm transition cursor-pointer"
            >
              Join Jam
            </button>
          </form>
        </div>

        {error && <p className="mt-4 text-sm text-[#FF453A]">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full min-w-0 overflow-hidden">
      {/* Jam Header */}
      <div className="apple-glass rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#30D158] animate-pulse shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#30D158]">
              Live Jam Active
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold mt-1 truncate">{jamRoom.name}</h2>
          <p className="text-xs text-white/55 mt-0.5 truncate">Hosted by {jamRoom.hostName}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={copyCode}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs sm:text-sm font-mono font-semibold tracking-widest cursor-pointer whitespace-nowrap shrink-0"
            title="Copy Jam Code"
          >
            {jamRoom.code}
            {copied ? <Check size={14} className="text-[#30D158]" /> : <Copy size={14} />}
          </button>

          <button
            onClick={() => {
              const link = `${window.location.origin}/?jam=${jamRoom.code}`;
              shareLink({
                title: `Join "${jamRoom.name}" on Sonic`,
                text: `Join my Live Jam "${jamRoom.name}" on Sonic!\nJam Code: ${jamRoom.code}`,
                url: link,
                copyText: `Join my Live Jam "${jamRoom.name}" on Sonic!\nJam Code: ${jamRoom.code}\nLink: ${link}`,
                onCopied: onNotify,
              });
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0A84FF]/20 hover:bg-[#0A84FF]/30 text-[#0A84FF] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            title="Share Jam Invite Link"
          >
            <Share2 size={14} />
            Share
          </button>

          <button
            onClick={leaveJam}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white/85 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            title="Disconnect your device (Jam stays alive in DB)"
          >
            <LogOut size={14} />
            Leave
          </button>

          {user && String(jamRoom.hostId) === String(user.id) && (
            <button
              onClick={endJam}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FF453A]/15 hover:bg-[#FF453A]/25 text-[#FF453A] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              title="Manually end this Jam for everyone"
            >
              End Jam
            </button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5 min-w-0">
        {/* Shared Queue + Quick Add */}
        <div className="lg:col-span-2 space-y-5 min-w-0">
          <div className="apple-glass rounded-3xl p-4 sm:p-5 min-w-0 overflow-hidden">
            <h3 className="text-base font-semibold mb-3">Shared Jam Queue ({jamRoom.queue.length})</h3>
            {jamRoom.queue.length === 0 ? (
              <p className="text-sm text-white/45 py-4">Queue is empty. Add tracks below!</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {jamRoom.queue.map((track, idx) => {
                  const activeId = currentTrack?._id || jamRoom.currentTrack?._id;
                  const active = activeId === track._id;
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
                          reorderJamQueue(dragIdx, idx);
                        }
                        setDragIdx(null);
                        setOverIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragIdx(null);
                        setOverIdx(null);
                      }}
                      className={`flex items-center justify-between gap-3 p-2.5 rounded-xl transition ${
                        active ? 'bg-white/12' : 'bg-white/4 hover:bg-white/8'
                      } ${isOver ? 'border-t-2 border-[#FA243C]' : ''}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="text-white/35 hover:text-white/75 cursor-grab active:cursor-grabbing shrink-0"
                          title="Drag to reorder"
                        >
                          <Menu size={16} />
                        </span>
                        <div className="w-9 h-9 rounded-lg shrink-0 overflow-hidden">
                          <CoverArt
                            src={track.coverUrl}
                            id={track._id}
                            title={track.title}
                            type={track.mediaType}
                            iconSize={15}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className={`text-sm font-medium truncate ${active ? 'text-[#FA243C]' : ''}`}>
                            {track.title}
                          </p>
                          <p className="text-xs text-white/50 truncate">{track.artist}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => playTrack(track, jamRoom.queue)}
                          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                          title="Play Now for Everyone"
                        >
                          <Play size={14} />
                        </button>
                        <button
                          onClick={() => removeFromJamQueue(track._id)}
                          className="p-1.5 rounded-lg text-white/45 hover:text-[#FF453A] hover:bg-white/10 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add from Library */}
          <div className="apple-glass rounded-3xl p-4 sm:p-5 min-w-0 overflow-hidden">
            <h3 className="text-sm font-semibold text-white/80 mb-3">Quick Add to Jam</h3>
            <div className="grid sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1 min-w-0">
              {allTracks.map((track) => (
                <button
                  key={track._id}
                  onClick={() => addToQueue(track)}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white/4 hover:bg-white/10 text-left transition cursor-pointer w-full min-w-0 overflow-hidden"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium truncate">{track.title}</p>
                    <p className="text-[11px] text-white/45 truncate">{track.artist || 'Single'}</p>
                  </div>
                  <Plus size={15} className="text-[#30D158] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Participants & Live Chat */}
        <div className="apple-glass rounded-3xl p-4 sm:p-5 flex flex-col h-[460px] min-w-0 overflow-hidden">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <span className="text-sm font-semibold flex items-center gap-2">
              <Users size={16} className="text-[#0A84FF]" />
              Listeners ({jamRoom.participants.length})
            </span>
            <div className="flex -space-x-2">
              {jamRoom.participants.slice(0, 5).map((p) => (
                <div
                  key={p.socketId}
                  title={p.displayName}
                  className="w-6 h-6 rounded-full border border-black flex items-center justify-center text-[10px] font-bold"
                  style={{ backgroundColor: p.avatarColor || '#FA243C' }}
                >
                  {p.displayName?.[0]?.toUpperCase()}
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1">
            {jamRoom.messages.map((m) =>
              m.system ? (
                <p key={m.id} className="text-[11px] text-center text-white/40">
                  {m.text}
                </p>
              ) : (
                <div key={m.id} className="bg-white/6 rounded-2xl px-3 py-2">
                  <p className="text-[11px] font-semibold text-[#0A84FF]">{m.sender}</p>
                  <p className="text-xs text-white/90 mt-0.5">{m.text}</p>
                </div>
              )
            )}
          </div>

          {getQuickRepliesForUser(user).length > 0 && (
            <div className="py-1.5 border-t border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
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

          <form onSubmit={handleChat} className="pt-2 border-t border-white/10 flex items-center gap-2">
            <EmojiPickerButton
              align="left"
              onSelect={(emoji) => setChatText((prev) => `${prev}${emoji}`)}
            />
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Message Jam..."
              className="flex-1 px-3 py-2 rounded-xl bg-white/8 border border-white/10 text-xs text-white focus:outline-none focus:border-[#0A84FF]"
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-[#0A84FF] hover:bg-[#0a84ff]/85 text-white cursor-pointer"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

