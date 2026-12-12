import { Logo } from './Logo.tsx';

interface HeaderProps {
  effectsEnabled: boolean;
  reducedMotion: boolean;
  onToggleEffects: () => void;
}

export function Header({ effectsEnabled, reducedMotion, onToggleEffects }: HeaderProps) {
  const animateSonar = effectsEnabled && !reducedMotion;

  return (
    <header className="frosted-panel rounded-3xl px-6 py-6 sm:px-9 sm:py-8 relative overflow-hidden">
      {/* Subtle underwater ambient glow inside hero card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full bg-cyan-300/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-teal-300/20 blur-3xl"
      />

      <div className="relative z-10 space-y-6">
        {/* Top bar: Minimal Brand Logo + Water FX switch */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Logo />

          <button
            type="button"
            onClick={onToggleEffects}
            aria-pressed={effectsEnabled}
            className={`cursor-pointer inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold border shadow-xs transition ${
              effectsEnabled
                ? 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white border-teal-700/60 hover:from-teal-700 hover:to-cyan-700'
                : 'bg-white/85 text-[#335c81] border-teal-300 hover:bg-white'
            }`}
            title={
              reducedMotion
                ? 'Reduced motion is enabled in your OS settings; animations are paused.'
                : 'Toggle water ripples, bubbles, soft droplet sound, and vibration'
            }
          >
            <span
              className={`h-2 w-2 rounded-full ${
                animateSonar ? 'bg-cyan-200 animate-pulse' : 'bg-slate-400'
              }`}
            />
            <span>Water FX: {effectsEnabled ? 'On' : 'Off'}</span>
            {reducedMotion && <span className="opacity-85">(OS Reduced Motion)</span>}
          </button>
        </div>

        {/* Main Hero Split: Editorial Typography + Frosted Sonar Condensation Widget */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_310px] items-center gap-7">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-teal-800 bg-teal-100/75 border border-teal-300/70 rounded-full px-3 py-1">
              Code-First Log Condensation
            </span>

            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-[#0b2545]">
              Spot the root cause
              <span className="block bg-gradient-to-r from-teal-700 via-cyan-700 to-sky-700 bg-clip-text text-transparent">
                before the noise drowns it.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-[#2c5277] max-w-2xl leading-relaxed">
              LogSonar parses tracebacks, scrubs secrets, and collapses repetitive outage floods in
              Node.js—so Gemini receives only ranked clues and returns an evidence-linked timeline
              without guessing.
            </p>

            {/* 3 crisp capability chips */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              <div className="rounded-xl bg-white/70 border border-teal-200/80 px-3.5 py-2 text-xs">
                <span className="font-bold text-[#0b2545]">86.6% fewer tokens</span>
                <span className="text-[#335c81] ml-1.5">via spike-aware grouping</span>
              </div>
              <div className="rounded-xl bg-white/70 border border-teal-200/80 px-3.5 py-2 text-xs">
                <span className="font-bold text-[#0b2545]">Zero-leak redaction</span>
                <span className="text-[#335c81] ml-1.5">masks keys &amp; passwords</span>
              </div>
              <div className="rounded-xl bg-white/70 border border-teal-200/80 px-3.5 py-2 text-xs">
                <span className="font-bold text-[#0b2545]">Verified E# citations</span>
                <span className="text-[#335c81] ml-1.5">or &ldquo;not enough evidence&rdquo;</span>
              </div>
            </div>
          </div>

          {/* Right: Frosted Sonar Condensation Preview Card */}
          <div
            aria-hidden="true"
            className="hidden lg:block font-ui rounded-2xl bg-gradient-to-b from-white/85 to-cyan-50/70 border border-white/95 p-4 shadow-md shadow-teal-900/10 space-y-3 relative overflow-hidden"
          >
            {/* Moving sonar scanner beam */}
            {animateSonar && (
              <div className="sonar-scan-beam pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-transparent via-teal-400/20 to-cyan-400/30 border-b border-teal-400/45 z-20" />
            )}

            {/* Header bar */}
            <div className="relative z-10 flex items-center justify-between text-[10px] font-section uppercase tracking-wider text-[#335c81]">
              <span className="inline-flex items-center gap-1.5 font-bold text-teal-900">
                <span
                  className={`h-2 w-2 rounded-full bg-teal-500 ${
                    animateSonar ? 'animate-pulse' : ''
                  }`}
                />
                Sonar Signal Flow
              </span>
              <span className="font-code px-2 py-0.5 rounded-full bg-teal-100/80 text-teal-900 font-medium">
                149 → 8 groups
              </span>
            </div>

            {/* Noisy raw log lines collapsing */}
            <div className="relative z-10 space-y-1.5 font-code text-[10.5px]">
              <div
                className={`flex items-center justify-between rounded-lg bg-white/85 border border-slate-200/80 px-2.5 py-1.5 text-slate-600 ${
                  animateSonar ? 'hero-log-row-1' : ''
                }`}
              >
                <span className="truncate">POST /login · 502 Bad Gateway</span>
                <span className="shrink-0 ml-2 px-1.5 py-0.5 rounded bg-red-100 text-red-800 font-semibold">
                  ×65
                </span>
              </div>
              <div
                className={`flex items-center justify-between rounded-lg bg-white/85 border border-slate-200/80 px-2.5 py-1.5 text-slate-600 ${
                  animateSonar ? 'hero-log-row-2' : ''
                }`}
              >
                <span className="truncate">GET /catalog · 200 OK</span>
                <span className="shrink-0 ml-2 px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-semibold">
                  ×35
                </span>
              </div>
              <div
                className={`flex items-center justify-between rounded-lg bg-amber-50/90 border border-amber-200 px-2.5 py-1.5 text-amber-950 ${
                  animateSonar ? 'hero-log-row-3' : ''
                }`}
              >
                <span className="truncate">WARN fd usage 980/1024</span>
                <span className="shrink-0 ml-2 px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-950 font-semibold">
                  Pre-spike
                </span>
              </div>
            </div>

            {/* Subtle sonar divider with double ripple */}
            <div className="relative z-10 flex items-center gap-2 py-0.5">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent via-teal-400/60 to-transparent" />
              <div className="relative flex items-center justify-center h-6 w-6 rounded-full bg-teal-600 text-white shadow-xs">
                {animateSonar && (
                  <>
                    <span className="absolute inset-0 rounded-full border border-teal-500 sonar-ring" />
                    <span className="absolute inset-0 rounded-full border border-cyan-400 sonar-ring-delay" />
                  </>
                )}
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M8 3v10M4.5 9.5 8 13l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div className="h-px flex-1 bg-gradient-to-r from-transparent via-teal-400/60 to-transparent" />
            </div>

            {/* Extracted root cause card */}
            <div
              className={`relative z-10 rounded-xl bg-[#0b2545] text-white p-3 space-y-2 shadow-sm ${
                animateSonar ? 'hero-float-card' : ''
              }`}
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-code px-1.5 py-0.5 rounded bg-teal-400/20 text-teal-200 font-medium border border-teal-400/30">
                  E1 · E2 Verified
                </span>
                <span className="font-section text-cyan-200 font-semibold">95% confidence</span>
              </div>
              <p className="font-section text-xs font-semibold leading-snug text-white">
                Auth-service FD exhaustion (EMFILE) triggered 502 storm
              </p>
              <div className="relative h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div className="h-full w-[95%] rounded-full bg-gradient-to-r from-teal-400 to-cyan-300 relative overflow-hidden">
                  {animateSonar && (
                    <span className="bar-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
