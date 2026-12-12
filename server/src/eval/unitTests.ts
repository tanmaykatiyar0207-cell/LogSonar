import assert from 'node:assert/strict';
import { redactSecrets } from '../pipeline/redactor.js';
import { parseLogs } from '../pipeline/parser.js';
import { groupEvents, normalizeMessage } from '../pipeline/grouper.js';
import { condenseLogs } from '../pipeline/index.js';
import { validateAnalysisJson } from '../pipeline/llm.js';

// 1. Secret redaction tests (including @ inside DB password and preserving code expressions)
{
  const db = redactSecrets('postgres://appuser:P@ssw0rdSecret!@10.24.2.10:5432/ordersdb');
  assert.equal(db.text, 'postgres://appuser:[REDACTED]@10.24.2.10:5432/ordersdb');
  assert.equal(db.count, 1);

  const auth = redactSecrets('Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig');
  assert.equal(auth.text, 'Authorization: Bearer [REDACTED]');

  const codeLine = redactSecrets('    secret = os.environ["STRIPE_WEBHOOK_SECRET"]');
  assert.equal(codeLine.count, 0);
  assert.ok(codeLine.text.includes('STRIPE_WEBHOOK_SECRET'));
}

// 2. Parser tests: multiline Python traceback + unparsed line preservation + limits
{
  assert.throws(() => parseLogs('   \n  '), /empty/i);
  assert.throws(() => parseLogs('a'.repeat(2 * 1024 * 1024 + 1)), /limit/i);

  const sample = [
    '2026-11-18T14:00:00Z INFO api GET /health 200',
    'kernel: [12.34] Out of memory: Killed process 99 (worker)',
    '2026-11-18T14:00:05Z ERROR api Request failed status=500',
    'Traceback (most recent call last):',
    '  File "/app/main.py", line 10, in handle',
    '    return cfg["KEY"]',
    "KeyError: 'KEY'",
  ].join('\n');

  const parsed = parseLogs(sample);
  assert.equal(parsed.events.length, 3);
  assert.equal(parsed.unparsedLines, 1);
  assert.equal(parsed.events[1].level, 'CRITICAL');
  assert.equal(parsed.events[1].parsed, false);
  assert.ok(parsed.events[2].stackTrace?.includes("KeyError: 'KEY'"));
}

// 3. Grouper tests: masks dynamic IDs/IPs/durations while keeping HTTP status codes
{
  const t1 = normalizeMessage('client=10.24.1.10 "POST /api/login HTTP/1.1" 502 bytes=552 req_id=req-1a2b rt=0.004');
  const t2 = normalizeMessage('client=10.24.9.99 "POST /api/login HTTP/1.1" 502 bytes=610 req_id=req-9f8e rt=0.019');
  assert.equal(t1, t2);
  assert.ok(t1.includes('502'));

  const events = parseLogs(
    [
      '2026-11-18T14:00:00Z ERROR api "POST /api/login HTTP/1.1" 502 req_id=req-1',
      '2026-11-18T14:00:01Z ERROR api "POST /api/login HTTP/1.1" 502 req_id=req-2',
    ].join('\n')
  ).events;
  const grouped = groupEvents(events);
  assert.equal(grouped.uniqueClusters, 1);
  assert.equal(grouped.clusters[0].count, 2);
}

// 4. Ranker tests: preserves rare pre-spike WARN under tight token budget
{
  const lines: string[] = [];
  for (let i = 0; i < 30; i++) {
    lines.push(`2026-11-18T14:00:${String(i).padStart(2, '0')}Z INFO api GET /health status=200 duration_ms=${i + 1}`);
  }
  lines.push('2026-11-18T14:00:35Z WARN db-monitor Disk usage at 99% on /var/lib/pg');
  for (let i = 0; i < 25; i++) {
    lines.push(`2026-11-18T14:00:${String(36 + (i % 20)).padStart(2, '0')}Z ERROR api DB write failed status=500 req_id=req-${i}`);
  }
  const condensed = condenseLogs(lines.join('\n'), 300);
  assert.ok(condensed.stats.summaryEstimatedTokens <= 300);
  assert.ok(
    condensed.evidence.some((e) => e.isPreSpikeWarning && e.template.includes('Disk usage')),
    'Expected pre-spike rare warning to be preserved under tight token budget'
  );
}

// 5. LLM JSON & evidence ID validator tests
{
  const validIds = new Set(['E1', 'E2']);
  const badJson = JSON.stringify({
    insufficientEvidence: false,
    summary: 'Consistent with disk full.',
    timeline: [
      { timestamp: '2026-11-18T14:00:35Z', level: 'WARN', service: 'db', event: 'Disk 99%', evidenceId: 'E1' },
      { timestamp: '2026-11-18T14:00:36Z', level: 'ERROR', service: 'api', event: 'Hallucinated', evidenceId: 'E99' },
    ],
    hypotheses: [
      { title: 'Disk full', confidence: 90, reasoning: 'See E1', evidenceIds: ['E1', 'E99'] },
      { title: 'Unsupported guess', confidence: 40, reasoning: 'See E42', evidenceIds: ['E42'] },
    ],
    nextSteps: [{ action: 'Check df -h', reason: 'Verify disk', priority: 'high' }],
  });

  const validated = validateAnalysisJson(badJson, validIds);
  assert.equal(validated.analysis.timeline.length, 1);
  assert.equal(validated.analysis.hypotheses.length, 1);
  assert.deepEqual(validated.analysis.hypotheses[0].evidenceIds, ['E1']);
  assert.ok(validated.validationWarnings.length >= 3);
}

console.log('All offline pipeline unit tests passed!');
