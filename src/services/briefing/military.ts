/**
 * The military briefing, for UN-PACT: a secure intel feed.
 *
 * Built on the grammar of a modern military shooter's mission briefing — static breaking up
 * into a feed, the picture desaturated and slowly pushed in on, a reticle closing on the target
 * with a grid reference typed under it, the operation name glitching into place, and the
 * loading-screen block typed out line by line under a running clock. All of it original: no
 * game's logo, face or footage, and the issuer is set in plain condensed type (TNG Staff asked
 * for text only, no crest).
 */

import type { BriefingScript } from '../../domain/briefing';
import { datelineAt, easeBack, easeInOut, easeOut, noise, progress, cursorOn } from '../../domain/briefing-timeline';
import {
  FACES,
  Flow,
  blockCursor,
  charCount,
  font,
  loadFaces,
  makeCanvas,
  revealLines,
  rgba,
  wrap,
  type BriefingAssets,
  type PreparedPainter,
} from './kit';
import { unPactCrest } from './emblems';
import { ruledStamp } from './stamps';
import { drawHeader, drawReticle, drawStatic, militaryBackdrop } from './military-hud';

interface Item {
  readonly beat: string;
  readonly label: string;
  readonly labelColour: string;
  readonly colour: string;
  readonly lines: readonly string[];
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly leading: number;
  readonly indent: number;
  readonly box: boolean;
}

export async function prepareMilitary(script: BriefingScript, assets: BriefingAssets): Promise<PreparedPainter> {
  const P = assets.palette;
  const { width: W, height: H, seed } = script;
  const wide = script.shape === 'wide';
  const k = wide ? 1 : 1.4;
  const margin = 48;
  await loadFaces([`bold 56px ${FACES.stencil}`, `20px ${FACES.mono}`]);
  const { context: m } = makeCanvas(8, 8);

  // ── Layout ────────────────────────────────────────────────────────────────────────────────
  const target = wide ? { x: W * 0.77, y: H * 0.31 } : { x: W * 0.62, y: H * 0.17 };
  const left = wide ? new Flow(margin, W * 0.55 - margin, 92, H - 40) : new Flow(margin, W - margin * 2, H * 0.37, H - 150);
  const right = wide ? new Flow(W * 0.6, W * 0.4 - margin, H * 0.53, H - 100) : left;
  const full = new Set<Flow>();
  const items: Item[] = [];

  const place = (
    flow: Flow,
    beat: string,
    text: string,
    options: { size: number; colour: string; gap: number; label?: string; labelColour?: string; indent?: number; maxLines?: number; leading?: number; box?: boolean },
  ): boolean => {
    if (!text || full.has(flow)) return false;
    const size = options.size * k;
    const indent = (options.indent ?? 0) * k;
    const leading = (options.leading ?? options.size * 1.32) * k;
    font(m, size, FACES.mono);
    const lines = wrap(m, text, flow.width - indent, options.maxLines ?? 1);
    const top = flow.take(lines.length * leading, options.gap * k);
    if (top === null) {
      full.add(flow);
      return false;
    }
    items.push({
      beat,
      label: options.label ?? '',
      labelColour: options.labelColour ?? P.textFaint,
      colour: options.colour,
      lines,
      x: flow.x,
      y: top + size,
      size,
      leading,
      indent,
      box: options.box ?? false,
    });
    return true;
  };

  const labelTop = left.take(18 * k) ?? 0;
  const titleSize = (wide ? 50 : 62) * k * (wide ? 1 : 0.8);
  font(m, titleSize, FACES.stencil, 'bold');
  const titleLines = wrap(m, script.title.toUpperCase(), left.width, 2);
  const titleTop = left.take(titleLines.length * titleSize * 1.04, 4) ?? 0;

  place(left, 'kicker', script.kicker.toUpperCase(), { size: 18, colour: P.accentBright, gap: 8 });
  place(left, 'dateline', datelineAt(script, 0), { size: 21, colour: P.text, gap: 24 });
  font(m, 17 * k, FACES.mono);
  const factIndent = m.measureText('RECOMMENDED  ').width / k;
  script.facts.forEach((fact, index) =>
    place(left, `fact-${index}`, fact.value, { size: 17, colour: P.text, gap: 6, label: fact.label.toUpperCase(), indent: factIndent }),
  );
  const summary = place(left, 'summary', script.summary, { size: 15, colour: P.textSoft, gap: 16, maxLines: 3, leading: 21 });

  const objectivesHead = script.objectives.length > 0 && right.take(22 * k, wide ? 0 : 26) !== null;
  const headY = right.y;
  let objectives = 0;
  if (objectivesHead) {
    script.objectives.forEach((line, index) => {
      if (index === objectives && place(right, `objective-${index}`, line, { size: 16, colour: P.text, gap: 8, indent: 28, maxLines: 2, leading: 22, box: true })) {
        objectives += 1;
      }
    });
  }
  const rewards = place(right, 'rewards', script.rewards.join(' · '), { size: 16, colour: P.text, gap: 14, label: 'REWARDS', labelColour: P.accentBright, indent: 86, maxLines: 2, leading: 22 });
  let complications = 0;
  script.complications.forEach((line, index) => {
    if (index === complications && place(right, `complication-${index}`, line, { size: 15, colour: P.textSoft, gap: index === 0 ? 12 : 6, label: 'INTEL', indent: 86, maxLines: 2, leading: 21 })) {
      complications += 1;
    }
  });
  const hosts = place(wide ? left : right, 'hosts', script.hosts.join('  '), { size: 15, colour: P.text, gap: 12, label: 'COMMS', indent: 86 });

  const fitted: BriefingScript = {
    ...script,
    summary: summary ? script.summary : '',
    objectives: script.objectives.slice(0, objectives),
    rewards: rewards ? script.rewards : [],
    complications: script.complications.slice(0, complications),
    hosts: hosts ? script.hosts : [],
  };

  // ── Everything that does not move, drawn once ─────────────────────────────────────────────
  const { intel, shade, grid, lines, grain } = militaryBackdrop(script, assets);
  const crest = script.crest ? await unPactCrest(P.accent, 768) : null;
  const stamp = ruledStamp(`AUTHORISED // ${script.issuer}`.toUpperCase(), P.danger, 22 * k, seed, false);
  const stampW = stamp.width;
  const stampH = stamp.height;

  // ── Each frame ────────────────────────────────────────────────────────────────────────────
  return {
    fitted,
    paint: (timeline) => {
      const typed = items.filter((item) => timeline.beats[item.beat]);
      const last = typed.reduce<Item | null>(
        (latest, item) => (!latest || timeline.beats[item.beat]!.start > timeline.beats[latest.beat]!.start ? item : latest),
        null,
      );

      return (c, t) => {
        const p = (id: string) => progress(timeline, id, t);
        c.fillStyle = P.ground;
        c.fillRect(0, 0, W, H);

        const pp = p('picture');
        if (pp > 0) {
          const zoom = 1 + 0.16 * easeInOut(pp);
          c.save();
          c.globalAlpha = Math.min(1, pp * 4) * 0.7;
          c.translate(target.x, target.y);
          c.scale(zoom, zoom);
          c.translate(-target.x, -target.y);
          c.drawImage(intel, 0, 0);
          c.restore();
        }
        c.drawImage(shade, 0, 0);
        const pf = easeOut(p('frame'));
        c.globalAlpha = pf * 0.8;
        c.drawImage(grid, 0, 0);
        c.globalAlpha = 1;
        c.drawImage(lines, 0, 0);

        // A scan bar sweeps the frame while the feed comes up.
        if (pp > 0 && pp < 1) {
          const y = H * easeInOut(pp);
          const band = c.createLinearGradient(0, y - 46, 0, y);
          band.addColorStop(0, rgba(P.accent, 0));
          band.addColorStop(1, rgba(P.accent, 0.2));
          c.fillStyle = band;
          c.fillRect(0, y - 46, W, 46);
          c.fillStyle = rgba(P.accentBright, 0.6);
          c.fillRect(0, y, W, 1.5);
        }

        drawReticle(c, script, timeline, target, p('reticle'), k, P, t);
        drawHeader(c, script, pf, margin, k, P, t, crest);

        // The operation name glitches in, split across the accent and the danger colour.
        const pt = p('title');
        if (pt > 0) {
          c.save();
          font(c, 14 * k, FACES.mono);
          c.letterSpacing = `${6 * k}px`;
          c.fillStyle = P.accentBright;
          c.globalAlpha = Math.min(1, pt * 2);
          c.fillText('OPERATION', margin, labelTop + 14 * k);
          c.letterSpacing = '0px';
          font(c, titleSize, FACES.stencil, 'bold');
          const jitter = 1 - pt;
          const dx = jitter > 0 ? (noise(Math.floor(t * 30), 3) - 0.5) * 34 * jitter : 0;
          titleLines.forEach((line, index) => {
            const y = titleTop + titleSize * 0.86 + index * titleSize * 1.04;
            if (jitter > 0) {
              c.globalAlpha = 0.7 * jitter;
              c.fillStyle = P.accent;
              c.fillText(line, margin + dx - 7 * jitter, y);
              c.fillStyle = P.danger;
              c.fillText(line, margin + dx + 7 * jitter, y + 2);
            }
            c.globalAlpha = Math.min(1, pt * 2.5);
            c.fillStyle = P.text;
            c.fillText(line, margin + dx, y);
          });
          c.restore();
        }

        // The objectives panel, behind the right-hand column on the wide shape.
        const po = p('objectives');
        if (po > 0) {
          c.save();
          c.globalAlpha = easeOut(po);
          if (wide) {
            c.fillStyle = rgba(P.ground, 0.78);
            c.fillRect(right.x - 20, headY - 30 * k - 8, right.width + 40, H - 72 - (headY - 30 * k - 8));
            c.strokeStyle = P.line;
            c.strokeRect(right.x - 20, headY - 30 * k - 8, right.width + 40, H - 72 - (headY - 30 * k - 8));
          }
          font(c, 14 * k, FACES.mono);
          c.letterSpacing = `${5 * k}px`;
          c.fillStyle = P.accentBright;
          c.fillText('OBJECTIVES', right.x, headY - 10 * k);
          c.fillStyle = P.lineStrong;
          c.fillRect(right.x, headY - 4 * k, right.width * easeOut(po), 1);
          c.restore();
        }

        for (const item of typed) {
          const pi = p(item.beat);
          if (pi <= 0) continue;
          const shown = item.beat === 'dateline'
            ? [datelineAt(script, t).slice(0, Math.floor(pi * datelineAt(script, t).length))]
            : revealLines(item.lines, Math.floor(pi * charCount(item.lines) + 1e-9));
          font(c, item.size, FACES.mono);
          if (item.label) {
            c.fillStyle = item.labelColour;
            c.fillText(item.label, item.x, item.y);
          }
          if (item.box) {
            c.strokeStyle = P.accent;
            c.lineWidth = 1.5;
            c.strokeRect(item.x + 1, item.y - item.size * 0.8, item.size * 0.8, item.size * 0.8);
          }
          c.fillStyle = item.colour;
          shown.forEach((line, index) => c.fillText(line, item.x + item.indent, item.y + index * item.leading));
          const active = pi < 1 || (item === last && t > timeline.intro);
          if (active && cursorOn(t)) {
            const at = shown.length - 1;
            blockCursor(c, shown[at] ?? '', item.x + item.indent, item.y + Math.max(0, at) * item.leading, item.size, P.accentBright);
          }
        }

        const ps = p('stamp');
        if (ps > 0) {
          const scale = 1.6 - 0.6 * easeBack(ps);
          c.save();
          c.globalAlpha = Math.min(1, ps * 3) * 0.92;
          c.translate(W - margin - stampW / 2, H - (wide ? 52 : 74));
          c.rotate(-0.04);
          c.scale(scale, scale);
          c.drawImage(stamp, -stampW / 2, -stampH / 2);
          c.restore();
        }

        drawStatic(c, script, p('open'), grain, P, t);

        // The UN-PACT crest flashes up as the static clears, then gives way to the feed.
        const pc = p('crest');
        if (crest && pc > 0 && pc < 1) {
          const size = Math.min(W, H) * 0.6;
          const scale = 1.06 - 0.06 * easeOut(pc);
          c.save();
          c.globalAlpha = Math.min(1, pc * 5, (1 - pc) * 3.5);
          c.shadowColor = P.accent;
          c.shadowBlur = 24 * c.getTransform().a;
          c.translate(W / 2, H / 2);
          c.scale(scale, scale);
          c.drawImage(crest, -size / 2, -size / 2, size, size);
          c.restore();
        }
      };
    },
  };
}
