# DIEGO_RULES.md — every rule & request Diego has given, in one place

> **Purpose (Diego, 2026-07-17):** "I think you don't have a file where everything I
> requested in the past was kept for your reference." This is that file. Every agent
> MUST read it before changing scoring, tagging, or UI behavior, and MUST add new
> Diego rulings here the moment he states them (with date + verbatim quote when
> available). Recovered 2026-07-17 from: code comments, docs/HANDOFF.md,
> docs/NEXT_PHASE.md, git history, and agent memory. Anything Diego said that was
> never written into one of those places is lost — if a rule seems missing, ASK HIM
> and record the answer here.

## 1. How to work with Diego (process)

- Diego is a **non-programmer**. Claude writes/tests/pushes all code; Diego runs
  commands locally and handles browser/game/device. Plain steps, working code.
- **Never remove or regress an existing feature without explicit authorization.**
  If a feature went missing, restoring it is the top priority. (CLAUDE.md)
- **Test before push** — real server, real endpoints, real browser, live Bungie API.
- **Reboot Diego's servers YOURSELF, and always edit the local copy on his PC**
  (2026-08-29, verbatim): *"YOU SHOULD ALWAYS USE THE LOCAL COPY IN MY COMPUTER TO MAKE
  CHANGES SO EVERYTHING IS ALWAYS UPTODATE AND YOU CONTROL REBOOTS AS WELL, NO
  INTERVENTION FROM ME NEEDED."* **REVERSES the 2026-07-12 never-restart-from-the-shell
  rule.** Full procedure in §4g rule 22.
- **Never (re-)enable the Auto-Manager without Diego's explicit go** (2026-07-12:
  agent re-enabled it mid-game → mass-retag incident, ~94 junk tags + 57 stages).
  It stays `enabled:false` until he says otherwise.
- Keep `docs/HANDOFF.md` + `docs/NEXT_PHASE.md` current every session; and keep
  THIS file current whenever Diego states a rule.

## 2. Scoring (weapons)

- **ONE SCORE — the actual roll** (2026-07-09, verbatim): *"I never care about the
  weapon's potential, the only score that's important is the actual roll."* The
  pool-based potential % is dead; every page and the Auto-Manager must show the
  same per-copy number (`w.rollScore`, computed once in `fetchWeapons`).
- **Unwatched weapons** score by ★-favorite coverage, **grade-normalized**
  (2026-07-09 "mass fake favorites" fix): each trait column contributes its best
  favorited perk's weight (1★=1 · 2★=1.5 · 3★=2), ÷ 4. 100% needs 3★ in BOTH columns.
- **Tracked-perk union** (2026-07-16, verbatim): *"app is not considering the
  tracked perks to score unwatched weapons"* → every perk tracked on ANY watched
  weapon counts as ≥2★ when scoring unwatched weapons (capped at 2★ so tracking
  alone can never mass-keep/favorite).
- **Best-of-both for watched weapons** (2026-07-16, Diego picked it): a watched
  copy scores max(tracked-perk match %, ★-favorite score). Guardrail: auto-favorite
  still requires the RAW tracked match ≥ fav bar.
- **God-roll bar** (Diego's chosen numbers): 75% match, ≥3 criteria matched, ≥4
  selected (`GOD_MIN_PCT/MATCHES/SELECTED`).
- **Auto-favorite gate** (2026-07-12 OK'd): watched weapons need ≥3 tracked
  criteria before the app may auto-favorite.
- **Combo floor:** a roll completing a saved Perk Finder combo never scores below
  `thr.comboFloor` (default 80 — kept, never auto-favorited on the combo alone).
- **PVE/PVP:** (2026-07-09, verbatim) *"what's not PVP is considered PVE."*
- Thresholds (defaults Diego runs): unwatchedJunk 60 · watchedJunk 75 · keep 80 ·
  fav 90 · comboFloor 80.

## 3. Auto-Manager (tagging & staging)

- **Legendaries only** — exotics never touched (2026-07-06).
- **Per weapon: keep ALL favorites + exactly ONE keep** (highest ≥80, only if no
  keep exists); junk the other duplicates. Never replace an existing keep; never
  re-tag Diego's manual junk; never junk a keep/favorite; never touch
  locked/equipped/postmaster copies (2026-07-06).
- **Last-copy guarantee:** the app never removes a weapon's last copy; forced
  last-copy keeps get a DIM note **"best copy"** (2026-07-12, Diego's audit answer
  #1 verbatim: "keep as KEEP and add note as best copy").
- **Manual favorites are sacred (pink); app favorites are green** and re-earn their
  tag every pass.
- **Junk staging:** stage 5 junk weapons per slot (Kinetic/Energy/Power) on a
  character for manual dismantling (2026-07-12: 5, not 3). **Armor is staged too
  but NEVER auto-tagged** (2026-07-12: staging only).
- Safety caps: ≤25 junk tags/run, ≤20 moves/run. A history of every tag change
  (manual/auto/dim/revert) must exist — (2026-07-12 verbatim): *"create a history
  system of manual and auto tags that I can go back and check."*
  `POST /api/auto/revert {at}` undoes a run.
- **Cadence** (2026-07-12 "save API calls"): 60s safe/orbit · 15s in-activity
  (to catch it ending) · 120s game closed. Diego wants to SEE detection working —
  activity name in the banner chip.

## 4. Armor (2026-07-12 rules — commit a6320bd)

> **`docs/ARMOR_ENGINE_VISION.md` is the loyal, verbatim-only record of everything Diego
> has stated the armor-vault/build-crafting engine to be** — his words, in order, with
> zero interpretation mixed in (created 2026-07-26 at his ask, after he felt the
> interpretive summaries below were drifting from what he actually said). Read that file
> first for the raw vision; the bullets below are this file's usual interpreted-summary
> style layered on top of it.

- **3 ordered exotic favorite stats** per exotic, weighted 3/2/1 sum, math shown on
  the card.
- **Armor 2.0 legacy = junk always.**
- **Sub-T5 keepers stay keep** — info note only, never downgraded.
- **Armor is never AUTO-tagged** — no timer, no Auto-Manager pass, nothing background ever writes
  an armor tag or lock. (2026-08-15 Diego added a **manual** Apply button to the declutter preview
  that does write tags + lock state on his explicit press — see §4b rule 8. "Never automatic"
  survives; "never written at all" does not.)
- Armor auto-tagging is the next wanted feature but **must be specced with Diego
  first** (NEXT_PHASE).

- **CORE PURPOSE RE-STATED (2026-07-25, verbatim — the current niche-based engine
  does NOT match this and needs redesign):** *"there's nothing taking into
  consideration maximizing stats for build crafting and in my specs originally,
  this was a great influence, the main purpose of the tool. It consider the
  exotic armors, then tries to maximize stats with the set bonuses while trying
  to keep a minimum of pieces in the vault. So for TechSec armor set, it would
  try to keep the minimum number of pieces that gives max stats for the exotic
  armor pieces. It would try to do the same with other set bonuses."* Reading:
  builds are **anchored on exotics** (one per class, one slot each); for every
  slot an exotic doesn't fill, the tool should pick the **legendary in a given
  set that maximizes the exotic's favorite stat(s)** (reusing the existing
  favorite-stat weighting), while also completing that set's bonus — and the
  vault should keep the **minimum piece count** that covers every viable
  exotic/set pairing, not one piece per every distinct archetype×tertiary
  **niche** regardless of whether that niche is useful for any real build. This
  is the gap: today's engine's tertiary-stat split makes almost every piece its
  own unique niche, so **nothing meaningfully gets junked within a set** — see
  NEXT_PHASE for the real TechSec/Warlock proof (13 pieces kept across 4 slots,
  zero junked, including a Tier-3 piece nothing ever compared it against).
  Model **not yet confirmed built** — spec in progress, see NEXT_PHASE.
- **Sets don't compete (2026-07-25, verbatim, correcting my first attempt):** *"We're not
  decided who's the winner based on set bonus higher stats. Each set bonus is different in
  build crafting. If I say maximize stats, it means that for every exotic, you have to
  keep the best armor pieces in all sets chosen that maximize stats."* For a given exotic,
  every set Diego has RATED (4pc or 2pc — his answer to "which sets": *"those that I have
  rated"*) is evaluated **independently** and keeps its own single best piece per open
  slot; sets are never ranked against each other to pick one "winner." Full final model
  in NEXT_PHASE.md — this is the corrected, current spec, supersedes any earlier draft.
- **Set selection lives on the BUILD, not a separate rating panel (2026-07-26, verbatim):**
  *"Once the builds are created and set bonuses are selected, the app curates the best
  armor pieces to keep in the vault taking into consideration max stats for builds that
  use the same set bonus while trying to maintain unecessary armor in the vault. It's an
  optimization tool to keep the good builds while maintaining the vault decluttered."*
  This refines rule 4's "sets Diego has rated" data source: the input is now the set(s)
  picked directly on each exotic's build(s) in `/builds` (multi-select, shipped
  2026-07-26 — see HANDOFF), not the separate `vv-ratings` panel in Vault Verdict (that
  panel is client-side/per-browser only anyway, never reached the server). The vault
  declutter/keep-junk engine itself (compute() in vault-verdict.js) is **not yet wired to
  this** — still a read-only preview to build next, per the hard rule below.
- **Multi-set UI behavior (2026-07-26, AskUserQuestion, Diego picked):** "Show all as
  separate options, no auto-pick" — when a build has several sets selected, compute and
  display a champion set + suggestions for EACH one side by side; never auto-pick a
  "winner" set for the build. Matches rule 4's "sets don't compete."
- **Never wire a big armor-vault behavior change live without a preview** (CLAUDE.md hard
  rule, reaffirmed here because armor junk/keep changes are high-blast-radius): the
  build-driven declutter engine must be shown to Diego and confirmed before any real
  junk-tagging goes live.

### 4b. Armor declutter engine — the five 2026-08-15 rulings (`docs/ARMOR_DECLUTTER_SPEC.md`)

Diego wrote `docs/ARMOR_DECLUTTER_SPEC.md` himself on 2026-08-15. **That spec supersedes
NEXT_PHASE's FINAL MODEL wherever they disagree.** The five rulings it adds:

1. **Stat floor — builds stop at "good enough", not "maximum"** (verbatim): *"150 is a good
   start, but add an option to adjust that."* A duplicate piece must move a build toward its
   floor to earn a vault slot; once a build's `minDeficit` hits 0, stop adding pieces for it.
2. **Not a global optimization** (verbatim): *"the app should look in the vault and make
   decisions based on what exists in the vault and user choices, not a global decision."*
   The solve runs **per class, per exotic**, incrementally — never one global solve.
3. **Exotics are triage targets too** (verbatim): *"if we don't have an exotic piece with the
   best stats, I'll keep farming for a better one. App should guide for that."* The engine
   owes him a farming report, and chasing an unreachable floor must never keep extra pieces.
4. **Suggestions, never auto-applied.** When solving a new exotic reveals a better arrangement
   for an already-solved one, it surfaces as a dismissible `rearrange` alert in the existing
   builds-alerts feed — the app never rewrites his keeps by itself.
5. **Floor storage** (verbatim): *"Global default in Settings + per-exotic override on the
   exotic's card."* → `thr.statFloor` (default 150) in `auto-manage.json`, plus a per-exotic
   `floor` in `exotics.json` (null = inherit the global).

Also standing and unchanged from 2026-07-25/26: sets never compete · every set selected on a
build is solved independently · `watch:true` builds only · a 4pc bonus must be filled by 4 real
same-set pieces · the niche engine is **replaced**, not layered.

Two more the same day, while the preview was being built:

6. **Favorite exotics, max 7** (verbatim): *"there should actually be an option to tag certain
   exotics as favorites, so they are prioritized. Up to 7 exotics."* Stored as `fav:true` in
   `exotics.json`, hard-capped at 7 on both client and server.
   **What "prioritized" means — asked directly, answered verbatim:** *"favorites are set at the
   floor, the other exotics just help decision with uneeded dupes."* So: only ★ favorites run the
   floor-aimed solve and decide which **legendaries** are kept. A non-favorite tuned exotic still
   keeps its own best copy and junks its weaker duplicates — that's its whole job — but protects
   no legendaries. **Safety default:** with nothing starred, every tuned exotic drives keeps, so a
   fresh install can never junk the vault. A class with no ★ favorite is out of scope entirely.
7. **Don't print the per-exotic armor combinations** (verbatim): *"also no need to show per exotic
   armor combinations, this is long in the page an unnecessary"* — the preview's Keeps section is a
   flat list of the pieces to keep, NOT an exotic → set → slot tree. The tree was thousands of rows.
8. **⚠ REVERSES A HARD RULE — the engine should ACT on its verdicts** (2026-08-15, verbatim):
   *"keep should be locked in-game, junk should get item unlocked for dismantelling in-game"* and
   *"it should also sync with DIM"*. This directly contradicts §4's standing **"Armor is NEVER
   auto-tagged — verdicts and junk-staging only"** and his OWN spec's §7 ("This ships as a
   read-only preview and does not touch DIM tags until Diego explicitly says so"). Read: he is now
   explicitly saying so. **BUT** — this must never become automatic. The 2026-07-12 mass-retag
   incident is why armor writes were banned in the first place, and *unlocking* armor is the one
   action that makes accidental in-game dismantling possible. **Asked directly, Diego chose
   "Full apply: lock keeps + unlock junk" behind one confirm, and "Full undo, like the weapons
   Auto-Manager."** Shipped that way (see HANDOFF). Standing constraints that did NOT change:
   it is **never automatic** (only the Apply button, after a dry-run diff and a confirm), the
   **Auto-Manager stays `enabled:false`**, and equipped pieces / his own `favorite` tags /
   `review` / out-of-scope pieces are never touched.


### 4c. The Armor 2.0 rule does NOT junk irreplaceable exotics (2026-08-25)

9. **"Armor 2.0 legacy — junk always" (2026-07-12) applies to LEGENDARIES.** Diego reported the
   declutter junking armor he needed. Cause: that rule ran as a blanket pre-pass on every item.
   He owns **zero** Armor 2.0 legendaries, so it fired on nothing but exotics — 54 of them,
   including 5 of his 7 ★ favourites and 13 pieces that were his ONLY copy of that exotic
   (Speaker’s Sight, Cenotaph Mask, Eye of Another World, Karnstein Armlets, Aeon Swift,
   Gwisin Vest, Mask of Bakris, Oathkeeper, Radiant Dance Machines, The Dragon’s Shadow).
   That is the exact opposite of ruling 3 (exotics are farming targets).

   **Asked how the rule should apply to exotics, Diego chose:** *"Junk a 2.0 exotic only if you
   own a 3.0 copy — the rule keeps working, but a 2.0 exotic survives until a 3.0 version of
   that same exotic exists in your vault."*

   Implemented in `armorDeclutter()`’s pre-pass (`vault-verdict.js` ~1750): a legendary with
   `t === 0` is still junked verbatim by the 2026-07-12 rule; an **exotic** with `t === 0` is
   junked only when `modernExotic` holds a `cls|name` match with `t > 0`. With no 3.0 copy it
   stays in scope and the normal exotic pass judges it — so a second 2.0 copy can still be
   junked as a duplicate, which is fine: he keeps one.
10. **Gear you are wearing is never presented as junk (2026-08-25).** `applyArmorDeclutter()`
    already skipped equipped pieces, but the PREVIEW still listed 2 of them under Junk, which
    is exactly the kind of thing that makes Diego distrust the list. A final sweep at the end of
    `armorDeclutter()` turns any `junk` verdict on an equipped piece into `review` ("Kept from
    junk: you have it equipped."). Done as a sweep, not per-branch, so it catches every path
    into a junk verdict including exotic duplicates.

### 4d. Reuse bias and the non-★ floor (2026-08-27)

11. **A non-★ exotic still builds — it is not ignored.** This CORRECTS the 2026-08-15 reading of
    *"the other exotics just help decision with uneeded dupes"*, which had been implemented as "no
    solve, protects no legendaries". Diego’s full description on 2026-08-27: a non-starred exotic
    *"will try to maximize using the armor pieces that are already kept based on the starred ones,
    and if there’s another legendary piece that can make a better build it may select, but that’s
    not priority."* Implemented as: solve it against the ALREADY-KEPT pieces only, and re-solve
    against the wider vault only when that closes the floor gap (`wide.deficit < champ.deficit`).

12. **Non-★ exotics aim at a lower floor.** *"for non starred exotics the floor is between
    100-120 for the desired stats."* New setting `thr.statFloorUnstarred`, default **110**,
    editable in /settings next to the ★ floor. ★ favourites still aim at `thr.statFloor` (150).

13. **Reuse bias (spec §9 step 5).** *"it will try to use the pieces that are already used in other
    builds, but higher stats overrides that."* `applyReuseBias()` runs AFTER each solve and swaps in
    an already-kept piece wherever the swap does not increase the build’s floor deficit.
    **Do not re-gate this on `deficit === 0`** — measured on Diego’s vault 2026-08-27, 0 of 252
    starred builds reach 150, so that gate made the whole feature dead code.

14. **Every rated set must still be able to field a full 4pc with the exotic.** Verified after each
    change: for all rated sets × all ★ exotics, the count of set slots where Diego OWNS a piece but
    the engine kept none must be **0**. Sets he cannot complete are a farming problem, not a
    declutter one.

### 4e. Look at the actual page (2026-08-29)

15. **The Apply button must be visible on a cold page load.** It shipped as `hidden` until a
    preview had been run, INSIDE a `<details>` that was collapsed by default — so opening the
    page showed no Apply button at all. Now: `#dcPanel` is `open`, and `#dcApply` renders
    visible-but-`disabled` with a title explaining that the preview comes first.

16. **One banner size on every page.** `banner.js` emits identical markup everywhere, but
    `#gbanner` sat inside each page’s own column and every page picks its own body max-width
    (measured 2026-08-29: Armor Vault 856px, Weapon Watch 1056, New Drops 1076, Builds 1136,
    Perk Finder 1156, Weapon Vault full-window). The banner inherited that and changed size as
    Diego moved between pages. Fixed in `theme.css`: `#gbanner` breaks out of the column
    (`width:100vw` + negative margins, `html{overflow-x:clip}` so it adds no scrollbar) and
    `.gb` centres at a single `max-width:1160px`. Page content widths are unchanged.

17. **Verify in the real UI, not by script.** Every earlier test opened the declutter panel with
    `dcPanel.open = true` before clicking, which is exactly why the hidden Apply button and the
    collapsed panel were never noticed. Load the page cold and click what Diego would click.

### 4f. Armor reads LIVE DIM data (2026-08-29)

18. **Armor tags come from the DIM API, never from `dim-data.json`.** `fetchArmor()` used
    `dimOverlay()`, which parses a static export file that does not exist on Diego’s machine, while
    `fetchWeapons()` had always used the live API. Result: **555 of his armor pieces carried DIM
    tags (432 keep / 121 junk / 2 favourite) that the app never showed**, and 148 pieces sat in DIM
    loadouts the app scored as 0. Armor now calls `dimTagsFresh(e)` + `dimLoadoutCounts(e)`.

19. **Three declutter safety nets were silently dead** for as long as rule 18 was broken, because
    they all key off `it.tag` / `it.lo`: "You tagged it junk", "Kept from junk: you tagged it
    favorite", and the DIM-loadout rescue. Any claim that Diego has "0 review" pieces made before
    2026-08-29 was this bug, not his data.

20. **A DIM junk tag yields to the unrecoverable rescues.** His own junk tag still wins (§4), but it
    drops to `review` when the piece is in a DIM loadout, or is the only copy of that exotic. On the
    first live-DIM run this protected 12 exotics and 19 loadout pieces whose junk tags match the
    unexplained 2026-08-23 bulk tagging. `review` is never written by Apply, so this costs nothing.

21. **Last-exotic guarantee.** A final sweep in `armorDeclutter()` ensures no exotic ever has ALL
    its copies junked, whatever route the verdicts took. Rule 20 alone missed 4 exotics where he
    owns two copies and both carried a stale junk tag.

### 4g. The local copy and the reboots are yours (2026-08-29)

22. **Diego, verbatim:** *"YOU SHOULD ALWAYS USE THE LOCAL COPY IN MY COMPUTER TO MAKE CHANGES SO
    EVERYTHING IS ALWAYS UPTODATE AND YOU CONTROL REBOOTS AS WELL, NO INTERVENTION FROM ME
    NEEDED."*

    This reverses the 2026-07-12 rule that said never to restart from the agent shell. That rule
    existed because relaunched keep-alive windows came out visible in his session, he closed them,
    and the app died. Repeated reboots through the PowerShell tool on 2026-08-27/29 did not
    reproduce it — the servers came back detached and stayed up every time.

    - Edit the files in `C:\Users\diego\Desktop\cola_ai_v3\trmnl_display` **directly**. Never a copy, never a
      worktree, never a scratchpad version he would have to move into place.
    - After any **server-JS** change, reboot and verify before reporting:
      `cmd /c "C:\Users\diego\Desktop\cola_ai_v3\trmnl_display\REBOOT.cmd"`, wait ~30s, then confirm 8787
      and 3000 are LISTENING and answering 200. HTML / CSS / theme.css are served from disk and
      need no reboot.
    - **Never end a message with "double-click REBOOT.cmd" again.** He should never have to.
    - The PowerShell tool prints `ERROR: Input redirection is not supported` from the batch
      file trailing `timeout` command. Cosmetic — the reboot still succeeds; check the ports.

    **What did NOT change:** the Auto-Manager still stays `enabled:false` without his explicit go
    (§3), armor is still never auto-tagged (§4), and Apply is still his button to press.

### 4h. Always-on means always-on (2026-08-29)

23. **Never launch the servers as a child of the calling shell.** `REBOOT.cmd` used
    `start "" powershell -WindowStyle Hidden -File start-vault.ps1`. Two defects:
    (a) `start` allocates a **new console** before PowerShell runs, so a `conhost.exe` is created
    and lives as long as the launcher — that is the window stuck in Diego’s taskbar;
    (b) the launchers become descendants of whoever ran REBOOT.cmd, so they can be taken down
    with that process tree (a Windows job-object kill), which is how an agent reboot can leave
    his app dead.
    **Fix:** spawn through `Invoke-CimMethod Win32_Process Create` (created by WmiPrvSE, so
    outside the caller’s job) running `wscript.exe start-hidden.vbs`, a GUI-subsystem host that
    never gets a console. Verified 2026-08-29: 0 visible windows owned by any of our processes.

24. **A dead launcher must self-heal.** The keep-alive loops restart *node*, but nothing restarted
    a dead *launcher* — the Startup login item only fires at login, so a launcher lost mid-session
    stayed lost until the next PC reboot or a manual REBOOT.cmd. `watchdog.ps1` now checks ports
    3000 and 8787 every 60s (a real TCP connect, not a process-name check) and relaunches only the
    side that is down, detached and hidden, after two consecutive misses. Installed as its own
    hidden login item. **Verified by killing the vault server AND its launcher: recovered by itself
    in 90 seconds.** `watchdog.log` records every action.

25. **`timeout` cannot be used in a .cmd the agent runs.** It reads the console and dies with
    "Input redirection is not supported". REBOOT.cmd uses `ping -n 4 127.0.0.1 >nul` instead.
## 5. Perk lists & Perk Finder

- **No exotic perks / frames / non-trait plugs in perk lists** (2026-07-04 commit
  "drop exotic perks"; library keeps only manifest `pc==='frames'` trait plugs;
  **re-affirmed 2026-07-17** when the Rate-ungraded list wrongly included them —
  verbatim: "erroneously you included exotic perks and weapon frames and other
  unnecessary perks to the list, heavily inflating it").
- **Never drop info** in perk descriptions (2026-07-05): every per-stack %, PvP
  split, enhanced bonus kept; numbers verbatim.
- **Most popular perk first, everywhere perks are listed** (2026-07-05), with the
  recency-bias fix (2026-07-05, verbatim: "the older perks are very inflated
  compared to the newer ones").
- **Combo model = TWO SLOTS, column-aware** (2026-07-04 correction): a combo hits
  when a Slot-1 and Slot-2 perk land in DIFFERENT trait columns.
- 3-star favorite grading lives in Perk Finder and feeds the vault score.

## 6. UI / look & feel

- **BrayTech look everywhere** (2026-07-04 vision): shared `theme.css`, in-game
  nameplate banner on every page, self-hosted Arimo font.
- Weapon Vault: single-guardian BrayTech layout; equipped tile **1.7×** (Diego's
  confirmed proportion); character inventory 3×3 grid.
- Weapon Watch copies = **organized table** (2026-07-06, Diego picked Mockup B —
  "it's small, not organized" complaint).
- Cards must not move mid-tap (2026-07-05: hover-delay fix after "the card moved").
- Tag colors: Diego's manual favorites pink, app favorites green.
- Build Crafter: "take your time making this look good" (2026-07-13).
- **One page shell for the whole suite** (2026-08-28, verbatim): *"I need you to
  access the webpages and make them all consistent, banner size, positioning,
  right now every page behaves like an independent style and this is ugly."*
  Locked consequences: no page may set its own `body{max-width}` / `body{padding}`
  again — page width and gutters live ONLY in `theme.css` (`--page-max`,
  `--page-pad`), every page's content sits in `<main class="page">`, the banner is
  a full-bleed bar with the tabs on their own single-row strip, and `h1` / `.sub` /
  `.disp` are sized in `theme.css` only. A new page starts by copying that shell.
- **One source of truth for the skin** (2026-08-28, Diego: *"approved, proceed"* on the
  follow-up cleanup). A page may NOT declare its own `:root` palette, and may not restate
  anything `theme.css` already sets for a shared component (`.btn`, `.tab`, `.card`,
  `.panel`, `.chip`, `.pk`, `select`, `h1`, `h2`, `.sub`, `.disp`). Nine pages used to
  carry a dead copy of the palette; because `theme.css` loads last its values always won,
  so editing a page's `:root` did nothing — and `artifacts.html` referenced `--void`, which
  no file defined, so its Void filter chip rendered with no fill. One `:root`, in
  `theme.css`. `tests/guardrails.js` fails the build on a page-level `:root`, and on any
  `var(--x)` that nothing defines.
- **The TRMNL display is OFF LIMITS except its settings page** (2026-08-28, verbatim):
  *"I didn't ask to change the screen on the trmnl display, you can change the settings page,
  but not the terminal, it works well and I didn't ask you to change that."* An agent had
  restyled BOTH of the display server's web pages; the status page at `/` was reverted to its
  original markup the moment he said so. What is allowed: `/settings` (the content picker) on
  the shared `theme.css` shell. What is NOT: the status page at `/`, the phone `/display` page,
  and above all the e-ink render itself (`render.js` → SVG → 1-bit BMP → the panel). Do not
  touch the terminal's screen or its pages again without him asking, in those words, first.

- **DIM sync must never fail silently** (2026-08-29, from: *"check the sync with DIM, open DIM,
  check the API, figure out why it's not working."*). DIM answers **401 for five different
  reasons** (OriginMismatch, ApiKeyMismatch, UnknownProfileId, an expired/invalid JWT,
  WebAuthRequired) and every one of them leaves our cached token looking valid, because it has
  not reached its expiry. The server used to re-send that dead token every 30s forever while
  quietly serving stale tags; only a `/setup` re-login cleared it. Rules now: (a) a 401 drops
  the token and re-authenticates **once**, then backs off 10 minutes rather than hammering;
  (b) the `platformMembershipId` is reconciled against the token's own `profileIds`, because
  with cross-save our guess can be a profile DIM refuses; (c) a DIM failure says **"DIM sync
  error"** in the banner chip, not just a red dot; (d) `dim-doctor.js` ships and any error
  message that tells the user to run something must name a file that actually exists.

- **Troubleshooting is the app's job, not Diego's** (2026-08-29, verbatim: *"I want you to
  fully automate this troubleshooting so you can do without my intervention."*). Never ship a
  fix whose last step is "Diego runs a command". The server diagnoses itself (`dim-diagnose.js`,
  shared by the server and the CLI so they cannot drift), repairs what it safely can unattended
  (clear a rejected token, re-register a dead DIM app — old file kept as `.bak`), re-verifies by
  doing the real work, and shows the verdict on the Settings page. The ONLY acceptable "needs
  you" outcome is one no code can fix — his Bungie login lapsing — and it must say so in plain
  words, not as an error code. This generalises beyond DIM: any new failure mode gets a
  self-check and an automatic repair before it gets a troubleshooting instruction.
- **Work Diego cannot see is not done** (2026-08-29, from: *"I can't find DIM-DOCTOR.cmd why are
  you making so many mistakes?"*). He runs `main`. Four commits sat in an unmerged draft PR while
  the agent gave him instructions — "double-click REBOOT.cmd", "run DIM-DOCTOR.cmd" — that could
  not possibly work, because none of those files existed on his machine. Before telling him to do
  ANYTHING with a file, confirm the file is on `main`. His CLAUDE.md says to push to `origin main`
  when a piece of work is done; if a session is constrained to a branch instead, say so plainly
  and get the PR merged rather than describing the work as if it had shipped.

- **Junk staging is a BATCH, and it waits for him** (2026-08-29, verbatim): *"Auto manager keeps
  pushing junk to my character every other minute - it should push junk pieces once and wait until
  I deleted and then push new ones."* Two faults, both fixed: (a) it computed
  `need = junkStage - alreadyStaged` and so **topped the batch back up on every pass** — dismantle
  one piece, get a replacement 60 seconds later; (b) junk that landed in the **postmaster** (which
  is where a transfer into a full slot goes) was not counted as staged, so every pass pushed more
  on top of it, without limit. The rule now: a slot holding ANY pushed junk — on the character or
  in the postmaster — is left completely alone; a slot holding none gets one fresh batch of
  `junkStage`. The run log says `waiting on you` for a held slot, so "it stopped staging" is never
  a mystery. The decision lives in the pure `planStaging()` so it can be unit-tested.

- **The app runs LOCALLY. GitHub is a backup, not the app** (2026-08-29, verbatim): *"make it
  clear what can be done so you don't run cloud sessions moving forward. The local version should
  always be the one updated and then pushed to github as backup. The app runs locally not on the
  cloud."* The copy at `C:\Users\diego\Desktop\cola_ai_v3\trmnl_display` **is** the app — his
  `.env`, Bungie tokens, DIM login, config and logs live there and nowhere else, and it is what
  serves ports 8787 and 3000. Order is always **edit local → test local → reboot local → push to
  GitHub as backup**, never the reverse. Pushing is not shipping.
  Every session must first run `node tests/guardrails.js --where`, which prints LOCAL or CLOUD.
  **A CLOUD session must say so in its first reply** and must never promise a reboot or point him
  at a file he does not have. Why the rule exists: on 2026-08-29 a cloud session spent hours
  telling him to double-click `REBOOT.cmd` and `DIM-DOCTOR.cmd`, neither of which was on his PC —
  the work sat in an unmerged branch in a throwaway Linux container. He went looking for a file
  that did not exist. Diego avoids this by opening Claude Code from his PC (desktop app or a
  terminal in that folder) rather than from claude.ai/code, which always runs in the cloud.

## 7. Sharing the app (2026-07-17)

- Diego's friend gets his OWN copy on his OWN PC — no hosted multi-user version.
  (Diego's clarified ask: "the app is hosted on his pc, just like mine".)
- The friend must never need the terminal or hand-edit `.env`: the `/setup`
  wizard collects everything. Diego shares `.env` + `.dim-app.json` privately
  (app identity only); each person logs in with their own Bungie account.
- **Passwords are NEVER typed into the app** — login happens on bungie.net
  itself (OAuth). This is both the design and a hard line.

## 8. Wanted / open (see NEXT_PHASE.md for detail)

- **Armor auto-tagging** — top wanted feature, BLOCKED: spec with Diego first.
- **Director/featured-activity weapon tracking** (2026-07-06) — BLOCKED: research +
  Diego's confirmation.
- **Localisation pt-BR** (2026-07-05 spec): everything API-derived pulled per-locale.
- **Hosting the app off-PC** (2026-07-09) — assessment delivered, awaiting decisions.
- Scoring options Diego did NOT pick on 2026-07-16 (re-offer if junking worries
  return): replaceability guard (never auto-junk raid/Trials/adept copies);
  gentler dupe rule (60–79% dupes left untagged).
- 2026-07-16 picker: Diego ticked "Something else" with no text — still unanswered.

## 9. Armor Review — teach the engine by example (2026-11-27)

- **He can't spell the rules out, so show him decisions instead** (verbatim): *"the armor auto
  manager is still not working as I envisioned and I think it's because I'm limited to expressing
  how I want it to work."* He picked the review page: real verdicts from his vault, Agree /
  Disagree, and on Disagree what it should be plus reason chips and a note. **Do not ask him to
  write a spec again.** Derive the rules from `armor-review.json`, then confirm each one back to him
  in ONE plain sentence before changing the engine.
- **It must cover new drops** (verbatim): *"Destiny 2 is a looter shooter game, will this teach for
  new drops?"* Answers become GENERAL rules in the engine, never per-piece overrides. New drops
  (ids missing from the snapshot taken when the review started) always come first in the queue,
  and a piece he answered comes back if the engine later changes its verdict on it.
- **No game update expected for ~12 months** (2026-11-27, his belief): the set and exotic list is
  stable, so rules learned now should hold. Re-check if a season drops anyway.
- **The review never touches the account.** It writes only `armor-review.json`. Apply stays his
  button; the review does not change verdicts by itself.

### 9.1 Rules confirmed from review batch 1 (2026-11-27) — all BUILT in `armorDeclutter()`
Put to him as one sentence each; his reply, verbatim: *"yes to 1, 3 and 4"*, then *"2- keep a set per class"*.
1. **Compare only what dropped.** From his notes: *"Calculate score based on base stats only"* and
   *"if it's scoring higher because of upgrades, then it's going to fail and not compare pieces
   fairly."* Masterwork and Balanced Tuning bonuses are stripped (`dropStatsOf()`); on an exact tie
   the copy in a DIM loadout, then the upgraded copy, is kept. Never compare upgraded stats again.
2. **Keep one full set per class of Atheon's Memory (Vault of Glass), Swordmaster and Sage
   Protector**, replaced only by better drops. *"Vault of Glass armor set is one of the most powerful
   in game, always keep at least a complete set and track better drops"*; *"keep a set per class"*.
   `PROTECTED_SETS`; applies to Hunter and Titan too, even while those classes are out of scope.
3. **A set is judged only by builds of the elements its bonus helps.** *"This set bonus benefits
   only solar and strand builds. Geomag exotic armor wouldn't be used."* `SET_ELEMENTS` —
   Collective Psyche: Solar, Strand, Prismatic. An exotic's elements come from his builds / DIM
   loadouts; one with none on record stays unrestricted. Add sets here as he names them.
4. **Junk reasons name every build that passed on the piece**, not only the first (*"why is it only
   judging dawn chorus?"*). Wording only.

### 9.2 Set controls + stand-in exotics (2026-12-13), BUILT
- *"there's a section of the webpage where I select which armor I want to keep 2 pieces, 4 pieces (we're
  missing one where I say that I don't care for that set). We could have a check box that says "keep this
  set for all classes" - any other suggestion?"* → **Don't care** button (replaces Ignore; the 23 old Ignore
  sets became Undecided, since the engine already read Ignore as "leave alone"), the **"Keep a full set on every
  class"** checkbox (one piece per slot per ARCHETYPE), ratings saved on the PC, keep/junk counts per set.
- *"is the tool able to track which exotics I use most and base off of that until I make a decision on the
  other classes?"* → stand-in exotics (DIM loadouts + equip log) for any class with no ★ exotic. **They may only
  keep, never junk.** Starring an exotic of that class hands the class back to him.
- *"Yes, build it. But I'm afraid you're not taking in consideration the off ways the tool will work. We design
  things like this, but you're so quick to get it done that I don't see you considering fringe cases."* →
  **Standing rule: list the edge cases, decide each one, show him, test each one** (docs/NEXT_PHASE.md table).
- Still open: his own DIM junk tag vs a protected set (today his tag wins, §4). He disagreed on a junk-tagged
  Luminopotent Cuirass; ask before changing.


## 10. Weapon sources — where a weapon drops NOW (2026-12-13), BUILT
- *"I opened the WEAPON WATCH and typed GHOSTS OF THE DEEP and it only shows one weapon NO SURVIVORS, and another
  weapon RAPACIOUS APPETITE that doesn't drop from that dungeon. So you also need to fix this, the tool should also
  be able to understand typos on the name of the dungeon, find the correct weapon loot for that activity and current
  and correct perks that roll in that drop."*
- *"you should check for proper ways to identify the current and correct source of the weapon and armor. I know that
  bungie has this correctly."* → **Bungie's own manifest is the authority** (release traits, Collections badges,
  activity reward lists, the fireteam-finder activity list). Never guess a source from a label alone.
- *"it's showing weapons that are no longer possible to be acquired, like GHOSTS PRIMUS from the leviathan raid"* →
  **fixed-roll and retired weapons are never offered as something to farm** (still shown, labelled, if he already
  watches or owns them).
- He said **"yes"** (2026-12-13) to: Perk Finder "Farmable" and farm watches show **only the perks the copy that
  drops now can roll**, not the union of every copy ever made.
- Where Bungie's data is ambiguous, show both and say so (raid weapons whose badge lists an older copy while a newer
  copy exists: perks of both). Current-era (v900+) weapons are never called retired from an incomplete list.
- He said *"yes, show bungie's playlist names next to the armor labels"* (2026-12-13) → armor set rows keep his
  short curated label (`CURATED_SRC`) and add a grey **"Bungie lists: …"** line underneath, from Bungie's activity
  reward lists (`armorSetActs()` in weapon-sources.js). The label is never replaced. The line is hidden when it
  says the same thing as the label (Cyberserpent Null: Gambit = Gambit). Raid/dungeon armor never gets one (those
  reward lists only say "Powerful Gear").

## 11. Per-class set choices + fewest pieces (2026-12-14), BUILT
- *"We need a way to select set bonus per class ... I cannot select a 4 piece set for the titan and the same set be
  ignore in the warlock for example"* → set ratings AND "Keep a full set" are **per class**. Armor Vault's set panel
  has class tabs (All classes / Warlock / Hunter / Titan); "All classes" sets all three. Stored as a string when
  the three agree, `{Warlock, Hunter, Titan}` when they differ (old files read unchanged).
- *"make sure that the tool will always try to minimize the number of armor pieces, as long as there's enough pieces
  to make good builds ... if I need to keep 20 pieces of the Atheon Memory set bonus so I can have good builds (more
  than 150 stats in the selected attributes), it's ok ... as long as I'm keeping the minimum needed. I don't know how
  to properly balance this"* → `minPieceSolve()` + a drop pass: every exotic × set build gets a goal (its floor; if
  the floor can't be reached with owned gear, within **close-enough points** of the best this vault can make,
  default 10, /settings), and the engine keeps the **smallest set of pieces that meets every goal**. Proof run on
  his vault: 0 kept pieces can be removed without a build falling below its goal.
- **Never silently flatten a per-class choice:** the "All classes" tab asks first; a page opened before the update
  is refused by the server and told to reload.
- **Decided 2026-12-14:** *"Continue keeping a full set."* — the 21 ticked sets stay ticked, one piece per archetype
  per slot. (Background:) "Keep a full set" is ticked on 21 sets and keeps one piece **per archetype**
  per slot — the biggest fixed cost in the vault (see NEXT_PHASE numbers). And 150 in BOTH favorite stats is
  impossible on drop stats (max ≈ 30+25 per piece), so ★ builds never reach the floor.
