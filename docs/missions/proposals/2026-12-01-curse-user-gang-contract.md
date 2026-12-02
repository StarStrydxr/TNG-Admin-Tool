# Mission proposal — 2026-12-01 — curse-user-gang-contract
Status: Partly applied
From corpus: 002, 004

## Add

### mission.faction
(none — 004 reads as all-sorcerer-side in voice and content, same as 002; "Sorcerers" already
exists in `mission.faction` with no restriction. No table change needed, just supporting
evidence — see `patterns.md`.)

### mission.briefing
1. `repeat-client-gang` — "A repeat client, calling in a debt a curse-user group still owes them"
   **Not applied: not approved this round.**
   Because: **reworded from the 1 Dec 2026 version** ("…wanting a curse-user gang about ten
   strong handled") now that 004 corroborates the pattern with a second example. Both 002 and
   004 open on a repeat client (a prior contract/meeting referenced), both bracket the client's
   dialogue with a *Click.* sound cue, and both frame the job as unfinished business with a
   curse-user group ("have them pay their dues," 004). The "about ten strong" detail was
   specific to 002 alone and isn't corroborated, so it's dropped from the generalised fragment;
   the recurring beat — a repeat client settling an old score through the sorcerers — is kept.

### mission.objective
2. `investigate-curse-group` — "Investigate the curse user group behind it"
   **Applied 2026-12-01.**
   Because: 002's first objective, generalised from "Investigate the Curse User group."
   (Unchanged.)
3. `exterminate-curse-group` — "Exterminate the curse user group outright"
   **Applied 2026-12-01.**
   Because: 002's second objective. Canon has objectives for a single curse user
   (`identify-user`, `capture-alive`) but none for wiping out a whole group, and 002's own
   Mission Type ("Extermination") suggests that combination is a real one, not a one-off.
   (Unchanged.)
4. `leave-branded-mark` — "Leave the client's signature cursed object, sealed in a briefcase"
   **Applied 2026-12-01.**
   Because: **reworded from the 1 Dec 2026 version** ("Leave the client's branded mark at the
   scene"). 002 said "Leave the same branded mark, an enclosed briefcase"; 004 says "Leave the
   Cursed Object handiwork of the DG - an enclosed briefcase" — the same calling-card prop
   (an enclosed briefcase) in two independently fed missions is past the one-example Add bar
   and into genuinely recurring detail, so the briefcase itself is now named in the entry
   rather than generalised away. The "DG" attribution in 004 (likely Disaster Grade) is not
   carried into the entry — one mention isn't enough to say whose signature that initial is;
   see *Outside the tables* below.
5. `investigate-outpost` — "Investigate the group's outpost"
   **Applied 2026-12-01.**
   Because: 004's first objective, "Investigate the Shinjuku Output of this rogue mercenary
   group" (almost certainly "Outpost," transcribed as the probable typo in the corpus). The
   place name ("Shinjuku") is dropped — it appeared inside an objective bullet, not a labelled
   `Location:` field, and is a single occurrence, not a recurring named site (the two-or-more-
   mission bar for keeping a proper noun). The likely typo is corrected in the proposed value
   for the same reason `mission.type: annihilation` was corrected rather than copied verbatim —
   this text gets reused on every future roll, not kept as a record of one host's writing.
6. `leave-none-standing` — "Handle the group fully — no one is left standing"
   **Not applied: not approved this round.**
   Because: 004's second objective, "Handle the mercenaries fully, no one may be left
   standing." Distinct in voice from `exterminate-curse-group` (above) — euphemistic ("handle…
   fully") rather than blunt ("exterminate") — so added alongside it rather than merged, in
   keeping with CLAUDE.md §5's steer toward table depth over breadth.

## Reword
(folded into Add above — `repeat-client-gang` and `leave-branded-mark` are reworded entries
from the still-pending 1 Dec 2026 batch, not yet applied to canon, so revising them here rather
than writing a separate before/after. Both changes are called out explicitly above.)

## Reweight
(none — Extermination is now ×2 fed (002, 004), Quick Response Force ×1 (001), Annihilation ×1
(003); `mission.faction`: Sorcerers ×3 by implication (001, 002, 004), Curses ×1 (003). All
nowhere near the five fed missions a reweight needs.)

## Retire
(none)

## Outside the tables — for Settings
- 002's rewards (150 CR, 5 TP, 50,000 Yen, Gold chest to MVP, 4/4 slots) happen to land close to
  Medium's own description in `domain/difficulty.ts`. Per Dan's 1 Dec 2026 ruling on 001's
  rewards, this is recorded only — not treated as evidence for or against a tier, and no change
  is proposed either way.
- 004's rewards (150 CR, 6 TP, 25,000 Yen, Gold chest to MVP, 4/4 slots) are recorded the same
  way — not weighed against a tier.
- 002's `Recommended Grade:` line is a named pair ("Special Grade and Grade One"); 004's is the
  bare fallback with Special Grade standing in for the usual lower grades ("Special Grade and
  Below," i.e. the mission's own grade reads as Special Grade). Neither is counted as a clean
  single reading toward `shared.grade.mission` with confidence, 004 less ambiguously than 002.
- 002 ends with a line excluding two named player characters from taking its slots. Names are
  stripped from the corpus and this proposal per the usual rule. **Answered, 1 Dec 2026** (see
  Questions below) — candidate schema field, not a table change; not actioned by this agent.
- 004's cursed-object signature line attributes the handiwork to "the DG," most likely
  "Disaster Grade." One mention only — not enough to say whether this is a standing, named
  signature-maker worth a cross-link or just this client's own shorthand. Noted for if it
  recurs.

## Questions for Dan
1. ~~Is "named characters excluded from a mission's slots" (002) a standing convention worth a
   dedicated field on the mission record, or was this a one-off note for this posting?~~
   **Answered:** Dan — *"It is presumed that characters may not take up slots if they're
   hosting an event, so it may be a field worth adding."* Doesn't fully explain 002 (the two
   excluded characters weren't among that posting's listed hosts), so the convention likely
   covers any character TNG wants sitting out a mission's slots for plot reasons, not only its
   hosts. This is a `domain/entities.ts` schema change (a reserved/excluded-characters list on
   the mission record) — outside this agent's mandate, and needs Dan's explicit go-ahead
   through the main session before implementation. Logged in `patterns.md`; no table change
   proposed here.
