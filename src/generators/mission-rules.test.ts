import { describe, expect, it } from 'vitest';

import { DEFAULT_DIFFICULTY_PRESETS, DEFAULT_HOST_REWARDS } from '../domain/difficulty';
import { DEFAULT_MISSION_RULES, type MissionRules } from '../domain/mission-rules';
import { buildTableSet, tableEntries } from '../domain/tables';
import { parseTableFile } from '../domain/tables-parse';
import { draftValue, draftValues, rollDraft, specTableIds } from './draft';
import {
  KNOWN_CLIENT_TABLE,
  NAMED_CLIENT_TABLE,
  missionSpecFor,
  vaultClientEntry,
  withKnownClients,
  type VaultClient,
} from './mission-rules';
import { rollRewards } from './rewards';
import { MISSION_SPEC } from './specs';
import { missionFromDraft } from './to-entity';

const MODULES = import.meta.glob('/data/canon/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const CANON = buildTableSet(Object.keys(MODULES).sort().map((path) => parseTableFile(MODULES[path], 'canon').file));

const ALL_OFF: MissionRules = {
  japanLocation: false,
  knownClients: false,
  noBriefing: false,
  complications: true,
  noExtras: false,
  roundCr: false,
  crStep: 5,
};

const VAULT: readonly VaultClient[] = [
  { id: 'walker', name: 'Walker Masami', faction: 'Sorcerers' },
  { id: 'mori', name: 'Mori Teshigawara', faction: 'Curse Users' },
  { id: 'drifter', name: 'The Drifter', faction: 'Neutral' },
  { id: 'blank', name: '   ', faction: 'Sorcerers' },
];

const keys = (rules: MissionRules) => missionSpecFor(MISSION_SPEC, rules).fields.map((field) => field.key);

describe('the mission spec under the rules', () => {
  it('is the base spec, field for field, with every rule off', () => {
    expect(missionSpecFor(MISSION_SPEC, ALL_OFF)).toEqual(MISSION_SPEC);
  });

  it('drops the briefing, the truth and the three GM extras under the defaults', () => {
    const fields = keys(DEFAULT_MISSION_RULES);
    for (const gone of ['briefing', 'trueSituation', 'veil', 'support', 'payout']) expect(fields).not.toContain(gone);
    expect(fields).toEqual(['faction', 'type', 'location', 'site', 'client', 'objectives', 'complications']);
  });

  it('rolls complications only while that rule is on', () => {
    expect(keys({ ...DEFAULT_MISSION_RULES, complications: false })).not.toContain('complications');
    expect(keys(DEFAULT_MISSION_RULES)).toContain('complications');
  });

  it('points location at Japanese places and client at known clients', () => {
    const spec = missionSpecFor(MISSION_SPEC, DEFAULT_MISSION_RULES);
    expect(spec.fields.find((field) => field.key === 'location')?.tableId).toBe('mission.place');
    expect(spec.fields.find((field) => field.key === 'site')?.tableId).toBe('mission.site');
    expect(spec.fields.find((field) => field.key === 'client')?.tableId).toBe(KNOWN_CLIENT_TABLE);
  });
});

describe('known clients', () => {
  it('are canon\'s named clients, then the vault, without blanks or repeats', () => {
    const set = withKnownClients(CANON, [...VAULT, { id: 'dup', name: 'Deltaforce', faction: '' }]);
    const values = tableEntries(set, KNOWN_CLIENT_TABLE).map((entry) => entry.value);
    const named = tableEntries(CANON, NAMED_CLIENT_TABLE).map((entry) => entry.value);
    expect(values.slice(0, named.length)).toEqual(named);
    expect(values.slice(named.length)).toEqual(['Walker Masami', 'Mori Teshigawara', 'The Drifter']);
    expect(set.version).not.toBe(CANON.version);
  });

  it('carry the five factions, and only canon when the vault is empty', () => {
    const named = tableEntries(CANON, NAMED_CLIENT_TABLE).map((entry) => entry.value);
    for (const faction of ['Sorcerers', 'Curse Users', 'Curses', 'UN-PACT', 'Deltaforce']) expect(named).toContain(faction);
    expect(withKnownClients(CANON, []).version).toBe(CANON.version);
  });

  it('tags a vault character with their faction, and leaves Neutral fitting anywhere', () => {
    expect(vaultClientEntry(VAULT[1] as VaultClient)?.tags).toEqual(['faction-curse-users']);
    expect(vaultClientEntry(VAULT[2] as VaultClient)?.tags).toBeUndefined();
    expect(vaultClientEntry(VAULT[3] as VaultClient)).toBeNull();
  });
});

describe('a posting rolled under the default rules, against canon', () => {
  const set = withKnownClients(CANON, VAULT);
  const spec = missionSpecFor(MISSION_SPEC, DEFAULT_MISSION_RULES);
  const places = new Set(tableEntries(CANON, 'mission.place').map((entry) => entry.value));
  const sites = new Set(tableEntries(CANON, 'mission.site').map((entry) => entry.value));
  const clients = new Set(tableEntries(set, KNOWN_CLIENT_TABLE).map((entry) => entry.value));
  const drafts = Array.from({ length: 300 }, (_, i) => rollDraft(spec, set, `rules-${i}`));

  it('has every table it asks for', () => {
    for (const id of specTableIds(spec)) expect(tableEntries(set, id).length, id).toBeGreaterThan(0);
  });

  it('is located in a real place, with a plain site some of the time', () => {
    let withSite = 0;
    for (const draft of drafts) {
      expect(places.has(draftValue(draft, 'location'))).toBe(true);
      const site = draftValues(draft, 'site');
      if (site.length > 0) {
        withSite += 1;
        expect(sites.has(site[0] as string)).toBe(true);
      }
    }
    expect(withSite).toBeGreaterThan(90);
    expect(withSite).toBeLessThan(210);
  });

  it('reads as one line on the saved posting', () => {
    const draft = drafts.find((candidate) => draftValues(candidate, 'site').length > 0);
    expect(draft).toBeDefined();
    const mission = missionFromDraft(draft!, { id: 'm', now: '2026-12-02T00:00:00.000Z' });
    expect(mission.location).toBe(`${draftValue(draft!, 'site')} in ${draftValue(draft!, 'location')}`);
    expect(mission.briefing).toBe('');
    expect(mission.veil).toBe('');
  });

  it('is offered by a known client, steered toward the posting\'s side', () => {
    for (const draft of drafts) {
      const client = draftValue(draft, 'client');
      expect(clients.has(client), client).toBe(true);
      // A curse user from the vault never posts work open to Sorcerers.
      if (draftValue(draft, 'faction') === 'Sorcerers') expect(client).not.toBe('Mori Teshigawara');
    }
    const seen = new Set(drafts.map((draft) => draftValue(draft, 'client')));
    expect(seen.has('Walker Masami') || seen.has('The Drifter')).toBe(true);
  });
});

describe('CR under the rounding rule', () => {
  const crOf = (lines: readonly string[]) =>
    lines.filter((line) => /CR/.test(line)).map((line) => Number((/([\d,]+) CR/.exec(line)?.[1] ?? '0').replace(/,/g, '')));

  it('lands every CR line, host payout included, on the chosen step', () => {
    for (const step of [5, 10]) {
      for (const preset of DEFAULT_DIFFICULTY_PRESETS) {
        for (let i = 0; i < 60; i += 1) {
          const rolled = rollRewards(preset, DEFAULT_HOST_REWARDS, `cr-${i}`, 0, step);
          for (const amount of crOf([...rolled.base, ...rolled.objective, ...rolled.mvp, ...rolled.hosts])) {
            expect(amount % step, `${preset.id} step ${step}: ${amount}`).toBe(0);
          }
        }
      }
    }
  });

  it('leaves everything else exactly as rolled', () => {
    const preset = DEFAULT_DIFFICULTY_PRESETS[1]!;
    const strip = (lines: readonly string[]) => lines.filter((line) => !/CR/.test(line));
    const plain = rollRewards(preset, DEFAULT_HOST_REWARDS, 'same', 0);
    const rounded = rollRewards(preset, DEFAULT_HOST_REWARDS, 'same', 0, 10);
    expect(strip(rounded.base)).toEqual(strip(plain.base));
    expect(strip(rounded.mvp)).toEqual(strip(plain.mvp));
  });
});
