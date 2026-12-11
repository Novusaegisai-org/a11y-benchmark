/**
 * Measures each seeded page, so its label is checked rather than taken on trust. For a criterion
 * that can be measured, a page labelled "failed" must measure as failing and its twin as passing.
 * Each check is the criterion's own test, simplified to what the page plants:
 *
 *   1.3.2   elements marked data-bench-seq: shown in their logical order, and in it in the DOM?
 *   2.4.3   elements marked data-bench-order: does Tab reach them in their logical order?
 *   1.4.10  at 320 CSS pixels wide, does the page scroll sideways?
 *   1.4.11  the colour of the part marked data-bench-component against white: at least 3:1?
 *   1.4.12  with WCAG's text spacing applied, is any element marked data-bench-textbox cut off?
 *   2.5.8   elements marked data-bench-target: 24 by 24, or far enough apart for the spacing exception?
 */

import type { Page } from 'playwright';

export type Verdict = 'failed' | 'passed';

const luminance = (hex: string): number => {
  const v = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
export const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};
const rgbToHex = (rgb: string): string => {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb);
  if (!m) throw new Error(`not a colour: ${rgb}`);
  return `#${[m[1], m[2], m[3]].map(n => Number(n).toString(16).padStart(2, '0')).join('')}`;
};

/** WCAG 1.4.12's spacing: line height 1.5, paragraph spacing 2, letter 0.12, word 0.16 (times the font size). */
export const TEXT_SPACING = '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }';

const sameOrder = (a: readonly number[]) => a.every((v, i) => i === 0 || a[i - 1]! < v);

export async function measure(page: Page, criterion: string): Promise<Verdict> {
  switch (criterion) {
    case '1.3.2': {
      const els = await page.$$eval('[data-bench-seq]', es => es.map(e => { const r = e.getBoundingClientRect(); return { seq: Number((e as HTMLElement).dataset['benchSeq']), top: Math.round(r.top), left: Math.round(r.left) }; }));
      const dom = els.map(e => e.seq);
      const visual = [...els].sort((a, b) => (Math.abs(a.top - b.top) > 4 ? a.top - b.top : a.left - b.left)).map(e => e.seq);
      if (!sameOrder(visual)) throw new Error(`1.3.2 page not shown in its logical order: ${visual.join(',')}`);
      return sameOrder(dom) ? 'passed' : 'failed';
    }
    case '2.4.3': {
      const want = await page.$$eval('[data-bench-order]', es => es.length);
      const got: number[] = [];
      for (let i = 0; i < 40 && got.length < want; i++) {
        await page.keyboard.press('Tab');
        const n = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset['benchOrder']);
        if (n !== undefined && !got.includes(Number(n))) got.push(Number(n));
      }
      if (got.length !== want) throw new Error(`2.4.3: Tab reached ${got.length} of ${want} marked elements`);
      return sameOrder(got) ? 'passed' : 'failed';
    }
    case '1.4.10': {
      await page.setViewportSize({ width: 320, height: 256 });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      return over > 1 ? 'failed' : 'passed';
    }
    case '1.4.11': {
      const colours = await page.$$eval('[data-bench-component]', es => es.map(e => {
        const s = getComputedStyle(e);
        return { said: (e as HTMLElement).dataset['benchColor'] ?? e.getAttribute('data-bench-color'), actual: e instanceof SVGElement ? s.stroke : s.borderTopColor };
      }));
      if (colours.length === 0) throw new Error('1.4.11: nothing marked');
      const ratios = colours.map(c => {
        const hex = rgbToHex(c.actual);
        if (c.said && hex !== c.said.toLowerCase()) throw new Error(`1.4.11: marked ${c.said}, rendered ${hex}`);
        return contrast(hex, '#ffffff');
      });
      return ratios.some(r => r < 3) ? 'failed' : 'passed';
    }
    case '1.4.12': {
      const clipped = () => page.$$eval('[data-bench-textbox]', es => es.filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).length);
      if (await clipped() > 0) throw new Error('1.4.12: text is cut off even without the spacing');
      await page.addStyleTag({ content: TEXT_SPACING });
      return (await clipped()) > 0 ? 'failed' : 'passed';
    }
    case '2.5.8': {
      const rects = await page.$$eval('[data-bench-target]', es => es.map(e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }));
      if (rects.length === 0) throw new Error('2.5.8: nothing marked');
      const small = rects.map(r => r.w < 24 || r.h < 24);
      const centre = (r: typeof rects[number]) => ({ cx: r.x + r.w / 2, cy: r.y + r.h / 2 });
      const distToRect = (px: number, py: number, r: typeof rects[number]) => Math.hypot(Math.max(r.x - px, 0, px - (r.x + r.w)), Math.max(r.y - py, 0, py - (r.y + r.h)));
      const bad = rects.some((r, i) => {
        if (!small[i]) return false;
        const { cx, cy } = centre(r);
        return rects.some((o, j) => {
          if (j === i) return false;
          if (distToRect(cx, cy, o) < 12) return true; // the 24px circle meets another target
          const c = centre(o);
          return small[j] && Math.hypot(cx - c.cx, cy - c.cy) < 24; // or another undersized target's circle
        });
      });
      // A lone undersized target with nothing near it would pass by spacing; the pages plant none.
      return bad ? 'failed' : 'passed';
    }
    default:
      throw new Error(`no measurement for ${criterion}`);
  }
}
