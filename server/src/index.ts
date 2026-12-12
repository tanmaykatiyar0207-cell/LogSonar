import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { condenseLogs } from './pipeline/index.js';
import { analyzeWithGemini } from './pipeline/llm.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const DATA_DIR = fs.existsSync(path.resolve(__dirname, 'data/samples'))
  ? path.resolve(__dirname, 'data')
  : path.resolve(__dirname, '../src/data');
const SAMPLES_DIR = path.join(DATA_DIR, 'samples');
const CLIENT_DIST_DIR = path.resolve(__dirname, '../../client/dist');

app.use(cors());
app.use(express.json({ limit: '2.5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'LogSonar',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
  });
});

app.get('/api/samples', (_req, res) => {
  try {
    const files = fs.readdirSync(SAMPLES_DIR).filter((f) => f.endsWith('.log')).sort();
    const samples = files.map((filename) => {
      const id = filename.replace(/\.log$/, '');
      const name = id
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
      const content = fs.readFileSync(path.join(SAMPLES_DIR, filename), 'utf8');
      return { id, name, filename, content };
    });
    res.json({ samples });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load sample logs.',
    });
  }
});

app.post('/api/analyze', async (req, res) => {
  try {
    const logText = typeof req.body?.logText === 'string' ? req.body.logText : '';
    const condensed = condenseLogs(logText);
    const { analysis, validationWarnings } = await analyzeWithGemini(condensed);

    res.json({
      stats: condensed.stats,
      evidence: condensed.evidence,
      analysis,
      validationWarnings,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Analysis failed.';
    const isClientError =
      message.includes('empty') || message.includes('exceeds the');
    res.status(isClientError ? 400 : 500).json({ error: message });
  }
});

// Serve the built Vite frontend in production (single-service deployment)
if (fs.existsSync(path.join(CLIENT_DIST_DIR, 'index.html'))) {
  app.use(express.static(CLIENT_DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(CLIENT_DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`LogSonar server listening on http://localhost:${PORT}`);
});
