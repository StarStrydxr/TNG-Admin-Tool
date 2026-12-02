# Mission proposal — 2026-12-01 — sendai-recovery
Status: Partly applied
From corpus: 005

## Add

### mission.briefing
1. `akira-guidance` — "No senior sorcerer to spare — the job goes out under Akira's guidance instead"
   **Not applied: not approved this round.**
   Because: 005's briefing ("We would send a senior Sorcerer to handle this, but due to
   resource strain we simply cannot. Under the guidance of Akira, please investigate…").
   **Akira is not stripped as a person's name** — she is the Masami Clan's founding Clan Head,
   already established lore (`domain/clan-seed.ts`, the clan vault docs), a standing TNG figure
   rather than an identifying detail about a player, host or GM. Named directly in the entry
   for that reason, on the usual one-mission Add threshold — she doesn't need to recur the way
   an invented proper noun would, because she already exists in canon independently of this
   posting.

### mission.objective
2. `investigate-missing-object` — "Investigate where a cursed object has gone missing from"
   **Applied 2026-12-01.**
   Because: 005's first objective, "Investigate the outer Sendai area, in which a Cursed
   Object has gone missing." Place name ("Sendai") dropped — single occurrence, no labelled
   `Location:` field, same treatment as "Shinjuku" in the 004 proposal.
3. `return-to-hiding` — "Return the missing cursed object to where it was hidden"
   **Not applied: not approved this round.**
   Because: 005's second objective, "Return the Cursed Object to it's hiding place." A
   genuinely different shape from canon's existing `retrieve-object` ("Retrieve the cursed
   object and hand it over sealed") — that entry implies confiscating something an enemy
   holds; this one implies putting something back where it was meant to stay concealed. Kept
   as a separate entry rather than folded into `retrieve-object`.

## Reword

### mission.type
4. `investigation`: "Investigation — grade the site, do not engage" → "Investigation"
   **Applied 2026-12-01.**
   Because: 005's `Mission Type:` line is the bare word, no elaboration — and every type fed so
   far (001 Quick Response Force, 002/004 Extermination, 003 Annihilation) has likewise been
   bare. The Discord template prints `Mission Type: {{missionType}}` verbatim, so canon's
   current elaborated value would literally post "Mission Type: Investigation — grade the
   site, do not engage" on a rolled mission — a line shape no fed posting has ever shown. This
   is a same-field, direct match (the one-clear-example Reword bar), not a stylistic
   generalisation. **Not** extended to the table's other elaborated entries (`retrieval`,
   `containment`, `escort`, `surveillance`, `extraction`, `veil`, `counter-user`) — no fed
   posting has used any of those types yet, so there's no entry-specific evidence for them.
   See *Questions for Dan* below on whether the underlying style question is worth settling
   once and for all rather than entry-by-entry.

## Reweight
(none — Investigation is ×1 fed (005); running `mission.type` tally across all five fed
missions: Quick Response Force ×1 (001), Extermination ×2 (002, 004), Annihilation ×1 (003),
Investigation ×1 (005). `mission.faction`: Sorcerers ×4 by implication/label (001, 002, 004,
005), Curses ×1 (003). All nowhere near the five fed missions a reweight needs.)

## Retire
(none)

## Outside the tables — for Settings
- 005's rewards (a Grade Up restricted to Grade 2-and-below takers, 40 CR, 2 TP) recorded per
  Dan's standing 1 Dec 2026 ruling — not weighed against a difficulty tier.
- 005 annotates one reward's eligibility with a **Discord custom-emoji footnote**
  (`:exclamation~1: Grade Up is only for those who are Grade 2 and below`) rather than writing
  the condition inline. On this example it restates what `Recommended Grade: Grade 2 and
  Below` already implies, so it reads as redundant clarification rather than a sign that
  individual rewards can have their own eligibility separate from the mission's overall grade
  cap. Noted in case a future posting shows the two actually diverging.
- 005's `Mission Slots:` line is malformed in the original (`[6/6` with no closing bracket).
  Transcribed verbatim in the corpus per the usual rule; not a table matter.
- 005 has a new header line, **"Mentions: Sorcerer/Students (can't ping)"** — read as strong
  `mission.faction: Sorcerers` evidence (see `patterns.md`), not a new field. If TNG starts
  distinguishing audiences *within* a faction on purpose (students vs. veterans), that would be
  a `domain/entities.ts` schema question, not a table one — noted, not actioned here.

## Questions for Dan
1. ~~**Location: and Client: — five of five fed missions have never used either as a dedicated
   line.** Place and requester information, when present, always sits in the briefing prose or
   an objective bullet instead. Is this just this agent's five-posting sample, or do TNG hosts
   genuinely not fill in those parts of the template?~~ **Answered, 1 Dec 2026.** Dan, on
   Location: *"Location isn't always provided within the post"* — normal and expected; a
   skipped `Location:` line carries no weight as evidence of anything, from here on. Dan, on
   Client: *"Client is usually whatever faction/person put out the mission, so not a needed
   field"* — also normal, but for a different reason: it's usually redundant with the obvious
   issuer already readable from the posting. Consequence for future feeds: don't expect
   `Client:` often and don't count its absence as a data point either way — but if a labelled
   `Client:` line does turn up, read it as meaningful (probably signalling a client distinct
   from the obvious issuer) rather than routine. Canon's 39 `mission.location` and 25
   `mission.client` entries are unaffected — this was about how often the dedicated field gets
   used, not whether their vocabulary is wrong. See `patterns.md`, *Location* and *Client*.
2. **Still open.** `mission.type`'s elaborated entries (`retrieval`, `containment`, `escort`,
   `surveillance`, `extraction`, `veil`, `counter-user` — all carry a dash-elaboration after
   the type name) — 005 confirms TNG writes `Mission Type:` bare, at least for Investigation.
   Should the whole table be reworded to bare type names as a standing style rule, or should
   each elaborated entry wait for its own fed example before being touched, the way
   `investigation` was handled here? Either is defensible; this agent defaulted to the
   narrower, evidence-per-entry reading rather than assume the broader rule without being told.
