# CLAUDE.md — The Next Generation: GM and Admin Tool

Guidance for Claude Code when working in this repository. Read this fully before making changes.

---

## 1. What this project is

A **local-first desktop application** for the staff of TNG, a Jujutsu Kaisen Discord roleplay —
a shared client since v0.4.0, each copy with its own vault. Dan built it and supplies its
house rules, which is why his name is on the decisions below. Named
*The Next Generation — GM and Admin Tool* from v0.3.0; the repo folder is still `TNG-Claude`
and **the data folder is still `%APPDATA%\jjk-rp-vault`**. That name is pinned in
`vault.rs::APP_FOLDER` on purpose: renaming it is a migration, not a string change, and would
orphan every character, record, table and backup on disk. It holds
characters and generates the world around them: NPCs, missions, cursed objects and cursed tools.

Five modules:

| Module | Purpose |
| --- | --- |
| **Character Vault** | Create, edit, browse, search and export player characters and recurring NPCs; import a submitted sheet |
| **Library** | Browse saved generator output by kind and folder; refile, re-rank, delete, in bulk |
| **Lore** | Places, clans, organisations, incidents — the parts of the world no generator can roll |
| **Clans** | Edit a clan: hierarchy, bonuses, mutations, the clan vault, and rolling an NPC into an empty seat |
| **Relations** | The vault as an Obsidian-style node map: portraits and mission pictures as nodes, ties drawn by type |
| **Traits** | Write a perk once — effect, cost, source, slot — and put it on any sheet |
| **Defects** | The same for drawbacks, and what taking one gives back |
| **NPC Generator** | Generate a Sorcerer, Curse User, or Curse |
| **Technique Generator** | Cursed techniques by type; shikigami techniques bring their own shikigami |
| **Mission Generator** | Generate a graded mission — where in Japan, for whom, objectives, complications and rewards — under soft rules you can toggle |
| **Bounties** | Generate a bounty posting in the server's format — two grades, pings, objectives and a purse |
| **Situation** | A mission, the curse actually in it and the tool left behind — one seed, saved linked |
| **Cursed Object Generator** | Generate a sealed or active cursed object |
| **Cursed Tool Generator** | Generate a graded cursed tool with properties and drawbacks |
| **Settings** | Theme (presets + custom), readability and accessibility |

### What this project is NOT

These are separate projects. Do not import from them, mirror their schemas, or assume their rules apply:

- ❌ **The JJK 5e FoundryVTT module** — that is D&D 5e. This project is **not** D&D-based.
  **One approved exception:** the 41 technique *names and flavour lines* were imported from the
  module's `Innate-Techniques` pack into `data/canon/technique-canonical.json`, with Dan's
  explicit say-so. Those blurbs are setting flavour and contain no 5e mechanics — that was
  checked, not assumed. Importing anything **mechanical** from the module (stat blocks, DCs,
  dice, levels, feats, classes, races) remains forbidden, and the exception does not widen on
  its own. Ask before pulling across another pack.
- ❌ **The web-hosted JJK DnD Character Vault** — this is a clean, standalone rebuild. No
  compatibility obligations, no legacy schema, no shared code.
- ❌ **The Sorcerer Registry** web app.

This vault targets the **Discord RP's Grade/Class system** only. See §4.

### Non-negotiables

- **Offline-first.** The app must be fully usable with no network. The *only* outbound process is
  the local `claude` CLI subprocess (§7).
- **No cloud, no telemetry, no analytics, no sync service.** Ever. Do not add one, do not suggest one.
  This rule was tested in Nov 2026 and held. Dan asked for Google Drive export/import; the
  answer was **not** an API client. Drive and OneDrive desktop clients keep a *local folder* in
  sync, so pointing the vault or export folder at `G:\My Drive\…` gives cloud sync with no
  network code, no OAuth and no tokens. If a real API client is ever genuinely wanted, that is
  an amendment to this line and must be asked for explicitly — not slipped in as a feature.
- **Single user, single machine.** No accounts, no auth, no multi-tenancy. The rank ladder in
  `domain/roles.ts` is **not** an exception to this — see §4a. It is a view filter and an export
  gate, not a login.
- **The user's data is files on disk**, in a documented format he can read and edit by hand.

---

## 2. Platform and stack

| Layer | Choice |
| --- | --- |
| Shell | **Tauri 2** (Rust) |
| Frontend | **React 18 + TypeScript (strict) + Vite** |
| Styling | **Tailwind CSS** |
| State | Zustand (or React context if it stays small — ask before adding Zustand) |
| Persistence | **JSON files on disk** via Rust commands. Not IndexedDB, not localStorage. |
| AI | **Claude Code CLI subprocess**, spawned from Rust (§7) |

Target platform: **Windows**, on **ARM64 and x64**. No Linux and no macOS build to maintain —
do not add conditionals for those unless asked.

⚠️ **x64 was added 10 Nov 2026** so the server's other staff could test on ordinary machines;
until then ARM64 was the single target. The two differ only in the Rust target triple. Nothing
in the app is architecture-aware and nothing should become so: if a change needs a `cfg` on the
architecture, that is a sign something is wrong, not a thing to add.

Dan's own machine is ARM64. Building x64 there is a cross-compile and needs both the Rust
target and the **x64 MSVC toolchain component** in Visual Studio Build Tools — the ARM64
component alone will not link it.

### Prerequisites on the dev machine

- Node.js LTS (ARM64 build)
- Rust via `rustup`, target `aarch64-pc-windows-msvc`
- Visual Studio Build Tools 2022 → *Desktop development with C++*, including the **ARM64** toolchain component
- WebView2 — ships with Windows 11, no action needed
- Claude Code installed and **logged in to the Claude Pro subscription** (`claude` must run from a plain terminal)

### Commands

```bash
npm install              # once
npm run tauri dev        # dev — frontend hot-reloads; Rust changes trigger a recompile
npm run tauri build      # installer for this machine's own architecture
npm run build:x64        # installer for Intel/AMD  (cross-compile from the ARM64 machine)
npm run build:arm64      # installer for Windows on ARM
npm run test             # vitest — domain + generators only
npm run typecheck        # tsc --noEmit
npm run version:set 0.4.0  # set the version in all three files that carry one
npm run release 0.4.0      # version, commit, tag, push — GitHub builds both and drafts a Release
```

There is no lint script yet — ESLint would be a new dependency, so ask before adding one.

> **Note on long builds:** the first `cargo build` takes several minutes and will exceed a single
> command timeout. Run it in the background and poll, rather than retrying it.

---

## 3. Architecture

```
TNG-Claude/
├── CLAUDE.md
├── src/                          # React frontend
│   ├── routes/                   # one folder per module (Vault, NpcGenerator, …)
│   ├── components/               # shared presentational components
│   │   ├── brand/                #   the seal, brush marks, icon set and welcome overlay (§9)
│   │   ├── cards/                #   the card panel's parts: preview, look and motion, exports (§9)
│   │   ├── images/               #   the image library's browser, captions, picker and packs (§9)
│   │   ├── relations/            #   the node map: SVG drawing, live layout, legend, detail panel (§9)
│   │   └── shell/                #   the seven interfaces: Jujutsu and one per faction (§9)
│   ├── assets/factions/          # the UN-PACT crest, as a shape-only alpha mask (§9)
│   ├── domain/                   # ⬅ PURE. Types + rules. No React, no Tauri, no I/O.
│   ├── generators/               # ⬅ PURE. (tables, seed) => draft. No React, no Tauri, no I/O.
│   ├── media/                    # hand-written encoders — the GIF and MP4 writers, image packs (§9). No Tauri, no I/O.
│   ├── services/                 # ⬅ THE ONLY PLACE THAT CALLS TAURI
│   │   ├── storage.ts            #   vault read/write
│   │   ├── tables.ts             #   table loading + user overlay
│   │   ├── claude.ts             #   expansion requests
│   │   ├── animation.ts          #   play / GIF / video for anything animated (§9)
│   │   ├── library.ts            #   the image library: add, dedupe, packs, copy into a record (§9)
│   │   ├── briefing/             #   the briefing films' three painters (§9)
│   │   └── transport.ts          #   invoke() wrapper — the single swap point
│   ├── state/
│   └── styles/
├── src-tauri/                    # Rust
│   └── src/
│       ├── main.rs
│       ├── config.rs             # config.json — settings, later the usage guard
│       ├── vault.rs              # character CRUD on disk
│       ├── tables.rs             # USER table loading only — canon is bundled, see §5
│       ├── images.rs             # pictures on disk, read back as data URLs (§9)
│       ├── exports.rs            # user template overrides + writing markdown (§9)
│       ├── backup.rs             # dated folder copies of the whole data directory (§9)
│       ├── claude.rs             # spawns the claude CLI
│       └── usage.rs              # the usage guard (§8)
├── data/
│   ├── canon/                    # shipped tables — version controlled
│   ├── templates/                # shipped markdown export templates — overridable (§9)
│   └── schema/                   # JSON Schemas for tables and Claude outputs
└── prompts/                      # system prompt + per-generator expansion prompts
```

### Architectural rules — these are hard

1. **`domain/` and `generators/` are pure.** No `import { invoke }`, no React, no `fetch`, no
   `window`, no filesystem. They take data in and return data out. This is what makes them
   unit-testable and what keeps the generators deterministic.
2. **All Tauri `invoke()` calls live in `src/services/`.** Nowhere else. Components call services;
   services call transport; transport calls Tauri. If a component imports `@tauri-apps/api`
   directly, that is a bug.
3. **Rust owns the filesystem.** The frontend never constructs absolute paths. It asks for
   `vault.listCharacters()`, not for `C:\Users\...`.
4. **Generators never call Claude.** A generator produces a complete, usable result from tables
   alone. Claude expansion is a *separate, optional, later* step (§7). This is what keeps the app
   working offline and within usage limits.

### Where user data lives

```
%APPDATA%/jjk-rp-vault/
├── config.json              # settings, usage-guard thresholds
├── vault/
│   ├── characters/*.json
│   ├── npcs/*.json
│   └── missions|bounties|curses|cursed-objects|cursed-tools|techniques|shikigami|
│       lore|clans|traits|defects|library/
├── tables/                  # USER tables — overlay canon, never overwrite it
├── templates/               # USER export templates — override the bundled ones by file name
├── images/                  # portraits and reference pictures; records store only the name
├── exports/                 # markdown written by the export action, mirroring record folders
│   └── packs/               #   image packs (.tngpack) written from the Image Library
├── backups/                 # dated folder copies; never itself backed up
└── logs/
    ├── claude-usage.jsonl   # granular, one line per call
    └── digest-YYYY-MM-DD.md # human-readable daily summary
```

`data/canon/` ships with the app and is **read-only at runtime**. User additions go to
`%APPDATA%/.../tables/` and are merged over canon at load time, keyed by entry `id`. Never mutate
`data/canon/` from application code.

---

## 4. Domain model — the Grade/Class system

> 📑 **The server's house rules are transcribed in `docs/house-rules/stats-grades-classes.md`,
> with the original screenshots in `docs/house-rules/source/`. That document is authoritative and
> supersedes JJK canon wherever they disagree. Read it before touching `domain/`.**
> Items still marked *TBD* below are genuinely unsupplied — stop and ask rather than inventing
> mechanics. Schema changes here cascade through every module, so get it right once.

### Stats are reference, not a combat engine

The server's rules open by stating that stats are not the defining factor in a fight and that
"powerscaling is cringe" — stats serve as requirements and reference points only. Technique and
its application decide outcomes.

**Therefore: do not build a damage calculator, a power-comparison tool, or any "who would win"
feature.** Store stats, display them, filter by them, gate content on them. Never resolve a
conflict from them. This is a deliberate cultural rule of the server, not a gap to be filled.

### Stat notation

Stats are written `G1[C3]` in the usual short form, or `Grade 1 [Class 3]` long. Every stat
**defaults to Class 3 of the character's own Grade**, then shifts via traits, vows and other
perks. Use the short form in dense views and the long form on the character sheet.

### Class scale — 1 is highest, 5 is lowest

| Class | Meaning |
| --- | --- |
| 1 | Exceptional, borderlining the next grade |
| 2 | Above average |
| 3 | Average *(default)* |
| 4 | Still below average but much closer to it |
| 5 | Just barely clearing the hurdle to the given grade |

⚠️ **This scale is inverted.** Lower number = stronger. Do not sort ascending by accident, and
name variables so the inversion is obvious (`classRank`, not `classLevel`).

### Grade ladder

Fourteen rungs, plus a **Civilian Grade** floor below them all. Each rung is one grade gap =
**×2 power**. Rungs in *italics* are **implied** — the server doesn't list them, but they exist
mechanically and gap counting depends on them.

| Rank | Grade | Abbrev | | Rank | Grade | Abbrev |
| ---: | --- | --- | --- | ---: | --- | --- |
| 0 | Grade 4 | `G4` | | 7 | Special Grade | `SG` |
| 1 | Grade 3 | `G3` | | 8 | Disaster Grade | `DG` |
| 2 | Grade Semi-2 | `S-G2` | | 9 | *Semi-Calamity Grade* | `S-CG` |
| 3 | Grade 2 | `G2` | | 10 | Calamity Grade | `CG` |
| 4 | Grade Semi-1 | `S-G1` | | 11 | *Demi-Apocalypse Grade* | `D-AG` |
| 5 | Grade 1 | `G1` | | 12 | *Semi-Apocalypse Grade* | `S-AG` |
| 6 | *Semi-Special Grade* | `S-SG` | | 13 | Apocalypse Grade | `AG` |

Below rank 0 sits **Civilian Grade** (`CIV`) — the floor. A stat pushed below `G4[C5]` by a defect
becomes Civilian Grade in that stat.

Declared gaps, each **measured from the last named grade**: 1 throughout the Grade 4 → Grade 1
run; **Grade 1 → Special Grade = 2**; Special → Disaster = 1; **Disaster → Calamity = 2**;
**Calamity → Apocalypse = 3**. A gap of 2 inserts one implied `Semi-<grade>` rung; a gap of 3
inserts `Demi-<grade>` then `Semi-<grade>`, in that order.

Curses additionally need `unregistered`. Define this as one ordered enum in `domain/grades.ts`;
never scatter grade strings as literals.

The abbreviations and the rung ordering are both **confirmed by Dan** (31 Oct 2026). Use them
as written; they appear in the UI, on printed sheets and in exported markdown.

### The stat block

Eight stats: **CE Output · CE Control · CE Reserves · CE Efficiency · Perception · Strength ·
Speed · Fortitude**.

**`CE Efficiency` *is* graded** — confirmed by Dan (9 Nov 2026) when the server's own OC template
appeared to write it as a plain number. It is not: "you can gain classes AND Grades from traits
and bonuses, and lose Classes in defects, making it difficult to calculate as a plain number."
The `NUMBER` in the Discord template is loose shorthand. Do not retype it.

⚠️ **`CE Reserves` is not graded.** It uses a descriptive band, not a `Grade[Class]` pair, so it
is typed separately from the other seven. The bands, shallowest first:

`Shallow` · `Average` · `Deep` · `Bottomless` · `Abysmal` · `Endless`

Note `Abysmal` means *abyssally deep* here, not *poor* — it sits near the top of the scale.

**Effective reserves** (Dan, 10 Nov 2026): **every grade CE Efficiency sits above CE Output is
one more stage of reserves** — Deep becomes Bottomless at one grade up, Abysmal at two.
Efficiency at or below Output changes nothing; the rule only ever adds, and it stops at
Endless while still reporting the grades that ran past it.

- ⚠️ **Derived for display, never written back.** `effectiveReserves()` in `domain/stats.ts`
  returns a second value to show beside the stored band; `stats.ceReserves` stays exactly what
  Dan typed. That is the line between this and the stat calculator forbidden above: nothing
  reads a trait, sums a modifier or changes a stored stat. It restates two stats he entered by
  a rule he stated, and a reader can check it at a glance. It is hidden entirely when the two
  stats are level, so an ordinary sheet reads as it always did.
- Rungs are counted on the **full ladder, implied rungs included**, because gap counting
  depends on them — Grade Semi-2 to Grade 2 is one grade, not nothing.
- A Civilian stat yields no shift either way: Civilian Efficiency cannot outrank anything, and
  Civilian Output would make every grade above it a step, which is far more likely a
  half-filled sheet than a real reading.
- Dan's own documents sometimes write CE Efficiency as a **plain count of grades above
  Output** (`0`, `1`). That is shorthand for this rule, not a second way of storing the stat —
  the record keeps `Grade[Class]`, confirmed twice (9 and 10 Nov 2026).
- ⚠️ A reserves band is sometimes written with a **`+`** (`Shallow+`, `Average+`, `Abyssal+`).
  Dan treats that narratively as a half-step and **does not want it in the enum** (10 Nov
  2026). Keep the six bands; put the `+` in a record's own free text where it appears.

**Black Flash** (Dan, 10 Nov 2026) — `domain/black-flash.ts`:

- **+2 Grades to Strength** for the attack, dropping to **+1 Grade** once the character is
  **Semi-Special Grade or above**. ⚠️ Measured on the **character's own grade**, not on
  Strength's: a Grade 2 sorcerer with freakish Special Grade Strength still gets the full +2.
- **+1 Class to every graded stat for 5 turns**, Strength included — it takes the grade jump
  *and* the class step. CE Reserves is excluded, being a band rather than a `Grade[Class]`.
- RCT fatigue resets. Narrative; nothing models it.
- The turn count is **stated, not tracked**. A timer would need the app to know a fight is
  happening, which it does not and should not.

- ⚠️ **Derived for display, never written back**, exactly like effective reserves above, and
  confirmed the same way. The arithmetic goes through `applyModifier` — the house rules' own
  carry rule — rather than a second implementation that could drift from it: a class is one
  tier, a grade is five, `G4[C1] +2 classes` is `G3[C4]`, and the top clamps at `AG[C1]`.
- ⚠️ **There is no damage figure anywhere in it**, and there must not be. Dan asked for a
  "Black Flash damage calculator"; what he described was a stat buff, a counter and a
  narrative note, and that is what was built. Damage stays the referee's call (§4, above).
- A **Civilian stat comes back unchanged** and is marked as not having moved, because §12.1 is
  still open on whether Civilian Grade has classes at all. Nothing is invented to fill it.
- The log is `Character.blackFlashes[]`, additive, alongside the older `blackFlashCount`.
  ⚠️ **The total is the count plus the entries** (`blackFlashTotal`): recording one through the
  sheet appends an entry and leaves the count alone, so the two can never double-count and an
  old sheet keeps the number it already had. The count's field is labelled "Black Flashes
  before the log" for that reason.

### ⚠️ The app does NOT calculate stats

**Generators roll a Grade and nothing else.** Every stat then sits at **Class 3 of that Grade**,
because C3 is average. Traits and defects shift individual Classes from there, and **Dan applies
those by hand.**

So:

- ✅ Generate the Grade. Default all seven graded stats to `<grade>[C3]`. Make each one directly
  editable.
- ❌ **Do not build a stat calculator.** No summing modifiers, no deriving final values from a
  trait list, no auto-recalculation when a trait is added. He decides these manually.

The system's own carry arithmetic *is* documented in §6 of the house-rules doc — it is real, and
useful for validating hand-entered values or explaining a value in a tooltip. But it is reference
material, not an engine the app runs. Don't quietly turn it into one.

Edge cases worth knowing for validation and display:

- `+2 Classes` on a `C1` carries up: `G4[C1] +2 Cl` → **`G3[C4]`** (5 Classes span one rung).
- A defect dropping a stat below `G4[C5]` makes it **Civilian Grade** in that stat.

### Traits, Arts and slots

Characters hold **traits** and **arts**, each limited by **slots**. Slot counts depend on **grade**
and **awakenings** — Grade One is a base **3 trait slots / 3 art slots**.

Traits supply Class modifiers. A single trait may modify several stats by different amounts, and
may be a mixed blessing (Masami Bonus: +2 Classes Speed, −2 Classes Strength). Sources appear to
include clan, background/personality, and position.

Model `traits[]`, `arts[]`, `traitSlots`, `artSlots` and `awakenings[]` on the character now, and
enforce the slot limits in the UI as a soft warning rather than a hard block.

**The trait system** was supplied 11 Nov 2026 and is no longer a guess. Traits are perks bought
with **Trait Points**: a character starts with **12** and earns more from attending events,
completing missions, giveaways and other methods. Each trait sits at one of six **rarities**,
and the rarity fixes the price:

| Rarity | TP | |
| --- | ---: | --- |
| Basic | 5 | |
| Uncommon | 6 | |
| Rare | 7 | |
| Exotic | 8 | |
| Legendary | 10 | Requires **Admin** permission; a roleplay sample when claiming |
| Extraordinary | 12 | Requires **Owner** permission; a roleplay sample when claiming |

Two tags sit beside the rarity rather than among them. **Inherent** — you have to start with
this trait. **Developed** — you have to develop it in play alongside earning a Feat. A trait
listed as neither "can still be started with but may also be developed later on", which is the
`either` default. Developing one later needs a free trait slot, the points, and a roleplay
intense enough to justify it.

⚠️ **Nothing totals the Trait Points**, confirmed by Dan when this landed. The balance is
tracked on the Discord server, so the app quotes a cost and never sums one — the same refusal
`cursedRating` makes in this section, and for the same reason: a total here that disagreed with
the one on Discord would be worse than no total at all.

⚠️ **Defects are a separate system and its rules have not been supplied.** The screenshots cover
traits only. A defect therefore has **no rarity and no fixed cost** — giving it one so the two
types line up would invent half a system (§10). See **Traits and defects** in §9.

⚠️ **TBD, Dan will supply later:** the slot formula across grades and awakenings, what an
awakening is structurally, what distinguishes an art from an innate technique, and the defect
rules. **Binding vows are deferred to much later** — leave the field, build nothing on it.

### Core entities (canon vocabulary — safe)

**Character / Sorcerer NPC**

Since 9 Nov 2026 the record **is the server's OC template**, section for section, so the app and
the Discord server agree about what a character is. Groupings follow the template's own headings:

- *«General»* — `name` · `nicknames` · `gender` · `race` · `subdivision` · `age` ·
  `dateOfBirth` · `sexuality`
- *«Appearance»* — `nationality` · `ethnicity` · `hairColour` · `eyeColour` · `height` ·
  `appearance` · `portrait?`
- *«Personal»* — `affiliation` · `occupation` · `hobbies` · `likes` · `dislikes` ·
  `personality` · `background` *(the template's Backstory; the key predates it)*
- *«Sorcerer Profile»* — `grade` · `faction` · `clan` · `clanBonus` · `mutations[]` ·
  `ceApplications` · `arsenal` · `potential` · `feats[]` · `mastery`
- *Stats* — `stats`: the seven graded stats (CE Output, CE Control, CE Efficiency, Perception,
  Strength, Speed, Fortitude) each as `{ grade, class }`, defaulting to `<characterGrade>[C3]`;
  plus `ceReserves` as a descriptive band, typed separately
- *Build* — `traits[]` · `defects[]` · `arts[]` · `traitSlots` · `artSlots` · `awakenings[]`
- *Technique* — `innateTechnique` (`name`, `description`, `extensions[]`, `maximum?`,
  `domainExpansion?`) · `reverseCursedTechnique` (none / self / others) · `simpleDomain` ·
  `blackFlashCount` · `heavenlyRestriction?`
- *«Bonus»* — `themeSong` · `faceClaim`
- *Mission log* — `missionHistory[]`, each entry carrying `outcome` (success / failure /
  unresolved), `mvp`, `cr`, a title, a date and notes; plus `cursedRating` on the character
- *Links* — `cursedTools[]` · `relationships[]` · `bindingVows[]` *(deferred)*

Three notes on that mapping:

- ⚠️ **The template says Affiliation twice** — under Personal (the school or organisation) and
  under Sorcerer Profile ("Curses, Curse Users, Sorcerers or Neutral"). Those answer different
  questions, so they are two fields: `affiliation` and **`faction`**. The export templates write
  both back out under the heading the server expects, so the rename is invisible on Discord.
- `defects[]` reuses the `Trait` shape. A defect is a trait with the sign flipped and the app
  computes neither (see above), so a second near-identical type would buy nothing.
- Every field added for the template is **free text and additive**, so characters saved before
  it parse with `''` or `[]`. No migration was needed, and `character-parse.test.ts` pins that.
- ⚠️ **`clanBonus` and `mutations[]` record, they do not apply.** Ticking the clan bonus
  changes no Class — see **Clans** in §9. That is what stops a bonus already entered by hand
  from being counted a second time.
- ⚠️ **Nothing totals the CR.** Cursed Rating is tracked on the Discord server; `cursedRating`
  and each log line's `cr` are free text the app mirrors. A second total here that disagreed
  with the one on Discord would be worse than no total at all, so there is deliberately no
  arithmetic — and no promotion logic either (open question §12.4 is still open).
- `outcome` used to be free text. `parseOutcome` reads the old strings by keyword, and anything
  it does not recognise is kept in the entry's notes rather than dropped on the way to a tag.

Note there is no separate `cursedEnergy` block — CE Output, Control, Efficiency and Reserves are
stats, and live in `stats`.

**Curse**
`grade` · `registered` · `originFear` · `form` (humanoid / beast / aberrant / amalgam) ·
`intelligence` (unintelligent / semi-sentient / intelligent / special) · `habitat` ·
`behaviour` · `abilities[]` · `cursedTechnique?` · `domain?` · `weaknesses[]`

**Curse User** — a Character with `affiliation: curse-user` plus `motive` and `allegiance`.

**Mission**
`grade` · `missionType` (extermination / exorcism / investigation / escort / retrieval /
containment / surveillance / civilian-extraction / veil-maintenance / counter-curse-user) ·
`recommendedGrade` · `faction` (who it is open to) · `hosts[]` · `location` · `client` ·
`briefing` · `trueSituation` (what the
briefing gets wrong) · `objectives[]` · `complications[]` · `rewards[]` ·
`objectiveRewards[]` · `mvpRewards[]` · `hostRewards[]` · `difficulty` · `slots` · `veil` ·
`support` · `payout`

The server pays in **three buckets**, so they are three fields: `rewards` for taking part,
`objectiveRewards` only if every objective is completed, and `mvpRewards` as the referee's award
at the end. `hostRewards` is what a primary and a secondary host take home. All four are plain
string lists, so they export, print and round-trip through Obsidian with no special handling.

Shaped to the server's own posting format (9 Nov 2026) — Mission Type, Recommended Grade, Hosts,
𝖮𝖡𝖩𝖤𝖢𝖳𝖨𝖵𝖤𝖲, 𝖱𝖤𝖶𝖠𝖱𝖣𝖲 and Mission Slots — all additive over what was already saved.

⚠️ **`payout` and `rewards` are not the same thing and both stay.** `payout` is the in-fiction
fee the client is paying, which belongs in the briefing; `rewards` is the server economy —
Cursed Rating, Trait Points, Yen, chests. A mission can have one and not the other.

Every mission should carry a `trueSituation` that diverges from the `briefing` — misgraded
missions are the engine of JJK plots and the generator should lean into it.

**Bounty**
`grade` (the threat it is posted at) · `targetGrade` (what the target is actually ranked) ·
`target` · `conspicuousity` · `state` · `pings[]` · `crime` · `briefing` · `warning` ·
`objectives[]` · `rewards[]` · `issuer`

⚠️ **The two grades are different questions and both stay.** Dan's own example posts a Special
Grade sorcerer as a Disaster Grade threat and says so in the posting's text — the gap is the
point, not an inconsistency to reconcile. See **Bounties** in §9.

**Cursed Object**
`grade` · `state` (sealed / active / dormant) · `appearance` · `origin` · `sealType` ·
`effectWhenUnsealed` · `containmentRequirements` · `knownIncidents[]`

**Cursed Tool**
`grade` · `form` (blade / polearm / chain / firearm / ornament / other) · `name` · `appearance` ·
`properties[]` · `drawbacks[]` · `cursedEnergyRequirement` · `provenance` · `attachedVows[]`

**Lore**
`loreType` (place / organisation / clan / event / rule / person / artefact / other) ·
`summary` · `body` · `era` · `status` · `location`

A place, a clan, an incident, a house rule — the parts of the world a generator cannot roll.
Lore had a folder wired up in `vault.rs` from the start and nothing behind it; making it an
entity means it inherits folders, links, search, visibility, print and export with no
special-casing, and it is the only kind created from nothing rather than from a draft
(`domain/lore.ts`).

⚠️ **Lore has no `grade`** — alone among the entities, and deliberately: a clan is not Grade 2,
and giving it one so the type lines up would put a wrong abbreviation on every card. Generic
code that reaches for a grade without knowing the kind goes through **`entityGrade()`**, which
returns null for lore. Search, the library row, the detail header, the Obsidian frontmatter and
the export context all do. Add a kind without a grade and that is the function to use.

**Shikigami**

`ShikigamiCore` carries the rolled fields, and both the standalone `Shikigami` entity and the
`EmbeddedShikigami` inside a technique extend it. Two fields were added 10 Nov 2026 for the Ten
Shadows rework, both additive so saved records still parse:

- **`stats`** — a `StatBlock` of its own, or **null** for one nobody has statted. Null rather
  than a default block, because absence is information: a generator rolls a grade and nothing
  else, so a rolled shikigami genuinely has no stats until somebody writes them, and a sheet
  full of Class 3s would claim otherwise. Read through `parseStatBlock`, the character's own
  parser, so a shikigami's stats are validated exactly like a sheet's.
- **`addendum`** — free text for what the stat block has no field for. "Divine Dog goes to
  Grade One in Totality", "Conditional True Dura Neg to Domains". ⚠️ **Dura Neg is a real
  mechanic with no written rules yet**, so it stays prose until Dan supplies them; guessing a
  shape would produce a plausible system that is wrong (§10).

Shared metadata on every generated entity: `id`, `createdAt`, `seed`, `tableVersion`,
`expandedByClaude` (bool), `userEdited` (bool).

---

## 4a. Ranks, visibility and saved entities

### The rank ladder is not security

`player` → `mod` → `admin` → `senior-admin` → `owner`, mirroring the Discord server's staff
hierarchy. Every saved record carries `minRole`: the minimum rank that may see it.

**Say plainly, in the UI and in conversation, that the local filter is not a lock.** The records
are JSON on the user's own disk; a rank selector cannot stop anyone reading them. What it
genuinely does:

- **Locally** — keeps higher-rank material off the screen. Good against screen-sharing and
  clutter. An accident-preventer, nothing more.
- **At the publish boundary** — decides whether a record leaves the machine at all. *That* is
  real enforcement, because withheld data never travels. Any export, bot hand-off or share
  **must** filter through `visibleTo()` before anything is emitted.

Capabilities derive from rank in `capabilitiesFor()` — one ladder, no permission matrix. If real
local protection is ever wanted, encrypt at rest keyed by `minRole`; that field is the hook and
would not need redesigning.

### Saved generator output

Missions, bounties, curses, cursed objects, cursed tools, techniques, shikigami, lore,
clans, traits and defects are stored as **typed entities**
(`domain/entities.ts`), one collection each under `vault/`. Characters remain separate and keep
their own schema.

- Converters live in `generators/to-entity.ts`, **one per generator**. Changing a spec's field
  keys means updating its converter — the standing cost of typed storage over generic.
- Provenance is `generated` on entities but `origin` on `Character`. A cursed object has its own
  `origin` and the clash was worse than the inconsistency. **Unify only at a real migration**,
  since that rewrites saved files.
- **Folders are real subdirectories**, and disk wins: the folder a file sits in on disk overrides
  the `folder` in its JSON, so reorganising in Explorer works. Rust validates every segment —
  depth, length, illegal characters, traversal.
- Saving a record whose folder changed **moves** it; `remove_strays` deletes the copy left behind.
- Field labels and order for reading come from `describeEntity()` in `domain/entities-display.ts`,
  not from the component. Add a field to an entity and add it there in the same change.
- `useLibrary` applies `visibleTo()` **once, before anything else sees the list** — the filtered
  array feeds the rows, the folder tree and the counts alike. Do not filter per-surface; a count
  computed from the unfiltered list is exactly how a higher-rank record leaks. Printing and
  markdown export both consume that same filtered array, which is what makes them safe.
- `EntityBase.image` holds a file name in the images folder, or `''`. Additive: records written
  before it existed parse with `''`, so no migration was needed. See the image rules in §9.
- **Bulk actions** (`components/library/BulkBar.tsx`) act on the *shown* selection, which is
  already `visibleTo()`-filtered, so no bulk action can reach a record the viewer's rank hides.
  Marks are kept by id and intersected with what is currently shown, so a mark stranded by a
  since-narrowed filter is not swept into a delete. Deleting asks twice; nothing else does.
- **`Curse` is an entity** (`vault/curses/`), following the shape in §4. It was added because a
  rolled curse previously had nowhere to go — `canSaveToVault` covers only sorcerers and curse
  users, and `entityFromDraft` had no curse case, so Save on a curse draft simply failed.
  Additive: a new kind and a new collection, nothing on disk needed rewriting.

---

## 5. The generators

### Contract

```ts
generateX(tables: TableSet, seed: string, constraints: XConstraints): XDraft
```

- **Deterministic.** Same tables + same seed + same constraints ⇒ byte-identical output. Use the
  seeded PRNG in `generators/rng.ts`. Never call `Math.random()`.
- **Pure.** No I/O, no clock reads, no Claude.
- **Complete.** The result must be immediately usable at the table with no AI step.
- Every generated entity **stores its seed and table version**, so any result can be reproduced or
  re-rolled identically later.

### Where canon lives

**Canon is bundled into the frontend at build time** (`import.meta.glob` over `data/canon/*.json`),
not shipped as a Tauri resource. That keeps resource-path resolution out of the app entirely, and
`data/canon/` stays version-controlled exactly as this section already required. The trade: editing
a canon file needs a rebuild. The user overlay is the live path, which is what it is for.

So `src-tauri/src/tables.rs` loads **only** the user's tables from `%APPDATA%/.../tables/`.

### Table format

A table file maps table ids to arrays of weighted, grade-filtered entries. One file may hold
several tables, and `data/schema/table.schema.json` is the authority:

```json
{
  "curse.form": [
    {
      "id": "amalgam",
      "value": "An amalgam of fused bodies, faces still moving under the surface",
      "weight": 3,
      "grades": ["grade-2", "grade-1", "special-grade"],
      "tags": ["body-horror", "crowd-origin"]
    }
  ]
}
```

`source` is **not** written by hand — the loader stamps every entry `canon` or `user`.

- `weight` — relative draw probability; omit for 1.
- `grades` — which grade bands may draw this entry; omit for all.
- `tags` — coherence filtering, and it is **implemented** (`coherentPool` in `generators/draft.ts`).
  The rule is one-sided: an untagged entry is always allowed, and a tagged one is dropped only
  when it shares no tag with what the draft has already drawn. So tags *exclude*, never require,
  and an untagged table behaves exactly as it did before. Write them as **affordances on the
  scene-setting entry and a requirement on the dependent one** — a location is tagged with every
  class it offers (`indoor`, `water`, `urban`…), a complication with the one class it needs.
  Field order in the spec therefore matters: a field is influenced by the ones above it.
- `source` — `"canon"` or `"user"`. Set automatically by the loader, not by hand.
- `note` — subtitle shown when an entry is **picked** from a list rather than rolled. Never part
  of the generated value.

**Pickable tables.** A field may offer a fixed list instead of a roll via `pickTableId` on its
`FieldSpec` — that is how the technique generator offers the 41 canonical techniques. A picked
entry overrides the roll and survives re-rolls, and its **first tag**, if it names a variant,
pins that variant.

Tables should be **detailed and numerous**. Sparse tables produce repetitive results and that is
the main failure mode of this kind of tool. When adding a table, aim for depth over breadth, and
write entries as evocative fragments rather than single words.

### Manual additions

The user must be able to add his own entries in two ways, both equally supported:

1. **In the app** — a table editor UI that writes to `%APPDATA%/.../tables/`.
2. **By hand** — opening those JSON files in an editor.

User entries are merged over canon by `id`. A user entry with an existing canon `id` **overrides**
it; a new `id` **adds** to the pool. Canon files are never rewritten. Validate user tables against
`data/schema/table.schema.json` on load and surface errors in the UI without crashing — a malformed
user table must degrade to "this file was skipped", never to a blank app.

---

## 6. Interaction model

The generator flow is **roll → review → expand → keep**:

1. User sets constraints (grade, type, any locked fields) and rolls.
2. Tables produce a complete draft, instantly, offline.
3. User can re-roll individual fields while **locking** others. Locking is essential — most of the
   value is in rolling one field twenty times while the rest holds still.
4. *Optionally*, user clicks **Expand with Claude** for prose.
5. User edits anything by hand and saves to the vault.

Every generated entity is editable after generation. Nothing the generator produces is immutable.

---

## 7. Claude expansion

### The rule that matters most

> **Claude writes prose. Claude never decides mechanics.**

The tables have already chosen the grade, the technique, the form, the drawbacks. Claude's job is
to turn that skeleton into evocative description. The response schema must contain **only prose
fields**. If Claude returns a different grade or invents a new ability, that is a bug in the schema
— fix the schema, don't accept the drift.

This keeps results reproducible, keeps the user in control of his own canon, and means the app is
never *dependent* on Claude being available.

### Invocation

Spawned from Rust (`src-tauri/src/claude.rs`) as a child process:

```
claude -p "<prompt>"
  --output-format json
  --json-schema <schema for this generator>
  --append-system-prompt-file prompts/system.md
  --disallowedTools "*"
  --permission-mode dontAsk
  --permission-prompts none
  --max-turns 1
  --max-budget-usd <per-call cap from config>
  --model <from config; default sonnet>
```

Flag notes — each of these is deliberate:

- **Never pass `--bare`.** Bare mode does not read the subscription login and requires
  `ANTHROPIC_API_KEY`. Dan is subscription-only; `--bare` would silently break that or start
  metered billing. This is the single most important line in this section.
- `--disallowedTools "*"` removes every tool from Claude's context. This is pure text generation;
  it must not touch the filesystem or run commands.
- `--permission-mode dontAsk` + `--permission-prompts none` — nobody is at a terminal to answer a
  prompt. Fail closed instead of hanging.
- `--max-turns 1` — with no tools there is nothing to iterate on.
- `--json-schema` gives validated structured output in the response's `structured_output` field.

### Response handling

Parse stdout as JSON. Relevant fields: `result` (text), `structured_output` (schema-conforming
object), `session_id`, `total_cost_usd`.

- **`structured_output` may be absent** — e.g. if Claude declined. Always check for it before use.
- Exit code 0 = success; non-zero = failure. Some in-run failures (such as auth problems) are
  printed as the *result* on stdout with exit 0, so check the payload too, not just the code.
- On any failure: keep the table-generated draft, show a non-blocking error, never lose the roll.

### Prompts

Live in `prompts/` as files, not as string literals in Rust or TypeScript, so they can be iterated
on without a rebuild. `prompts/system.md` holds the JJK tone and setting guidance; one
`expand-<entity>.md` per generator.

---

## 8. Usage guard

Driving Claude Code from the app consumes Dan's Pro subscription usage. The guard is **required**,
not optional.

Behaviour:

- **Warn** as usage approaches the configured threshold — visible in the UI, not just a log line.
- **Hard stop** at the cutoff. Expansion calls are blocked outright; the rest of the app keeps
  working normally, because the generators never needed Claude.
- **Log every call.**

Config lives in `config.json` with user-editable thresholds: calls per rolling window, cumulative
estimated spend, and per-call `--max-budget-usd`.

> **Be honest about the limitation in the UI:** the CLI does not expose how much subscription quota
> remains. `total_cost_usd` is a *client-side estimate of API-equivalent cost*, not a reading of
> subscription consumption. The guard is therefore a **local proxy** — call counts and estimated
> spend that the user configures — not a live quota meter. Do not label it as one.

Two logs, deliberately separate:

- `logs/claude-usage.jsonl` — granular, one JSON line per call: timestamp, generator, model, seed,
  estimated cost, duration, outcome.
- `logs/digest-YYYY-MM-DD.md` — human-readable daily summary.

---

## 9. Conventions

**TypeScript**
- `strict: true`. No `any`. No non-null `!` without a comment justifying it.
- Types for domain entities live in `domain/`, are exported from there, and are the single source
  of truth. Do not redeclare shapes locally.
- Prefer discriminated unions over optional-field soup.

**React**
- Function components, hooks. No class components.
- Components are presentational where possible; logic belongs in `domain/`, `generators/` or hooks.
- Keep files under ~300 lines. Split before that becomes a problem.

**Theming — this one is easy to break**
- **Never hardcode a colour.** Always use the token classes (`bg-void-900`, `text-ash-300`,
  `border-void-700`, `text-cursed-400`, `text-blood-500`). Every one of them is a CSS custom
  property the user can repaint from Settings.
- A hardcoded hex, a Tailwind stock colour (`bg-slate-800`), or `dark:` variants will all survive
  a theme change and look wrong. There is no `dark:` in this project — the theme *is* the mode.
- Themes derive fourteen tokens from six seed colours in `domain/theme.ts`. Add a token there and
  in `styles/index.css` together, or the two drift.
- `src/appearance.ts` is the only module allowed to touch `document` directly.
- Respect the accessibility settings: no animation that ignores `data-reduced-motion`, no
  removing focus outlines, no `px` font sizes in components (text must scale with the root).

**One scrollbar**

The shell owns the scrolling and nothing above it does: `html`, `body` and `#root` are
`height: 100%; overflow: hidden`, and the single scrollable region on screen is `<main>` in
`AppShell`. Without that the page scrolled *as well as* the main pane, so a long generator put
two bars side by side and neither moved what you were looking at. This is a desktop window, not
a document.

- Do not add a second `overflow-y-auto` that can be tall at the same time as `main` — a nested
  scroll is only right inside a pane that is itself height-constrained, like a master list.
- The `@media print` block releases it (`height: auto; overflow: visible`), because a printed
  sheet does need the page to grow.

**Printing — the one colour exception**

Sheets must come out as ink on paper whatever theme is active; the dark default would otherwise
print as a black rectangle, or get stripped by the browser and come out pale grey on white. So
the `@media print` block in `styles/index.css` declares its own four-token palette —
`--print-paper`, `--print-ink`, `--print-muted`, `--print-rule` — and that block is the **only**
place in the project allowed to name a colour literally.

The exception is that block and nothing else. Components still never hardcode a colour: they
carry `print-*` classes, and the print stylesheet supplies the ink. The chosen typeface is
deliberately *not* overridden, so OpenDyslexic on screen is OpenDyslexic on paper; only the text
*scale* resets, because a 1.5× reading scale wrecks A4 pagination.

- `domain/sheet.ts` is the pure printable model — `Sheet` → `SheetSection` → `SheetField`.
  Entities reuse `describeEntity()`, so a field added there prints with no further work.
- `hooks/usePrint.tsx` renders the queued sheets into a hidden root and calls `window.print()`.
  No PDF dependency: "Microsoft Print to PDF" is already in the Windows print dialog.
- Print hides app chrome with `#root > *:not(.print-root)`, so anything rendered beside the
  shell must sit inside `#root` or it will print.
- **A booklet is an export.** Anything printing more than one record prints an already
  `visibleTo()`-filtered list (§4a) — never the raw collection.
- More than one record gets a **cover page** (`bookletCover`, `PrintCover`): folder, a count
  per kind, the date, and the contents in printing order. One record gets none — a single
  sheet is its own cover.

**Images**

A record stores a **file name**, never the picture. The bytes live in
`%APPDATA%\jjk-rp-vault\images\`; `EntityBase.image` and `Character.portrait` hold the name, or
`''`. Two reasons: a vault file stays something Dan can open and read, and the same picture can
be shared by several records.

- Downscaling happens in the **browser**, in `services/images.ts`, before anything crosses to
  Rust — a canvas is already there, where resizing in Rust would mean an image crate. Longest
  edge 1024px; a GIF is stored untouched, because re-encoding one through a canvas keeps only
  the first frame.
- Reading returns a `data:` URL. That avoids registering the asset protocol and loosening the
  webview CSP just to show a portrait. `src-tauri/src/images.rs` carries a twenty-line base64
  encoder for the same reason — no crate for that.
- File names are **generated, then whitelisted** on the way back in. That whitelist is what
  stops a hand-edited record reading a file elsewhere on the disk, so do not relax it into a
  sanitiser.
- A missing file shows a gap in the UI and prints nothing. It is never an error — someone
  deleting a picture from the folder is a legitimate thing to do.

**Export templates**

Markdown export renders a record through a template. The templates are **files**, not string
literals, because Dan specifies the formats (CLAUDE.md §11, phase 2.4) and must be able to
change one in Notepad without a rebuild.

- Defaults ship in `data/templates/<kind>.md`, bundled at build time like canon. A file of the
  same name in `%APPDATA%\jjk-rp-vault\templates\` **replaces** it wholesale — this is an
  override, not a merge, unlike the table overlay.
- The syntax is a **Mustache subset** (`domain/template.ts`): `{{key}}`, `{{#key}}…{{/key}}`,
  `{{^key}}…{{/key}}`, `{{! comment }}`. Mustache rather than a dialect invented here, so the
  behaviour is something Dan can look up. No HTML escaping — the output is markdown.
- A section over a list repeats once per item, which is right for the items and wrong for a
  heading above them. `exportContext()` derives an `anyThing` flag for every list key; use
  `{{#anyComplications}}` for the heading and `{{#complications}}` for the rows.
- Template keys come from `domain/export-context.ts`. An entity's own string and string-list
  fields are exposed automatically under their real key names, so a new field is addressable
  with no change there — the same bargain `describeEntity()` makes.
- The in-app editor is `routes/settings/TemplatesSection.tsx`: edit with a live preview against
  a real record of that kind (a sample when the vault has none), the unused `{{keys}}` listed
  beneath. It writes the same file Notepad would, so both ways of editing stay interchangeable.
- `src/services/exports.test.ts` renders every shipped template against a fixture of each kind.
  A template is a file nothing typechecks, so that test is the only thing standing between a
  typo and a broken export. Add a record kind, add it there.

**Seeds, history, links and search**

Four small pure modules under `domain/`, each worth knowing before touching its surface:

- **`seed-words.ts`** — seeds are minted as word triples (`ash-gantry-nine`), because a seed is
  a label as much as a number: it prints on the sheet and gets read aloud between GMs. Nothing
  about determinism changed. **Any string is still a valid seed**, so every hex seed already
  saved reproduces exactly what it always did. Never "migrate" old seeds; there is nothing to
  migrate.
- **`history.ts`** — undo/redo as a past/present/future value, used by the generator draft and
  the character sheet through `hooks/useHistory.ts`. Pushes carry a `coalesceKey` so a run of
  changes to one field is **one** undo step; the vault keys this on which fields a patch
  touches. The shortcuts deliberately do nothing while focus is in an input — the browser's own
  undo is better there, and stealing it is infuriating.
- **`links.ts`** — cross-links between records. A link stores the target's **id and its name**:
  the live name wins when the target is found, and the stored one is what a dangling link shows
  so it reads as something fixable rather than a bare id. Links are one-directional and
  unenforced — deleting a target does not hunt down its referrers, because a folder of files
  someone reorganises in Explorer cannot promise referential integrity. Backlinks are computed,
  never stored. Characters may be link *targets*; only entities carry links.
- **`character-search.ts`** — the same thing for the vault, which had no search at all until
  Nov 2026: free text plus grade, faction, clan and has-a-portrait. The haystack is walked from
  the record rather than a hand-kept list, so an OC-template field is searchable the moment it
  exists — but `NOT_SEARCHABLE` keeps ids and timestamps out of it. Left in, they broke the
  all-terms rule: a search for `ito grade 1` matched the Grade **3** Ito, because the "1"
  landed in a uuid.
- **`entity-search.ts`** — free text plus grade, visibility and has-a-picture filters. It
  searches a record's own fields without being told which, to a bounded depth, so a new field
  is searchable the moment it exists — including a clan's seats and the things in its vault,
  which are objects inside objects. It keeps its own `NOT_SEARCHABLE` set for the same reason
  the character search does: an id left in the haystack breaks the all-terms rule invisibly.
  **It is not a visibility mechanism**: `visibleTo()` runs first and separately in
  `useLibrary`, and search narrows what rank already permits (§4a).

**Situations, duplicates and keyboard rolling**

- **`generators/situation.ts`** rolls a mission, the curse in it and the tool left behind from
  one seed. The curse is drawn at or *above* the posting (`gradeDrift`) because §4 says
  misgraded missions are the engine of these plots; the tool sits a rung below. That is a
  choice of which grade to roll at, not arithmetic on stats — the app still never calculates
  one. Saving writes all three and links them both ways (`hooks/useSituation.ts`).
- **`domain/similarity.ts`** flags a draft that closely resembles something already saved.
  Jaccard overlap of significant words, within the same kind only, shown as a note beside the
  save button. **Never a block** — two similar missions are often deliberate.
- **`hooks/useGeneratorKeys.ts`** — Space re-rolls unlocked, R rolls fresh, 1–9 toggle a
  field's lock, L/U lock or unlock all. Inert while focus is in an input, a button or a link:
  Space already means "press this" on a button, and stealing it would be worse than having no
  shortcuts. The legend on the panel is part of the feature; an invisible shortcut is unused.

**Feeding in your own writing**

`domain/harvest.ts` reads missions and techniques Dan has written and adds fragments of them
to the tables, so rolls draw on his vocabulary. Say plainly what this is: **nothing is
trained.** The generators are deterministic table rolls; "more accurate generation" means his
lines are in the pools.

- A fragment is placed **only from structure he wrote** — an inline `Label:`, a `##` heading, or
  one of the server's own decorated headings (`➤ 『𝐃𝐄𝐒𝐂𝐑𝐈𝐏𝐓𝐈𝐎𝐍』`, `«𝐆𝐞𝐧𝐞𝐫𝐚𝐥»`,
  `` `[ Extensions ]` ``) — matched against the generator specs, so the mapping cannot drift
  from the fields that exist. Anything else is returned unassigned for him to place or discard.
- ⚠️ **`normaliseLabel` must NFKC-normalise before stripping to `[a-z0-9]`.** Discord headers are
  typed in mathematical alphanumerics — `𝐃𝐄𝐒𝐂𝐑𝐈𝐏𝐓𝐈𝐎𝐍` is U+1D403 and friends, not ASCII `D` —
  so stripping first reduces every one of them to the empty string and nothing ever matches.
  That was a real bug: the harvester could not read a single one of Dan's actual postings.
- A heading's parenthetical guidance is ignored, so `𝖮𝖡𝖩𝖤𝖢𝖳𝖨𝖵𝖤𝖲 (typically 1-3)` still finds the
  objectives table. Code fences are skipped as punctuation, so a fenced briefing is still read.
- Field **labels match the server's wording** where they differ — the mission type field is
  labelled "Mission type", not "Type", so a pasted `Mission Type:` line lands somewhere. Keys
  are untouched when a label changes.
- **Do not add a keyword guesser.** Filing "the client was nervous" under `client` because it
  contains the word produces tables full of near-misses, and nobody audits a hundred of those.
  An unassigned fragment is a better outcome than a wrongly assigned one.
- Approved entries go to one user table file, `my-material.json`, with ids derived from the
  text (`mine-<slug>-<hash>`), so re-importing is idempotent and deleting that one file undoes
  the whole import. Canon is never touched (§5).
- `tables.rs::save` validates the JSON before writing. Writing a malformed user table from the
  app would degrade it to "this file was skipped" by its own loader.

**Clans**

A clan is an **editable entity** (`vault/clans/`), not a registry. It was a hardcoded constant
in `domain/clans.ts` until Dan asked for an editor; making it a record means it inherits
folders, cross-links, search, visibility, print and both export formats with no special-casing
— the same bargain `Lore` and `Curse` made — and lets a seat point at the character sitting in
it. Content is Dan's: the Masami Clan document, 9 Nov 2026.

- ⚠️ **It records a bonus. It does not apply one.** §4 is unconditional, so ticking "clan bonus
  applies" marks that the bonus is live and puts the numbers on screen beside the stat block;
  it touches no Class. That is also the direct answer to double-counting: Walker's
  `+2 Speed / −2 Strength` are already in his stats because they were typed there, and the
  tick adds nothing to them — it only stops the sheet being silent about *why* they are what
  they are. A `ClanModifier`'s `direction` is read off the sign for **colour only**.
- ⚠️ **A clan has no `grade`**, the second kind after lore. Go through `entityGrade()`.
- **The shapes live in `domain/entities.ts`**, not in `clans.ts` — `Clan extends EntityBase`,
  so declaring it beside its constructor would make the import circular. Same split as `Lore`
  (type in `entities.ts`, `createLore` in `lore.ts`). `clans.ts` re-exports them so existing
  imports still resolve.
- **The helpers take the clan list.** `describeClanBonus(clans, name)` and friends are pure and
  cannot read the vault, so whoever has the clans loaded passes them in — `ClansProvider`
  (`hooks/useClans.tsx`), one load for the whole window, shared by the character sheet, the
  printed sheet and both exports. Given no list they return nothing, which is exactly what a
  hand-typed clan with no record already did. `characterSheet`, `exportContext`, `buildSheet`
  and `renderRecord` all take it as a trailing optional argument for that reason.
- **The Masami are seeded into an empty collection on first run** (`masamiSeed`), so the editor
  opens on something real and the clan Walker's sheet names resolves. Once saved it is an
  ordinary record — edited, renamed or deleted like any other, and never written over again.
  Skipped the moment the collection holds anything, or a file failed to parse: seeding over a
  vault whose one clan file has a typo in it would look exactly like losing it.
- **Mutations are a list.** A character may carry several, so `Character.mutations` holds ids
  and the UI is checkboxes rather than a single dropdown. An id matching no mutation renders as
  itself instead of vanishing (`describeMutations`), for the same reason a dangling link shows
  its stored name: deleting a mutation must not silently empty a saved sheet.
- **Clan stays free text on the character.** The records supply suggestions and the bonus block
  appears only for a clan that has one; a hand-typed clan is perfectly valid and simply has no
  record yet. ⚠️ The consequence: **renaming a clan record does not retarget the characters**
  pointing at its old name. The members roster says so on screen.
- **A seat is a position, not a person.** `tier` is the rung and several seats share one — one
  Clan Head above five Archangels. Emptying a holder leaves the seat behind. `holderId` links
  to a character where one exists, and because it is not an `EntityLink` the dangling-link
  check cannot see it — hence the `orphan-seat` problem in `domain/problems.ts`.
- **Prevalent members are separate from the hierarchy.** Akira Masami held the Clan Head seat a
  thousand years ago and the seat outlived her, so `figures[]` carries the biographies the clan
  document actually contains. Most of a clan's history has no character sheet behind it.
- ⚠️ **The clan vault's money is free text and nothing totals it.** Same reasoning as Cursed
  Rating (§4): a total computed here would eventually disagree with the one the clan has. A
  holding may point at a saved cursed tool or object by `recordId`, or at nothing at all.
- **The members roster is computed, never stored** — characters whose clan field names this
  clan. Same reasoning as backlinks (§9).
- **Filling a seat** rolls a sorcerer from the existing tables (`rollDraft(SORCERER_SPEC…)` →
  `draftToCharacter`), saves it as an NPC with the clan set and the bonus ticked, writes the
  name into the seat and links the clan to it. The NPC's stats come out at Class 3 of the
  rolled grade, as every generated NPC's do — nothing here calculates one.
- There is **no `clan.discord.md`**. Only mission, technique and character have a server
  posting format; a clan falls back to the readable template, which is what `templateFor` is
  for.
- None of this lives in `data/canon/`, because every file there is parsed as a roll table by
  `import.meta.glob` (§5). A named tool or technique *can* — as a pick list, like
  `technique.canonical` and `cursed-tool.canonical`.

**Bounties**

A bounty is an entity (`vault/bounties/`) with a generator behind it, shaped to the server's
own posting — the format in Dan's screenshot, 10 Nov 2026.

- ⚠️ **Two grades, and they are not the same thing.** `grade` is the threat the bounty is
  posted at; `targetGrade` is what the target is actually ranked. Dan's own example posts a
  Special Grade sorcerer as a Disaster Grade threat and says so in the text. `threatNote()`
  writes that sentence, once, for both templates and the panel — the gap is the point.
- ⚠️ **`targetGrade` belongs in `NEVER_MERGED`**, like `grade`. It renders as "Special Grade"
  and stores `special-grade`, so an Obsidian round trip corrupts it otherwise. `obsidian.test.ts`
  walks every kind and caught this the moment the field existed; **any** grade-valued field
  added later needs the same line.
- ⚠️ `ownFields` exposes `targetGrade` **raw** to templates, because only `grade` goes through
  `gradeLabel()` in `common()`. `entityExportContext` overwrites it with the label — without
  that the posting reads "special-grade".
- **The target rolls like any other field, so it locks like any other field.** That is the
  "both, as a toggle" Dan asked for and it needed no new mechanism: roll the board for a
  stranger, or lock the two name fields and re-roll the posting around somebody real. Typing
  into the panel's Target box overrides the rolled name.
- **A fresh roll resets the purse and the target's ranking** to match what rolled, so a new
  posting reads consistently and the gap line stays quiet until somebody creates a gap on
  purpose. Anything typed over them holds until the next roll — the same bargain switching a
  mission's difficulty makes.
- ⚠️ **Bounties do not use the mission economy.** `domain/difficulty.ts` caps mission money at
  50,000 Yen on purpose; a bounty starts near where that ends and runs to millions (Dan, 10 Nov
  2026). `BOUNTY_PURSE` lives in `domain/bounty.ts` and `rollBountyPurse` in
  `generators/rewards.ts`, and **nothing reads across** — `bounty.test.ts` fails if the two
  ranges ever overlap. The amounts are **proposed, not approved**, scaled off the one real
  figure (¥1,000,000 for a Disaster Grade threat).
- **`conspicuousity`, `state` and `pings` are free text with suggestions**, the same bargain
  `clan` and `status` make. One known example of each and no written list anywhere; an invented
  enum would quietly become canon. Pings render `@{ Curse User }` in the Discord posting.
- **Bounty is the fourth kind with a Discord template**, because the server genuinely has that
  format. `exports.test.ts` holds the list.

**Pictures in an export**

`EntityBase.image` holds a file name, so every kind already has a picture; what was missing was
getting it *out*. `exportContext` now derives three keys from it:

- `image` — the bare file name.
- `imagePath` — relative, resolving from `exports/<collection>/<folder>/` back to `images/`.
  ⚠️ Correct for the **default** export folder only: pointed at `Settings.exportDirectory`
  somewhere else, the picture is not beside it and the link dangles. That is a property of
  exporting to an arbitrary directory, not something a cleverer path fixes.
- `imageEmbed` — `![[file]]`, which Obsidian resolves by searching the vault, so it survives
  the note being moved. The Obsidian-facing templates prefer it.

Discord cannot embed a local file from message text, so `bounty.discord.md` **names** the
picture in a spoiler line for Dan to attach rather than pretending to link it.

**Cards and backdrops**

A graphic of a record, made to be posted in a channel. Four kinds: **character** (card,
backdrop, **sheet**), **clan** (card, backdrop), **mission** (card, backdrop, **briefing** — a
tall poster carrying the whole posting) and, since 29 Nov 2026, **cursed tool** (card, backdrop,
sheet). `presetsForKind` decides which kind offers which shape. The shared furniture is
`domain/card-blocks.ts` and `card-text-blocks.ts`, the per-kind layouts are `card-character.ts`,
`card-clan.ts`, `card-mission.ts` and `card-cursed-tool.ts`, the full sheet is `sheet-*.ts`
(below), and `card-render.ts` is the one door into all of them — the fourth kind really was a
case in one switch, plus its labels.

- **Built as SVG, and that bought three things for no dependency** (§10). PNG and JPEG come
  from `canvas.toBlob`, the same canvas `services/images.ts` already uses to downscale a
  portrait. PDF comes from the print dialog the app already drives — "Microsoft Print to PDF"
  is in every Windows print dialog, so a PDF writer would be a dependency bought for nothing
  (§9). And the SVG itself is a vector master that opens in Inkscape, Illustrator or Notepad,
  which is what makes a card editable *after* it leaves the app. A rasterizer such as
  html2canvas would have given the first two and neither of the last.
- ⚠️ **Every colour comes from `ThemeTokens`.** There are no hex literals in the card modules
  and there must not be — a generated graphic can smuggle one in exactly as a component can,
  and it would survive a theme change and look wrong the same way. `card.test.ts` scans the
  output and fails on any `fill`, `stroke` or `stop-color` that is not one of the fourteen
  token values. The `@media print` block stays the only place allowed to name a colour, and a
  card is screen output anyway.
- **Text measurement is injected, not taken.** `domain/` may not touch a canvas, so
  `characterCardSvg` receives a `Measurer`. `services/cards.ts` supplies the real one from a
  2D context's `measureText`, which is exact for the installed face;
  `approximateMeasurer` is the deterministic stand-in for tests and for a plain `npm run dev`
  tab. That is what keeps the layout pure *and* testable.
- **SVG has no text flow**, so `wrapText` breaks a paragraph into `<tspan>` lines itself, hard-
  splitting a word too long for any line and ellipsising at a line budget. ⚠️ It wraps in full
  and *then* clamps: stopping early has to decide mid-loop whether the line in hand is the
  last, which is where the first attempt dropped a line instead of keeping the budget.
- ⚠️ **An SVG loaded into an `Image` renders in an isolated context.** It cannot see the host
  document's stylesheets, so the `@font-face` rules in `styles/index.css` never reach it —
  only fonts *installed on the machine* do. The two vendored faces are webfonts installed
  nowhere, so when one is the chosen face it has to travel inside the document or the
  rasterized card silently falls back to a system sans. `embeddedFontCss` inlines it from the
  bundle via a lazy `?inline` glob, so the 310KB OpenDyslexic pair is not in the startup path
  for anyone using the default sans. Nothing is fetched (§1).
- **The picture is embedded, never linked**, and that is load-bearing twice over: an external
  `href` would taint the canvas and `toBlob` would throw, and a linked file would not travel
  with a shared SVG. Verified end to end in a real browser — 2000×2800, untainted.
- ⚠️ **A `defs` entry has to travel with the markup that references it.** `panelClip` built its
  `<clipPath>` and the document left it out, so `url(#card-panel)` resolved to nothing, the
  browser silently dropped the clip, and the bled picture squared off the panel's rounded
  corners. Silently is the problem: there is no error. `card.test.ts` now walks every `url(#…)`
  and `clip-path` and fails on an id the document does not declare.
- **The crop anchors to the top by default.** The band rarely matches the picture's aspect and
  `slice` crops rather than letterboxes, so something is always lost; centring loses it from
  the top and bottom equally, which decapitates an ordinary portrait. Hence a focus control.
- **The preview is the document, not a picture of one.** The panel drops the same SVG string
  into the page as markup, so what is on screen is byte-for-byte what the SVG export writes and
  what the PNG is drawn from — the bargain `DiscordPreview` already makes for markdown.
- ⚠️ **Nothing on a card calculates a stat.** It prints `character.stats` as typed. The one
  derived value is effective reserves, shown in the accent beside the stored band and never
  written back — the same line §4 draws for the sheet.
- ⚠️ **An export has to say so on screen.** The first version confirmed a write with
  `announce()` alone — the ARIA live region, which is invisible to anyone looking at the
  screen — so a successful export and a dead button were indistinguishable, and the first
  question back was where the files had gone. `useExport` already kept a `lastPath` and a
  reveal button for exactly this; the card panel now does too. Anything that writes a file
  shows the path it wrote.
**Card fonts and colours**

Each kind carries its own style (Dan, 11 Nov 2026) in `Settings.cardStyles`, so a clan banner
can read differently from a character card without dragging the other along. `domain/card-style.ts`.

- **A palette is six colours, not fourteen.** It is a `ThemeSeed` run through the same
  `buildThemeTokens` the app uses, which buys three things at once: the fourteen tokens stay
  internally consistent, `checkThemeContrast` gives the card editor the theme editor's own live
  WCAG readout, and **the layouts needed no change at all** — they already took `ThemeTokens`
  and never knew where those came from.
- ⚠️ **This does not loosen §9's colour rule, and the tests still enforce it.** That rule is
  about colour *literals in the source*, which survive a theme change and look wrong. A palette
  the user picked at runtime is data arriving through the door the theme already used. The card
  modules still cannot name a colour, and `card.test.ts` and `card-kinds.test.ts` still fail on
  one.
- **`followTheme` defaults to true on every kind**, so the day this landed nothing looked
  different. `highContrast` is threaded through whichever seed wins — a custom card palette
  cannot quietly opt out of an accessibility setting, the same way the background-opacity cap
  cannot.
- **Two font slots.** `display` letters names, headings and the grade chip; `body` letters
  values and prose. Emitted as one `.d` class against the document's two declared stacks, not
  as a `font-family` per element.
- ⚠️ **`FONT_STACKS` had to move to `domain/fonts.ts`.** Card styles live in settings, so
  `settings.ts → card-style.ts → settings.ts` was a cycle. Same split as `Clan`; `settings.ts`
  re-exports, so every existing import still resolves.
- ⚠️ **A font slot may name a family installed on this machine, and that string lands inside
  the `<style>` block of a generated SVG.** `safeFamily` whitelists it to letters, digits,
  spaces and hyphens — a quote or a brace would close the declaration and let the rest be read
  as CSS. A whitelist, not a sanitiser, for the same reason `images.rs` whitelists file names.
  Nothing is ever fetched (§1): a local family resolves or falls back to the sans stack.
- A locally-installed font bakes into a PNG or JPEG but **not** into a shared `.svg`, which
  renders with whatever the opener has. The editor says so when a slot holds one.

**Per-kind blocks, and what a graphic must never show**

- **One block id set, three meanings.** `stats` is a character's stat block, a clan's technique
  and bonuses, and a mission's objectives — the same slot in the layout carrying that kind's
  primary list. `CARD_BLOCKS` says which blocks a kind has (only missions have the third list,
  `extra`) and `CARD_BLOCK_LABELS` names them per kind. Generic ids with per-kind labels, rather
  than fifteen ids of which each uses five, because the layouts genuinely share the slots.
- ⚠️ **A mission graphic never shows `trueSituation`, `veil` or `support`.** The Discord export
  wraps those in `||spoilers||` (§9) — but **a picture has no spoiler tags**, so on a graphic
  the only safe thing is to leave them out entirely. `card-kinds.test.ts` asserts it for every
  mission shape, and any GM-only field added later needs the same line.
- ⚠️ **A clan card carries no grade**, §4 again, and the device behind an absent picture is the
  clan's initial rather than an abbreviation. A test walks every grade abbreviation and fails if
  one appears.
- ⚠️ **The footer is pinned to the bottom while blocks stack down from the header**, so enough
  content puts the hosts line straight through the last complication — it did. `fits()` drops a
  block *whole* rather than drawing it over the footer: half a complication under a host handle
  is worse than no complications. A test crams twelve of everything in and asserts nothing is
  drawn past the page.

- Cards are written by `exports::write_card` into a **`cards` subfolder** of the export
  destination, with the record's folder mirrored beneath it: an export folder is often an
  Obsidian vault, and a picture of a record is a different artifact from the note about it.
  The extension is **whitelisted, not sanitised**, for the same reason `images.rs` whitelists
  the names it reads back. PDF is deliberately absent from that list — that route is print.

**Card looks, layers and motion**

Requested by TNG Staff on 28 Nov 2026: more dressing for character and clan cards, and mission
cards and briefs that animate, "so our mission posts look a bit more snazzy". Look and motion
are stored per kind in `CardStyle` beside the fonts and colours, and edited in two places: under
the card itself, and in Settings → *Card fonts, colours and motion*.

- **A look is three choices.** `domain/card-decor.ts`. **Frame**: the panel (the original), a
  double rule, or talisman corner brackets in the accent. **Pattern**: none, screentone, focus
  lines or hatching, drawn inside the panel clip. **Picture**: as supplied, ink (black and
  white, harder contrast) or tinted with the accent. ⚠️ `DEFAULT_DECOR` reproduces the old card
  exactly, and `card-look.test.ts` checks it does, so nobody's card changed the day this landed.
- ⚠️ **The trim is a layer of its own, on top of everything.** It started inside the ground, and
  the picture band covered the top corner brackets and the top edge of the double rule. Nothing
  errors; half a frame just goes missing. `decorTrim()` is pushed last by every layout, and a
  test asserts the last layer is `trim` for both trimmed frames on all three kinds.
- Patterns and the picture treatments are still token-only. The screentone is a dot pattern
  through an alpha mask, the tint is a rect in `cursed-500` with `mix-blend-mode: color`, and the
  ink is an `feColorMatrix` with no colour in it at all. `card-look.test.ts` renders every
  frame × pattern × picture on every kind and shape, and fails on a non-token colour or an
  undeclared `url(#…)`, exactly as `card.test.ts` does for the plain card.
- **A card is a `CardDocument` now, not a string** (`domain/card-document.ts`). Each layout tags
  its pieces with a role (`ground`, `picture`, `title`, `chip`, `block`, `footer`, `trim`), and
  `assembleDocument` wraps each layer in `<g data-layer="…">`. `documentSvg(doc)` is the same
  SVG as before; `documentSvg(doc, id)` is one layer alone, with **every** `defs` entry — a
  layer rendered by itself still needs the panel clip it points at.
- **Motion is a pure timeline.** `domain/card-motion.ts`: five entrances (none, reveal, ink,
  stamp, surge), three speeds, an ambient effect afterwards (embers or a shimmer), a hold of one
  to eight seconds and an optional loop. `buildTimeline` schedules each layer; `poseAt(timeline,
  layer, t)` returns its opacity, offset, scale, reveal and glow. Blocks build top to bottom and
  the footer always comes last. Embers come from a deterministic hash, not `Math.random`, so two
  exports of one card are the same file. ⚠️ Tests hold every entrance at every speed to exactly
  the still card through the hold — an animation that settles one pixel off is a card that no
  longer matches its own PNG.
- **One drawing function for every output.** `services/card-animate.ts` rasterises each layer
  once to a canvas, then `drawFrame` composites them at a time `t`. The live preview, the GIF
  and the video all call it, so what plays under the card is what gets written.
- **The preview only plays when asked**, and any change to the card or the motion stops it. That
  is how reduced motion is respected here: nothing moves that nobody pressed Play for, and the
  exported files are artifacts for posting rather than motion in the interface.
- ⚠️ **The window's CSP allows `img-src data:` and not `blob:`.** `loadSvg` and
  `images.ts`'s `loadBitmap` both used blob URLs, which that policy refuses, so the card's still
  PNG and JPEG export failed under the real CSP before any of this work. Found by testing the
  built app served with the CSP header from `tauri.conf.json`, not under `npm run dev`. Both
  are data URLs now. Test anything that loads an image under that header.
- **With no picture, the grade sits above the name.** The faint grade device was centred in the
  band; on the Brief's shallow header it landed behind a two-line title. `portraitBand` keeps
  it clear of the bottom `TITLE_ZONE` of a band that fades downwards, which changes nothing on
  the full-height card.

**Full sheets, cursed tool cards and the second batch of motion**

Requested by TNG Staff on 29 Nov 2026: "more styles for the card animations for each card type",
"an exportable image and animation gif for the entire character sheet with a lot of different
styles to choose from", and "a character sheet for Cursed Tools, with the same benefits".

- **The sheet is a shape, not a new panel.** `sheet` sits beside card and backdrop in
  `CARD_PRESETS`, offered to characters and cursed tools. Choosing it swaps the block checkboxes
  for a style picker and a section list (`SheetFields.tsx`); everything else — the look, the
  palette, the motion, PNG/JPEG/SVG/GIF/MP4, the `cards` folder — is the card panel's own.
- **Content once, drawn eight ways.** `sheet-content.ts` and `sheet-character.ts` turn a record
  into a header and a run of sections (pairs, prose, lists, a named technique) with nothing about
  looks in them; `sheet-layout.ts` draws that in a style. So eight styles cannot disagree about
  what a sheet says. Empty fields and sections leave themselves out rather than printing a label
  with nothing under it.
- **A style is a recipe** (`sheet-style.ts`): a header (band, side photo, centred portrait, manga
  banner, console), a heading (bar, stamp, brush, slant, prompt, spine, tab, rule), a container,
  one or two columns, a bullet and an ornament. Registry, Dossier, Scroll, Manga, Terminal,
  Codex, Ofuda, Minimal. It stacks with the kind's frame, pattern, picture treatment and palette.
  Remembered per kind in `CardStyle.sheet`; which sections are switched off is per sheet
  (`CardOptions.hidden`).
- ⚠️ **A sheet is as tall as its content.** Width 1000, height worked out by the layout and
  carried on the `CardDocument`; `useCard` reads `doc.width`/`doc.height`, never the preset's,
  for the still size and the raster. Capped at `MAX_HEIGHT` (7000): a section that would cross it
  is left out whole, as `fits()` does on a card. Two columns fill whichever is shorter; a `span`
  section (stats, technique, backstory, mission log) evens them first and takes the full width.
- ⚠️ **Dossier and Terminal bring their own face** (Courier New / Cascadia Mono stacks, local
  only, §1). `drawingFonts` returns the faces a graphic is drawn in, and `useCard` builds the
  measurer from the same stacks — measuring in one face and drawing in another overflows.
- **Pair values wrap to two lines and break after a hyphen** (`wrapAtHyphens`). One line with an
  ellipsis is right on a card; in a sheet's narrow column it hid "Japanese-British".
- ⚠️ **`notes` never reaches a sheet or a cursed tool card**, for the reason the mission card
  leaves out `trueSituation`: a picture has no spoiler tags. `sheet-graphic.test.ts` and
  `card-kinds.test.ts` check every style and shape.
- ⚠️ **Nothing on a sheet calculates a stat** (§4) — stats print as typed, effective reserves is
  the one derived reading, shown only when it differs, exactly as on the card.
- **Seventeen entrances now, and each kind has two of its own.** `card-motion-presets.ts` holds
  the list, the recipes and `SIGNATURE_PRESETS`: Domain Expansion and Awakening for characters,
  Banner unfurl and Seal press for clans, Dossier and Intercept for missions, Forge and Blade cut
  for cursed tools; Focus pull, Cascade, Iris and Drop are shared. The panel lists a kind's
  signatures first, but every entrance works on every kind — a signature is a suggestion.
- **New pose channels** (`card-pose.ts`): rotate, iris, slash, dim, blur and slices (a torn
  signal). `drawFrame` turns them into clips, `context.filter` and strip-by-strip drawing; the
  blade cut's bright edge is clipped to the layer it is cutting. ⚠️ Every curve must end exactly
  on `REST` at `p = 1` — `poseAt` returns `REST` itself once a track ends, so a curve that ended
  at `sin(π)` (6e-17) or anything else would jump on the next frame. `card-motion.test.ts` checks
  all twenty.
- ⚠️ **A long stack is staggered tighter, not longer.** A sheet has up to twenty blocks; at a
  card's stagger that was three seconds of waiting. The blocks share at most `BLOCK_WINDOW`
  (2.2 s) between them.
- **Six ambients** (`card-ambient.ts`, painted by `services/card-ambient-paint.ts`): embers and
  shimmer, plus falling ash, a cursed aura, scanlines and crackle. All deterministic.
- ⚠️ **An ambient that changes every pixel is GIF weight.** Rolling scanlines made a short
  sheet's GIF 10.7 MB; the lines now stand still and only the bar rolls (3.7 MB). The aura
  changes all four edges, so it is stepped at 8 a second and the GIF writer folds the frames
  between (5.6 → 4.2 MB on a tool sheet). A full character sheet is about 1.5–3 MB with no
  ambient or embers, but **13.5 MB with the aura** — past Discord's limit. The panel says so for
  sheets; the MP4 stays small. Weigh any new ambient against a sheet's GIF before shipping it.
- Measured in a real browser (headless Chrome, the app's own code): a full character sheet in
  Manga with Cascade and embers encodes in about 8 s, 600×2600, 3.2 MB.

**Card templates for factions and clans**

Requested by TNG Staff on 29 Nov 2026: "Card styles for known factions and clans, and enable
customization of those templates". `domain/card-template.ts`, the shipped set in
`card-template-presets.ts`, the editor in Settings → *Card templates*.

- **A template is a named look plus who it is for**: a palette (six seeds), two faces, a
  frame/pattern/picture, a motion and a sheet style, and lists of faction and clan names.
  `templateStyle` lays it over the kind's `CardStyle`; the briefing film stays the kind's.
- **Shipped:** Jujutsu Sorcerers, Curse Users, Curses (the app's own three faction theme seeds),
  UN-PACT and Deltaforce (the accents `FACTION_ACCENTS` sampled from their emblems), Rebel
  groups, Neutral, and the Masami Clan (seeded into every vault). Each is editable, can be
  switched off, and resets to as shipped; it cannot be deleted. Staff add, duplicate and delete
  their own, and any clan record with no template is offered one in a click.
- ⚠️ **The palettes are data, like `THEME_PRESETS`** — the same precedent, and the same rule:
  nothing reaches a card except through `buildThemeTokens`. `card-template.test.ts` renders
  every template on every kind and shape and fails on a colour that is not one of its tokens,
  and holds every shipped palette to AAA body text, the bar the theme presets meet. The Masami
  gold is an invention; the clan document gives a motto, not colours.
- **Matching** (`matchTemplate`): the record's clan first, then its faction, then its
  affiliation (a character); a clan record by its own name; a mission by who it is for; a cursed
  tool never — it is styled by hand. Names compare loosely (`nameKey`): case, punctuation, a
  leading "The" and "Clan" either side are ignored. First enabled template in list order wins.
- **Each card picks** `auto`, `none` (the kind's own style) or a template by id
  (`CardOptions.template`, per card, not saved). A template picked by name is honoured even
  when switched off; `auto` only finds enabled ones, and nothing when *Match automatically* is
  off in Settings (`cardTemplatesAuto`).
- ⚠️ **An edit goes to whatever is drawing the card** (`hooks/useCardStyle.ts`). Under a
  template, the panel's look, motion and sheet-style controls edit that template for every card
  it draws; the picker's note says so in as many words, every time. Palette and faces are edited
  only in Settings, as the kind's are.
- ⚠️ **This is not §9's rejected auto-theme.** That was the *interface* repainting as you moved
  between records. A template changes the graphic *of* a record, which is its purpose, and the
  panel always names the template, why it was chosen and how to turn it off.
- Additive in `config.json`: a built-in the file does not mention is added as shipped (so a
  template shipped later reaches everybody), a mentioned one keeps its edits, an entry with no
  id is dropped, a bad colour falls back to the shipped one.

**Animated exports — GIF and video**

- **GIF because Discord plays it in the channel without a click**; MP4 is sharper but waits for
  one. Both are offered, and the panel says which does what.
- ⚠️ **The GIF encoder is hand-written** (`src/media/gif.ts`, under 500 lines) rather than a
  dependency (§10). Palette: the theme's tokens are placed exactly, then median cut fills the
  rest from four sample frames. Pixels that are not an exact token are Bayer-dithered, so flat
  panels stay flat. Each frame stores only the rectangle that changed, with unchanged pixels
  transparent (disposal 1), and a frame identical to the last is folded into its delay — which
  is why a two-second hold costs almost nothing. 20 fps. The NETSCAPE loop block is written only
  when Loop is on, so a card that plays once stays on the finished card.
- `gif.test.ts` carries its own decoder and round-trips frames, folding, the loop block, a
  dictionary reset on noisy input and the fixed palette. The encoder was also checked against
  Pillow. A Walker card with reveal and embers encodes in about two seconds, 600×840, roughly
  2 MB; *Large GIF* is 900 px tall.
- ⚠️ **Video is encoded frame by frame, never recorded in real time.** The first version used
  `MediaRecorder` on a playing canvas, which stamps frames by the wall clock, and TNG Staff
  reported the videos lagging at the start (28 Nov 2026). Measured: frames 30–60 ms apart around
  half a second in and the opening frame repeated — the encoder starting, a picture's first GPU
  upload and the panel re-rendering its progress every frame all landed in the first second. Now
  each frame is drawn at exactly `i / 30` s and handed to WebCodecs' `VideoEncoder` with that
  timestamp (H.264 Baseline, level 4.0), and `media/mp4.ts` — hand-written, like the GIF writer —
  wraps the frames in an MP4 with `moov` first. Every frame is 1/30 s apart by construction, and
  it runs several times faster than real time (a 15 s film in about 2 s here). `mp4.test.ts`
  reads the boxes back; ffprobe and a full ffmpeg decode were clean in a real export.
- `MediaRecorder` survives only as the fallback for a machine without `VideoEncoder`: warmed up
  first (every picture drawn once before the clock starts), given 300 ms for its encoder to start,
  and moving the progress line every 2 % rather than every frame. The in-app preview gets the same
  warm-up. Don't move video export back to real time.
- `card_write` accepts `gif`, `mp4` and `webm` alongside `png`, `jpg` and `svg` — still a
  whitelist. **This changed `exports.rs`, so the Rust side needs a rebuild.**

**Briefing films**

Requested by TNG Staff on 28 Nov 2026, after the mission briefings and loading screens of Call of
Duty: Modern Warfare 1–3: a short animated briefing for a mission posting, in three styles, in two
shapes (wide 1280×720 and tall 1000×1600), as a GIF or a video. It sits under the mission's card
and brief — in the Mission Generator from the draft, and in the Library for a saved mission.

- **Military, for UN-PACT** — a secure intel feed. Static breaks into the feed, the picture is
  desaturated, tinted and pushed in on, a reticle closes on the target over a made-up grid
  reference, the operation name glitches in, and the loading-screen block is typed out under a
  running clock. Orange, and since 28 Nov 2026 with the **UN-PACT crest** (TNG Staff sent the
  emblem): it flashes up as the static clears, then sits before the name in the header. Only
  when UN-PACT is the issuer (`isUnPact`) and the panel's switch is on.
- **Militia, for rebel groups** — a photocopied dossier on a camcorder. The page is the palette
  turned over (lightest token as paper, darkest as toner), the photo is taped down and circled in
  marker, the group's name sprayed through a stencil, the details on a crooked typewriter, and
  BURN AFTER READING stamped at the end.
- **Formal, for the Academy and clans** — a sealed order. Letterhead in the house face, the brush
  rule, each line coming into focus, and the issuer's seal: 次世代 for the Academy, a square seal
  cut with the initials for anyone else (`stamps.ts`, `sealsWithMark`).
- **Deltaforce** (added 28 Nov 2026) — an encrypted dispatch. The rank's sigil is traced in light
  at the centre, stroke by stroke, flares and slides aside; the picture fills its outer triangle
  (lighter inner lines over it); every line decrypts out of a run of noise; END OF DISPATCH. Three
  ranks, lowest to highest: **Assailant, Conjurer, Vessel**, picked in the panel.
- ⚠️ **The sigils are measured geometry, not drawings.** `domain/sigils.ts` holds them as strokes
  in the originals' 512-unit space, located on the supplied images' scanlines and checked against
  them pixel by pixel. The circle's breaks are a clearance around the heavy outer triangle;
  `ringArcs` turns that into drawn arcs, so the film and the panel's `SigilIcon` need no mask
  (a mask needs a black and a white). Change a number only against the source images.
- **Each faction has a colour** (`FACTION_ACCENTS`): UN-PACT `#ffc800`, its emblem's orange, and
  Deltaforce `#00ff00`, its sigils' green — both sampled from the images TNG Staff sent. Militia
  and formal default to the card's colours. Editable per style in the panel. A faction colour
  only replaces the three accent tokens (`accentTokens` in `theme.ts`, derived as the theme
  derives them), so the painters still see nothing but tokens.
- ⚠️ **The crest ships as a shape only.** `assets/factions/un-pact-crest.png` is the emblem's
  alpha channel at 768 px; `unPactCrest()` colours it with the accent when drawn. Don't replace it
  with the coloured original — the colour would then live in an asset, out of reach of Settings.
- **UN-PACT and Deltaforce are factions** in the app too: `domain/factions.ts` holds the lists the
  faction boxes suggest (the mission's "For" and the character's faction), still free text.
- ⚠️ **Original, not lifted.** The grammar is borrowed; no game's logo, font, sound or footage is.
  Faces are system faces named Windows-first (Bahnschrift, Cascadia Mono / Consolas, Courier New,
  Ink Free) with generic fallbacks, matched locally and never fetched (§1). On a machine without
  Ink Free the marker falls back to a cursive or serif face — tested only on that fallback here.
- **Pure where it can be.** `domain/briefing.ts` turns a mission and the panel's choices into a
  `BriefingScript`; `domain/briefing-timeline.ts` schedules it as named **beats** (`title`,
  `fact-2`, `objective-0`, `stamp`), typed beats lasting as long as their text. A long posting is
  played faster, never longer: the entrance is capped at `MAX_INTRO` and every beat compressed
  together. `briefing.test.ts` covers both.
- ⚠️ **A film has no spoiler tags either**, so `trueSituation`, `veil` and `support` never reach a
  script; a test checks every style and shape.
- **Only what fits is drawn.** Each painter lays out first, drops a line that would run off the
  frame (whole, as `fits()` does on the card) and returns the trimmed script, and the timeline is
  built from that — so no beat waits on a line that is never shown.
- ⚠️ **Tokens only, still.** Every painter takes a `Palette` from the mission card's tokens
  (`kit.ts`); `rgba()` only adds an alpha to one of them. No hex literal under `services/briefing/`.
- **One pipeline for everything animated.** `services/animation.ts` takes an `Animation` (a size,
  a length, `draw(context, t)`) and plays it, encodes the GIF or records the video. The animated
  card and the film both go through it, so neither has its own encoder loop.
- **The preview shows the finished briefing**; the film plays only when asked (reduced motion).
- Remembered with the mission card style: style, shape, loop, and **the issuer per style** (so the
  UN-PACT GM sets it once). Title, opening line and which sections show are per film. Files are
  `<mission>-briefing-<style>-<shape>.gif|mp4|webm` in the mission's `cards` folder.
- ⚠️ **Size is the push-in.** Every frame of the military picture's zoom changes the whole frame,
  so it is most of a GIF's weight: at 4.2 s an 800-wide military GIF with a picture was 7.2 MB, at
  2.2 s it is 4.9 MB (tall 4.7 MB). Militia ≈ 2.7 MB, formal ≈ 0.3 MB. A *large* military GIF can
  pass Discord's upload limit, and the panel says so; the MP4 (≈ 2.5 MB, written in ≈ 4 s) stays
  small. Lengthen that beat only with the file size in view.

**Importing a submitted sheet**

`domain/oc-import.ts` reads a sheet in the server's own OC format back into a character — the
inverse of `character.discord.md`, and the piece that turns this from Dan's tool into the
server's. Three things keep it honest:

- ⚠️ **Section-aware, because the template says *Affiliation* twice** — the school under
  «Personal», the side under «Sorcerer Profile». A flat label map silently puts one in the
  other's field. Every label is looked up under the heading it appeared beneath, and
  `oc-import.test.ts` pins exactly that.
- **NFKC first**, through `normaliseLabel`, for the same reason the harvester needs it.
- **Nothing is guessed.** An unknown label is *reported*, not filed somewhere plausible — the
  same rule as the harvester's refusal to add a keyword guesser.

A value runs from after the colon to the next label or heading, so a multi-paragraph backstory
survives. `statFromText` is tolerant by design: the template tells players to write the bonus
in brackets beside the stat, so `C3(+2 from [Inhuman Physicality](link))` is normal input and
is read as C3, not as a failure. The result is a **patch**, merged over a fresh character and
then run through `parseCharacter` — the vault's own reader, so an imported record is validated
exactly like one off disk — and it lands as an unsaved draft. Nothing reaches the disk until
Dan looks at it, which is the point of the review panel beside the paste box.

**A crash must not cost the whole screen**

`components/ErrorBoundary.tsx` wraps the routed module (keyed on the module id, so moving away
clears it) and the card panel separately. React unmounts the **entire** tree when a render
throws and nothing catches it, so one bad section took the sidebar, the record and everything
with it: the window went empty, the background image was all that was left, and there was no
message, no stack and nothing to act on. That happened to a character sheet.

Same bargain `tables.rs` makes for a malformed user table (§5): degrade to "this one was
skipped", never to a blank app. The error text is shown rather than swallowed, because the
first question is always *what* broke. It is the one place a class component is allowed —
`componentDidCatch` has no hook equivalent.

⚠️ **A prop rename spans two files, and half of it is worse than none.** `CardSection`'s prop
went from `character` to `subject`. The component was updated and shipped; `CharacterSheet.tsx`,
which passes it, was edited in the same breath but **left out of the write-back**. On the target
machine the new child then read a prop the old parent no longer sent, and the hook got
`undefined`.

Both of 11 Nov 2026's reported faults were that one omission, and nothing else:

- **A character sheet that went blank**, showing only the background image. No boundary existed
  yet, so the `TypeError` unmounted the whole tree.
- **`Cannot read properties of undefined (reading 'kind')`** in the card panel, once the
  boundary was there to catch it.

Two lessons, both about diagnosis rather than code:

- ⚠️ **Verify the write-back, do not assume it.** It reproduced nowhere locally for the obvious
  reason: the local tree was internally consistent and the target's was not. Listing the
  changed files and comparing sizes against the machine takes seconds and would have found it
  immediately. A fault that cannot be reproduced from the same code is evidence the code is
  *not* the same.
- ⚠️ **Do not offer a cause that has not been tested.** "A stale Vite module graph" was proposed
  here, written into this file, and was wrong. It was plausible, it fitted the symptom, and it
  sent the user to restart a dev server twice for nothing. Reproducing the *mechanism* (an
  undefined prop gives exactly that message) is not the same as establishing the *cause*.

`useCard` now throws a sentence naming what is wrong instead of a `TypeError` thirty frames
deep, which is what a guard at an entry point is for.

**Mutations and trait slots**

A `Mutation` carries `usesTraitSlot` (Dan, 11 Nov 2026) — some of them cost a trait slot as
well as Trait Points.

- ⚠️ **It is slot accounting, not a stat, and nothing is stored on the character.**
  `slotTakingMutations(clans, clanName, ids)` resolves the ticked ones and `traitSlotUsage`
  takes the count as an argument; no `Trait` is written into `character.traits`. A trait the
  app invented would double-count the moment Dan typed the same one in by hand — exactly what
  §4 warns about for clan bonuses. Computed where shown, like the members roster and backlinks.
- `domain/problems.ts` gets the clans out of the `records` list it was already handed, so it
  stays pure.
- Additive: a clan saved before the field parses with the box unticked.

⚠️ **A textarea backed by a parsed list must hold its own raw text.** The obvious version —
value derived from the list, re-parsed on every keystroke, blank lines filtered — makes a
newline impossible: pressing Enter gives `"…\n"`, the blank line is dropped, the value
re-renders without it, and the keystroke is undone as fast as it is typed. A second line is
unreachable. **This shipped**, on the clan mutation editor, and Dan hit it. The mechanism lives
in **`useLineBuffer`** (`components/form/fields.tsx`): it holds the raw text locally and sends
only the parsed list upward, taking the model back only when the model says something the text
does not. Use it for every list-in-a-textarea. Two wrappers sit over it — `LinesField` for the
form-field surfaces and `LinesArea` in `routes/clans/RowList.tsx` for the clan rows — because
the two live in differently styled contexts; the *mechanism*, not the markup, is the part that
must never be reimplemented. `AreaCell` is for plain prose.

**Traits and defects**

Two vaults of their own (Dan, 11 Nov 2026), so a trait can be written once and put on any
sheet. `TraitRecord` and `DefectRecord` are entities, which is what buys them folders,
cross-links, search, visibility, print and both export formats with no special-casing — the
same bargain `Lore`, `Curse` and `Clan` made. The rules themselves are in §4.

- ⚠️ **They record. They do not apply.** §4 is unconditional, so picking one onto a sheet
  copies its lines in as text and changes no Class. This is the third surface to draw that
  line, after the clan bonus and slot-taking mutations, and for the same reason: a modifier
  Dan has already typed into a stat must never be counted a second time.
- ⚠️ **A copy, not a link** — his call, and the stronger reason is historical rather than
  technical: a trait on a sheet records what that character *took*. Editing "Eccentric Genius"
  in the vault next year must not rewrite the sheet of someone who took the old wording, and
  deleting it must not empty their build. `traitFromRecord` in `domain/attach.ts` does the
  conversion, beside `techniqueToInnate`, which made the same choice.

**A trait is not a list of effect lines.** It is a description plus a «Bonuses and Drawbacks»
block, and each entry in that block is a `TraitEntry`: a **name** ("Genius", "Severable Bond"),
the text, a bonus/drawback marker, an optional grey **note** under it, and an optional
**condition** grouping it under its own heading.

- ⚠️ **The bonus/drawback marker is stored, never read off the text.** This is the whole reason
  a `ClanModifier` could not be reused: `modifier()` decides direction from a leading + or −,
  and half the server's own entries carry neither. *Supervision — "every member of your team can
  receive one re-roll"* is a green bonus with no plus in it; *Quirky — "you must have one quirk
  of some kind"* is a red drawback with no minus. Inferring would colour both wrong. The editor
  toggles it with a button and `traits.test.ts` pins it.
- **There is a third marker: the white diamond ◇** (TNG Staff, 28 Nov 2026) — *"some additions
  are not benefits nor drawbacks"*. `TraitEntry.kind` is `bonus | drawback | neutral`; the button
  cycles bonus → drawback → neither. A file saved before this reads exactly as it did: an entry
  with no stated kind is still a bonus. Neutral lines export under their own **Other effects**
  heading, after Drawbacks, in both template sets.
- A **condition** is a string on each entry, not a nested list — "Whenever Alone (Team of One)",
  which Corrective Authority genuinely has. Flat means an entry moves between blocks by typing
  and nothing has to be restructured to add one; `entryGroups()` does the grouping, main block
  first.
- A third block, `➤『REQUIREMENTS』`, is **`requirements: string[]`** — a list, not a line.
  Biological Blueprint has two bullets and one of them is conditional on how the trait was
  acquired ("If Developed: Must have a heavily scrutinized reason"), which a single field would
  run together. The parser reads an older `prerequisite` string into a one-item list, so a file
  written before this reads fine.
- Bonuses, drawbacks and other effects export as **three lists**, not one. On paper and in Obsidian there is no
  colour to carry the distinction, so merging them would lose the shape of the block entirely.

**What the rarity decides.**

- The six rungs and their prices are **fixed in `domain/traits.ts`**, not editable in Settings
  (Dan, 11 Nov 2026) — the same standing as the grade ladder, and unlike the mission difficulty
  tiers, which a GM tunes. The server sets the price; the app only quotes it. The editor offers
  them as a dropdown.
- ⚠️ **`TraitRecord` has no `tpCost` field at all.** The cost is read back through
  `traitCost()`, so a saved record can never disagree with the published table. A `DefectRecord`
  *does* have one, free text, because the defect rules do not exist yet.
- Legendary and Extraordinary need Admin and Owner permission plus a roleplay sample;
  `rarityPermissionNote()` writes that sentence once, for the panel and both templates.
- ⚠️ **Every derived field belongs in `NEVER_MERGED`** (`obsidian-merge.ts`): `rarity` reads
  "Exotic" and stores `exotic`, exactly the trap `grade` is, and `cost`, `slot`, `acquisition`
  and `permission` are all sentences built from a non-string field. `mergeKind` skips most of
  them today only because no property of that name holds a string — an accident of the key, not
  a guarantee.

**The rest of the shape.**

- **Two kinds, not one with a polarity flag.** Separate folders on disk and separate boards on
  screen. They share `TraitLike` for what is genuinely common, and one parameterised hook and
  one parameterised board serve both — a second copy of either would be a field added to one
  surface and forgotten on the other, with nothing to catch it. That is the `CardSection` prop
  bug waiting to happen again. The *editor* is split into `TraitEditor.tsx` purely for length.
- ⚠️ **They are the third and fourth ungraded kinds**, after lore and clans. `entityGrade()` is
  a written-out `switch` rather than a lookup in a list, because `UNGRADED.includes(kind)` does
  not narrow the union and `entity.grade` then fails to typecheck — the compiler doing exactly
  the job that function exists to do. Do not "tidy" it into an array.
- ⚠️ **`usesTraitSlot` defaults the other way for a defect**, in both the constructor and the
  parser: a trait spends a slot, a defect hands points back. `traits.test.ts` pins that the two
  agree, because a hand-written file that omits the field must mean the same thing either way.
- ⚠️ **The copied notes are one line, not three.** A character's `Trait.notes` is shown in a
  single-line input, so newlines in it are invisible — the first version put
  "Cost: 6 TPSource: Background" on screen while looking perfectly correct in the data. The
  test pins the separator, not just the content.
- **The picker reads its collection when opened**, rather than through a provider.
  `ClansProvider` exists because three surfaces resolve a bonus against the same clans; this is
  one surface and one click, so a `TraitsProvider` would be machinery bought for nothing.
- **No generator**, as asked. A rolled perk is not a thing anybody wants, and §4 forbids the app
  deciding mechanics anyway. `createTrait` is the constructor, beside `createLore`.
- **No card layout.** `EntityDetail` offers the card panel to clans and missions only, and
  `CardSubject` is typed to the three kinds that have one — so there is nothing to gate.
- The glyphs are a cut gem and the same stone split. ⚠️ The first attempt drew a rounded
  rectangle with a peak inside it, which is the missing-image icon every app uses, so a trait
  card looked like a broken portrait. A glyph only works if it reads as its own thing at 14px.
- ⚠️ **No `w-full` in the entry editor's shared field class.** Two width utilities of equal
  specificity are decided by the order Tailwind *emits* them, not the order they sit in the
  attribute, so `${FIELD} w-40` left the name box full width and squeezed the effect box to
  nothing. Widths are set per input there.

**Dan's ten traits are seeded** (`domain/trait-seed.ts`): Eccentric Genius, Perfect Vessel,
Jujutsu Prodigy, Infamous and Medic (Extraordinary), Shikigami Master (Legendary), Corrective
Authority (Rare), Hard Worker (Uncommon), and Biological Blueprint and Waste Not (Basic),
written into the traits collection as he supplies them. Ids are derived from the name, so
seeding twice can only ever write the same files.

- ⚠️ **Seeded per id, NOT "only when the collection is empty" — and that distinction is a bug
  that shipped.** The first version copied `masamiSeed`'s guard, which is right for a clan (one
  record, written once) and wrong for a list that grows in batches. The day six more traits were
  added to the code the folder already held four, so the whole seed skipped and none of the six
  ever appeared. Dan ran it and they were not there.
- The decision is **`missingSeeds()` in `trait-seed.ts`** — pure, and tested for exactly that
  case. It lived inside the hook as `found.length === 0`, where nothing could catch it, because
  hooks are not unit-tested (§9). Logic that decides whether to write to disk belongs in
  `domain/` for that reason alone.
- Three conditions, each load-bearing: **not already on disk** (never overwrite a record he has
  edited), **not already recorded in `Settings.seededTraits`** (one he deleted on purpose stays
  deleted — which is what a plain "write whatever is missing" would silently resurrect, every
  time he opened the board), and **nothing in the collection failed to parse** (the one guard
  worth keeping from the clan version: writing into a folder whose bad file is being skipped
  would look exactly like losing it).
- `Settings.seededTraits` records every seed id, the ones already on disk included. Absent from
  an older `config.json`, it parses as none recorded, and the on-disk check is what stops the
  four already there being overwritten on the upgrade.
- ⚠️ **The board says what it wrote**, in a dismissible line — not only through `announce()`.
  Same lesson as the card export: a write nobody can see is indistinguishable from a dead
  button, and this one went unnoticed for exactly that reason the first time.

- ⚠️ **Transcribed, not corrected.** "untill", "schitzophrenia", "supress", "by staf" and the
  rest are reproduced as the server writes them, and tests pin several of them. The vault should say what the server
  says; silently fixing the spelling would make the two disagree in a way nobody would notice.
- They are **records in his vault, not entries in `data/canon/`**, for the same reason the
  Masami clan is: every file in `data/canon/` is parsed as a roll table, and nothing rolls a
  trait. Once written they are ordinary records — edit, rename or delete them.
- ⚠️ **A broken Discord reference is not content.** Medic's *Specialist* line is followed on
  screen by "see # unknown" — Discord failing to resolve a channel link, not something Dan
  wrote. It was left out rather than transcribed as if it were text. Several traits also point
  at other traits in prose ("You have the Soul Perception trait", "See: Mutated Body"); those
  stay as written, because the targets are not in the vault and a cross-link to nothing would
  dangle.
- A test asserts the **drawback markers for all ten**, by name. A mis-transcribed marker is
  otherwise a green line nobody notices.

**The problems panel**

`domain/problems.ts` finds what is quietly wrong: dangling links, pictures whose file is gone,
two records of one kind sharing a name, unnamed records, characters over their slot limits, and
a clan seat still claiming a character who has been deleted (`holderId` is not an `EntityLink`,
so the dangling-link check cannot see it).
Nothing here is new information — the value is that nobody goes looking, and each of these is
harmless until the worst moment.

- **A problem is a note, never a block.** Several are legitimate on purpose: a character over
  slots is a soft warning by design (§4) and a missing picture is "never an error" (§9). A
  checker that nagged about deliberate choices would be switched off within a week, and then
  it would not be there for the one that mattered.
- Image names are **passed in**, not read — the module is pure. `null` means the caller could
  not find out, and the picture check is then skipped rather than reporting every record as
  broken. `images::list` in Rust is what supplies the set.

**Relations map**

The Relations page (相関, *sōkan*: 相関図 is the word for a who-is-tied-to-whom chart) draws the
vault as an Obsidian-style graph (Dan, 2 Dec 2026). **Nothing new is stored.** Every tie is
read from what records already hold, by `domain/relations.ts`:

| Tie | From |
|---|---|
| Family, Partner, Mentor and student, Ally or friend, Rival, Enemy, Other relation | A sheet's **Relationships**. The name is matched to a vault character (case-insensitive), the free-text relation sorted by keyword (`relationType`, checked partner → family → mentor → enemy → rival → ally, so "girlfriend" is not a friend and "ex-wife" not family). |
| Went on | A **Mission log** entry whose title is a saved mission's name; labelled with the outcome and MVP. |
| Clan | A sheet's **Clan** line matched to a clan record, with or without "Clan". |
| Linked record | Any record's **cross-links** (`domain/links.ts`), typed by their note when it names a relation. |

- **Unresolved nodes.** A Relationships name or log title that matches nothing becomes a faint,
  dashed "?" node shared by everyone who names it — Obsidian's unwritten note. Saving a record
  under that name joins it up.
- **One edge per pair and type.** A tie written on both sheets is one line, marked mutual, with
  both wordings in its label. One-way ties (a mentor written on one side, a log entry, a link)
  carry a chevron toward whom they are about.
- ⚠️ **The rank filter applies** (§4a): a record above the viewing rank is not a node, and no
  edge leads to it. Characters carry no rank and always show.
- **Styles never rely on colour alone** (`components/relations/edgeStyles.ts`): each type has a
  token colour *and* its own dash pattern — blood for the personal, the accent for the
  professional, ash for records. The legend is the filter, Obsidian-style: a checkbox per type
  and per kind of record, plus "Show records with no ties" (off by default).
- **The layout is ours** (`domain/graph-layout.ts`), not d3-force — no dependency (§10). O(n²)
  repulsion plus a firm shove inside a minimum gap (96 units, so pictures and names never
  stack), springs on edges, faint gravity. Deterministic: start positions hash from ids, so
  the same vault opens to the same picture. Positions survive a refilter.
- **It settles live**, a frame at a time, and warms up when a node is dragged; let go and the
  node rejoins the simulation, as Obsidian's do. ⚠️ Under reduced motion it runs to rest at
  once and only moves while you drag. The rAF id is zeroed on unmount, or StrictMode's remount
  left the loop believing it was already running.
- Wheel zoom is a native non-passive listener: React's is passive and cannot stop the page
  scrolling. Pan by dragging the background; Fit to view re-centres.
- **Keyboard:** every node is a focusable button named with its kind and tie count; focus lights
  it like hovering, Enter selects. The detail panel lists the selected node's ties as buttons
  grouped by type, so the whole graph can be walked without a pointer.
- Read on open and on Refresh, like every page that reads the disk.
- **Factions** (Dan, 2 Dec 2026). Each node has a `side` read from free text by
  `domain/relation-factions.ts` — a sheet's Affiliation, a mission's Open To — so "sorcerer",
  "Sorcerers" and "SORCERERS" agree; anything unrecognised is *Another side*, records with
  none are *No side*. Shown as an **emblem badge** (the icon set's sorcerer, curse-user and
  curse figures, the UN-PACT crest masked into `currentColor` with `mask-type: alpha`, the
  Vessel sigil thickened 4×, a ring-and-rule for Neutral) and/or a **patterned ring** — each
  side its own token *and* dash (`FACTION_RINGS`). The legend's Factions section filters by
  side. **Group by faction** gives each side an anchor round a circle (No side in the middle)
  and the layout pulls toward it instead of the centre (`anchorGravity`, firmer than plain
  gravity, or the sides never part).
- **Display settings** persist in `Settings.relationsView` (`domain/relations-view.ts`): node
  size (60–180%), pictures on/off, names always / when pointed at / never (the name is still a
  `<title>` tooltip), name size, how the side is shown, group by faction, and whether the
  legend is folded. The **filters do not persist** on purpose — a map that opened half-hidden
  next week would look like missing data.
- **Zoom** has buttons (−, the percentage which resets to 100%, +, Fit) and keys on the focused
  map: + and −, 0, F. 15%–400%. Selecting from the panel or Find pans an off-edge node into view.
- **The legend folds**: the whole panel to a 2.5 rem strip ("Fold away", remembered), and each
  section — Ties, Factions, Records, Display — on its own, as native `<details>`.

**Mission rules**

Soft rules under the mission generator (Dan, 2 Dec 2026 — "make missions more refined, with a
soft set of rules that can be toggled on and off below the mission generator"). Six checkboxes
in `components/generator/MissionRules.tsx`, kept in `Settings.missionRules`, defined and tested
in `domain/mission-rules.ts`, applied in `generators/mission-rules.ts`:

| Rule | On (the default for all but noted) |
|---|---|
| Locations in Japan | Location rolls from `mission.place` (76 real towns, villages and cities; wards, towns and villages carry their prefecture), plus a plain site from `mission.site` (32, tagged like the old locations) about half the time. The posting joins them: "A hospital in Sendai". Never a described scene. |
| Factions and known characters as clients | Client rolls from `mission.client.known`, built in memory from `mission.client.named` (the five factions, and offices — the Jujutsu Inspector General is from a real posting) plus every PC and NPC in the vault, tagged by their sheet's Affiliation so a curse user does not post work open to Sorcerers. Neutral and blank fit anywhere. |
| No "Briefing says" or "Actually" | `briefing` and `trueSituation` are not rolled. |
| Roll complications | A toggle rather than a restriction: on rolls them, off rolls none. |
| No Veil, Support or Payout | Those three are not rolled. |
| Round CR rewards | Every CR amount on a multiple of 5 or 10, the step chosen under the rule (Dan: "allow it to be either"). Rounded after the draw and kept inside the bucket's band where it has room; host payout CR too. TP and Yen untouched. |

- **Soft means this:** with every rule off, `missionSpecFor` returns `MISSION_SPEC` itself, field
  for field (tested). Rules only drop a field or point one at another table. Canon, saved
  missions and the record shape are untouched — a removed field is simply saved as `''`.
- **Changes apply from the next roll.** A rule does not reach into a posting on screen and drop
  fields that were locked or edited. The panel says so.
- **Place and site are two fields**, so either can be locked on its own; `missionFromDraft`
  joins them with `composeLocation`. The site is `count: [0, 1]` — which needed the engine fix
  below.
- ⚠️ **A count of 0 now draws nothing** (`draft.ts`, 2 Dec 2026). It used to draw one anyway,
  so a difficulty set to "0–1 complications" in Settings never gave none. Defaults all start at
  1, so no default roll changed.
- **The vault clients are read once per visit** to the mission generator, PCs and NPCs both,
  and the table set's version gains `+vaultN` so a seed is only promised to reproduce against
  the same vault. Outside Tauri there are none, and canon's named clients still roll.
- The three new tables were written straight into canon at Dan's instruction ("Add them now"),
  for him to trim. The old `mission.location` and `mission.client` stay, for when the rules are
  off.
- `mission.md`'s Briefing and "What is actually going on" headings are now sections, so they
  vanish with their fields; the Discord template's code block does the same.

**Mission difficulty**

`domain/difficulty.ts` holds the server's three tiers — **Easy, Medium, Hard** — plus an
editable **Custom**. Each decides how many objectives and complications a posting rolls, how far
above the posting the real threat may sit, the default slot count, and three buckets of rewards.
**The amounts are Dan's own**, supplied 9 Nov 2026, with his summaries kept as the descriptions:

| Tier | Shape |
| --- | --- |
| Easy | Low CR (max 50), very little TP if any (max 3), a **Grade Up for Grade 2 and below**, and more slots (6) to let lower-grade characters in. No money. |
| Medium | High CR (150–200), medium-high TP (max 6–8) — the rare resource, and what really sets the difficulty — money capped at 50,000 Yen so the economy grows slowly, and one **Gold** chest to the MVP. |
| Hard | Low base, most of the reward behind completing **every** objective, the rest in the referee's MVP award with a **Diamond** chest. Should almost guarantee a character death. |

- **Three buckets, because the server pays three ways.** `base` for taking part, `objective`
  only if every objective is completed, `mvp` decided by the referee at the end — and not given
  at all if the event concludes early. They are separate fields rather than one list because
  the host multipliers do arithmetic on them and a GM edits one without disturbing the others.
- **A chest is a tier, not a count** — Wooden → Iron → Gold → Diamond. Gold is normally the
  highest handed out; Diamond is Hard's. A bucket's chest renders as "1 Gold chest".
- **Host payout.** Primary hosts (who made and ran the event) take 3×, secondary hosts 2×.
  **Chests are never multiplied**, and neither is a Grade Up; the output says so in its own
  closing line. The multipliers live in `Settings.hostRewards`.
  ⚠️ `basis` is the one genuinely ambiguous part — "3x rewards" could mean three times the base
  package or three times everything a clearing player sees. It defaults to **base only**, the
  conservative reading, and is a setting so the other reading is one click away. Ask before
  changing the default.
- **Rewards are bands, not tables**, and that is the one place in the project where a generated
  number is arithmetic rather than a draw. The reason is in the file's own header: what a
  posting pays is a range, not a list of evocative fragments, and a table per tier per bucket
  would be files of numbers nobody would read. `generators/rewards.ts` rolls them,
  deterministically, each bucket against its own derived seed so adding a reward to one does
  not shift the numbers in another. Money is rounded to the nearest thousand, because a payout
  of 23,117 Yen reads as a bug.
- **This is not the stat calculator §4 forbids.** Nothing here reads or writes a stat;
  `gradeDrift` picks *which grade to roll at*, exactly as `generators/situation.ts` already
  does, and the rest is currency.
- ⚠️ **Hard's slot count was not supplied** and is a guess (4, between Easy's 6 and Medium's 4).
  Everything else in the three tiers came from Dan directly.
- `settings-parse.ts` merges a partial edit onto the shipped preset by id, so changing one band
  does not lose the rest, and a fifth preset added by hand survives. Host multipliers are
  clamped, and `gradeUpMaxGrade` treats an explicit `null` as "no Grade Up" while absence keeps
  the default.
- Difficulty reaches the engine through `RollConstraints.counts`, a general per-field count
  override kept on the `Draft` so a re-roll honours it. A spec's own `count` stays the default.
- **Switching difficulty rewrites the derived parts immediately** — the three reward buckets and
  the slot count, which the preset decides outright. It deliberately does *not* re-roll the
  objectives or complications: those counts apply to the next roll, because silently discarding
  fields someone locked or edited is worse than a posting whose objective count lags its tier.
- An empty reward box shows the preset's own midpoints as greyed placeholder text
  (`exampleRewardLines`), so an admin writing a posting by hand can see what the tier expects.
  Midpoints and not a roll: a placeholder that moved every render would read as a value.

**Two export formats**

Export renders through one of two template sets, chosen per export:

- `plain` — the readable markdown the app has always written. For Obsidian, for paper, for
  anything read as a document.
- `discord` — the server's own posting format, corner brackets and code fences and all, so the
  file pastes into a channel unchanged. Templates are named `<kind>.discord.md`.

Neither is a lossy version of the other: one is arranged for a page, the other for a channel.
Only **mission, technique and character** have a Discord template, because those are the three
formats the server actually has; anything else falls back to the readable one rather than
writing an empty file. `templateFor()` is where that fallback lives, and `exports.test.ts`
covers both sets.

`components/DiscordPreview.tsx` shows what the export will write **before** it writes it, from
the generator panel and from the library. It renders through `templateFor` and `renderRecord` —
the very same path the export uses, not a second one — so a preview that looks right cannot be
followed by a file that does not, and it offers both formats and a copy button, because a
posting goes into a channel far more often than it goes onto disk.

GM-only lines — the true situation, the veil, support, notes, the host payout — are written into
the Discord output inside `||spoilers||` rather than dropped. The record is already rank-filtered at the
publish boundary (§4a); this is about not spoiling a posting for the players reading it.

**Obsidian vaults**

Export writes an Obsidian vault; import reads one back. Any local folder, which is what makes a
Drive- or OneDrive-synced folder work with no network code (§1).

- **Frontmatter is identity and filing; the body is content, one `## Heading` per field.** All
  of frontmatter round-trips perfectly but reads badly in Obsidian; all of body reads well but
  cannot round-trip, because nothing says which paragraph was which field. The split is the
  compromise, and the failure mode — a renamed heading — loses one field, not the record.
- Headings are the labels from `describeEntity()`, so the exporter and the importer read the
  same source and cannot drift apart. That is why `EntityField` carries a `key`.
- **Import merges onto the record already in the vault; it never constructs one.** A note whose
  id matches nothing is *reported*, not invented. A note without the `jjk-vault` marker is
  someone's own note in the same vault and is left strictly alone.
- `NEVER_MERGED` in `obsidian-merge.ts` holds `grade` and `links`, and the merge skips any
  property that is not a string or a string list. Both guards matter: `grade` reads as
  "Grade 2" but stores `grade-2`, and a technique's `shikigami` is objects rendered as text.
  Without them an import corrupts typed fields with display strings.
- Links are wikilinks in frontmatter, **quoted** — a bare `[[x]]` is a nested flow sequence in
  YAML. They are not written into the body as well, or import could not tell which copy wins.

**Backups and the export folder**

- `backup.rs` makes a **dated folder copy**, not an archive. A zip needs a crate or a
  hand-rolled zip writer and buys nothing: a folder drags onto a stick, opens in Explorer, and
  restores by copying back. Backups live inside the data folder and are skipped when copying
  it, or each would contain every one before it.
- **Restoring** replaces the data folder with a backup, and takes a safety backup *first* so a
  mistaken restore is undoable. It clears the live files before copying, so the result is the
  backup exactly rather than the backup merged over what was there. `backups/` is never
  touched by either operation. The app does not reload itself — tell the user to restart.
- `Settings.exportDirectory` sends markdown exports somewhere else — a shared folder another GM
  can read. It must be absolute and is created if missing. A text field, not a picker: the
  native-dialog plugin was declined (phase 2.3).
- Neither is an exception to §1. There is still no cloud, no sync and no account; these just
  make moving data off the machine something the user does deliberately.

**The image library**

A shared stock of pictures for missions and scenarios — places, weather, moods — kept apart
from the pictures records already own. `domain/library.ts` (the record and its rules),
`services/library.ts`, `media/pack.ts`, `components/images/`, `routes/images/`.

- **A record of its own**, `LibraryImage`, in vault collection `library`; its file sits in the
  same `images/` folder as every other picture. Title, tags, credit, licence and source are
  free text, with tag suggestions grouped by place, time, weather, mood and region.
- ⚠️ **Choosing a library picture copies it.** "From library…" in `ImagePicker` stores a fresh
  copy under a new name and gives the record that. A record never points into the library, so
  deleting or re-captioning a library picture cannot break a mission, and the problems panel's
  missing-picture check keeps meaning what it says.
- **Duplicates by content, not by name.** Every picture carries the SHA-256 of the bytes it was
  added from (Web Crypto, no dependency). Adding or importing a picture already held is
  counted and skipped, so importing the same pack twice is harmless.
- **Packs are how staff share it** — one `.tngpack` file, passed around by hand, because the app
  never goes online (§1). A format of our own rather than a zip, so no dependency: `TNGPACK\0`,
  a u32 version (1), a u32 header length, a JSON header of captions with offsets, then the
  pictures as stored. Big-endian throughout. The decoder skips a bad entry rather than failing
  the whole pack, and refuses any picture over 8 MB, the images folder's own ceiling.
- **Writing goes through Rust** (`pack_write` in `exports.rs`, which checks the magic) into
  `packs/` under the export folder; **reading needs no Rust** — the file input hands the bytes
  to the decoder and each picture is stored with `storeImageBytes`.
- ⚠️ **The licence gates sharing, not use.** `isShareable` passes public domain, CC0, CC BY and
  CC BY-SA, own work, made for TNG and AI-generated; anything else (a stock site's own terms,
  a blank) can be used locally but is held back from a pack unless the exporter chooses
  *Include all*, after a warning naming how many. The licence must read exactly (`CC BY 2.0`, not
  a sentence), and `needsCredit` flags a CC BY picture whose credit is still blank. This is a
  nudge for honest staff, not enforcement.
- The page's kanji are 画像 (*gazō*, pictures), added to `KANJI_SUBSET` and cut into the font.

**Insignia and the faction themes**

- Six presets, one per side in `domain/factions.ts` — `sorcerer`, `curse-user`, `curse`, and
  since 2 Dec 2026 `un-pact`, `deltaforce` and `neutral` — sit alongside the others and go
  through the same derivation and the same contrast checking. The faction card templates take
  their palettes from these (`themeSeed`), so a side looks the same in the app and on a card.
  UN-PACT's and Deltaforce's accents are the emblem colours `FACTION_ACCENTS` sampled. A theme with a story is not an excuse for
  one that cannot be read; the test holds every preset to AAA body text.
- **Record kinds are told apart by shape, not colour** (`domain/insignia.ts`,
  `components/Insignia.tsx`). Eight fixed accents would be eight hardcoded hex values, every
  one of which survives a theme change and looks wrong. A glyph also works for a colour-blind
  reader and in a monochrome print. Everything inherits `currentColor`.
- Themes never change on their own. A palette shifting as you move between records was
  considered and rejected as disorienting; `FACTION_THEME_FOR` is a suggestion the UI may
  offer, not something that applies itself. (Card templates do match a record's faction or
  clan — but they style the record's *graphic*, not the interface; see *Card templates*.)
- The **background image** is a fixed pseudo-element behind everything, with opacity capped at
  `BACKGROUND_OPACITY_MAX` and blur on by default. The cap is an accessibility guarantee, not a
  style preference, and it is enforced in `settings-parse.ts` as well as in the slider — so
  hand-editing `config.json` cannot wash out the text. It never prints.

**Seven interfaces**

Jujutsu, and one per side in `domain/factions.ts` (Dan, 2 Dec 2026 — "add interfaces for each
faction too, and an opening animation for each one"). Asked how far apart they should be, he
chose **fully separate layouts** over one shell re-dressed, and **three separate pickers** —
interface, theme and welcome are each their own setting, so any mix is allowed.

| Interface | Layout | File |
|---|---|---|
| Jujutsu | A board of plaques down the left, folding to icons (below) | `shell/JujutsuShell.tsx` |
| Sorcerers | Two shimenawa ropes across the top, a wooden tag per page; the page a centred notice | `shell/SorcerersShell.tsx` |
| Curse Users | A ledger index on the **right**, stitched in red, dot leaders out to folios | `shell/CurseUsersShell.tsx` |
| Curses | No sidebar: a dock of eyes along the **bottom**, the page in a frame with teeth | `shell/CursesShell.tsx` |
| UN-PACT | Crest bar, two rows of tabs (section, then page), a clock, a bracketed display | `shell/UnPactShell.tsx` |
| Deltaforce | Terminal: a directory tree, a path prompt, a status line; monospace chrome | `shell/DeltaforceShell.tsx` |
| Neutral | No standing nav: one bar, and a "Go to" panel (Ctrl+K) with a filter | `shell/NeutralShell.tsx` |

- **Every shell gets the same `ShellProps`** and the pages cannot tell which they are in.
  `AppShell` picks one from a `Record<InterfaceStyle, …>`, so an interface added to
  `domain/shell.ts` without a shell stops the build. No page imports a shell.
- **What every shell must do is in `shell/common.tsx`**: `ViewingAs` (⚠️ the words "Viewing
  as" — UN-PACT's bar and Deltaforce's status line dress it, never reword it, §4a) and
  `PageBody` (the error boundary keyed on the page, §9).
- **Tokens only.** The six faction shells look nothing alike, but every colour in them is the
  theme's, so any theme can wear any interface. Shape lives in `styles/interfaces.css`: the
  rope, the stitching, the eyes, the brackets, the scanlines, and per-interface `--radius-*`
  (Curses round, Neutral ordinary, the rest square) and `--font-display` (UN-PACT and Neutral
  take the reader's body face for headings, Deltaforce monospace).
- `data-interface` on `:root` is set in `appearance.ts` and read only by that file.
- ⚠️ **Nothing in `interfaces.css` may set a property a utility on the same element sets.** The
  file is unlayered, so it outranks every Tailwind utility. `.df-scan` once set `position:
  relative`, and the Deltaforce opening's `absolute inset-0` cover came out as a box in the flow
  with the app showing round it. Elements wearing `.df-scan` now carry `relative` themselves.
- `railCollapsed` is Jujutsu's alone; the other interfaces have no board to fold.
- **Classic was removed on 2 Dec 2026**, earlier the same day (Dan: "remove the classic theme").
  ⚠️ A `config.json` that still says `shell.style: "classic"` loads and draws Jujutsu: an
  unknown style falls back to the default. `shell.test.ts` holds that.

**App icons**

One per interface (Dan, 2 Dec 2026 — "how about app icons for each interface too?"), drawn in
`components/brand/appIcons.ts` as SVG: Jujutsu the 次世代 seal, Sorcerers a twisted shimenawa
with three shide, Curse Users a red thumbprint on paper, Curses a slit-pupilled eye, UN-PACT
display brackets with the crest laid over, Deltaforce the Vessel sigil (strokes thickened 2.4×
so it reads at 32 px), Neutral a ring cut by one level rule.

- **The running window's icon follows the interface**, in the theme's colours as they stand
  (high contrast included). `AppShell` calls `services/app-icon.ts` on any change of
  interface, theme or contrast; it paints the SVG to a 128 px canvas in the webview and hands
  the raw RGBA to the Rust command `window_set_icon`, which bounds it (1–512 px a side, length
  checked) and calls `WebviewWindow::set_icon` with `Image::new_owned`. Raw pixels on purpose:
  no image decoder and no `image-png` Tauri feature needed. A `data:` URL for the SVG because
  the CSP allows `img-src data:` and not `blob:`. Outside Tauri it does nothing; a failure is
  logged, never shown — an icon is not worth an error.
- ⚠️ **The installed app's icon cannot change at run time.** The .exe's icon (shortcut, Start
  menu, a pinned button while the app is shut) is baked in by the bundler from
  `src-tauri/icons/`. That folder now holds **Jujutsu's** icon, the default interface's
  (replacing the placeholder ring, 2 Dec 2026). Every interface's set is in
  `src-tauri/icons/interfaces/<style>/` — `32x32.png`, `128x128.png`, `128x128@2x.png`,
  `icon.png` (512) and `icon.ico` (16–256) — each in its own faction preset's colours (Jujutsu in
  Void). To build with another, copy that folder's five files over `src-tauri/icons/`.
- Those files were rendered from `paintAppIcon` itself, one size at a time (so 16 px is drawn at
  16, not shrunk from 256), in Chromium against the dev server, and the .ico assembled from the
  same frames with Pillow. Change a mark and they need rendering again; nothing does it on build.
- ⚠️ **No colour in `appIcons.ts`** (§9): every colour is an argument and must pass
  `isHexColour`, which is also what keeps anything but a colour out of the markup.
  `appIcons.test.ts` fails on any colour in an icon that was not handed in.

**The Jujutsu shell**

- **The sidebar is a board of plaques.** Each page is a tag with its stamped icon and its two
  kanji; the open one is turned paper-side out (`bg-ash-100 text-void-950`). Records and
  Generators are its two halves (`MODULE_GROUPS`). ⚠️ `ModuleDefinition` is a **union** — a
  group, or the footer — rather than two optional fields: the board is drawn group by group,
  so a module with neither would simply not be drawn, with no error. The compiler refuses one.
- **It folds down to its icons** — a 4rem rail. Saved as `railCollapsed`. Folded, a plaque is only its icon, so it
  carries `aria-label` and `title`; the fold button carries `aria-expanded`. It is also the
  answer to a large text scale: at 1.5× the board is 360px of a window, and folding gives
  most of that back.
- **Unfolded, it is `w-60`** — the width every page was laid out against. A wider board was tried first
  and cost the character sheet's heading four more letters of the name.
- **The whole board fits the default window** (1280×860) with nothing scrolled off — which
  is why the fold button sits beside Settings rather than in a row of its own, and why a
  plaque is 36px tall and not 40. The first version put the last page 35px below the fold.
  Checked at the height the real window's content has, not at a convenient round number.
- **Every page opens on a title card**: its kanji on a paper nameplate, top to bottom, its
  name and blurb beside it, and the rank stamp in the corner.
- **The rank stamp** says "Viewing as Owner" and opens Settings. ⚠️ "Viewing as", never
  "signed in" (§4a) — and it is always on screen for the reason the filter exists: it is the
  thing to check before sharing a window. Its *frame* is vermilion and its *words* are ash:
  `blood-500` on the page is about 4:1, which fails for type that small.
- **Vermilion marks three things and nothing else**: the seal (whose registry this is), the
  edge of the open plaque (where you are) and the rank stamp (who you are viewing as).
- **Screentone** behind the title card is `.jj-halftone`: dots in a token colour, faded out
  with a mask. A mask reads only alpha, so the fade is written with a token too and no colour
  is named (§9). It never prints.

**The Jujutsu icon set**

`components/brand/icons.ts` — eighteen marks on a 24-unit grid, cut solid the way a crest or a
seal is. `Insignia` is the one door: callers name a kind of record and it draws that kind's
mark, so no caller names an icon. Five more (`vault`, `library`, `images`, `situation`, `settings`) are pages rather than records.

- ⚠️ **Original, and from the setting's vocabulary rather than its artwork** — a torii, a
  sealed jar, a paper doll, a magatama, a hanging scroll, an abacus. Nothing is a logo, a
  character or a traced panel. Three things were steered round on purpose because they are
  recognisably the series' own designs: a spiral crest on a button, a blindfolded figure, and
  markings on a face. Keep steering round them.
- ⚠️ **Holes inside a part, joins between parts.** Each part is filled `evenodd`, which is
  what cuts the eyes out of the curse; but two shapes that *touch* in one `evenodd` path cut
  each other where they overlap. So a figure's head and body are two parts, and simply add up.
- **Each was checked at 13px**, the smallest it is drawn. Two first attempts failed exactly
  there: a scroll with one roller read as a bin with a lid, and a name plaque read as a remote
  control. Same lesson as the trait gem (above): a mark that only reads at 48px is not doing
  its job.
- No colour: every part is `currentColor` (§9).

**The kanji**

Each page has two (`MODULE_MARKS` in `domain/shell.ts`) — 名簿, 書庫, 伝承, 氏族, 特性, 欠陥,
人物, 術式, 任務, 懸賞, 事案, 呪物, 呪具, 画像, 相関, 設定. Real words, and where the series has its own
term for the thing (術式, 任務, 呪物, 呪具) that is the one used. Each carries a `reading` shown
as a tooltip: they are decoration (`aria-hidden`, `lang="ja"`), but not a riddle.

- **`markFor(id)` is the check that every page has one**: it indexes `MODULE_MARKS` by
  `ModuleId`, so a page added without a mark stops compiling.
- **They are text in a subset font, not artwork.** `zen-antique-kanji-400-normal.woff2` holds
  thirty-four characters in 12 KB (the whole face is 2 MB), under the same family name as the Latin
  files, so `font-display` reaches them with no extra class.
- ⚠️ **`KANJI_SUBSET` is the one list, and a character outside it does not fail** — it falls
  back, silently, to whatever Japanese face Windows has, in a different style beside the ones
  that match. Three things read that constant so they cannot drift: `shell.test.ts` holds every
  page's kanji to it; `kanjiUnicodeRange()` builds the font's `unicode-range` from it; and
  `scripts/brand/cut_kanji_font.py` cuts the file from it. Adding a character is: add it to the
  constant, run the script, commit both.
- ⚠️ **The face is declared from JavaScript** (`appearance.ts::registerKanjiFace`, the
  `FontFace` API), not as an `@font-face` in the stylesheet — on purpose. Written in CSS, the
  `unicode-range` would be a hand-kept second copy of the list, and the test that would hold
  the two together cannot be written: vitest stubs every CSS import to an empty string,
  `?raw` included, and there is no `@types/node` to read the file with (adding it would be a
  dependency, §10). Deriving the range removes the copy instead of guarding it.
- **`scripts/brand/` holds the two generators** — `make_art.py` for `art.ts` and
  `cut_kanji_font.py` for the font. They are tools for whoever changes the artwork, **not part
  of the build**: nothing in `npm` runs them and the app needs no Python. Both are
  deterministic, and `make_art.py` reproduces the checked-in `art.ts` byte for byte.

**The house style**

The Jujutsu interface is dressed as the paperwork of an institution: a seal, ink, a brush,
case files. These details arrived a day before the shell did (Dan, 11 Nov 2026 — offered a
restyle of the whole layout, he first chose *details on the current one*), and they are now
part of the interface.

- ⚠️ **Original artwork only.** The mark is **次世代** — "next generation", the server's own
  name — as a seal. There is no series logo, no character art and nothing traced from the
  manga or the anime anywhere in the app, and there must not be: this is a fan tool that gets
  handed to other people, and somebody else's artwork is not ours to ship. Themed by
  vocabulary — seals, veils, talismans, brushwork — not by borrowing.
- **`components/brand/art.ts` is path data, generated then pasted** by
  `scripts/brand/make_art.py`. The seal's three characters are outlines taken from Zen Antique
  (OFL), so they are shapes, not text — which is what lets them be knocked out of the seal.
  Everything else in the file — the seal's wandering edge, the dry-brush rule, the veil's hem,
  the tear — is procedural from fixed seeds. Do not hand-edit the numbers; regenerate them.
- ⚠️ **No colour in any of it.** Every shape is `currentColor`, coloured by a token class on
  the element that holds it, so the marks repaint with the theme like everything else. The
  seal is one path with `fill-rule="evenodd"` — the characters are *holes*, not a second shape
  painted over in the background colour, which would be the wrong colour the moment the seal
  sat on anything but the page.
- ⚠️ **On a light theme the tokens invert, as they must.** The nameplate and the talisman's
  "paper" are `ash-100`, which is dark there, so they read as lacquered tablets rather than
  paper slips. That is the theme working, not a bug to fix with a literal.
- **Zen Antique is the display face, on headings only** — `--font-display`. ⚠️ It is **not** one of the reading faces: body text
  still follows `--font-sans`, which is the user's own choice in Settings, OpenDyslexic
  included. A display face that replaced the body face would take that choice away.
- **`SectionCard` is a file with a tab.** The title stands above the card's top edge and
  overlaps the border by the border's own width, so the line runs up and around the tab. The
  top margin that makes room for it belongs to the card, not to its twenty-odd call sites.
- **`GradeSeal`** (`components/GradeSeal.tsx`) is a grade as a registration stamp — a frame
  inside a frame around the same abbreviation, in the same accent, with the long name as its
  tooltip. Kept square to the line on purpose: rotating eleven-point type makes it soft, and a
  grade has to be legible first. The ladder reference table prints the bare code.
- The page header is ruled off with a brush stroke that stops short of the edges: a stroke
  has two ends, and showing them is what makes it one.

**The welcome**

A start-up sequence in three swappable styles plus off (Dan, 11 Nov 2026 — asked to choose
between three, he asked to be able to swap): **the veil lifts**, **the seal breaks**, and a
**quiet title card**. Since 2 Dec 2026, six more, one per faction, in
`components/brand/FactionWelcomes.tsx` with their motion in `styles/welcome-factions.css`:
**the barrier falls** (Sorcerers), **a binding vow** (Curse Users — the paper burns away
through a `@property` mask), **an eye opens** (Curses), **clearance check** (UN-PACT — blast
doors), **decrypt** (Deltaforce — scrambled glyphs, then a CRT switch-off) and **a rule, and a
wipe** (Neutral). Which plays is its own setting, apart from the interface. `Settings.welcome`
holds the style and an optional name; the default is the veil. It says two lines — "Welcome back, Dan." and "Viewing as Owner."

- **The decisions are in `domain/welcome.ts`** — styles, labels, timings, the two lines, which
  keys end it — and are tested. `components/brand/Welcome.tsx` draws the frame it is told to;
  `hooks/useWelcome.tsx` owns the clock; the motion is the `welcome-*` rules in
  `styles/index.css`.
- ⚠️ **"Viewing as", never "signed in as".** The rank is a view filter, not a login (§4a). The
  line earns its place for the same reason the filter exists: it says which rank's records
  are about to be on screen, before they are — the thing to know before sharing a window.
  `welcome.test.ts` fails on "signed" or "logged" in that line.
- "Back" only when there is a name. With none set it is most likely a first run, and
  "Welcome back." to a stranger reads as a mistake.
- ⚠️ **Timers move the sequence on, not `animationend`.** The reduced-motion rule collapses
  every animation to 0.001ms, so a sequence that waited for one to finish would be over
  before it was seen. With timers the title holds for the same time either way and the
  leaving is a cut. Every keyframe fills `both`, and reduced motion also zeroes the
  **delays** — the global rule does not, and pieces popping in one after another is motion.
- ⚠️ **The window starts covered** and stays covered until the saved settings are in. Which
  welcome plays is itself a setting, so without the cover the app flashes on screen for a
  frame, in the default theme, before the welcome that was supposed to open it.
- **Under three seconds, whichever one it is**, and a test holds it there. It plays on every
  launch of a tool opened several times a day. Any key or a click ends it early, and once it
  is leaving it is `pointer-events: none` — the app underneath takes the click.
- ⚠️ **The key that dismisses it must not also do something else.** The listener is on
  `window` in the capture phase and stops the event there, so Space does not also re-roll a
  generator or press the focused button. Without that, "Play it now" loops: Space ends the
  welcome and then clicks the button that starts it. `welcomeKey()` gives one of three
  verdicts: bare modifiers and real shortcuts (Alt+F4, Ctrl+R) **pass**; an ordinary key
  **skips**; and a key being *held* is **swallowed** — Enter on a button fires again on every
  auto-repeat, so holding it on "Play it now" would otherwise restart the welcome for as long
  as the key was down. The 250 ms guard is for the pointer: the second click of a
  double-click lands on the welcome that the first one opened.
- **`aria-hidden`, and announced once.** There is exactly one live region (below); the provider
  sends the two lines through `announce()`. Reading them out of the overlay as well would be
  the same sentence twice.
- **Inside `#root`**, so `#root > *:not(.print-root)` hides it in print with the rest of the
  chrome. `WelcomeProvider` sits inside `AnnouncerProvider` and around everything else, so the
  app mounts and loads *behind* the welcome — it never holds the app back.
- ⚠️ **The name box holds its own raw text**, for the reason a list textarea does: the stored
  name is trimmed, and a box that showed the trimmed value back would swallow the space after
  "Dan" as fast as it was typed.
- The talisman is drawn three times — whole, and as two halves clipped by `TEAR_LEFT` and
  `TEAR_RIGHT`. The whole one sits on top until the tear, because two clipped halves meet
  along an antialiased edge that shows as a hairline.
- **This is the only unprompted animation in the app, and it should stay the only one.**
  Themes never change on their own (above) and nothing else moves unless something was pressed.

**Shipping it — two architectures, one tag**

Staff test on ordinary x64 laptops; Dan develops on ARM64. Both installers are built by
GitHub Actions and attached to the same Release, so there is one place to download from and
no chance of the two drifting apart.

- ⚠️ **CI is a build pipeline, not a feature of the app.** §1 is untouched: the app still
  makes no network calls, carries no telemetry and syncs nothing. A workflow that compiles the
  app is not the app phoning home, and the distinction is worth keeping clear if anyone asks.
- **`npm run release 0.4.0`** does the whole thing — sets the version in all three files that
  carry one, commits, tags `v0.4.0`, pushes. The tag push is what starts the build. It refuses
  to run on a dirty tree, off `main`, or onto a tag that already exists, because each of those
  produces a release that does not match anything anybody can check out.
- **The version lives in three files** — `package.json`, `src-tauri/Cargo.toml`,
  `src-tauri/tauri.conf.json` — and nothing keeps them in step. `scripts/set-version.mjs`
  writes all three or none, and the Cargo edit is anchored to `[package]` so a dependency pin
  is never hit. `Cargo.lock` catches up on the next build.
- **`.github/workflows/release.yml`** runs a two-entry matrix: `windows-latest` for
  `x86_64-pc-windows-msvc`, and `windows-11-vs2026-arm` for `aarch64-pc-windows-msvc`. That
  ARM label went generally available in August 2026; the older preview label was
  `windows-11-arm`. `fail-fast: false`, so a broken ARM build still leaves staff something x64
  to test.
- ⚠️ **`npm install`, never `npm ci`, in CI.** Rollup and Tailwind ship their native binaries
  as per-platform optional dependencies, and a lockfile generated on one architecture can omit
  the others — the same npm behaviour `.gitignore` already warns about. `npm ci` would install
  that lockfile faithfully and then fail with no binary for the machine it is on.
- **NSIS only, both architectures.** MSI is WiX, and WiX does not do ARM64, so `targets: "all"`
  would fail half the matrix. One installer format also means one set of instructions for
  staff. `--bundles nsis,msi` on the x64 job is the change if a managed deployment ever needs
  the MSI.
- **The Release is drafted, not published.** Both jobs attach to it; publishing is a human
  looking at the page and seeing two installers before anyone downloads one.
- ⚠️ **The installers are unsigned**, so Windows SmartScreen warns on first run — *More info →
  Run anyway*. The release notes say so. A signing certificate is the only real fix and costs
  real money; until then, tell staff before they download rather than after.
- **`.github/workflows/ci.yml`** is deliberately not a build: typecheck and tests on Ubuntu,
  on every push, in well under a minute. Compiling Rust twice belongs on a tag.

**Accessibility**
- Three faces are **vendored** in `src/assets/fonts/` — OpenDyslexic and Atkinson
  Hyperlegible, which are reading faces the user chooses between, and **Zen Antique**, the
  Jujutsu interface's display face: two Latin files and a thirty-two-character kanji subset (see
  **The house style** and **The kanji**, above). All SIL OFL 1.1. The licence
  files sit beside them and must stay there and ship with any build. Never swap these for a
  CDN link; that would break the offline rule.
- ⚠️ **Vite must never inline a font** — `build.assetsInlineLimit: 0` in `vite.config.ts`.
  By default Vite turns any asset under 4 KB into a `data:` URL. The window's CSP
  (`tauri.conf.json`) is `default-src 'self'`, which a `data:` font does not match, so the
  browser **blocks** it and the text falls back to the next face — silently, and only in a
  *built* app: `tauri dev` inlines nothing, so it works there. That happened to the display
  face's 2.8 KB Latin Extended file, which is the one that draws the macron in a name like
  "Yūji". Loosening the CSP to allow `data:` fonts would fix it the wrong way round.
- ⚠️ **Check a build under the real CSP.** That fault passed every headless check, because a
  plain static server sends no policy at all. Serving `dist/` with the `csp` string from
  `tauri.conf.json` as a `Content-Security-Policy` header shows it at once, as a console error
  and a `FontFace` whose status is `error`. A fault that only exists in the shipped build has
  to be looked for in something that behaves like the shipped build.
- Any action whose result appears somewhere other than the focused element must announce
  itself: `useAnnouncer().announce('…')`. Rolling, saving and deleting are otherwise silent to
  a screen reader. The ARIA live region is always active; the spoken voice is opt-in.
- There is exactly one live region, rendered by `AnnouncerProvider`. Do not add more.

**Rust**
- Tauri commands are thin: validate, call a module function, return. No business logic in `main.rs`.
- Return `Result<T, String>` with messages that are safe and useful to show in the UI.
- Never panic on user data. Malformed JSON is an error to surface, not a crash.

**Testing**
- `domain/` and `generators/` have unit tests. They are pure, so there is no excuse.
- Every generator needs a determinism test: same seed ⇒ same output.
- UI and Rust I/O are not unit-tested unless asked.

**Git**
- Conventional commits: `feat:`, `fix:`, `refactor:`, `data:`, `docs:`, `chore:`.
- Use `data:` for table content changes so canon edits are easy to find in history.

---

## 10. Working agreements for Claude

**Ask before:**
- Adding **any** npm or cargo dependency. The dependency list stays short and deliberate.
- Changing anything in `domain/` — schema changes cascade through every module and every saved file.
- Editing `data/canon/**`. That is Dan's canon, not yours. Propose entries; let him approve them.
- Writing a schema migration, or anything that touches already-saved vault files.
- Filling in a *TBD* in §4. Those are house rules. Guessing them produces a plausible-looking
  system that is wrong, which is worse than an empty section.

**Never:**
- Add network calls, telemetry, cloud sync, or an account system.
- Pass `--bare` to `claude`.
- Call Claude from inside a generator.
- Write to `data/canon/` at runtime.
- Introduce a UI component library without being asked.
- Reach into the FoundryVTT 5e module or the old web vault for schemas or mechanical content.
  (The technique names and flavour lines in `technique-canonical.json` are the one approved
  import — see §1. Anything further needs asking.)

**Always:**
- Keep the app fully functional with Claude unavailable.
- Preserve the user's roll on any failure.
- Prefer adding table depth over adding features. A generator with rich tables beats a generator
  with more knobs.

---

## 11. Roadmap

| Phase | Deliverable |
| --- | --- |
| **0** | Tauri 2 + React/TS/Vite/Tailwind scaffold. Window opens, routing, theme, empty module shells. |
| **1** | Domain types (pending §4 answers) + vault CRUD on disk + character sheet UI. |
| **2** | Table loader with user overlay, seeded RNG, all four generators — tables only, no AI. |
| **3** | Claude expansion + usage guard + both logs. |
| **4** | In-app table editor for manual additions; JSON import/export. |
| **5** | Polish: search, filtering, portraits, print/export sheets. |

Requested after the original plan, and slotted ahead of 3–5:

| Phase | Deliverable |
| --- | --- |
| **2.1** | Settings: theme presets, custom palette with live WCAG contrast, accessibility. ✅ |
| **2.2** | Technique generator (extensive) and Shikigami generator. ✅ Engine gained **variants** (`{variant}` in a table id routes to per-type tables, falling back to `*.common.*`) and **grade gating** (`minGrade` — a Maximum Technique only exists from Grade 1 up). Attaching a rolled technique to a vault character ✅ — `domain/attach.ts`, a copy rather than a link (§12.7 is still open). |
| **2.3** | Images on every generator and on characters. ✅ File input and drag-and-drop — **no** native-dialog plugin; that was declined to avoid the dependency. See the image rules in §9. |
| **2.4** | Markdown export for every entity. ✅ Templates live as editable files, not string literals, because Dan will specify the formats later. See the template rules in §9. |
| **2.5** | Printable sheets, and PDFs through the system print dialog. ✅ One record, or a whole folder as a booklet. No PDF dependency; see the printing rules in §9. |
| **2.9** | v0.3.0, renamed *The Next Generation — GM and Admin Tool*. ✅ Feeding Dan's own missions and techniques into the tables (§9), plus the repo's `.gitignore` and README for publishing. |
| **2.8** | Obsidian vaults (export and import, any local folder — the Drive answer, see §1), the three faction themes, per-kind insignia, and a custom background image. ✅ |
| **2.7** | Second quality-of-life pass. ✅ Tag coherence made real, technique tables for all eleven types, the Situation roller, duplicate warnings, keyboard rolling, restore-from-backup, the in-app template editor, and booklet covers. `Curse` became a saveable entity along the way. |
| **3.0** | The server's own formats. ✅ The character record became the OC template (§4), missions gained the posting format with rolled objectives and rewards, markdown export gained a second Discord-format template set chosen per export, and the harvester learned to read all three — NFKC folding plus the decorated headings, without which it could not read a single real posting. Difficulty then landed properly: Easy / Medium / Hard with Dan's own CR, TP, Yen and chest amounts, three reward buckets, Grade Ups, and the 3×/2× host payout (§9). Then the posting controls — a recommended-grade picker, slot steppers, a faction the posting is open to, placeholder rewards from the tier — plus an export preview, and the double scrollbar fixed. |
| **4.0** | **v0.4.0 — Novax.** ✅ The Jujutsu interface and the house style released. The release name sits beside the version in the sidebar footer (`src/release.ts`; the number still comes from the three version files). The client is shared between TNG staff now, so the welcome greets "TNG Staff" when no name is set on the machine. |
| **4.15** | **v0.4.3 — Novax.** ✅ Released 4.9 to 4.14 together: Classic removed and the faction themes completed, seven interfaces and nine openings, app icons per interface, the mission rules and new mission canon, and the Relations map. The Rust side changed (`window_set_icon`), so it needs a rebuild; the bundle icon is now Jujutsu's seal. Image packs stay out of the repo (`library-photos/`, `*.tngpack`). |
| **4.14** | Relations map, refined. ✅ Factions on nodes as an emblem badge and/or a patterned ring, a faction filter, group-by-faction clustering, node size, picture and name options (all remembered), zoom buttons and keys with a readout, centring on selection, and a legend that folds to a strip or section by section. |
| **4.13** | Relations map. ✅ A new Records page drawing the vault as an Obsidian-style node map: portraits and mission pictures as nodes, ten tie types read from Relationships, Mission logs, Clan lines and record links, unresolved names as placeholder nodes, the rank filter honoured. Own force layout (no dependency), live settling, drag, pan, zoom, legend-as-filter, search, keyboard walking. 相関 added to the kanji subset and a web icon to the set. |
| **4.12** | Mission rules. ✅ Six soft toggles under the mission generator: locations in Japan (new `mission.place` and `mission.site`), factions and known characters as clients (new `mission.client.named` plus the vault), no briefing or "Actually", complications on/off, no Veil/Support/Payout, CR rounded to 5 or 10. All off gives the old generator exactly. A count of 0 now draws nothing. |
| **4.11** | App icons per interface. ✅ Seven original icons, one per interface; the running window's icon follows the interface in the current theme's colours (a new `window_set_icon` command, raw RGBA, no new crate or feature). Icon files for the installed app in each faction's colours under `src-tauri/icons/interfaces/`; Jujutsu's is now the bundle icon. |
| **4.10** | Seven interfaces, nine openings. ✅ One interface per faction, each its own layout (Sorcerers' ropes, Curse Users' ledger, Curses' dock of eyes, UN-PACT's console, Deltaforce's terminal, Neutral's "Go to" bar) beside Jujutsu, chosen in Settings → Interface; and one opening per faction beside the veil, the seal and the card. Interface, theme and welcome are three separate settings. Tokens only throughout; "Viewing as" in every one. |
| **4.9** | One interface, six faction themes. ✅ Classic removed (Dan, 2 Dec 2026); an old config that chose it loads Jujutsu. UN-PACT, Deltaforce and Neutral themes join Sorcerer, Curse User and Curse — one per side in `domain/factions.ts` — and the faction card templates now take their palettes from them. |
| **4.8** | **v0.4.2 — Novax.** ✅ Released 4.5 to 4.7 together: the image library and its packs, full sheets and cursed tool cards, the second batch of card motion, and card templates for factions and clans. The image packs themselves (`library-photos/`, `*.tngpack`) are kept out of the repo by `.gitignore` and shared as files. The Rust side changed (`pack_write`), so it needs a rebuild. |
| **4.7** | Card templates. ✅ Named styles for the server's factions (Sorcerers, Curse Users, Curses, UN-PACT, Deltaforce, Rebel groups, Neutral) and the Masami Clan, matched from a record's clan or faction or picked per card, all editable in Settings, with templates of their own for any clan. |
| **4.6** | Full sheets and more motion. ✅ The whole character sheet as one graphic in eight styles (Registry, Dossier, Scroll, Manga, Terminal, Codex, Ofuda, Minimal), still or animated; a cursed tool card, backdrop and sheet; twelve more entrances, two signatures per kind; falling ash, cursed aura, scanlines and crackle. No dependency added. |
| **4.5** | The image library. ✅ A shared stock of mission and scenario pictures with titles, tags, credits and licences, searchable and browsable, picked into any record as a copy. Shared between staff as `.tngpack` files — a format of our own, deduplicated by content on import, with pictures whose licence doesn't allow sharing held back by default. A starter list of CC0 and public-domain photos was compiled for staff to add. No dependency added. |
| **4.4** | **v0.4.1 — Novax.** ✅ Released 4.1 to 4.3 together: card dressing and motion, mission cards and Briefs from the generator, briefing films with faction styles, frame-exact video, the white diamond, and the still-export CSP fix. Same release name; a point release keeps the name it inherited (`src/release.ts`). |
| **4.3** | Factions in the films. ✅ UN-PACT turns orange with its crest; Deltaforce joins as a faction and a fourth briefing style, an encrypted dispatch traced around its rank sigils (Assailant, Conjurer, Vessel); each faction's colour editable in the panel. |
| **4.2.1** | Videos no longer lag at the start. ✅ Encoded frame by frame with WebCodecs at exact timestamps and wrapped by a hand-written MP4 writer (`media/mp4.ts`), instead of recorded in real time with `MediaRecorder`. |
| **4.2** | Briefing films. ✅ Mission briefings after Modern Warfare's, in three original styles — military for UN-PACT, militia for rebel groups, formal for the Academy and clans — wide or tall, exported as a GIF or MP4/WebM from the same pipeline the animated cards now share (`services/animation.ts`). |
| **4.1** | Card dressing and motion. ✅ Frames, patterns and picture treatments for every card; five entrances, embers and a shimmer, exported as a GIF (hand-written encoder, no dependency) or MP4/WebM. The mission card and Brief can now be made straight from a rolled draft in the Mission Generator, and the clan card from the Clans editor. Plus the white diamond for trait and defect lines that are neither a bonus nor a drawback, and a fix to the still PNG/JPEG export, which the window's CSP had been refusing. |
| **3.11** | The Jujutsu interface, with Classic kept. ✅ A second shell chosen in Settings: a board of plaques with a stamped icon and two kanji for every page, a sidebar that folds to its icons, title cards with a paper nameplate, an always-visible rank stamp, squarer geometry — and a seventeen-mark original icon set that replaces the line-art insignia everywhere they appear. **Classic** is the v0.3.3 interface verbatim, checked pixel-identical against screenshots taken before any theming. The kanji are a thirty-character, 11 KB subset of the display face, cut by a script in the repo from the same constant the tests and the `unicode-range` are built from. No dependency added. |
| **3.10** | The welcome and the house style. ✅ A start-up welcome in three swappable styles — the veil lifts, the seal breaks, a quiet title card — plus off, with an optional name, a replay button, skip on any key or click, and reduced motion respected by holding still and cutting. And the interface re-dressed as an institution's paperwork without moving anything: the server's own name 次世代 as a vermilion seal, brushed-ink rules, file-tab section cards, grades as registration stamps, a sidebar in two named halves, and Zen Antique vendored as the display face. All original artwork, all `currentColor` and tokens, no dependency added. |
| **3.9** | The trait and defect vaults. ✅ Two entity kinds of their own, two boards, and a picker on the character sheet that **copies** a record onto a build rather than linking it — so editing the vault later cannot rewrite somebody's sheet, and nothing applies a Class (§4, a third time). Then Dan supplied the real rules, so the schema was reshaped before anything was saved to those folders: six rarities with fixed TP costs, Inherent/Developed, and a trait's «Bonuses and Drawbacks» as **named entries** with a stored bonus/drawback marker — which is what a `ClanModifier` could not carry, since half the server's own entries have no sign to read. Conditional blocks, both export formats, and his four traits seeded in verbatim. |
| **3.8** | Clan and mission graphics, and card styling. ✅ Clan cards and backdrops, mission cards and a tall **briefing**, all through one `card-render.ts`. Each kind gained its own fonts and colours in Settings — a six-colour palette through the existing theme engine, so the live WCAG readout came free and the no-hardcoded-colour rule is untouched — plus display and body font slots that accept any font installed on the machine. Per-kind block sets, GM-only mission lines kept off every graphic, and a floor that stops content colliding with the footer. |
| **3.7** | Graphics. ✅ Character cards and backdrops, built as SVG so PNG and JPEG come from the canvas already in the repo, PDF from the print dialog, and the SVG itself is an editable vector master — no dependency added. Discord's own proportions, a live preview that is the document rather than a picture of it, and in-app controls for shape, picture focus, title and which blocks show. Clan and mission cards reuse `card-blocks.ts`. |
| **3.6** | Bounties. ✅ A new entity and generator in the server's own posting format: two grades (the threat it is posted at, and what the target is actually ranked), free-text Conspicuousity / State / Pings, rolled objectives and a **separate economy** running to millions rather than the mission cap. The target rolls like any other field, so locking it is the "roll around somebody real" toggle. 74 proposed canon entries, both export formats, and pictures now come out in an export at all — `imagePath` for markdown, `imageEmbed` for Obsidian, and a named attachment line for Discord. |
| **3.5** | Black Flash. ✅ A derived reading of the stat block while one lands — +2 Grades to Strength (+1 from Semi-Special Grade up, on the character's grade), +1 Class to everything for five turns, reserves excluded — shown beside the real stats and never written back. Plus a dated Black Flash log on the sheet, in the printed sheet and both export formats. **No damage figure**, deliberately. |
| **3.4** | Effective reserves and the Ten Shadows rework. ✅ A derived reserves band — one stage per grade CE Efficiency sits above CE Output (§4) — shown on the sheet, the printed sheet and both export formats, and never written back. Shikigami gained a stat block of their own and a free-text addendum, and Dan's Ten Shadows rework went into the vault: ten shikigami, each with its full stat block, the "+" reserves and the Dura Neg lines kept verbatim. |
| **3.3** | The Clan editor. ✅ Clans became an editable entity (§9) with a board and a full editor: hierarchy seats by tier, bonus and mutation editing, a clan vault of money and holdings, the clan's own history and its prevalent members, a computed member roster, and **rolling an NPC straight into an empty seat** from the existing sorcerer tables. The Masami seed carries the whole clan document rather than just its numbers. `ClansProvider` loads the clans once for the window, so the character sheet, the printed sheet and both exports resolve a bonus against the same records. |
| **3.2** | The Masami Clan. ✅ A clan registry with bonuses and mutations (§9), a clan-bonus tick box and multi-select mutations on the sheet, and the **Holy Sinner's Blade** as a pickable canonical cursed tool — written into the vault and linked to Walker, with his stats left exactly as he had entered them. |
| **3.1** | The admin half. ✅ Importing a submitted OC sheet (§9), the mission log with SUCCESS / FAILURE / MVP tags and a CR line, search and filters in the vault, **Lore** as a real entity with a board of its own, the problems panel, and bulk actions in the library. |
| **2.6** | Quality-of-life pass, v0.2.0. ✅ Word-triple seeds, undo/redo on both editing surfaces, library search and filters, cross-links between records, backups, and a configurable export folder. See §9. |

Phases 0, 1 and 2 are done. The remaining *TBD* items in §4 (slot formula, awakenings, binding
vows) are additive — they add fields to a character, they don't reshape one — so they can land in
a later phase without a migration.

Canon table content is written in **batches for Dan's approval** (§10), never dropped in
wholesale. Batches 1 and 2 covered every table thinly. **Batch 3** (31 Oct 2026) was the depth
pass on the tables that get rolled most — missions, sorcerers, curse users and curses — taking
canon from roughly 400 entries to just over 1,000. **Batch 4** (9 Nov 2026) wrote the six
tables each for the nine technique types that had been falling back to `technique.common.*`,
plus coherence tags on mission locations and complications: 1,370 entries in all.

**Batch 5** (9 Nov 2026) was small and came with the format rework: `mission.objective` (34
entries, grade-filtered and coherence-tagged against the location classes) and one addition to
`mission.type` — **Extermination**, which is the server's own word for a clearing job and sits
beside Exorcism rather than replacing it. Both are **proposed, not approved**; revert either if
they are wrong.

**Batch 6** (9 Nov 2026) was the depth pass on the three kinds left at batch-1 depth: cursed
objects 49 → 168, cursed tools 54 → 184, shikigami 72 → 212. Canon now holds **1,794 entries**.
As always these are **proposed, not approved** — read them and cut what does not sound like the
server.

**Batch 8** (10 Nov 2026) is the bounty tables — `bounty.crime` (24), `bounty.briefing` (16),
`bounty.warning` (14), `bounty.objective` (12) and `bounty.issuer` (8): **74 entries**, canon
now **1,869**. Grade-filtered where a charge only makes sense at a grade — a clan slaughter is
not a Grade 4 crime. **Proposed, not approved.**

**Batch 7** (9 Nov 2026) added `cursed-tool.canonical` — named tools from the setting, picked
rather than rolled, the same mechanism as the 41 canonical techniques. It holds one entry so
far, the **Holy Sinner's Blade**, which is Dan's own writing rather than proposed content.

No table is now at batch-1 depth. The next content job is whatever rolls badly in play.

**The mission agent** (`.claude/agents/mission-agent.md`, 30 Nov 2026) is how mission canon
gets closer to the real server: Dan feeds it TNG postings a few at a time; it keeps what it
learns in `docs/missions/patterns.md`, writes numbered proposals to `docs/missions/proposals/`,
and edits `data/canon/mission.json` only when Dan approves items by number — the §10 rule, kept.
Fed postings live in `docs/missions/corpus/`, which is `.gitignore`d.

`src/generators/canon.test.ts` guards the content: it rolls every generator at every grade and
fails on a blank field, a missing table, too little variety across sixty seeds, **a technique
type with no tables of its own**, or two types producing the same principle at one seed. Run it
after any `data:` change — table files are data that nothing typechecks.

---

## 12. Open questions

Still open, none blocking:

1. **Does Civilian Grade subdivide into Classes**, or is it a flat floor?
2. **Ceiling behaviour** — is there anything above `AG[C1]`?
3. **Arts** — what distinguishes an art from an innate technique?
4. How are **grade promotions** handled — do characters advance in play?
5. Should **player characters and NPCs** share one schema with a flag, or be separate types?
6. Are **cursed tools owned by a character** references into a shared registry, or embedded
   copies? Cross-links (§9) now cover the *reference* case without deciding this — a character
   can be linked to a tool without owning it.
10. **The technique format has fields the technique record does not.** The server's layout has
    `` `[ Reversal ]` `` and `` `[ Imaginary ]` `` lines, and breaks a Domain Expansion down
    into Type / Range / Effect Type / Refinement. `technique.discord.md` already has blocks for
    all six, rendering nothing until the fields exist — adding them to `domain/entities.ts` is
    additive and about an hour's work, but it is a §10 schema change and needs asking first.

Deferred by Dan — leave the fields, build nothing on them:

7. **Trait/art slot formula** across grades and awakenings (Grade One = 3/3 is the known anchor).
8. **Awakenings** — structure and how they are acquired.
9. **Binding vows** — "much later."
