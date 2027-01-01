import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, Copy, QrCode, Trash2, Upload, X } from 'lucide-react';
import type { DepositRequest, DepositStatus, UpiSettings } from '../../types/smm';
import { formatCurrency, formatDateTime } from '../../lib/storage';
import { DepositStatusText } from '../StatusText';

interface AdminUpiViewProps {
  upiSettings: UpiSettings;
  depositRequests: DepositRequest[];
  onSaveUpiSettings: (next: UpiSettings) => boolean;
  onReviewDeposit: (depositId: string, decision: 'Approved' | 'Rejected') => void;
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Invalid image file.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const maxDim = 720;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function AdminUpiView({
  upiSettings,
  depositRequests,
  onSaveUpiSettings,
  onReviewDeposit,
}: AdminUpiViewProps) {
  const [upiId, setUpiId] = useState(upiSettings.upiId);
  const [payeeName, setPayeeName] = useState(upiSettings.payeeName);
  const [minDepositRaw, setMinDepositRaw] = useState(String(upiSettings.minDeposit));
  const [instructions, setInstructions] = useState(upiSettings.instructions);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(upiSettings.qrImageDataUrl);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusFilter, setStatusFilter] = useState<DepositStatus | 'All'>('All');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pendingCount = useMemo(
    () => depositRequests.filter((r) => r.status === 'Pending').length,
    [depositRequests],
  );
  const totalApproved = useMemo(
    () =>
      depositRequests
        .filter((r) => r.status === 'Approved')
        .reduce((sum, r) => sum + r.amount, 0),
    [depositRequests],
  );

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'All') return depositRequests;
    return depositRequests.filter((r) => r.status === statusFilter);
  }, [depositRequests, statusFilter]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    if (!file.type.startsWith('image/')) {
      setFormError('Please select a PNG, JPG, or WebP QR code image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Image size must be under 5 MB.');
      return;
    }
    setUploading(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setQrDataUrl(compressed);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanedUpi = upiId.trim();
    const minVal = Math.floor(Number(minDepositRaw) || 0);

    if (!cleanedUpi || !cleanedUpi.includes('@')) {
      setFormError('Enter a valid UPI ID (for example: yourname@ybl or name@okaxis).');
      return;
    }
    if (payeeName.trim().length < 2) {
      setFormError('Enter the payee / business name shown to users.');
      return;
    }
    if (minVal < 10 || minVal > 100000) {
      setFormError('Minimum deposit must be between ₹10 and ₹1,00,000.');
      return;
    }

    const ok = onSaveUpiSettings({
      upiId: cleanedUpi,
      payeeName: payeeName.trim(),
      qrImageDataUrl: qrDataUrl,
      minDeposit: minVal,
      instructions:
        instructions.trim() ||
        'Scan the QR code or pay via PhonePe, Google Pay, or Paytm, then enter your 12-digit UTR number.',
      updatedAt: new Date().toISOString(),
    });

    if (!ok) {
      setFormError('Browser storage is full. Try uploading a smaller QR image.');
    }
  };

  const copyPreviewUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId.trim());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[image:var(--app-kpi-4)] text-white rounded-xl p-5 shadow-lg shadow-orange-950/30">
          <div className="text-xs font-medium text-amber-100">Pending UPI requests</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
            {pendingCount}
          </div>
        </div>
        <div className="bg-[image:var(--app-kpi-2)] text-white rounded-xl p-5 shadow-lg shadow-emerald-950/30">
          <div className="text-xs font-medium text-emerald-100">Approved UPI deposits</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
            {formatCurrency(totalApproved)}
          </div>
        </div>
        <div className="bg-[image:var(--app-kpi-3)] text-white rounded-xl p-5 shadow-lg shadow-violet-950/30">
          <div className="text-xs font-medium text-violet-100">Minimum deposit</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
            {formatCurrency(upiSettings.minDeposit, 0)}
          </div>
        </div>
      </div>

      {/* QR Upload & Settings + Live User Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_0.8fr] gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="rm-surface rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div>
            <h2 className="text-base font-semibold text-[var(--app-text)]">
              Configure your UPI QR code
            </h2>
            <p className="mt-1 text-sm text-[var(--app-text-muted)]">
              Upload your PhonePe, Google Pay, Paytm, or BHIM QR code. All users will pay directly to this QR on the Add Funds page.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-slate-900/70 border border-white/10">
            <div className="h-24 w-24 rounded-xl bg-white p-2 flex items-center justify-center shrink-0 overflow-hidden">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Uploaded UPI QR code preview"
                  className="h-full w-full object-contain"
                />
              ) : (
                <QrCode className="h-12 w-12 text-[var(--app-text-muted)]" />
              )}
            </div>

            <div className="flex-1 space-y-2.5">
              <div className="text-sm font-medium text-[var(--app-text)]">
                {qrDataUrl ? 'Custom QR code loaded' : 'No QR image uploaded yet'}
              </div>
              <div className="text-xs text-[var(--app-text-muted)]">
                PNG, JPG, or WebP up to 5 MB. Keep it crisp and uncropped for easy scanning.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3.5 inline-flex items-center gap-1.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 text-xs font-medium rounded-lg transition-colors"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploading ? 'Processing…' : qrDataUrl ? 'Replace QR' : 'Upload QR image'}</span>
                </button>
                {qrDataUrl && (
                  <button
                    type="button"
                    onClick={() => setQrDataUrl(null)}
                    className="h-9 px-3 inline-flex items-center gap-1.5 bg-white/5 hover:bg-rose-500/20 border border-white/10 text-rose-300 text-xs font-medium rounded-lg transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="admin-upi-id"
                className="block text-xs font-medium text-[var(--app-text-muted)] mb-1.5"
              >
                UPI ID
              </label>
              <input
                id="admin-upi-id"
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@ybl"
                className="w-full h-11 px-3.5 rm-input rounded-lg text-sm font-mono text-[var(--app-text)] placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="admin-payee-name"
                className="block text-xs font-medium text-[var(--app-text-muted)] mb-1.5"
              >
                Payee / Business Name
              </label>
              <input
                id="admin-payee-name"
                type="text"
                value={payeeName}
                onChange={(e) => setPayeeName(e.target.value)}
                placeholder="ReachMint India"
                className="w-full h-11 px-3.5 rm-input rounded-lg text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-min-deposit"
              className="block text-xs font-medium text-[var(--app-text-muted)] mb-1.5"
            >
              Minimum Deposit (₹ INR)
            </label>
            <input
              id="admin-min-deposit"
              type="number"
              min={10}
              max={100000}
              value={minDepositRaw}
              onChange={(e) => setMinDepositRaw(e.target.value)}
              className="w-full sm:w-48 h-11 px-3.5 rm-input rounded-lg text-sm font-mono tabular-nums text-[var(--app-text)] focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-upi-instructions"
              className="block text-xs font-medium text-[var(--app-text-muted)] mb-1.5"
            >
              Payment instructions shown to users
            </label>
            <textarea
              id="admin-upi-instructions"
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full px-3.5 py-2.5 rm-input rounded-lg text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {formError && (
            <p
              role="alert"
              className="text-sm text-rose-200 bg-rose-500/15 border border-rose-400/30 rounded-lg px-3.5 py-2.5"
            >
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="h-11 px-6 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-sm font-semibold rounded-lg transition-colors"
          >
            Save UPI &amp; QR settings
          </button>
        </form>

        {/* Live User Payment Preview */}
        <aside className="rm-surface rounded-xl p-5 sm:p-6 flex flex-col items-center text-center">
          <div className="text-xs font-medium text-[var(--app-accent-text)]">
            Live user preview
          </div>
          <h3 className="mt-1 text-base font-semibold text-[var(--app-text)]">
            {payeeName.trim() || 'ReachMint India'}
          </h3>

          <div className="mt-4 w-52 h-52 rounded-2xl bg-white p-3 flex items-center justify-center shadow-xl">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Customer-facing UPI QR code"
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-center px-3 text-slate-500">
                <QrCode className="h-14 w-14 mx-auto text-[var(--app-text-muted)]" />
                <div className="mt-2 text-xs">Upload your QR image to show it here</div>
              </div>
            )}
          </div>

          <div className="mt-4 w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-slate-900/70 border border-white/10">
            <span className="font-mono text-xs text-[var(--app-text)] truncate">
              {upiId.trim() || 'reachmint@ybl'}
            </span>
            <button
              type="button"
              onClick={copyPreviewUpi}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--app-accent-text)] hover:text-cyan-200 shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <p className="mt-3 text-xs text-[var(--app-text-muted)] leading-relaxed">
            GPay · PhonePe · Paytm · BHIM · Min {formatCurrency(Number(minDepositRaw) || 0, 0)}
          </p>
        </aside>
      </div>

      {/* UPI Deposit Requests Verification Table */}
      <section className="rm-surface rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--app-border-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[var(--app-text)]">
              UPI payment requests
            </h3>
            <p className="text-xs text-[var(--app-text-muted)] mt-0.5">
              Approving a request immediately credits the user&apos;s wallet in ₹ INR.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-[image:var(--app-tab-active)] border-transparent text-[var(--app-tab-active-text)] font-semibold'
                    : 'bg-[var(--app-surface-alt)] border-[var(--app-border)] text-[var(--app-text-muted)] hover:border-white/30'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--app-border-soft)] rm-surface-alt text-xs font-medium text-[var(--app-text-muted)]">
                <th className="py-3 px-4 whitespace-nowrap">Request</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4 whitespace-nowrap">UTR / Ref ID</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Amount</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border-soft)] text-sm">
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-[var(--app-text-muted)]">
                    No UPI deposit requests in this view.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => (
                  <tr key={req.id} className="rm-row transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-[var(--app-text)]">
                        {req.id}
                      </div>
                      <div className="text-[11px] text-[var(--app-text-muted)] tabular-nums mt-0.5">
                        {formatDateTime(req.createdAt)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 min-w-[180px]">
                      <div className="font-medium text-[var(--app-text)]">{req.userName}</div>
                      <div className="text-xs text-[var(--app-text-muted)]">{req.userEmail}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[var(--app-accent-text)] whitespace-nowrap">
                      {req.utr}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[var(--app-text)] whitespace-nowrap">
                      {formatCurrency(req.amount)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <DepositStatusText status={req.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {req.status === 'Pending' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onReviewDeposit(req.id, 'Approved')}
                            className="h-8 px-3 inline-flex items-center gap-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold rounded-md transition-colors"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onReviewDeposit(req.id, 'Rejected')}
                            className="h-8 px-2.5 inline-flex items-center gap-1 bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/30 text-rose-200 text-xs font-medium rounded-md transition-colors"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">
                          {req.reviewedAt ? formatDateTime(req.reviewedAt) : 'Done'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
