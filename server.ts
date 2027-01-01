import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_MAX_ATTEMPTS = 5;
const MAX_OTP_RECORDS = 5000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const VALID_THEMES = new Set([
  'emerald',
  'sunset',
  'light',
  'ocean',
  'midnight',
  'cyber',
  'crimson',
  'lavender',
  'sand',
]);
const DATA_DIR = path.resolve(__dirname, '.data');
const THEME_FILE = path.join(DATA_DIR, 'global-theme.json');
const MAX_SSE_CLIENTS = 200;

function loadGlobalTheme(): string {
  try {
    if (fs.existsSync(THEME_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(THEME_FILE, 'utf8')) as {
        theme?: unknown;
      };
      if (typeof parsed.theme === 'string' && VALID_THEMES.has(parsed.theme)) {
        return parsed.theme;
      }
    }
  } catch {
    // Fallback to default theme
  }
  return 'emerald';
}

function persistGlobalTheme(theme: string): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(THEME_FILE, JSON.stringify({ theme, updatedAt: new Date().toISOString() }), 'utf8');
  } catch {
    // Ignore read-only filesystem errors; in-memory state still syncs live
  }
}

let currentGlobalTheme = loadGlobalTheme();
const themeClients = new Set<express.Response>();

function broadcastTheme(theme: string): void {
  const payload = `data: ${JSON.stringify({ theme })}\n\n`;
  for (const client of themeClients) {
    try {
      client.write(payload);
    } catch {
      themeClients.delete(client);
    }
  }
}

interface OtpRecord {
  email: string;
  salt: string;
  codeHash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

const otpStore = new Map<string, OtpRecord>();
const resetOtpStore = new Map<string, OtpRecord>();

interface ResetTokenRecord {
  email: string;
  salt: string;
  tokenHash: string;
  expiresAt: number;
}

const resetTokenStore = new Map<string, ResetTokenRecord>();
const RESET_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST ?? 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT) || 465;
  const user = (process.env.SMTP_USER ?? '').trim();
  const pass = (process.env.SMTP_PASS ?? '').trim();
  const from = (process.env.SMTP_FROM ?? user).trim();
  return { host, port, user, pass, from, configured: Boolean(user && pass) };
}

function hashOtp(code: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

function safeCompareHex(aHex: string, bHex: string): boolean {
  if (!/^[a-f0-9]{64}$/.test(aHex) || !/^[a-f0-9]{64}$/.test(bHex)) {
    return false;
  }
  const a = Buffer.from(aHex, 'hex');
  const b = Buffer.from(bHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function saveOtpRecord(record: OtpRecord) {
  if (otpStore.size >= MAX_OTP_RECORDS && !otpStore.has(record.email)) {
    const oldestKey = otpStore.keys().next().value;
    if (oldestKey) otpStore.delete(oldestKey);
  }
  otpStore.set(record.email, record);
}

function saveBoundedMap<V>(map: Map<string, V>, key: string, value: V, maxSize = MAX_OTP_RECORDS) {
  if (map.size >= maxSize && !map.has(key)) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
  map.set(key, value);
}

function hasValidRequestedWith(req: express.Request): boolean {
  return String(req.get('x-requested-with') ?? '').trim() === 'ReachMint';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '128kb' }));

  // Public non-secret email delivery status
  app.get('/api/2fa/status', (_req, res) => {
    const smtp = getSmtpConfig();
    res.json({ configured: smtp.configured });
  });

  // Generate and send 6-digit OTP directly to the user's email (never returned in API response)
  app.post('/api/2fa/send-otp', async (req, res) => {
    const smtp = getSmtpConfig();
    if (!smtp.configured) {
      res.status(503).json({
        error:
          'Email delivery is not configured yet. Add SMTP_USER and SMTP_PASS (Gmail App Password) in server Secrets.',
      });
      return;
    }

    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const userName =
      String(req.body?.name ?? 'User')
        .replace(/[&<>"']/g, '')
        .trim()
        .slice(0, 60) || 'User';

    if (!EMAIL_PATTERN.test(email) || email.length > 160) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    const now = Date.now();
    const existing = otpStore.get(email);
    if (existing && now - existing.lastSentAt < OTP_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({
        error: `Please wait ${waitSec} seconds before requesting another code.`,
        retryAfter: waitSec,
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const codeHash = hashOtp(code, salt);

    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.port === 465,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
      });

      await transporter.sendMail({
        from: `"ReachMint Security" <${smtp.from}>`,
        to: email,
        subject: 'Your ReachMint 2FA Verification Code',
        text: `Hi ${userName},\n\nYour 6-digit Two-Factor Authentication code is: ${code}\n\nThis code expires in 10 minutes. If you did not request this, you can safely ignore this email.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 12px;">
            <h2 style="margin: 0 0 12px; color: #34d399;">ReachMint Security</h2>
            <p style="margin: 0 0 16px; color: #cbd5e1; font-size: 14px;">
              Hi ${userName}, use the 6-digit code below to enable Two-Factor Authentication on your account:
            </p>
            <div style="font-family: monospace; font-size: 32px; font-weight: bold; letter-spacing: 6px; text-align: center; padding: 16px; background: #1e293b; border-radius: 10px; color: #fbbf24;">
              ${code}
            </div>
            <p style="margin: 16px 0 0; color: #94a3b8; font-size: 12px;">
              This code expires in 10 minutes. Do not share it with anyone.
            </p>
          </div>
        `,
      });

      saveOtpRecord({
        email,
        salt,
        codeHash,
        expiresAt: now + OTP_TTL_MS,
        lastSentAt: now,
        attempts: 0,
      });

      res.json({ sent: true, expiresInSeconds: Math.floor(OTP_TTL_MS / 1000) });
    } catch {
      res.status(502).json({
        error:
          'Failed to send verification email. Check SMTP_USER and Gmail App Password (SMTP_PASS).',
      });
    }
  });

  // Verify the 6-digit OTP code securely on the server (single-use)
  app.post('/api/2fa/verify-otp', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const code = String(req.body?.code ?? '').trim();

    if (!EMAIL_PATTERN.test(email)) {
      res.status(400).json({ error: 'Invalid email address.' });
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Enter the 6-digit verification code from your email.' });
      return;
    }

    const record = otpStore.get(email);
    if (!record) {
      res.status(400).json({ error: 'No active code found. Please send a new OTP to your email.' });
      return;
    }

    if (Date.now() > record.expiresAt) {
      otpStore.delete(email);
      res.status(400).json({ error: 'This OTP has expired. Please request a new code.' });
      return;
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      otpStore.delete(email);
      res.status(429).json({ error: 'Too many wrong attempts. Please request a new OTP.' });
      return;
    }

    const enteredHash = hashOtp(code, record.salt);
    if (!safeCompareHex(record.codeHash, enteredHash)) {
      record.attempts += 1;
      saveOtpRecord(record);
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - record.attempts);
      res.status(400).json({
        error:
          remaining > 0
            ? `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Too many wrong attempts. Please request a new OTP.',
      });
      return;
    }

    // Single-use OTP: clear immediately on successful verification
    otpStore.delete(email);
    res.json({ verified: true });
  });

  // Forgot Password Step 1: Send a 6-digit OTP to the user's Gmail (isolated from 2FA codes)
  app.post('/api/auth/forgot-password/send-otp', async (req, res) => {
    if (!hasValidRequestedWith(req)) {
      res.status(403).json({ error: 'Invalid request origin header.' });
      return;
    }

    const smtp = getSmtpConfig();
    if (!smtp.configured) {
      res.status(503).json({
        error:
          'Email delivery is not configured yet. Add SMTP_USER and SMTP_PASS (Gmail App Password) in server Secrets.',
      });
      return;
    }

    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const userName =
      String(req.body?.name ?? 'User')
        .replace(/[&<>"']/g, '')
        .trim()
        .slice(0, 60) || 'User';

    if (!EMAIL_PATTERN.test(email) || email.length > 160) {
      res.status(400).json({ error: 'Enter a valid Gmail / email address.' });
      return;
    }

    const now = Date.now();
    const existing = resetOtpStore.get(email);
    if (existing && now - existing.lastSentAt < OTP_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({
        error: `Please wait ${waitSec} seconds before requesting another OTP.`,
        retryAfter: waitSec,
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const codeHash = hashOtp(code, salt);

    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.port === 465,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
      });

      await transporter.sendMail({
        from: `"ReachMint Security" <${smtp.from}>`,
        to: email,
        subject: 'Your ReachMint Password Reset OTP',
        text: `Hi ${userName},\n\nYour 6-digit password reset OTP is: ${code}\n\nThis code expires in 10 minutes. If you did not request a password reset, you can safely ignore this email.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 12px;">
            <h2 style="margin: 0 0 12px; color: #34d399;">ReachMint Password Reset</h2>
            <p style="margin: 0 0 16px; color: #cbd5e1; font-size: 14px;">
              Hi ${userName}, use the 6-digit OTP below to reset your ReachMint account password:
            </p>
            <div style="font-family: monospace; font-size: 32px; font-weight: bold; letter-spacing: 6px; text-align: center; padding: 16px; background: #1e293b; border-radius: 10px; color: #fbbf24;">
              ${code}
            </div>
            <p style="margin: 16px 0 0; color: #94a3b8; font-size: 12px;">
              This OTP expires in 10 minutes. If you did not request this, ignore this email and do not share this code with anyone.
            </p>
          </div>
        `,
      });

      saveBoundedMap(resetOtpStore, email, {
        email,
        salt,
        codeHash,
        expiresAt: now + OTP_TTL_MS,
        lastSentAt: now,
        attempts: 0,
      });
      // Invalidate any previous unconsumed reset token for this email
      resetTokenStore.delete(email);

      res.json({ sent: true, expiresInSeconds: Math.floor(OTP_TTL_MS / 1000) });
    } catch {
      res.status(502).json({
        error:
          'Failed to send OTP email. Check SMTP_USER and Gmail App Password (SMTP_PASS).',
      });
    }
  });

  // Forgot Password Step 2: Verify the 6-digit OTP and issue a single-use reset token
  app.post('/api/auth/forgot-password/verify-otp', (req, res) => {
    if (!hasValidRequestedWith(req)) {
      res.status(403).json({ error: 'Invalid request origin header.' });
      return;
    }

    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const code = String(req.body?.code ?? '').trim();

    if (!EMAIL_PATTERN.test(email)) {
      res.status(400).json({ error: 'Invalid email address.' });
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Enter the 6-digit OTP sent to your email.' });
      return;
    }

    const record = resetOtpStore.get(email);
    if (!record) {
      res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
      return;
    }

    if (Date.now() > record.expiresAt) {
      resetOtpStore.delete(email);
      res.status(400).json({ error: 'This OTP has expired. Please request a new OTP.' });
      return;
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      resetOtpStore.delete(email);
      res.status(429).json({ error: 'Too many wrong attempts. Please request a new OTP.' });
      return;
    }

    const enteredHash = hashOtp(code, record.salt);
    if (!safeCompareHex(record.codeHash, enteredHash)) {
      record.attempts += 1;
      saveBoundedMap(resetOtpStore, email, record);
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - record.attempts);
      res.status(400).json({
        error:
          remaining > 0
            ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Too many wrong attempts. Please request a new OTP.',
      });
      return;
    }

    // Consume OTP immediately and issue a single-use short-lived reset token
    resetOtpStore.delete(email);
    const resetToken = crypto.randomBytes(24).toString('hex');
    const tokenSalt = crypto.randomBytes(16).toString('hex');
    const tokenHash = hashOtp(resetToken, tokenSalt);

    saveBoundedMap(resetTokenStore, email, {
      email,
      salt: tokenSalt,
      tokenHash,
      expiresAt: Date.now() + RESET_TOKEN_TTL_MS,
    });

    res.json({ verified: true, resetToken });
  });

  // Forgot Password Step 3: Consume single-use reset token to authorize password change
  app.post('/api/auth/forgot-password/confirm-reset', (req, res) => {
    if (!hasValidRequestedWith(req)) {
      res.status(403).json({ error: 'Invalid request origin header.' });
      return;
    }

    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const resetToken = String(req.body?.resetToken ?? '').trim();

    if (!EMAIL_PATTERN.test(email)) {
      res.status(400).json({ error: 'Invalid email address.' });
      return;
    }
    if (!/^[a-f0-9]{48}$/.test(resetToken)) {
      res.status(400).json({ error: 'Invalid reset session. Please verify your OTP again.' });
      return;
    }

    const record = resetTokenStore.get(email);
    if (!record) {
      res.status(400).json({ error: 'Reset session expired. Please request a new OTP.' });
      return;
    }

    if (Date.now() > record.expiresAt) {
      resetTokenStore.delete(email);
      res.status(400).json({ error: 'Reset session expired. Please request a new OTP.' });
      return;
    }

    const enteredHash = hashOtp(resetToken, record.salt);
    if (!safeCompareHex(record.tokenHash, enteredHash)) {
      res.status(403).json({ error: 'Invalid reset token. Please verify your OTP again.' });
      return;
    }

    // Consume immediately so the token cannot be replayed
    resetTokenStore.delete(email);
    res.json({ resetAllowed: true, email });
  });

  // Global real-time theme endpoints (syncs Admin Panel changes across all phones/browsers)
  app.get('/api/theme', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ theme: currentGlobalTheme });
  });

  app.get('/api/theme/stream', (req, res) => {
    if (themeClients.size >= MAX_SSE_CLIENTS) {
      res.status(503).end();
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    res.write(`data: ${JSON.stringify({ theme: currentGlobalTheme })}\n\n`);
    themeClients.add(res);

    const pingTimer = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(pingTimer);
        themeClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(pingTimer);
      themeClients.delete(res);
    });
  });

  app.post('/api/theme', (req, res) => {
    const requestedWith = String(req.get('x-requested-with') ?? '').trim();
    if (requestedWith !== 'ReachMint') {
      res.status(403).json({ error: 'Invalid request origin header.' });
      return;
    }

    const nextTheme = String(req.body?.theme ?? '').trim();
    if (!VALID_THEMES.has(nextTheme)) {
      res.status(400).json({ error: 'Invalid theme ID.' });
      return;
    }

    currentGlobalTheme = nextTheme;
    persistGlobalTheme(nextTheme);
    broadcastTheme(nextTheme);

    res.json({ ok: true, theme: currentGlobalTheme });
  });

  // Direct admin entry shortcuts redirect cleanly into the SPA Admin passcode prompt
  app.get(['/admin', '/admin/', '/admin.html'], (_req, res) => {
    res.redirect(302, '/?panel=admin');
  });

  // Mount Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ReachMint server running on http://localhost:${PORT}`);
  });
}

startServer();
