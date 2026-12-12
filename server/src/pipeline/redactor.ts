export interface RedactionOutcome {
  text: string;
  count: number;
}

const REDACTION_RULES: Array<{ name: string; regex: RegExp; replacement: string }> = [
  // Bearer / Basic auth headers
  {
    name: 'bearer-token',
    regex: /\b(Bearer)\s+[A-Za-z0-9\-._~+/]+=*/gi,
    replacement: '$1 [REDACTED]',
  },
  {
    name: 'basic-auth',
    regex: /\b(Basic)\s+[A-Za-z0-9+/=]{6,}/gi,
    replacement: '$1 [REDACTED]',
  },
  // URL credentials like postgres://user:pass@host:5432/db (supports @ inside password)
  {
    name: 'url-credentials',
    regex: /\b([a-z][a-z0-9+.-]*:\/\/[^:\s/@]+):(\S+)@([A-Za-z0-9._-]+(?::\d+)?)/gi,
    replacement: '$1:[REDACTED]@$3',
  },
  // Key-value secrets (password=..., api_key: "...", token=...)
  {
    name: 'kv-secret',
    regex:
      /\b(password|passwd|pwd|secret|client_secret|api_key|apikey|access_token|refresh_token|auth_token|token)(\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s,;]+)/gi,
    replacement: '$1$2[REDACTED]',
  },
  // Recognizable API key prefixes (Stripe, Google AI, GitHub, AWS)
  {
    name: 'prefixed-key',
    regex: /\b(?:sk_live_|sk_test_|pk_live_|AIza|ghp_|AKIA)[A-Za-z0-9_-]{8,}\b/g,
    replacement: '[REDACTED_KEY]',
  },
];

/**
 * Masks passwords, auth headers, database URI passwords, and API keys
 * before any log text is grouped or sent to the LLM.
 */
export function redactSecrets(input: string): RedactionOutcome {
  let text = input;
  let count = 0;

  for (const rule of REDACTION_RULES) {
    text = text.replace(rule.regex, (...args) => {
      const fullMatch = args[0] as string;
      const groups = args.slice(1, -2) as string[];

      // Skip code expressions (like `secret = os.environ[...]`) or already-redacted values
      if (rule.name === 'kv-secret') {
        const value = (groups[2] ?? '').trim();
        if (/^(?:\[REDACTED|os\.|env\.|process\.|settings\.|config\.|self\.|None$|null$|true$|false$)/i.test(value)) {
          return fullMatch;
        }
      }

      count += 1;
      let out = rule.replacement;
      groups.forEach((group, idx) => {
        out = out.replace(`$${idx + 1}`, group ?? '');
      });
      return out || fullMatch;
    });
  }

  return { text, count };
}
