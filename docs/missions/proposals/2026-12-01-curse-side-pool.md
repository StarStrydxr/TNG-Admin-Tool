# Mission proposal — 2026-12-01 — curse-side-pool
Status: Pending
From corpus: 003, 006

## Add

Every entry below is tagged `faction-curses` (CLAUDE.md §9, *Faction, and the `faction-<id>`
tag* — added 1 Dec 2026 specifically so this proposal could be written without the problem the
003 feed first ran into). Tagging, not generalising away the antagonist content, is what keeps
these from becoming eligible on an ordinary sorcerer-side roll: an untagged entry stays
eligible regardless of faction, but these are only drawn when `curses` rolls for
`mission.faction`. Nothing here is a sorcerer-flavoured paraphrase of either posting — both are
curse-side missions, kept that way.

### mission.briefing
1. `curses-shock-the-humans` — "Humans have grown complacent; it's time to remind them who's really on the defensive" — tags: `faction-curses`
   Because: 003's briefing ("the horrendous, distasteful humans responding to loose
   disorientated attacks… have become lazy and half-efforted… a move of shock will kick them
   back into gear, and remind them that they are the ones on the defensive"). Generalised to
   the table's terse fragment style; the specific insults ("horrendous, distasteful") are
   trimmed but the beat — curses deciding humans have gotten complacent and need reminding —
   is kept intact.
2. `curses-feeding-ground` — "A surge of concentrated cursed energy has opened an all-curses feast — though not every curse wants to share" — tags: `faction-curses`
   Because: 006's briefing ("a great shift in the momentum of Cursed Energy Generation… a new
   tidal wave of concentrated Cursed Energy… an all Curses welcome feast, however some Curses
   do not like to share"). The specific cause (a new mental facility) is left out of the
   briefing fragment itself — it's covered by the objectives below — so this entry can recur
   for any cursed-energy surge, not only this one.

### mission.objective
3. `curses-assault-village` — "Assault a village that has lost its protective talisman" — tags: `faction-curses`
   Because: 003's first objective, "Assault the village that recently lost it's protective
   talisman" (apostrophe corrected — reused text, not a one-off record of this host's typing,
   same reasoning as the `mission.type: annihilation` and `investigate-outpost` rewords).
4. `curses-raze-village` — "Ravage, pillage and destroy the village — leave nothing standing" — tags: `faction-curses`
   Because: 003's second objective, "Ravage, Pillage and Destroy the village, leave NOTHING
   remaining."
5. `curses-feed-on-generators` — "Feed without restraint on the gathered cursed-energy generators" — tags: `faction-curses`
   Because: 006's first objective, "Attend the Curse feast and feed massively on vulnerable
   Cursed Energy generators." "Cursed Energy generators" is TNG's own euphemism for the
   facility's patients, kept as written rather than named out as "patients" or "victims" —
   that euphemism is doing real tonal work (curses don't think of them as people).
6. `curses-keep-humans-off` — "Keep the humans from interrupting the feast" — tags: `faction-curses`
   Because: 006's second objective, "Ensure those pesky humans do NOT ruin your free meal."
7. `curses-ruin-site-and-spawn` — "Make sure the site is ruined completely — a new curse may be born from the wreckage" — tags: `faction-curses`
   Because: 006's third objective, "Ensure the mental facility is fully ruined and spawn a new
   Grade Two curse from the incident." The specific "Grade Two" is dropped — one data point,
   and the generator already rolls a grade elsewhere; fixing one here would be inventing a
   correlation the posting doesn't actually establish. The underlying beat (total destruction
   can birth a new curse) is kept, which is the part worth having in the pool.

## Reword
(none)

## Reweight
(none — this is the first content for `faction-curses`-tagged entries in either table, so
there is nothing to reweight yet. `mission.faction: curses` itself is now evidenced twice (003,
006) against Sorcerers' four; still far short of the five-fed-mission reweight threshold.)

## Retire
(none)

## Outside the tables — for Settings
- 006's rewards: a Grade Up restricted to **the MVP specifically** (not a grade band, the
  first fed example of that distinction), 50 CR flat, and **5 CR per patient killed up to a
  maximum of 30** — the first fed per-kill scaling reward with a cap. Recorded per Dan's
  standing 1 Dec 2026 ruling on reward variance; not weighed against a difficulty tier, but
  flagged because the *shape* (a scaling reward with a ceiling) isn't something
  `domain/difficulty.ts`/`generators/rewards.ts` currently produce.
- 006's `Mission Slots:` line reads `[0/6]` — the first fed posting with zero slots filled,
  further confirming the bracket is a live fill count.
- 006 is the first fed posting with a title line ("Cursed Feeding Ground") above `Mission
  Type:`, and the first with no `Hosts:`/`Host:` line at all. Neither is a table matter; a
  mission's own title would be a `domain/entities.ts` question if it's ever wanted, not
  something this agent can act on.
- 006 labels `Mission Type:` as **"Curses"** — a faction name, not a job-type word. Not added
  to `mission.type` (would misfire the moment a sorcerer mission rolled it); read instead as
  this feed's strongest `mission.faction: curses` evidence. See `patterns.md`, *Mission type*
  and *Faction*.

## Questions for Dan
(none — this proposal is pure content, generalised under the mechanism Dan already approved
1 Dec 2026 when he said "soft gate it." Nothing here needs a new decision from him, only
approval of the entries themselves.)
