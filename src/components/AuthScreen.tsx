import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  Headphones,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  QrCode,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Wallet,
  Zap,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import type { Platform, SmmService, UserAccount } from '../types/smm';
import { PLATFORMS } from '../data/seed';
import { auth, googleProvider } from '../lib/firebase';
import { formatRate } from '../lib/storage';

interface AuthScreenProps {
  onLogin: (email: string, password: string) => Promise<string | null>;
  onSignup: (name: string, email: string, password: string) => Promise<string | null>;
  onGoogleAuth: (email: string, name: string, asAdmin?: boolean) => void;
  onResetPassword: (
    email: string,
    resetToken: string,
    nextPassword: string,
  ) => Promise<string | null>;
  existingUsers: UserAccount[];
  services: SmmService[];
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

const AUTH_IMAGE_PATH = '/src/assets/images/auth_studio_backdrop_1798293608743.jpg';
const WHATSAPP_URL =
  'https://wa.me/919876872799?text=Hi%2C%20I%20need%20help%20with%20my%20ReachMint%20account.';

const PLATFORM_GRADIENTS: Record<Platform, string> = {
  Instagram: 'var(--app-kpi-4)',
  YouTube: 'var(--app-kpi-3)',
  TikTok: 'var(--app-kpi-2)',
  'X / Twitter': 'var(--app-hero)',
  Telegram: 'var(--app-kpi-1)',
  Spotify: 'var(--app-kpi-1)',
};

const PLATFORM_BLURBS: Record<Platform, string> = {
  Instagram: 'Followers, Reels views, likes & saves with refill options.',
  YouTube: 'High-retention views, subscribers, watch time & likes.',
  TikTok: 'Instant video views, likes & profile growth packages.',
  'X / Twitter': 'Verified-mix followers, reposts & post impressions.',
  Telegram: 'Public channel members, post views & reactions.',
  Spotify: 'Global track plays, playlist saves & monthly reach.',
};

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Create your free account',
    desc: 'Sign up using email or Google in seconds. Every new wallet starts cleanly at ₹0.00 with zero hidden signup fees.',
    icon: CheckCircle2,
  },
  {
    step: '02',
    title: 'Add funds via UPI QR',
    desc: 'Scan the live QR code using PhonePe, Google Pay, Paytm, or BHIM and submit your 12-digit UTR number for verification.',
    icon: QrCode,
  },
  {
    step: '03',
    title: 'Place orders in ₹ (INR)',
    desc: 'Choose your platform, paste the public profile or post link, enter quantity, and confirm with live rupee pricing.',
    icon: Zap,
  },
  {
    step: '04',
    title: 'Track & get fast help',
    desc: 'Follow every order status in real time. Need assistance? Open a Support Ticket inside the panel or chat on WhatsApp.',
    icon: Headphones,
  },
];

const BENEFITS = [
  {
    title: '100% Indian Rupee (₹) Pricing',
    desc: 'No currency conversion surprises. Every service rate, order charge, and wallet balance stays strictly in INR.',
    icon: Wallet,
  },
  {
    title: 'UPI-Only Verified Deposits',
    desc: 'Pay seamlessly with PhonePe, GPay, Paytm, or BHIM directly via QR code and verify with your UTR reference.',
    icon: QrCode,
  },
  {
    title: 'Auto-Refund Protection',
    desc: 'If an order cannot be fulfilled and is marked Canceled, the full ₹ charge is returned to your wallet automatically.',
    icon: RefreshCcw,
  },
  {
    title: 'Drip-Feed Scheduling',
    desc: 'Spread deliveries across multiple intervals for natural, steady pacing on any compatible social service.',
    icon: Clock,
  },
  {
    title: 'Live Transparent Catalog',
    desc: 'Browse min/max limits, refill guarantees, average completion times, and updated ₹ rates per 1,000 before ordering.',
    icon: Layers,
  },
  {
    title: 'Tickets & WhatsApp Support',
    desc: 'Reach support directly through the in-panel Ticket thread or message WhatsApp (+91 98768 72799) anytime.',
    icon: MessageCircle,
  },
];

const FAQS = [
  {
    q: 'What is the starting wallet balance for new accounts?',
    a: 'Every new account created with Email or Google starts at ₹0.00. You only pay for the orders you want by adding INR funds through UPI QR.',
  },
  {
    q: 'Which payment methods are supported for adding funds?',
    a: 'ReachMint supports Indian UPI QR deposits only — including PhonePe, Google Pay, Paytm, and BHIM. After paying, submit your 12-digit UTR number in the UPI Deposit tab.',
  },
  {
    q: 'Are all prices shown in Indian Rupees (₹)?',
    a: 'Yes. Every service rate per 1,000 units, order total, wallet ledger entry, and refund is strictly calculated and displayed in Indian Rupees (₹).',
  },
  {
    q: 'What happens if my order is canceled?',
    a: 'When an order is canceled, the exact rupee amount charged for that order is refunded directly back into your ReachMint INR wallet balance.',
  },
  {
    q: 'How do I contact support if I have a problem?',
    a: 'After logging in, open the Tickets menu to send a message with your Order ID or UTR and receive direct replies. You can also tap the green WhatsApp icon (+91 98768 72799).',
  },
];

export function AuthScreen({
  onLogin,
  onSignup,
  onGoogleAuth,
  onResetPassword,
  existingUsers,
  services,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Forgot Password (Gmail OTP) state — resetToken kept strictly in memory
  const [forgotStep, setForgotStep] = useState<'email' | 'otp' | 'password'>('email');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotToken, setForgotToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const resetForgotFlow = (prefillEmail = '') => {
    setForgotStep('email');
    setForgotEmail(prefillEmail);
    setForgotOtp('');
    setForgotToken('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowNewPassword(false);
    setResendCooldown(0);
    setError(null);
    setNotice(null);
  };

  const openForgotMode = () => {
    resetForgotFlow(email.trim().toLowerCase());
    setMode('forgot');
    scrollToSection('auth-card-section');
  };

  const platformStats = useMemo(() => {
    const active = services.filter((s) => s.active);
    return PLATFORMS.map((platform) => {
      const list = active.filter((s) => s.platform === platform);
      const minRate =
        list.length > 0 ? Math.min(...list.map((s) => s.rate)) : null;
      return {
        platform,
        count: list.length,
        minRate,
      };
    });
  }, [services]);

  const lowestOverallRate = useMemo(() => {
    const active = services.filter((s) => s.active);
    if (active.length === 0) return 12;
    return Math.min(...active.map((s) => s.rate));
  }, [services]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'signup' && name.trim().length < 2) {
      setError('Enter your full name to create an account.');
      return;
    }

    setSubmitting(true);
    try {
      const err =
        mode === 'login'
          ? await onLogin(trimmedEmail, password)
          : await onSignup(name.trim(), trimmedEmail, password);
      if (err) {
        setError(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendResetOtp = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = forgotEmail.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid Gmail address.');
      return;
    }

    const account = existingUsers.find(
      (u) => u.email.toLowerCase() === trimmedEmail,
    );
    if (!account) {
      setError('No ReachMint account found with this email address. Please sign up first.');
      return;
    }

    setForgotLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password/send-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ReachMint',
        },
        body: JSON.stringify({ email: trimmedEmail, name: account.name }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        sent?: boolean;
        error?: string;
        retryAfter?: number;
      };
      if (!res.ok || !data.sent) {
        if (typeof data.retryAfter === 'number' && data.retryAfter > 0) {
          setResendCooldown(data.retryAfter);
        }
        setError(data.error ?? 'Could not send OTP to your Gmail. Please try again.');
        return;
      }

      setForgotEmail(trimmedEmail);
      setForgotOtp('');
      setForgotStep('otp');
      setResendCooldown(60);
      setNotice(`6-digit OTP sent to ${trimmedEmail}. Check your Inbox or Spam folder.`);
    } catch {
      setError('Unable to reach server. Please check your connection and try again.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleVerifyResetOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanOtp = forgotOtp.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError('Enter the 6-digit OTP received on your Gmail.');
      return;
    }

    setForgotLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password/verify-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ReachMint',
        },
        body: JSON.stringify({ email: forgotEmail.trim().toLowerCase(), code: cleanOtp }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        verified?: boolean;
        resetToken?: string;
        error?: string;
      };
      if (!res.ok || !data.verified || !data.resetToken) {
        setError(data.error ?? 'Invalid OTP. Please check the code from your email.');
        return;
      }

      setForgotToken(data.resetToken);
      setForgotStep('password');
      setNotice('OTP verified! Now set a new password for your account.');
    } catch {
      setError('Unable to verify OTP right now. Please try again.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleCompleteReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Both passwords do not match.');
      return;
    }

    setForgotLoading(true);
    try {
      const err = await onResetPassword(
        forgotEmail.trim().toLowerCase(),
        forgotToken,
        newPassword,
      );
      if (err) {
        setError(err);
        return;
      }
      const savedEmail = forgotEmail.trim().toLowerCase();
      resetForgotFlow('');
      setEmail(savedEmail);
      setPassword('');
      setMode('login');
      setNotice('Password reset successful! Log in with your new password.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      const cleanEmail = (fbUser.email ?? '').trim().toLowerCase();
      if (!cleanEmail) {
        setError('Google did not return an email address for this account.');
        return;
      }
      const displayName =
        fbUser.displayName?.trim() ||
        cleanEmail
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (ch) => ch.toUpperCase());
      onGoogleAuth(cleanEmail, displayName, false);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Popup blocked by browser. Please allow popups for this site and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setError(
          `Domain "${window.location.hostname}" is not authorized in Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else if (code === 'auth/operation-not-allowed') {
        setError(
          'Google sign-in is disabled. Enable it in Firebase Console → Authentication → Sign-in method → Google.',
        );
      } else {
        setError('Google sign-in failed. Please try again.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const fillDemoUser = () => {
    setMode('login');
    setError(null);
    setEmail('demo@reachmint.app');
    setPassword('demo123');
    scrollToSection('auth-card-section');
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: 'var(--app-bg)', color: 'var(--app-text)' }}
    >
      {/* Top Bar */}
      <header
        className="sticky top-0 z-30 h-16 px-5 sm:px-8 lg:px-12 border-b flex items-center justify-between gap-4 backdrop-blur-md"
        style={{
          backgroundColor: 'var(--app-header-bg)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="flex items-center gap-6 min-w-0">
          <span
            className="text-xl font-bold tracking-tight whitespace-nowrap"
            style={{ color: 'var(--app-highlight)' }}
          >
            ReachMint
          </span>

          <nav className="hidden md:flex items-center gap-5 text-xs font-medium rm-muted">
            <button
              type="button"
              onClick={() => scrollToSection('platforms-section')}
              className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap"
            >
              Services &amp; Rates
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works-section')}
              className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('benefits-section')}
              className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap"
            >
              Why Us
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq-section')}
              className="hover:opacity-100 opacity-85 transition-opacity whitespace-nowrap"
            >
              FAQ
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              scrollToSection('auth-card-section');
            }}
            className="h-9 px-4 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap"
            style={{
              backgroundColor: mode === 'login' ? 'var(--app-accent-soft)' : 'transparent',
              borderColor: mode === 'login' ? 'var(--app-accent)' : 'var(--app-border)',
              color: 'var(--app-text)',
            }}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
              scrollToSection('auth-card-section');
            }}
            className="h-9 px-4 text-xs font-semibold rounded-lg transition-opacity hover:opacity-90 whitespace-nowrap"
            style={{
              background: 'var(--app-gold-bg)',
              color: 'var(--app-gold-text)',
            }}
          >
            Sign up
          </button>
        </div>
      </header>

      {/* Main Split Hero + Auth Card */}
      <section
        id="auth-card-section"
        className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] items-stretch border-b rm-divider"
      >
        {/* Left #1 Provider Hero Column */}
        <div className="relative overflow-hidden flex flex-col justify-between p-7 sm:p-10 lg:p-14 border-b lg:border-b-0 lg:border-r rm-divider text-white">
          {!imageFailed ? (
            <img
              src={AUTH_IMAGE_PATH}
              alt="Editorial backdrop"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
          ) : null}
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-90"
            style={{ background: 'var(--app-hero)' }}
          />

          <div className="relative z-10 max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300 tracking-wide">
              <Award className="h-4 w-4 shrink-0" />
              <span>India&apos;s #1 Direct SMM Provider</span>
            </div>

            <h1
              className="mt-4 text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              Grow faster with Indian Rupee (₹) rates &amp; instant UPI deposits.
            </h1>

            <p className="mt-4 text-sm sm:text-base leading-relaxed text-white/90 max-w-lg">
              Direct wholesale SMM panel for Instagram, YouTube, TikTok, X, Telegram, and Spotify. Place orders in Indian Rupees, pay securely through UPI QR (PhonePe, GPay, Paytm, BHIM), track every status live, and get direct ticket support whenever you need help.
            </p>

            {/* Quick Value Cards */}
            <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-black/20 border border-white/20 backdrop-blur-sm rounded-xl p-4">
                <Zap className="h-5 w-5 text-amber-300" />
                <div className="mt-2.5 text-sm font-semibold text-white">Fast Delivery</div>
                <div className="mt-1 text-xs text-white/80">
                  Wholesale rates starting from {formatRate(lowestOverallRate)} / 1K
                </div>
              </div>
              <div className="bg-black/20 border border-white/20 backdrop-blur-sm rounded-xl p-4">
                <QrCode className="h-5 w-5 text-emerald-300" />
                <div className="mt-2.5 text-sm font-semibold text-white">UPI QR Only</div>
                <div className="mt-1 text-xs text-white/80">
                  PhonePe, GPay, Paytm &amp; BHIM verified via UTR
                </div>
              </div>
              <div className="bg-black/20 border border-white/20 backdrop-blur-sm rounded-xl p-4">
                <ShieldCheck className="h-5 w-5 text-cyan-300" />
                <div className="mt-2.5 text-sm font-semibold text-white">Direct Support</div>
                <div className="mt-1 text-xs text-white/80">
                  In-panel Tickets &amp; WhatsApp helpdesk
                </div>
              </div>
            </div>

            {/* Key Guarantees Checklist */}
            <ul className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs sm:text-sm text-white/90">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" />
                <span>₹0.00 free account — pay only per order</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Automatic ₹ refund on canceled orders</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Drip-feed option for steady growth</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" />
                <span>No hidden fees or USD conversion</span>
              </li>
            </ul>
          </div>

          <div className="relative z-10 mt-9 pt-6 border-t border-white/20 grid grid-cols-3 gap-6 max-w-lg">
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-amber-300">
                #1
              </div>
              <div className="mt-1 text-xs text-white/80">Direct Provider</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-emerald-300">
                {formatRate(lowestOverallRate)}+
              </div>
              <div className="mt-1 text-xs text-white/80">Rates per 1K</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-cyan-300">
                {services.filter((s) => s.active).length}
              </div>
              <div className="mt-1 text-xs text-white/80">Live Services</div>
            </div>
          </div>
        </div>

        {/* Right Auth Card Column with Rich Login / Sign Up Copy */}
        <div className="flex items-center justify-center p-5 sm:p-10 lg:p-12">
          <div className="w-full max-w-[460px] rm-surface rounded-2xl p-6 sm:p-8 shadow-2xl shadow-black/35">
            <div className="mb-5">
              <h2 className="text-2xl font-bold tracking-tight">
                {mode === 'login'
                  ? 'Welcome back to ReachMint'
                  : mode === 'signup'
                    ? 'Create your free account'
                    : 'Reset your password'}
              </h2>
              <p className="mt-1.5 text-sm rm-muted leading-relaxed">
                {mode === 'login'
                  ? 'Log in with your email or Google account to place new orders in ₹, track live delivery status, top up via UPI QR, and view support ticket replies.'
                  : mode === 'signup'
                    ? 'Join India’s #1 direct SMM provider panel in under a minute. Every new account opens with a ₹0.00 INR wallet — no credit card required.'
                    : 'Enter your registered Gmail address to receive a 6-digit OTP and set a new password securely.'}
              </p>
            </div>

            {mode === 'forgot' ? (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    resetForgotFlow('');
                    setMode('login');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold rm-muted hover:opacity-100 transition-opacity"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Log in</span>
                </button>

                {/* 3-step indicator */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'email', label: '1. Gmail' },
                    { key: 'otp', label: '2. OTP' },
                    { key: 'password', label: '3. New Pass' },
                  ].map((step, index) => {
                    const order = { email: 0, otp: 1, password: 2 };
                    const currentIdx = order[forgotStep];
                    const isActive = step.key === forgotStep;
                    const isDone = index < currentIdx;
                    return (
                      <div
                        key={step.key}
                        className="rounded-lg border px-2 py-1.5 text-center text-[11px] font-semibold transition-colors"
                        style={{
                          backgroundColor: isActive
                            ? 'var(--app-accent-soft)'
                            : isDone
                              ? 'rgba(16, 185, 129, 0.12)'
                              : 'transparent',
                          borderColor: isActive
                            ? 'var(--app-accent)'
                            : isDone
                              ? 'rgba(16, 185, 129, 0.35)'
                              : 'var(--app-border)',
                          color: isActive
                            ? 'var(--app-accent-text)'
                            : isDone
                              ? '#34d399'
                              : 'var(--app-text-muted)',
                        }}
                      >
                        {step.label}
                      </div>
                    );
                  })}
                </div>

                {notice && (
                  <p
                    role="status"
                    className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-400/30 rounded-xl px-3.5 py-2.5 flex items-start gap-2"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
                    <span>{notice}</span>
                  </p>
                )}

                {error && (
                  <p
                    role="alert"
                    className="text-sm text-rose-400 bg-rose-500/10 border border-rose-400/30 rounded-xl px-3.5 py-2.5"
                  >
                    {error}
                  </p>
                )}

                {forgotStep === 'email' && (
                  <form onSubmit={(e) => void handleSendResetOtp(e)} className="space-y-4" noValidate>
                    <div>
                      <label
                        htmlFor="forgot-email"
                        className="block text-xs font-medium rm-muted mb-1.5"
                      >
                        Registered Gmail address
                      </label>
                      <div className="relative">
                        <Mail className="h-4 w-4 rm-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="forgot-email"
                          type="email"
                          autoComplete="email"
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="yourname@gmail.com"
                          className="w-full h-11 pl-10 pr-3.5 rm-input rounded-xl text-sm"
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] rm-muted">
                        We will send a 6-digit OTP directly to your Gmail inbox. The OTP expires in 10 minutes.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="w-full h-11 px-4 disabled:opacity-60 text-sm font-bold rounded-xl transition-opacity hover:opacity-90 shadow-lg shadow-black/20 flex items-center justify-center gap-2"
                      style={{
                        background: 'var(--app-cta-bg)',
                        color: 'var(--app-cta-text)',
                      }}
                    >
                      {forgotLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Sending OTP…</span>
                        </>
                      ) : (
                        <>
                          <Mail className="h-4 w-4" />
                          <span>Send OTP to Gmail</span>
                        </>
                      )}
                    </button>
                  </form>
                )}

                {forgotStep === 'otp' && (
                  <form onSubmit={(e) => void handleVerifyResetOtp(e)} className="space-y-4" noValidate>
                    <div
                      className="rounded-xl border px-3.5 py-2.5 text-xs flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--app-accent-soft)',
                        borderColor: 'var(--app-border)',
                      }}
                    >
                      <span className="truncate font-mono">{forgotEmail}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotStep('email');
                          setForgotOtp('');
                          setError(null);
                          setNotice(null);
                        }}
                        className="text-[11px] font-semibold underline shrink-0"
                        style={{ color: 'var(--app-accent-text)' }}
                      >
                        Change
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="forgot-otp"
                        className="block text-xs font-medium rm-muted mb-1.5"
                      >
                        6-digit OTP from Gmail
                      </label>
                      <input
                        id="forgot-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={forgotOtp}
                        onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full h-12 px-4 rm-input rounded-xl text-center font-mono text-xl font-bold tracking-[0.4em]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={forgotLoading || forgotOtp.length !== 6}
                      className="w-full h-11 px-4 disabled:opacity-60 text-sm font-bold rounded-xl transition-opacity hover:opacity-90 shadow-lg shadow-black/20 flex items-center justify-center gap-2"
                      style={{
                        background: 'var(--app-gold-bg)',
                        color: 'var(--app-gold-text)',
                      }}
                    >
                      {forgotLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Verifying OTP…</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-4 w-4" />
                          <span>Verify OTP</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs rm-muted pt-1">
                      <span>Didn&apos;t receive the email?</span>
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || forgotLoading}
                        onClick={() => void handleSendResetOtp()}
                        className="font-semibold underline disabled:opacity-50 disabled:no-underline"
                        style={{ color: 'var(--app-accent-text)' }}
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                      </button>
                    </div>
                  </form>
                )}

                {forgotStep === 'password' && (
                  <form onSubmit={(e) => void handleCompleteReset(e)} className="space-y-4" noValidate>
                    <div>
                      <label
                        htmlFor="forgot-new-password"
                        className="block text-xs font-medium rm-muted mb-1.5"
                      >
                        New password
                      </label>
                      <div className="relative">
                        <KeyRound className="h-4 w-4 rm-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="forgot-new-password"
                          type={showNewPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="w-full h-11 pl-10 pr-11 rm-input rounded-xl text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center rm-muted hover:opacity-100"
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="forgot-confirm-password"
                        className="block text-xs font-medium rm-muted mb-1.5"
                      >
                        Confirm new password
                      </label>
                      <input
                        id="forgot-confirm-password"
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter your new password"
                        className="w-full h-11 px-3.5 rm-input rounded-xl text-sm"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="w-full h-11 px-4 disabled:opacity-60 text-sm font-bold rounded-xl transition-opacity hover:opacity-90 shadow-lg shadow-black/20 flex items-center justify-center gap-2"
                      style={{
                        background: 'var(--app-cta-bg)',
                        color: 'var(--app-cta-text)',
                      }}
                    >
                      {forgotLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Saving password…</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Reset Password</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <>
                {/* Segmented Login / Sign up Tabs */}
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="grid grid-cols-2 gap-1 p-1 rm-surface-alt border rm-divider rounded-xl mb-4"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    onClick={() => {
                      setMode('login');
                      setError(null);
                      setNotice(null);
                    }}
                    className="py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                    style={
                      mode === 'login'
                        ? {
                            background: 'var(--app-tab-active)',
                            color: 'var(--app-tab-active-text)',
                          }
                        : { color: 'var(--app-text-muted)' }
                    }
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                      setNotice(null);
                    }}
                    className="py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                    style={
                      mode === 'signup'
                        ? {
                            background: 'var(--app-gold-bg)',
                            color: 'var(--app-gold-text)',
                          }
                        : { color: 'var(--app-text-muted)' }
                    }
                  >
                    Sign up
                  </button>
                </div>

                {/* Mode-specific Info Note */}
                <div
                  className="mb-4 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--app-accent-soft)',
                    borderColor: 'var(--app-border)',
                  }}
                >
                  {mode === 'login' ? (
                    <div className="flex items-start gap-2">
                      <Lock
                        className="h-3.5 w-3.5 mt-0.5 shrink-0"
                        style={{ color: 'var(--app-accent-text)' }}
                      />
                      <span>
                        Sign in to access your INR wallet, order history, UPI deposit UTR tracker, and personal support tickets.
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2">
                      <Sparkles
                        className="h-3.5 w-3.5 mt-0.5 shrink-0"
                        style={{ color: 'var(--app-accent-text)' }}
                      />
                      <span>
                        Instant setup: ₹0.00 opening balance, live ₹ service rates, UPI-only wallet deposits, and 1-click WhatsApp &amp; Ticket support.
                      </span>
                    </div>
                  )}
                </div>

                {/* Real Firebase Google Authentication Button */}
                <button
                  type="button"
                  onClick={() => void handleGoogleSignIn()}
                  disabled={googleLoading || submitting}
                  className="w-full h-11 px-4 flex items-center justify-center gap-2.5 bg-white hover:bg-slate-100 disabled:opacity-65 text-slate-900 rounded-xl text-sm font-semibold transition-colors shadow-sm border border-slate-200"
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-slate-700" />
                  ) : (
                    <GoogleMark />
                  )}
                  <span>
                    {googleLoading
                      ? 'Connecting to Google…'
                      : mode === 'login'
                        ? 'Sign in with Google'
                        : 'Sign up with Google'}
                  </span>
                </button>

                <div className="my-4 flex items-center gap-3">
                  <div className="flex-1 h-px border-t rm-divider" />
                  <span className="text-xs rm-muted">
                    {mode === 'login' ? 'or log in with email' : 'or register with email'}
                  </span>
                  <div className="flex-1 h-px border-t rm-divider" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  {mode === 'signup' && (
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="block text-xs font-medium rm-muted mb-1.5"
                      >
                        Full name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Rahul Kumar"
                        className="w-full h-11 px-3.5 rm-input rounded-xl text-sm"
                      />
                      <p className="mt-1 text-[11px] rm-muted">
                        Shown on your orders, UPI deposit receipts, and support tickets.
                      </p>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-xs font-medium rm-muted mb-1.5"
                    >
                      Email address
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-3.5 rm-input rounded-xl text-sm"
                    />
                    {mode === 'signup' && (
                      <p className="mt-1 text-[11px] rm-muted">
                        Used to identify your wallet balance and ticket conversations.
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-medium rm-muted"
                      >
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={openForgotMode}
                          className="text-xs font-semibold hover:underline"
                          style={{ color: 'var(--app-accent-text)' }}
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          mode === 'login' ? 'Enter your account password' : 'Minimum 6 characters'
                        }
                        className="w-full h-11 pl-3.5 pr-11 rm-input rounded-xl text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center rm-muted hover:opacity-100"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {notice && (
                    <p
                      role="status"
                      className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-400/30 rounded-xl px-3.5 py-2.5 flex items-start gap-2"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
                      <span>{notice}</span>
                    </p>
                  )}

                  {error && (
                    <p
                      role="alert"
                      className="text-sm text-rose-400 bg-rose-500/10 border border-rose-400/30 rounded-xl px-3.5 py-2.5"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 px-4 disabled:opacity-60 text-sm font-bold rounded-xl transition-opacity hover:opacity-90 shadow-lg shadow-black/20"
                    style={{
                      background: mode === 'login' ? 'var(--app-cta-bg)' : 'var(--app-gold-bg)',
                      color: mode === 'login' ? 'var(--app-cta-text)' : 'var(--app-gold-text)',
                    }}
                  >
                    {submitting
                      ? mode === 'login'
                        ? 'Signing in…'
                        : 'Creating account…'
                      : mode === 'login'
                        ? 'Log in to ReachMint'
                        : 'Create free INR account'}
                  </button>
                </form>

                {/* Quick switch helper text */}
                <p className="mt-4 text-center text-xs rm-muted">
                  {mode === 'login' ? (
                    <>
                      New to ReachMint?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signup');
                          setError(null);
                          setNotice(null);
                        }}
                        className="font-semibold underline"
                        style={{ color: 'var(--app-accent-text)' }}
                      >
                        Create a free account
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setError(null);
                          setNotice(null);
                        }}
                        className="font-semibold underline"
                        style={{ color: 'var(--app-accent-text)' }}
                      >
                        Log in here
                      </button>
                    </>
                  )}
                </p>
              </>
            )}

            {/* Member demo quick fill only — Admin remains hidden */}
            <div className="mt-5 pt-4 border-t rm-divider">
              <button
                type="button"
                onClick={fillDemoUser}
                className="w-full text-left px-3.5 py-2.5 rm-surface-alt border rm-divider rounded-xl rm-row transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div
                    className="text-xs font-semibold"
                    style={{ color: 'var(--app-accent-text)' }}
                  >
                    Try Member Demo Account
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono rm-muted truncate">
                    demo@reachmint.app · demo123
                  </div>
                </div>
                <span
                  className="text-xs font-semibold shrink-0"
                  style={{ color: 'var(--app-highlight)' }}
                >
                  Fill
                </span>
              </button>
              <p className="mt-2.5 text-[11px] rm-muted text-center">
                Accepted UPI apps: PhonePe · Google Pay · Paytm · BHIM
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Below-the-Fold Section 1: Supported Platforms & Live Starting ₹ Rates */}
      <section
        id="platforms-section"
        className="px-5 sm:px-8 lg:px-12 py-12 sm:py-16 max-w-7xl w-full mx-auto"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
          <div>
            <div
              className="text-xs font-semibold tracking-wide"
              style={{ color: 'var(--app-accent-text)' }}
            >
              LIVE SERVICE CATALOG
            </div>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
              Supported platforms &amp; starting ₹ rates
            </h2>
          </div>
          <p className="text-sm rm-muted max-w-md">
            Every rate below is billed per 1,000 units in Indian Rupees (₹). Sign in to browse all packages and place orders.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {platformStats.map((item) => (
            <div
              key={item.platform}
              className="rm-surface rounded-2xl overflow-hidden flex flex-col"
            >
              <div
                className="px-5 py-3.5 text-white flex items-center justify-between"
                style={{ background: PLATFORM_GRADIENTS[item.platform] }}
              >
                <span className="font-bold text-base">{item.platform}</span>
                <span className="font-mono text-xs tabular-nums text-white/90">
                  {item.count} {item.count === 1 ? 'service' : 'services'}
                </span>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <p className="text-sm rm-muted leading-relaxed">
                  {PLATFORM_BLURBS[item.platform]}
                </p>
                <div className="flex items-center justify-between gap-3 pt-3 border-t rm-divider">
                  <div>
                    <div className="text-[11px] rm-muted">Starts from</div>
                    <div
                      className="font-mono text-lg font-bold tabular-nums"
                      style={{ color: 'var(--app-highlight)' }}
                    >
                      {item.minRate !== null ? `${formatRate(item.minRate)} / 1K` : 'Coming soon'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      scrollToSection('auth-card-section');
                    }}
                    className="h-9 px-3.5 text-xs font-semibold rounded-lg"
                    style={{
                      background: 'var(--app-cta-bg)',
                      color: 'var(--app-cta-text)',
                    }}
                  >
                    Get started
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Below-the-Fold Section 2: How ReachMint Works */}
      <section
        id="how-it-works-section"
        className="border-y rm-divider rm-surface-alt"
      >
        <div className="px-5 sm:px-8 lg:px-12 py-12 sm:py-16 max-w-7xl w-full mx-auto">
          <div className="max-w-2xl mb-8">
            <div
              className="text-xs font-semibold tracking-wide"
              style={{ color: 'var(--app-accent-text)' }}
            >
              SIMPLE 4-STEP FLOW
            </div>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
              How ReachMint works from signup to delivery
            </h2>
            <p className="mt-2 text-sm rm-muted">
              No complicated dashboards or foreign payment gateways. Everything is built for fast Indian Rupee (₹) ordering.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="rm-surface rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span
                      className="font-mono text-xl font-bold tabular-nums"
                      style={{ color: 'var(--app-highlight)' }}
                    >
                      {item.step}
                    </span>
                    <Icon className="h-5 w-5" style={{ color: 'var(--app-accent-text)' }} />
                  </div>
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                  <p className="text-xs rm-muted leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Below-the-Fold Section 3: Why Choose ReachMint */}
      <section
        id="benefits-section"
        className="px-5 sm:px-8 lg:px-12 py-12 sm:py-16 max-w-7xl w-full mx-auto"
      >
        <div className="max-w-2xl mb-8">
          <div
            className="text-xs font-semibold tracking-wide"
            style={{ color: 'var(--app-accent-text)' }}
          >
            WHY CREATORS &amp; RESELLERS CHOOSE US
          </div>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
            Built for reliable Indian SMM ordering
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BENEFITS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rm-surface rounded-2xl p-5 space-y-2.5">
                <Icon className="h-5 w-5" style={{ color: 'var(--app-accent-text)' }} />
                <h3 className="text-sm font-semibold">{item.title}</h3>
                <p className="text-xs rm-muted leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Below-the-Fold Section 4: FAQ */}
      <section
        id="faq-section"
        className="border-t rm-divider rm-surface-alt"
      >
        <div className="px-5 sm:px-8 lg:px-12 py-12 sm:py-16 max-w-4xl w-full mx-auto">
          <div className="text-center mb-8">
            <div
              className="text-xs font-semibold tracking-wide"
              style={{ color: 'var(--app-accent-text)' }}
            >
              COMMON QUESTIONS
            </div>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
              Frequently asked questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="rm-surface rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left text-sm font-semibold"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 rm-muted transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm rm-muted leading-relaxed border-t rm-divider pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="px-5 sm:px-8 lg:px-12 pb-12 pt-4 max-w-7xl w-full mx-auto">
        <div
          className="rounded-2xl p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-xl"
          style={{ background: 'var(--app-hero)' }}
        >
          <div className="max-w-xl">
            <h2 className="text-xl sm:text-2xl font-bold">
              Ready to grow your social accounts in Indian Rupees?
            </h2>
            <p className="mt-1.5 text-sm text-white/85">
              Create your free ReachMint account today (₹0.00 opening balance) or talk to our team directly on WhatsApp.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                scrollToSection('auth-card-section');
              }}
              className="h-10 px-5 text-xs font-bold rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors"
            >
              Sign up free
            </button>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-5 inline-flex items-center gap-2 text-xs font-bold rounded-lg bg-[#25D366] hover:bg-[#20bd5a] text-white transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              <span>WhatsApp Support</span>
            </a>
          </div>
        </div>
      </section>

      {/* Rich Footer */}
      <footer
        className="border-t rm-divider"
        style={{ backgroundColor: 'var(--app-header-bg)' }}
      >
        <div className="px-5 sm:px-8 lg:px-12 py-10 max-w-7xl w-full mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-2.5">
            <div
              className="text-lg font-bold tracking-tight"
              style={{ color: 'var(--app-highlight)' }}
            >
              ReachMint
            </div>
            <p className="text-xs rm-muted leading-relaxed">
              India&apos;s #1 Direct SMM Provider Panel. Strictly Indian Rupee (₹) pricing, verified UPI QR wallet deposits, live order tracking, and direct Ticket + WhatsApp support.
            </p>
          </div>

          <div>
            <div className="text-xs font-semibold mb-3">Quick Navigation</div>
            <ul className="space-y-2 text-xs rm-muted">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    scrollToSection('auth-card-section');
                  }}
                  className="hover:underline"
                >
                  Log in
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    scrollToSection('auth-card-section');
                  }}
                  className="hover:underline"
                >
                  Create Account
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('platforms-section')}
                  className="hover:underline"
                >
                  Services &amp; INR Rates
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('faq-section')}
                  className="hover:underline"
                >
                  Frequently Asked Questions
                </button>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-semibold mb-3">Supported Payments</div>
            <p className="text-xs rm-muted leading-relaxed">
              UPI QR Deposits Only (INR ₹)
            </p>
            <p className="mt-2 text-xs font-medium">
              PhonePe · Google Pay · Paytm · BHIM
            </p>
            <p className="mt-2 text-[11px] rm-muted">
              Submit your 12-digit UTR number after payment for wallet credit.
            </p>
          </div>

          <div>
            <div className="text-xs font-semibold mb-3">Direct Support</div>
            <ul className="space-y-2 text-xs rm-muted">
              <li>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:underline font-medium"
                  style={{ color: 'var(--app-accent-text)' }}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp: +91 98768 72799</span>
                </a>
              </li>
              <li>In-panel Tickets (after sign-in)</li>
              <li>Response window: Daily support hours</li>
            </ul>
          </div>
        </div>

        <div className="border-t rm-divider px-5 sm:px-8 lg:px-12 py-4 max-w-7xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] rm-muted">
          <span>© {new Date().getFullYear()} ReachMint — #1 Indian SMM Provider Panel.</span>
          <span>All prices &amp; wallet balances are strictly in INR (₹).</span>
        </div>
      </footer>
    </div>
  );
}
