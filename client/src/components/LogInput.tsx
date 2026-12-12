import { ChangeEvent, useRef } from 'react';
import { SampleLog } from '../types.ts';

const MAX_BYTES = 2 * 1024 * 1024;

interface LogInputProps {
  logText: string;
  samples: SampleLog[];
  loading: boolean;
  onChangeText: (text: string) => void;
  onClientError: (message: string) => void;
  onAnalyze: () => void;
}

export function LogInput({
  logText,
  samples,
  loading,
  onChangeText,
  onClientError,
  onAnalyze,
}: LogInputProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const lineCount = logText ? logText.split(/\r?\n/).filter((l) => l.trim().length > 0).length : 0;
  const byteSize = new Blob([logText]).size;
  const kbDisplay = (byteSize / 1024).toFixed(1);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!/\.(log|txt)$/i.test(file.name)) {
      onClientError('Please upload a .log or .txt file.');
      return;
    }

    if (file.size > MAX_BYTES) {
      onClientError(`File "${file.name}" exceeds the 2.0 MB limit.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      onChangeText(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      onClientError(`Could not read "${file.name}".`);
    };
    reader.readAsText(file);
  }

  return (
    <section className="frosted-panel font-ui rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-section text-xl font-bold tracking-tight text-[#0b2545]">
            1. Incident Logs
          </h2>
          <p className="text-sm text-[#335c81]">
            Paste raw logs, upload a <code className="font-code text-xs">.log</code>/
            <code className="font-code text-xs">.txt</code> file (max 2 MB), or load a sample incident.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {samples.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={loading}
              onClick={() => onChangeText(sample.content)}
              className="cursor-pointer font-section text-xs font-semibold px-3.5 py-1.5 rounded-lg bg-teal-50/90 text-teal-900 border border-teal-200 hover:bg-teal-100 disabled:opacity-50 transition"
            >
              Sample: {sample.name}
            </button>
          ))}
        </div>
      </div>

      <textarea
        value={logText}
        onChange={(e) => onChangeText(e.target.value)}
        placeholder="Paste nginx logs, Python tracebacks, or database timeout logs here..."
        rows={9}
        spellCheck={false}
        className="font-code w-full rounded-xl border border-teal-200 bg-white/90 px-4 py-3 text-[13px] leading-relaxed text-[#0b2545] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileRef}
            type="file"
            accept=".log,.txt,text/plain"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => fileRef.current?.click()}
            className="cursor-pointer font-section inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold bg-white text-[#0b2545] border border-teal-300 hover:bg-teal-50 disabled:opacity-50 transition"
          >
            Upload .log / .txt
          </button>

          {logText && (
            <button
              type="button"
              disabled={loading}
              onClick={() => onChangeText('')}
              className="cursor-pointer font-section rounded-lg px-3 py-2 text-xs font-semibold text-[#335c81] hover:bg-white/70 disabled:opacity-50 transition"
            >
              Clear
            </button>
          )}

          <span className="font-code text-xs text-[#335c81] ml-1">
            {lineCount.toLocaleString()} lines · {kbDisplay} KB / 2048 KB
          </span>
        </div>

        <button
          type="button"
          disabled={loading || !logText.trim()}
          onClick={onAnalyze}
          className="cursor-pointer font-section inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-md shadow-teal-600/20 hover:from-teal-700 hover:to-cyan-700 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 transition"
        >
          {loading ? 'Analyzing Sonar Signal...' : 'Analyze Logs'}
        </button>
      </div>
    </section>
  );
}
