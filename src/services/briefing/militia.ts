/**
 * The militia briefing, for rebel groups: a photocopied dossier, shot on a camcorder.
 *
 * The page is the palette turned over — the lightest token is the paper and the darkest is the
 * toner — so it reads as a photocopy in any theme without naming a colour (CLAUDE.md §9). The
 * photo is slapped down and taped, the group's name sprayed through a stencil, the target
 * scrawled and circled in marker, the details hammered out on a typewriter whose keys never sat
 * level, and BURN AFTER READING stamped across the corner. A camcorder's REC and clock sit over
 * the top; the tape rolls and tears as it starts.
 */

import type { BriefingScript } from '../../domain/briefing';
import { datelineAt, easeBack, easeInOut, easeOut, noise, progress } from '../../domain/briefing-timeline';
import {
  FACES,
  Flow,
  charCount,
  coverPicture,
  font,
  loadFaces,
  makeCanvas,
  revealLines,
  rgba,
  speckle,
  wrap,
  type BriefingAssets,
  type PreparedPainter,
} from './kit';
import { drawCamcorder, markerRing, photocopy } from './militia-camcorder';
import { ruledStamp, sprayedName } from './stamps';

type Hand = 'typed' | 'written';

interface Item {
  readonly beat: string;
  readonly hand: Hand;
  readonly lines: readonly string[];
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly leading: number;
  readonly colour: string;
  readonly box: boolean;
}

const FACT_WORDS: Record<string, string> = {
  Location: 'WHERE',
  Recommended: 'WHO',
  Slots: 'BODIES',
  Client: 'FOR',
};

export async function prepareMilitia(script: BriefingScript, assets: BriefingAssets): Promise<PreparedPainter> {
  const P = assets.palette;
  const paper = P.text;
  const ink = P.ground;
  const { width: W, height: H, seed } = script;
  const wide = script.shape === 'wide';
  const k = wide ? 1.05 : 1.45;
  await loadFaces([`bold 48px ${FACES.stencil}`, `20px ${FACES.typewriter}`, `30px ${FACES.marker}`]);
  const { context: m } = makeCanvas(8, 8);

  // ── Layout ────────────────────────────────────────────────────────────────────────────────
  const photo = wide
    ? { x: 70, y: 112, w: 430, h: 310, turn: -0.045 }
    : { x: 120, y: 240, w: 760, h: 500, turn: -0.03 };
  // Tall: below the camcorder's REC box, which sits over the top-left corner.
  const issuerAt = wide ? { x: 560, y: 120 } : { x: 80, y: 186 };
  const notes = wide ? new Flow(70, 440, 470, H - 40) : null;
  const main = wide ? new Flow(560, W - 620, 150, H - 130) : new Flow(80, W - 160, 800, H - 190);
  const left = notes ?? main;
  const full = new Set<Flow>();
  const items: Item[] = [];

  const place = (flow: Flow, beat: string, text: string, hand: Hand, size: number, colour: string, gap: number, maxLines = 1, box = false): boolean => {
    if (!text || full.has(flow)) return false;
    const s = size * k;
    const leading = s * (hand === 'written' ? 1.18 : 1.3);
    const indent = box ? s * 1.2 : 0;
    if (hand === 'written') font(m, s, FACES.marker, 'bold');
    else font(m, s, FACES.typewriter, 'bold');
    const lines = wrap(m, text, flow.width - indent, maxLines);
    const top = flow.take(lines.length * leading, gap * k);
    if (top === null) {
      full.add(flow);
      return false;
    }
    items.push({ beat, hand, lines, x: flow.x + indent, y: top + s, size: s, leading, colour, box });
    return true;
  };

  font(m, 40 * k, FACES.marker, 'bold');
  const titleLines = wrap(m, script.title, main.width, 2);
  const titleTop = main.take(titleLines.length * 40 * k * 1.1, 6) ?? main.y;
  script.facts.forEach((fact, index) =>
    place(main, `fact-${index}`, `${FACT_WORDS[fact.label] ?? fact.label.toUpperCase()}: ${fact.value}`, 'typed', 18, ink, index === 0 ? 18 : 4),
  );
  const summary = place(main, 'summary', script.summary, 'typed', 15, ink, 14, 3);

  let objectives = 0;
  script.objectives.forEach((line, index) => {
    if (index === objectives && place(left, `objective-${index}`, line, 'written', 23, ink, index === 0 ? (wide ? 0 : 20) : 6, 2, true)) objectives += 1;
  });
  const rewards = place(left, 'rewards', `PAY: ${script.rewards.join(', ')}`, 'written', 23, P.danger, 10, 2);
  let complications = 0;
  script.complications.forEach((line, index) => {
    if (index === complications && place(main, `complication-${index}`, `WATCH FOR: ${line}`, 'typed', 15, ink, index === 0 ? 12 : 4, 2)) complications += 1;
  });
  const hosts = place(main, 'hosts', `ASK FOR: ${script.hosts.join(', ')}`, 'typed', 16, ink, 12);

  const fitted: BriefingScript = {
    ...script,
    summary: summary ? script.summary : '',
    objectives: script.objectives.slice(0, objectives),
    rewards: rewards ? script.rewards : [],
    complications: script.complications.slice(0, complications),
    hosts: hosts ? script.hosts : [],
  };

  // ── Drawn once ────────────────────────────────────────────────────────────────────────────
  const page = photocopy(W, H, seed, paper, ink);

  const shot = assets.picture
    ? coverPicture(assets.picture, photo.w, photo.h, 'grayscale(1) contrast(1.9) brightness(1.08)', 0.2)
    : null;

  const spray = sprayedName(script.issuer.toUpperCase(), ink, 46 * k, seed + 3);
  const issuerW = spray.width;
  const stamp = ruledStamp('BURN AFTER READING', P.danger, 34 * k, seed + 9, true);
  const stampW = stamp.width;
  const stampH = stamp.height;

  const cx = photo.x + photo.w / 2;
  const cy = photo.y + photo.h / 2;
  const ring = markerRing(photo, seed);
  const grain = [0, 1, 2].map((index) => speckle(W, 40, seed + 30 + index, paper, 900, 0.8, 2));

  return {
    fitted,
    paint: (timeline) => {
      const end = (id: string) => (timeline.beats[id] ? timeline.beats[id]!.start + timeline.beats[id]!.duration : -1);
      const thuds = [end('picture'), end('stamp')];

      return (c, t) => {
        const p = (id: string) => progress(timeline, id, t);
        c.fillStyle = ink;
        c.fillRect(0, 0, W, H);

        // A thud shakes the camera for a moment when the photo lands, and again for the stamp.
        let shake = 0;
        for (const at of thuds) if (at >= 0 && t >= at && t < at + 0.18) shake = (1 - (t - at) / 0.18) * 7;
        const open = p('open');
        c.save();
        c.translate((noise(Math.floor(t * 30), 1) - 0.5) * shake, (noise(Math.floor(t * 30), 2) - 0.5) * shake + (1 - open) * H * 0.12 * noise(Math.floor(t * 20), 4));

        c.globalAlpha = easeOut(p('frame'));
        c.drawImage(page, 0, 0);
        c.globalAlpha = 1;

        const pp = p('picture');
        if (pp > 0) {
          const scale = 1.25 - 0.25 * easeOut(pp);
          c.save();
          c.globalAlpha = Math.min(1, pp * 2.5);
          c.translate(cx, cy);
          c.rotate(photo.turn);
          c.scale(scale, scale);
          c.translate(-cx, -cy);
          if (shot) {
            c.globalCompositeOperation = 'multiply';
            c.drawImage(shot, photo.x, photo.y);
            c.globalCompositeOperation = 'source-over';
          } else {
            c.strokeStyle = rgba(ink, 0.5);
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(photo.x, photo.y);
            c.lineTo(photo.x + photo.w, photo.y + photo.h);
            c.moveTo(photo.x + photo.w, photo.y);
            c.lineTo(photo.x, photo.y + photo.h);
            c.stroke();
            font(c, 30 * k, FACES.marker, 'bold');
            c.fillStyle = ink;
            c.textAlign = 'center';
            c.fillText('no photo', cx, cy + 10);
            c.textAlign = 'left';
          }
          c.strokeStyle = rgba(ink, 0.8);
          c.lineWidth = 2;
          c.strokeRect(photo.x, photo.y, photo.w, photo.h);
          const tape = p('tape');
          if (tape > 0) {
            c.fillStyle = rgba(P.lineStrong, 0.3 * Math.min(1, tape * 2));
            for (const [x, turn] of [[photo.x, -0.6], [photo.x + photo.w, 0.6]] as const) {
              c.save();
              c.translate(x, photo.y);
              c.rotate(turn);
              c.fillRect(-60 * k, -16 * k, 120 * k, 32 * k);
              c.restore();
            }
          }
          c.restore();
        }

        const pi = p('issuer');
        if (pi > 0) {
          c.save();
          c.beginPath();
          c.rect(issuerAt.x - 12, issuerAt.y - 70 * k, issuerW * easeInOut(pi) + 12, 100 * k);
          c.clip();
          c.drawImage(spray, issuerAt.x - 12, issuerAt.y - 56 * k);
          c.restore();
        }

        // The target's name, written in marker, left to right.
        const pt = p('title');
        if (pt > 0) {
          font(c, 40 * k, FACES.marker, 'bold');
          c.fillStyle = ink;
          const widths = titleLines.map((line) => c.measureText(line).width);
          let left = widths.reduce((a, b) => a + b, 0) * pt;
          titleLines.forEach((line, index) => {
            if (left <= 0) return;
            const y = titleTop + 40 * k * (0.9 + index * 1.1);
            c.save();
            c.beginPath();
            c.rect(main.x - 4, y - 46 * k, Math.min(left, widths[index]!) + 8, 60 * k);
            c.clip();
            c.fillText(line, main.x, y);
            c.restore();
            left -= widths[index]!;
          });
        }

        const pc = p('circle');
        if (pc > 0) {
          c.save();
          c.strokeStyle = rgba(P.danger, 0.85);
          c.lineWidth = 7 * k;
          c.lineCap = 'round';
          c.lineJoin = 'round';
          c.setLineDash([ring.length * easeInOut(pc), ring.length]);
          c.beginPath();
          ring.points.forEach(([x, y], index) => (index ? c.lineTo(x, y) : c.moveTo(x, y)));
          c.stroke();
          c.restore();
        }

        for (const item of items) {
          const pi = p(item.beat);
          if (pi <= 0) continue;
          if (item.hand === 'typed') {
            font(c, item.size, FACES.typewriter, 'bold');
            const advance = c.measureText('M').width;
            revealLines(item.lines, Math.floor(pi * charCount(item.lines) + 1e-9)).forEach((line, row) => {
              for (let index = 0; index < line.length; index += 1) {
                c.globalAlpha = 0.68 + 0.32 * noise(seed, index, row + item.y);
                c.fillStyle = item.colour;
                c.fillText(line[index]!, item.x + index * advance, item.y + row * item.leading + (noise(index, row, item.y) - 0.5) * 2.4);
              }
            });
            c.globalAlpha = 1;
          } else {
            font(c, item.size, FACES.marker, 'bold');
            c.fillStyle = item.colour;
            const widths = item.lines.map((line) => c.measureText(line).width);
            let left = widths.reduce((a, b) => a + b, 0) * pi;
            if (item.box) {
              c.strokeStyle = item.colour;
              c.lineWidth = 2.5;
              c.strokeRect(item.x - item.size * 1.1, item.y - item.size * 0.72, item.size * 0.72, item.size * 0.72);
            }
            item.lines.forEach((line, row) => {
              if (left <= 0) return;
              c.save();
              c.beginPath();
              c.rect(item.x - 4, item.y + row * item.leading - item.size * 1.2, Math.min(left, widths[row]!) + 8, item.size * 1.6);
              c.clip();
              c.fillText(line, item.x, item.y + row * item.leading);
              c.restore();
              left -= widths[row]!;
            });
          }
        }

        const ps = p('stamp');
        if (ps > 0) {
          const scale = 1.7 - 0.7 * easeBack(ps);
          c.save();
          c.globalAlpha = Math.min(1, ps * 3) * 0.9;
          c.globalCompositeOperation = 'multiply';
          c.translate(W - stampW / 2 - (wide ? 50 : 70), H - (wide ? 86 : 120));
          c.rotate(-0.12);
          c.scale(scale, scale);
          c.drawImage(stamp, -stampW / 2, -stampH / 2);
          c.restore();
        }
        c.restore();

        drawCamcorder(c, { W, H, k, t, open, clock: datelineAt(script, t), grain, paper, ink, red: P.danger });
      };
    },
  };
}
