import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { condenseLogs } from '../pipeline/index.js';
import { analyzeLastNLinesBaseline, analyzeWithGemini } from '../pipeline/llm.js';
import { AnalysisOutput } from '../types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const DATA_DIR = fs.existsSync(path.resolve(__dirname, '../data/incidents/manifest.json'))
  ? path.resolve(__dirname, '../data')
  : path.resolve(__dirname, '../../src/data');

interface IncidentMeta {
  id: string;
  split: 'dev' | 'unseen';
  file: string;
  title: string;
  expectedRootCause: string;
  requiredKeywords: string[];
  insufficientEvidenceExpected: boolean;
}

function matchesExpectedCause(
  analysis: AnalysisOutput,
  incident: IncidentMeta,
  maxRank: number
): { hit: boolean; matchedKeywords: string[] } {
  if (incident.insufficientEvidenceExpected) {
    return {
      hit: analysis.insufficientEvidence === true,
      matchedKeywords: analysis.insufficientEvidence ? ['insufficientEvidence=true'] : [],
    };
  }

  if (analysis.insufficientEvidence || analysis.hypotheses.length === 0) {
    return { hit: false, matchedKeywords: [] };
  }

  const needed = Math.max(1, Math.ceil(incident.requiredKeywords.length * 0.5));
  const candidates = analysis.hypotheses.slice(0, maxRank);

  let bestMatched: string[] = [];
  for (const hyp of candidates) {
    const haystack = `${hyp.title} ${hyp.reasoning}`.toLowerCase();
    const matched = incident.requiredKeywords.filter((kw) =>
      haystack.includes(kw.toLowerCase())
    );
    if (matched.length > bestMatched.length) {
      bestMatched = matched;
    }
    if (matched.length >= needed) {
      return { hit: true, matchedKeywords: matched };
    }
  }

  return { hit: false, matchedKeywords: bestMatched };
}

async function runEvaluation() {
  const manifestPath = path.join(DATA_DIR, 'incidents', 'manifest.json');
  const incidents = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as IncidentMeta[];

  const LAST_N = 35;
  console.log(`Evaluating LogSonar vs Last-${LAST_N}-Lines baseline across ${incidents.length} incidents...\n`);

  const rows: Array<{
    id: string;
    split: 'dev' | 'unseen';
    rawTokens: number;
    summaryTokens: number;
    reductionPct: number;
    sonarTop1: boolean;
    sonarTop3: boolean;
    sonarTitle: string;
    baselineTokens: number;
    baselineTop1: boolean;
    baselineTop3: boolean;
    baselineTitle: string;
  }> = [];

  for (const inc of incidents) {
    const logPath = path.join(DATA_DIR, 'incidents', inc.file);
    const rawText = fs.readFileSync(logPath, 'utf8');

    // Note: Only rawText is passed to the pipeline and LLM; manifest answers stay strictly local.
    const condensed = condenseLogs(rawText);
    const sonarRes = await analyzeWithGemini(condensed);
    const baselineRes = await analyzeLastNLinesBaseline(rawText, LAST_N);

    const sTop1 = matchesExpectedCause(sonarRes.analysis, inc, 1);
    const sTop3 = matchesExpectedCause(sonarRes.analysis, inc, 3);
    const bTop1 = matchesExpectedCause(baselineRes.analysis, inc, 1);
    const bTop3 = matchesExpectedCause(baselineRes.analysis, inc, 3);

    const sonarTitle = sonarRes.analysis.insufficientEvidence
      ? '[NOT ENOUGH EVIDENCE]'
      : sonarRes.analysis.hypotheses[0]?.title ?? '[NONE]';
    const baselineTitle = baselineRes.analysis.insufficientEvidence
      ? '[NOT ENOUGH EVIDENCE]'
      : baselineRes.analysis.hypotheses[0]?.title ?? '[NONE]';

    rows.push({
      id: inc.id,
      split: inc.split,
      rawTokens: condensed.stats.rawEstimatedTokens,
      summaryTokens: condensed.stats.summaryEstimatedTokens,
      reductionPct: condensed.stats.tokenReductionPercent,
      sonarTop1: sTop1.hit,
      sonarTop3: sTop3.hit,
      sonarTitle,
      baselineTokens: baselineRes.baselineTokens,
      baselineTop1: bTop1.hit,
      baselineTop3: bTop3.hit,
      baselineTitle,
    });

    console.log(
      `[${inc.split.toUpperCase()}] ${inc.id} | tokens: ${condensed.stats.rawEstimatedTokens} -> ${condensed.stats.summaryEstimatedTokens} (-${condensed.stats.tokenReductionPercent}%) | ` +
        `LogSonar: T1=${sTop1.hit ? 'PASS' : 'FAIL'} T3=${sTop3.hit ? 'PASS' : 'FAIL'} (${sonarTitle}) | ` +
        `Last-${LAST_N} (${baselineRes.baselineTokens} tok): T1=${bTop1.hit ? 'PASS' : 'FAIL'} T3=${bTop3.hit ? 'PASS' : 'FAIL'} (${baselineTitle})`
    );
  }

  const summarize = (subset: typeof rows, label: string) => {
    const n = subset.length;
    const avgReduction = (subset.reduce((a, r) => a + r.reductionPct, 0) / n).toFixed(1);
    const totalRaw = subset.reduce((a, r) => a + r.rawTokens, 0);
    const totalSum = subset.reduce((a, r) => a + r.summaryTokens, 0);
    const totalBase = subset.reduce((a, r) => a + r.baselineTokens, 0);
    const s1 = subset.filter((r) => r.sonarTop1).length;
    const s3 = subset.filter((r) => r.sonarTop3).length;
    const b1 = subset.filter((r) => r.baselineTop1).length;
    const b3 = subset.filter((r) => r.baselineTop3).length;

    console.log(`\n=== ${label} (n=${n}) ===`);
    console.log(`Raw tokens total: ${totalRaw} | LogSonar summary total: ${totalSum} (avg ${avgReduction}% reduction) | Last-${LAST_N} total: ${totalBase}`);
    console.log(`LogSonar Accuracy:      Top-1 = ${s1}/${n} (${((s1 / n) * 100).toFixed(0)}%) | Top-3 = ${s3}/${n} (${((s3 / n) * 100).toFixed(0)}%)`);
    console.log(`Last-${LAST_N} Baseline:    Top-1 = ${b1}/${n} (${((b1 / n) * 100).toFixed(0)}%) | Top-3 = ${b3}/${n} (${((b3 / n) * 100).toFixed(0)}%)`);
  };

  summarize(rows.filter((r) => r.split === 'dev'), 'DEV SPLIT');
  summarize(rows.filter((r) => r.split === 'unseen'), 'UNSEEN HELD-OUT SPLIT');
  summarize(rows, 'ALL INCIDENTS');
}

runEvaluation().catch((err) => {
  console.error('Evaluation failed:', err);
  process.exit(1);
});
