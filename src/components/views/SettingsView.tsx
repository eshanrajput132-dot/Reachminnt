import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LifeBuoy,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { UserAccount } from '../../types/smm';
import { formatCurrency, formatDateTime } from '../../lib/storage';

interface SettingsViewProps {
  user: UserAccount;
  apiKey: string;
  userTicketsCount: number;
  onUpdateProfile: (name: string) => void;
  onUpdateSettings: (
    updates: Partial<
      Pick<UserAccount, 'timezone' | 'username' | 'twoFactorEnabled' | 'whatsappNumber'>
    >,
    message?: string,
  ) => void;
  onRegenerateApiKey: () => void;
  onChangeEmail: (newEmail: string, currentPassword: string) => Promise<string | null>;
  onChangePassword: (currentPassword: string, nextPassword: string) => Promise<string | null>;
  onOpenTickets: () => void;
  onSignOut: () => void;
}

const TIMEZONES = [
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST +05:30)' },
  { value: 'Africa/Abidjan', label: 'Africa/Abidjan (GMT +00:00)' },
  { value: 'UTC', label: 'UTC (+00:00)' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai (GST +04:00)' },
  { value: 'Asia/Dhaka', label: 'Asia/Dhaka (BST +06:00)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT +08:00)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
  { value: 'America/New_York', label: 'America/New_York (EST/EDT)' },
];

export function SettingsView({
  user,
  apiKey,
  userTicketsCount,
  onUpdateProfile,
  onUpdateSettings,
  onRegenerateApiKey,
  onChangeEmail,
  onChangePassword,
  onOpenTickets,
  onSignOut,
}: SettingsViewProps) {
  const defaultUsername = useMemo(() => {
    if (user.username) return user.username;
    const prefix = user.email.split('@')[0]?.replace(/[^a-zA-Z0-9_]/g, '') || 'user';
    return `${prefix}${user.id.slice(-4)}`;
  }, [user.username, user.email, user.id]);

  // Timezone
  const [timezone, setTimezone] = useState(user.timezone ?? 'Asia/Kolkata');

  // API key visibility & copy
  const [showKey, setShowKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  // Profile / Username
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(defaultUsername);

  // Email change
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);
  const [savingEmail, setSavingEmail] = useState(false);

  // Two-factor authentication (real email OTP via backend SMTP)
  const [emailOtpConfigured, setEmailOtpConfigured] = useState<boolean | null>(null);
  const [twoFactorCodeInput, setTwoFactorCodeInput] = useState('');
  const [otpSentMessage, setOtpSentMessage] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [twoFactorError, setTwoFactorError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/2fa/status');
        if (!res.ok) {
          if (active) setEmailOtpConfigured(false);
          return;
        }
        const data = (await res.json()) as { configured?: boolean };
        if (active) setEmailOtpConfigured(Boolean(data.configured));
      } catch {
        if (active) setEmailOtpConfigured(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  // Authorized WhatsApp Number
  const [whatsappNumber, setWhatsappNumber] = useState(user.whatsappNumber ?? '');
  const [waError, setWaError] = useState<string | null>(null);

  // Password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passError, setPassError] = useState<string | null>(null);
  const [passSuccess, setPassSuccess] = useState<string | null>(null);
  const [savingPass, setSavingPass] = useState(false);

  const maskedKey = showKey
    ? apiKey
    : `${apiKey.slice(0, 5)}${'*'.repeat(Math.max(12, apiKey.length - 10))}${apiKey.slice(-5)}`;

  const handleSaveTimezone = (e: FormEvent) => {
    e.preventDefault();
    onUpdateSettings({ timezone }, `Timezone updated to ${timezone}.`);
  };

  const handleCopyApiKey = async () => {
    try {
      await navigator.clipboard.writeText(apiKey);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length >= 2 && name.trim() !== user.name) {
      onUpdateProfile(name.trim());
    }
    const cleanUser = username.trim().replace(/[^a-zA-Z0-9_.-]/g, '');
    if (cleanUser.length >= 3 && cleanUser !== (user.username ?? defaultUsername)) {
      onUpdateSettings({ username: cleanUser }, 'Username updated.');
    }
  };

  const handleChangeEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailSuccess(null);

    const cleaned = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setEmailError('Enter a valid new email address.');
      return;
    }
    if (cleaned === user.email.toLowerCase()) {
      setEmailError('New email must be different from your current email.');
      return;
    }
    if (user.provider === 'email' && !emailPassword) {
      setEmailError('Enter your current password to confirm email change.');
      return;
    }

    setSavingEmail(true);
    try {
      const err = await onChangeEmail(cleaned, emailPassword);
      if (err) {
        setEmailError(err);
      } else {
        setNewEmail('');
        setEmailPassword('');
        setEmailSuccess('Email address updated successfully.');
      }
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSend2faCode = async () => {
    setTwoFactorError(null);
    setOtpSentMessage(null);
    setSendingOtp(true);
    try {
      const res = await fetch('/api/2fa/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email, name: user.name }),
      });
      const data = (await res.json().catch(() => null)) as
        | { sent?: boolean; error?: string; retryAfter?: number }
        | null;

      if (!res.ok || !data?.sent) {
        if (data?.retryAfter) setResendCooldown(data.retryAfter);
        setTwoFactorError(data?.error ?? 'Could not send OTP email. Please try again.');
        return;
      }

      setOtpSentMessage(
        `A 6-digit verification code has been sent to ${user.email}. Check your Inbox or Spam folder.`,
      );
      setResendCooldown(60);
    } catch {
      setTwoFactorError('Unable to connect to the email server.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleToggle2fa = async (e: FormEvent) => {
    e.preventDefault();
    setTwoFactorError(null);

    if (user.twoFactorEnabled) {
      onUpdateSettings({ twoFactorEnabled: false }, 'Two-factor authentication disabled.');
      setOtpSentMessage(null);
      setTwoFactorCodeInput('');
      return;
    }

    const cleanCode = twoFactorCodeInput.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setTwoFactorError('Enter the 6-digit code sent to your email.');
      return;
    }

    setVerifyingOtp(true);
    try {
      const res = await fetch('/api/2fa/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email, code: cleanCode }),
      });
      const data = (await res.json().catch(() => null)) as
        | { verified?: boolean; error?: string }
        | null;

      if (!res.ok || !data?.verified) {
        setTwoFactorError(data?.error ?? 'Invalid verification code.');
        return;
      }

      onUpdateSettings({ twoFactorEnabled: true }, 'Two-factor authentication enabled.');
      setOtpSentMessage(null);
      setTwoFactorCodeInput('');
      setResendCooldown(0);
    } catch {
      setTwoFactorError('Unable to verify code right now. Please try again.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSaveWhatsapp = (e: FormEvent) => {
    e.preventDefault();
    setWaError(null);
    const cleaned = whatsappNumber.replace(/[^\d+]/g, '').trim();
    if (cleaned && cleaned.replace(/\D/g, '').length < 10) {
      setWaError('Enter a valid WhatsApp number (at least 10 digits).');
      return;
    }
    onUpdateSettings(
      { whatsappNumber: cleaned },
      cleaned ? 'Authorized WhatsApp number saved.' : 'Authorized WhatsApp number cleared.',
    );
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(null);

    if (nextPassword.length < 6) {
      setPassError('New password must be at least 6 characters.');
      return;
    }
    if (nextPassword !== confirmPassword) {
      setPassError('New passwords do not match.');
      return;
    }

    setSavingPass(true);
    try {
      const err = await onChangePassword(currentPassword, nextPassword);
      if (err) {
        setPassError(err);
      } else {
        setCurrentPassword('');
        setNextPassword('');
        setConfirmPassword('');
        setPassSuccess('Password updated successfully.');
      }
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Timezone */}
      <section className="rm-surface rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <Globe className="h-4 w-4" style={{ color: 'var(--app-accent-text)' }} />
          <div>
            <h2 className="text-base font-semibold">Timezone</h2>
            <p className="text-xs rm-muted">
              Choose your preferred timezone for order and transaction timestamps.
            </p>
          </div>
        </div>
        <form onSubmit={handleSaveTimezone} className="space-y-3.5">
          <select
            aria-label="Timezone"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="w-full h-11 px-3.5 rm-input rounded-xl text-sm"
          >
            {TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="h-10 px-5 text-xs sm:text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity"
            style={{
              background: 'var(--app-cta-bg)',
              color: 'var(--app-cta-text)',
            }}
          >
            Save
          </button>
        </form>
      </section>

      {/* API Key */}
      <section className="rm-surface rounded-2xl p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4" style={{ color: 'var(--app-highlight)' }} />
            <div>
              <h2 className="text-base font-semibold">API key</h2>
              <p className="text-xs rm-muted">
                Use this key with the SMM Panel v2 API documentation.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border rm-divider text-xs font-medium hover:bg-white/10"
            >
              {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{showKey ? 'Hide' : 'Show'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyApiKey}
              className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border rm-divider text-xs font-medium hover:bg-white/10"
            >
              {copiedKey ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedKey ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        <div className="w-full h-11 px-3.5 rm-input rounded-xl flex items-center font-mono text-sm truncate">
          {maskedKey}
        </div>

        <div>
          <button
            type="button"
            onClick={onRegenerateApiKey}
            className="h-10 px-5 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity"
            style={{
              background: 'var(--app-cta-bg)',
              color: 'var(--app-cta-text)',
            }}
          >
            <RefreshCw className="h-4 w-4" />
            <span>Generate new</span>
          </button>
        </div>
      </section>

      {/* Profile, Username & Wallet summary */}
      <section className="rm-surface rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <User className="h-4 w-4" style={{ color: 'var(--app-accent-text)' }} />
          <div>
            <h2 className="text-base font-semibold">Profile &amp; Username</h2>
            <p className="text-xs rm-muted">
              Update your display name, username, or review your wallet details.
            </p>
          </div>
        </div>

        <form onSubmit={handleProfileSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-name"
                className="block text-xs font-medium rm-muted mb-1.5"
              >
                Display name
              </label>
              <input
                id="settings-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-3.5 rm-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="settings-username"
                className="block text-xs font-medium rm-muted mb-1.5"
              >
                Username
              </label>
              <input
                id="settings-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full h-11 px-3.5 rm-input rounded-xl text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <div className="text-xs font-medium rm-muted mb-1.5">Email</div>
            <div className="h-11 px-3.5 rounded-xl border rm-divider rm-surface-alt flex items-center text-sm truncate">
              {user.email}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1 text-xs">
            <div className="p-3 rounded-lg border rm-divider rm-surface-alt">
              <div className="rm-muted">INR Wallet</div>
              <div className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {formatCurrency(user.balance)}
              </div>
            </div>
            <div className="p-3 rounded-lg border rm-divider rm-surface-alt">
              <div className="rm-muted">Sign-in method</div>
              <div className="mt-0.5 font-semibold text-sm">
                {user.provider === 'google' ? 'Google' : 'Email'}
              </div>
            </div>
            <div className="p-3 rounded-lg border rm-divider rm-surface-alt col-span-2 sm:col-span-1">
              <div className="rm-muted">Joined</div>
              <div className="mt-0.5 font-mono text-xs tabular-nums">
                {formatDateTime(user.createdAt)}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={
              name.trim().length < 2 ||
              (name.trim() === user.name &&
                username.trim() === (user.username ?? defaultUsername))
            }
            className="h-10 px-5 text-xs sm:text-sm font-semibold rounded-xl disabled:opacity-40 transition-opacity"
            style={{
              background: 'var(--app-cta-bg)',
              color: 'var(--app-cta-text)',
            }}
          >
            Save profile
          </button>
        </form>
      </section>

      {/* Change Email */}
      <section className="rm-surface rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <Mail className="h-4 w-4" style={{ color: 'var(--app-accent-text)' }} />
          <div>
            <h2 className="text-base font-semibold">Change Email</h2>
            <p className="text-xs rm-muted">
              Update the email address linked to your ReachMint account.
            </p>
          </div>
        </div>

        <form onSubmit={handleChangeEmailSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-new-email"
                className="block text-xs font-medium rm-muted mb-1.5"
              >
                New Email
              </label>
              <input
                id="settings-new-email"
                type="email"
                value={newEmail}
                onChange={(e) => {
                  setNewEmail(e.target.value);
                  setEmailError(null);
                  setEmailSuccess(null);
                }}
                placeholder="newemail@example.com"
                className="w-full h-11 px-3.5 rm-input rounded-xl text-sm"
              />
            </div>
            {user.provider === 'email' && (
              <div>
                <label
                  htmlFor="settings-email-pass"
                  className="block text-xs font-medium rm-muted mb-1.5"
                >
                  Current Password
                </label>
                <input
                  id="settings-email-pass"
                  type="password"
                  value={emailPassword}
                  onChange={(e) => {
                    setEmailPassword(e.target.value);
                    setEmailError(null);
                  }}
                  placeholder="Enter current password"
                  className="w-full h-11 px-3.5 rm-input rounded-xl text-sm"
                />
              </div>
            )}
          </div>

          {emailError && <p className="text-xs text-rose-400">{emailError}</p>}
          {emailSuccess && (
            <p className="text-xs" style={{ color: 'var(--app-accent-text)' }}>
              {emailSuccess}
            </p>
          )}

          <button
            type="submit"
            disabled={savingEmail || !newEmail.trim()}
            className="h-10 px-5 text-xs sm:text-sm font-semibold rounded-xl disabled:opacity-40 transition-opacity"
            style={{
              background: 'var(--app-cta-bg)',
              color: 'var(--app-cta-text)',
            }}
          >
            {savingEmail ? 'Saving…' : 'Change Email'}
          </button>
        </form>
      </section>

      {/* Two-factor authentication */}
      <section className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-base font-semibold">Two-factor authentication</h2>
              <p className="text-xs rm-muted">
                {user.twoFactorEnabled
                  ? '2FA protection is currently enabled for this account.'
                  : `We will send a 6-digit OTP directly to your email (${user.email}).`}
              </p>
            </div>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
              user.twoFactorEnabled
                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                : 'bg-white/10 rm-muted border rm-divider'
            }`}
          >
            {user.twoFactorEnabled ? 'Enabled' : 'Disabled'}
          </span>
        </div>

        {!user.twoFactorEnabled && emailOtpConfigured === false && (
          <div className="rounded-xl p-3.5 border border-amber-500/35 bg-amber-500/10 text-xs leading-relaxed">
            <div className="font-semibold text-amber-300">
              Gmail / SMTP setup pending
            </div>
            <p className="rm-muted mt-1">
              To deliver real OTP emails to users&apos; Gmail, add <span className="font-mono">SMTP_USER</span> (your sender Gmail) and <span className="font-mono">SMTP_PASS</span> (16-char Gmail App Password) in your app&apos;s <strong>Settings → Secrets</strong>.
            </p>
          </div>
        )}

        <form onSubmit={handleToggle2fa} className="space-y-3.5">
          {!user.twoFactorEnabled && (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleSend2faCode()}
                  disabled={sendingOtp || resendCooldown > 0 || emailOtpConfigured === false}
                  className="h-9 px-4 inline-flex items-center gap-2 rounded-lg border rm-divider text-xs font-semibold hover:bg-white/10 disabled:opacity-45"
                >
                  {sendingOtp ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Mail className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {sendingOtp
                      ? 'Sending OTP…'
                      : resendCooldown > 0
                        ? `Resend OTP in ${resendCooldown}s`
                        : 'Send OTP to Email'}
                  </span>
                </button>
              </div>

              {otpSentMessage && (
                <p
                  className="text-xs rounded-lg px-3 py-2 border"
                  style={{
                    color: 'var(--app-accent-text)',
                    backgroundColor: 'var(--app-accent-soft)',
                    borderColor: 'var(--app-border)',
                  }}
                >
                  {otpSentMessage}
                </p>
              )}

              <div>
                <label
                  htmlFor="settings-2fa-code"
                  className="block text-xs font-medium rm-muted mb-1.5"
                >
                  Code
                </label>
                <input
                  id="settings-2fa-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={twoFactorCodeInput}
                  onChange={(e) => {
                    setTwoFactorCodeInput(e.target.value.replace(/\D/g, ''));
                    setTwoFactorError(null);
                  }}
                  placeholder="Enter 6-digit code from Gmail"
                  className="w-full h-11 px-3.5 rm-input rounded-xl text-sm font-mono tracking-widest"
                />
              </div>
            </>
          )}

          {twoFactorError && <p className="text-xs text-rose-400">{twoFactorError}</p>}

          <button
            type="submit"
            disabled={verifyingOtp || (!user.twoFactorEnabled && twoFactorCodeInput.length !== 6)}
            className={`h-10 px-5 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold rounded-xl transition-opacity hover:opacity-90 disabled:opacity-45 ${
              user.twoFactorEnabled ? 'bg-rose-600 text-white' : ''
            }`}
            style={
              !user.twoFactorEnabled
                ? {
                    background: 'var(--app-cta-bg)',
                    color: 'var(--app-cta-text)',
                  }
                : undefined
            }
          >
            {verifyingOtp && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{user.twoFactorEnabled ? 'Disable 2FA' : verifyingOtp ? 'Verifying…' : 'Enable'}</span>
          </button>
        </form>
      </section>

      {/* Authorized WhatsApp Number */}
      <section className="rm-surface rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <MessageCircle className="h-4 w-4 text-[#22c55e]" />
          <div>
            <h2 className="text-base font-semibold">Authorized WhatsApp Number</h2>
            <p className="text-xs rm-muted">
              Save your WhatsApp number for faster order updates and account verification.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveWhatsapp} className="space-y-3.5">
          <input
            type="tel"
            value={whatsappNumber}
            onChange={(e) => {
              setWhatsappNumber(e.target.value);
              setWaError(null);
            }}
            placeholder="+91 98765 43210"
            className="w-full h-11 px-3.5 rm-input rounded-xl text-sm font-mono"
          />
          {waError && <p className="text-xs text-rose-400">{waError}</p>}
          <button
            type="submit"
            className="h-10 px-5 text-xs sm:text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity"
            style={{
              background: 'var(--app-cta-bg)',
              color: 'var(--app-cta-text)',
            }}
          >
            Save Authorization
          </button>
        </form>
      </section>

      {/* Change Password (email accounts only) */}
      {user.provider === 'email' && (
        <section className="rm-surface rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-4">
            <Lock className="h-4 w-4" style={{ color: 'var(--app-accent-text)' }} />
            <div>
              <h2 className="text-base font-semibold">Security &amp; Password</h2>
              <p className="text-xs rm-muted">
                Change your account login password.
              </p>
            </div>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-medium rm-muted mb-1">
                  Current password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-10 px-3 rm-input rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium rm-muted mb-1">
                  New password
                </label>
                <input
                  type="password"
                  value={nextPassword}
                  onChange={(e) => setNextPassword(e.target.value)}
                  className="w-full h-10 px-3 rm-input rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium rm-muted mb-1">
                  Confirm new password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-10 px-3 rm-input rounded-lg text-sm"
                />
              </div>
            </div>

            {passError && <p className="text-xs text-rose-400">{passError}</p>}
            {passSuccess && (
              <p className="text-xs" style={{ color: 'var(--app-accent-text)' }}>
                {passSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={savingPass || !currentPassword || !nextPassword}
              className="h-10 px-5 text-xs font-semibold rounded-lg disabled:opacity-40 transition-opacity"
              style={{
                background: 'var(--app-cta-bg)',
                color: 'var(--app-cta-text)',
              }}
            >
              {savingPass ? 'Updating…' : 'Update password'}
            </button>
          </form>
        </section>
      )}

      {/* Support Tickets & Log Out */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <section className="rm-surface rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <LifeBuoy
              className="h-4 w-4 mt-0.5 shrink-0"
              style={{ color: 'var(--app-accent-text)' }}
            />
            <div>
              <h3 className="text-sm font-semibold">Support Tickets</h3>
              <p className="mt-1 text-xs rm-muted leading-snug">
                Having an issue with an order, refill, or UPI deposit? Open a ticket and receive direct replies.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onOpenTickets}
              className="h-9 px-4 inline-flex items-center gap-2 text-xs font-semibold rounded-lg transition-opacity hover:opacity-90"
              style={{
                background: 'var(--app-cta-bg)',
                color: 'var(--app-cta-text)',
              }}
            >
              <LifeBuoy className="h-3.5 w-3.5" />
              <span>Open Tickets</span>
            </button>
            <span className="font-mono text-xs rm-muted tabular-nums">
              {userTicketsCount} {userTicketsCount === 1 ? 'ticket' : 'tickets'}
            </span>
          </div>
        </section>

        <section className="rm-surface rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <LogOut className="h-4 w-4 mt-0.5 shrink-0 text-rose-400" />
            <div>
              <h3 className="text-sm font-semibold">Sign Out</h3>
              <p className="mt-1 text-xs rm-muted leading-snug">
                End your current session and return to the login and sign-up screen.
              </p>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={onSignOut}
              className="h-9 px-4 inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
