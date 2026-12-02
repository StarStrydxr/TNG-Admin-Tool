/**
 * The mission rules, applied to rolling (`domain/mission-rules.ts` says what each one means).
 *
 * Two pieces, both pure:
 *
 * - `missionSpecFor` turns the base `MISSION_SPEC` into the spec the next roll uses. Rules only
 *   ever drop a field or point one at another table, so with every rule off the result *is* the
 *   base spec, field for field, and the generator behaves exactly as it did before.
 * - `withKnownClients` builds the client table the Client rule draws from: the named clients in
 *   canon (`mission.client.named`) plus the characters in the vault. It is built at roll time
 *   and never written anywhere — canon stays canon (CLAUDE.md §10), and a character added to
 *   the vault is a client from the next roll.
 */

import type { MissionRules } from '../domain/mission-rules';
import type { TableEntry, TableSet } from '../domain/tables';
import type { FieldSpec, GeneratorSpec } from './draft';

/** The table the Client rule rolls from. Exists only in memory; see `withKnownClients`. */
export const KNOWN_CLIENT_TABLE = 'mission.client.known';

/** The canon half of it. */
export const NAMED_CLIENT_TABLE = 'mission.client.named';

/** Fields the rules can remove outright. */
const BRIEFING_KEYS = ['briefing', 'trueSituation'];
const EXTRA_KEYS = ['veil', 'support', 'payout'];

/**
 * A plain site, rolled straight after the place so its tags (indoor, water…) reach the
 * objectives and complications. Present about half the time — "usually a town, village or city.
 * Can include a generic location".
 */
const SITE_FIELD: FieldSpec = {
  key: 'site',
  label: 'Site',
  tableId: 'mission.site',
  count: [0, 1],
  gradeScaled: false,
  hint: 'Optional. Joined to the location on the posting: "A hospital in Sendai".',
};

export function missionSpecFor(base: GeneratorSpec, rules: MissionRules): GeneratorSpec {
  const fields: FieldSpec[] = [];

  for (const field of base.fields) {
    if (rules.noBriefing && BRIEFING_KEYS.includes(field.key)) continue;
    if (rules.noExtras && EXTRA_KEYS.includes(field.key)) continue;
    if (!rules.complications && field.key === 'complications') continue;

    if (rules.japanLocation && field.key === 'location') {
      fields.push({
        ...field,
        tableId: 'mission.place',
        gradeScaled: false,
        // A city name says nothing about indoors or water; the site carries those.
        coherent: false,
        hint: 'A town, village or city in Japan.',
      });
      fields.push(SITE_FIELD);
      continue;
    }

    if (rules.knownClients && field.key === 'client') {
      fields.push({ ...field, tableId: KNOWN_CLIENT_TABLE, hint: 'A faction, a known figure, or someone from your vault.' });
      continue;
    }

    fields.push(field);
  }

  return { ...base, fields };
}

/** The posting factions, as the tags `mission.faction` puts in the coherence context. */
const FACTION_TAGS: Readonly<Record<string, string>> = {
  sorcerers: 'faction-sorcerers',
  'curse users': 'faction-curse-users',
  curses: 'faction-curses',
  'un-pact': 'faction-un-pact',
  deltaforce: 'faction-deltaforce',
};

export interface VaultClient {
  readonly id: string;
  readonly name: string;
  /** The sheet's Affiliation line: Sorcerers, Curse Users, Curses, UN-PACT, Deltaforce, Neutral, or blank. */
  readonly faction: string;
}

/**
 * A vault character as a client entry.
 *
 * Tagged with their faction, so a curse user from the vault turns up as the client of a posting
 * open to Curse Users and not one open to Sorcerers — the same soft steer canon entries get.
 * Neutral, blank or anything else stays untagged, which coherence reads as "fits anywhere".
 */
export function vaultClientEntry(character: VaultClient): TableEntry | null {
  const name = character.name.trim();
  if (!name) return null;
  const tag = FACTION_TAGS[character.faction.trim().toLowerCase()];
  return {
    id: `vault-${character.id}`,
    value: name,
    ...(tag ? { tags: [tag] } : {}),
    note: 'From the Character Vault',
    source: 'user',
  };
}

/**
 * The table set with the known-client table added: canon's named clients, then the vault.
 *
 * The version string changes with the vault, so a draft records that it was rolled against a
 * different pool — the same seed only promises the same posting against the same tables.
 */
export function withKnownClients(set: TableSet, characters: readonly VaultClient[]): TableSet {
  const named = set.tables[NAMED_CLIENT_TABLE] ?? [];
  const seen = new Set(named.map((entry) => entry.value.toLowerCase()));
  const fromVault: TableEntry[] = [];
  for (const character of characters) {
    const entry = vaultClientEntry(character);
    if (!entry || seen.has(entry.value.toLowerCase())) continue;
    seen.add(entry.value.toLowerCase());
    fromVault.push(entry);
  }
  return {
    tables: { ...set.tables, [KNOWN_CLIENT_TABLE]: [...named, ...fromVault] },
    version: fromVault.length > 0 ? `${set.version}+vault${fromVault.length}` : set.version,
  };
}
