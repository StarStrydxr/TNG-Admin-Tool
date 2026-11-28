/**
 * The formal briefing, for the Academy and the clans: a sealed order.
 *
 * Nothing is typed. The order unrolls, the issuer is set in the house display face and settles
 * as its letters draw together, a dry-brush rule sweeps under it, and every line after that is
 * set in place, coming into focus the way ink does. It ends on the issuer's seal: the server's
 * own 次世代 for the Academy, and a square seal cut with a clan's initials for anyone else —
 * the same original artwork the interface uses (CLAUDE.md §9), pressed rather than printed.
 */

import type { BriefingScript } from '../../domain/briefing';
import { easeBack, easeInOut, easeOut, progress } from '../../domain/briefing-timeline';
import { BRUSH_RULE } from '../../components/brand/art';
import {
  FACES,
  Flow,
  font,
  loadFaces,
  makeCanvas,
  rgba,
  speckle,
  wrap,
  type BriefingAssets,
  type PreparedPainter,
} from './kit';
import { issuerSeal, sealsWithMark } from './stamps';

interface Item {
  readonly beat: string;
  readonly label: string;
  readonly lines: readonly string[];
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly leading: number;
  readonly colour: string;
  readonly face: string;
  readonly italic: boolean;
  readonly bullet: boolean;
}

export async function prepareFormal(script: BriefingScript, assets: BriefingAssets): Promise<PreparedPainter> {
  const P = assets.palette;
  const { width: W, height: H, seed } = script;
  const wide = script.shape === 'wide';
  const k = wide ? 1.05 : 1.6;
  const body = assets.fonts.body;
  await loadFaces([`48px ${FACES.house}`, `20px ${body}`, `italic 20px ${body}`]);
  const { context: m } = makeCanvas(8, 8);

  // ── Layout ────────────────────────────────────────────────────────────────────────────────
  const sheet = wide ? { x: 100, y: 30, w: W - 200, h: H - 60 } : { x: 60, y: 60, w: W - 120, h: H - 120 };
  const header = { issuerY: sheet.y + (wide ? 92 : 150), ruleY: sheet.y + (wide ? 112 : 182) };
  font(m, (wide ? 38 : 46) * k * (wide ? 1 : 0.8), FACES.house);
  const titleSize = (wide ? 38 : 46) * k * (wide ? 1 : 0.8);
  const titleLines = wrap(m, script.title, sheet.w - 160, 2);
  const titleY = header.ruleY + 30 + titleSize;
  const kickerY = titleY + (titleLines.length - 1) * titleSize * 1.12 + 34 * k;
  const columnTop = kickerY + 34 * k;
  const pad = wide ? 70 : 70;
  const bottom = sheet.y + sheet.h - (wide ? 70 : 230);
  const half = (sheet.w - pad * 2 - 50) / 2;
  const leftCol = new Flow(sheet.x + pad, wide ? half : sheet.w - pad * 2, columnTop, bottom);
  // Narrower than the left by the seal's width, so the seal never lands on a line of text.
  const rightCol = wide ? new Flow(sheet.x + pad + half + 50, half - 60, columnTop, bottom) : leftCol;
  const full = new Set<Flow>();
  const items: Item[] = [];

  const place = (
    flow: Flow,
    beat: string,
    text: string,
    o: { size: number; colour: string; gap: number; label?: string; maxLines?: number; italic?: boolean; bullet?: boolean; face?: string },
  ): boolean => {
    if (!text || full.has(flow)) return false;
    const size = o.size * k;
    const face = o.face ?? body;
    const leading = size * 1.32;
    const labelHeight = o.label ? 20 * k : 0;
    const indent = o.bullet ? size * 1.1 : 0;
    font(m, size, face, 400, o.italic ? 'italic' : 'normal');
    const lines = wrap(m, text, flow.width - indent, o.maxLines ?? 1);
    const top = flow.take(labelHeight + lines.length * leading, o.gap * k);
    if (top === null) {
      full.add(flow);
      return false;
    }
    items.push({
      beat,
      label: o.label ?? '',
      lines,
      x: flow.x + indent,
      y: top + labelHeight + size,
      size,
      leading,
      colour: o.colour,
      face,
      italic: o.italic ?? false,
      bullet: o.bullet ?? false,
    });
    return true;
  };

  script.facts.forEach((fact, index) =>
    place(leftCol, `fact-${index}`, fact.value, { size: 19, colour: P.text, gap: index === 0 ? 0 : 12, label: fact.label }),
  );
  const summary = place(leftCol, 'summary', script.summary, { size: 17, colour: P.textSoft, gap: 18, maxLines: 3, italic: true });
  const headTop = script.objectives.length ? rightCol.take(34 * k, wide ? 0 : 24) : null;
  let objectives = 0;
  if (headTop !== null) {
    script.objectives.forEach((line, index) => {
      if (index === objectives && place(rightCol, `objective-${index}`, line, { size: 18, colour: P.text, gap: 8, maxLines: 2, bullet: true })) objectives += 1;
    });
  }
  const rewards = place(rightCol, 'rewards', script.rewards.join(' · '), { size: 17, colour: P.accentBright, gap: 16, label: 'Recompense', maxLines: 2 });
  let complications = 0;
  script.complications.forEach((line, index) => {
    if (index === complications && place(rightCol, `complication-${index}`, line, { size: 16, colour: P.textDim, gap: index === 0 ? 16 : 6, label: index === 0 ? 'Be advised' : '', maxLines: 2, italic: true })) complications += 1;
  });

  const fitted: BriefingScript = {
    ...script,
    summary: summary ? script.summary : '',
    objectives: script.objectives.slice(0, objectives),
    rewards: rewards ? script.rewards : [],
    complications: script.complications.slice(0, complications),
  };

  // ── Drawn once ────────────────────────────────────────────────────────────────────────────
  const { canvas: ground, context: gr } = makeCanvas(W, H);
  gr.fillStyle = P.ground;
  gr.fillRect(0, 0, W, H);
  gr.fillStyle = P.panel;
  gr.fillRect(sheet.x, sheet.y, sheet.w, sheet.h);
  gr.drawImage(speckle(sheet.w, sheet.h, seed, P.text, Math.round(sheet.w * sheet.h * 0.0012), 0.05, 3), sheet.x, sheet.y);
  gr.strokeStyle = P.line;
  gr.lineWidth = 1.5;
  gr.strokeRect(sheet.x + 0.5, sheet.y + 0.5, sheet.w - 1, sheet.h - 1);
  gr.strokeStyle = rgba(P.accent, 0.55);
  gr.strokeRect(sheet.x + 12, sheet.y + 12, sheet.w - 24, sheet.h - 24);

  const mark = sealsWithMark(script.issuer);
  const seal = issuerSeal(script.issuer, P.danger, wide ? 180 : 250, seed + 5);
  const sealW = seal.width;
  const sealAt = wide
    ? { x: sheet.x + sheet.w - 60 - sealW / 2, y: sheet.y + sheet.h - 40 - seal.height / 2 }
    : { x: sheet.x + sheet.w - 90 - sealW / 2, y: sheet.y + sheet.h - 60 - seal.height / 2 };
  const rule = new Path2D(BRUSH_RULE);
  const ruleW = Math.min(560 * k, sheet.w - 200);

  return {
    fitted,
    paint: (timeline) => (c, t) => {
      const p = (id: string) => progress(timeline, id, t);
      c.fillStyle = P.ground;
      c.fillRect(0, 0, W, H);

      // The order unrolls from the top.
      const open = easeInOut(p('open'));
      if (open <= 0) return;
      c.save();
      c.beginPath();
      c.rect(0, 0, W, sheet.y + sheet.h * open + 2);
      c.clip();
      c.drawImage(ground, 0, 0);

      const settle = (id: string, draw: (e: number) => void) => {
        const e = easeOut(p(id));
        if (e <= 0) return;
        c.save();
        c.globalAlpha = e;
        if (e < 1) c.filter = `blur(${((1 - e) * 4).toFixed(2)}px)`;
        draw(e);
        c.restore();
      };

      c.textAlign = 'center';
      settle('issuer', (e) => {
        font(c, 15 * k, body);
        c.letterSpacing = `${3 * k}px`;
        c.fillStyle = P.textFaint;
        c.fillText('By order of', W / 2, header.issuerY - 48 * k);
        font(c, (wide ? 40 : 44) * k * (wide ? 1 : 0.85), FACES.house);
        c.letterSpacing = `${(2 + 16 * (1 - e)) * k}px`;
        c.fillStyle = P.text;
        c.fillText(script.issuer, W / 2, header.issuerY);
        c.letterSpacing = '0px';
      });

      const pr = easeInOut(p('rule'));
      if (pr > 0) {
        c.save();
        c.beginPath();
        c.rect(W / 2 - ruleW / 2, header.ruleY - 10, ruleW * pr, 24);
        c.clip();
        c.translate(W / 2 - ruleW / 2, header.ruleY);
        c.scale(ruleW / 1000, 1.2 * k);
        c.fillStyle = P.accent;
        c.fill(rule);
        c.restore();
      }

      settle('title', (e) => {
        font(c, titleSize, FACES.house);
        c.fillStyle = P.text;
        titleLines.forEach((line, index) => c.fillText(line, W / 2, titleY + index * titleSize * 1.12 + (1 - e) * 14));
      });
      settle('kicker', () => {
        font(c, 18 * k, body);
        c.letterSpacing = `${2 * k}px`;
        c.fillStyle = P.accentBright;
        c.fillText(script.kicker, W / 2, kickerY);
        c.letterSpacing = '0px';
      });
      c.textAlign = 'left';

      if (wide && p('fact-0') > 0) {
        c.fillStyle = rgba(P.line, easeOut(p('fact-0')));
        c.fillRect(W / 2, columnTop, 1, bottom - columnTop);
      }
      if (headTop !== null) {
        settle('objectives', () => {
          font(c, 22 * k, FACES.house);
          c.fillStyle = P.accentBright;
          c.fillText('Objectives', rightCol.x, headTop + 24 * k);
        });
      }

      for (const item of items) {
        settle(item.beat, (e) => {
          if (item.label) {
            font(c, 13 * k, body);
            c.letterSpacing = `${2 * k}px`;
            c.fillStyle = P.textFaint;
            c.fillText(item.label, item.x, item.y - item.size - 6 * k);
            c.letterSpacing = '0px';
          }
          if (item.bullet) {
            c.fillStyle = P.accent;
            const s = item.size * 0.28;
            const bx = item.x - item.size * 0.75;
            const by = item.y - item.size * 0.34;
            c.beginPath();
            c.moveTo(bx, by - s);
            c.lineTo(bx + s, by);
            c.lineTo(bx, by + s);
            c.lineTo(bx - s, by);
            c.closePath();
            c.fill();
          }
          font(c, item.size, item.face, 400, item.italic ? 'italic' : 'normal');
          c.fillStyle = item.colour;
          item.lines.forEach((line, row) => c.fillText(line, item.x, item.y + row * item.leading + (1 - e) * 8));
        });
      }

      // The hosts sign at the foot, over a rule.
      if (script.hosts.length) {
        settle('hosts', (e) => {
          const y = sheet.y + sheet.h - (wide ? 44 : 120);
          const x = sheet.x + pad;
          c.fillStyle = P.lineStrong;
          c.fillRect(x, y - 30 * k, 260 * k * e, 1);
          font(c, 13 * k, body);
          c.fillStyle = P.textFaint;
          c.fillText('Overseen by', x, y - 38 * k);
          font(c, 20 * k, FACES.house);
          c.fillStyle = P.text;
          c.fillText(script.hosts.join(', '), x, y - 4 * k);
        });
      }

      const ps = p('stamp');
      if (ps > 0) {
        const scale = 1.35 - 0.35 * easeBack(ps);
        c.save();
        c.globalAlpha = Math.min(1, ps * 3) * 0.93;
        c.translate(sealAt.x, sealAt.y);
        c.rotate(mark ? 0 : -0.06);
        c.scale(scale, scale);
        c.drawImage(seal, -seal.width / 2, -seal.height / 2);
        c.restore();
      }
      c.restore();
    },
  };
}
