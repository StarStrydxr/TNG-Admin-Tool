# TNG missions — what the mission agent has learned

Kept by the `mission-agent` (`.claude/agents/mission-agent.md`). It reads this first on every
run and updates it after every fed mission. Dan may edit it freely; his edits win.

**Missions fed:** 7 (corpus 001–007)

## Applied to canon, 1 Dec 2026

Dan approved these items across three proposals; `data/canon/mission.json` now has them live
(tests green). Noted here so a future run doesn't treat them as still-pending when reading the
sections below — the proposal files carry the full per-item status.

- `mission.type` — **reworded** `investigation` to bare "Investigation" (from
  2026-12-01-sendai-recovery, item 4), and **added** `annihilation` → "Annihilation" (from
  2026-12-01-village-annihilation, item 1).
- `mission.objective` — **added** `investigate-curse-group`, `exterminate-curse-group`,
  `leave-branded-mark` ("Leave the client's signature cursed object, sealed in a briefcase"),
  `investigate-outpost` (from 2026-12-01-curse-user-gang-contract, items 2/3/4/5), and
  `investigate-missing-object` (from 2026-12-01-sendai-recovery, item 2).
- **Not applied this round, still Pending within their files:** `repeat-client-gang`
  (briefing) and `leave-none-standing` (objective) from curse-user-gang-contract;
  `akira-guidance` (briefing) and `return-to-hiding` (objective) from sendai-recovery. None of
  the 2026-12-01-miyazaki-outbreak or 2026-12-01-curse-side-pool proposals were touched.

## Applied to canon, 1 Dec 2026 (second round)

- `mission.objective` — **added** `protect-civilian-lives` → "Ensure no civilian lives are
  lost" (from 2026-12-01-hakodate-cleanup, item 3). Tests green.
- **Not applied this round, still Pending within the file:** `no-senior-resource-strain`
  (briefing, item 1) and `contain-curse-rampage` (objective, item 2) from hakodate-cleanup.

## Mission rules and three new tables, 2 Dec 2026

Dan asked for soft rules under the generator (CLAUDE.md, "Mission rules"). Relevant here:

- **New canon tables**, written at Dan's instruction: `mission.place` (76 real Japanese towns,
  villages and cities — Miyazaki, Shinjuku, Sendai and Hakodate from the fed postings among
  them), `mission.site` (32 plain sites, tagged), `mission.client.named` (the five factions and
  sorcerer-side offices, faction-tagged). A place name seen in a fed posting is now evidence
  for `mission.place` — still only from a labelled `Location:` line, per the rule above.
- **Under the default rules the generator no longer rolls** `briefing`, `trueSituation`,
  `veil`, `support` or `payout`, and draws location and client from the new tables. Proposals
  for the old tables still matter: the rules can be switched off, and then they are what rolls.

## Canon as it stood before the first feed (30 Nov 2026)

The baseline every observation below is compared against.

| Table | Entries | Weighted | Tagged |
|---|---|---|---|
| `mission.type` | 10 | yes | no |
| `mission.location` | 39 | no | yes |
| `mission.client` | 25 | no | no |
| `mission.briefing` | 27 | no | no |
| `mission.true-situation` | 32 | no | no |
| `mission.objective` | 34 | yes | yes |
| `mission.complication` | 39 | no | yes |
| `mission.veil` | 13 | no | no |
| `mission.support` | 16 | no | no |
| `mission.payout` | 16 | no | no |

- **Grade spread** (`shared.grade.mission`): Grade 4 33%, Grade 3 31%, Grade Semi-2 13%, Grade 2 13%, Grade Semi-1 5%, Grade 1 4%, Special Grade 1%.
- **Mission types** by weight: Exorcism 6, Extermination 5, Investigation 4, Retrieval of a cursed object or tool 3, Containment until a senior sorcerer arrives 3, Escort a non-sorcerer through a compromised area 2, Surveillance, no contact 2, Civilian extraction 2, Veil maintenance and cover story 2, Counter-curse-user operation 1.
- **Objectives and complications:** one or two of each per mission; the number of objectives
  follows the difficulty setting.
- **Coherence tags in use:** built, indoor, outdoor, public, residential, urban, water.

## Mechanism added 1 Dec 2026 — `mission.faction` and faction tags

Direct from Dan, answering the *Open* item this section used to end on: **soft-gate it — if
hosts want to override it when generating, they can.** The main session built it the same day,
outside this agent's own FEED/APPLY loop (it touches `generators/specs.ts`, not just
`data/canon/mission.json`), so it is recorded here rather than in a dated proposal:

- A new table, `mission.faction` — 5 entries, matching `domain/factions.ts`'s
  `POSTING_FACTIONS` exactly: `Sorcerers` (weight 20), `Curse Users` (3), `Curses` (3),
  `UN-PACT` (2), `Deltaforce` (2). These starting weights are a guess, not evidence — treat
  `mission.faction` exactly like any other weighted table once five-plus fed missions carry a
  clear `Open To:` line or an unmistakable faction voice (reweight threshold as usual).
- `MISSION_SPEC` rolls it **first**, before `type`, so its tag is already in the coherence
  context for every other field. Each entry carries its own tag: `faction-sorcerers`,
  `faction-curse-users`, `faction-curses`, `faction-un-pact`, `faction-deltaforce`.
- The gate is genuinely soft: an entry tagged `faction-curses` is eligible only when `curses`
  rolls, but every untagged entry (nearly all of canon) stays eligible regardless of which
  faction rolls — tags exclude, never require. A host can still lock or edit the `faction` field
  to override what rolled, same as any other field.
- **This resolves the open question 003 left standing** (below): curse-side and other
  non-sorcerer-protagonist missions are now rollable in principle, by tagging their content
  `faction-<id>` instead of leaving it out of canon. See the mission-agent's own file
  (*Faction, and the `faction-<id>` tag*) for exactly how to write such an entry — in short,
  generalise it exactly as any entry would be, then add the one matching tag.
- The 003 proposal that was never written because of this gap is still not written — the fix
  arrived after that feed, not before it. The next time 003 or a similar curse-side posting is
  fed (or re-fed), propose its briefing and objectives as `faction-curses`-tagged entries under
  the normal Add threshold (one fed mission).

## ⚠️ Protagonist assumption — a gap exposed by 003

**003 is the first fed posting written from the curse side, not the sorcerer side.** "Us"
means curses; the briefing is anti-human ("the horrendous, distasteful humans"); the Grade Up
applies to "G2 Curses and Below," not sorcerers; and both objectives are village destruction —
"Assault the village," "Ravage, Pillage and Destroy the village, leave NOTHING remaining" —
not anything defensive or protective.

**Canon's current mission tables assume a sorcerer protagonist throughout, and 003 exposes
that as a real gap, not just a style difference:**

- `mission.objective`'s 34 entries are all written for someone *stopping* a threat — exorcise,
  contain, extract civilians, hold the veil. There is nothing in the pool for a mission whose
  objective *is* the atrocity, as 003's two objectives are.
- `mission.briefing`'s 27 fragments are all written to be read *by* the sorcerers taking the
  job — a situation handed to them to solve. 003's briefing is addressed to curses, about
  sorcerers, and has no equivalent voice anywhere in canon.
- `mission.client`'s 25 entries are all people or institutions hiring sorcerers. 003 has no
  client in that sense at all — nobody is retaining a service; the posting is the curse side's
  own initiative.
- `mission.type`'s entries (Exorcism, Extermination, Investigation, …) read as faction-neutral
  words on their own — nothing in the stored *value* text says who is doing the exorcising —
  so a type name alone doesn't carry the same bias the objective and briefing text does.
- **Nothing in the schema gates a table entry to a faction.** `tags` exist only for
  location/scene coherence (built, indoor, outdoor, public, residential, urban, water) and are
  exclude-only, never require-only (CLAUDE.md §5) — they cannot be repurposed to keep a
  curse-side objective out of a sorcerer-side roll, or vice versa. Rolling a mission today
  freely mixes entries from one pool regardless of who the posting is "for."
- **Per instruction, 003's objectives and briefing were *not* generalised into sorcerer-flavoured
  entries** — "Assault the village" sanitised into something like "Clear the compromised
  village" would misrepresent what TNG actually posted and would quietly erase the fact that
  this was an antagonist posting. (**Update, 006:** now generalised and proposed — faithfully,
  under their own `faction-curses` tag, never as sorcerer-flavoured paraphrases. See below.)
- `mission.type: annihilation` **is** proposed (see the 1 Dec 2026 proposal) because the word
  itself is faction-neutral in the same way "Extermination" already is — nothing stops a
  sorcerer mission being typed "Annihilation" too (e.g. annihilating a nest).

**Resolved, 1 Dec 2026 — see the mechanism section above.** This no longer needs Dan's answer
as an open question; it needed a schema/generator change, which the main session has now made.

**Content followed through, 1 Dec 2026 (corpus 006).** 006 is a second, independent curse-side
posting — see the 006 entries throughout *Per field* below. With two postings' worth of
evidence instead of one, 003's and 006's briefing and objectives are now both proposed as
`faction-curses`-tagged entries (2026-12-01-curse-side-pool proposal), rather than continuing to
sit out of canon. Nothing from either is generalised into the *untagged* pool — each stays
reachable only when `curses` rolls for `mission.faction`, exactly as CLAUDE.md's *Faction*
section describes.

## Per field — TNG observed

### Faction (Open To)
Added retroactively 1 Dec 2026, once `mission.faction` existed — none of 001–003 had an
explicit `Open To:` line, so this is read off voice and content, not a label.
- 001 (Quick Response Force) reads as implicitly for Sorcerers — a task force responding to a
  civilian emergency, no stated faction.
- 002 (Extermination) also reads as implicitly for Sorcerers — the client's "last contract" and
  "impress us" voice addresses sorcerers taking the job.
- 003 (Annihilation) is the one exception so far — written from the curse side throughout (see
  *Protagonist assumption* below); the clearest `Curses` data point fed yet, despite never
  stating "Open To:" either.
- 004 (Extermination) reads as Sorcerers again — a client hiring sorcerers to deal with a
  rogue curse-user mercenary group, no curse-side framing anywhere in it.
- 005 is the first fed posting with something sharper than voice to read: a header line,
  **"Mentions: Sorcerer/Students (can't ping)."** Judgment call — this is **not** treated as a
  distinct audience concept or a new `mission.faction` entry. "Students" reads as a rank or
  cohort *within* Sorcerers, not a different faction from the five `POSTING_FACTIONS`
  (Sorcerers, Curse Users, Curses, UN-PACT, Deltaforce), and the parenthetical "(can't ping)"
  explains why it was spelled out at all — there is no Discord role for "Sorcerer Students" to
  `@`-mention, so the host wrote the audience out in words instead of a ping. Read as the
  **strongest Sorcerers evidence fed yet** (a labelled audience line, not voice alone), not as
  a new field. If TNG starts distinguishing *within*-faction audiences on purpose (students vs.
  veterans, say), that would be a `domain/entities.ts` schema question like the slot-exclusion
  one below, not a table question — noted, not actioned.
- 006 (labelled "Mission Type:Curses") is the **second curse-side posting**, and by far the
  most explicit faction signal fed yet — see *Mission type* below for why that label isn't
  being added to `mission.type`. The voice confirms it independently of the label: the
  objectives are addressed to a curse ("ruin your free meal," second person), the briefing
  describes an "all Curses welcome feast," and nothing in it reads as a job offered to
  sorcerers.
- 007 reads as clearly Sorcerers again — academy students handling a containment job, no
  faction ambiguity anywhere in it.
- Running tally: Sorcerers ×5 (001, 002, 004, 005, 007), Curses ×2 (003, 006). Seven fed
  missions, zero with an explicit `Open To:` line — but two of seven are now unambiguously
  curse-side through voice and/or a labelling convention that stands in for it, so this
  table's content gap (not its mechanism) is the thing actually closing.

### Mission type
- 001 labels its own type **Quick Response Force** — not in canon. A rapid task-force response
  to a civilian-facing emergency (a disease outbreak) rather than a direct curse encounter;
  reads as a different flavour from Exorcism/Extermination/Investigation. Count: Quick Response
  Force ×1.
- 002 labels its own type **Extermination** — already in canon, matches exactly. Running tally
  so far: Quick Response Force ×1 (001), Extermination ×1 (002) — nowhere near the five fed
  missions a reweight needs.
- 003 labels its own type **"Annhiliation"** — a typo for Annihilation, transcribed verbatim in
  the corpus (003) but proposed to canon with the corrected spelling, since a `mission.type`
  value is reused text that will appear on every future rolled posting, not a one-off record of
  one host's writing. See the proposal for the full reasoning. Running tally: Quick Response
  Force ×1 (001), Extermination ×1 (002), Annihilation ×1 (003) — three different types in
  three fed missions so far, still far short of reweighting evidence.
- 004 also labels its own type **Extermination**, matching canon again. Running tally: Quick
  Response Force ×1 (001), Extermination ×2 (002, 004), Annihilation ×1 (003). Still well short
  of five, but Extermination is now the first type to recur across fed missions.
- 005 labels its own type **Investigation** — already in canon, but canon's stored value is
  elaborated ("Investigation — grade the site, do not engage"), not bare. The template prints
  `Mission Type: {{missionType}}` verbatim, so a rolled Investigation mission would literally
  post "Mission Type: Investigation — grade the site, do not engage," and nothing fed so far
  (001 Quick Response Force, 002/004 Extermination, 003 Annihilation, now 005 Investigation)
  has ever carried an elaboration after the type name. **Proposed as a Reword** — one clear
  example is the threshold, and this is a direct, same-field match, not a stylistic hunch. The
  other elaborated `mission.type` entries (retrieval, containment, escort, surveillance,
  extraction, veil, counter-user) are not touched — no fed posting has used any of those types
  yet, so there's no entry-specific evidence for them, even though the same argument would
  apply if one showed up. See the *Questions for Dan* in the 2026-12-01-sendai-recovery
  proposal on whether to treat this as a standing style rule for the whole table once more
  evidence arrives, or reword each only as it's confirmed.
  Running tally: Quick Response Force ×1 (001), Extermination ×2 (002, 004), Annihilation ×1
  (003), Investigation ×1 (005).
- 006 labels its own type **"Curses"** — not a job-type verb like every other fed or canon
  type (Exorcism, Extermination, Investigation, Annihilation, Quick Response Force all name an
  *action*; "Curses" names a *faction*). **Judgment call: not added to `mission.type`.** Doing
  so would read as broken the moment a sorcerer mission rolled "Mission Type: Curses" by
  chance, and the concept it's naming — who the posting is for — already has a home in
  `mission.faction`. Read instead as this feed's strongest faction evidence (see *Faction*
  above): this specific host appears to use the `Mission Type:` header to say "this op is
  curse-side" when the job itself doesn't have (or doesn't need) a sorcerer-style job-type
  word. `mission.type`'s running tally is unaffected by 006.
- 007 labels its own type **Extermination** again — the **third** fed Extermination (after
  002, 004), and the type's lead over everything else fed so far keeps widening. Running
  tally: Quick Response Force ×1 (001), Extermination ×3 (002, 004, 007), Annihilation ×1
  (003), Investigation ×1 (005). Still short of the five-fed-mission reweight bar, but
  Extermination alone is now within two of it.

### Location
- 001 has no `Location:` line at all — the place (Miyazaki) sits inside the briefing prose
  instead. Not every TNG posting fills every field; nothing to add to `mission.location` from
  this one.
- 002 also has no `Location:` line, and this time no place is named anywhere, even in the
  briefing prose. Two of two fed so far have skipped this field.
- 003 also has no `Location:` line, and no place is named in the prose either — "the village"
  is generic, not a named site. Three of three fed so far have skipped this field entirely.
- 004 also has no `Location:` line, but a place name ("Shinjuku") does appear — inside an
  OBJECTIVES bullet ("Investigate the Shinjuku Output…"), not under any label. **Judgment
  call: not harvested into `mission.location`.** The mapping rule is structural, not
  content-guessing (CLAUDE.md §9, same rule `harvest.ts` follows) — a place name sitting inside
  an objective is evidence for that objective's own wording, not for a location field that was
  never written. The proposed `investigate-outpost` objective keeps "outpost," drops
  "Shinjuku." Four of four fed missions have now skipped `Location:` as a dedicated field.
- 005 also has no `Location:` line. Its place name ("Sendai") appears **twice** — once in the
  briefing ("A Cursed Object in Sendai has gone missing") and again inside an objective
  ("Investigate the outer Sendai area…") — the first fed posting to repeat one place name
  across two unlabelled spots rather than naming it in just one. Same judgment as 004: not
  harvested into `mission.location`, no labelled field to harvest from.
- **Resolved, 1 Dec 2026 — do not re-ask, do not re-flag.** Dan, on five of five fed missions
  skipping `Location:`: *"Location isn't always provided within the post."* This is normal,
  expected TNG posting behaviour, not a gap and not a pattern worth escalating further. A
  skipped `Location:` line from here on is simply Location being Location — it carries no
  weight toward any future observation or question, the same way an absent complications
  section does on its own. (Contrast *Client*, below — a different field, a different answer.)
- 006 also has no `Location:` line ("the North of Japan" is a region named in the briefing
  prose, not a dedicated field) — noted only in passing per the ruling above, not as further
  evidence of anything.
- 007 also has no `Location:` line. "Hakodate" appears twice unlabelled (briefing and an
  objective bullet), same shape as 005's Sendai — noted only in passing, not harvested, not
  escalated.

### Client
- 001 has no `Client:` line either. The requesting authority ("the Jujutsu Inspector General")
  is named in the briefing paragraph, not in a labelled field. No addition — per the mapping
  rule, a client is only harvested from an explicit `Client:` line.
- 002 also has no `Client:` line, but the briefing's voice strongly implies a recurring,
  anonymous, corporate-sounding client — bracketed camera-click sound effects bookending the
  dialogue, "in our last contract," "impress us and such." Nothing to harvest without a label;
  worth watching for a labelled `Client:` example written in this voice.
- 003 has no `Client:` line and, unlike 001/002, no client at all in the usual sense — see
  *Protagonist assumption* above. Not generalised into `mission.briefing`; this is the curse
  side's own briefing to itself, not a job handed to sorcerers.
- 004 also has no `Client:` line, but the same recurring, anonymous, repeat-client voice as
  002 — a prior "initial meeting," a botched job, sorcerers asked to collect a debt. Two of
  four fed missions now share this voice with no label to harvest it from; see *Briefing*
  below for how this reshaped the pending `repeat-client-gang` entry.
- 005 also has no `Client:` line. Unlike 001/002/004, there isn't a clearly identifiable
  requester at all — "we" is presumably the Association/Academy's own administration, too
  generic to name as a client, and the named figure ("Akira") is a supervising presence, not a
  requester.
- **Resolved, 1 Dec 2026 — do not re-ask, but DO keep weighing future evidence differently.**
  Dan: *"Client is usually whatever faction/person put out the mission, so not a needed
  field."* This is a different answer from Location's, and the nuance matters: `Client:` is
  usually **redundant** with whoever's already identifiable as the issuer from the posting's
  own voice or hosts, so TNG doesn't normally bother restating the obvious. That means a
  labelled `Client:` line, on the rare posting that does carry one, is likely **reserved for
  the case where the client is someone distinct from the obvious issuer** — worth stating
  explicitly precisely because it would otherwise be assumed wrong. Practical consequences for
  this agent, going forward: don't expect `Client:` to show up often, and its absence is not a
  data point toward anything (same conclusion as Location, different reason) — but a labelled
  `Client:` line, if one is ever fed, should be read as meaningful (a deliberate "no, not who
  you'd assume") rather than routine, and is worth a closer look rather than a routine Add.
  Canon's 25 `mission.client` entries assume a dedicated-field use that real postings don't
  seem to lean on much — noted, not actioned; no retraction of those entries is proposed from
  this alone.
- 006 also has no `Client:` line — consistent with the ruling above (the issuer, if any, is
  curse-side itself and not named as a separate requester). Noted only in passing.
- 007 also has no `Client:` line. The issuer reads as the Academy/garrison itself ("the
  regional garrison… requires assistance from the academy's finest") — the obvious issuer, so
  consistent with Dan's reasoning that a separate `Client:` line would be redundant here.

### Briefing
- 001's briefing is a short cause-and-effect paragraph: a rumour, an escalating stat ("fatal
  cases are skyrocketing"), and who asked for help, without saying what is actually causing it.
  Generalises to one fragment in the table's existing terse style.
- 002's briefing opens and closes on a bracketed sound-effect device (*CLICK.* *CLICK.*
  *CLICK.*) around the client's dialogue, thanking the sorcerers for a previous job before
  handing them the next one — a "repeat client" voice not seen in canon's fragments. The
  sound-effect framing itself is tone/formatting a one-line fragment can't carry, so only the
  underlying beat (a pleased repeat client, a gang roughly ten strong) is proposed.
- 003's briefing is the first written from the curse side, addressed to curses, about humans
  ("the horrendous, distasteful humans… lazy and half-efforted in handling us"). **Not
  generalised into a `mission.briefing` entry** — see *Protagonist assumption* above. Adding a
  sorcererised paraphrase would misrepresent what was actually posted and erase the fact that
  it was an antagonist briefing in the first place.
- 004's briefing corroborates 002's "repeat client" voice almost exactly: a *Click.* sound cue,
  a prior contract referenced ("our initial meeting in Genma"), and sorcerers asked to settle
  unfinished business with a curse-user group ("have them pay their dues") rather than simply
  investigate one. This is enough to **reword** the pending `repeat-client-gang` entry: the
  "about ten strong" detail was unique to 002 and is dropped, while the shared beat — a repeat
  client calling in a debt through the sorcerers — is kept. See the curse-user-gang-contract
  proposal for the exact wording change.
- 005's briefing is a different voice again: resource strain ("we would send a senior
  Sorcerer… but due to resource strain we simply cannot"), handing the job to a lower-grade
  team **under the guidance of Akira** instead. Akira is not an unknown proper noun invented
  for this one posting — she is the Masami Clan's founding Clan Head, already established lore
  in `domain/clan-seed.ts`/the clan vault docs, so naming her in a generalised fragment doesn't
  risk the "don't copy one mission's specifics in" problem the way an invented or merely-local
  name would. **Proposed as a new `mission.briefing` entry** naming her directly, on one fed
  example, the same Add threshold as everything else — she is a standing figure, not a thing
  this entry would need to recur to justify.
- 006 is the **second curse-side briefing** (after 003), in a different register — clinical
  and almost gleeful rather than resentful: a surge in regional cursed-energy generation, a
  new "mental facility" opened, an open "all Curses welcome feast," with the one complication
  being other curses who "do not like to share." **Now generalised and proposed**, tagged
  `faction-curses`, alongside a reworked-in version of 003's — see the
  2026-12-01-curse-side-pool proposal. Two independently fed curse-side briefings, in two
  distinct voices (003's righteous grievance against humans, 006's appetite), is good variety
  for a pool that had nothing in it.
- 007's briefing has two things worth separating out. First, **in-world continuity**: "the
  attack on the mental facility" is a direct reference to 006 (Cursed Feeding Ground) — this
  is the sorcerer-side cleanup responding to that exact curse-side event, and a real-world
  confirmation that the "a new curse may be born from the wreckage" beat (006's third
  objective, `curses-ruin-site-and-spawn` in the curse-side-pool proposal) is already paying
  off in-fiction: the wreckage is now visibly spawning a curse rampage elsewhere. **Not
  generalisable as its own table entry** — it's explicitly tied to one specific prior posting,
  which is campaign continuity, not a reusable fragment; noted here as validation rather than
  proposed anywhere. Second, **the resource-strain beat**: "You will not be accompanied by a
  senior Sorcerer or Student on this mission due to resource constraints, use what was taught
  to you in order to return safely" independently corroborates 005's "we would send a senior
  Sorcerer… but due to resource strain we simply cannot" — same beat, no named figure this
  time. Two independent examples is enough to generalise this as its **own** entry, distinct
  from the still-pending `akira-guidance` one: the Akira-specific version keeps her name (a
  standing figure, Add-eligible on one mission alone, per 005's reasoning); this new entry
  generalises the beat itself — no senior escort, trainees told to rely on their training —
  for postings that don't name a supervising figure at all. See the 2026-12-01-hakodate-cleanup
  proposal.

### Objectives
- Three per posting in 001, imperative and verb-first, one scenario family (contain / find
  source / remove it): Quarantine ×1, Investigate-and-secure ×1, Remove-the-cause ×1.
- 002 also gives three: investigate a curse-user group, exterminate it outright, and leave the
  client's branded mark at the scene. The first two generalise straightforwardly; the third is
  a flavour beat — a client wanting their signature left behind — that canon's objectives don't
  have an equivalent for.
- 003 gives two, both curse-side atrocities: "Assault the village that recently lost its
  protective talisman" and "Ravage, Pillage and Destroy the village, leave NOTHING remaining."
  Held out of `mission.objective` at the time — see *Protagonist assumption* above — **now
  generalised and proposed, tagged `faction-curses`**, once 006 gave a second independent
  curse-side posting to corroborate the pattern (see 006, below, and the
  2026-12-01-curse-side-pool proposal). Also the first fed posting with only two objectives
  rather than three, widening the observed range to two–three.
- 004 gives three: investigate the group's outpost (a place name, "Shinjuku," sits inside this
  bullet rather than under `Location:` — see *Location* above), handle the group fully with no
  survivors, and leave a signature cursed object sealed in a briefcase. The first two are new
  additions (`investigate-outpost`, `leave-none-standing`) alongside, not instead of, 002's
  `investigate-curse-group` and `exterminate-curse-group` — same scenario family, different
  voice (euphemistic "handle… fully" next to blunt "exterminate"). The third **corroborates**
  002's briefcase signature exactly: 002 said "Leave the same branded mark, an enclosed
  briefcase," 004 says "Leave the Cursed Object handiwork of the DG - an enclosed briefcase."
  Two independently fed missions sharing the same specific prop (an enclosed briefcase) moves
  this past "a flavour beat" into a recurring client signature, so the pending
  `leave-branded-mark` entry is **reworded** to name the briefcase directly rather than
  generalise it away. The "DG" attribution (likely Disaster Grade) is a single mention and is
  not folded into the entry; see *Outside the tables*.
- 005 gives two, and they're the first fed objectives shaped as **recovery/restoration**
  rather than combat or extraction: "Investigate the outer Sendai area, in which a Cursed
  Object has gone missing" and "Return the Cursed Object to it's hiding place." Canon's closest
  existing entry, `retrieve-object` ("Retrieve the cursed object and hand it over sealed"),
  implies confiscating something an enemy is holding; 005's framing is different — the object
  simply went missing, and the goal is to put it back where it was hidden, not hand it to an
  authority. Different enough in shape to add two new entries rather than reuse
  `retrieve-object`. Place name ("Sendai") dropped per *Location* above.
- 006 gives three, all curse-side, all distinct from 003's atrocity-against-a-village shape:
  feeding on a gathered crowd of "Cursed Energy generators" (a euphemism for the facility's
  patients, kept as the posting's own term), keeping humans from interrupting the feast, and
  ensuring the site is destroyed thoroughly enough that "a new Grade Two curse" is born from
  the wreckage. **All three generalised and proposed**, tagged `faction-curses` — the third
  drops the specific "Grade Two" (one data point; the beat kept is "destruction can spawn a new
  curse," not a fixed grade for it). See *Differences from canon* for the spawned-curse detail
  as its own flavour note, and the 2026-12-01-curse-side-pool proposal for the exact wording.
- 007 gives two, back on the sorcerer side: "Contain the Curse Rampage in Hakodate" and "Ensure
  no civilian lives are lost." The first generalises straightforwardly with the place name
  dropped (single occurrence). The second is a genuinely new shape — zero-civilian-casualties
  during an active containment — distinct from `extract-civilians` (evacuation) and
  `no-casualties` (sorcerer survival, not civilian). Both proposed; see the
  2026-12-01-hakodate-cleanup proposal.

### Complications
- None posted in 001.
- None posted in 002 either. Two of two fed missions so far have had no complications section
  at all.
- None posted in 003 either. Three of three fed missions so far have had no complications
  section — worth watching whether TNG posts this section at all in practice, though it's far
  short of the eight-mission retire threshold.
- None posted in 004 either. Four of four fed missions so far have had no complications
  section at all.
- None posted in 005 either. **Five of five fed missions have now had no complications
  section at all.** Still short of the eight-mission retire threshold (and Retire always needs
  a replacement, per CLAUDE.md §9) — not yet raised as a question to Dan, just flagged
  prominently now that it is a clean sweep.
- None posted in 006 either. **Six of six.** Two away from the eight-mission retire threshold
  now — worth a question to Dan soon if 007 and 008 both skip it too, but not yet.
- None posted in 007 either. **Seven of seven.** One away from the eight-mission retire
  threshold — the next feed that also skips it is probably worth a question to Dan, though
  Retire still needs a replacement either way (CLAUDE.md §9), not just an empty table.

### Grade spread
- 001's own grade reads as **Grade 1** — the `Recommended Grade:` line is the server's bare
  fallback phrasing ("Grade 1 and Below"), which the export template only writes when nothing
  more specific is set, so it is naming the mission's rolled grade rather than a custom
  recommendation. One data point; `shared.grade.mission` needs five before reweighting.
- 002's `Recommended Grade:` line is a named pair instead — "Special Grade and Grade One" —
  not the single-grade-and-below fallback 001 used. Ambiguous whether that names the mission's
  own rolled grade (plausibly Special Grade, given an open-ended ten-strong gang) or just the
  open range of sorcerers invited. Not counted toward `shared.grade.mission` either way.
- 003's `Recommended Grade:` line is the same bare fallback as 001 ("Grade 1 and Below"), so it
  reads as Grade 1 — but this time it is a *curse's* grade, not a sorcerer's (the Grade Up
  applies to "G2 Curses and Below"). The ladder itself is shared across factions, so counting
  it as Grade 1 is not wrong, but it is worth flagging that `shared.grade.mission`'s current
  tally (001, 003) mixes a sorcerer-side and a curse-side reading of "Grade 1" under one
  number. Running grade tally: Grade 1 ×2 (001, 003); 002 uncounted (named pair). Still far
  short of five.
- 004's `Recommended Grade:` line is the bare fallback again, but with Special Grade in the
  usual lower-grade slot — "Special Grade and Below" — so it names the mission's own grade as
  **Special Grade**, unambiguously (unlike 002's named pair). Running grade tally: Grade 1 ×2
  (001, 003), Special Grade ×1 (004); 002 still uncounted. Still far short of five.
- 005's `Recommended Grade:` line is the bare fallback once more — "Grade 2 and Below" — so it
  reads as **Grade 2**, unambiguously. Running grade tally: Grade 1 ×2 (001, 003), Special
  Grade ×1 (004), Grade 2 ×1 (005); 002 still uncounted. Still far short of five, but every
  fed mission except 002 has now given a clean, unambiguous single-grade reading.
- 006's `Recommended Grade:` line is the bare fallback again ("Grade 1 and Below"), so it
  reads as **Grade 1** — the curse-side counterpart to 003's own Grade 1 reading. Running grade
  tally: Grade 1 ×3 (001, 003, 006), Special Grade ×1 (004), Grade 2 ×1 (005); 002 still
  uncounted. Still far short of five.
- 007's `Recommended Grade:` line is the bare fallback once more ("Grade 2 and Below"), so it
  reads as **Grade 2** — the second Grade 2 reading after 005. Running grade tally: Grade 1 ×3
  (001, 003, 006), Special Grade ×1 (004), Grade 2 ×2 (005, 007); 002 still uncounted. Still
  short of five, but Grade 2 is now the first grade besides Grade 1 to recur.

### GM-only lines (Actually, Veil, Support)
- None present in 001.
- None present in 002.
- None present in 003.
- None present in 004.
- None present in 005.
- None present in 006.
- None present in 007.

## Differences from canon

- TNG posts mission types the tables don't have: **Quick Response Force**, a crisis-response
  task force (001) rather than a direct curse job.
- TNG sometimes skips `Location:` and `Client:` entirely and folds both into the briefing prose
  (001), or omits them with no place or client named anywhere at all (002). Not a table gap —
  just a reminder that not every fed posting will map to every field.
- TNG briefings can frame a client's dialogue with a bracketed sound-effect device (002,
  *CLICK.* *CLICK.* *CLICK.*) — tone the tables have no way to carry, noted rather than forced
  into a table entry.
- A posting can exclude specific player characters, by name, from taking its slots (002) — a
  mechanic the generator has no field for. See *Possible house rules* below.
- **003 is posted from the curse side, not the sorcerer side** — see the dedicated section
  above. Canon's mission tables assume a sorcerer protagonist throughout (objectives, briefing,
  client), and nothing in the schema gates an entry to a faction, so this is a real gap rather
  than a style mismatch. Nothing from 003 was generalised into the existing pools to avoid
  misrepresenting an antagonist posting as a protective one.
- 003's `Mission Type:` carries a typo ("Annhiliation" for "Annihilation") — transcribed
  verbatim in the corpus; proposed to canon corrected, since the stored value is reused text on
  every future roll, not a one-off record of this host's own writing (contrast the trait
  vault's verbatim transcription of a specific record's prose, CLAUDE.md §9).
- TNG has a recurring **"repeat client, loose end, pay their dues" briefing archetype**, now
  corroborated twice (002, 004): a prior contract referenced, dialogue bracketed by a *Click.*
  sound cue, sorcerers asked to deal with a curse-user group that wronged the client somehow.
  Both times the objectives end on the same signature prop — a cursed object sealed in an
  enclosed briefcase, left at the scene as the client's calling card. This is now treated as a
  recurring pattern rather than a one-off flavour beat (see the reworded `repeat-client-gang`
  and `leave-branded-mark` entries in the curse-user-gang-contract proposal).
- 004 is the first fed posting with a place name sitting inside an **objective** bullet
  ("Shinjuku") rather than the briefing prose (001's Miyazaki) or a `Location:` line (none fed
  yet). Treated the same way regardless of where it sits: no labelled field, nothing harvested
  into `mission.location`.
- **Resolved, 1 Dec 2026 — do not re-ask.** Five of five fed missions never used a dedicated
  `Location:` or `Client:` line. Dan answered both, and differently — see *Location* and
  *Client* above for the full nuance. Short version: a blank `Location:` is just normal TNG
  posting behaviour, not evidence of anything; a blank `Client:` is normal too, but for a
  different reason (it would usually just restate the obvious issuer), which means a
  **present** `Client:` line is the more informative case to watch for, not the absent one.
  Canon's 39 `mission.location` and 25 `mission.client` entries are unaffected either way —
  this is about how often the *dedicated field* gets used, not about whether the vocabulary in
  those tables is wrong.
- 005 introduces a **`Mentions:` header line** ("Mentions: Sorcerer/Students (can't ping)") not
  seen in 001–004 — a way of writing out an intended audience when there's no Discord role to
  `@`-mention. Read as Sorcerers evidence for `mission.faction`, not a new field or a new
  faction; see *Faction* above.
- 005's reward line uses a **Discord custom-emoji footnote** (`:exclamation~1:`) to attach a
  condition to one reward line ("Grade Up is only for those who are Grade 2 and below") rather
  than writing the condition inline. Purely a Discord formatting convention for annotating one
  reward among several — not a table matter. Noted in case it recurs; see *Outside the tables*.
- 006 is the first fed posting with a **title line above `Mission Type:`** — "Cursed Feeding
  Ground" — and the first with **no `Hosts:`/`Host:` line at all** (001–005 all had one, even
  005's unattributed single `Host:`). Neither is a table matter: there's no generator field for
  a mission's own title (that would be a `domain/entities.ts` question, not a table one, the
  same family as the slot-exclusion and within-faction-audience notes above), and a missing
  host line is attribution, not content.
- **007 repeats both** — a title line ("Hakodate Curse Cleanup Crew") and no `Hosts:`/`Host:`
  line at all, the same shape as 006 back to back. Two in a row is enough to call this
  recurring structure rather than a one-off: TNG postings sometimes carry a title above
  `Mission Type:`, and a posting is sometimes relayed/fed with no host attribution at all.
  Still not a table matter either way — a mission's title is a `domain/entities.ts` question
  if it's ever wanted, and a missing host line is about attribution, not content.
- 006 uses `Mission Type:` to name a **faction** ("Curses") rather than a job-type word — see
  *Mission type* above for why this isn't added to `mission.type`, and *Faction* for why it's
  read as strong `mission.faction` evidence instead.
- 006's third objective ties a mission's outcome to **spawning a new curse** ("spawn a new
  Grade Two curse from the incident") — setting/worldbuilding flavour generalised into the
  proposed objective without the specific grade (one data point). Worth keeping in mind if a
  "destruction births a curse" beat recurs; not obviously a table matter beyond the objective
  itself. **007 already pays this off**: "the attack on the mental facility" (006) having
  caused "an influx of Cursed Spirits" in Hakodate is in-fiction validation that the beat is
  being used as intended, not a reason to change the objective's own wording — see *Briefing*
  above.
- 007's briefing corroborates 005's "no senior sorcerer to spare" beat independently of the
  named figure (Akira) 005 used — see *Briefing* above for the new, unnamed entry this
  produces alongside the still-pending Akira-specific one.

## Outside the tables — for Settings

Rewards, client fees, host payouts and mission slots come from Settings, not from these
tables. Observations go here for Dan to set by hand. (`Open To` moved out of this section on
1 Dec 2026 — it is `mission.faction` now, a real table; see the mechanism section above.)

- 001 (Grade 1, Quick Response Force): 120 CR, 3 TP, a Grade Up to Grade 2 sorcerers and below,
  5/5 slots. **Dan, 1 Dec 2026: TNG's rewards are dynamic and unstandardised by design — do not
  try to fit a posting's reward shape into Easy/Medium/Hard, and do not flag a mismatch as a
  gap to close.** This is expected variance, not evidence toward a difficulty-tier change.
  Noted here only as a record of what 001 posted, not as an open question.
- 002 (Special Grade/Grade One, Extermination): 150 CR, 5 TP, 50,000 Yen, a Gold chest to the
  MVP, 4/4 slots. Recorded per Dan's ruling above — not weighed against a tier either way. For
  what it's worth it happens to land close to Medium's own description in `domain/difficulty.ts`
  (High CR 150–200, Yen capped at 50,000, one Gold chest to MVP, 4 slots), but per the ruling
  that is not being treated as evidence of anything — just noted.
- 002 ends with a line excluding two named characters from taking mission slots on this
  posting. Names stripped per the usual rule; the mechanic itself is noted below.
- 003 (Grade 1 [curse-side], Annihilation): 80 CR, 2 TP, a Grade Up to Grade 2 Curses and
  Below, slots posted as `[2/4]`. Recorded per Dan's ruling above — not weighed against a tier.
- 003's slots are written `[2/4]` rather than the `[N/N]` 001 and 002 both showed — the first
  fed example confirming the bracket is a live fill count (taken/total) and not always full at
  the time a posting is screenshotted or fed. Not a table matter; noted for completeness.
- 004 (Special Grade, Extermination): 150 CR, 6 TP, 25,000 Yen, a Gold chest to the MVP, 4/4
  slots. Recorded per Dan's ruling above — not weighed against a tier.
- 004's signature cursed-object line attributes the handiwork to "the DG" — most likely
  "Disaster Grade." A single mention; not enough to say whether this is a standing, named
  signature-maker (worth a cross-link later) or just this client's own shorthand this one time.
  Watch for it recurring.
- 005 (Grade 2, Investigation): a Grade Up (restricted to Grade 2-and-below takers via a
  Discord emoji footnote, `:exclamation~1:`), 40 CR, 2 TP. Recorded per Dan's ruling above — not
  weighed against a tier. The footnote convention itself (annotating one reward's eligibility
  rather than writing it inline) is noted in case it recurs; not a table matter either way.
- 005's reward-eligibility footnote restates what `Recommended Grade: Grade 2 and Below`
  already implies (the whole mission is for Grade 2 and below), so on this example it reads as
  redundant clarification rather than evidence of per-reward eligibility distinct from the
  overall grade cap. One data point; watch for a posting where a reward's eligibility actually
  diverges from the posted grade cap before treating this as its own mechanic.
- 005's `Mission Slots:` line is malformed in the original — `[6/6` with no closing bracket.
  Transcribed verbatim in the corpus; not "fixed," and not a table matter.
- 006 (Grade 1 [curse-side], "Curses"): +1 Grade Up restricted to **the MVP specifically**
  (not a grade band, unlike 001/003/005's Grade Ups), 50 CR flat, plus **5 CR per patient
  killed, up to a maximum of 30** (so up to +150 CR on top of the flat 50). Recorded per Dan's
  standing ruling — not weighed against a tier.
- 006's per-kill scaling reward is a **new reward shape**: every fed posting before this paid
  a flat amount per bucket; this is the first to scale a reward with an in-fiction count (kills)
  up to a cap. Settings/rewards territory, not a table matter, but worth recording as a shape
  canon's reward bands (`domain/difficulty.ts`, `generators/rewards.ts`) don't currently
  produce — those roll a number from a range, not a per-event multiplier with a ceiling.
- 006's `Mission Slots:` line is written `[0/6]` — the first fed posting with **zero** slots
  filled, which is itself more confirmation that the bracket is a live fill count rather than
  always-full or always-empty (the running set is now 001 `5/5`, 002 `4/4`, 003 `2/4`, 004
  `4/4`, 005 `6/6` — malformed, see above — 006 `0/6`).
- 007 (Grade 2, Extermination): a Grade Up for G2-and-below takers (a grade-band restriction,
  like 001/003/005, in contrast to 006's MVP-only Grade Up), and 40 CR — **no TP reward at
  all**, the first fed posting to omit TP entirely. Recorded per Dan's standing ruling; not
  weighed against a tier.
- 007's `Mission Slots:` line reads `[0/6]` — the same exact bracket as 006, back to back.
  Likely coincidence (6 slots is a common total; zero-filled just means neither had anyone
  sign up yet when fed/screenshotted) rather than a new pattern, but noted for completeness.

## Possible house rules — ask Dan

Anything a posting implies about rules (a slot formula, a payout rule). Never encoded until Dan
confirms it.

- **Resolved, 1 Dec 2026 — do not re-ask:** "Quick Response Force" (001) is a potential
  recurrence but is to be treated as one-off for now; don't bump its weight or confidence past
  what this single feed supports until more examples arrive.
- **Resolved, 1 Dec 2026 — do not re-ask:** reward shapes (CR/TP/Grade Up/slots) are
  deliberately dynamic and not standardised across Easy/Medium/Hard — a posting's rewards not
  matching a tier is expected, not a question to raise again.
- **Answered, 1 Dec 2026 — do not re-ask:** 002 names specific player characters who will NOT
  take slots on its posting. Dan: *"It is presumed that characters may not take up slots if
  they're hosting an event, so it may be a field worth adding."* Note this doesn't fully
  explain 002 on its own — the two excluded characters were not among that posting's listed
  hosts — so the convention is likely broader than "hosts don't take slots": it may cover any
  character TNG wants sitting out a mission's slot count for plot reasons, hosting or
  otherwise. **Candidate schema field, not a table entry:** something like a reserved/excluded-
  characters list on the mission record (`domain/entities.ts`). That is outside this agent's
  mandate — it only touches `data/canon/` and its own docs — and needs Dan's explicit go-ahead
  through the main session before anyone implements it. Not proposed as a table change.
- **Resolved, 1 Dec 2026 — do not re-ask:** Dan: *"Soft gate it, if hosts want to override it
  when generating, they can."* Curse-side (and other non-sorcerer-protagonist) missions are
  rollable now, via `mission.faction` and the `faction-<id>` tag — see the mechanism section
  above. 003's briefing and objectives still have not been proposed as tagged entries; that is
  content work for a future feed, not an open question any more.
- **Resolved, 1 Dec 2026 — do not re-ask (Location); re-weigh, don't re-ask (Client):** on five
  of five fed missions skipping both fields, Dan answered each differently. Location: *"isn't
  always provided within the post"* — normal, expected, never evidence of anything; stop
  flagging a skipped `Location:` line. Client: *"usually whatever faction/person put out the
  mission, so not a needed field"* — also normal, but because it's usually redundant with the
  obvious issuer, not because it's unused for the same reason Location is. Consequence that
  is NOT "resolved and closed" the way the others above are: future `mission.client` evidence
  should be weighed accordingly — don't expect it often, its absence proves nothing, but a
  `Client:` line that does appear likely signals a client distinct from the obvious issuer and
  is worth a closer look, not a routine Add. See *Location* and *Client* under *Per field*
  above for the full reasoning.
- **Still open — not answered:** should `mission.type`'s other elaborated entries (`retrieval`,
  `containment`, `escort`, `surveillance`, `extraction`, `veil`, `counter-user`) be reworded to
  bare type names as a standing style rule (following `investigation`'s 005-evidenced reword),
  or should each wait for its own fed example first? Raised in the 2026-12-01-sendai-recovery
  proposal's *Questions for Dan*; Dan has not addressed this one yet.
