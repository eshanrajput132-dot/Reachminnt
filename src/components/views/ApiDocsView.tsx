import { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Play,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import type { RefillRequest, SmmOrder, SmmService, UserAccount } from '../../types/smm';
import { formatCurrency } from '../../lib/storage';

interface ApiDocsViewProps {
  user: UserAccount;
  apiKey: string;
  onRegenerateKey: () => void;
  services: SmmService[];
  orders: SmmOrder[];
  refills: RefillRequest[];
}

type CodeLang = 'curl' | 'php' | 'python' | 'node';
type EndpointId =
  | 'services'
  | 'add'
  | 'status'
  | 'multi_status'
  | 'refill'
  | 'refill_status'
  | 'balance';

interface EndpointParam {
  name: string;
  required: boolean;
  description: string;
}

interface EndpointSpec {
  id: EndpointId;
  title: string;
  action: string;
  summary: string;
  params: EndpointParam[];
}

const ENDPOINTS: EndpointSpec[] = [
  {
    id: 'services',
    title: 'Service list',
    action: 'services',
    summary: 'Fetch all active SMM services with live INR (₹) rates per 1,000, min/max quantity, and refill eligibility.',
    params: [
      { name: 'key', required: true, description: 'Your account API key' },
      { name: 'action', required: true, description: 'services' },
    ],
  },
  {
    id: 'add',
    title: 'Add order',
    action: 'add',
    summary: 'Create a new standard or drip-feed order. Balance is deducted immediately in INR (₹).',
    params: [
      { name: 'key', required: true, description: 'Your account API key' },
      { name: 'action', required: true, description: 'add' },
      { name: 'service', required: true, description: 'Service ID (code) from service list' },
      { name: 'link', required: true, description: 'Target profile, post, or video URL' },
      { name: 'quantity', required: true, description: 'Order quantity within service min/max' },
      { name: 'runs', required: false, description: 'Optional drip-feed runs (minimum 2)' },
      { name: 'interval', required: false, description: 'Optional interval between runs in minutes' },
    ],
  },
  {
    id: 'status',
    title: 'Order status',
    action: 'status',
    summary: 'Retrieve current status, charge in INR (₹), start count, and remaining count for a single order.',
    params: [
      { name: 'key', required: true, description: 'Your account API key' },
      { name: 'action', required: true, description: 'status' },
      { name: 'order', required: true, description: 'Order ID (e.g. ORD-4830)' },
    ],
  },
  {
    id: 'multi_status',
    title: 'Multiple orders status',
    action: 'status',
    summary: 'Check up to 100 orders in one request by passing comma-separated order IDs.',
    params: [
      { name: 'key', required: true, description: 'Your account API key' },
      { name: 'action', required: true, description: 'status' },
      { name: 'orders', required: true, description: 'Comma-separated order IDs (max 100)' },
    ],
  },
  {
    id: 'refill',
    title: 'Create refill',
    action: 'refill',
    summary: 'Submit a refill request for an eligible completed order covered by drop protection.',
    params: [
      { name: 'key', required: true, description: 'Your account API key' },
      { name: 'action', required: true, description: 'refill' },
      { name: 'order', required: true, description: 'Order ID eligible for refill' },
    ],
  },
  {
    id: 'refill_status',
    title: 'Get refill status',
    action: 'refill_status',
    summary: 'Check the processing status of a previously submitted refill request.',
    params: [
      { name: 'key', required: true, description: 'Your account API key' },
      { name: 'action', required: true, description: 'refill_status' },
      { name: 'refill', required: true, description: 'Refill ID (e.g. RFL-1024)' },
    ],
  },
  {
    id: 'balance',
    title: 'User balance',
    action: 'balance',
    summary: 'Get your current available wallet balance and currency code (INR).',
    params: [
      { name: 'key', required: true, description: 'Your account API key' },
      { name: 'action', required: true, description: 'balance' },
    ],
  },
];

function CopyButton({
  value,
  label = 'Copy',
}: {
  value: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap hover:bg-white/10"
      style={{ borderColor: 'var(--app-border)', color: 'var(--app-text)' }}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5 rm-muted" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

export function ApiDocsView({
  user,
  apiKey,
  onRegenerateKey,
  services,
  orders,
  refills,
}: ApiDocsViewProps) {
  const [showKey, setShowKey] = useState(false);
  const [activeEndpoint, setActiveEndpoint] = useState<EndpointId>('services');
  const [lang, setLang] = useState<CodeLang>('curl');

  // Interactive sandbox tester
  const [testAction, setTestAction] = useState<'balance' | 'services' | 'status' | 'refill_status'>('balance');
  const [testOrderId, setTestOrderId] = useState('');
  const [testRefillId, setTestRefillId] = useState('');
  const [testResult, setTestResult] = useState<string | null>(null);

  const endpointUrl = useMemo(() => {
    if (typeof window === 'undefined') return 'https://your-panel-domain/api/v2';
    return `${window.location.origin}/api/v2`;
  }, []);

  const userOrders = useMemo(
    () => orders.filter((o) => o.userId === user.id),
    [orders, user.id],
  );
  const userRefills = useMemo(
    () => refills.filter((r) => r.userId === user.id),
    [refills, user.id],
  );
  const sampleService = services.find((s) => s.active) ?? services[0];
  const sampleOrderId = userOrders[0]?.id ?? 'ORD-4830';
  const sampleRefillId = userRefills[0]?.id ?? 'RFL-1024';

  const maskedKey = showKey
    ? apiKey
    : `${apiKey.slice(0, 7)}${'•'.repeat(Math.max(12, apiKey.length - 11))}${apiKey.slice(-4)}`;

  const selectedSpec =
    ENDPOINTS.find((e) => e.id === activeEndpoint) ?? ENDPOINTS[0];

  const exampleResponse = useMemo(() => {
    switch (activeEndpoint) {
      case 'services':
        return JSON.stringify(
          services
            .filter((s) => s.active)
            .slice(0, 3)
            .map((s) => ({
              service: s.code,
              name: s.name,
              type: 'Default',
              category: `${s.platform} ${s.category}`,
              rate: s.rate.toFixed(2),
              min: String(s.minQty),
              max: String(s.maxQty),
              refill: s.refill !== 'No Refill',
              cancel: true,
              currency: 'INR',
            })),
          null,
          2,
        );
      case 'add':
        return JSON.stringify({ order: sampleOrderId }, null, 2);
      case 'status':
        return JSON.stringify(
          {
            charge: userOrders[0] ? userOrders[0].charge.toFixed(2) : '149.00',
            start_count: '1240',
            status: userOrders[0]?.status ?? 'In Progress',
            remains: userOrders[0]?.status === 'Completed' ? '0' : '250',
            currency: 'INR',
          },
          null,
          2,
        );
      case 'multi_status':
        return JSON.stringify(
          {
            [sampleOrderId]: {
              charge: userOrders[0] ? userOrders[0].charge.toFixed(2) : '149.00',
              start_count: '1240',
              status: userOrders[0]?.status ?? 'Completed',
              remains: '0',
              currency: 'INR',
            },
            'ORD-4831': {
              error: 'Incorrect order ID',
            },
          },
          null,
          2,
        );
      case 'refill':
        return JSON.stringify({ refill: sampleRefillId }, null, 2);
      case 'refill_status':
        return JSON.stringify(
          {
            status: userRefills[0]?.status ?? 'Completed',
          },
          null,
          2,
        );
      case 'balance':
        return JSON.stringify(
          {
            balance: user.balance.toFixed(2),
            currency: 'INR',
          },
          null,
          2,
        );
    }
  }, [activeEndpoint, sampleOrderId, sampleRefillId, services, user.balance, userOrders, userRefills]);

  const codeSnippet = useMemo(() => {
    const keyPlaceholder = showKey ? apiKey : 'YOUR_API_KEY';
    const sampleCode = sampleService?.code ?? 101;

    const payloadEntries: Record<string, string> = {
      key: keyPlaceholder,
      action: selectedSpec.action,
    };

    if (activeEndpoint === 'add') {
      payloadEntries.service = String(sampleCode);
      payloadEntries.link = 'https://instagram.com/example_profile';
      payloadEntries.quantity = String(sampleService?.minQty ?? 100);
    } else if (activeEndpoint === 'status' || activeEndpoint === 'refill') {
      payloadEntries.order = sampleOrderId;
    } else if (activeEndpoint === 'multi_status') {
      payloadEntries.orders = `${sampleOrderId},ORD-4831`;
    } else if (activeEndpoint === 'refill_status') {
      payloadEntries.refill = sampleRefillId;
    }

    if (lang === 'curl') {
      const args = Object.entries(payloadEntries)
        .map(([k, v]) => `  -d "${k}=${v}"`)
        .join(' \\\n');
      return `curl -X POST "${endpointUrl}" \\\n${args}`;
    }

    if (lang === 'php') {
      const fields = Object.entries(payloadEntries)
        .map(([k, v]) => `    '${k}' => '${v}',`)
        .join('\n');
      return `<?php
$ch = curl_init();
curl_setopt($ch, CURLOPT_URL, '${endpointUrl}');
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, [
${fields}
]);
$response = curl_exec($ch);
curl_close($ch);
print_r(json_decode($response, true));`;
    }

    if (lang === 'python') {
      const fields = Object.entries(payloadEntries)
        .map(([k, v]) => `    "${k}": "${v}",`)
        .join('\n');
      return `import requests

response = requests.post(
    "${endpointUrl}",
    data={
${fields}
    },
    timeout=30,
)
print(response.json())`;
    }

    const fields = Object.entries(payloadEntries)
      .map(([k, v]) => `  ${k}: "${v}",`)
      .join('\n');
    return `const params = new URLSearchParams({
${fields}
});

const res = await fetch("${endpointUrl}", {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: params,
});
const data = await res.json();
console.log(data);`;
  }, [activeEndpoint, apiKey, endpointUrl, lang, sampleOrderId, sampleRefillId, sampleService, selectedSpec.action, showKey]);

  const runSandboxTest = () => {
    if (testAction === 'balance') {
      setTestResult(
        JSON.stringify(
          {
            balance: user.balance.toFixed(2),
            currency: 'INR',
          },
          null,
          2,
        ),
      );
      return;
    }

    if (testAction === 'services') {
      setTestResult(
        JSON.stringify(
          services
            .filter((s) => s.active)
            .slice(0, 6)
            .map((s) => ({
              service: s.code,
              name: s.name,
              category: `${s.platform} ${s.category}`,
              rate: s.rate.toFixed(2),
              min: s.minQty,
              max: s.maxQty,
              refill: s.refill !== 'No Refill',
              currency: 'INR',
            })),
          null,
          2,
        ),
      );
      return;
    }

    if (testAction === 'status') {
      const lookupId = testOrderId.trim() || sampleOrderId;
      const found = userOrders.find(
        (o) => o.id.toLowerCase() === lookupId.toLowerCase(),
      );
      if (!found) {
        setTestResult(
          JSON.stringify(
            {
              error: `Order "${lookupId}" not found in your account`,
            },
            null,
            2,
          ),
        );
        return;
      }
      setTestResult(
        JSON.stringify(
          {
            order: found.id,
            service: found.serviceName,
            charge: found.charge.toFixed(2),
            quantity: found.quantity,
            status: found.status,
            currency: 'INR',
          },
          null,
          2,
        ),
      );
      return;
    }

    const refId = testRefillId.trim() || sampleRefillId;
    const foundRefill = userRefills.find(
      (r) => r.id.toLowerCase() === refId.toLowerCase(),
    );
    if (!foundRefill) {
      setTestResult(
        JSON.stringify(
          {
            error: `Refill "${refId}" not found in your account`,
          },
          null,
          2,
        ),
      );
      return;
    }
    setTestResult(
      JSON.stringify(
        {
          refill: foundRefill.id,
          order: foundRefill.orderId,
          status: foundRefill.status,
        },
        null,
        2,
      ),
    );
  };

  return (
    <div className="space-y-6">
      {/* Top API Specification Summary */}
      <section
        className="rounded-2xl p-5 sm:p-6 text-white shadow-xl"
        style={{ background: 'var(--app-hero)' }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-200">
              <Code2 className="h-4 w-4" />
              <span>SMM Panel v2 API Documentation</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              Connect Your Website or Reseller Panel
            </h2>
            <p className="text-xs sm:text-sm text-white/85 max-w-2xl">
              Standard POST JSON specification compatible with Perfect Panel, SmartPanel, and custom scripts. All charges and wallet balances use INR (₹).
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 shrink-0">
            <div className="px-3.5 py-2.5 rounded-xl bg-black/25 border border-white/20">
              <div className="text-[10px] uppercase text-white/75">HTTP Method</div>
              <div className="font-mono text-sm font-bold text-amber-300">POST</div>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-black/25 border border-white/20">
              <div className="text-[10px] uppercase text-white/75">Response</div>
              <div className="font-mono text-sm font-bold text-white">JSON</div>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-black/25 border border-white/20 col-span-2 sm:col-span-1">
              <div className="text-[10px] uppercase text-white/75">Wallet Balance</div>
              <div className="font-mono text-sm font-bold text-emerald-300">
                {formatCurrency(user.balance)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Endpoint URL + Personal API Key */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rm-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Terminal className="h-4 w-4" style={{ color: 'var(--app-accent-text)' }} />
              <span>API Endpoint URL</span>
            </div>
            <CopyButton value={endpointUrl} label="Copy URL" />
          </div>
          <div className="rm-input rounded-lg px-3.5 py-2.5 font-mono text-xs sm:text-sm break-all">
            {endpointUrl}
          </div>
          <p className="text-xs rm-muted">
            Send requests as <span className="font-mono">application/x-www-form-urlencoded</span> or multipart form data. Note: external HTTP calls require connecting a live backend server.
          </p>
        </div>

        <div className="rm-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <KeyRound className="h-4 w-4" style={{ color: 'var(--app-highlight)' }} />
              <span>Your Panel API Key</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border hover:bg-white/10"
                style={{ borderColor: 'var(--app-border)' }}
              >
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showKey ? 'Hide' : 'Show'}</span>
              </button>
              <CopyButton value={apiKey} label="Copy Key" />
              <button
                type="button"
                onClick={onRegenerateKey}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border hover:bg-white/10"
                style={{ borderColor: 'var(--app-border)' }}
                title="Generate a new API key"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
          <div className="rm-input rounded-lg px-3.5 py-2.5 font-mono text-xs sm:text-sm break-all">
            {maskedKey}
          </div>
          <p className="text-xs rm-muted">
            Generated locally for your ReachMint account. Keep your key private — resetting immediately replaces the previous key.
          </p>
        </div>
      </div>

      {/* Endpoints Browser + Details + Code Snippets */}
      <div className="grid grid-cols-1 xl:grid-cols-[260px_1fr] gap-5 items-start">
        <div className="rm-surface rounded-2xl p-3 space-y-1">
          <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider rm-muted">
            Endpoints
          </div>
          {ENDPOINTS.map((ep) => {
            const active = ep.id === activeEndpoint;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => setActiveEndpoint(ep.id)}
                className={`w-full px-3 py-2.5 rounded-xl text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors ${
                  active ? 'font-semibold shadow-sm' : 'rm-row'
                }`}
                style={
                  active
                    ? {
                        background: 'var(--app-tab-active)',
                        color: 'var(--app-tab-active-text)',
                      }
                    : undefined
                }
              >
                <span className="truncate">{ep.title}</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                    active ? 'bg-black/20 text-current' : 'bg-white/10 rm-muted'
                  }`}
                >
                  {ep.action}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-5 min-w-0">
          {/* Parameters Table */}
          <div className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-400">
                    POST
                  </span>
                  <h3 className="text-base sm:text-lg font-bold">{selectedSpec.title}</h3>
                </div>
                <p className="mt-1.5 text-sm rm-muted">{selectedSpec.summary}</p>
              </div>
              <span
                className="font-mono text-xs px-2.5 py-1 rounded-lg border"
                style={{ borderColor: 'var(--app-border)', color: 'var(--app-accent-text)' }}
              >
                action={selectedSpec.action}
              </span>
            </div>

            <div className="overflow-x-auto border rm-divider rounded-xl">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b rm-divider bg-black/15">
                    <th className="py-2.5 px-3.5 font-semibold">Parameter</th>
                    <th className="py-2.5 px-3.5 font-semibold">Required</th>
                    <th className="py-2.5 px-3.5 font-semibold">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y rm-divider">
                  {selectedSpec.params.map((p) => (
                    <tr key={p.name}>
                      <td className="py-2.5 px-3.5 font-mono font-medium whitespace-nowrap">
                        {p.name}
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            p.required ? 'text-amber-400' : 'rm-muted'
                          }`}
                        >
                          {p.required ? 'Yes' : 'Optional'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 rm-muted">{p.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Code Example */}
          <div className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['curl', 'php', 'python', 'node'] as CodeLang[]).map((item) => {
                  const active = lang === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setLang(item)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase border transition-colors ${
                        active ? 'border-transparent' : 'rm-row'
                      }`}
                      style={
                        active
                          ? {
                              background: 'var(--app-tab-active)',
                              color: 'var(--app-tab-active-text)',
                            }
                          : { borderColor: 'var(--app-border)' }
                      }
                    >
                      {item === 'node' ? 'Node.js' : item}
                    </button>
                  );
                })}
              </div>
              <CopyButton value={codeSnippet} label="Copy Code" />
            </div>

            <pre className="rounded-xl bg-[#070d14] text-emerald-100 p-4 text-xs font-mono overflow-x-auto leading-relaxed border border-white/10">
              <code>{codeSnippet}</code>
            </pre>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide rm-muted">
                  Example JSON Response
                </span>
                <CopyButton value={exampleResponse} label="Copy JSON" />
              </div>
              <pre className="rounded-xl bg-[#070d14] text-sky-100 p-4 text-xs font-mono overflow-x-auto leading-relaxed border border-white/10">
                <code>{exampleResponse}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Local Sandbox Tester */}
      <section className="rm-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold">Interactive API Tester (Live Session Data)</h3>
            <p className="text-xs rm-muted mt-0.5">
              Test JSON responses directly against your current INR balance, active services, orders, and refills.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="flex-1 min-w-0 space-y-1.5">
            <label htmlFor="api-test-action" className="block text-xs font-medium rm-muted">
              Action
            </label>
            <select
              id="api-test-action"
              value={testAction}
              onChange={(e) =>
                setTestAction(
                  e.target.value as 'balance' | 'services' | 'status' | 'refill_status',
                )
              }
              className="w-full h-10 px-3 rounded-lg rm-input text-sm"
            >
              <option value="balance">action=balance (Check INR Balance)</option>
              <option value="services">action=services (Fetch Active Catalog)</option>
              <option value="status">action=status (Check Order Status)</option>
              <option value="refill_status">action=refill_status (Check Refill Status)</option>
            </select>
          </div>

          {testAction === 'status' && (
            <div className="flex-1 min-w-0 space-y-1.5">
              <label htmlFor="api-test-order" className="block text-xs font-medium rm-muted">
                Order ID
              </label>
              <input
                id="api-test-order"
                type="text"
                value={testOrderId}
                onChange={(e) => setTestOrderId(e.target.value)}
                placeholder={sampleOrderId}
                className="w-full h-10 px-3 rounded-lg rm-input text-sm font-mono"
              />
            </div>
          )}

          {testAction === 'refill_status' && (
            <div className="flex-1 min-w-0 space-y-1.5">
              <label htmlFor="api-test-refill" className="block text-xs font-medium rm-muted">
                Refill ID
              </label>
              <input
                id="api-test-refill"
                type="text"
                value={testRefillId}
                onChange={(e) => setTestRefillId(e.target.value)}
                placeholder={sampleRefillId}
                className="w-full h-10 px-3 rounded-lg rm-input text-sm font-mono"
              />
            </div>
          )}

          <button
            type="button"
            onClick={runSandboxTest}
            className="h-10 px-5 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 hover:opacity-90 transition-opacity"
            style={{
              background: 'var(--app-cta-bg)',
              color: 'var(--app-cta-text)',
            }}
          >
            <Play className="h-4 w-4" />
            <span>Run Test</span>
          </button>
        </div>

        {testResult && (
          <pre className="rounded-xl bg-[#070d14] text-amber-100 p-4 text-xs font-mono overflow-x-auto leading-relaxed border border-white/10">
            <code>{testResult}</code>
          </pre>
        )}
      </section>
    </div>
  );
}
