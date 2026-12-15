import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  UploadCloud,
  Radio,
  Heart,
  Play,
  Film,
  ListMusic,
  Trash2,
  Sparkles,
  Pencil,
  Globe,
  Lock,
  Share2,
} from 'lucide-react';
import { api } from './api/client';
import { shareLink } from './utils/format';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import Sidebar from './components/Sidebar';
import PlayerBar from './components/PlayerBar';
import TrackCard from './components/TrackCard';
import TrackRow from './components/TrackRow';
import VideoModal from './components/VideoModal';
import UploadModal from './components/UploadModal';
import JamView from './components/JamView';
import AuthModal from './components/AuthModal';
import QueueDrawer from './components/QueueDrawer';
import PlaylistModal from './components/PlaylistModal';
import ConfirmModal from './components/ConfirmModal';
import CoverArt from './components/CoverArt';
import NowPlayingModal from './components/NowPlayingModal';
import ProfileModal from './components/ProfileModal';

function MainApp({ user, setUser }) {
  const {
    playTrack,
    currentTrack,
    setQueue,
    setShowNowPlaying,
    jamRoom,
    joinJam,
    playbackError,
    setPlaybackError,
  } = usePlayer();

  const [activeView, setActiveView] = useState(
    () => localStorage.getItem('sonic_active_view') || 'home'
  );
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(
    () => localStorage.getItem('sonic_selected_playlist') || null
  );
  const isPopStateRef = React.useRef(false);

  useEffect(() => {
    localStorage.setItem('sonic_active_view', activeView);
    if (isPopStateRef.current) {
      isPopStateRef.current = false;
      return;
    }
    const curr = window.history.state;
    if (!curr || curr.view !== activeView || curr.playlistId !== selectedPlaylistId) {
      window.history.pushState({ view: activeView, playlistId: selectedPlaylistId }, '');
    }
  }, [activeView, selectedPlaylistId]);

  useEffect(() => {
    const onPopState = (e) => {
      if (e.state?.view) {
        isPopStateRef.current = true;
        setActiveView(e.state.view);
        setSelectedPlaylistId(e.state.playlistId || null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (selectedPlaylistId) {
      localStorage.setItem('sonic_selected_playlist', selectedPlaylistId);
    } else {
      localStorage.removeItem('sonic_selected_playlist');
    }
  }, [selectedPlaylistId]);
  const [tracks, setTracks] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [likedFilter, setLikedFilter] = useState('all'); // 'all' | 'audio' | 'video'

  const [showUpload, setShowUpload] = useState(false);
  const [editingTrack, setEditingTrack] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [playlistModal, setPlaylistModal] = useState({ open: false, mode: 'create', track: null });
  const [confirmState, setConfirmState] = useState({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Delete',
    variant: 'danger',
    onConfirm: null,
  });
  const [sharedPlaylistObj, setSharedPlaylistObj] = useState(null);
  const [toast, setToast] = useState('');

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const loadData = async () => {
    try {
      const [tracksRes, playlistsRes] = await Promise.all([
        api.tracks.list(),
        api.playlists.list(),
      ]);
      setTracks(tracksRes.tracks || []);
      setPlaylists(playlistsRes.playlists || []);
    } catch (err) {
      console.error('Load error:', err);
    }
  };

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setShowUpload(false);
      setShowAuth(true);
    };
    window.addEventListener('sonic:unauthorized', onUnauthorized);
    return () => window.removeEventListener('sonic:unauthorized', onUnauthorized);
  }, [setUser]);

  useEffect(() => {
    loadData();
  }, [user]);

  useEffect(() => {
    if (playbackError) {
      notify(playbackError);
      setPlaybackError('');
    }
  }, [playbackError, setPlaybackError]);

  // Handle shared deep links: ?track=ID, ?playlist=ID, ?jam=CODE
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedTrackId = params.get('track');
    const sharedPlaylistId = params.get('playlist');
    const sharedJamCode = params.get('jam');

    if (!sharedTrackId && !sharedPlaylistId && !sharedJamCode) return;

    if (sharedJamCode) {
      const code = sharedJamCode.trim().toUpperCase();
      window.history.replaceState(null, '', window.location.pathname);
      setConfirmState({
        open: true,
        title: 'Join Live Jam?',
        message: `You're invited to join Jam room "${code}". Would you like to join?`,
        confirmLabel: 'Join Jam',
        variant: 'primary',
        onConfirm: async () => {
          try {
            await joinJam(code);
            setActiveView('jam');
            notify(`Joined Jam ${code}`);
          } catch (err) {
            notify(err.message);
          }
        },
      });
      return;
    }

    if (sharedPlaylistId) {
      window.history.replaceState(null, '', window.location.pathname);
      api.playlists
        .get(sharedPlaylistId)
        .then((res) => {
          if (res.playlist) {
            setSharedPlaylistObj(res.playlist);
            setSelectedPlaylistId(res.playlist._id);
            setActiveView('playlist');
          }
        })
        .catch(() => notify('Playlist is private or not found'));
      return;
    }

    if (sharedTrackId && tracks.length > 0) {
      const target = tracks.find((t) => t._id === sharedTrackId);
      window.history.replaceState(null, '', window.location.pathname);
      if (target) {
        playTrack(target, tracks);
        if (target.mediaType !== 'video') {
          setShowNowPlaying(true);
        }
      } else {
        notify('Shared song not found');
      }
    }
  }, [tracks, joinJam, playTrack, setShowNowPlaying]);

  const likedIds = useMemo(
    () =>
      new Set(
        (user?.likedTracks || [])
          .filter(Boolean)
          .map((id) => String(typeof id === 'string' ? id : id?._id || id))
      ),
    [user]
  );

  const likedTracks = useMemo(
    () => tracks.filter((t) => likedIds.has(String(t._id))),
    [tracks, likedIds]
  );

  const matchesSearch = (t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (t.title || '').toLowerCase().includes(q) ||
      (t.artist || '').toLowerCase().includes(q) ||
      (t.album || '').toLowerCase().includes(q) ||
      (t.genre || '').toLowerCase().includes(q)
    );
  };

  const audioTracks = useMemo(
    () => tracks.filter((t) => t.mediaType !== 'video' && matchesSearch(t)),
    [tracks, searchQuery]
  );
  const videoTracks = useMemo(
    () => tracks.filter((t) => t.mediaType === 'video' && matchesSearch(t)),
    [tracks, searchQuery]
  );

  const filteredTracks = useMemo(() => tracks.filter(matchesSearch), [tracks, searchQuery]);

  const filteredPlaylists = useMemo(() => {
    if (!searchQuery.trim()) return playlists;
    const q = searchQuery.toLowerCase();
    return playlists.filter(
      (p) =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
    );
  }, [playlists, searchQuery]);

  const selectedPlaylist = useMemo(
    () =>
      playlists.find((p) => p._id === selectedPlaylistId) ||
      (sharedPlaylistObj?._id === selectedPlaylistId ? sharedPlaylistObj : null),
    [playlists, selectedPlaylistId, sharedPlaylistObj]
  );

  const ensureAuth = () => {
    if (!user) {
      setShowAuth(true);
      return false;
    }
    return true;
  };

  const handleToggleLike = async (trackId) => {
    if (!ensureAuth()) return;
    try {
      const res = await api.tracks.toggleLike(trackId);
      setUser((prev) => (prev ? { ...prev, likedTracks: res.likedTracks } : prev));
      notify(res.liked ? 'Added to Liked' : 'Removed from Liked');
    } catch (err) {
      notify(err.message);
    }
  };

  const handleCreatePlaylist = async (payload) => {
    if (!ensureAuth()) return null;
    const { playlist } = await api.playlists.create(payload);
    setPlaylists((prev) => [playlist, ...prev]);
    setSelectedPlaylistId(playlist._id);
    setActiveView('playlist');
    notify(`Created "${playlist.name}"`);
    return playlist;
  };

  const handleUpdatePlaylist = async (playlistId, payload) => {
    if (!ensureAuth()) return null;
    const { playlist } = await api.playlists.update(playlistId, payload);
    setPlaylists((prev) => prev.map((p) => (p._id === playlist._id ? playlist : p)));
    notify(`Updated "${playlist.name}"`);
    return playlist;
  };

  const getPlaylistCover = (pl) => {
    if (!pl) return '';
    if (pl.coverUrl) return pl.coverUrl;
    const firstWithCover = (pl.tracks || []).find((t) => t?.coverUrl);
    return firstWithCover?.coverUrl || '';
  };

  const handleAddTrackToPlaylist = async (playlistId, trackId) => {
    if (!ensureAuth()) return;
    const { playlist } = await api.playlists.addTrack(playlistId, trackId);
    setPlaylists((prev) => prev.map((p) => (p._id === playlist._id ? playlist : p)));
    notify(`Added to "${playlist.name}"`);
  };

  const handleRemoveFromPlaylist = async (playlistId, trackId) => {
    const { playlist } = await api.playlists.removeTrack(playlistId, trackId);
    setPlaylists((prev) => prev.map((p) => (p._id === playlist._id ? playlist : p)));
    notify('Removed from playlist');
  };

  const handleDeletePlaylist = (playlistId) => {
    setConfirmState({
      open: true,
      title: 'Delete Playlist',
      message: 'Are you sure you want to delete this playlist?',
      onConfirm: async () => {
        await api.playlists.remove(playlistId);
        setPlaylists((prev) => prev.filter((p) => p._id !== playlistId));
        setActiveView('home');
        notify('Playlist deleted');
      },
    });
  };

  const handleDeleteTrack = (trackId) => {
    setConfirmState({
      open: true,
      title: 'Delete Song',
      message: 'Are you sure you want to delete this song?',
      onConfirm: async () => {
        try {
          await api.tracks.remove(trackId);
          setTracks((prev) => prev.filter((t) => t._id !== trackId));
          setPlaylists((prev) =>
            prev.map((pl) => ({
              ...pl,
              tracks: (pl.tracks || []).filter((t) => (t._id || t) !== trackId),
            }))
          );
          notify('Song deleted');
        } catch (err) {
          notify(err.message);
        }
      },
    });
  };

  const handleLogout = () => {
    localStorage.removeItem('sonic_token');
    localStorage.removeItem('sonic_user');
    setUser(null);
    notify('Signed out');
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#0b0b0e] text-white relative">
      {/* Subtle Apple-style ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-20 w-[480px] h-[480px] rounded-full bg-[#FA243C]/12 blur-[140px]" />
        <div className="absolute top-1/3 right-0 w-[420px] h-[420px] rounded-full bg-[#0A84FF]/10 blur-[140px]" />
      </div>

      <Sidebar
        activeView={activeView}
        setActiveView={setActiveView}
        playlists={playlists}
        selectedPlaylistId={selectedPlaylistId}
        getPlaylistCover={getPlaylistCover}
        onSelectPlaylist={(id) => {
          setSelectedPlaylistId(id);
          setActiveView('playlist');
        }}
        onNewPlaylist={() => {
          if (ensureAuth()) setPlaylistModal({ open: true, mode: 'create', track: null });
        }}
        onOpenUpload={() => setActiveView('upload')}
        user={user}
        onOpenAuth={() => setShowAuth(true)}
        onOpenProfile={() => setShowProfile(true)}
        onLogout={handleLogout}
        jamRoom={jamRoom}
      />

      {/* Main Content */}
      <main className="flex-1 h-full overflow-y-auto relative z-10 px-5 md:px-9 pt-6 pb-36 md:pb-28">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 mb-7">
          <div className="relative w-full sm:w-80">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search in current view..."
              className="w-full pl-10 pr-4 py-2 rounded-full bg-white/8 border border-white/10 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-white/25 transition"
            />
          </div>

          <div className="flex items-center gap-2.5">
            {activeView !== 'upload' && (
              <button
                onClick={() => {
                  if (ensureAuth()) {
                    setEditingTrack(null);
                    setShowUpload(true);
                  }
                }}
                className="px-3.5 py-2 rounded-full bg-white/8 hover:bg-white/14 border border-white/10 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
              >
                <UploadCloud size={15} className="text-[#0A84FF]" />
                Upload
              </button>
            )}

            <button
              onClick={() => setActiveView('jam')}
              className={`px-3.5 py-2 rounded-full text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                jamRoom
                  ? 'bg-[#30D158]/20 text-[#30D158] border border-[#30D158]/30'
                  : 'bg-[#FA243C] hover:bg-[#ff374e] text-white'
              }`}
            >
              <Radio size={14} />
              {jamRoom ? `Jam: ${jamRoom.code}` : 'Start Jam'}
            </button>

            {/* Mobile Profile / Sign In button */}
            <button
              onClick={() => (user ? setShowProfile(true) : setShowAuth(true))}
              className="md:hidden w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white border border-white/15 shrink-0 cursor-pointer overflow-hidden"
              style={{ backgroundColor: user?.avatarColor || '#FA243C' }}
              title={user ? 'Profile & Settings' : 'Sign In'}
            >
              {user ? (
                user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  (user.displayName || user.username || 'U')[0].toUpperCase()
                )
              ) : (
                '?'
              )}
            </button>
          </div>
        </header>

        {/* HOME VIEW */}
        {activeView === 'home' && (
          <div className="space-y-9">
            {/* Apple-style Hero */}
            <section className="relative overflow-hidden rounded-3xl apple-glass p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="max-w-xl">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FA243C]/15 text-[#FA243C] text-xs font-semibold mb-3">
                  <Sparkles size={13} />
                  100% Free Forever
                </span>
                <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
                  Your Music &amp; Videos, Zero Limits.
                </h2>
                <p className="text-sm text-white/65 mt-2">
                  Stream tracks, watch liked music videos, upload your own local files, build playlists, and host live Jam rooms with friends—completely free.
                </p>
                <div className="flex flex-wrap gap-3 mt-5">
                  {tracks[0] && (
                    <button
                      onClick={() => playTrack(tracks[0], tracks)}
                      className="px-5 py-2.5 rounded-full bg-white text-black font-semibold text-sm flex items-center gap-2 hover:bg-white/90 transition cursor-pointer"
                    >
                      <Play size={16} fill="black" />
                      Play Now
                    </button>
                  )}
                  <button
                    onClick={() => setActiveView('jam')}
                    className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white font-medium text-sm transition cursor-pointer"
                  >
                    Host a Live Jam
                  </button>
                </div>
              </div>
            </section>

            {/* Spotify-style Quick Access Grid (Liked + Playlists) */}
            {(playlists.length > 0 || likedTracks.length > 0) && (
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <button
                  onClick={() => setActiveView('liked')}
                  className="apple-glass rounded-xl overflow-hidden flex items-center gap-3 pr-3 hover:bg-white/12 transition text-left cursor-pointer"
                >
                  <div className="w-12 h-12 bg-gradient-to-br from-[#FA243C] to-[#AF52DE] flex items-center justify-center shrink-0">
                    <Heart size={18} fill="white" className="text-white" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold truncate">Liked</span>
                </button>

                {playlists.slice(0, 7).map((pl) => (
                  <button
                    key={pl._id}
                    onClick={() => {
                      setSelectedPlaylistId(pl._id);
                      setActiveView('playlist');
                    }}
                    className="apple-glass rounded-xl overflow-hidden flex items-center gap-3 pr-3 hover:bg-white/12 transition text-left cursor-pointer"
                  >
                    <div className="w-12 h-12 shrink-0">
                      <CoverArt
                        src={getPlaylistCover(pl)}
                        id={pl._id}
                        title={pl.name}
                        type="playlist"
                        iconSize={18}
                      />
                    </div>
                    <span className="text-xs sm:text-sm font-semibold truncate">{pl.name}</span>
                  </button>
                ))}
              </section>
            )}

            {/* Songs Grid */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold tracking-tight">Top Tracks</h3>
                <button
                  onClick={() => setActiveView('search')}
                  className="text-xs font-medium text-[#FA243C] hover:underline cursor-pointer"
                >
                  See All
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {audioTracks.slice(0, 10).map((track) => (
                  <TrackCard
                    key={track._id}
                    track={track}
                    allTracks={audioTracks}
                    isLiked={likedIds.has(track._id)}
                    onToggleLike={handleToggleLike}
                    onNotify={notify}
                    onAddToPlaylist={(t) => {
                      if (ensureAuth()) setPlaylistModal({ open: true, mode: 'add_track', track: t });
                    }}
                  />
                ))}
              </div>
            </section>

            {/* Music Videos Grid */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold tracking-tight flex items-center gap-2">
                  <Film size={20} className="text-[#FA243C]" />
                  Music Videos
                </h3>
                <button
                  onClick={() => setActiveView('videos')}
                  className="text-xs font-medium text-[#FA243C] hover:underline cursor-pointer"
                >
                  See All
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {videoTracks.map((track) => (
                  <TrackCard
                    key={track._id}
                    track={track}
                    allTracks={videoTracks}
                    isLiked={likedIds.has(track._id)}
                    onToggleLike={handleToggleLike}
                    onNotify={notify}
                    onAddToPlaylist={(t) => {
                      if (ensureAuth()) setPlaylistModal({ open: true, mode: 'add_track', track: t });
                    }}
                  />
                ))}
              </div>
            </section>
          </div>
        )}

        {/* BROWSE / SEARCH VIEW (Cards) */}
        {activeView === 'search' && (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold tracking-tight">
              {searchQuery ? `Results for "${searchQuery}"` : 'Browse All Media'}
            </h2>
            {filteredTracks.length === 0 ? (
              <div className="apple-glass rounded-3xl p-10 text-center">
                <p className="text-sm text-white/50">No matching tracks found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {filteredTracks.map((track) => (
                  <TrackCard
                    key={track._id}
                    track={track}
                    allTracks={filteredTracks}
                    isLiked={likedIds.has(String(track._id))}
                    onToggleLike={handleToggleLike}
                    onNotify={notify}
                    onAddToPlaylist={(t) => {
                      if (ensureAuth()) setPlaylistModal({ open: true, mode: 'add_track', track: t });
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* PLAYLISTS INDEX VIEW (Default Liked Songs + User/Public Playlists) */}
        {activeView === 'playlists' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight">Playlists</h2>
                <p className="text-xs text-white/55 mt-0.5">
                  Your liked collection and custom playlists
                </p>
              </div>
              <button
                onClick={() => {
                  if (ensureAuth()) setPlaylistModal({ open: true, mode: 'create', track: null });
                }}
                className="px-4 py-2.5 rounded-full bg-[#FA243C] hover:bg-[#ff374e] text-white text-xs font-semibold flex items-center gap-2 transition cursor-pointer shadow-lg shadow-[#FA243C]/20"
              >
                <ListMusic size={15} />
                New Playlist
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {/* Default Liked Songs & Videos Playlist */}
              <button
                onClick={() => setActiveView('liked')}
                className="apple-card rounded-2xl p-3 flex flex-col text-left cursor-pointer group"
              >
                <div className="relative aspect-square rounded-xl overflow-hidden mb-3 bg-gradient-to-br from-[#FA243C] to-[#AF52DE] flex items-center justify-center">
                  <Heart size={40} fill="white" className="text-white transition-transform duration-300 group-hover:scale-110" />
                </div>
                <p className="text-sm font-semibold truncate text-white">Liked Songs</p>
                <p className="text-xs text-white/55 truncate mt-0.5">
                  {likedTracks.length} {likedTracks.length === 1 ? 'track' : 'tracks'}
                </p>
              </button>

              {filteredPlaylists.map((pl) => {
                const plCover = getPlaylistCover(pl);
                return (
                  <button
                    key={pl._id}
                    onClick={() => {
                      setSelectedPlaylistId(pl._id);
                      setActiveView('playlist');
                    }}
                    className="apple-card rounded-2xl p-3 flex flex-col text-left cursor-pointer group"
                  >
                    <div className="relative aspect-square rounded-xl overflow-hidden mb-3 bg-white/5">
                      <CoverArt
                        src={plCover}
                        id={pl._id}
                        title={pl.name}
                        type="playlist"
                        iconSize={34}
                        className="w-full h-full transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <p className="text-sm font-semibold truncate text-white">{pl.name}</p>
                    <p className="text-xs text-white/55 truncate mt-0.5">
                      {pl.tracks?.length || 0} {(pl.tracks?.length || 0) === 1 ? 'track' : 'tracks'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* UPLOAD LIST VIEW (Cards + 3-dot Edit/Delete for owner) */}
        {activeView === 'upload' && (() => {
          const myUploads = user
            ? tracks.filter(
                (t) =>
                  t.uploadedBy &&
                  String(t.uploadedBy._id || t.uploadedBy) === String(user.id) &&
                  matchesSearch(t)
              )
            : [];
          return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight">Your Uploads</h2>
                <p className="text-xs text-white/55 mt-0.5">
                  Manage audio and video files you&apos;ve uploaded
                </p>
              </div>
              <button
                onClick={() => {
                  if (ensureAuth()) {
                    setEditingTrack(null);
                    setShowUpload(true);
                  }
                }}
                className="px-4 py-2.5 rounded-full bg-[#FA243C] hover:bg-[#ff374e] text-white text-xs font-semibold flex items-center gap-2 transition cursor-pointer shadow-lg shadow-[#FA243C]/20"
              >
                <UploadCloud size={15} />
                Upload
              </button>
            </div>

            {!user ? (
              <div className="apple-glass rounded-3xl p-10 text-center">
                <p className="text-sm text-white/65 mb-4">Sign in to view and manage your uploads.</p>
                <button
                  onClick={() => setShowAuth(true)}
                  className="px-5 py-2.5 rounded-full bg-[#FA243C] text-white text-sm font-medium cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            ) : myUploads.length === 0 ? (
              <div className="apple-glass rounded-3xl p-10 text-center">
                <p className="text-sm text-white/50">
                  {searchQuery
                    ? `No uploads matching "${searchQuery}".`
                    : "You haven't uploaded any tracks yet. Click Upload to add music or videos!"}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {myUploads.map((track) => (
                  <TrackCard
                    key={track._id}
                    track={track}
                    allTracks={myUploads}
                    isLiked={likedIds.has(String(track._id))}
                    onToggleLike={handleToggleLike}
                    onNotify={notify}
                    onAddToPlaylist={(t) => {
                      if (ensureAuth()) setPlaylistModal({ open: true, mode: 'add_track', track: t });
                    }}
                    onEditTrack={(t) => {
                      setEditingTrack(t);
                      setShowUpload(true);
                    }}
                    onDeleteTrack={handleDeleteTrack}
                  />
                ))}
              </div>
            )}
          </div>
          );
        })()}

        {/* VIDEOS VIEW */}
        {activeView === 'videos' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold tracking-tight">Music Videos</h2>
                <p className="text-xs text-white/55 mt-0.5">
                  Watch uploaded or featured videos and heart your favorites
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {videoTracks.map((track) => (
                <TrackCard
                  key={track._id}
                  track={track}
                  allTracks={videoTracks}
                  isLiked={likedIds.has(track._id)}
                  onToggleLike={handleToggleLike}
                  onAddToPlaylist={(t) => {
                    if (ensureAuth()) setPlaylistModal({ open: true, mode: 'add_track', track: t });
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* LIKED SONGS & VIDEOS VIEW */}
        {activeView === 'liked' && (
          <div className="space-y-5">
            <div className="apple-glass rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FA243C] to-[#AF52DE] flex items-center justify-center shadow-lg">
                  <Heart size={28} fill="white" className="text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">Liked Songs &amp; Videos</h2>
                  <p className="text-xs text-white/60 mt-0.5">{likedTracks.length} saved items</p>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-white/6 p-1 rounded-full">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'audio', label: 'Songs' },
                  { id: 'video', label: 'Liked Videos' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setLikedFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                      likedFilter === tab.id ? 'bg-white text-black' : 'text-white/65 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {!user ? (
              <div className="apple-glass rounded-3xl p-10 text-center">
                <p className="text-sm text-white/65 mb-4">Sign in or continue as guest to save liked songs and videos.</p>
                <button
                  onClick={() => setShowAuth(true)}
                  className="px-5 py-2.5 rounded-full bg-[#FA243C] text-white text-sm font-medium cursor-pointer"
                >
                  Sign In / Guest
                </button>
              </div>
            ) : (
              <div className="apple-glass rounded-3xl p-3 space-y-1">
                {likedTracks
                  .filter((t) => (likedFilter === 'all' || t.mediaType === likedFilter) && matchesSearch(t))
                  .map((track, idx, arr) => (
                    <TrackRow
                      key={track._id}
                      track={track}
                      index={idx}
                      allTracks={arr}
                      isLiked={true}
                      onToggleLike={handleToggleLike}
                    onNotify={notify}
                      onAddToPlaylist={(t) => setPlaylistModal({ open: true, mode: 'add_track', track: t })}
                    />
                  ))}
                {likedTracks.filter((t) => likedFilter === 'all' || t.mediaType === likedFilter).length === 0 && (
                  <p className="text-sm text-white/45 text-center py-8">Nothing liked here yet.</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* JAM VIEW */}
        {activeView === 'jam' && <JamView allTracks={tracks} user={user} onNotify={notify} />}

        {/* PLAYLIST DETAIL VIEW */}
        {activeView === 'playlist' && selectedPlaylist && (() => {
          const plCover = getPlaylistCover(selectedPlaylist);
          const isOwner = user && (selectedPlaylist.owner?._id || selectedPlaylist.owner) === user.id;
          return (
          <div className="space-y-5">
            <div className="apple-glass rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl shadow-lg overflow-hidden shrink-0">
                  <CoverArt
                    src={plCover}
                    id={selectedPlaylist._id}
                    title={selectedPlaylist.name}
                    type="playlist"
                    iconSize={26}
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold">{selectedPlaylist.name}</h2>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/8 text-[10px] font-medium text-white/70">
                      {selectedPlaylist.isPublic !== false ? <Globe size={10} /> : <Lock size={10} />}
                      {selectedPlaylist.isPublic !== false ? 'Public' : 'Private'}
                    </span>
                  </div>
                  <p className="text-xs text-white/60 mt-0.5">
                    {selectedPlaylist.description ? `${selectedPlaylist.description} • ` : ''}
                    {selectedPlaylist.tracks?.length || 0} tracks
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {selectedPlaylist.tracks?.length > 0 && (
                  <button
                    onClick={() => playTrack(selectedPlaylist.tracks[0], selectedPlaylist.tracks)}
                    className="px-4 py-2 rounded-full bg-white text-black text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play size={14} fill="black" />
                    Play All
                  </button>
                )}
                {selectedPlaylist.isPublic !== false && (
                  <button
                    onClick={() =>
                      shareLink({
                        title: selectedPlaylist.name,
                        text: `Listen to "${selectedPlaylist.name}" on Sonic`,
                        url: `${window.location.origin}/?playlist=${selectedPlaylist._id}`,
                        onCopied: notify,
                      })
                    }
                    className="p-2 rounded-full bg-white/8 hover:bg-white/15 text-white/75 hover:text-white cursor-pointer"
                    title="Share Playlist"
                  >
                    <Share2 size={16} />
                  </button>
                )}
                {isOwner && (
                  <>
                    <button
                      onClick={() =>
                        setPlaylistModal({
                          open: true,
                          mode: 'edit',
                          track: null,
                          playlist: selectedPlaylist,
                        })
                      }
                      className="p-2 rounded-full bg-white/8 hover:bg-white/15 text-white/70 hover:text-white cursor-pointer"
                      title="Edit Playlist"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => handleDeletePlaylist(selectedPlaylist._id)}
                      className="p-2 rounded-full bg-white/8 hover:bg-[#FF453A]/20 text-white/60 hover:text-[#FF453A] cursor-pointer"
                      title="Delete Playlist"
                    >
                      <Trash2 size={16} />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="apple-glass rounded-3xl p-3 space-y-1">
              {(selectedPlaylist.tracks || []).length === 0 ? (
                <p className="text-sm text-white/45 text-center py-8">
                  This playlist is empty. Click "+" on any song or video to add it!
                </p>
              ) : (
                selectedPlaylist.tracks.filter(matchesSearch).map((track, idx, arr) => (
                  <TrackRow
                    key={track._id}
                    track={track}
                    index={idx}
                    allTracks={arr}
                    isLiked={likedIds.has(String(track._id))}
                    onToggleLike={handleToggleLike}
                    onNotify={notify}
                    onRemoveFromPlaylist={
                      user && (selectedPlaylist.owner?._id || selectedPlaylist.owner) === user.id
                        ? (trackId) => handleRemoveFromPlaylist(selectedPlaylist._id, trackId)
                        : undefined
                    }
                  />
                ))
              )}
            </div>
          </div>
          );
        })()}
      </main>

      <PlayerBar likedIds={likedIds} onToggleLike={handleToggleLike} />
      <QueueDrawer />
      <NowPlayingModal likedIds={likedIds} onToggleLike={handleToggleLike} onNotify={notify} />
      <VideoModal likedIds={likedIds} onToggleLike={handleToggleLike} />

      <UploadModal
        isOpen={showUpload}
        editTrack={editingTrack}
        onClose={() => {
          setShowUpload(false);
          setEditingTrack(null);
        }}
        user={user}
        onRequireAuth={() => {
          setShowUpload(false);
          setEditingTrack(null);
          setShowAuth(true);
        }}
        onUploaded={(track) => {
          setTracks((prev) => [track, ...prev]);
          setActiveView('upload');
          notify(`Uploaded "${track.title}"`);
        }}
        onUpdated={(updated) => {
          setTracks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
          setPlaylists((prev) =>
            prev.map((pl) => ({
              ...pl,
              tracks: (pl.tracks || []).map((t) => (t._id === updated._id ? updated : t)),
            }))
          );
          setQueue((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
          notify(`Updated "${updated.title}"`);
        }}
      />

      <PlaylistModal
        isOpen={playlistModal.open}
        onClose={() => setPlaylistModal({ open: false, mode: 'create', track: null, playlist: null })}
        mode={playlistModal.mode}
        playlists={playlists.filter((p) => !user || (p.owner?._id || p.owner) === user.id)}
        targetTrack={playlistModal.track}
        editPlaylist={playlistModal.playlist}
        onCreatePlaylist={handleCreatePlaylist}
        onUpdatePlaylist={handleUpdatePlaylist}
        onAddTrackToPlaylist={handleAddTrackToPlaylist}
      />

      <AuthModal
        isOpen={showAuth}
        onClose={() => setShowAuth(false)}
        onSuccess={(u) => {
          localStorage.setItem('sonic_user', JSON.stringify(u));
          setUser(u);
          notify(`Welcome, ${u.displayName || u.username}!`);
        }}
      />

      <ProfileModal
        isOpen={showProfile}
        onClose={() => setShowProfile(false)}
        user={user}
        onUpdateUser={setUser}
        onLogout={handleLogout}
        onNotify={notify}
      />

      <ConfirmModal
        isOpen={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        variant={confirmState.variant}
        onConfirm={confirmState.onConfirm}
        onClose={() => setConfirmState((s) => ({ ...s, open: false }))}
      />

      {toast && (
        <div className="fixed top-5 right-5 z-50 apple-glass-elevated px-4 py-2.5 rounded-2xl text-xs font-medium text-white shadow-xl">
          {toast}
        </div>
      )}

      {/* Spacer when player bar is hidden */}
      {!currentTrack && <div className="hidden" />}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const cached = localStorage.getItem('sonic_user');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (user) {
      localStorage.setItem('sonic_user', JSON.stringify(user));
    }
  }, [user]);

  useEffect(() => {
    // Handle Google OAuth2 redirect hash (#access_token=...)
    if (window.location.hash && window.location.hash.includes('access_token=')) {
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const accessToken = hashParams.get('access_token');
      window.history.replaceState(null, '', window.location.pathname + window.location.search);

      if (accessToken) {
        api.auth
          .google({ accessToken })
          .then((data) => {
            localStorage.setItem('sonic_token', data.token);
            localStorage.setItem('sonic_user', JSON.stringify(data.user));
            setUser(data.user);
          })
          .catch((err) => console.error('Google redirect login failed:', err));
        return;
      }
    }

    const token = localStorage.getItem('sonic_token');
    if (token) {
      api.auth
        .me()
        .then((res) => {
          localStorage.setItem('sonic_user', JSON.stringify(res.user));
          setUser(res.user);
        })
        .catch(() => {
          // Only clear on explicit 401 (handled in client.js); keep cached user on transient network wakeups
          if (!localStorage.getItem('sonic_token')) {
            localStorage.removeItem('sonic_user');
            setUser(null);
          }
        });
    } else {
      localStorage.removeItem('sonic_user');
      setUser(null);
    }
  }, []);

  return (
    <PlayerProvider user={user}>
      <MainApp user={user} setUser={setUser} />
    </PlayerProvider>
  );
}

