import React from 'react';
import CoverArt from './CoverArt';
import {
  Home,
  Search,
  Film,
  Heart,
  UploadCloud,
  Radio,
  Plus,
  ListMusic,
  LogOut,
  User as UserIcon,
} from 'lucide-react';

export default function Sidebar({
  activeView,
  setActiveView,
  playlists,
  selectedPlaylistId,
  onSelectPlaylist,
  getPlaylistCover,
  onNewPlaylist,
  onOpenUpload,
  user,
  onOpenAuth,
  onOpenProfile,
  onLogout,
  jamRoom,
}) {
  const navItems = [
    { id: 'home', label: 'Listen Now', icon: Home },
    { id: 'search', label: 'Browse', icon: Search },
    { id: 'videos', label: 'Music Videos', icon: Film },
    { id: 'playlists', label: 'Playlists', icon: ListMusic },
    { id: 'jam', label: jamRoom ? `Jam • ${jamRoom.code}` : 'Live Jam', icon: Radio, badge: Boolean(jamRoom) },
  ];

  const mobileNavItems = [
    { id: 'home', label: 'Listen', icon: Home },
    { id: 'search', label: 'Browse', icon: Search },
    { id: 'videos', label: 'Videos', icon: Film },
    { id: 'playlists', label: 'Playlists', icon: ListMusic },
    { id: 'upload', label: 'Upload', icon: UploadCloud },
  ];

  return (
    <>
      {/* Desktop Apple Music-style translucent sidebar */}
      <aside className="hidden md:flex flex-col w-64 shrink-0 h-full apple-glass border-r border-white/10 select-none">
        <div className="px-5 pt-6 pb-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FA243C] to-[#FF6B81] flex items-center justify-center shadow-lg shadow-[#FA243C]/25">
            <span className="font-bold text-lg tracking-tight text-white">S</span>
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight leading-none">Sonic</h1>
          </div>
        </div>

        <nav className="px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-white/12 text-white shadow-sm'
                    : 'text-white/65 hover:text-white hover:bg-white/6'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    size={18}
                    className={active ? 'text-[#FA243C]' : 'text-white/60'}
                  />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="w-2 h-2 rounded-full bg-[#30D158] animate-pulse" />
                )}
              </button>
            );
          })}

          <button
            onClick={onOpenUpload}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
              activeView === 'upload'
                ? 'bg-white/12 text-white shadow-sm'
                : 'text-white/65 hover:text-white hover:bg-white/6'
            }`}
          >
            <UploadCloud size={18} className={activeView === 'upload' ? 'text-[#FA243C]' : 'text-[#0A84FF]'} />
            Upload
          </button>
        </nav>

        <div className="mt-6 px-4 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-white/40">
            Playlists
          </span>
          <button
            onClick={onNewPlaylist}
            title="Create Playlist"
            className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <Plus size={16} />
          </button>
        </div>

        <div className="mt-2 px-3 flex-1 overflow-y-auto space-y-1 pb-4">
          {playlists.length === 0 ? (
            <p className="px-3 py-2 text-xs text-white/35">No playlists yet</p>
          ) : (
            playlists.map((pl) => {
              const active = activeView === 'playlist' && selectedPlaylistId === pl._id;
              const cover = getPlaylistCover?.(pl);
              return (
                <button
                  key={pl._id}
                  onClick={() => onSelectPlaylist(pl._id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-all cursor-pointer truncate ${
                    active
                      ? 'bg-white/12 text-white font-medium'
                      : 'text-white/60 hover:text-white hover:bg-white/6'
                  }`}
                >
                  <div className="w-6 h-6 rounded-md overflow-hidden shrink-0">
                    <CoverArt
                      src={cover}
                      id={pl._id}
                      title={pl.name}
                      type="playlist"
                      iconSize={13}
                    />
                  </div>
                  <span className="truncate">{pl.name}</span>
                </button>
              );
            })
          )}
        </div>

        {/* User footer */}
        <div className="p-3 border-t border-white/10">
          {user ? (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-white/5">
              <button
                onClick={onOpenProfile}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left hover:opacity-85 cursor-pointer"
                title="Profile & Settings"
              >
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                  style={{ backgroundColor: user.avatarColor || '#FA243C' }}
                >
                  {(user.displayName || user.username || 'U')[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">{user.displayName || user.username}</p>
                  <p className="text-[10px] text-white/45 truncate">Profile &amp; Settings</p>
                </div>
              </button>
              <button
                onClick={onLogout}
                title="Sign Out"
                className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#FA243C] hover:bg-[#ff374e] text-white text-sm font-medium transition cursor-pointer"
            >
              <UserIcon size={16} />
              Sign In / Guest
            </button>
          )}
        </div>
      </aside>

      {/* Mobile bottom tab bar: Listen, Browse, Videos, Playlists, Upload */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 apple-glass-elevated border-t border-white/10 flex items-center justify-around py-2 px-1">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const active =
            activeView === item.id ||
            (item.id === 'playlists' && (activeView === 'playlist' || activeView === 'liked'));
          return (
            <button
              key={item.id}
              onClick={() => (item.id === 'upload' ? onOpenUpload() : setActiveView(item.id))}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium ${
                active
                  ? 'text-[#FA243C]'
                  : item.id === 'upload'
                  ? 'text-[#0A84FF]'
                  : 'text-white/60'
              }`}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}

