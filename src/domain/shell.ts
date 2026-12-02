/**
 * The interfaces, and the marks the Jujutsu one puts on each page.
 *
 * **Seven interfaces** (Dan, 2 Dec 2026 — "add interfaces for each faction too"): Jujutsu, and
 * one per side in `domain/factions.ts`, each with a layout of its own rather than a recolour —
 * he chose "fully separate layouts" over re-dressing one shell. Which interface is drawn, which
 * theme it wears and which welcome opens it are three separate settings, so any mix is allowed.
 * Nothing about the data or the pages differs between them: every shell is handed the same
 * `ShellProps`, and the pages cannot tell which one they are in.
 *
 * ⚠️ **Classic was removed on 2 Dec 2026**, earlier the same day. A `config.json` that still
 * says `shell.style: "classic"` is read without complaint and draws Jujutsu: an unknown style
 * falls back to the default, as every settings field is additive.
 *
 * Pure (CLAUDE.md §3).
 */

import type { GlyphId } from './insignia';

export type InterfaceStyle =
  | 'jujutsu'
  | 'sorcerers'
  | 'curse-users'
  | 'curses'
  | 'un-pact'
  | 'deltaforce'
  | 'neutral';

export const INTERFACE_STYLES: readonly InterfaceStyle[] = [
  'jujutsu',
  'sorcerers',
  'curse-users',
  'curses',
  'un-pact',
  'deltaforce',
  'neutral',
];

export const DEFAULT_INTERFACE_STYLE: InterfaceStyle = 'jujutsu';

export const INTERFACE_STYLE_LABELS: Record<InterfaceStyle, string> = {
  jujutsu: 'Jujutsu',
  sorcerers: 'Sorcerers',
  'curse-users': 'Curse Users',
  curses: 'Curses',
  'un-pact': 'UN-PACT',
  deltaforce: 'Deltaforce',
  neutral: 'Neutral',
};

export const INTERFACE_STYLE_NOTES: Record<InterfaceStyle, string> = {
  jujutsu:
    'A board of plaques down the side, a stamped icon and two kanji for every page, title cards and a rank stamp. The board folds down to its icons.',
  sorcerers:
    'The Academy register: every page a wooden tag hung from one of two ropes across the top, and the page below it as a notice.',
  'curse-users':
    'A black-market ledger: the index of pages on the right, stitched down the edge, and each page opened like an entry.',
  curses:
    'No sidebar. A dock of eyes along the bottom, the one you are on open, and the page held in a ragged frame.',
  'un-pact':
    'A command console: the crest bar, two rows of tabs, a clock, and the page in a bracketed display.',
  deltaforce:
    'An encrypted terminal: pages as a directory tree, a prompt for the path, a status line, all in monospace.',
  neutral:
    'Nothing standing. One plain bar, and every page behind a "Go to" panel you can filter by typing.',
};

export interface ShellSettings {
  readonly style: InterfaceStyle;
  /** The Jujutsu board folded down to its icons. The other interfaces have no board to fold. */
  readonly railCollapsed: boolean;
}

export const DEFAULT_SHELL: ShellSettings = { style: DEFAULT_INTERFACE_STYLE, railCollapsed: false };

export function isInterfaceStyle(value: unknown): value is InterfaceStyle {
  return typeof value === 'string' && (INTERFACE_STYLES as readonly string[]).includes(value);
}

export function parseShell(value: unknown): ShellSettings {
  const raw = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    style: isInterfaceStyle(raw['style']) ? raw['style'] : DEFAULT_SHELL.style,
    railCollapsed: raw['railCollapsed'] === true,
  };
}

/** Every icon the Jujutsu set draws: one per record glyph, and four pages that are not records. */
export type ShellIconId = GlyphId | 'vault' | 'library' | 'images' | 'relations' | 'situation' | 'settings';

export interface ModuleMark {
  readonly icon: ShellIconId;
  /**
   * Two kanji, printed beside the page's name. Real words, and where the series has its own
   * term for the thing — 術式, 任務, 呪物, 呪具 — that is the one used.
   */
  readonly kanji: string;
  /** What the kanji say, for the tooltip. They are decoration, but not a riddle. */
  readonly reading: string;
}

/**
 * ⚠️ **Every character a page uses must be in `KANJI_SUBSET`.** The display face ships only
 * the kanji the interface prints (thirty of them, 11 KB — the whole face is 2 MB). A
 * character outside the subset does not fail: it silently falls back to whatever Japanese
 * face Windows has, in a different style, beside twenty-nine that match. `shell.test.ts` is
 * what catches a page using one.
 *
 * This string is the one list. `kanjiUnicodeRange()` turns it into the `unicode-range` the
 * font is registered with (`appearance.ts`), so those two cannot disagree. The third party is
 * the font file itself, which nothing here can open: adding a character means re-cutting it
 * (CLAUDE.md §9) from this same string.
 */
export const KANJI_SUBSET = '事人任伝像具務名呪定庫式性懸成承族書案欠氏物特生画簿術記設賞録陥相関';

/** `U+4E8B, U+4EBA, …` — the CSS `unicode-range` for a set of characters. */
export function kanjiUnicodeRange(characters: string): string {
  return Array.from(new Set(Array.from(characters)))
    .map((character) => character.codePointAt(0) ?? 0)
    .sort((a, b) => a - b)
    .map((point) => `U+${point.toString(16).toUpperCase().padStart(4, '0')}`)
    .join(', ');
}

export const MODULE_MARKS = {
  vault: { icon: 'vault', kanji: '名簿', reading: 'meibo — the register of names' },
  library: { icon: 'library', kanji: '書庫', reading: 'shoko — the archive' },
  images: { icon: 'images', kanji: '画像', reading: 'gazō — pictures' },
  lore: { icon: 'lore', kanji: '伝承', reading: 'denshō — lore, what is handed down' },
  clans: { icon: 'clan', kanji: '氏族', reading: 'shizoku — clans' },
  relations: { icon: 'relations', kanji: '相関', reading: 'sōkan — correlation; as in 相関図, a chart of who is tied to whom' },
  traits: { icon: 'trait', kanji: '特性', reading: 'tokusei — traits' },
  defects: { icon: 'defect', kanji: '欠陥', reading: 'kekkan — defects' },
  'npc-generator': { icon: 'sorcerer', kanji: '人物', reading: 'jinbutsu — people' },
  'technique-generator': { icon: 'technique', kanji: '術式', reading: 'jutsushiki — cursed techniques' },
  'mission-generator': { icon: 'mission', kanji: '任務', reading: 'ninmu — missions' },
  'bounty-generator': { icon: 'bounty', kanji: '懸賞', reading: 'kenshō — bounties' },
  situation: { icon: 'situation', kanji: '事案', reading: 'jian — an incident' },
  'cursed-object-generator': { icon: 'object', kanji: '呪物', reading: 'jubutsu — cursed objects' },
  'cursed-tool-generator': { icon: 'tool', kanji: '呪具', reading: 'jugu — cursed tools' },
  settings: { icon: 'settings', kanji: '設定', reading: 'settei — settings' },
} as const satisfies Record<string, ModuleMark>;

export type MarkedModuleId = keyof typeof MODULE_MARKS;

/** The characters of a mark, one per element — a title card stacks them. */
export function kanjiOf(mark: ModuleMark): readonly string[] {
  return Array.from(mark.kanji);
}
