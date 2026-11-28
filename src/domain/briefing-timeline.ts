/**
 * When each part of a briefing film appears.
 *
 * A film is a list of **beats** — `title`, `fact-2`, `objective-0`, `stamp` — each with a start
 * and a duration. The painters in `services/briefing/` ask how far through a beat they are at
 * time `t` and draw accordingly; nothing here knows what a beat looks like. Pure (CLAUDE.md §3),
 * so the schedule is tested rather than eyeballed.
 *
 * Text that is **typed** gets a duration from its length, so a long objective takes longer than
 * a short one, exactly as a typewriter would. If a posting is long enough that the whole film
 * would drag, every beat is compressed together — the order and the rhythm survive, the film
 * just plays faster — so the entrance never runs past `MAX_INTRO`.
 */

import { clockText, type BriefingScript, type BriefingStyle } from './briefing';

export interface Beat {
  readonly start: number;
  readonly duration: number;
}

export interface BriefingTimeline {
  readonly beats: Readonly<Record<string, Beat>>;
  /** When the last beat ends. */
  readonly intro: number;
  readonly hold: number;
  /** The fade back to nothing, when looping. */
  readonly outro: number;
  readonly total: number;
  readonly loop: boolean;
}

/** The longest an entrance may run before everything is played faster. */
export const MAX_INTRO = 14;
/** How long the finished briefing stays on screen. */
export const BRIEFING_HOLD = 3.5;
export const BRIEFING_OUTRO = 0.6;

/** Characters per second, per style: the military feed is quick, the militia's machine is not. */
const TYPE_SPEED: Record<BriefingStyle, number> = { military: 44, deltaforce: 0, militia: 30, formal: 0 };
/** Characters a second resolving out of noise, in the Deltaforce film. */
const DECRYPT_SPEED = 48;
/** A handwritten line goes in at this many characters a second. */
const WRITE_SPEED = 20;

class Sequencer {
  readonly beats: Record<string, Beat> = {};
  cursor = 0;

  /** A beat at a fixed time, leaving the cursor where it is. */
  at(id: string, start: number, duration: number): void {
    this.beats[id] = { start, duration };
  }

  /** A beat after the last one in sequence, `gap` seconds later. Moves the cursor to its end. */
  then(id: string, duration: number, gap = 0): void {
    const start = this.cursor + gap;
    this.beats[id] = { start, duration };
    this.cursor = start + duration;
  }

  typed(id: string, text: string, cps: number, gap = 0.12): void {
    if (text) this.then(id, Math.max(0.2, text.length / cps), gap);
  }
}

function military(script: BriefingScript, seq: Sequencer): void {
  const cps = TYPE_SPEED.military;
  seq.at('open', 0, 0.55);
  // The UN-PACT crest flashes up as the static clears, then gives way to the feed.
  if (script.crest) seq.at('crest', 0.3, 1.2);
  seq.at('frame', 0.2, 0.8);
  // Short: every frame of the push-in changes the whole picture, which is most of a GIF's size.
  seq.at('picture', 0.45, 2.2);
  seq.at('reticle', 1.2, 1.3);
  seq.at('coords', 1.7, script.coordinates.length / 40);
  seq.at('title', 1.5, 0.7);
  seq.cursor = 2.1;
  seq.typed('kicker', script.kicker, 40, 0);
  seq.typed('dateline', datelineAt(script, 0), cps, 0.35);
  script.facts.forEach((fact, index) => seq.typed(`fact-${index}`, `${fact.label} ${fact.value}`, cps));
  seq.typed('summary', script.summary, cps * 2.2, 0.3);
  if (script.objectives.length) seq.then('objectives', 0.35, 0.35);
  script.objectives.forEach((line, index) => seq.typed(`objective-${index}`, line, cps * 1.3));
  seq.typed('rewards', script.rewards.join(' · '), cps * 1.3, 0.25);
  script.complications.forEach((line, index) =>
    seq.typed(`complication-${index}`, line, cps * 1.3, index === 0 ? 0.25 : 0.12),
  );
  seq.typed('hosts', script.hosts.join('  '), cps, 0.2);
  seq.then('stamp', 0.45, 0.35);
}

function deltaforce(script: BriefingScript, seq: Sequencer): void {
  const cps = DECRYPT_SPEED;
  seq.at('open', 0, 0.5);
  // The sigil is traced at the centre, flares, then moves aside for the dispatch.
  seq.at('sigil', 0.25, 2.1);
  seq.at('flare', 2.35, 0.45);
  seq.at('settle', 2.6, 0.7);
  seq.at('frame', 2.7, 0.6);
  seq.at('picture', 2.9, 0.8);
  seq.cursor = 3.0;
  seq.typed('title', script.title, cps * 0.8, 0);
  seq.typed('kicker', script.kicker, cps, 0.1);
  seq.typed('dateline', datelineAt(script, 0), cps, 0.2);
  script.facts.forEach((fact, index) => seq.typed(`fact-${index}`, `${fact.label} ${fact.value}`, cps, 0.08));
  seq.typed('summary', script.summary, cps * 2, 0.2);
  if (script.objectives.length) seq.then('objectives', 0.3, 0.25);
  script.objectives.forEach((line, index) => seq.typed(`objective-${index}`, line, cps * 1.4, 0.08));
  seq.typed('rewards', script.rewards.join(' · '), cps * 1.4, 0.2);
  script.complications.forEach((line, index) => seq.typed(`complication-${index}`, line, cps * 1.4, index === 0 ? 0.2 : 0.08));
  seq.typed('hosts', script.hosts.join('  '), cps, 0.15);
  seq.then('stamp', 0.6, 0.3);
}

function militia(script: BriefingScript, seq: Sequencer): void {
  const cps = TYPE_SPEED.militia;
  seq.at('open', 0, 0.45);
  seq.at('frame', 0, 0.35);
  seq.at('picture', 0.35, 0.45);
  seq.at('tape', 0.75, 0.25);
  seq.at('issuer', 0.9, 0.8);
  seq.cursor = 1.6;
  seq.then('title', Math.max(0.6, script.title.length / WRITE_SPEED));
  seq.then('circle', 0.7, 0.05);
  script.facts.forEach((fact, index) =>
    seq.typed(`fact-${index}`, `${fact.label}: ${fact.value}`, cps, index === 0 ? 0.2 : 0.1),
  );
  seq.typed('summary', script.summary, cps * 2.2, 0.25);
  script.objectives.forEach((line, index) =>
    seq.then(`objective-${index}`, Math.max(0.35, line.length / (WRITE_SPEED * 1.6)), index === 0 ? 0.3 : 0.12),
  );
  if (script.rewards.length) {
    seq.then('rewards', Math.max(0.4, script.rewards.join(', ').length / (WRITE_SPEED * 1.6)), 0.2);
  }
  script.complications.forEach((line, index) => seq.typed(`complication-${index}`, line, cps * 1.4));
  seq.typed('hosts', script.hosts.join(', '), cps, 0.15);
  seq.then('stamp', 0.35, 0.3);
}

function formal(script: BriefingScript, seq: Sequencer): void {
  // Nothing is typed: each line is set in place, the way a printed order arrives.
  seq.at('open', 0, 1);
  seq.at('frame', 0, 1);
  seq.at('issuer', 0.6, 0.9);
  seq.at('rule', 0.8, 0.8);
  seq.at('title', 1.4, 0.8);
  seq.at('kicker', 1.9, 0.6);
  seq.cursor = 2.3;
  script.facts.forEach((_, index) => seq.then(`fact-${index}`, 0.5, index === 0 ? 0 : -0.3));
  if (script.summary) seq.then('summary', 0.8, 0.05);
  if (script.objectives.length) seq.then('objectives', 0.4, 0.1);
  script.objectives.forEach((_, index) => seq.then(`objective-${index}`, 0.5, -0.28));
  if (script.rewards.length) seq.then('rewards', 0.5, 0.05);
  script.complications.forEach((_, index) => seq.then(`complication-${index}`, 0.5, index === 0 ? 0.05 : -0.28));
  if (script.hosts.length) seq.then('hosts', 0.6, 0.1);
  seq.then('stamp', 0.55, 0.25);
}

const CHOREOGRAPHY: Record<BriefingStyle, (script: BriefingScript, seq: Sequencer) => void> = {
  military,
  deltaforce,
  militia,
  formal,
};

export function buildBriefingTimeline(script: BriefingScript, loop: boolean): BriefingTimeline {
  const seq = new Sequencer();
  CHOREOGRAPHY[script.style](script, seq);

  const natural = Object.values(seq.beats).reduce((end, beat) => Math.max(end, beat.start + beat.duration), 0);
  const k = natural > MAX_INTRO ? MAX_INTRO / natural : 1;
  const beats: Record<string, Beat> = {};
  for (const [id, beat] of Object.entries(seq.beats)) {
    beats[id] = { start: beat.start * k, duration: beat.duration * k };
  }

  const intro = natural * k;
  const outro = loop ? BRIEFING_OUTRO : 0;
  return { beats, intro, hold: BRIEFING_HOLD, outro, total: intro + BRIEFING_HOLD + outro, loop };
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** 0 before a beat starts, 1 once it has ended, linear between. 0 for a beat the film lacks. */
export function progress(timeline: BriefingTimeline, id: string, t: number): number {
  const beat = timeline.beats[id];
  if (!beat) return 0;
  if (beat.duration <= 0) return t >= beat.start ? 1 : 0;
  return clamp01((t - beat.start) / beat.duration);
}

/** Whether a beat has begun — for a cursor that belongs to the line being typed. */
export function typing(timeline: BriefingTimeline, id: string, t: number): boolean {
  const p = progress(timeline, id, t);
  return p > 0 && p < 1;
}

/** As much of `text` as has been typed by `t`. */
export function typedText(timeline: BriefingTimeline, id: string, text: string, t: number): string {
  return text.slice(0, Math.floor(progress(timeline, id, t) * text.length + 1e-9));
}

/** The block cursor blinks twice a second. */
export function cursorOn(t: number): boolean {
  return Math.floor(t * 4) % 2 === 0;
}

/** 1 through the film, falling to 0 across the outro when looping — the last thing painted. */
export function fadeOut(timeline: BriefingTimeline, t: number): number {
  if (!timeline.loop || t <= timeline.intro + timeline.hold) return 1;
  return clamp01(1 - (t - timeline.intro - timeline.hold) / timeline.outro);
}

/** The dateline as it reads at `t`: a running clock when it is the default, as typed otherwise. */
export function datelineAt(script: BriefingScript, t: number): string {
  return script.clockStart === null ? script.dateline : `${script.dateline} ${clockText(script.clockStart + t)}`;
}

export const easeOut = (x: number) => 1 - (1 - clamp01(x)) ** 3;
export const easeInOut = (x: number) => {
  const v = clamp01(x);
  return v < 0.5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2;
};
/** Overshoots and settles — a stamp hitting paper. */
export const easeBack = (x: number) => {
  const v = clamp01(x);
  const c = 1.9;
  return 1 + (c + 1) * (v - 1) ** 3 + c * (v - 1) ** 2;
};

/** Frame times for an export: every 1/fps to the end, without the seam frame when looping. */
export function filmFrameTimes(total: number, fps: number, loop: boolean): readonly number[] {
  const count = Math.max(1, Math.round(total * fps));
  const frames = Array.from({ length: count + 1 }, (_, index) => Math.min(total, index / fps));
  return loop ? frames.slice(0, -1) : frames;
}

/** Deterministic noise in [0, 1) from integers — grain, jitter and toner specks. */
export function noise(a: number, b = 0, c = 0): number {
  const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return s - Math.floor(s);
}
