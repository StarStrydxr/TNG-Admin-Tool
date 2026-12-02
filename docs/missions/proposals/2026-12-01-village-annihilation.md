# Mission proposal — 2026-12-01 — village-annihilation
Status: Applied
From corpus: 003

## Add

### mission.type
1. `annihilation` — "Annihilation"
   **Applied 2026-12-01.**
   Because: 003 labels its own `Mission Type:` this (typo'd "Annhiliation" in the original).
   **Spelling choice:** the corpus file (003) transcribes the typo verbatim, matching this
   agent's usual transcription rule, but this proposal stores the corrected spelling,
   **"Annihilation."** Reasoning: a `mission.type` value is reused text that will appear on
   every future rolled posting, unlike a trait's prose (CLAUDE.md §9's "untill",
   "schitzophrenia" etc.), which is a one-off record of a specific host's own writing kept
   verbatim for provenance. A typo baked into a roll table would read as a generator bug on
   every mission it produces, not as an authentic quirk of this one posting. The word itself
   is faction-neutral, the same way "Extermination" already is — nothing about "Annihilation"
   restricts it to a curse-side posting, so it sits in the shared pool with no grade or tag
   restriction, same as `exorcism` and `extermination`.

## Not proposed — see patterns.md, "Protagonist assumption"
003's briefing and both of its objectives are written from the curse side: anti-human, and
objectives that are the atrocity itself ("Assault the village…", "Ravage, Pillage and Destroy
the village, leave NOTHING remaining"). **Deliberately not generalised into `mission.briefing`
or `mission.objective`** — canon's existing entries in both tables assume a sorcerer
protagonist throughout, and there is no schema mechanism (tags are scene-coherence-only and
exclude-only, CLAUDE.md §5) to keep a curse-side entry from being drawn into an ordinary
sorcerer-side posting. Sanitising 003's content into a sorcerer-flavoured paraphrase would also
misrepresent what TNG actually posted. See *Questions for Dan* below and the dedicated section
in `patterns.md`.

## Reword
(none)

## Reweight
(none — Annihilation is ×1 fed (003), alongside Quick Response Force ×1 (001) and
Extermination ×1 (002); nowhere near the five `mission.type`/`shared.grade.mission`
reweighting needs)

## Retire
(none)

## Outside the tables — for Settings
- 003 (Grade 1 [curse-side], Annihilation): 80 CR, 2 TP, a Grade Up to Grade 2 Curses and
  Below, slots posted as `[2/4]`. Recorded per Dan's standing 1 Dec 2026 ruling — not weighed
  against a difficulty tier.
- 003's slots are written `[2/4]`, the first fed example confirming the bracket is a live
  taken/total fill count rather than always-full. Not a table matter.

## Questions for Dan
1. Does TNG want curse-side (or other non-sorcerer-protagonist) missions to be rollable by the
   generator at all, or are they expected to stay hand-written by hosts, as this one was? If
   rollable, canon's `mission.objective` and `mission.briefing` would need either a
   `faction`-aware draw or a parallel tagged pool to keep curse-side and sorcerer-side content
   from mixing — a generator/schema decision outside what this agent can act on inside
   `data/canon/` alone.
