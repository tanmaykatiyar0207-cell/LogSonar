import { GroupResult, LogCluster, LogEvent } from '../types.js';

/**
 * Normalizes a log message into a stable template by masking dynamic values
 * (UUIDs, IPs, request/user/order IDs, query values, numbers, floats)
 * while intentionally preserving HTTP status codes (e.g. 200, 404, 502, 504).
 */
export function normalizeMessage(message: string): string {
  let text = message;

  // 1. Mask embedded ISO timestamps (e.g. notAfter=2026-11-18T14:00:42Z)
  text = text.replace(
    /\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?\b/g,
    '<TIMESTAMP>'
  );

  // 2. Mask UUIDs
  text = text.replace(
    /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi,
    '<UUID>'
  );

  // 3. Mask hex memory addresses (e.g. 0x7f8a1234)
  text = text.replace(/\b0x[0-9a-f]+\b/gi, '<HEX>');

  // 4. Mask IPv4 addresses (with optional :port)
  text = text.replace(/\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/g, '<IP>');

  // 5. Mask query parameter values (e.g. ?q=shoes_12&page=4 -> ?q=<VAL>&page=<VAL>)
  text = text.replace(/([?&][A-Za-z0-9_.-]+)=([^&\s"]+)/g, '$1=<VAL>');

  // 6. Mask common prefixed dynamic IDs and numeric key suffixes (e.g. promo_banner_2 -> promo_banner_<N>)
  text = text.replace(
    /\b(req|ord|user|u|sess|sid|sku|tx|job|pod|trace)[-_]([A-Za-z0-9-]+)\b/gi,
    (match, prefix: string, suffix: string) => {
      // Keep pod/service words without digits (e.g. "user-agent"), mask IDs with digits or hex
      if (!/\d/.test(suffix)) return match;
      return `${prefix}-<ID>`;
    }
  );
  text = text.replace(/([A-Za-z])_(\d+)\b/g, '$1_<N>');

  // 7. Mask decimal numbers (e.g. rt=0.018, 95.7%, 18492.411)
  text = text.replace(/\b\d+\.\d+\b/g, '<NUM>');

  // 8. Mask remaining standalone integers EXCEPT HTTP status codes
  text = text.replace(/\b\d+\b/g, (numStr, offset: number, full: string) => {
    const num = Number(numStr);
    const before = full.slice(Math.max(0, offset - 30), offset);

    // Keep HTTP status codes like `status=502`, `"GET /... HTTP/1.1" 502`, `returned 500`, `GET /health 200`
    if (
      num >= 100 &&
      num <= 599 &&
      /(?:status[=:\s]+|returned\s+|HTTP\/(?:\d\.\d|<NUM>)"\s+|(?:GET|POST|PUT|PATCH|DELETE)\s+\/\S*\s+)$/i.test(
        before
      )
    ) {
      return numStr;
    }

    return '<N>';
  });

  return text;
}

function formatExampleLine(event: LogEvent): string {
  const ts = event.timestamp ?? `line:${event.lineNumber}`;
  return `${ts} ${event.level} ${event.service} ${event.message}`;
}

/**
 * Groups parsed LogEvents that share the same level, service, normalized template,
 * and stack trace signature into deduplicated clusters.
 */
export function groupEvents(events: LogEvent[]): GroupResult {
  const clusterMap = new Map<string, LogCluster>();

  for (const event of events) {
    const template = normalizeMessage(event.message);
    const normalizedTrace = event.stackTrace ? normalizeMessage(event.stackTrace) : '';
    const clusterKey = `${event.level}|${event.service}|${template}|${normalizedTrace}`;

    const existing = clusterMap.get(clusterKey);
    if (!existing) {
      clusterMap.set(clusterKey, {
        clusterKey,
        level: event.level,
        service: event.service,
        template,
        count: 1,
        firstSeen: event.timestamp,
        lastSeen: event.timestamp,
        firstSeenMs: event.timestampMs,
        lastSeenMs: event.timestampMs,
        firstLineNumber: event.lineNumber,
        lastLineNumber: event.endLineNumber,
        exampleLine: formatExampleLine(event),
        stackTrace: event.stackTrace,
      });
      continue;
    }

    existing.count += 1;
    existing.lastLineNumber = Math.max(existing.lastLineNumber, event.endLineNumber);

    if (event.timestampMs !== null) {
      if (existing.firstSeenMs === null || event.timestampMs < existing.firstSeenMs) {
        existing.firstSeenMs = event.timestampMs;
        existing.firstSeen = event.timestamp;
      }
      if (existing.lastSeenMs === null || event.timestampMs > existing.lastSeenMs) {
        existing.lastSeenMs = event.timestampMs;
        existing.lastSeen = event.timestamp;
      }
    }
  }

  const clusters = Array.from(clusterMap.values());
  return {
    clusters,
    totalEvents: events.length,
    uniqueClusters: clusters.length,
  };
}
