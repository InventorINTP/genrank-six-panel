#!/usr/bin/env node
/**
 * AI 스무고개 — 로컬 / 일반 Node 호스트용 서버 (의존성 0개, Node 18+)
 *
 *   node server.mjs
 *
 * 역할
 *  - public/ 정적 파일 제공
 *  - `/`, `/card`, `/q/<slug>`, `/ai/<slug>`, `/c/<key>` 페이지를 lib/pages.mjs의 handlePageRequest로 서버 렌더
 *  - /api/* 요청을 lib/genrank.mjs의 handleApiRequest로 넘김 (GenRank.com API 키는 서버에만)
 *
 * 환경변수 (.env 파일도 읽습니다)
 *  - GENRANK_API_KEY : GenRank.com API 키 (grk_...). 없으면 미리보기(스냅샷) 모드로 동작
 *  - DEMO_MODE=1     : 키가 있어도 미리보기 스냅샷으로 강제
 *  - PORT            : 기본 8787
 */

import http from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApiRequest } from './lib/genrank.mjs';
import { handlePageRequest } from './lib/pages.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');

/* .env 파일이 있으면 조용히 읽어 process.env에 채웁니다 (이미 있는 값은 그대로). */
async function loadDotEnv() {
  try {
    const text = await readFile(path.join(__dirname, '.env'), 'utf8');
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch (err) {
    if (err?.code !== 'ENOENT') console.warn(`[ai-interview] .env를 읽지 못했어요: ${err.message}`);
  }
}

await loadDotEnv();

const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'content-security-policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { ...SECURITY_HEADERS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(text);
}

function serverEnv() {
  return { GENRANK_API_KEY: process.env.GENRANK_API_KEY || '', DEMO_MODE: process.env.DEMO_MODE || '' };
}

async function relayResponse(req, res, response) {
  const buf = Buffer.from(await response.arrayBuffer());
  const headers = { ...SECURITY_HEADERS };
  response.headers.forEach((value, key) => {
    headers[key] = value;
  });
  res.writeHead(response.status, headers);
  res.end(req.method === 'HEAD' ? undefined : buf);
}

async function handleApi(req, res, url) {
  const request = new Request(url.toString(), { method: req.method, headers: {} });
  try {
    const response = await handleApiRequest(request, serverEnv());
    await relayResponse(req, res, response);
  } catch (err) {
    console.error('[ai-interview] api handler error:', err?.message || err);
    sendJson(res, 500, { ok: false, error: '서버에서 문제가 생겼어요.', code: 'INTERNAL' });
  }
}

async function handlePage(req, res, url) {
  const request = new Request(url.toString(), { method: req.method, headers: {} });
  try {
    const response = await handlePageRequest(request, serverEnv());
    await relayResponse(req, res, response);
  } catch (err) {
    console.error('[ai-interview] page handler error:', err?.message || err);
    sendJson(res, 500, { ok: false, error: '서버에서 문제가 생겼어요.', code: 'INTERNAL' });
  }
}

async function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { ...SECURITY_HEADERS, 'content-type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { ...SECURITY_HEADERS, 'content-type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  let rel = decoded === '/' ? '/index.html' : decoded;
  if (rel.endsWith('/')) rel += 'index.html';

  const target = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!target.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { ...SECURITY_HEADERS, 'content-type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let info;
  try {
    info = await stat(target);
  } catch {
    info = null;
  }

  if (!info || !info.isFile()) {
    const notFound = await readFile(path.join(PUBLIC_DIR, '404.html'), 'utf8').catch(() => null);
    if (notFound) {
      res.writeHead(404, { ...SECURITY_HEADERS, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : notFound);
    } else {
      res.writeHead(404, { ...SECURITY_HEADERS, 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
    }
    return;
  }

  const ext = path.extname(target).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const cache = ext === '.html' ? 'no-cache' : ext === '.woff2' || ext === '.otf' ? 'public, max-age=86400' : 'public, max-age=300';
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    'content-type': type,
    'content-length': info.size,
    'cache-control': cache,
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(target).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
      return;
    }
    if (url.pathname === '/' || url.pathname === '/card' || /^\/(q|ai|c)\//.test(url.pathname)) {
      await handlePage(req, res, url);
      return;
    }
    await serveStatic(req, res, url.pathname);
  } catch (err) {
    console.error('[ai-interview] request error:', err?.message || err);
    if (!res.headersSent) sendJson(res, 500, { ok: false, error: '서버에서 문제가 생겼어요.', code: 'INTERNAL' });
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  const live = Boolean(process.env.GENRANK_API_KEY) && String(process.env.DEMO_MODE || '').toLowerCase() !== '1' && String(process.env.DEMO_MODE || '').toLowerCase() !== 'true';
  console.log(`[ai-twenty-questions] http://localhost:${PORT} 에서 실행 중 (${live ? 'LIVE: GenRank.com API 연결' : 'DEMO: API 키 없음 — 공개 스냅샷 미리보기'})`);
  if (!live && process.env.GENRANK_API_KEY) console.log('[ai-twenty-questions] DEMO_MODE가 켜져 있어 스냅샷으로 동작합니다.');
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1000).unref();
  });
}
