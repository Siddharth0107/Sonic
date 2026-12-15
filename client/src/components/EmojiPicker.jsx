import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Smile } from 'lucide-react';

const EMOJI_CATEGORIES = [
  {
    id: 'smileys',
    label: '😀',
    name: 'Smileys',
    emojis: [
      ['😀', 'grin'], ['😃', 'smile'], ['😄', 'happy'], ['😁', 'grin'], ['😆', 'laugh'],
      ['😅', 'sweat smile'], ['🤣', 'rofl laugh'], ['😂', 'joy laugh cry'], ['🙂', 'slight smile'],
      ['🙃', 'upside'], ['😉', 'wink'], ['😊', 'blush'], ['😇', 'angel'],
      ['🥰', 'love hearts'], ['😍', 'heart eyes love'], ['🤩', 'star eyes'], ['😘', 'kiss love'],
      ['😗', 'kiss'], ['😚', 'kiss'], ['😋', 'yum'], ['😛', 'tongue'], ['😜', 'wink tongue'],
      ['🤪', 'crazy'], ['😝', 'tongue'], ['🤑', 'money'], ['🤗', 'hug'], ['🤭', 'giggle'],
      ['🤫', 'shh quiet'], ['🤔', 'think'], ['🤐', 'zip'], ['🤨', 'suspicious'], ['😐', 'neutral'],
      ['😑', 'expressionless'], ['😶', 'silent'], ['😏', 'smirk'], ['😒', 'unamused'], ['🙄', 'eyeroll'],
      ['😬', 'grimace'], ['😮‍💨', 'sigh'], ['🤥', 'lie'], ['😌', 'relieved'], ['😔', 'sad'],
      ['😪', 'sleepy'], ['🤤', 'drool'], ['😴', 'sleep'], ['😷', 'mask'], ['🤒', 'sick'],
      ['🤯', 'mindblown'], ['🥳', 'party'], ['😎', 'cool sunglasses'], ['🤓', 'nerd'], ['🧐', 'monocle'],
      ['😕', 'confused'], ['😟', 'worried'], ['🙁', 'frown'], ['😮', 'wow'], ['😯', 'hushed'],
      ['😲', 'astonished'], ['😳', 'flushed'], ['🥺', 'pleading puppy'], ['🥹', 'tears'], ['😨', 'scared'],
      ['😰', 'anxious'], ['😥', 'sad'], ['😢', 'cry'], ['😭', 'sob cry'], ['😱', 'scream shock'],
      ['😖', 'confounded'], ['😣', 'persevere'], ['😞', 'disappointed'], ['😓', 'sweat'],
      ['😩', 'weary'], ['😫', 'tired'], ['🥱', 'yawn'], ['😤', 'hmph'], ['😡', 'angry'],
      ['😠', 'mad'], ['🤬', 'curse angry'], ['😈', 'devil'], ['💀', 'skull dead'], ['💩', 'poop'],
      ['🤡', 'clown'], ['👻', 'ghost'], ['👽', 'alien'], ['🤖', 'robot'],
    ],
  },
  {
    id: 'love',
    label: '❤️',
    name: 'Love & Hearts',
    emojis: [
      ['❤️', 'red heart love'], ['🩷', 'pink heart'], ['🧡', 'orange heart'], ['💛', 'yellow heart'],
      ['💚', 'green heart'], ['💙', 'blue heart'], ['🩵', 'light blue heart'], ['💜', 'purple heart'],
      ['🖤', 'black heart'], ['🤍', 'white heart'], ['🤎', 'brown heart'], ['💔', 'broken heart'],
      ['❤️‍🔥', 'fire heart'], ['💕', 'two hearts'], ['💞', 'revolving hearts'], ['💓', 'beating heart'],
      ['💗', 'growing heart'], ['💖', 'sparkling heart'], ['💘', 'cupid'], ['💝', 'gift heart'],
      ['💋', 'kiss lip'], ['💌', 'love letter'], ['🌹', 'rose flower'], ['💐', 'bouquet'],
      ['🫂', 'hug'], ['🫶', 'heart hands'],
    ],
  },
  {
    id: 'gestures',
    label: '👍',
    name: 'Gestures',
    emojis: [
      ['👍', 'thumbs up ok'], ['👎', 'thumbs down'], ['👌', 'ok'], ['🤌', 'pinch'],
      ['✌️', 'peace victory'], ['🤞', 'fingers crossed'], ['🤟', 'love you'], ['🤘', 'rock'],
      ['🤙', 'call me'], ['👋', 'wave hi bye'], ['🤚', 'hand'], ['🖐️', 'hand'],
      ['👏', 'clap applause'], ['🙌', 'hooray hands'], ['🙏', 'pray please thanks namaste'],
      ['🤝', 'handshake'], ['💪', 'muscle strong'], ['👀', 'eyes look'], ['🧠', 'brain'],
    ],
  },
  {
    id: 'party',
    label: '🔥',
    name: 'Vibes & Music',
    emojis: [
      ['🔥', 'fire lit'], ['✨', 'sparkles'], ['💯', '100'], ['💥', 'boom'],
      ['🎉', 'party popper'], ['🎊', 'confetti'], ['🎈', 'balloon'], ['🎁', 'gift'],
      ['🎵', 'music note'], ['🎶', 'music notes'], ['🎧', 'headphones'], ['🎤', 'mic'],
      ['🎬', 'movie clapper'], ['🍿', 'popcorn'], ['📺', 'tv'], ['🎮', 'game'],
      ['🥂', 'cheers'], ['🍻', 'beer cheers'], ['☕', 'coffee'], ['🍕', 'pizza'],
      ['🍔', 'burger'], ['🍫', 'chocolate'], ['🌙', 'moon'], ['⭐', 'star'],
      ['⚡', 'lightning'], ['🌈', 'rainbow'],
    ],
  },
];

const RECENT_KEY = 'sonic_recent_emojis';
const DEFAULT_RECENTS = ['❤️', '😂', '🔥', '😍', '🥺', '👍', '🍿', '🎵'];

export default function EmojiPickerButton({ onSelect, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const [activeCat, setActiveCat] = useState('smileys');
  const [search, setSearch] = useState('');
  const [recents, setRecents] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_KEY) || 'null');
      return Array.isArray(saved) && saved.length ? saved : DEFAULT_RECENTS;
    } catch {
      return DEFAULT_RECENTS;
    }
  });
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return EMOJI_CATEGORIES.find((c) => c.id === activeCat)?.emojis.map(([e]) => e) || [];
    }
    const matches = [];
    for (const cat of EMOJI_CATEGORIES) {
      for (const [emoji, tags] of cat.emojis) {
        if (tags.includes(q)) matches.push(emoji);
      }
    }
    return matches;
  }, [activeCat, search]);

  const pickEmoji = (emoji) => {
    onSelect(emoji);
    setRecents((prev) => {
      const next = [emoji, ...prev.filter((e) => e !== emoji)].slice(0, 8);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  return (
    <div className="relative shrink-0" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`p-2 rounded-full transition cursor-pointer ${
          open
            ? 'bg-white/20 text-white'
            : 'bg-white/8 hover:bg-white/15 text-white/70 hover:text-white'
        }`}
        title="Insert emoji"
      >
        <Smile size={16} />
      </button>

      {open && (
        <div
          className={`absolute bottom-11 ${
            align === 'left' ? 'left-0' : 'right-0'
          } w-72 rounded-2xl bg-[#1c1c1e] border border-white/15 shadow-2xl overflow-hidden z-50`}
        >
          <div className="p-2 border-b border-white/10">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search emoji..."
              className="w-full px-3 py-1.5 rounded-xl bg-white/8 border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#0A84FF]"
            />
          </div>

          {!search && (
            <div className="px-2 pt-2 pb-1 border-b border-white/10">
              <p className="text-[10px] uppercase tracking-wider text-white/40 px-1 mb-1">
                Recent
              </p>
              <div className="grid grid-cols-8 gap-0.5">
                {recents.map((emoji) => (
                  <button
                    key={`recent-${emoji}`}
                    type="button"
                    onClick={() => pickEmoji(emoji)}
                    className="h-8 rounded-lg hover:bg-white/12 text-lg flex items-center justify-center transition cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!search && (
            <div className="flex items-center border-b border-white/10 px-1.5 py-1 gap-1 bg-black/20">
              {EMOJI_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCat(cat.id)}
                  title={cat.name}
                  className={`flex-1 py-1 rounded-lg text-sm transition cursor-pointer ${
                    activeCat === cat.id ? 'bg-white/15' : 'hover:bg-white/8 opacity-65'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}

          <div className="h-44 overflow-y-auto p-2 grid grid-cols-8 gap-0.5 content-start">
            {filtered.length === 0 ? (
              <p className="col-span-8 text-xs text-white/40 text-center py-6">
                No matching emojis
              </p>
            ) : (
              filtered.map((emoji, idx) => (
                <button
                  key={`${emoji}-${idx}`}
                  type="button"
                  onClick={() => pickEmoji(emoji)}
                  className="h-8 rounded-lg hover:bg-white/12 text-lg flex items-center justify-center transition cursor-pointer"
                >
                  {emoji}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
