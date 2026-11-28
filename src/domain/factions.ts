/**
 * The sides of the setting, offered as suggestions wherever a faction is typed. Free text still
 * (CLAUDE.md §4: factions are the server's content, and a field that refused one would make this
 * list load-bearing) — these are only what the boxes offer first.
 *
 * UN-PACT and Deltaforce added for TNG Staff on 28 Nov 2026, alongside their briefing films.
 */

/** Who a mission posting is open to (the generator's "For"). */
export const POSTING_FACTIONS = ['Sorcerers', 'Curse Users', 'Curses', 'UN-PACT', 'Deltaforce'] as const;

/** Which side a character is on (the sheet's second Affiliation line). */
export const CHARACTER_FACTIONS = [...POSTING_FACTIONS, 'Neutral'] as const;
