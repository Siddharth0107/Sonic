import React, { useEffect, useRef, useState } from 'react';
import { X, Sparkles, Mail, ArrowLeft } from 'lucide-react';
import { api } from '../api/client';

export default function AuthModal({ isOpen, onClose, onSuccess }) {
  const [step, setStep] = useState('options'); // 'options' | 'email'
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [googleClientId, setGoogleClientId] = useState(import.meta.env.VITE_GOOGLE_CLIENT_ID || '');
  const googleBtnRef = useRef(null);
  const onSuccessRef = useRef(onSuccess);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onCloseRef.current = onClose;
  }, [onSuccess, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setStep('options');
      setError('');
      return;
    }
    if (!googleClientId) {
      api.auth
        .config()
        .then((res) => {
          if (res.googleClientId) setGoogleClientId(res.googleClientId);
        })
        .catch(() => {});
    }
  }, [isOpen, googleClientId]);

  useEffect(() => {
    if (!isOpen || step !== 'options' || !googleClientId || !window.google?.accounts?.id || !googleBtnRef.current) {
      return;
    }

    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: async (response) => {
        if (!response?.credential) return;
        setError('');
        setLoading(true);
        try {
          const data = await api.auth.google(response.credential);
          localStorage.setItem('sonic_token', data.token);
          onSuccessRef.current?.(data.user);
          onCloseRef.current?.();
        } catch (err) {
          setError(err.message);
        } finally {
          setLoading(false);
        }
      },
    });

    googleBtnRef.current.innerHTML = '';
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'filled_black',
      size: 'large',
      shape: 'rectangular',
      width: 334,
      text: 'continue_with',
    });
  }, [isOpen, step, googleClientId]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data =
        mode === 'register'
          ? await api.auth.register({ username, email, password, displayName: username })
          : await api.auth.login({ emailOrUsername: email || username, password });
      localStorage.setItem('sonic_token', data.token);
      onSuccess(data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await api.auth.guest();
      localStorage.setItem('sonic_token', data.token);
      onSuccess(data.user);
      onClose();
    } catch (err) {
      setError(err.message);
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
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            {step === 'email' && (
              <button
                type="button"
                onClick={() => {
                  setStep('options');
                  setError('');
                }}
                className="p-1.5 rounded-full bg-white/8 hover:bg-white/15 text-white/75 cursor-pointer"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <div>
              <h2 className="text-lg font-semibold">
                {step === 'options' ? 'Sign In' : mode === 'login' ? 'Continue with Email' : 'Create Account'}
              </h2>
              <p className="text-xs text-white/50">Sync playlists, likes &amp; uploads</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/8 hover:bg-white/15 text-white/75 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {step === 'options' ? (
          <div className="space-y-3">
            {/* Highlighted Google Sign-In with matching dark surface, outline & hover */}
            {googleClientId ? (
              <div className="w-full rounded-xl overflow-hidden border border-[#FA243C]/60 hover:border-[#FA243C] bg-[#131314] flex justify-center transition shadow-lg shadow-[#FA243C]/10">
                <div ref={googleBtnRef} className="w-full flex justify-center" />
              </div>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setError('Add GOOGLE_CLIENT_ID to server/.env to enable Google Sign-In.')
                }
                className="w-full py-2.5 rounded-xl bg-white/12 hover:bg-white/18 border border-[#FA243C]/60 hover:border-[#FA243C] text-white text-sm font-medium flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-[#FA243C]/10"
              >
                Continue with Google
              </button>
            )}

            <button
              type="button"
              onClick={handleGuest}
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 text-white text-sm font-medium flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Sparkles size={16} className="text-[#FA243C]" />
              Continue Instantly as Guest
            </button>

            <button
              type="button"
              onClick={() => setStep('email')}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 text-white text-sm font-medium flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Mail size={16} className="text-[#0A84FF]" />
              Continue with Email
            </button>

            {loading && (
              <p className="text-xs text-center text-white/70 animate-pulse pt-1">
                Signing in... (first request may take ~20s if server is waking up)
              </p>
            )}
            {error && <p className="text-xs text-[#FF453A] pt-1">{error}</p>}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
              />
            )}

            <input
              type="text"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={mode === 'login' ? 'Email or Username' : 'Email address'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
            />

            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/10 text-sm text-white focus:outline-none focus:border-[#FA243C]"
            />

            {error && <p className="text-xs text-[#FF453A]">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#FA243C] hover:bg-[#ff374e] text-white font-medium text-sm transition cursor-pointer"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>

            <p className="text-xs text-center text-white/50 pt-1">
              {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
                className="text-[#FA243C] font-medium hover:underline cursor-pointer"
              >
                {mode === 'login' ? 'Sign Up' : 'Sign In'}
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
