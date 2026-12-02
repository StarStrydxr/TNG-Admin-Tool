/**
 * Soft rules for the mission generator (Dan, 2 Dec 2026 — "make missions more refined, with a
 * soft set of rules that can be toggled on and off below the mission generator").
 *
 * **Soft** because none of them touches canon or a saved record. Each one only changes what the
 * next roll asks for — which fields are rolled, from which table, and how the CR is rounded —
 * and switching it off gives back exactly what the generator did before. They are toggled under
 * the mission generator and kept in `config.json`.
 *
 * | Rule              | On                                                                 |
 * |-------------------|--------------------------------------------------------------------|
 * | `japanLocation`   | Location is a town, village or city in Japan (`mission.place`),   |
 * |                   | sometimes with a plain site (`mission.site`): "A hospital in        |
 * |                   | Sendai". Never a described scene.                                   |
 * | `knownClients`    | The client is a faction or a known figure (`mission.client.named`) |
 * |                   | or a character from the vault — never an invented passer-by.        |
 * | `noBriefing`      | No "Briefing says" and no "Actually".                               |
 * | `complications`   | Complications are rolled. Off: none.                                |
 * | `noExtras`        | No Veil, Support or Payout.                                         |
 * | `roundCr`         | CR rewards come out in steps of `crStep` — 5 or 10, Dan's choice   |
 * |                   | ("allow it to be either").                                          |
 *
 * Pure (CLAUDE.md §3).
 */

export type CrStep = 5 | 10;

export const CR_STEPS: readonly CrStep[] = [5, 10];

export interface MissionRules {
  readonly japanLocation: boolean;
  readonly knownClients: boolean;
  readonly noBriefing: boolean;
  readonly complications: boolean;
  readonly noExtras: boolean;
  readonly roundCr: boolean;
  readonly crStep: CrStep;
}

/** Every rule on, and complications kept: the refined posting Dan asked for. */
export const DEFAULT_MISSION_RULES: MissionRules = {
  japanLocation: true,
  knownClients: true,
  noBriefing: true,
  complications: true,
  noExtras: true,
  roundCr: true,
  crStep: 5,
};

/** The toggles, in the order the panel lists them. `crStep` is a choice under `roundCr`. */
export type MissionRuleKey = Exclude<keyof MissionRules, 'crStep'>;

export const MISSION_RULE_KEYS: readonly MissionRuleKey[] = [
  'japanLocation',
  'knownClients',
  'noBriefing',
  'complications',
  'noExtras',
  'roundCr',
];

export const MISSION_RULE_LABELS: Record<MissionRuleKey, string> = {
  japanLocation: 'Locations in Japan',
  knownClients: 'Factions and known characters as clients',
  noBriefing: 'No "Briefing says" or "Actually"',
  complications: 'Roll complications',
  noExtras: 'No Veil, Support or Payout',
  roundCr: 'Round CR rewards',
};

export const MISSION_RULE_NOTES: Record<MissionRuleKey, string> = {
  japanLocation:
    'A town, village or city in Japan, sometimes with a plain site: "Sendai", "A hospital in Sendai". No description of the place.',
  knownClients:
    'A faction, a known figure such as the Jujutsu Inspector General, or a character from your vault.',
  noBriefing: 'The posting carries no briefing line and no hidden truth behind it.',
  complications: 'Off, a posting has no complications at all.',
  noExtras: 'Those three GM lines are not rolled.',
  roundCr: 'Every CR amount lands on a multiple of the step below.',
};

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/** Additive: a config.json from before this existed gets every rule at its default. */
export function parseMissionRules(value: unknown): MissionRules {
  const raw = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const d = DEFAULT_MISSION_RULES;
  return {
    japanLocation: flag(raw['japanLocation'], d.japanLocation),
    knownClients: flag(raw['knownClients'], d.knownClients),
    noBriefing: flag(raw['noBriefing'], d.noBriefing),
    complications: flag(raw['complications'], d.complications),
    noExtras: flag(raw['noExtras'], d.noExtras),
    roundCr: flag(raw['roundCr'], d.roundCr),
    crStep: raw['crStep'] === 10 ? 10 : raw['crStep'] === 5 ? 5 : d.crStep,
  };
}

/**
 * `value` on a multiple of `step`, kept inside `[low, high]` where the band has room for one.
 *
 * Nearest first; if that falls outside the band, the nearest multiple inside it; if the band is
 * too narrow to hold any multiple (a 41–44 band at step 5), the nearest multiple regardless —
 * the step is the rule, the band only a range to roll in. A non-zero amount never rounds to
 * zero: a posting that promised CR still pays some.
 */
export function roundToStep(value: number, step: number, low: number, high: number): number {
  if (value <= 0 || step <= 1) return value;
  const nearest = Math.max(step, Math.round(value / step) * step);
  if (nearest >= low && nearest <= high) return nearest;
  const inside = nearest > high ? Math.floor(high / step) * step : Math.ceil(low / step) * step;
  return inside >= low && inside <= high && inside > 0 ? inside : nearest;
}

/** "Sendai", or "A hospital in Sendai" when a site was rolled too. */
export function composeLocation(site: string, place: string): string {
  const where = place.trim();
  const what = site.trim();
  if (!what) return where;
  if (!where) return what;
  return `${what} in ${where}`;
}
