import React, { useEffect, useState } from 'react';
import { X, UploadCloud, Music, Film, Image as ImageIcon, Play, Captions } from 'lucide-react';
import { api } from '../api/client';

function getMediaDuration(file) {
  return new Promise((resolve) => {
    const isVid = file.type?.startsWith('video/') || /\.(mp4|webm|mov|mkv|m4v)$/i.test(file.name);
    const el = document.createElement(isVid ? 'video' : 'audio');
    const url = URL.createObjectURL(file);
    el.preload = 'metadata';
    el.onloadedmetadata = () => {
      const dur = Number.isFinite(el.duration) ? Math.round(el.duration) : 0;
      URL.revokeObjectURL(url);
      resolve(dur);
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    el.src = url;
  });
}

export default function UploadModal({
  isOpen,
  onClose,
  onUploaded,
  onUpdated,
  editTrack = null,
  user,
  onRequireAuth,
}) {
  const [mediaFiles, setMediaFiles] = useState([]);
  const [coverFile, setCoverFile] = useState(null);
  const [captionFile, setCaptionFile] = useState(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState('');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [loading, setLoading] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editTrack) {
      setMediaFiles([]);
      setCoverFile(null);
      setCaptionFile(null);
      setCoverPreviewUrl(editTrack.coverUrl || '');
      setTitle(editTrack.title || '');
      setArtist(editTrack.artist || '');
      setAlbum(editTrack.album || '');
    } else {
      setMediaFiles([]);
      setCoverFile(null);
      setCaptionFile(null);
      setCoverPreviewUrl('');
      setTitle('');
      setArtist('');
      setAlbum('');
    }
    setError('');
    setProgressText('');
  }, [isOpen, editTrack]);

  useEffect(() => {
    if (!coverFile) return;
    const url = URL.createObjectURL(coverFile);
    setCoverPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  if (!isOpen) return null;

  const isBulk = !editTrack && mediaFiles.length > 1;
  const singleFile = mediaFiles[0] || null;
  const isVideo = editTrack
    ? editTrack.mediaType === 'video'
    : singleFile?.type?.startsWith('video/') || /\.(mp4|webm|mov|mkv|m4v)$/i.test(singleFile?.name || '');

  const handleFilesSelect = (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setMediaFiles(files);
    if (files.length === 1) {
      setTitle(files[0].name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }

    setError('');
    setLoading(true);

    try {
      if (editTrack) {
        const fd = new FormData();
        fd.append('title', title.trim() || editTrack.title);
        fd.append('artist', artist.trim());
        fd.append('album', album.trim());
        if (coverFile) fd.append('cover', coverFile);
        if (captionFile) fd.append('caption', captionFile);
        const { track } = await api.tracks.update(editTrack._id, fd);
        onUpdated?.(track);
        onClose();
        return;
      }

      if (!mediaFiles.length) {
        setError('Please choose at least one audio or video file');
        setLoading(false);
        return;
      }

      if (isBulk) {
        const uploaded = [];
        for (let i = 0; i < mediaFiles.length; i++) {
          const file = mediaFiles[i];
          setProgressText(`Uploading ${i + 1} of ${mediaFiles.length}...`);
          const dur = await getMediaDuration(file);
          const fd = new FormData();
          fd.append('media', file);
          fd.append('title', file.name.replace(/\.[^/.]+$/, ''));
          fd.append('artist', '');
          fd.append('album', '');
          fd.append('duration', String(dur));
          const { track } = await api.tracks.upload(fd);
          uploaded.push(track);
        }
        uploaded.forEach((t) => onUploaded?.(t));
        onClose();
      } else {
        const dur = await getMediaDuration(singleFile);
        const fd = new FormData();
        fd.append('media', singleFile);
        if (coverFile) fd.append('cover', coverFile);
        if (captionFile) fd.append('caption', captionFile);
        fd.append('title', title.trim() || singleFile.name.replace(/\.[^/.]+$/, ''));
        fd.append('artist', artist.trim());
        fd.append('album', album.trim());
        fd.append('duration', String(dur));
        const { track } = await api.tracks.upload(fd);
        onUploaded?.(track);
        onClose();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setProgressText('');
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg apple-glass-elevated rounded-3xl p-6 my-auto"
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold text-white">
              {editTrack ? 'Edit Track' : 'Upload'}
            </h2>
            <p className="text-xs text-white/55">
              Audio (.mp3, .wav, .m4a, .flac) or Video (.mp4, .webm)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/8 hover:bg-white/15 text-white/75 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!editTrack && (
            <label className="block border border-dashed border-white/20 hover:border-[#FA243C]/70 rounded-2xl p-5 text-center cursor-pointer bg-white/3 transition">
              <input
                type="file"
                multiple
                accept="audio/*,video/*"
                className="hidden"
                onChange={(e) => handleFilesSelect(e.target.files)}
              />
              {mediaFiles.length > 1 ? (
                <div className="flex flex-col items-center gap-1.5 text-sm font-medium text-white">
                  <UploadCloud size={24} className="text-[#30D158]" />
                  <span>{mediaFiles.length} files selected for bulk upload</span>
                  <span className="text-xs text-white/50">
                    Filenames will be used as titles (you can edit details anytime)
                  </span>
                </div>
              ) : singleFile ? (
                <div className="flex items-center justify-center gap-2.5 text-sm font-medium text-white">
                  {isVideo ? (
                    <Film size={20} className="text-[#FA243C]" />
                  ) : (
                    <Music size={20} className="text-[#0A84FF]" />
                  )}
                  <span className="truncate max-w-[300px]">{singleFile.name}</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 text-white/60">
                  <UploadCloud size={28} className="text-[#0A84FF]" />
                  <span className="text-sm font-medium text-white">
                    Choose audio or video files (single or bulk)
                  </span>
                  <span className="text-xs text-white/45">Up to 250 MB per file</span>
                </div>
              )}
            </label>
          )}

          {isBulk ? (
            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {mediaFiles.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/6 text-xs"
                >
                  <span className="truncate text-white/90">{f.name.replace(/\.[^/.]+$/, '')}</span>
                  <span className="text-[10px] text-white/45 shrink-0">
                    {(f.size / (1024 * 1024)).toFixed(1)} MB
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-white/60 mb-1">
                    Title {!editTrack && <span className="text-[10px] text-white/40">(from filename)</span>}
                  </label>
                  <input
                    type="text"
                    value={title}
                    readOnly={!editTrack}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Track title"
                    className={`w-full px-3 py-2 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none ${
                      !editTrack ? 'opacity-65 cursor-not-allowed' : 'focus:border-[#FA243C]'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs text-white/60 mb-1">Artist</label>
                  <input
                    type="text"
                    value={artist}
                    onChange={(e) => setArtist(e.target.value)}
                    placeholder="Artist name"
                    className="w-full px-3 py-2 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-white/60 mb-1">Album</label>
                  <input
                    type="text"
                    value={album}
                    onChange={(e) => setAlbum(e.target.value)}
                    placeholder="Album Title"
                    className="w-full px-3 py-2 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-white/60 mb-1">Cover Art (optional)</label>
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/8 border border-white/10 text-xs text-white/75 cursor-pointer hover:bg-white/12 truncate">
                    {coverPreviewUrl ? (
                      <img
                        src={coverPreviewUrl}
                        alt="Cover preview"
                        className="w-5 h-5 rounded object-cover shrink-0"
                      />
                    ) : (
                      <ImageIcon size={14} className="shrink-0" />
                    )}
                    <span className="truncate">{coverFile ? coverFile.name : 'Select image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </div>

              {isVideo && (
                <div>
                  <label className="block text-xs text-white/60 mb-1">
                    Captions / Subtitles (optional .vtt or .srt)
                  </label>
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/8 border border-white/10 text-xs text-white/75 cursor-pointer hover:bg-white/12 truncate">
                    <Captions size={14} className="shrink-0 text-white/70" />
                    <span className="truncate">
                      {captionFile
                        ? captionFile.name
                        : editTrack?.captionUrl
                        ? 'Replace existing captions (.vtt / .srt)'
                        : 'Select .vtt or .srt file'}
                    </span>
                    <input
                      type="file"
                      accept=".vtt,.srt,text/vtt,application/x-subrip"
                      className="hidden"
                      onChange={(e) => setCaptionFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              )}

              {/* Live Now-Playing Card Preview */}
              {(singleFile || editTrack || coverPreviewUrl) && (
                <div className="pt-1">
                  <p className="text-[11px] font-medium text-white/45 mb-2">
                    Player Card Preview
                  </p>
                  <div className="apple-card rounded-2xl p-3 flex items-center gap-3.5 max-w-xs">
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-gradient-to-br from-[#FA243C] to-[#7B1FA2] flex items-center justify-center">
                      {coverPreviewUrl ? (
                        <img
                          src={coverPreviewUrl}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xl font-bold text-white">
                          {(title || singleFile?.name || 'S')[0].toUpperCase()}
                        </span>
                      )}
                      {isVideo && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-full bg-black/70 text-[9px] font-semibold text-white flex items-center gap-0.5">
                          <Film size={9} className="text-[#FA243C]" />
                          Video
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate text-white">
                        {title || singleFile?.name?.replace(/\.[^/.]+$/, '') || 'Track Title'}
                      </p>
                      <p className="text-xs text-white/55 truncate mt-0.5">
                        {artist || 'Artist'}
                      </p>
                      {album && (
                        <p className="text-[11px] text-white/40 truncate mt-0.5">{album}</p>
                      )}
                    </div>
                    <div className="w-8 h-8 rounded-full bg-[#FA243C] flex items-center justify-center shrink-0">
                      <Play size={14} fill="white" className="ml-0.5 text-white" />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {error && <p className="text-xs text-[#FF453A]">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#FA243C] hover:bg-[#ff374e] disabled:opacity-50 text-white font-medium text-sm transition cursor-pointer"
          >
            {loading
              ? progressText || 'Saving...'
              : editTrack
              ? 'Save Changes'
              : isBulk
              ? `Upload ${mediaFiles.length} Files`
              : 'Upload to Library'}
          </button>
        </form>
      </div>
    </div>
  );
}
