import { useState, type FormEvent } from 'react';
import { useSocialStore } from '../store/socialStore';

export function AuthModal() {
  const open = useSocialStore((s) => s.authModalOpen);
  const setOpen = useSocialStore((s) => s.setAuthModalOpen);
  const login = useSocialStore((s) => s.login);
  const register = useSocialStore((s) => s.register);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const err =
      mode === 'login' ? await login(username, password) : await register(username, password);
    setBusy(false);
    if (err) {
      setError(err);
    } else {
      setUsername('');
      setPassword('');
    }
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#060b16]/75 p-4">
      <div className="hud-surface w-full max-w-sm p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-400">
              Frostline Account
            </div>
            <h2 className="mt-1 text-xl font-semibold text-slate-50">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-xs text-slate-400 hover:text-white transition"
          >
            Close
          </button>
        </div>

        <div className="mt-4 flex gap-5 border-b border-slate-400/20 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`border-b-2 pb-2 font-medium transition ${
              mode === 'login'
                ? 'border-amber-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`border-b-2 pb-2 font-medium transition ${
              mode === 'register'
                ? 'border-amber-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Username
            </label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. sachin"
              autoComplete="username"
              required
              className="w-full rounded-[2px] border border-slate-400/25 bg-[#09101d]/85 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="4+ characters"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              className="w-full rounded-[2px] border border-slate-400/25 bg-[#09101d]/85 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {error && (
            <div className="border-l-2 border-l-rose-400 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-[2px] bg-slate-100 py-2.5 text-xs font-semibold text-slate-950 hover:bg-white disabled:opacity-60 transition"
          >
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setOpen(false)}
          className="mt-3 w-full py-1.5 text-[11px] text-slate-400 hover:text-slate-200 transition"
        >
          Continue as Guest
        </button>
      </div>
    </div>
  );
}
