import { PointerEvent, useEffect, useState } from 'react';
import { AnalyzeResponse, SampleLog } from './types.ts';
import { prefersReducedMotion, triggerWaterFeedback } from './utils/sensory.ts';
import { Header } from './components/Header.tsx';
import { LogInput } from './components/LogInput.tsx';
import { StatsBar } from './components/StatsBar.tsx';
import { Timeline } from './components/Timeline.tsx';
import { Hypotheses } from './components/Hypotheses.tsx';
import { NextSteps } from './components/NextSteps.tsx';

const AMBIENT_BUBBLES = [
  { left: '5%', size: 18, duration: '15s', delay: '0s' },
  { left: '14%', size: 11, duration: '19s', delay: '2.5s' },
  { left: '24%', size: 26, duration: '17s', delay: '5s' },
  { left: '35%', size: 14, duration: '14s', delay: '1s' },
  { left: '47%', size: 20, duration: '21s', delay: '6.5s' },
  { left: '58%', size: 12, duration: '16s', delay: '3.2s' },
  { left: '69%', size: 30, duration: '22s', delay: '0.8s' },
  { left: '79%', size: 15, duration: '15s', delay: '4.4s' },
  { left: '88%', size: 22, duration: '18s', delay: '2s' },
  { left: '95%', size: 10, duration: '13s', delay: '7s' },
];

export default function App() {
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  const [effectsEnabled, setEffectsEnabled] = useState(() => !prefersReducedMotion());
  const [samples, setSamples] = useState<SampleLog[]>([]);
  const [logText, setLogText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) setEffectsEnabled(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    fetch('/api/samples')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: { samples?: SampleLog[] }) => {
        if (Array.isArray(data.samples)) {
          setSamples(data.samples);
        }
      })
      .catch(() => {
        // Non-blocking: user can still paste or upload logs
      });
  }, []);

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement | null;
    const isInteractive = Boolean(target?.closest('button, input, textarea, label, a'));
    // Spawn water ripple & bubbles anywhere on click; play droplet audio/haptics on interactive controls
    triggerWaterFeedback(e.clientX, e.clientY, effectsEnabled, isInteractive);
  }

  async function handleAnalyze() {
    setError(null);
    setLoading(true);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ logText }),
      });

      const payload = (await response.json()) as AnalyzeResponse & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || `Request failed with status ${response.status}`);
      }

      setResult(payload);
      setSelectedEvidenceId(payload.evidence[0]?.evidenceId ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze logs.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div onPointerDown={handlePointerDown} className="relative min-h-screen overflow-x-hidden pb-12">
      {/* Sunlit underwater caustic rays + ambient rising bubbles */}
      {effectsEnabled && !reducedMotion && (
        <>
          <div aria-hidden="true" className="water-caustics" />
          <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
            {AMBIENT_BUBBLES.map((b, i) => (
              <span
                key={i}
                className="ambient-bubble"
                style={{
                  left: b.left,
                  width: `${b.size}px`,
                  height: `${b.size}px`,
                  animationDuration: b.duration,
                  animationDelay: b.delay,
                }}
              />
            ))}
          </div>
        </>
      )}

      {/* Ephemeral click ripples and micro-bubbles */}
      <div id="water-fx-layer" aria-hidden="true" className="fixed inset-0 pointer-events-none z-50" />

      <main className="relative z-10 max-w-5xl mx-auto px-4 py-7 sm:px-6 space-y-5">
        <Header
          effectsEnabled={effectsEnabled}
          reducedMotion={reducedMotion}
          onToggleEffects={() => setEffectsEnabled((prev) => !prev)}
        />

        <LogInput
          logText={logText}
          samples={samples}
          loading={loading}
          onChangeText={(text) => {
            setLogText(text);
            setError(null);
          }}
          onClientError={(msg) => setError(msg)}
          onAnalyze={handleAnalyze}
        />

        {error && (
          <div
            role="alert"
            className="frosted-panel rounded-2xl border-red-300 bg-red-50/85 px-5 py-3.5 flex items-center justify-between gap-3 text-sm text-red-900"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="cursor-pointer text-xs font-semibold px-2.5 py-1 rounded-lg bg-white border border-red-200 hover:bg-red-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading && (
          <div className="frosted-panel rounded-2xl p-6 flex items-center gap-4 text-sm text-[#0b2545]">
            <div className="h-5 w-5 rounded-full border-2 border-teal-600 border-t-transparent animate-spin shrink-0" />
            <div>
              <p className="font-semibold">Condensing logs &amp; pinging Gemini...</p>
              <p className="text-xs text-[#335c81]">
                Parsing tracebacks, redacting secrets, grouping templates, and validating evidence IDs.
              </p>
            </div>
          </div>
        )}

        {result && !loading && (
          <div className="space-y-5">
            {result.validationWarnings.length > 0 && (
              <div className="frosted-panel rounded-2xl border-amber-300 bg-amber-50/85 px-5 py-3 text-xs text-amber-950 space-y-1">
                <p className="font-semibold">Evidence Validation Notices:</p>
                <ul className="list-disc pl-5">
                  {result.validationWarnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <StatsBar stats={result.stats} />

            <Timeline
              items={result.analysis.timeline}
              selectedEvidenceId={selectedEvidenceId}
              onSelectEvidence={setSelectedEvidenceId}
            />

            <Hypotheses
              insufficientEvidence={result.analysis.insufficientEvidence}
              summary={result.analysis.summary}
              hypotheses={result.analysis.hypotheses}
              evidence={result.evidence}
              selectedEvidenceId={selectedEvidenceId}
              onSelectEvidence={setSelectedEvidenceId}
            />

            <NextSteps steps={result.analysis.nextSteps} />
          </div>
        )}
      </main>
    </div>
  );
}
