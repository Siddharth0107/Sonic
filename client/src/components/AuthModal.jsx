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
      setLoading(false);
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

  if (!isOpen) return null;

  const handleGoogleSignIn = () => {
    if (!googleClientId) {
      setError('Google Auth is not configured on the server yet.');
      return;
    }
    if (!window.google?.accounts?.oauth2) {
      setError('Google Sign-In is still loading. Please try again in a second.');
      return;
    }

    setError('');
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: googleClientId,
      scope: 'openid email profile',
      prompt: 'select_account',
      callback: async (tokenResponse) => {
        if (tokenResponse?.error || !tokenResponse?.access_token) {
          setError(tokenResponse?.error_description || 'Google sign-in was cancelled.');
          return;
        }
        setLoading(true);
        try {
          const data = await api.auth.google({ accessToken: tokenResponse.access_token });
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

    tokenClient.requestAccessToken({ prompt: 'select_account' });
  };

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
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-white/12 hover:bg-white/18 border border-[#FA243C]/60 hover:border-[#FA243C] text-white text-sm font-medium flex items-center justify-center gap-2.5 transition cursor-pointer shadow-lg shadow-[#FA243C]/10"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continue with Google
            </button>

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
              disabled={loading}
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
