import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';

interface AdminUnlockModalProps {
  open: boolean;
  onClose: () => void;
  onVerify: (passcode: string) => Promise<boolean>;
}

export function AdminUnlockModal({
  open,
  onClose,
  onVerify,
}: AdminUnlockModalProps) {
  const [passcode, setPasscode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!passcode.trim()) {
      setError('Enter the admin passcode.');
      return;
    }
    setChecking(true);
    try {
      const ok = await onVerify(passcode);
      if (ok) {
        setPasscode('');
        onClose();
      } else {
        setError('Incorrect passcode.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-unlock-title"
    >
      <div className="w-full max-w-sm rm-surface rounded-2xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div
              className="h-9 w-9 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--app-accent-soft)', color: 'var(--app-accent-text)' }}
            >
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h3 id="admin-unlock-title" className="text-base font-semibold">
                Admin Access
              </h3>
              <p className="text-xs rm-muted">Enter passcode to unlock controls</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPasscode('');
              setError(null);
              onClose();
            }}
            aria-label="Close admin unlock dialog"
            className="h-8 w-8 flex items-center justify-center rounded-md rm-muted hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="admin-passcode-input"
              className="block text-xs font-medium rm-muted mb-1.5"
            >
              Admin passcode
            </label>
            <div className="relative">
              <input
                id="admin-passcode-input"
                type={showPass ? 'text' : 'password'}
                autoFocus
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  setError(null);
                }}
                placeholder="Enter passcode"
                className="w-full h-11 pl-3.5 pr-11 rm-input rounded-xl text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPass((p) => !p)}
                aria-label={showPass ? 'Hide passcode' : 'Show passcode'}
                className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center rm-muted"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-lg px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setPasscode('');
                setError(null);
                onClose();
              }}
              className="h-10 px-4 text-xs font-medium rounded-lg border rm-divider rm-muted hover:opacity-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={checking}
              className="h-10 px-5 text-xs font-semibold rounded-lg transition-opacity disabled:opacity-60"
              style={{
                background: 'var(--app-cta-bg)',
                color: 'var(--app-cta-text)',
              }}
            >
              {checking ? 'Checking…' : 'Unlock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
