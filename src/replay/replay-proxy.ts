/**
 * A proxy that answers a browser from a saved mitmproxy flow dump (27 Dec 2026, reflow blind test on
 * the SALAD dataset, Zenodo 10140605, CC BY 4.0). Every request is answered from the recording: plain
 * HTTP directly, HTTPS by accepting the tunnel and ending TLS with a throwaway self-signed certificate
 * (the tool under test runs with --ignore-https-errors). Nothing goes to the network; a request the
 * recording does not hold gets an empty 404 and is counted, so a result says how faithfully the page
 * was replayed.
 */

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TLSSocket } from 'node:tls';

import { readAll, type TNet } from './tnetstring.ts';

export interface Recorded {
  readonly status: number;
  readonly headers: readonly (readonly [string, string])[];
  readonly body: Buffer;
}

const text = (v: TNet | undefined): string => (Buffer.isBuffer(v) ? v.toString('utf8') : typeof v === 'string' ? v : '');
const key = (method: string, scheme: string, host: string, port: number, path: string) =>
  `${method.toUpperCase()} ${scheme}://${host.toLowerCase()}:${port}${path}`;
const withoutQuery = (k: string) => k.replace(/\?.*$/, '');

/** The responses in a flow dump, by method and full URL; the first response for a URL wins. */
export function loadFlows(file: string): Map<string, Recorded> {
  const out = new Map<string, Recorded>();
  for (const flow of readAll(readFileSync(file))) {
    if (!flow || typeof flow !== 'object' || Array.isArray(flow) || Buffer.isBuffer(flow)) continue;
    const req = (flow as Record<string, TNet>)['request'] as Record<string, TNet> | undefined;
    const res = (flow as Record<string, TNet>)['response'] as Record<string, TNet> | undefined;
    if (!req || !res || typeof res !== 'object') continue;
    const k = key(text(req['method']), text(req['scheme']), text(req['host']), Number(req['port']), text(req['path']));
    if (out.has(k)) continue;
    const headers = (Array.isArray(res['headers']) ? res['headers'] : [])
      .filter((h): h is TNet[] => Array.isArray(h) && h.length === 2)
      .map(([n, v]) => [text(n), text(v)] as const);
    out.set(k, { status: Number(res['status_code']) || 200, headers, body: Buffer.isBuffer(res['content']) ? res['content'] : Buffer.alloc(0) });
  }
  return out;
}

/**
 * The page a recording is of (28 Dec 2026): the first GET answered with HTML or a redirect, in the
 * order recorded. Blind test 3b took each address from the dataset's appendix PDF, whose extracted
 * text had damaged several and differed from the recording for others; 15 of 61 pages never loaded.
 */
export function mainDocument(file: string): string | undefined {
  for (const flow of readAll(readFileSync(file))) {
    if (!flow || typeof flow !== 'object' || Array.isArray(flow) || Buffer.isBuffer(flow)) continue;
    const req = (flow as Record<string, TNet>)['request'] as Record<string, TNet> | undefined;
    const res = (flow as Record<string, TNet>)['response'] as Record<string, TNet> | undefined;
    if (!req || !res || typeof res !== 'object' || text(req['method']).toUpperCase() !== 'GET') continue;
    const status = Number(res['status_code']);
    const type = (Array.isArray(res['headers']) ? res['headers'] : []).find(h => Array.isArray(h) && text(h[0]).toLowerCase() === 'content-type');
    const html = Array.isArray(type) && /text\/html/i.test(text(type[1]));
    if (!html && !(status >= 300 && status < 400)) continue;
    const scheme = text(req['scheme']);
    const port = Number(req['port']);
    const defaultPort = (scheme === 'https' && port === 443) || (scheme === 'http' && port === 80);
    return `${scheme}://${text(req['host'])}${defaultPort ? '' : `:${port}`}${text(req['path'])}`;
  }
  return undefined;
}

/** Headers that describe the original connection, not the response: never replayed. */
const HOP = new Set(['transfer-encoding', 'connection', 'keep-alive', 'content-length', 'strict-transport-security', 'alt-svc']);

export interface Replay {
  readonly url: string;
  /** Requests the recording did not hold, as "METHOD url". */
  readonly misses: string[];
  readonly hits: () => number;
  /** Tunnels opened, and TLS handshakes that failed: a replay nobody reached says so. */
  readonly tunnels: () => { opened: number; tlsErrors: string[] };
  stop(): Promise<void>;
}

export async function startReplay(file: string): Promise<Replay> {
  const flows = loadFlows(file);
  const misses: string[] = [];
  let hits = 0;
  let opened = 0;
  const tlsErrors: string[] = [];
  const certDir = mkdtempSync(join(tmpdir(), 'replay-cert-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(certDir, 'key.pem'), '-out', join(certDir, 'cert.pem'),
    '-days', '1', '-subj', '/CN=replay.invalid'], { stdio: 'ignore' });
  const tls = { key: readFileSync(join(certDir, 'key.pem')), cert: readFileSync(join(certDir, 'cert.pem')) };

  const answer = (req: IncomingMessage, res: ServerResponse, scheme: 'http' | 'https', tunnelHost?: string, tunnelPort?: number) => {
    let host: string, port: number, path: string;
    if (scheme === 'http' && /^https?:\/\//i.test(req.url ?? '')) {
      const u = new URL(req.url!);
      host = u.hostname; port = Number(u.port) || 80; path = `${u.pathname}${u.search}`;
    } else {
      host = tunnelHost ?? (req.headers.host ?? '').split(':')[0]!;
      port = tunnelPort ?? 443;
      path = req.url ?? '/';
    }
    const k = key(req.method ?? 'GET', scheme, host, port, path);
    let hit = flows.get(k);
    if (!hit) for (const [fk, fv] of flows) if (withoutQuery(fk) === withoutQuery(k)) { hit = fv; break; }
    if (!hit) { misses.push(`${req.method} ${scheme}://${host}:${port}${path}`); res.writeHead(404, { 'content-length': '0' }).end(); return; }
    hits++;
    const headers: Record<string, string | string[]> = {};
    for (const [n, v] of hit.headers) {
      const ln = n.toLowerCase();
      if (HOP.has(ln)) continue;
      const prev = headers[ln];
      headers[ln] = prev === undefined ? v : Array.isArray(prev) ? [...prev, v] : [prev, v];
    }
    headers['content-length'] = String(hit.body.length);
    res.writeHead(hit.status, headers).end(hit.body);
  };

  // HTTPS: one plain HTTP server per tunnel, fed the decrypted socket.
  const server = createServer((req, res) => answer(req, res, 'http'));
  server.on('connect', (req: IncomingMessage, socket: Socket, head: Buffer) => {
    const [host, portText] = (req.url ?? '').split(':');
    opened++;
    socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    const secure = new TLSSocket(socket, { isServer: true, ...tls, ALPNProtocols: ['http/1.1'] });
    if (head.length > 0) socket.unshift(head);
    const inner = createServer((r, s) => answer(r, s, 'https', host, Number(portText) || 443));
    inner.emit('connection', secure);
    secure.on('error', e => { tlsErrors.push(`${host}: ${e.message}`.slice(0, 160)); secure.destroy(); });
  });
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    misses,
    hits: () => hits,
    tunnels: () => ({ opened, tlsErrors }),
    async stop() {
      server.closeAllConnections();
      await new Promise<void>(r => server.close(() => r()));
      rmSync(certDir, { recursive: true, force: true });
    },
  };
}
