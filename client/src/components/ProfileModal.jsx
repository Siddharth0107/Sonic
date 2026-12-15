import React, { useEffect, useState } from 'react';
import { X, LogOut, KeyRound, User as UserIcon, Mail } from 'lucide-react';
import { api } from '../api/client';

export default function ProfileModal({ isOpen, onClose, user, onUpdateUser, onLogout, onNotify }) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !user) return;
    setUsername(user.username || '');
    setDisplayName(user.displayName || user.username || '');
    setCurrentPassword('');
    setNewPassword('');
    setError('');
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setLoadingProfile(true);
    try {
      const { user: updated } = await api.auth.updateProfile({ username, displayName });
      localStorage.setItem('sonic_user', JSON.stringify(updated));
      onUpdateUser(updated);
      onNotify?.('Profile updated');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setError('');
    setLoadingPassword(true);
    try {
      await api.auth.updatePassword({ currentPassword, newPassword });
      const updated = { ...user, hasPassword: true };
      localStorage.setItem('sonic_user', JSON.stringify(updated));
      onUpdateUser(updated);
      setCurrentPassword('');
      setNewPassword('');
      onNotify?.('Password updated');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingPassword(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md apple-glass-elevated rounded-3xl p-6 my-auto space-y-5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.displayName}
                className="w-11 h-11 rounded-full object-cover shrink-0"
              />
            ) : (
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center text-base font-bold text-white shrink-0"
                style={{ backgroundColor: user.avatarColor || '#FA243C' }}
              >
                {(user.displayName || user.username || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-lg font-semibold truncate">{user.displayName || user.username}</h2>
              <p className="text-xs text-white/55 flex items-center gap-1 truncate">
                <Mail size={11} className="shrink-0" />
                {user.email}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/8 hover:bg-white/15 text-white/75 cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Username & Display Name */}
        <form onSubmit={handleSaveProfile} className="space-y-3 pt-2 border-t border-white/10">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/45 flex items-center gap-1.5">
            <UserIcon size={13} />
            Account Details
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-white/55 mb-1">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-white/55 mb-1">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loadingProfile}
            className="w-full py-2 rounded-xl bg-white/12 hover:bg-white/18 text-white text-xs font-semibold cursor-pointer transition"
          >
            {loadingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {/* Password Update / Reset */}
        <form onSubmit={handleSavePassword} className="space-y-3 pt-2 border-t border-white/10">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/45 flex items-center gap-1.5">
            <KeyRound size={13} />
            {user.hasPassword ? 'Change Password' : 'Set Password'}
          </p>
          {user.hasPassword && (
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="w-full px-3 py-2 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
            />
          )}
          <input
            type="password"
            required
            minLength={4}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 4 chars)"
            className="w-full px-3 py-2 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
          />
          <button
            type="submit"
            disabled={loadingPassword}
            className="w-full py-2 rounded-xl bg-white/12 hover:bg-white/18 text-white text-xs font-semibold cursor-pointer transition"
          >
            {loadingPassword ? 'Updating...' : user.hasPassword ? 'Update Password' : 'Set Password'}
          </button>
        </form>

        {error && <p className="text-xs text-[#FF453A]">{error}</p>}

        <button
          type="button"
          onClick={() => {
            onLogout();
            onClose();
          }}
          className="w-full py-2.5 rounded-xl bg-[#FF453A]/15 hover:bg-[#FF453A]/25 text-[#FF453A] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <LogOut size={16} />
          Sign Out
        </button>
      </div>
    </div>
  );
}
