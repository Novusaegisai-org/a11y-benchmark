/**
 * Blind test 3b, POST-HOC analysis (27 Dec 2026, decided after the run, not pre-registered): for each
 * RAF a reflow-content-lost finding detected, the size of the smallest flagged region holding it, as a
 * share of the page. Uses the run's own reports (runs/blind-3b-salad/raw); scans nothing again.
 * `node --import tsx src/blind/posthoc-salad-regions.ts <handler data folder>`
 */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { startReplay } from '../replay/replay-proxy.ts';
import { readRafs } from './salad.ts';
const data = process.argv[2] ?? process.env.HOME + '/blind-3b-handler';
const r = JSON.parse(readFileSync('runs/blind-3b-salad/result.json', 'utf8'));
const loaded = r.pages.filter((x: any) => x.matchLoad.status !== null && x.matchLoad.status < 400 && x.matchLoad.title);
const sizes: number[] = []; const shares: number[] = [];
for (const p of loaded) {
  const sels = JSON.parse(readFileSync(`runs/blind-3b-salad/raw/${p.id}.json`, 'utf8')).scan.barriers.filter((b: any) => b.ruleId === 'reflow-content-lost').map((b: any) => b.selector);
  if (!sels.length) continue;
  const rafs = await readRafs(`${data}/gt/Ground Truth`, p.id);
  const rep = await startReplay(`${data}/caches/Subject Caches/${p.id}`);
  const b = await chromium.launch({ proxy: { server: rep.url, bypass: '<-loopback>' } });
  try {
    const page = await (await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 720 } })).newPage();
    await page.goto(p.url, { waitUntil: 'load', timeout: 60000 }).catch(() => undefined);
    const out = await page.evaluate(({ xpaths, selectors }) => {
      const total = document.body ? document.body.getElementsByTagName('*').length : 1;
      const regions = selectors.map((s: string) => { try { return document.querySelector(s); } catch { return null; } }).filter(Boolean) as Element[];
      const res: { size: number; share: number }[] = [];
      for (const x of xpaths) {
        let n: Node | null = null; try { n = document.evaluate(x, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue; } catch {}
        if (!n) continue;
        const holding = regions.filter(r => r === n || r.contains(n));
        if (!holding.length) continue;
        const size = Math.min(...holding.map(r => r.getElementsByTagName('*').length + 1));
        res.push({ size, share: size / total });
      }
      return res;
    }, { xpaths: rafs.map(x => x.xpath), selectors: sels });
    for (const o of out) { sizes.push(o.size); shares.push(o.share); }
  } finally { await b.close(); await rep.stop(); }
}
const q = (a: number[], f: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(f * (s.length - 1))]; };
console.log('detected RAFs measured', sizes.length);
console.log('smallest holding region, elements: median', q(sizes, 0.5), 'p75', q(sizes, 0.75), 'p90', q(sizes, 0.9));
for (const t of [0.05, 0.1, 0.25, 0.5]) console.log(`  held by a region of <= ${t * 100}% of the page: ${shares.filter(s => s <= t).length}`);
