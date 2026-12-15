# NEXT_PHASE — where to pick up

> Maintained per CLAUDE.md. When a feature ships, move it to HANDOFF.md
> "What works now" and delete it here. Older dated entries live in
> `docs/NEXT_PHASE_HISTORY.md` — history, not instructions.

## Where we are (2026-12-14 — per-class set choices + fewest pieces BUILT, live, awaiting Diego's read of the numbers)

Both of his asks are live (servers rebooted, 352 / 0 guardrails, page checked at desktop + 375 px, 0 console errors,
no write to his files): set ratings + "Keep a full set" per class (DIEGO_RULES §11), and the engine now keeps the
**fewest pieces that still meet every build's goal** (`minPieceSolve()` + drop pass in `armorDeclutter()`).

### How "minimum" is decided (the reasoning he asked to see)
1. A **build** = one exotic × one set rated for that exotic's class (or a watched / stand-in build).
2. Its **goal**: reach its stat floor (★ 150, others 110, on the favorite stats). If no combination of owned pieces
   can, the goal is "within **close-enough points** (default 10) of the best combination this vault can make".
3. Among every combination that meets the goal, the build takes the one needing the **fewest pieces nobody else
   keeps** (pieces a protected set keeps anyway count as free). Ties: smaller shortfall, then higher stats, then the
   sticky copy (in a loadout / tagged / locked).
4. All builds are re-solved against each other until nothing changes, then a **drop pass** tries to do without
   each kept piece — it goes only if every build using it still meets its goal with pieces that stay kept anyway.
5. Proof (scratch harness, his real vault): 1,153 builds, **0** above their goal, **0** kept pieces removable.
   vs the old engine: 228 of 741 Warlock builds got BETTER stats, 9 got worse by ≤ 5 points, none beyond the goal.

### Numbers on his vault (Warlock legendaries kept; offline harness, same engine)
| Scenario | Kept |
|---|---|
| Old engine (max per build) | 298 |
| New, close-enough 0 / 10 / 20 | 288 / 280 / 270 |
| New, no "Keep a full set" ticks, close-enough 10 / 20 | 232 / 205 |
| New, "full set" only on the original 3 sets | 247 |
| New, only ★ exotics building, no ticks | 166 |
Live after reboot (incl. exotics): Warlock 313 kept (was 331), Titan 63 (71), Hunter 104 (108).
**What drives the count is the requirements, not the solver:** 22 sets rated 4-piece for Warlock × every exotic, the
"Keep a full set" box on 21 sets (it keeps one piece per ARCHETYPE per slot), and the 27 non-★ tuned exotics
(≈ 70 pieces nobody ★ needs). 150 in BOTH favorite stats is impossible on drop stats (max 30 + 25 per piece), so ★
builds never reach the floor and always aim at "close to the best".

### Edge cases (decided 2026-12-14, each covered by a guardrail or the harness run)
| Case | Decision |
|---|---|
| Old armor-ratings.json (strings) | Read as "same on every class" — verdicts unchanged until he splits a set. |
| All three classes set the same again | Stored back as one string. |
| "All classes" click on a split set | Confirm box spells out the per-class values first; never silent. |
| Old page open in another tab (no class in the click) | Server refuses for split sets: "reload the page". |
| Import / export | Carries the per-class form; Import still confirms. |
| "Keep a full set" ticked on some classes only | Protects only those classes; row shows "(now: Hunter, Titan)". |
| Set Don't care on Warlock, 4pc on Titan | Warlock pieces judged on stats only (junk unless a build uses them; DIM loadout / favorite / last-in-slot → review); Titan unchanged. Verified: Atheon Warlock 31 keep → 1. |
| Build with no stat minimum | Keeps the old best-per-slot pick, nudged to kept pieces (no "good enough" line exists). |
| Floor reachable | Floor itself is "good enough"; close-enough doesn't apply. |
| Identical twins | The sticky copy (loadout / tag / lock / upgraded / id) is kept, so it never flip-flops. |
| Titan / Hunter still have no ★ exotic | Unchanged: stand-ins only keep, nothing junked there. His Titan tuning (favs) is used by the stand-ins. |

### Open for Diego
1. Pick the close-enough number (default 10) — or leave it.
2. ~~"Keep a full set" on 21 sets~~ — DECIDED 2026-12-14, Diego: *"Continue keeping a full set."* Leave all 21 ticked.
3. Star a Titan exotic when he wants Titan judged (today Titan only keeps).

## Where we are (2026-12-13, night — Bungie playlist names on armor sets BUILT)

Diego said yes to the armor offer: set rows now show a grey "Bungie lists: …" line under his curated label
(HANDOFF "Set drop locations", DIEGO_RULES §10). 343 / 0 guardrails, headless Edge at 1440 + 390 px, 0 errors.
Nothing new is pending from it. Open items below, renumbered.

## Earlier (2026-12-13, late — weapon sources BUILT; see HANDOFF "Weapon sources")

Weapon Watch / Perk Finder now take each weapon's loot, source and perks from Bungie's own data
(`weapon-sources.js`, DIEGO_RULES §10). Tested: 333 / 0 guardrails (25 new source checks incl. live GotD),
headless Edge on /weapons (GotD + typo search, Iron Banner, Trials typo, strand, Ghost Primus note, 1440 + 390 px,
0 console errors, 0 writes) and /perks Farmable.
Open:
1. ~~Armor playlist names~~ — BUILT 2026-12-13 (he said yes).
2. 7 of his watches track perks only older copies roll (shown in the card). His call whether to untrack.
3. His Chrome still has to answer the one-time "browser vs PC ratings" box, if they differ.
4. Hunter / Titan ★: stand-ins cover them until he stars exotics there.
5. DIM junk tag vs protected set: BLOCKED: awaiting Diego (DIEGO_RULES §9.2).

## Design (2026-12-13) — batch 2 read; set controls + stand-in exotics

Batch 2 (22 answers): 15 agree, 7 disagree, all "The set bonus matters to me" — 4 Hunter Atheon's
Memory pieces of other archetypes, 2 Hunter Luminopotent chests (one DIM-junk-tagged), 1 Warlock
Thunderhead chest (rated Ignore). Diego, verbatim:
- *"there's a section of the webpage where I select which armor I want to keep 2 pieces, 4 pieces
  (we're missing one where I say that I don't care for that set). We could have a check box that
  says "keep this set for all classes" - any other suggestion?"*
- *"is the tool able to track which exotics I use most and base off of that until I make a decision
  on the other classes?"*
- *"Yes, build it. But I'm afraid you're not taking in consideration the off ways the tool will
  work."* → every case below is decided up front and covered by a test or a scripted run.

### Design + edge cases (decided 2026-12-13)
**A. Set ratings move to the PC (`armor-ratings.json`, gitignored).**
| Case | Decision |
|---|---|
| File missing at startup | Created from the copy in `armor-review.json` (his Chrome sent it). |
| Browser copy differs from the PC copy | One-time banner on Armor Vault: use this browser's / keep the PC's. Never silent. |
| Browser with EMPTY storage (phone, new profile) | Never uploads; just reads the PC copy. |
| Two tabs open | Each click writes ONE set (patch), not the whole map, so tabs don't overwrite each other. |
| Old page still open (sends `ratings` in the body) | Server ignores body ratings once the file exists — preview, review and Apply all use the PC copy, so what he previews is what Apply does. |
| Import ratings button | Kept; it replaces the PC copy (with confirm). Export includes protect flags. |
| Corrupt/blank file | `saveJsonSafe` .bak + refuses to blank; load falls back to .bak. |
**B. "Don't care" replaces Ignore.** Ignore was treated as "leave alone" (same as Undecided).
| Case | Decision |
|---|---|
| His 23 existing Ignore sets | Become **Undecided** — engine verdicts identical. He re-picks Don't care himself. |
| Don't care piece no build uses | Junk, with the usual nets (DIM loadout / favorite tag / last legendary in slot → review). |
| Don't care piece a build uses for its stats | Keep. |
| Don't care on a class with no judging (no ★, see C) | Left alone, never junk. |
| Don't care + protected | Protected copies kept; the rest judged as Don't care. |
| A watched build that names the set | The build wins (keeps what it picks). |
**C. "Keep a full set on every class" checkbox** (replaces the hard-coded list; seeded ticked for
Atheon's Memory, Swordmaster, Sage Protector). Keeps the best piece **per slot per archetype**.
| Case | Decision |
|---|---|
| Exact duplicates (same slot + archetype) | Best kept (tier, drop total, in a loadout, upgraded, then id so it never flip-flops); rest judged normally. |
| Low-tier piece is the only one of its archetype | Kept (it is the only copy of that archetype). |
| Piece HE junk-tagged in DIM | His tag still wins (DIEGO_RULES §4). Not changed — the 2026-08-23 bulk tags are still his open question. |
| Armor 2.0 piece of a protected set | Still junk (legacy rule). |
| Class with no ★ exotic | Protection still applies. |
| Set unrated / Undecided / Don't care | Protection applies regardless of rating. |
**D. Stand-in exotics for a class with NO ★ exotic** (today Hunter and Titan).
| Case | Decision |
|---|---|
| Source of "use" | DIM loadouts (count) + an equip log from now on (5-min samples while Destiny runs and a character is in an activity). Score = loadouts × 60 + minutes. Top 3 per class. |
| Stats a stand-in aims for | The stat priorities + minimums he set in that DIM loadout (Loadout Optimizer). Up to 3 loadouts per exotic. A loadout with no stat settings is skipped; his own exotic tuning is used if set. |
| Exotic used but no stats known anywhere | Not a stand-in (listed as "used, no stats — tune it"). |
| Exotic in loadouts but no longer owned | Ignored. |
| What stand-ins may do | **Only keep.** On a class with no ★ exotic no legendary is junked by the engine (his own DIM junk tags and Armor 2.0 still are). Their extra exotic copies are left alone. |
| He stars ANY exotic of that class | That class is his: stand-ins stop and normal judging (junk included) starts. Warned in the exotics panel. |
| AFK in orbit with Destiny open | NOT counted (orbit and character select are skipped); AFK inside an activity still counts. |
| PC asleep / Bungie down / DIM down | No sample / last good loadouts kept. |
| Classes with ★ exotics (Warlock) | Unchanged. |
**E. Keep / junk counts on each set row**, per class, from the server preview; refreshed after each click.

## Where we were (2026-11-27, latest — batch 1 read, rules 1-4 built; next: his batch 2)

He answered batch 1 and confirmed four rules, which are built and live (details under "Batch 1 read"
below). Next: wait for batch 2, then read its answers, the "Engine changed its mind" cards first.
Hunter / Titan scope waits on him.

## Earlier the same day (Armor Review page shipped)

Diego can't describe the armor rules he wants (*"I'm limited to expressing how I want it to work"*),
so `/review` now shows him the engine's real verdicts and records agree / disagree + why. Shipped,
live, tested (HANDOFF "Armor Review"). **No answers yet** — the test answers were removed and
`armor-review.json` holds only the new-drop snapshot (902 ids).

**Next — once he has done a batch or two (do NOT start before there are answers):**
1. Read `armor-review.json`. Re-run `armorDeclutter()` with its saved `ratings` to see what he saw.
2. Group the disagreements by pattern: which `want`, which chips, which exotic, set, slot, tier and
   archetype keep recurring. Look for one rule that explains a cluster, not a fix per piece.
3. Say each candidate rule back to him in ONE plain sentence and get a yes before changing the
   engine (DIEGO_RULES §9). Then change `armorDeclutter()`, re-run against his answers, and report
   how many disagreements the new rule now agrees with — and that none of his agreements flipped.
4. Pieces whose verdict changed come back to him automatically as "Engine changed its mind" cards.

### Batch 1 read (2026-11-27): 37 answers, 22 agree, 4 skip, 9 disagree, plus 2 notes on agrees

He agreed with every "Kept from junk: in a DIM loadout" card. His disagreements, verbatim:
- Techsec Cloak: *"Calculate score based on base stats only"* / *"are we scoring based on base
  stats without upgrades?"*. **Confirmed in code:** `fetchArmor()` subtracts only
  `enhancements|tuning` plugs that carry `inv`, so masterwork (+5 ×3 = +15) and Balanced Tuning
  (+1 ×3) stay in `it.s`. 285 of 878 tiered pieces carry them (+3: 96, +15: 120, +18: 59), so an
  upgraded 90 beats an untouched 75 that has the same drop. Hezen Lords Cuirass: *"if it's scoring
  higher because of upgrades, then it's going to fail and not compare pieces fairly."*
- Prime Zealot Strides (Atheon's Memory): *"Vault of Glass armor set is one of the most powerful in
  game, always keep at least a complete set and track better drops"*. Swordmaster's Grips: *"keep a
  complete set of it"*. Sage Protector Cloak / Prime Zealot Gloves: chip "The set bonus matters to me".
- Collective Psyche Cover: *"This set bonus benefits only solar and strand builds. Geomag exotic armor
  wouldn't be used. For solar and strand, grenade, super and melee stats are more interesting in this
  case. But this is not true for every solar or strand build."*
- Hezen Lords Cuirass: *"Are we judging only one exotic? ... why is it only judging dawn chorus?"*.
  Every build picks its own best piece per set, but the reason names only the FIRST build that
  claimed the winner (`winners` at the `if (!winners.has(wk))` line), so the message misleads.
- Disaster Corps Plate (Titan) and Ferropotent Mask (Hunter) out of scope: *"the stats look ok, I just
  need to tell you what to track in the hunter and titan"*.

Rules 1-4 confirmed ("yes to 1, 3 and 4", "2- keep a set per class") and **BUILT the same day**
(HANDOFF "Armor engine rules learned from review batch 1", DIEGO_RULES §9.1).
Still open:
- **Hunter / Titan scope: BLOCKED: awaiting Diego.** He will say what to track; starring a tuned
  Hunter / Titan exotic already brings that class in.
- More protected sets or element-limited sets: add to `PROTECTED_SETS` / `SET_ELEMENTS` when he names them.
- Next batch: the changed pieces come back as "Engine changed its mind" cards. Read his answers
  to those first.

Open question to watch for: if most disagreements land on **out-of-scope** pieces (unrated sets,
Hunter / Titan with no ★ exotic), the issue is scope, not scoring — raise that with him first.

## Where we are (2026-11-27 — full diagnosis + docs checked against the code)

**Health, checked live:** both servers answer (3000 + 8787), launchers + watchdog running, the three
login items exist, DIM self-check healthy (1158 tags), Bungie login valid.

**Found and fixed today:**
- **The PC was running older code than GitHub.** Merged PRs #2 (junk staging waits for you) and #3
  (docs) had never reached the local copy. Pulled, rebooted, both ports confirmed;
  `tests/guardrails.js` 266 passed / 0 failed on the new code. The junk-staging fix is now live.
- **The docs had drifted from the code.** Corrected in HANDOFF: the old junk-staging description
  ("re-tops-up as Diego dismantles") is marked superseded; armor spec step 5 is only half built
  (reuse bias yes, `armor-keeps.json` stickiness no — earlier notes said "step 5 done"); the DIM
  self-check schedule is described as the code runs it; seven undocumented files added to the files
  table. This file was 1,010 lines, ~950 of them shipped history with stale "do next" lines; that
  history moved, unchanged, to `docs/NEXT_PHASE_HISTORY.md`, and every open item below was checked
  against the code first.

**Not code faults:**
- **The e-ink panel has been silent since ~2026-09-07.** Its last poll reported `bat=2.81` V (it
  slid from 3.65 V to the cutoff). Nothing has polled `/api/display` since. Fix: charge it over USB-C.
- `fetch failed` lines around 08:20-09:00 most mornings are the PC waking before the network is up;
  each recovered on the next pass. The 2026-11-24 16:00 `<!DOCTYPE` errors were Bungie maintenance.
- The third `node.exe` is `pc_remote\windows-agent\pc-remote-agent.js`, a separate project.

Shipped 2026-08-28/29 and written up in HANDOFF + DIEGO_RULES: Apply button on a cold load; armor
reads live DIM tags; one page shell and one skin; DIM 401 recovery + automatic self-repair; junk
staging in batches; the local-vs-cloud working model (`guardrails.js --where`).

---
## What is actually open

Ordered: blocked-on-Diego first, then his requests, then suggestions. Each one checked absent from
the code on 2026-11-27.

### Blocked on Diego
1. **`auto-manage.json` has `enabled: true`** and the weapons Auto-Manager writes live most evenings
   (e.g. 2026-11-26 18:19: junk 3, staged 10), against his standing rule that it stays off
   (DIEGO_RULES §3). **BLOCKED: awaiting Diego** — keep it on, or turn it off?
2. **The 2026-08-23 junk tags are still in DIM.** The app now shields sole exotics and in-loadout
   pieces from them; clearing them in DIM is his call. **BLOCKED: awaiting Diego.**
3. **Armor Apply has never been pressed.** It is his button (CLAUDE.md rule 3); nothing to build.
4. **2026-07-16: he ticked "Something else" in the scoring-fix picker without saying what.**
   **BLOCKED: awaiting Diego** — ask him.

### In progress
- **Armor engine matches his vision** — via the Armor Review page (see "Where we are, later" above).
  Waiting on his answers.

### Diego's requests, not started
5. **Armor declutter spec §9, the rest** (`docs/ARMOR_DECLUTTER_SPEC.md`): `armor-keeps.json`
   stickiness (the unbuilt half of step 5), (6) the full farming report, (7) the `rearrange` alert
   kind, (8) deleting the niche key from `compute()` — last. Awaiting his go-ahead.
6. **Native Android app for the Pixel 3** — HANDOFF's vision calls it the "NEXT BIG TASK"; the
   phone uses the `/display` browser page meanwhile. No code exists.
7. **Director / featured-activity weapon tracking** (2026-07-06): notify + a page when watched
   weapons are featured loot in rotating activities (light.gg's "The Director" as reference). Needs
   API research first (milestones / vendor featured flags). Design notes in the history file.
8. **Localisation, pt-BR first** (2026-07-05): pull manifest and Clarity text in the chosen locale,
   translate only our own UI strings. Full spec in the history file. No code exists.
9. **Host on the ColaAI v3 server (Cybrancee)** (asked 2026-07-09): assessment delivered, his
   decisions never recorded. Conflicts with the 2026-08-29 rule "the app runs locally" — confirm
   with him whether this is still wanted.
10. **BrayTech-style rails** (2026-07-04): Weapon Vault has a filter rail (element/ammo/rarity
    quick filters + perk combo); the power/currency rail was never built.

### Suggestions, never committed to (surface, don't build)
- AND mode for the Artifacts page filter (its chips are OR).
- God-roll alert gate (75% / 3 matches / 4 criteria) configurable on `/settings`.
- A "currently obtainable only" filter for Perk Finder's Farmable list.
- Separate PvP scoring thresholds; role-weighted combo scoring.
- Display polish: the "Updated Xs ago" chip can cover Vault Verdict's export bar on a phone;
  `builds.html` modal `h2` is 16px against 14px elsewhere. The tab strip is near capacity at
  ten tabs.
