import { describe, expect, it } from 'vitest';

import {
  BRIEFING_SHAPES,
  BRIEFING_STYLES,
  DEFAULT_BRIEFING,
  DEFAULT_SECTIONS,
  briefingScript,
  clip,
  clockText,
  isUnPact,
  parseBriefingSettings,
  type BriefingSettings,
} from './briefing';
import {
  MAX_INTRO,
  buildBriefingTimeline,
  datelineAt,
  fadeOut,
  filmFrameTimes,
  progress,
  typedText,
} from './briefing-timeline';
import type { Mission } from './entities';
import { parseEntity } from './entities-parse';
import { accentTokens, buildThemeTokens, defaultSeed } from './theme';

function mission(extra: Record<string, unknown> = {}): Mission {
  return parseEntity(
    {
      kind: 'mission',
      id: 'm-1',
      name: 'The Shibuya Line',
      grade: 'grade-3',
      missionType: 'Extermination',
      recommendedGrade: 'Grade 3 and Below',
      location: 'A nine-floor apartment block',
      client: 'The building manager',
      slots: '0/4',
      briefing: 'Three tenants have stopped answering their doors.',
      trueSituation: 'SECRET-TRUE-SITUATION',
      veil: 'SECRET-VEIL',
      support: 'SECRET-SUPPORT',
      objectives: ['Clear floors four to six', 'Bring the tenants out'],
      complications: ['A witness who will not leave'],
      rewards: ['31 CR', '3 TP'],
      hosts: ['@host'],
      ...extra,
    },
    'm-1',
  ) as Mission;
}

const settings = (patch: Partial<BriefingSettings> = {}): BriefingSettings => ({ ...DEFAULT_BRIEFING, ...patch });
const none = { title: '', dateline: '' };
const everything = { ...DEFAULT_SECTIONS, complications: true };

describe('the briefing script', () => {
  // ⚠️ A film has no spoiler tags, exactly like the card (CLAUDE.md §9).
  it('never carries a GM-only line, in any style or shape', () => {
    for (const style of BRIEFING_STYLES) {
      for (const shape of BRIEFING_SHAPES) {
        const text = JSON.stringify(briefingScript(mission(), settings({ style, shape }), none, everything));
        expect(text).not.toMatch(/SECRET-/);
      }
    }
  });

  it('defaults the issuer by style, and keeps what was typed', () => {
    expect(briefingScript(mission(), settings({ style: 'military' }), none, everything).issuer).toBe('UN-PACT');
    expect(briefingScript(mission(), settings({ style: 'formal' }), none, everything).issuer).toBe('Jujutsu Academy');
    const custom = settings({ style: 'formal', issuers: { ...DEFAULT_BRIEFING.issuers, formal: 'Masami Clan' } });
    expect(briefingScript(mission(), custom, none, everything).issuer).toBe('Masami Clan');
  });

  it('runs a clock on the default dateline, and shows a typed one as typed', () => {
    const script = briefingScript(mission(), settings(), none, everything);
    expect(script.clockStart).not.toBeNull();
    expect(datelineAt(script, 0)).not.toBe(datelineAt(script, 2));
    const typed = briefingScript(mission(), settings(), { title: '', dateline: 'Day 3 — 06:30' }, everything);
    expect(typed.clockStart).toBeNull();
    expect(datelineAt(typed, 5)).toBe('Day 3 — 06:30');
  });

  it('is the same every time for the same mission', () => {
    const a = briefingScript(mission(), settings(), none, everything);
    const b = briefingScript(mission(), settings(), none, everything);
    expect(a).toEqual(b);
    expect(briefingScript(mission({ id: 'm-2' }), settings(), none, everything).seed).not.toBe(a.seed);
  });

  it('leaves out what was switched off', () => {
    const script = briefingScript(mission(), settings(), none, { ...everything, objectives: false, rewards: false });
    expect(script.objectives).toEqual([]);
    expect(script.rewards).toEqual([]);
    expect(script.complications.length).toBe(1);
  });

  it('cuts long text at a word', () => {
    expect(clip('one two three four five six', 14)).toBe('one two three…');
    expect(clip('short', 14)).toBe('short');
    expect(clockText(3661)).toBe('01:01:01');
    expect(clockText(86400 + 5)).toBe('00:00:05');
  });

  it('parses saved settings, falling back on anything it does not know', () => {
    expect(parseBriefingSettings(undefined)).toEqual(DEFAULT_BRIEFING);
    const parsed = parseBriefingSettings({ style: 'formal', shape: 'tall', loop: true, issuers: { militia: 'Free Cell', formal: 7 } });
    expect(parsed.style).toBe('formal');
    expect(parsed.shape).toBe('tall');
    expect(parsed.loop).toBe(true);
    expect(parsed.issuers.militia).toBe('Free Cell');
    expect(parsed.issuers.formal).toBe('Jujutsu Academy');
    expect(parseBriefingSettings({ style: 'cinematic' }).style).toBe('military');
  });
});

describe('faction colours, ranks and the crest', () => {
  it('gives UN-PACT its emblem orange and Deltaforce its sigil green by default', () => {
    expect(DEFAULT_BRIEFING.accents.military).toBe('#ffc800');
    expect(DEFAULT_BRIEFING.accents.deltaforce).toBe('#00ff00');
    expect(DEFAULT_BRIEFING.accents.formal).toBe('');
  });

  it('keeps a valid colour or a deliberate blank, and nothing else', () => {
    const parsed = parseBriefingSettings({ accents: { military: '#FF8800', militia: 'red', formal: '' }, rank: 'vessel', crest: false });
    expect(parsed.accents.military).toBe('#ff8800');
    expect(parsed.accents.militia).toBe('');
    expect(parsed.accents.deltaforce).toBe('#00ff00');
    expect(parsed.rank).toBe('vessel');
    expect(parsed.crest).toBe(false);
    expect(parseBriefingSettings({ rank: 'general' }).rank).toBe('assailant');
  });

  it('shows the UN-PACT crest only when UN-PACT is the issuer', () => {
    expect(briefingScript(mission(), settings(), none, everything).crest).toBe(true);
    const other = settings({ issuers: { ...DEFAULT_BRIEFING.issuers, military: 'Task Force 9' } });
    expect(briefingScript(mission(), other, none, everything).crest).toBe(false);
    expect(briefingScript(mission(), settings({ crest: false }), none, everything).crest).toBe(false);
    expect(briefingScript(mission(), settings({ style: 'formal' }), none, everything).crest).toBe(false);
    expect(isUnPact('UN-PACT')).toBe(true);
    expect(isUnPact('un pact command')).toBe(true);
    expect(isUnPact('Unpacked')).toBe(false);
  });

  it('flashes the crest at the start of the UN-PACT film, and not otherwise', () => {
    const withCrest = buildBriefingTimeline(briefingScript(mission(), settings(), none, everything), false);
    expect(withCrest.beats['crest']).toBeDefined();
    const without = buildBriefingTimeline(briefingScript(mission(), settings({ crest: false }), none, everything), false);
    expect(without.beats['crest']).toBeUndefined();
  });

  it('traces the Deltaforce sigil before the dispatch decrypts', () => {
    const script = briefingScript(mission(), settings({ style: 'deltaforce', rank: 'conjurer' }), none, everything);
    expect(script.rank).toBe('conjurer');
    expect(script.issuer).toBe('Deltaforce');
    const timeline = buildBriefingTimeline(script, false);
    const sigil = timeline.beats['sigil']!;
    expect(timeline.beats['title']!.start).toBeGreaterThanOrEqual(sigil.start + sigil.duration);
    expect(typedText(timeline, 'title', script.title, timeline.intro)).toBe(script.title);
  });

  it('swaps only the accent tokens', () => {
    const tokens = buildThemeTokens(defaultSeed());
    const swapped = accentTokens(tokens, '#00ff00');
    expect(swapped['--color-cursed-500']).toBe('#00ff00');
    expect(swapped['--color-cursed-400']).not.toBe(tokens['--color-cursed-400']);
    for (const key of Object.keys(tokens).filter((name) => !name.includes('cursed'))) expect(swapped[key]).toBe(tokens[key]);
  });
});

describe('the briefing timeline', () => {
  it('ends every beat by the end of the entrance, in every style', () => {
    for (const style of BRIEFING_STYLES) {
      const script = briefingScript(mission(), settings({ style }), none, everything);
      const timeline = buildBriefingTimeline(script, false);
      for (const beat of Object.values(timeline.beats)) {
        expect(beat.start).toBeGreaterThanOrEqual(0);
        expect(beat.start + beat.duration).toBeLessThanOrEqual(timeline.intro + 1e-9);
      }
      expect(timeline.total).toBeCloseTo(timeline.intro + timeline.hold);
      expect(timeline.beats['stamp']).toBeDefined();
    }
  });

  it('types every line in full by the time the film holds', () => {
    const script = briefingScript(mission(), settings(), none, everything);
    const timeline = buildBriefingTimeline(script, false);
    expect(typedText(timeline, 'objective-0', script.objectives[0]!, 0)).toBe('');
    expect(typedText(timeline, 'objective-0', script.objectives[0]!, timeline.intro)).toBe(script.objectives[0]);
    const beat = timeline.beats['objective-0']!;
    const half = typedText(timeline, 'objective-0', script.objectives[0]!, beat.start + beat.duration / 2);
    expect(half.length).toBeGreaterThan(0);
    expect(half.length).toBeLessThan(script.objectives[0]!.length);
  });

  it('plays a crammed posting faster rather than longer', () => {
    const long = 'A sentence that goes on for quite a while about what must be done there';
    const crammed = mission({ objectives: Array(5).fill(long), complications: Array(3).fill(long), briefing: long.repeat(4) });
    for (const style of BRIEFING_STYLES) {
      const timeline = buildBriefingTimeline(briefingScript(crammed, settings({ style }), none, everything), false);
      expect(timeline.intro).toBeLessThanOrEqual(MAX_INTRO + 1e-9);
    }
  });

  it('lays the objectives out in order', () => {
    const script = briefingScript(mission(), settings({ style: 'formal' }), none, everything);
    const timeline = buildBriefingTimeline(script, false);
    expect(timeline.beats['objective-1']!.start).toBeGreaterThan(timeline.beats['objective-0']!.start);
    expect(timeline.beats['stamp']!.start).toBeGreaterThan(timeline.beats['objective-1']!.start);
  });

  it('fades to nothing when looping, and not otherwise', () => {
    const script = briefingScript(mission(), settings(), none, everything);
    const looped = buildBriefingTimeline(script, true);
    expect(fadeOut(looped, looped.total)).toBeCloseTo(0, 9);
    expect(fadeOut(looped, looped.intro)).toBe(1);
    const once = buildBriefingTimeline(script, false);
    expect(fadeOut(once, once.total)).toBe(1);
    expect(progress(once, 'no-such-beat', 3)).toBe(0);
  });

  it('drops the seam frame when looping', () => {
    expect(filmFrameTimes(1, 10, false).length).toBe(11);
    expect(filmFrameTimes(1, 10, true).length).toBe(10);
  });
});
