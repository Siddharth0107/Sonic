import React, { useEffect, useState } from 'react';
import { X, ListMusic, Plus, Image as ImageIcon, Globe, Lock } from 'lucide-react';

export default function PlaylistModal({
  isOpen,
  onClose,
  mode, // 'create' | 'edit' | 'add_track'
  playlists,
  targetTrack,
  editPlaylist = null,
  onCreatePlaylist,
  onUpdatePlaylist,
  onAddTrackToPlaylist,
}) {
  const [innerMode, setInnerMode] = useState(mode);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setInnerMode(mode);
    if (mode === 'edit' && editPlaylist) {
      setName(editPlaylist.name || '');
      setDescription(editPlaylist.description || '');
      setIsPublic(editPlaylist.isPublic !== false);
      setCoverPreview(editPlaylist.coverUrl || '');
      setCoverFile(null);
    } else {
      setName('');
      setDescription('');
      setIsPublic(true);
      setCoverPreview('');
      setCoverFile(null);
    }
  }, [isOpen, mode, editPlaylist]);

  useEffect(() => {
    if (!coverFile) return;
    const url = URL.createObjectURL(coverFile);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  if (!isOpen) return null;

  const handleCreateOrEdit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('name', name.trim());
      fd.append('description', description.trim());
      fd.append('isPublic', String(isPublic));
      if (coverFile) fd.append('cover', coverFile);

      if (innerMode === 'edit' && editPlaylist) {
        await onUpdatePlaylist(editPlaylist._id, fd);
      } else {
        const created = await onCreatePlaylist(fd);
        if (targetTrack && created?._id) {
          await onAddTrackToPlaylist(created._id, targetTrack._id);
        }
      }
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xl flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm apple-glass-elevated rounded-3xl p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold truncate pr-2">
            {innerMode === 'create'
              ? 'New Playlist'
              : innerMode === 'edit'
              ? 'Edit Playlist'
              : `Add "${targetTrack?.title}"`}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/8 hover:bg-white/15 text-white/75 cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {innerMode === 'create' || innerMode === 'edit' ? (
          <form onSubmit={handleCreateOrEdit} className="space-y-3">
            <div className="flex items-center gap-3">
              <label className="w-16 h-16 rounded-2xl bg-white/8 border border-white/12 flex items-center justify-center overflow-hidden cursor-pointer hover:border-[#FA243C] shrink-0">
                {coverPreview ? (
                  <img src={coverPreview} alt="Cover" className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon size={20} className="text-white/50" />
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                />
              </label>
              <div className="flex-1">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Playlist name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
                />
                <p className="text-[10px] text-white/45 mt-1">
                  Optional cover (auto-uses first track cover if empty)
                </p>
              </div>
            </div>

            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description (optional)"
              className="w-full px-3.5 py-2 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
            />

            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/6 border border-white/8">
              <span className="text-xs text-white/80 flex items-center gap-2">
                {isPublic ? <Globe size={14} className="text-[#30D158]" /> : <Lock size={14} className="text-white/60" />}
                {isPublic ? 'Public Playlist (Visible to all)' : 'Private Playlist (Only you)'}
              </span>
              <button
                type="button"
                onClick={() => setIsPublic((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition ${
                  isPublic ? 'bg-[#30D158]/20 text-[#30D158]' : 'bg-white/10 text-white/70'
                }`}
              >
                {isPublic ? 'Public' : 'Private'}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#FA243C] hover:bg-[#ff374e] text-white font-medium text-sm cursor-pointer"
            >
              {loading
                ? 'Saving...'
                : innerMode === 'edit'
                ? 'Save Changes'
                : targetTrack
                ? 'Create & Add Track'
                : 'Create Playlist'}
            </button>
          </form>
        ) : (
          <div className="space-y-2.5">
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {playlists.length === 0 ? (
                <p className="text-xs text-white/55 py-2">
                  You don&apos;t have any playlists yet. Create one below or cancel!
                </p>
              ) : (
                playlists.map((pl) => (
                  <button
                    key={pl._id}
                    onClick={async () => {
                      await onAddTrackToPlaylist(pl._id, targetTrack._id);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/6 hover:bg-white/12 text-sm cursor-pointer transition"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <ListMusic size={16} className="text-[#FA243C]" />
                      <span className="truncate">{pl.name}</span>
                    </span>
                    <Plus size={15} className="text-white/60" />
                  </button>
                ))
              )}
            </div>

            <div className="flex gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setInnerMode('create')}
                className="flex-1 py-2 rounded-xl bg-[#FA243C] hover:bg-[#ff374e] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} />
                Create Playlist
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-white/8 hover:bg-white/14 text-white/75 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
