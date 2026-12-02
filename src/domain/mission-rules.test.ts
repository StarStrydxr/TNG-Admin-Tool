import { describe, expect, it } from 'vitest';

import {
  DEFAULT_MISSION_RULES,
  MISSION_RULE_KEYS,
  MISSION_RULE_LABELS,
  MISSION_RULE_NOTES,
  composeLocation,
  parseMissionRules,
  roundToStep,
} from './mission-rules';
import { parseSettings } from './settings-parse';

describe('the mission rules setting', () => {
  it('is absent from an older config and parses to every rule at its default', () => {
    expect(parseSettings({}).missionRules).toEqual(DEFAULT_MISSION_RULES);
    expect(parseMissionRules('nonsense')).toEqual(DEFAULT_MISSION_RULES);
  });

  it('reads each rule back as saved, and only 5 or 10 as a step', () => {
    const off = parseMissionRules({
      japanLocation: false,
      knownClients: false,
      noBriefing: false,
      complications: false,
      noExtras: false,
      roundCr: false,
      crStep: 10,
    });
    expect(Object.values(off).filter((value) => value === true)).toEqual([]);
    expect(off.crStep).toBe(10);
    expect(parseMissionRules({ crStep: 7 }).crStep).toBe(5);
    expect(parseMissionRules({ noBriefing: 'yes' }).noBriefing).toBe(DEFAULT_MISSION_RULES.noBriefing);
  });

  it('has a label and a note for every toggle', () => {
    for (const key of MISSION_RULE_KEYS) {
      expect(MISSION_RULE_LABELS[key], key).toBeTruthy();
      expect(MISSION_RULE_NOTES[key], key).toBeTruthy();
    }
  });
});

describe('rounding CR to a step', () => {
  it('lands on the nearest multiple inside the band', () => {
    expect(roundToStep(37, 5, 30, 50)).toBe(35);
    expect(roundToStep(38, 5, 30, 50)).toBe(40);
    expect(roundToStep(173, 10, 100, 200)).toBe(170);
    expect(roundToStep(175, 10, 100, 200)).toBe(180);
  });

  it('stays inside the band when the nearest multiple would leave it', () => {
    expect(roundToStep(204, 10, 101, 204)).toBe(200);
    expect(roundToStep(21, 10, 21, 40)).toBe(30);
  });

  it('keeps the step when the band is too narrow to hold one', () => {
    expect(roundToStep(43, 5, 41, 44)).toBe(45);
  });

  it('never turns a reward into nothing, and leaves nothing as nothing', () => {
    expect(roundToStep(2, 5, 1, 3)).toBe(5);
    expect(roundToStep(0, 5, 0, 0)).toBe(0);
  });

  it('gives only multiples of the step for every value in a band', () => {
    for (const step of [5, 10]) {
      for (let value = 30; value <= 300; value += 1) {
        expect(roundToStep(value, step, 30, 300) % step).toBe(0);
      }
    }
  });
});

describe('a composed location', () => {
  it('is the place alone, or the site in the place', () => {
    expect(composeLocation('', 'Sendai')).toBe('Sendai');
    expect(composeLocation('A hospital', 'Sendai')).toBe('A hospital in Sendai');
    expect(composeLocation(' A shrine ', ' Nikko ')).toBe('A shrine in Nikko');
    expect(composeLocation('A pier', '')).toBe('A pier');
  });
});
