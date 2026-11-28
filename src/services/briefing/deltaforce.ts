/**
 * The Deltaforce briefing: an encrypted dispatch.
 *
 * The rank's sigil — Assailant, Conjurer or Vessel, the three TNG Staff sent on 28 Nov 2026 — is
 * traced in light at the centre, stroke by stroke, flares, and moves aside. The mission's picture
 * fills its outer triangle, and every line of the dispatch decrypts out of a run of noise. It
 * ends with END OF DISPATCH and the sigil pulsing once more. Original work on a triangular lattice;
 * the only borrowed thing is the faction's own sigils.
 */

import type { BriefingScript } from '../../domain/briefing';
import { DELTA_RANK_LABELS } from '../../domain/sigils';
import { datelineAt, easeInOut, easeOut, progress } from '../../domain/briefing-timeline';
import { decrypt, drawSigil, sigilOuterPath } from './emblems';
import { FACES, Flow, coverPicture, font, loadFaces, makeCanvas, rgba, wrap, type BriefingAssets, type PreparedPainter } from './kit';

interface Item {
  readonly beat: string;
  readonly label: string;
  readonly lines: readonly string[];
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly leading: number;
  readonly indent: number;
  readonly colour: string;
  readonly bullet: boolean;
}

export async function prepareDeltaforce(script: BriefingScript, assets: BriefingAssets): Promise<PreparedPainter> {
  const P = assets.palette;
  const { width: W, height: H, seed, rank } = script;
  const wide = script.shape === 'wide';
  const k = wide ? 1.15 : 1.5;
  const margin = 48;
  await loadFaces([`bold 44px ${FACES.stencil}`, `16px ${FACES.mono}`]);
  const { context: m } = makeCanvas(8, 8);

  // Where the sigil is traced, and where it settles once the dispatch begins.
  const start = { cx: W / 2, cy: H / 2, size: Math.min(W, H) * 0.86 };
  const home = wide ? { cx: W * 0.77, cy: H * 0.52, size: H * 0.82 } : { cx: W / 2, cy: H * 0.3, size: W * 0.66 };

  // ── Layout ────────────────────────────────────────────────────────────────────────────────
  const flow = wide ? new Flow(margin, W * 0.55 - margin, 116, H - 70) : new Flow(margin + 10, W - margin * 2 - 20, H * 0.5, H - 110);
  let full = false;
  const items: Item[] = [];
  const place = (beat: string, text: string, o: { size: number; colour: string; gap: number; label?: string; indent?: number; maxLines?: number; face?: string; bullet?: boolean }): boolean => {
    if (!text || full) return false;
    const size = o.size * k;
    const indent = (o.indent ?? 0) * k;
    const leading = size * 1.3;
    font(m, size, o.face ?? FACES.mono, o.face ? 'bold' : 400);
    const lines = wrap(m, text, flow.width - indent, o.maxLines ?? 1);
    const top = flow.take(lines.length * leading, o.gap * k);
    if (top === null) {
      full = true;
      return false;
    }
    items.push({ beat, label: o.label ?? '', lines, x: flow.x, y: top + size, size, leading, indent, colour: o.colour, bullet: o.bullet ?? false });
    return true;
  };

  place('title', script.title.toUpperCase(), { size: wide ? 40 : 44, colour: P.text, gap: 0, maxLines: 2, face: FACES.stencil });
  place('kicker', script.kicker.toUpperCase(), { size: 15, colour: P.accentBright, gap: 6 });
  place('dateline', datelineAt(script, 0), { size: 16, colour: P.text, gap: 20 });
  font(m, 14 * k, FACES.mono);
  const labelIndent = m.measureText('RECOMMENDED  ').width / k;
  script.facts.forEach((fact, index) => place(`fact-${index}`, fact.value, { size: 14, colour: P.text, gap: 5, label: fact.label.toUpperCase(), indent: labelIndent }));
  const summary = place('summary', script.summary, { size: 13, colour: P.textSoft, gap: 14, maxLines: 3 });
  const head = script.objectives.length > 0 && !full && flow.take(24 * k, 16) !== null;
  const headY = flow.y;
  let objectives = 0;
  if (head) {
    script.objectives.forEach((line, index) => {
      if (index === objectives && place(`objective-${index}`, line, { size: 14, colour: P.text, gap: 5, indent: 22, maxLines: 2, bullet: true })) objectives += 1;
    });
  }
  const rewards = place('rewards', script.rewards.join(' · '), { size: 14, colour: P.text, gap: 12, label: 'PAYMENT', indent: labelIndent, maxLines: 2 });
  let complications = 0;
  script.complications.forEach((line, index) => {
    if (index === complications && place(`complication-${index}`, line, { size: 13, colour: P.textSoft, gap: index === 0 ? 10 : 4, label: 'WARNING', indent: labelIndent, maxLines: 2 })) complications += 1;
  });
  const hosts = place('hosts', script.hosts.join('  '), { size: 14, colour: P.text, gap: 10, label: 'HANDLER', indent: labelIndent });

  const fitted: BriefingScript = {
    ...script,
    summary: summary ? script.summary : '',
    objectives: script.objectives.slice(0, objectives),
    rewards: rewards ? script.rewards : [],
    complications: script.complications.slice(0, complications),
    hosts: hosts ? script.hosts : [],
  };

  // ── Drawn once ────────────────────────────────────────────────────────────────────────────
  // A triangular lattice, brightest around where the sigil settles.
  const { canvas: lattice, context: l } = makeCanvas(W, H);
  l.strokeStyle = rgba(P.accent, 0.07);
  l.lineWidth = 1;
  const step = 56;
  const rise = step * Math.sqrt(3);
  l.beginPath();
  for (let y = 0; y <= H; y += rise / 2) {
    l.moveTo(0, y);
    l.lineTo(W, y);
  }
  for (let x = -H; x <= W + H; x += step) {
    l.moveTo(x, 0);
    l.lineTo(x + H / Math.sqrt(3), H);
    l.moveTo(x, 0);
    l.lineTo(x - H / Math.sqrt(3), H);
  }
  l.stroke();
  const fade = l.createRadialGradient(home.cx, home.cy, home.size * 0.2, home.cx, home.cy, Math.max(W, H) * 0.8);
  fade.addColorStop(0, rgba(P.ground, 0));
  fade.addColorStop(1, rgba(P.ground, 0.95));
  l.fillStyle = fade;
  l.fillRect(0, 0, W, H);

  const box = { w: home.size * 0.78, h: home.size * 0.72 };
  const photo = assets.picture ? coverPicture(assets.picture, box.w, box.h, 'grayscale(1) contrast(1.4) brightness(0.9)', 0.15) : null;
  if (photo) {
    const tint = photo.getContext('2d');
    if (tint) {
      tint.globalCompositeOperation = 'color';
      tint.fillStyle = rgba(P.accent, 0.6);
      tint.fillRect(0, 0, box.w, box.h);
    }
  }
  const rankLabel = `SIGIL · ${DELTA_RANK_LABELS[rank].toUpperCase()}  //  ENCRYPTED DISPATCH`;

  return {
    fitted,
    paint: (timeline) => (c, t) => {
      const p = (id: string) => progress(timeline, id, t);
      c.fillStyle = P.ground;
      c.fillRect(0, 0, W, H);
      c.globalAlpha = easeOut(p('open'));
      c.drawImage(lattice, 0, 0);
      c.globalAlpha = 1;

      // The sigil: traced at the centre, flared, then moved to where it lives for the dispatch.
      const settle = easeInOut(p('settle'));
      const pose = {
        cx: start.cx + (home.cx - start.cx) * settle,
        cy: start.cy + (home.cy - start.cy) * settle,
        size: start.size + (home.size - start.size) * settle,
      };
      const pp = easeOut(p('picture'));
      if (photo && pp > 0) {
        // Clipped to the triangle where it is now, so the picture rides with the sigil as it moves.
        c.save();
        c.clip(sigilOuterPath(rank, pose));
        c.globalAlpha = pp * 0.85;
        const scale = (1.08 - 0.08 * pp) * (pose.size / home.size);
        c.translate(pose.cx, pose.cy + pose.size * 0.08);
        c.scale(scale, scale);
        c.drawImage(photo, -box.w / 2, -box.h / 2);
        c.restore();
      }
      const flare = Math.sin(Math.PI * p('flare'));
      const pulse = Math.sin(Math.PI * p('stamp'));
      drawSigil(c, rank, {
        ...pose,
        colour: P.accent,
        progress: easeInOut(p('sigil')),
        glow: 0.35 + flare * 0.9 + pulse * 0.7,
        innerAlpha: photo ? 1 - 0.55 * pp : 1,
      });

      // The header.
      const pf = easeOut(p('frame'));
      if (pf > 0) {
        c.save();
        c.globalAlpha = pf;
        font(c, 24 * k, FACES.stencil, 'bold');
        c.letterSpacing = `${9 * k}px`;
        c.fillStyle = P.accent;
        c.fillText(script.issuer.toUpperCase(), margin, 54 * k);
        c.letterSpacing = '0px';
        font(c, 12 * k, FACES.mono);
        c.fillStyle = P.textDim;
        c.fillText(rankLabel, margin, 76 * k);
        c.fillStyle = P.line;
        c.fillRect(margin, 88 * k, (W - margin * 2) * pf, 1);
        c.restore();
      }

      if (head && p('objectives') > 0) {
        c.save();
        c.globalAlpha = easeOut(p('objectives'));
        font(c, 13 * k, FACES.mono);
        c.letterSpacing = `${5 * k}px`;
        c.fillStyle = P.accentBright;
        c.fillText('OBJECTIVES', flow.x, headY - 8 * k);
        c.restore();
      }

      for (const item of items) {
        const pi = p(item.beat);
        if (pi <= 0) continue;
        const face = item.beat === 'title' ? FACES.stencil : FACES.mono;
        font(c, item.size, face, item.beat === 'title' ? 'bold' : 400);
        if (item.label) {
          c.fillStyle = P.textFaint;
          c.fillText(item.label, item.x, item.y);
        }
        if (item.bullet) {
          const s = item.size * 0.34;
          const bx = item.x + s;
          const by = item.y - item.size * 0.36;
          c.fillStyle = P.accent;
          c.beginPath();
          c.moveTo(bx, by - s);
          c.lineTo(bx + s, by + s * 0.8);
          c.lineTo(bx - s, by + s * 0.8);
          c.closePath();
          c.fill();
        }
        const source = item.beat === 'dateline' ? [datelineAt(script, t)] : item.lines;
        const whole = source.join(' ');
        const out = decrypt(whole, pi, t, seed + item.y);
        // Split the decrypting text back into its lines, the resolved part in the item's colour
        // and the run of noise ahead of it in the accent.
        let at = 0;
        source.forEach((line, row) => {
          const shown = out.text.slice(at, at + line.length);
          const clearUpTo = Math.max(0, out.text.length - out.noisy - at);
          const x = item.x + item.indent;
          const y = item.y + row * item.leading;
          c.fillStyle = item.colour;
          c.fillText(shown.slice(0, clearUpTo), x, y);
          if (shown.length > clearUpTo) {
            c.fillStyle = P.accentBright;
            c.fillText(shown.slice(clearUpTo), x + c.measureText(shown.slice(0, clearUpTo)).width, y);
          }
          at += line.length + 1;
        });
      }

      const ps = p('stamp');
      if (ps > 0) {
        font(c, 13 * k, FACES.mono);
        c.letterSpacing = `${6 * k}px`;
        c.fillStyle = P.accent;
        c.textAlign = 'center';
        const end = decrypt('— END OF DISPATCH —', Math.min(1, ps * 1.6), t, seed + 7);
        c.fillText(end.text, home.cx, wide ? H - 28 : H - 56);
        c.textAlign = 'left';
        c.letterSpacing = '0px';
      }
    },
  };
}
