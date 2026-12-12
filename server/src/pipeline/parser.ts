import { LogEvent, LogLevel, MAX_LOG_BYTES, MAX_LOG_LINES, ParseResult } from '../types.js';
import { redactSecrets } from './redactor.js';

const MONTHS: Record<string, string> = {
  Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
  Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
};

function normalizeLevel(raw: string): LogLevel {
  const upper = raw.toUpperCase();
  if (upper === 'CRITICAL' || upper === 'FATAL' || upper === 'PANIC' || upper === 'EMERG') {
    return 'CRITICAL';
  }
  if (upper === 'ERROR' || upper === 'ERR') return 'ERROR';
  if (upper === 'WARN' || upper === 'WARNING') return 'WARN';
  if (upper === 'INFO' || upper === 'NOTICE') return 'INFO';
  if (upper === 'DEBUG' || upper === 'TRACE') return 'DEBUG';
  return 'UNKNOWN';
}

function parseIsoTimestamp(raw: string): { iso: string; ms: number } | null {
  const normalized = raw.replace(',', '.').replace(' ', 'T');
  const ms = Date.parse(normalized);
  if (Number.isNaN(ms)) return null;
  return { iso: new Date(ms).toISOString().replace('.000Z', 'Z'), ms };
}

function parseNginxTimestamp(raw: string): { iso: string; ms: number } | null {
  // Format: 18/Nov/2026:14:01:20 +0000
  const m = raw.match(/^(\d{2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}:\d{2}:\d{2})\s+([+-]\d{4})$/);
  if (!m) return null;
  const month = MONTHS[m[2]];
  if (!month) return null;
  const tz = `${m[5].slice(0, 3)}:${m[5].slice(3)}`;
  const isoCandidate = `${m[3]}-${month}-${m[1]}T${m[4]}${tz}`;
  const ms = Date.parse(isoCandidate);
  if (Number.isNaN(ms)) return null;
  return { iso: new Date(ms).toISOString().replace('.000Z', 'Z'), ms };
}

function parseNginxErrorTimestamp(raw: string): { iso: string; ms: number } | null {
  // Format: 2026/11/18 14:01:20
  const isoCandidate = raw.replace(/\//g, '-').replace(' ', 'T') + 'Z';
  const ms = Date.parse(isoCandidate);
  if (Number.isNaN(ms)) return null;
  return { iso: new Date(ms).toISOString().replace('.000Z', 'Z'), ms };
}

function inferLevelFromText(text: string): LogLevel {
  if (/\b(panic|fatal|out of memory|sigkill|killed process)\b/i.test(text)) return 'CRITICAL';
  if (/\b(error|exception|failed|traceback|timeout)\b/i.test(text)) return 'ERROR';
  if (/\b(warn|warning|deprecated|retry)\b/i.test(text)) return 'WARN';
  return 'UNKNOWN';
}

function isTracebackStart(line: string): boolean {
  return /^Traceback \(most recent call last\):/.test(line.trim());
}

function isContinuationLine(line: string): boolean {
  return /^\s+/.test(line);
}

function isPythonExceptionTail(line: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_.]*(?:Error|Exception|Exit|Interrupt|Warning)(?::.*)?$/.test(
    line.trim()
  );
}

function parseSingleLine(line: string, lineNumber: number): LogEvent {
  // 1. Standard timestamp + level + service + message
  // e.g. 2026-11-18T14:01:12Z WARN auth-service [pid=412] ...
  const stdMatch = line.match(
    /^\[?(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\]?\s+\[?(CRITICAL|FATAL|PANIC|ERROR|ERR|WARN|WARNING|INFO|DEBUG|TRACE)\]?\s+([A-Za-z0-9_.-]+)[:\s]+(.+)$/i
  );
  if (stdMatch) {
    const ts = parseIsoTimestamp(stdMatch[1]);
    return {
      lineNumber,
      endLineNumber: lineNumber,
      timestamp: ts?.iso ?? null,
      timestampMs: ts?.ms ?? null,
      level: normalizeLevel(stdMatch[2]),
      service: stdMatch[3],
      message: stdMatch[4].trim(),
      parsed: true,
    };
  }

  // 2. Nginx access log
  // e.g. 10.24.1.10 - - [18/Nov/2026:14:01:20 +0000] "POST /api/v1/login HTTP/1.1" 502 552 "-" "Mozilla/5.0" ...
  const nginxAccess = line.match(
    /^(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"([^"]+)"\s+(\d{3})\s+(\d+)(.*)$/
  );
  if (nginxAccess) {
    const ts = parseNginxTimestamp(nginxAccess[2]);
    const status = Number(nginxAccess[4]);
    const level: LogLevel = status >= 500 ? 'ERROR' : status >= 400 ? 'WARN' : 'INFO';
    const extra = nginxAccess[6].trim();
    return {
      lineNumber,
      endLineNumber: lineNumber,
      timestamp: ts?.iso ?? null,
      timestampMs: ts?.ms ?? null,
      level,
      service: 'nginx',
      message: `client=${nginxAccess[1]} "${nginxAccess[3]}" status=${status} bytes=${nginxAccess[5]}${extra ? ' ' + extra : ''}`,
      parsed: true,
    };
  }

  // 3. Nginx error log (YYYY/MM/DD HH:MM:SS [error] ...)
  const nginxErr = line.match(
    /^(\d{4}\/\d{2}\/\d{2}\s+\d{2}:\d{2}:\d{2})\s+\[(emerg|alert|crit|error|warn|notice|info|debug)\]\s+(.+)$/i
  );
  if (nginxErr) {
    const ts = parseNginxErrorTimestamp(nginxErr[1]);
    return {
      lineNumber,
      endLineNumber: lineNumber,
      timestamp: ts?.iso ?? null,
      timestampMs: ts?.ms ?? null,
      level: normalizeLevel(nginxErr[2]),
      service: 'nginx',
      message: nginxErr[3].trim(),
      parsed: true,
    };
  }

  // 4. Fallback: never drop unparsed lines silently
  const kernelPrefix = line.match(/^([a-zA-Z0-9_-]+):\s+(.+)$/);
  return {
    lineNumber,
    endLineNumber: lineNumber,
    timestamp: null,
    timestampMs: null,
    level: inferLevelFromText(line),
    service: kernelPrefix ? kernelPrefix[1] : 'raw',
    message: kernelPrefix ? kernelPrefix[2].trim() : line.trim(),
    parsed: false,
  };
}

/**
 * Validates size limits, redacts secrets, parses timestamps/levels/services,
 * keeps multiline tracebacks attached to their parent event, and preserves unparsed lines.
 */
export function parseLogs(rawText: string): ParseResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Log input is empty. Paste log text or upload a .log/.txt file.');
  }

  const byteLength = Buffer.byteLength(rawText, 'utf8');
  if (byteLength > MAX_LOG_BYTES) {
    throw new Error(
      `Log input exceeds the ${(MAX_LOG_BYTES / (1024 * 1024)).toFixed(1)} MB limit (${byteLength} bytes).`
    );
  }

  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  if (lines.length > MAX_LOG_LINES) {
    throw new Error(
      `Log input exceeds the ${MAX_LOG_LINES.toLocaleString()} line limit (${lines.length.toLocaleString()} lines).`
    );
  }

  const events: LogEvent[] = [];
  let nonEmptyLines = 0;
  let unparsedLines = 0;
  let redactionsApplied = 0;
  let insidePythonTraceback = false;

  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    const rawLine = lines[i];
    if (!rawLine.trim()) continue;
    nonEmptyLines += 1;

    const redacted = redactSecrets(rawLine);
    redactionsApplied += redacted.count;
    const cleanLine = redacted.text;

    const currentEvent = events[events.length - 1];

    // Start of a Python traceback block attaches to the preceding event (or creates one)
    if (isTracebackStart(cleanLine)) {
      insidePythonTraceback = true;
      if (currentEvent) {
        currentEvent.stackTrace = currentEvent.stackTrace
          ? `${currentEvent.stackTrace}\n${cleanLine}`
          : cleanLine;
        currentEvent.endLineNumber = lineNumber;
      } else {
        events.push({
          lineNumber,
          endLineNumber: lineNumber,
          timestamp: null,
          timestampMs: null,
          level: 'ERROR',
          service: 'python',
          message: 'Unhandled Python traceback',
          stackTrace: cleanLine,
          parsed: true,
        });
      }
      continue;
    }

    // Continuation lines inside a traceback or indented stack frames (e.g. Java/JS/Python)
    if (insidePythonTraceback && currentEvent) {
      if (isContinuationLine(cleanLine) || /^During handling of|^The above exception/.test(cleanLine.trim())) {
        currentEvent.stackTrace = `${currentEvent.stackTrace}\n${cleanLine}`;
        currentEvent.endLineNumber = lineNumber;
        continue;
      }
      if (isPythonExceptionTail(cleanLine)) {
        currentEvent.stackTrace = `${currentEvent.stackTrace}\n${cleanLine}`;
        currentEvent.endLineNumber = lineNumber;
        insidePythonTraceback = false;
        continue;
      }
      // If a non-indented line isn't an exception tail, check if it's a new log event
      insidePythonTraceback = false;
      if (!parseSingleLine(cleanLine, lineNumber).parsed) {
        currentEvent.stackTrace = `${currentEvent.stackTrace}\n${cleanLine}`;
        currentEvent.endLineNumber = lineNumber;
        continue;
      }
    }

    if (isContinuationLine(cleanLine) && currentEvent) {
      currentEvent.stackTrace = currentEvent.stackTrace
        ? `${currentEvent.stackTrace}\n${cleanLine}`
        : cleanLine;
      currentEvent.endLineNumber = lineNumber;
      continue;
    }

    insidePythonTraceback = false;
    const event = parseSingleLine(cleanLine, lineNumber);
    if (!event.parsed) unparsedLines += 1;
    events.push(event);
  }

  return {
    events,
    totalLines: lines.length,
    nonEmptyLines,
    unparsedLines,
    redactionsApplied,
  };
}
