import { Check, Palette, RotateCcw } from 'lucide-react';
import type { ThemeId } from '../../types/smm';

interface AdminThemeViewProps {
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
}

interface ThemeOption {
  id: ThemeId;
  name: string;
  mode: 'Dark' | 'Light';
  desc: string;
  previewSidebar: string;
  previewCanvas: string;
  previewCard: string;
  previewAccent: string;
  swatches: [string, string, string];
}

const THEMES: ThemeOption[] = [
  {
    id: 'emerald',
    name: 'Emerald Obsidian',
    mode: 'Dark',
    desc: 'Pine-teal sidebar with deep slate canvas and gold highlights.',
    previewSidebar: '#065f46',
    previewCanvas: '#071013',
    previewCard: '#0f1f26',
    previewAccent: '#10b981',
    swatches: ['#065f46', '#0f1f26', '#fbbf24'],
  },
  {
    id: 'ocean',
    name: 'Royal Sapphire',
    mode: 'Dark',
    desc: 'Electric blue navigation paired with deep ocean navy surfaces.',
    previewSidebar: '#1d4ed8',
    previewCanvas: '#060d1f',
    previewCard: '#0f1d3a',
    previewAccent: '#38bdf8',
    swatches: ['#1d4ed8', '#0f1d3a', '#38bdf8'],
  },
  {
    id: 'midnight',
    name: 'Midnight Gold',
    mode: 'Dark',
    desc: 'Obsidian black-brown surfaces with bold royal gold accents.',
    previewSidebar: '#78350f',
    previewCanvas: '#0a0908',
    previewCard: '#1b1814',
    previewAccent: '#fbbf24',
    swatches: ['#451a03', '#1b1814', '#fbbf24'],
  },
  {
    id: 'cyber',
    name: 'Neon Electric',
    mode: 'Dark',
    desc: 'Violet-magenta gradient sidebar with glowing cyan buttons.',
    previewSidebar: '#6d28d9',
    previewCanvas: '#09061a',
    previewCard: '#171033',
    previewAccent: '#22d3ee',
    swatches: ['#6d28d9', '#171033', '#22d3ee'],
  },
  {
    id: 'sunset',
    name: 'Sunset Plum',
    mode: 'Dark',
    desc: 'Vibrant crimson-violet sidebar with warm amber highlights.',
    previewSidebar: '#9d174d',
    previewCanvas: '#120b18',
    previewCard: '#21152c',
    previewAccent: '#f59e0b',
    swatches: ['#9d174d', '#21152c', '#f59e0b'],
  },
  {
    id: 'crimson',
    name: 'Ruby Velvet',
    mode: 'Dark',
    desc: 'Rich ruby-scarlet sidebar with dark wine cards and rose accents.',
    previewSidebar: '#9f1239',
    previewCanvas: '#14080a',
    previewCard: '#230f13',
    previewAccent: '#fb7185',
    swatches: ['#9f1239', '#230f13', '#fb7185'],
  },
  {
    id: 'light',
    name: 'Arctic Daylight',
    mode: 'Light',
    desc: 'Bright crisp white surfaces paired with deep forest navigation.',
    previewSidebar: '#064e3b',
    previewCanvas: '#f1f5f9',
    previewCard: '#ffffff',
    previewAccent: '#059669',
    swatches: ['#064e3b', '#f8fafc', '#059669'],
  },
  {
    id: 'lavender',
    name: 'Soft Lavender',
    mode: 'Light',
    desc: 'Airy pearl-lavender workspace with royal indigo-violet sidebar.',
    previewSidebar: '#4c1d95',
    previewCanvas: '#f5f3ff',
    previewCard: '#ffffff',
    previewAccent: '#7c3aed',
    swatches: ['#4c1d95', '#f5f3ff', '#ec4899'],
  },
  {
    id: 'sand',
    name: 'Warm Ivory',
    mode: 'Light',
    desc: 'Clean ivory-cream canvas with deep teal and terracotta tones.',
    previewSidebar: '#0f766e',
    previewCanvas: '#fffbeb',
    previewCard: '#ffffff',
    previewAccent: '#d97706',
    swatches: ['#0f766e', '#fef3c7', '#c2410c'],
  },
];

export function AdminThemeView({ theme, onChangeTheme }: AdminThemeViewProps) {
  return (
    <div className="space-y-6 max-w-5xl">
      <section className="rm-surface rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-2.5">
            <Palette className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent-text)' }} />
            <div>
              <h2 className="text-base font-semibold">Global Panel Theme ({THEMES.length})</h2>
              <p className="text-xs rm-muted">
                Only visible inside Admin Panel. Changes apply across both User and Admin screens immediately.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onChangeTheme('emerald')}
            disabled={theme === 'emerald'}
            className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border rm-divider rm-muted hover:opacity-100 disabled:opacity-40 shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset default</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {THEMES.map((item) => {
            const active = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTheme(item.id)}
                className="text-left rounded-xl border overflow-hidden transition-all"
                style={{
                  backgroundColor: active
                    ? 'var(--app-accent-soft)'
                    : 'var(--app-surface-alt)',
                  borderColor: active ? 'var(--app-accent)' : 'var(--app-border)',
                }}
              >
                {/* Mini live palette preview */}
                <div
                  className="h-20 flex p-2 gap-2 border-b rm-divider"
                  style={{ backgroundColor: item.previewCanvas }}
                >
                  <div
                    className="w-8 rounded-md shrink-0 flex flex-col gap-1 p-1"
                    style={{ backgroundColor: item.previewSidebar }}
                  >
                    <div className="h-1.5 w-full rounded-sm bg-white/85" />
                    <div className="h-1.5 w-4/5 rounded-sm bg-white/35" />
                    <div className="h-1.5 w-4/5 rounded-sm bg-white/35" />
                  </div>
                  <div className="flex-1 flex flex-col gap-1.5">
                    <div
                      className="h-5 rounded-md flex items-center justify-end px-1.5"
                      style={{ backgroundColor: item.previewCard }}
                    >
                      <span
                        className="h-2 w-8 rounded-sm"
                        style={{ backgroundColor: item.previewAccent }}
                      />
                    </div>
                    <div className="flex-1 grid grid-cols-2 gap-1.5">
                      <div
                        className="rounded-md"
                        style={{ backgroundColor: item.previewCard }}
                      />
                      <div
                        className="rounded-md"
                        style={{ backgroundColor: item.previewCard }}
                      />
                    </div>
                  </div>
                </div>

                <div className="p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5">
                      {item.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="h-4 w-4 rounded-full border border-white/25"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium rm-muted">
                      <span>{item.mode}</span>
                      {active && (
                        <Check
                          className="h-4 w-4 shrink-0"
                          style={{ color: 'var(--app-accent-text)' }}
                        />
                      )}
                    </span>
                  </div>
                  <div className="text-sm font-semibold">{item.name}</div>
                  <div className="mt-1 text-xs rm-muted leading-snug">{item.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
