# Destiny 2 -> TRMNL e-ink dashboard -- Handoff

A self-hosted dashboard that shows Diego's current Destiny 2 **Orders** (and other
content -- quests, triumphs, titles) on a 7.5" 800x480 monochrome e-ink panel, and
(new direction) on a phone/tablet screen.

> **Read this first.** Diego is a non-programmer: **Claude writes and pushes all code;
> Diego runs commands locally and handles the browser/device.** Keep responses tight and
> ship working code. Explain what to do in plain steps. Verify GitHub pushes by fetching
> the raw file and diffing/MD5 vs the tested local copy.

---


### Staying alive (2026-08-29)

| file | role |
|---|---|
| `REBOOT.cmd` | restarts both servers. Spawns each launcher via WMI + `start-hidden.vbs` so it is hidden and outlives the calling shell. |
| `start-hidden.vbs` | GUI-subsystem shim — runs a command with window style 0, so no console is ever allocated. |
| `watchdog.ps1` | every 60s TCP-checks ports 3000/8787; relaunches a side that is down and has no launcher. `-Install` adds a hidden login item. Logs to `watchdog.log` (gitignored). |

Three hidden login items now exist: **TRMNL D2 Display**, **TRMNL Vault Verdict**, **TRMNL Watchdog**.
Recovery layers: node dies → its launcher loop restarts it; launcher dies → the watchdog restarts it;
PC reboots → the login items start everything.

## DIEGO'S VISION (read this to understand the "why")

The whole point of this project is an **at-a-glance, always-on progress board** for what
he's currently grinding in Destiny 2 -- so he can glance at a screen on his desk and know
what to do next without alt-tabbing or opening the app.

Core priorities, in his words:

1. **Readability above all.** The text must be **big and legible from across the room.**
   This is the #1 recurring complaint. When forced to choose between "show more items" and
   "show fewer items bigger," **bigger wins.** The split-orders feature exists for exactly
   this reason (see below).
2. **Priority-first ordering.** Show the **highest-value orders first** by rarity
   (**Exotic > Legendary > Rare > Common**), then by how close to done they are. He wants
   his best/rarest orders visible even if it means the common ones roll to a second page.
3. **Set it and forget it.** The server should **start automatically when he launches
   Destiny and stop when he closes it** -- no manual `node server.js`, no battery drain when
   not playing, no pressing the panel's reset button to make it notice the server.
4. **Two display targets, same server:**
   - The **TRMNL e-ink panel** (the original target -- crisp, low-power, but **not backlit**).
   - An **old Pixel 3 plugged into the PC** (NEW -- backlit, so **much better readability**,
     which is why he wants it). The phone shows the same rendered screen.
   - **NEXT BIG TASK: port this to a proper Android app** so the Pixel 3 can run the display
     natively (kiosk-style, always-on, auto-launch). Today the phone uses a browser page
     (`/display`) as an interim solution; the app is the goal. Better readability on the
     backlit screen is the entire motivation. (When building this: it's an LLM-adjacent
     Android/Kotlin task, not an LLM task -- no Anthropic API involved.)

---

## Hardware & accounts

- **Panel:** TRMNL 7.5" OG **DIY kit -- Seeed Studio driver board** + XIAO ESP32-S3, 800x480,
  1-bit monochrome. 2.4 GHz Wi-Fi only. Device MAC `1C:DB:D4:74:E7:E0`.
  - **Re-enter Wi-Fi pairing / captive portal: hold *Key 3* ~5s.** (The "hold the back
    button" and "Reset->Boot" instructions are for *other* TRMNL units and do **not** apply.)
- **Phone target:** old **Pixel 3**, plugged into the PC (USB power), on home Wi-Fi. Interim
  display is a browser at `http://<PC-IP>:3000/display`. Future: native Android app.
- **Character:** Warlock main "Aquarius", Steam. `membershipType 3`,
  `membershipId 4611686018530139303`, Warlock `characterId 2305843010375154553`.
- **Bungie OAuth app:** `client_id 49944`, confidential client, redirect
  `https://127.0.0.1:8443/callback`. Tokens stored in `tokens.json` (gitignored), refreshed
  non-interactively.
- **Repo:** `github.com/diegomcross/trmnl_display`, branch `main`. Local clone:
  `C:\Users\diego\Desktop\cola_ai_v3\trmnl_display`.
- **Dev PC:** Windows 11, Node 18+, **Windows PowerShell 5.1** (important: no `&&` chaining;
  UTF-8/em-dash chars in `.ps1` files break the parser -- keep PowerShell scripts ASCII-only).
  Ethernet `192.168.1.130`; Wi-Fi `192.168.1.68`; VPN virtual adapter `10.14.0.2`.

---

## Files

| File | Role |
|---|---|
| `auth-and-snapshot.js` | Interactive Bungie OAuth + writes `snapshot.json` (full profile dump). Run once / to re-auth. |
| `render.js` | `buildModel(profile)` -> data model; page renderers (`renderSVG`=Orders, `renderQuestsSVG`, `renderTriumphsSVG`, `renderTitleSVG`, `renderDropAlert`=god-roll drop) + `renderPage()` dispatcher. CLI run writes `screen.png` + prints a report. |
| `server.js` | Always-on TRMNL BYOS HTTP server. Pulls a fresh profile each cycle, picks the current rotation page, renders, converts to 1-bit BMP, serves it. Interrupts the rotation for `drop-alert.json` god-roll alerts (`activeAlert`). Hosts `/settings`, `/display`, `/screen.png`. **Only `/settings` uses the shared `theme.css` shell** (2026-08-28); it serves `/theme.css` and `/fonts/` itself (cached, ETag) via a `shell()` helper. **The status page at `/`, the phone `/display` page and the e-ink render are deliberately untouched — see DIEGO_RULES §6.** |
| `start-display.ps1` | **Always-on launcher for the display server.** Runs `node server.js` and keeps it alive (restart loop). `-Install` adds a hidden **Startup-folder login item** (Task Scheduler is blocked here) + starts it now; `-Uninstall` removes it. Logs to `server.log`. |
| `start-vault.ps1` | **Always-on launcher for Vault Verdict** (port 8787) — mirrors start-display.ps1. Keeps `node vault-verdict.js` alive so the **god-roll drop poller + two-way DIM sync** run whenever the PC is on. `-Install`/`-Uninstall` (Startup-folder item, "TRMNL Vault Verdict.lnk"). Logs to `vault.log` — **since 2026-07-12 the server's own console output (DIM warnings, drop alerts, auto-manager notes) is captured there too** (timestamped, rotated at ~2MB to `vault.log.old`); before that only launcher lines + crashes landed, which made sync issues invisible. Independent of the display launcher. |
| `watch-destiny.ps1` | Optional game-coupled alternative: watches for `destiny2.exe` and starts/stops the server with the game. `-Setup` tried to register a Task Scheduler task but that is **denied** on this PC. Logs to `watcher.log`. |
| `config.json` | Settings written by the settings page (gitignored; per-machine). |
| `manifest-cache.json` | Cached Bungie manifest defs (gitignored). `CACHE_SCHEMA` const invalidates it when the stored shape changes. |
| `vault-verdict.js` | **Vault Verdict** server (port **8787**): live Armor 3.0 vault triage + weapons API. Reuses `.env` + `tokens.json`. Slims the manifest to `vault-manifest-cache/slim3-<version>.json` (armor + weapons + trait plug sets + drop sources). `node vault-verdict.js probe "name"` dumps one item for debugging. |
| `vault-verdict.html` | Vault Verdict frontend (served at `/`): verdict engine, set-bonus 4pc/2pc rating panel with drop locations, exotic favorite-stat tuning panel (per-class filter, primary›secondary), DIM query export. |
| `weapon-sources.js` | **Where a weapon drops NOW** (2026-12-13, DIEGO_RULES §10). Pure ES module, no Node APIs: `buildLootIndex()` (Collections badges + activity reward lists + fireteam-finder playable list, built once per manifest into `MANIFEST.loot`), `classifyGroups()` (status per weapon: loot / source / open / old / retired / fixed), `actScore()` (typo-tolerant activity search), `armorSetActs()` (Bungie playlist names per armor set). Imported by `vault-verdict.js` AND served at `/weapon-sources.js` so Weapon Watch uses the same matcher the tests check. |
| `weapon-watch.html` | **Weapon Watch** god-roll tracker UI (served at `/weapons`): pick weapons, tag up to 6 perks (normal/★high priority), wanted masterwork + watched stats; scores every copy in the vault. Copies render as an **organized table** (score, columns 3/4, full stat names + MW badge, kills, location, actions — redesigned 2026-07-06, see "What works now"), direct tag chips, Select-multiple batch mode, smart Vault/Equip, no-jump perk selection. Config → `weapon-watch.json`, tags → `weapon-tags.json` (gitignored). |
| `weapon-drops.html` | **New Drops dashboard** (served at `/drops`): visual cards for *fresh* drops of watched weapons — weapon art, rolled perk icons, masterwork icon, stats, score/🎯. Per-card actions: **Fav / Keep / Junk** tag chips (`/api/tag`, DIM vocab, active chip clears on re-tap) + Lock + smart Equip/→Vault + Seen. Perk hover popup (`perktip.js`, added 2026-07-09 — was the one page missing it) + PVE/PVP roll chip. Backed by `weapon-seen.json` (gitignored) + `/api/drops/ack`. |
| `dim-probe.js` | One-off DIM Sync API check (gitignored). Diego runs `node dim-probe.js` to confirm two-way DIM sync works before it's built. |
| `dim-diagnose.js` | **The DIM self-check, as one pure function** (2026-08-29). `diagnose(state)` returns `{ok, fix, summary, checks[]}`; it performs no side effects, so applying a fix stays in one reviewable place (`dimSelfHeal`). Catches ApiKeyMismatch, UnknownProfileId, a wrong-account token, DIM- and Bungie-token expiry **offline** by decoding the DIM JWT's `sub`/`iss`/`exp`/`profileIds`, then makes at most one live call. Tells a real DIM 401 (always carries a JSON `error`) from a proxy/VPN 403 (never does). **Shared by the server and the CLI so they cannot drift.** |
| `dim-doctor.js` + `DIM-DOCTOR.cmd` | Thin command-line shell over `dim-diagnose.js`, for when the server will not start. Normally unnecessary — the server runs the same check itself. Read-only, prints no secrets. |
| `fashion.html` | **Fashion loadouts** (served at `/fashion`): each character's equipped armor ornaments + shaders with icons; save named looks (`fashion.json`, gitignored) and re-apply them in one click. Apply requires the character to be in orbit. |
| `theme.css` | **Shared visual theme AND the one page shell** for every Vault Verdict page (served at `/theme.css`, linked after each page's inline `<style>`). BrayTech/in-game look: ground `#101312`, hairline white borders, square tiles, Destiny rarity/energy colors, self-hosted **Arimo** (Helvetica/Neue-Haas twin) type, tabular numbers. **Since 2026-08-28 it also owns page LAYOUT**, not just tokens: `--page-max` (1240px), `--page-pad` (16px), `--page-bottom`, the `.page` content column, the full-bleed `.gb`/`.gb-nav` banner strips, and the `h1` / `.sub` / `.disp` sizing — no page sets a width or padding of its own any more. Pages share CSS-var names so this one file re-skins AND re-spaces everything — **edit design tokens and page geometry here, once.** Also styles the **item tiles** (`.wtile` weapon art, `.pkico` perk-icon tiles) that Weapon Watch renders from `/api/weapons` art — a token repaint alone did NOT read as BrayTech; the real look needed the actual weapon/perk artwork as rarity-framed square tiles. The e-ink display (`server.js`, 1-bit) is separate and unaffected. |
| `fonts/arimo-*.woff2` | Self-hosted Arimo 400/500/700 (latin subset, Apache-2.0), served at `/fonts/`. Bundled so type is identical on every device incl. Android. |
| `weapon-vault.html` | **Weapon Vault** (served at `/vault`): your whole arsenal as a BrayTech-style tile grid (rarity-framed squares, power, element pip, lock, tag border), grouped by slot (Kinetic/Energy/Power), tiles lazy-load via IntersectionObserver. **Tile look (BrayTech-tuned 2026-07-04):** roomy 74px tiles, weapon art, a **clipped top-left corner** as the tag flag (keep=cyan / fav=gold / junk=red — replaced the distracting full-width bar), a small element diamond + power on a bottom gradient strip, lock top-right. **BrayTech-style layout (redesigned 2026-07-04):** grouped **by slot** (Kinetic/Energy/Power); within each slot the **selected guardian's** weapons sit on the LEFT — **Equipped** (marked cyan) as its own group, then that character's **Inventory** below it — a divider, then the shared **Vault** on the right, **capped to 3 rows** with a "Show all N" button (`capVaultRows` counts the grid's resolved columns × 3). **Only one guardian** shows, driven by the banner's emblem-dot selector: `banner.js` dispatches `gbanner:char {cid,cls}` (+ sets `window.GBANNER`) on load and on switch; the vault filters `w.ownCid===selCid` (vault is account-wide). (Earlier all-characters "location sections" version was scrapped — Diego: "looks nothing like DIM/BrayTech, only show one character.") **Sort control:** Power / Recent (by instanceId ≈ acquisition order) / Kills (from the kill-tracker, profile component 309) / Perk·Mine / Perk·Blend (best tracked/blended perk per column, summed). Right rail: quick filters (element/ammo/rarity/locked/new/tag + name search) that hide non-matches, and a **perk combo filter** (two column-aware slots, same rule as Perk Finder) that lights up matching weapons; click a tile to inspect its perks/MW **and manage it like DIM — Equip / To Vault / Lock / Keep / Fav / Junk** (calls `/api/equip`,`/api/vault`,`/api/lock`,`/api/tag`). Equip uses the **smart exotic swap** (below). Reads `/api/weapons` + `/api/perks`. First slice of the "vault-as-grid" vision (armor vault next). |
| `banner.js` | **Shared in-game nameplate + section nav** (served at `/banner.js`, included by every page via `<script src="/banner.js">` into a `<div id="gbanner">`). Renders **two full-bleed strips** (2026-08-28): the nameplate — your equipped **emblem art as the background**, Bungie name, power (✦light) + class, character-switch dots — and, under it, the section tabs as their own **single-row strip** that scrolls sideways on a phone (the active tab is auto-scrolled into view). Both centre their contents in `.gb-in`, which uses the same `--page-max`/`--page-pad` as `<main class="page">`, so banner, `<h1>` and content share one left edge on every page. Data from `/api/account`. Also renders the **"Updated Xs ago" data-freshness chip** (polls `/api/status`; click = force refresh; auto-reloads pages that set `window.GRELOAD` when idle — see "Data freshness overhaul"). Replaces the old per-page `<nav class="nav">` — edit nav/banner in this one file. |
| `perk-finder.html` | **Perk Finder** (served at `/perks`): pickable list of *all* trait perks in the game, ranked by community popularity (PvE/PvP split bar), with search + column/owned/ranked filters. Two builder modes: **Pick perks** (default, flat — click any perks, column/order irrelevant; weapons ranked by how many they can roll) and **Combo** (Slot 1 + Slot 2; a **full match only when a weapon can roll one perk from each slot in *different columns***). Both feed the Inventory/Farmable match panel; saved as `{perks:[]}` (flat) or `{slots:[[],[]]}` (combo), auto-detected on load. Perk list ranks by **Mine** (how often you track a perk across your watched weapons, priority-weighted — default), **Community** (DIM wishlist), or **Blend** (Mine full weight + Community ×0.35 → surfaces sleeper rolls). Save role-tagged combos (ad-clear/pve/pvp/dps) to `perk-combos.json` (gitignored). Backed by `/api/perks` (which overlays `mine` from `weapon-watch.json`) + `/api/combos`. |
| `.dim-wishlist.json` | Gitignored cache: the parsed DIM community wishlist folded to `{perkName:{weapons:[names],pve:[names],pvp:[names]}}` (distinct recommended weapons, not a raw roll-line count — see the popularity-algorithm note in "What works now") — the input to Perk Finder's "popularity" (`pop`). Re-downloaded weekly from the voltron list. |
| `.clarity.json` | Gitignored cache: **Clarity community insights** (the same data DIM shows on perks) folded to `{perkName:insightText}`. Downloaded weekly from `database-clarity.github.io/Live-Clarity-Database/descriptions/dim.json`, flattened (`descriptions.en[].linesContent[].text`). Raw source for the perk **hover popup** (cleaned by `insightBullets`). |
| `perktip.js` | **Shared perk hover popup** (served at `/perktip.js`, included by weapon-watch/perk-finder/weapon-vault). Sectioned card: element accent bar, name, **in-game description in an inset box** (same size), then **community-insight bullets**. Colouring engine: numbers **gold** (buff, shown `+11%`) / **red** (penalty `−`), **teal** seconds/time, **element-coloured keyword verbs** (Jolt=Arc, Scorch=Solar, Sever=Strand…), symbols `▸`(trigger) `▲`(ramp) `▼`(penalty) `×`(stacks) — **no emoji**. `PerkTip.init({perkDescs,perkInsights})`; auto `mouseover` on `[data-p]`/`[data-pn]`. Design + colours locked with Diego over live mockups. |
| `.clarity-clean.json` | **Committed** curated perk bullets `{perkName:[{type,text}]}` (type ∈ trigger/ramp/penalty/buff/note → leading symbol). Hand-rewritten by Claude for the top ~34 perks, tight AND **complete** (every per-stack %, PvP split, enhanced bonus kept — Diego's rule: never drop info; numbers verbatim). English-only; other locales fall back to localised Clarity. Perks without an entry use the lossless `cleanClarityBullets` fallback. |
| `perk-favorites.json` | Gitignored: Diego's **favorite trait perks as a graded map** `{perkName: grade 1-3}` (3-star rating in Perk Finder; back-compat: an old flat array loads as grade 1). Grade → vault-score weight **1★=1 · 2★=1.5 · 3★=2**. Scores EVERY weapon in the Weapon Vault. `.bak` alongside. GET/POST `/api/favorites`. |
| `REBOOT.cmd` | **One-click server restart** (double-clickable). Stops any running node servers + their keep-alive launcher loops, waits, then relaunches `start-display.ps1` (port 3000) and `start-vault.ps1` (port 8787) hidden. Use it to load new code after an update or to bring things back if stuck. ASCII-only. |
| `auto-manager.html` | **Auto-Manager** control page (served at `/auto`): On/Off toggle (live account writes), rules/thresholds editor (junk-below unwatched/watched %, keep %, favorite %, junk-stage count, per-run safety caps), a **Preview next run (no writes)** button and a **Run now (live)** button, plus a decision-log table of the last run (from→to tag, score, watched/favorites basis, ▲ new-best flag, staging moves). Reads/writes `GET/POST /api/auto`, `POST /api/auto/run`. |
| `settings.html` | **App-wide Settings page** (served at `/settings` on 8787, in the banner nav): Auto-Manager on/off + every threshold (fav/keep/watched-junk/unwatched-junk/comboFloor) + junk-staging character picker (`stageCid`, from `/api/account`) + safety caps + check cadence, each with plain-language help; PVE/PVP combo summary (`/api/combos`); favorites-by-grade summary (`/api/favorites`); god-roll alert rules (read-only); community-data refresh buttons (`/api/perks?fresh=1`, `/api/weapons?fresh=1`). All writes go through `GET/POST /api/auto` — same config as `/auto`, which keeps its own compact editor and links here. |
| `artifacts.html` | **Artifact Mods** reference (served at `/artifacts`): all 7 Monument of Triumph artifacts × 3 columns × 7 mods, with a filter by subclass verb (Solar/Arc/Void/Stasis/Strand/Prismatic keywords) + keywords (Champions, grenade, Super, weapon types) + free text search. **Data is STATIC** (hand-transcribed from the neonlightsmedia Monument of Triumph guide) — if Bungie changes artifacts/mods, edit the `ARTIFACTS` array in this file. No API. |
| `builds.html` | **Build Crafter** (served at `/builds`, in the banner nav): DIM-like loadout maker with stat goals + upgrade watching. Build list (super/exotic icons, prio summary, champion totals vs mins, upgrade chips), full editor (class tabs → element chips → ability/aspect/fragment icon grids with official Bungie art + perktip hover → owned-exotic anchor picker → drag-to-order stat priorities with min/max 0-200), per-build suggestions panel (champion 5-piece strip + explained swap suggestions + tuning notes), DIM-loadout import button. Data: `/api/builds*`, `/api/subclass-catalog`, `/api/armor`. |
| `exotics.json` | Gitignored: **exotic tuning, server-side** (2026-08-15, moved off browser localStorage `vv-exofavs`). `{v:1, at, exotics:{ "<exotic name>": {favs:[≤3 stat keys], floor:number|null, fav:bool} }}` — `favs` = the ordered favorite stats (3/2/1 weighting), `floor` = per-exotic stat-floor override (null inherits `thr.statFloor`), `fav` = one of Diego's **7 favorite exotics** (hard-capped server-side). GET/POST `/api/exotics`. `VV_EXOTICS_FILE` env var redirects it for isolated tests. |
| `docs/ARMOR_DECLUTTER_SPEC.md` | **Diego's own spec** for the build-driven armor keep/junk engine (written by him 2026-08-15). Supersedes NEXT_PHASE's FINAL MODEL where they disagree. §9 is the build order — steps 1-4 are shipped, 5-8 are not. |
| `armor-review.html` | **Armor Review** (served at `/review`, "Armor Review" tab, 2026-11-27): teach the armor engine by example. One card at a time: the piece (and the piece it lost to, side by side), the engine's verdict and its reason; Diego taps Agree / Disagree / Skip, and on Disagree picks what it should be + reason chips + a note. Undo, and a list of everything he disagreed with. Never writes to Bungie or DIM. |
| `armor-ratings.json` | Gitignored (2026-12-13): his set ratings ON THE PC `{v, ratings:{set:4pc|2pc|dontcare|und}, protect:{set:true}, createdFrom, browserSettled, at}`. The engine, the review page and Apply all read this, never the browser copy. Written by `/api/armor/ratings` only (write-then-rename + `.bak`). |
| `exotic-usage.json` | Gitignored (2026-12-13): minutes each exotic armor was worn, per class, sampled every 5 min while Destiny runs and the active character is in an activity (not orbit). Feeds the stand-in exotics. |
| `armor-review.json` | Gitignored: his review answers `{startedAt, seenIds, ratings, answers:{id:{answer,want,chips,note,engine,piece,vs}}, log}`. `seenIds` = every armor id when the review started (anything not in it is a new drop). `ratings` = the latest copy of his browser's `vv-ratings`, so the engine can be re-run with his real ratings. **This is the input for working out his rules.** |
| `CHECK.cmd` | Double-clickable wrapper for `node tests/guardrails.js`: verifies every locked rule is still implemented. Read-only — never writes to Bungie/DIM, never restarts servers. |
| `tests/guardrails.js` | The rule-lock test suite (343 checks on 2026-12-13): static code/doc checks plus GET-only checks against the live 8787/3000 servers. `--where` prints LOCAL vs CLOUD session. |
| `find-orders.js`, `probe-vendor.js`, `resolve.js` | **One-off 2026-06 diagnostics** used to discover where Orders live (bucket `635141261`). Not used by either server; kept for reference. |
| `orders-catalog.json` / `.md`, `orders-shortened.md` | 2026-07-01 snapshot of all 131 Orders from the manifest, and their keyword-CAPS shortened forms — reference material for the e-ink shortener in `render.js`. Not read at runtime. |
| `README.md`, `.env.example`, `package.json` | Repo readme, the template for `.env` (Bungie app keys), and npm metadata. |
| `docs/NEXT_PHASE_HISTORY.md` | **Archive** of NEXT_PHASE's dated "Where we are" entries up to 2026-08-27, moved out on 2026-11-27 so NEXT_PHASE holds only what is open. History, not instructions — its "double-click REBOOT.cmd" and "do next" lines are all stale. |
| `CLAUDE.md` | Working rules for agents: never drop features, test before push, and **mandatory upkeep of this file + `docs/NEXT_PHASE.md`**. |
| `docs/NEXT_PHASE.md` | The pickup point: specs + open questions for upcoming features. |
| `docs/DIEGO_RULES.md` | **Canonical list of every rule/request Diego has given** (created 2026-07-17 at his ask). Read before changing scoring/tagging/UI; append new rulings immediately with date + verbatim quote. |
| `docs/ARMOR_ENGINE_VISION.md` | **Verbatim-only record of everything Diego has said the armor engine should be** (created 2026-07-26 at his ask). His words, in order, zero interpretation. Append new quotes; never edit or summarize one away. |
| `setup.html` | **First-run setup wizard** (served at `/setup`, 2026-07-17): 3 steps — Bungie app keys (paste form + walkthrough, writes `.env`), Bungie login (opens bungie.net OAuth, paste-back the landing address, writes `tokens.json`), DIM sync connect (auto-registers `.dim-app.json` if missing, mints `.dim-token.json`). Also THE re-auth path now (replaces terminal `auth-and-snapshot.js` for re-login). Passwords are never typed into the app — bungie.net handles login. |
| `INSTALL.cmd` | Friend-friendly first run: checks Node, starts `vault-verdict.js` minimized (logs to `vault.log`), opens `/setup` in the browser. |
| `docs/FRIEND_SETUP.md` | Plain steps for giving the app to a friend: GitHub ZIP + Diego privately sends `.env` + `.dim-app.json` (app identity only — each person logs in with their own Bungie account), friend runs `INSTALL.cmd`. |

---

## What works now (current state)

- **Weapon sources: where a weapon drops NOW (2026-12-13, DIEGO_RULES §10; `weapon-sources.js`).**
  - **Bungie signals (manifest 245114.26.10.13):** release trait `traitIds` `releases.vNNN.*` (full item def only;
    newest copy = the one that drops); random roll = a trait column (WEAPON_PERKS sockets 3/4) with
    `randomizedPlugSetHash` (Ghost Primus 2505533224 has only `reusablePlugSetHash`); Collections badges under
    presentation node **498211331** list each raid/dungeon's current loot (a badge counts only when >= 60 % of its
    weapons' collectible sources name ONE playable raid/dungeon, which drops Season of Dawn / Black Armory / Trials
    Veteran badges); `DestinyActivityDefinition.rewards[].rewardItems` lists real weapon drops for Portal activities,
    strikes, Nightfalls, Crucible, Iron Banner, Trials, Gambit, exotic missions (aggregated per playlist type too);
    `DestinyFireteamFinderActivityGraphDefinition` names = what can still be played (no Leviathan / Crown of Sorrow /
    Scourge of the Past).
  - **Statuses** (`classifyGroups`): `loot` on a list · `source` source names a playable raid/dungeon without a badge
    (Pit of Heresy, Prophecy, Grasp, Shattered Throne) · `open` current-era (v900+) with only Bungie's source text ·
    `old` pre-Edge-of-Fate (< v900) random roll on no list — shown, tagged "older release", sorted last ·
    `retired` badge lists newer gear without it, its raid is gone, or a pre-v900 PvP/Nightfall weapon off its list ·
    `fixed` no random roll. Exotics are never retired/old. **The PvP lists are incomplete** (Iron Banner's lists only
    the shared Crucible pool — The Forward Path v970 is missing) so they may only retire pre-v900 weapons.
    A source text borrowed from an OLDER copy (the newest copy often says only "Random Perks: … cannot be
    reacquired") is a label, never proof. When a list names an older copy and a newer random copy exists (21 raid
    weapons: Last Wish v400 vs v710, VoG v520 vs v820, Garden v460 vs v810) `also` holds the newer hashes and the
    pool is the union — Bungie's data can't say which drops. Adept/Timelost/Harrowed inherit the base weapon.
  - **`/api/weapon-pools`** (`buildWeaponPools`): one entry per name|type|slot, still keyed by the LOWEST hash (farm
    watches keep resolving), perks/icon/source from the current copy, plus `st`, `acts`, `why`, `rel`, `cur`; and
    `activities` for the search. Cache invalidates on manifest version. Live: 1272 weapons, 135 activities;
    loot 276 · open 358 · old 287 · retired 91 · fixed 170 · source 33.
  - **Manifest cache is `slim7-<ver>.json`** (adds `rel`, `rr` on weapons and `loot`); the download grabs 4 more
    tables (PresentationNode, Activity, ActivityType, FireteamFinderActivityGraph).
  - **Weapon Watch:** search box names an activity (typos, plurals, swapped letters, acronyms vog/dsc/gotd; words
    like strand/void/kinetic never match an activity) → box with its current loot + basis, "Bungie names it as the
    source" list, "No longer drops here" list, "Did you mean" chips; both lists narrow to it. Retired / fixed weapons
    are never offered (`HIDDEN_ST`); searching one by name says why. Watched cards fade perks only older copies roll
    and warn when a tracked perk can't drop (7 of his watches, e.g. No Survivors → Collective Action). `defOf()`
    falls back by name, which brought back 4 watches saved under dead hashes (Gunnora's Axe, Horror Story,
    The Supremacy, Reckless Oracle).
  - **Perk Finder Farmable:** skips retired / fixed unless owned, sorts drops-now before older releases, labels each.
  - **Armor checked:** every Armor 3.0 set is current-era (v900+); the 21 raid/dungeon sets match their badges
    exactly. The ~10 broad curated labels ("Vanguard Ops", "Rewards Pass") now carry Bungie's playlist names
    underneath — see "Set drop locations" below.
- **Set controls + stand-in exotics (2026-12-13, DIEGO_RULES §9.2).** Edge-case table, decided case by
  case, in `docs/NEXT_PHASE.md` ("Design + edge cases").
  - **Ratings live on the PC** (`armor-ratings.json`, routes `GET/POST /api/armor/ratings`, above the `/api/armor`
    prefix route). `engineRatings(body)` = the PC copy once it exists, else the body. First run builds it from
    `armor-review.json`'s copy with every old `ignore` → `und` (the engine already treated them the same, so
    verdicts didn't move) and the protect list seeded from `DEFAULT_PROTECTED_SETS`. Armor Vault loads from the
    PC; if this browser's copy differs and `browserSettled` is false it shows a one-time "use this browser's /
    keep the PC's" box. An empty browser never uploads. Each click POSTs ONE set (patch); replies apply in
    order (`ratingSeq`). Import → `replace` (confirm). localStorage `vv-ratings` is only a mirror now.
  - **Buttons:** 4-piece · 2-pc only · **Don't care** (`dontcare`: never a build's target set, but judged —
    unpicked → junk with the usual nets) · Undecided. Client `compute()` treats `dontcare` like the old ignore.
  - **"Keep a full set on every class" checkbox** = `protect`. The engine keeps the best piece per class + slot +
    ARCHETYPE (tier, drop total, then `tieOrder`) unless a build already keeps one there. His DIM junk tags and
    Armor 2.0 still win.
  - **Counts per set row** from `armorDeclutter().setCounts` (`{set:{cls:{keep,junk,review,oos}}}`), refreshed
    700 ms after a click (one engine run ≈ 1 s when the armor cache is warm).
  - **Stand-in exotics:** a class is *undecided* when he has starred exotics but none in that class (Hunter and
    Titan today). Score per owned exotic = DIM loadouts × 60 + minutes worn (`exotic-usage.json`); top 3 per
    class. Targets = up to 3 of its DIM loadouts with Loadout Optimizer stat settings (`parseDimLoadout().statSet`,
    most constrained first), else his own tuning; none → listed in `standIns[cls].usedNoStats`. Stand-ins
    solve like a ★ (whole vault + reuse bias). On an undecided class NO legendary is junked by the engine
    (`oos` "only keeps"), and an untuned stand-in's extra copies are `oos`. Starring any exotic of the class
    ends it. `parseDimLoadout()` is shared with the DIM draft import; `DIM_LO_TARGETS` is refreshed in
    `fetchArmor()` from the last GOOD DIM read.
  - **Bug fixed:** `applyReuseBias()` didn't filter by class (latent until a Hunter build got ★ treatment).
  - **`tieOrder`** (sticky ties): in a DIM loadout › tagged keep/favorite › locked › upgraded › id.
  - Live result (his vault, 839 pieces): junk 131→77, keep 371→466, oos 297→276, review 40→20.
    No piece picked across classes. 8 of the 9 cards where he answered "keep" now agree. 8 cards he'd agreed
    with changed (mostly to keep) and come back as "Engine changed its mind". 301 guardrail checks green.
- **Armor engine rules learned from review batch 1 (2026-11-27, DIEGO_RULES §9.1).**
  - **Drop stats:** `fetchArmor()` now adds `ds` / `dtot` = `dropStatsOf(base, archetype, tier)`.
    Masterwork and Balanced Tuning plugs carry only conditionally-active investment stats (the
    slimmer drops them), so they were still in `s`. They land equally on the three non-archetype
    stats with the lowest values, and the lowest value IS the bonus; tier 0 is left alone. `s` / `tot` stay LIVE stats
    for every other page; `armorDeclutter()` swaps in `ds` / `dtot` at its top (also floors/deficits)
    and keeps `upTot` = live total. Items are pre-sorted (in a DIM loadout first, then upTot)
    so the solver's stable sorts break exact ties toward the upgraded copy. Review cards show drop
    stats plus "+N from upgrades, not counted" (`reviewPiece().up`).
  - **`PROTECTED_SETS`** (Atheon's Memory, Swordmaster, Sage Protector): before step 6, per class and
    slot, if no build keeps a piece of the set there, the best one (dtot, tier, loadout, upTot) gets a
    `{prot:true}` keep. "Protected set — your best …" reason. Runs before the class out-of-scope check.
  - **`SET_ELEMENTS`** (Collective Psyche → solar/strand/prism): rated sets are offered to a build only
    if its element fits. Element = the watched build's `elem`, else the elems of every build in
    `builds.json` (DIM-imported drafts included) using that exotic (by name or hash); none = unrestricted.
  - **`winners` is now a list per cls|slot|set**, so a loser's reason names all builds; the card's
    `vs` is the closest call. Many "stands in for X's missing slot" lines collapse into one.
  - Effect on the live vault with his ratings: junk 116→112, keep 352→372, oos 385→376. Of his 9
    disagreements, 4 now match (the protected-set pieces). The Hezen Lords Cuirass went from losing
    285 vs 528 to 400 vs 410, and Collective Psyche is no longer judged by Geomag. 4 agreed cards changed:
    3 review→keep (protected sets), 1 Techsec Mask junk→keep (it lost only on upgrades). 285 checks green.
- **Armor Review — teach the engine by example (2026-11-27, `/review`).** Diego: *"I'm limited to
  expressing how I want it to work."* So the app shows him real verdicts and records his reaction.
  - `POST /api/armor/review {ratings}` runs `armorDeclutter()` unchanged and returns a batch of 36
    from `buildReviewQueue()`: up to 12 **new drops**, 6 **changed** (answered before, engine's verdict
    has since changed), 6 **close calls** (`review` verdicts, or junk that lost by ≤5%), 5 keeps,
    5 junk, 2 out-of-scope. A short batch is topped up in that order, with out-of-scope last. The
    order is stable for the day (FNV hash of id + date), so reloading doesn't reshuffle.
    First call snapshots every armor id into `seenIds`; anything not in it is a new drop.
  - `POST /api/armor/review/answer {id, answer:'agree'|'disagree'|'skip', want, chips, note, engine,
    piece, vs}` or `{id, undo:true}`; `GET /api/armor/review/answers`. All three write only
    `armor-review.json` (`.bak` alongside). The routes sit above the `/api/armor` prefix route.
  - Engine change (additive, verdicts unchanged): `say()` takes an optional 4th arg, so a piece that
    lost a head-to-head carries `{vs, mine, theirs}` (the winning piece's id and both scores).
    Proven on the live vault: all 902 verdicts byte-identical before and after; 98 now carry `vs`.
  - Set ratings still live in the browser (`vv-ratings`); the page sends them and the server keeps
    the latest non-empty copy in `armor-review.json`. With none, the page says to open Armor Vault
    in the same browser first.
  - Verified in headless Edge with real clicks on a cold load: agree, disagree + want + chip + note,
    undo, history list, active tab, 0 console errors, no horizontal scroll at 1440 or 390 px.
    `tests/guardrails.js` 280 / 0, including checks that the review can't reach an
    account-writing endpoint.

- **Build-driven armor declutter — READ-ONLY PREVIEW (2026-08-15, spec §9 steps 1-4 of 8).**
  **How keeps are decided (2026-08-27, matching Diego’s own description of the model):**
  1. ★ favourite exotics (max 7) solve first, aiming at `thr.statFloor` (150). For each rated set,
     `championSet()` anchors the exotic and fills the other four slots FROM THAT SET (the 4pc).
  2. `applyReuseBias()` then swaps in pieces an earlier exotic already kept, wherever the swap does
     not increase the floor deficit. `keptIds` carries across the whole pass.
  3. Non-★ tuned exotics solve next, aiming at `thr.statFloorUnstarred` (110), and are offered ONLY
     the already-kept pieces. They re-solve against the wider vault only if that closes the gap.
  4. Everything picked = keep. A legendary in a rated set that nothing picked, and that lost to a
     named better piece in the same class+slot+set, = junk. Unrated sets are left out of scope.

  **Verified live 2026-08-27 with Diego’s ratings (34 sets at 4pc, 7 ★, 30 non-★):**
  Warlock 387 keep / 175 junk / 0 review / 109 oos; Hunter 0/5/0/137; Titan 0/0/0/75.
  Reuse working: 76 of 252 ★ builds reused a piece; 1058 of 1116 non-★ builds needed no new piece
  at all (17 of the 30 non-★ exotics claimed nothing extra). Apply dry-run: 168 locked · 35 unlocked
  · 562 tagged · 5 skipped. Audit all zero: exotics he would stop owning, equipped in junk,
  DIM-loadout in junk, favourite-tagged in junk, set slots broken by the engine, slots emptied.
  `tests/guardrails.js`: 127 passed, 0 failed.

  **Known data fact, not a bug:** 0 of 252 ★ builds reach the 150 floor. Best is 25 short (Dawn
  Chorus, Getaway Artist, Mataiodoxía), worst 80 short (Geomag Stabilizers). That is a farming
  target list, and it is why the reuse bias must not be gated on `deficit === 0`.
  **What may be called junk (corrected 2026-08-25 after Diego reported it junking gear he needed):**
  - A **legendary** with `t === 0` (no Armor 3.0 gear tier) is junk, per Diego 2026-07-12. He
    currently owns **zero** of these, so in practice this branch never fires.
  - An **exotic** with `t === 0` is junk **only if** a `t > 0` copy of the same `cls|name` is
    already owned (`modernExotic` set, built once at the top of `armorDeclutter()`). With no 3.0
    copy it stays in scope and the normal exotic pass judges it. Before this fix the blanket
    `t === 0` rule condemned 54 exotics including 5 of his 7 favourites and 13 sole copies.
  - A **junk verdict on an equipped piece** is downgraded to `review` by a final sweep.
  - Safety nets on legendaries, unchanged: favourite tag, in a DIM loadout, last of its slot.

  **Verified 2026-08-25 against the live vault with Diego’s own ratings (21 sets 4pc):**
  Warlock 320 keep / 240 junk / 2 review / 103 out of scope; Hunter 0/5/0/137; Titan 0/0/0/75.
  Audit: 0 exotics he would stop owning, 0 equipped in junk, 0 DIM-loadout pieces in junk,
  0 favourite-tagged in junk, 0 slots left with no legendary. Apply dry-run: 127 locked ·
  64 unlocked · 562 tagged · 3 skipped. `tests/guardrails.js`: 122 passed, 0 failed.
  Implements `docs/ARMOR_DECLUTTER_SPEC.md`. **It never tags, moves, or writes anything**, and the
  old niche engine (`compute()` in `vault-verdict.html`) still produces the live verdicts — spec
  step 8 (deleting the niche key) is deliberately LAST, after Diego confirms this preview.
  - **`exotics.json` + `GET/POST /api/exotics`** (§2.1). Exotic tuning moved off browser
    localStorage onto the server, because the engine runs server-side and `localStorage` never
    reaches it — the same trap that made `vv-ratings` useless. **One-time migration**: `GET`
    reports `exists:false` when there's no file; the page then POSTs `{migrate:true, exotics}`
    from its local `vv-exofavs` and reads the server from then on. A `migrate:true` POST when the
    file already exists is a **no-op** (verified) so it can never clobber. The page keeps writing
    a localStorage mirror (`vv-exofavs`/`vv-exofloors`/`vv-exostars`) and falls back to it
    entirely if `/api/exotics` isn't there yet — so the page never breaks before a REBOOT.
  - **Stat floor** (§2.2, Diego: *"150 is a good start, but add an option to adjust that"*).
    `thr.statFloor` (default **150**) in `auto-manage.json`, editable in `/settings`
    ("Armor declutter — build stat floor"); per-exotic override is the number box on each card in
    Vault Verdict's exotics panel (blank = inherit). Nothing else in `thr` touches armor.
  - **Favorite exotics, max 7** (Diego 2026-08-15). `fav:true` in `exotics.json`, ★ toggle on the
    exotic card with a `n / 7` counter. Capped on BOTH sides — the client refuses the 8th and
    `saveExotics()` trims a forced 9-fav POST down to 7 (verified). Diego on what "prioritized"
    means: *"favorites are set at the floor, the other exotics just help decision with uneeded
    dupes."* So **only ★ favorites run the floor-aimed solve and decide which legendaries are
    kept**; a non-favorite tuned exotic keeps its own best copy and junks its weaker duplicates
    but protects no legendaries (`drivesKeeps()` / the `dupesOnly` flag on its report row).
    Favorites also solve **first**, which is the hook the spec's step-5 reuse bias needs.
    **Safety default: with nothing starred, every tuned exotic drives keeps** (`anyStarred`) —
    otherwise a fresh install with no stars would junk the whole vault.
  - **The solver** — `armorDeclutter(items, ratings)` in `vault-verdict.js`. Per class, per exotic
    (never one global solve). Best copy by the 3/2/1 fav weighting is the **working copy** and the
    other copies are junk candidates; the losers are filtered out of the pool so `championSet()`'s
    own prio-weighted pick can't override the fav-weighted choice. Target = that exotic's
    `watch:true` build, else a **synthetic build** (prio = favs then the rest; `min[fav1]` and
    `min[fav2]` = the floor). Candidate sets = the sets on that watched build, else the sets rated
    4pc/2pc; each solved **independently** (sets never compete). **`championSet()` is called
    completely unchanged** — it already anchors the exotic, fills the open slots and enforces the
    2pc/4pc rule. Union of every solve's picks = keep.
  - **`POST /api/armor/declutter {ratings}`** — read-only. It's a POST because Diego's **set
    ratings still live in his browser** (`vv-ratings`), so the client hands them in. ⚠ This route
    MUST stay above `/api/armor` in the handler — that route is a `startsWith` prefix of it.
  - **Two safety nets found by running it against his real vault** (both matter — this is a
    mass-junk-shaped feature): (1) a piece that's a manual favorite, in a DIM loadout, or the last
    legendary in its class+slot is held at **review**, never junk; (2) **a class with no ★ favorite
    (or, with nothing starred, no tuned) exotic is left entirely out of scope**. Without (2) the
    first real run junked his whole Hunter and Titan vault — no solve means every piece fell
    through to junk.
  - **Preview UI** — a read-only panel in `vault-verdict.html`: a per-class summary table, then
    flat **Keep / Junk candidates / Review** piece lists (60 at a time) and a per-exotic **floor
    status** line. Diego 2026-08-15: *"no need to show per exotic armor combinations, this is long
    in the page an unnecessary"* — so there is deliberately **no exotic → set → slot tree** (it
    was 26 exotics × 17 sets × 5 rows ≈ 460KB of DOM; the flat version is 43KB).
  - **Reason strings carry the math**: keeps say which builds need the piece grouped by set, and
    distinguish "best Techsec Helmet for A, B" from "stands in for CODA's missing Helmet on A, B"
    (championSet falls back to the global best when a set owns nothing in a slot). Junk says which
    piece beat it and by how much under whose priorities.
  - **APPLY TO THE LIVE ACCOUNT (2026-08-15) — ⚠ this reverses the old "armor is never tagged"
    rule, on Diego's explicit instruction** (*"keep should be locked in-game, junk should get item
    unlocked for dismantelling in-game"* + *"it should also sync with DIM"*, and he picked full
    apply + full undo when asked). `keep` → DIM tag `keep` + **locked** in-game; `junk` → DIM tag
    `junk` + **unlocked** so it can be dismantled. `review` and out-of-scope pieces are **never
    touched** (writing a tag would destroy the "I'm not sure" distinction), and neither is anything
    equipped or that Diego tagged `favorite`. It is **never automatic** — nothing in `autoTick`,
    the Auto-Manager, or any timer reaches it; only the Apply button does, and only after a
    dry-run diff and a confirm. `POST /api/armor/declutter/apply` defaults to `dryRun:true`; live
    requires an explicit `dryRun:false`. **Full undo**: every live run is journalled to
    `armor-apply-history.json` with the previous tag AND lock state per item, revertable whole via
    `POST /api/armor/declutter/revert {at}` (same shape as the weapons `/api/auto/revert`).
    Tag writes go through the new **`dimWriteTagsBulk`** (DIM's `/profile` takes an array of
    updates — 464 writes become 5 requests instead of 464); it returns a **partial** `ok` count
    rather than throwing, so a mid-run failure marks only the un-written tail as errored and the
    undo journal never disowns writes that really landed. Locks are one Bungie call each (no bulk
    endpoint) with a 90ms gap. Dry-run measured on the live vault: **69 locks · 132 unlocks ·
    464 tags · 1 skipped (equipped)** — verified to write nothing (history stayed empty, no file).
  - **Built since:** the reuse bias half of step 5 (`applyReuseBias()`, 2026-08-27, top of this entry).
    **NOT built yet** (checked against the code 2026-11-27): the `armor-keeps.json` stickiness half
    of step 5 (no such file is read or written anywhere), the full farming report (step 6), the
    `rearrange` alert kind (step 7), and deleting the niche key from `compute()` (step 8).

- **Auth + profile fetch** end-to-end (non-interactive refresh in `server.js`).
- **Content model** (`buildModel`): gathers **orders, quests/bounties, seals (titles), and a
  triumph pool** from one profile call, so any page type can be composed from real data.
- **Orders discovery (the hard-won part):** Orders are instanced bounty-type items
  (`itemType 26`, trait `item.bounty`) in **inventory bucket `635141261`** (not the pursuits
  bucket). Objective progress from **component 301** (`itemComponents.objectives`). Rarity
  from `inventory.tierType` / `tierTypeName` (**2 Common, 5 Legendary, 6 Exotic**).
- **Orders sort (NEW):** `tracked` first, then **rarity rank (Exotic > Legendary > Rare >
  Common)**, then by **% complete**. This guarantees the best orders land on page 1.
- **Orders page layout ("Sample 2"):** small caption (rarity glyph + name + `prog/total . %`)
  above a **big description**, with the **progress fill sweeping across the description text**
  (text flips white over the filled region via SVG `clipPath`). No header/footer. Rarity
  glyphs are SVG shapes (resvg has no emoji font): star=Exotic, filled diamond=Legendary,
  open diamond=Rare, open circle=Common.
- **Readability scaling (NEW):** name/caption font and glyph size now **scale with how many
  orders are shown** -- `nameSize` 18px at count<=2, 15px at count<=3, 13px at count>=4. The
  description's **line count is dynamic** (`floor(availableHeight / lineHeight)`), so at
  count=2 each order gets ~7 lines of big text instead of a hard 2-3 line cap.
- **Split orders across 2 rotation pages (NEW):** an Orders page now takes `count` **and
  `offset`**. Setting up two orders pages (`count=2, offset=0` then `count=5, offset=2`)
  shows the **top 2 highest-rarity orders big on page 1**, and the **rest on page 2**. This
  is Diego's requested "2 highest-rank, then the others" behavior, done via the sort +
  offset. Toggled by the **"Show remaining orders on a 2nd page"** checkbox in `/settings`.
- **Other page layouts:** Quests (step pips / % + sweep desc), Triumphs (compact list with
  bars), Title/Seal (hero % + remaining requirements). All exported from `render.js`.
- **1-bit BMP pipeline:** render SVG at **3x (SS=3)**, box-average down to 800x480, then
  **threshold at 150** -> solid strokes, no broken letters. Standard 1-bit BMP3, bottom-up,
  palette index0=black/index1=white, bit=1->white. `invert` flag if a panel shows inverted.
- **Refresh only on change:** the rendered **SVG string** is the change key (no clock in it),
  so the panel only redraws when the visible screen actually differs. Server logs "panel will
  redraw" vs "panel stays asleep". `filename` only bumps on change.
- **Pages + rotation model (BUILT):** `config.json` holds a `pages[]` array; the server picks
  the current page by `floor(now/rotationSeconds) % enabledPages`. Content picker at
  `/settings` chooses which pages are enabled + per-page options; changes apply live.
- **Startup grace period (NEW -- fixes the reset-button problem):** for the first **90s after
  the server starts**, `/api/display` returns `refresh_rate=10`, so the TRMNL panel polls
  again within 10s and picks up the freshly-started server **without a manual reset**.
- **Phone display (NEW):** `GET /screen.png` serves a **full-quality PNG** (no 1-bit
  dithering); `GET /display` is a **fullscreen auto-refreshing HTML page** for the Pixel 3 /
  any browser. Interim until the native Android app exists.
- **BYOS endpoints:** `GET /api/display`, `GET /api/setup`, `GET /screen.bmp` (+`/setup.bmp`),
  `GET /screen.png`, `GET /display`, `POST /api/log` (204), `GET /` (status + preview),
  `GET /settings`, `GET|POST /api/config`, `GET /api/options`.
- **Auto-launch watcher (`watch-destiny.ps1`), now hardened (NEW):**
  - `-Setup` registers the **Task Scheduler logon task** automatically (no admin needed for a
    current-user task) and then starts watching.
  - **Finds `node.exe` explicitly** (PATH is empty under Task Scheduler) -- this was why
    auto-start silently failed before.
  - **Crash recovery:** if the game is running but the server process died, it restarts it.
  - Writes `watcher.log` for diagnostics. `-Uninstall` removes the task.

- **Vault Verdict (NEW — separate tool, same repo):** `node vault-verdict.js` →
  `http://127.0.0.1:8787` (LAN-reachable for the phone). Live vault pull
  (components 102,200,201,205,300,304,305), Armor 3.0 triage:
  - **Verdict engine** (all in the HTML): groups pieces into niches, keeps the best
    per niche, junks outclassed copies. Tunable rules (Health-primary demotion,
    protect DIM favorites/loadout pieces).
  - **Set-bonus ratings** (4-piece / 2-pc only / Ignore / Undecided per set) change
    the grouping. **Gotcha that cost a day:** armor item defs have NO set hash —
    set membership lives in `DestinyEquipableItemSetDefinition.setItems`
    (set → item hashes). The slimmer builds the reverse map (`slim2-` cache;
    an old `slim-` cache gets patched in place, no manifest re-download).
  - **Exotic favorite-stat tuning:** per-exotic favorite stats, **max 2, ordered —
    first pick is primary, second secondary**; copies ranked by primary stat then
    secondary. Panel has per-class filter tabs. Diego's list is seeded as defaults
    in `DEFAULT_FAVS` (note the game spells it "Mataiodoxía" with í). Untuned
    exotics fall back to per-archetype niches and show under the **Pending**
    filter. Ratings + favorites persist (`vv-ratings` / `vv-exofavs`, localStorage
    + `window.storage` when present) and ride along in Export/Import ratings.
  - **Set drop locations:** each set row shows where it drops. Hand-curated map
    (`CURATED_SRC` in vault-verdict.js — short names like "Vanguard Ops") first,
    manifest collectible `sourceString` (majority vote across the set's pieces,
    junk "cannot be reacquired" strings filtered) as fallback. **Do not remove.**
    **+ "Bungie lists:" line (2026-12-13, Diego's yes):** `armorSetActs()` (weapon-sources.js) reads
    `DestinyActivityDefinition.rewards[].rewardItems`, maps each reward to its set via `setItems`, groups by activity
    type. PvP types (Crucible / Iron Banner / Trials / Gambit) show only the playlist; others list names when ≤3,
    else a count ("Strikes (25)") with a tap-to-open full list (`<details>`, hover doesn't work on a phone).
    Bungie's type "Mission" is labelled **Strikes** (Exodus Crash, The Arms Dealer…). Only activities still in the
    fireteam finder are named; "Quickplay" is never a name. Stored as `MANIFEST.sets[h].ba = {s, f}`; old slim7
    caches get it patched in place once (`setActsDone`, ~12 MB of tables). `/api/armor` sets carry `ba`; the page's
    `bungieLine()` hides it when it equals the label. 10 sets get a line today; Swordmaster has none (on no list).
  - **Weapon Watch (NEW — god-roll tracker, `/weapons`):** `/api/weapons` returns
    every vault/character weapon with its possible col-3/col-4 perk pools (from
    `randomizedPlugSetHash` of the 3rd/4th sockets in socket category 4241085061),
    the actual roll's perk options (component **310** reusablePlugs — multi-perk
    drops included), masterwork (plug pc `masterworks.stat.<stat>`), live stats,
    **statsMax** (highest possible per stat on that roll — live value + best
    barrel/mag swap, from plug `investmentStats` slimmed as `wi`), and lock state.
    **Perks are matched by NAME, not hash** — enhanced variants differ by hash.
  - Weapon Watch UI: collapsible card per watched weapon (tap header). "Edit
    tracking" holds the perk pools (tap: track → ★ high → off, 6 max), wanted
    masterwork, watched stats. Copies sorted by score (perk hit = priority 1/2,
    masterwork +1). Watched stats show the roll's max value, color-ranked across
    dupes: **gold = highest, teal = 2nd, red = 3rd, white otherwise**. Per copy:
    lock/unlock button (live Bungie `SetLockState` — the app HAS the write scope,
    verified; profile lags a few seconds behind), tag select (local overlay in
    `weapon-tags.json`, wins over the DIM tag which is also shown), checkbox for
    batch: select all / tag selected / lock-unlock selected / **junk all
    unselected**. Config: `weapon-watch.json` + `weapon-tags.json` (gitignored)
    via GET/POST `/api/watch`, `/api/tags`, POST `/api/lock`.
    New-drop detection/alerting is not built yet — see NEXT_PHASE.md.
  - Weapon Watch UX (refreshed): both pages share a top nav (`.nav`: Vault Verdict ·
    Weapon Watch). Perk pools are **always visible when a card is open** — the old
    collapsed "Edit tracking" disclosure was removed because a full re-render dropped
    its open state (perks appeared to close on every click). `render()` is split into
    `renderWatched()` + `renderAdd()`; `renderWatched()` saves/restores `window.scrollY`
    so perk/stat/tag toggles never collapse or jump. Collapsed cards show tracked perk
    names in the header. Rule of thumb for this file: **don't reintroduce a wholesale
    `innerHTML` rebuild on every interaction** — target the list that changed and
    preserve scroll.
  - **Copy-row layout (redesigned):** each copy is a 3-column CSS grid
    (`.copy` = `82px | 1fr | auto`, stacks to 1 col under 520px): **left** = score +
    `matched/selected` + direct tag chips; **center** = the roll (col3/col4 perks, stats);
    **right** = location · power · MW · DIM tag, then Lock + one smart move button. This
    replaced a left-packed flex row that wasted the right half of the card (Diego's
    "everything cramped on one side"). Top bar shows a live **"showing X of Y"** count so
    Sort / "only hits" visibly react even when a short watchlist makes them no-ops.
  - **Direct tag chips:** each copy has keep/fav/junk chips (`data-ctag`) — tap to set,
    tap the active one to clear (→ `none`). No checkbox needed to tag one copy. Batch
    tagging/locking now lives behind a **"Select multiple"** toggle (`selMode`): only then
    do per-copy checkboxes + the `.tools` batch row render.
  - **Smart Equip/Vault button:** one context button per copy — `→ Vault` when it's on a
    character, `Equip` when it's in the vault (never both). Same `/api/vault`+`/api/equip`
    as before.
  - **Scroll anchoring (`renderKeepingAnchor(hash)`):** selecting a perk/stat/MW changes a
    weapon's best %, which re-sorts the list and moved the open card mid-tap (Diego: "the
    window keeps changing"). Perk/stat/MW handlers now call `renderKeepingAnchor` — it
    records the edited card's viewport top, re-renders, and `scrollBy`s the delta so the
    card (and the perk under your finger) stays put. Verified 0px drift.
  - **Manifest slim5 (icons):** the slimmer now stores `icon` on every def (weapons +
    perk/MW plugs) and `screenshot` (`shot`) on weapons. `fetchWeapons` returns a
    `perkIcons` map (perk name → icon path) and a per-copy `mwIcon`. All paths are
    `www.bungie.net`-relative; load as plain `<img src="https://www.bungie.net"+path>`
    (local server tab, no CSP). Bumping slim4→slim5 forced one manifest re-download.
  - **New Drops dashboard (`/drops`, weapon-drops.html):** visual cards for *fresh* drops
    of watched weapons — weapon art background, rolled perk icons per column (wishlist
    matches highlighted gold, `.on` roll perks emphasized), masterwork icon, live stats,
    score/🎯 badge, and **Fav/Keep/Junk tag chips** (`/api/tag`) + Lock / smart Vault-or-Equip / Seen
    actions + "Mark all seen" + "god rolls only" filter. New-drop detection: `weapon-seen.json` (gitignored) seeds
    every current instance id on first fetch (nothing false-positive), then `fetchWeapons`
    flags any unseen copy `fresh:true`; `POST /api/drops/ack {ids?}` moves ids into seen
    (empty ids = ack all current).
  - **Live god-roll alerts (phase-2, shipped):** `pollDrops` in vault-verdict.js runs
    every 25s **while destiny2.exe is running**; for each `fresh`, unlocked copy of a
    watched weapon it runs the server-side `scoreWeaponCopy` (same 75% god bar). On a
    god-roll it: **auto-locks** the drop (SetLockState), **beeps the PC 3×**, and writes
    `drop-alert.json` `{until, weapon, perks, mw, stats, pct}`. `server.js` reads that file
    each tick (`activeAlert`): while live it renders `renderDropAlert` (render.js) instead
    of the rotation, sets `refresh_rate`/tick to 10s, and — key fix — sets `state.alerting`
    so that when the alert ends it **forces a normal redraw** (else the "no progress change"
    guard would hold the stale drop image). Verified end-to-end on the real ESP32 panel.
    **vault-verdict.js must be running while playing** for this to fire — now supported by
    `start-vault.ps1 -Install` (always-on launcher, mirrors start-display.ps1).
  - **TESTING HAZARD (learned twice):** never click real perk/tag controls in a test tab —
    they call the page's `const save()`/`saveTags()` and POST the whole shared config;
    `window.save` stubs don't bind. Test write-triggering UI with a read-only simulation
    (flip `wSort` to force the same reorder) and fix leaks by surgically deleting the one
    bad key from the current file. See the memory note.
  - **Reissued weapons merged (server):** a weapon reissued across seasons keeps its
    name/type but gets a new item hash, so it showed as duplicate entries. `fetchWeapons`
    groups defs by name+type+ammo+damage, unions the perk pools, and repoints every owned
    copy to one canonical hash (`versions` field counts how many merged). One card per
    weapon.
  - **Score is a weighted %-match** (`scoreCopy` in weapon-watch.html): matched weight /
    selected weight, where a normal tracked perk = 1, ★ high-priority = 2, wanted
    masterwork = 1, and each watched stat = 1 ("met" = this copy is the gold/highest for
    that stat among your copies). Shown as `NN% · matched/selected`. The **god-roll** flag
    (🎯) is deliberately NOT just 100% — it needs `GOD_MIN_SELECTED` (4) criteria tracked,
    `GOD_MIN_MATCHES` (3) matched, and `GOD_MIN_PCT` (75%, Diego's chosen bar). So one lone perk that matches
    reads 100% but never flags; a 6-perk+MW+stat wishlist hitting ~5/8 does. Those three
    constants (top of the script) are the tuning knobs and will drive the phase-2 TRMNL
    drop alert.
  - **Save safety:** `saveJsonSafe` copies `weapon-watch.json`/`weapon-tags.json` to
    `<file>.bak` before every overwrite. These files are SHARED live state Diego edits
    from his own browser — never blank the whole file to clean up; remove only specific
    keys and write the rest back.
  - **Build synergy (NEW):** legendary keepers get "Pairs with <exotic>" notes when
    their archetype stats match a tuned exotic's favorites (same slot excluded);
    keepers no tuned exotic favors demote to Review (`oSyn` rules toggle). Classes
    with zero tuned exotics are skipped. Caveat: while ALL stats are favored by
    some tuned exotic of a class (Warlock today), no demotion fires there.
  - **Equip / send-to-vault buttons (NEW):** each weapon copy row has **Equip** and
    **Vault** buttons next to Lock. Server endpoints `POST /api/equip` and `POST /api/vault`
    (in vault-verdict.js) take `{id, hash, own}` where `hash` is the copy's REAL item hash
    (`w.rhash`, preserved before the reissue merge overwrites `w.hash` with the canonical
    one — Bungie's TransferItem validates `itemReferenceHash` against the instance, so the
    canonical hash would fail). Vault = `TransferItem transferToVault:true` from the owning
    character (no-op if already in vault; Bungie refuses to transfer an *equipped* item, so
    it can't disturb the loadout). Equip: if the copy is on a character, `EquipItem` there;
    if in the vault, pull to the default character first, then equip. `LOCK_CTX` now also
    carries `byClass`/`clsById` maps (class↔characterId) to resolve source/target. Same
    write scope as Lock (MoveEquipDestinyItems — confirmed working).
  - **Fashion loadouts (`/fashion`, shipped; +Ghost/Vehicle 2026-07-05):** `fetchFashion` reads each
    character's equipped **armor + Ghost shell + Vehicle** (`COSMETIC_BUCKETS`: armor + Ghost
    `4023194814` + Vehicle `2025709351`) and pulls the cosmetic plugs — **shader** = plug
    `plugCategory` `shader`; **ornament** = `armor_skins_*` for armor, the **`hologram` (projection)**
    socket for Ghost (vehicles have shader only). Ghost/Vehicle item defs aren't in the slim manifest,
    so slot = the equipment item's `bucketHash` and name/icon come from a cached on-demand
    `itemDefLite(hash)`. `fashion.html` renders generically over `FASH.order`, so the Ghost/Vehicle
    rows + save/apply come for free. Save a named look (ornament + shader plug hashes per slot) to
    `fashion.json`; **apply** = `InsertSocketPlugFree`
    each saved plug into the equipped piece's cosmetic socket (skips already-set). No
    re-auth was needed — the token already has `AdvancedWriteActions` (confirmed: a no-op
    re-insert returned `1634 DestinyCharacterNotInTower`, a location error, not a scope
    error). **Apply only works in orbit** — Bungie returns `DestinyCharacterNotInTower`
    otherwise; the UI surfaces that as a banner. Endpoints: `GET /api/fashion`,
    `GET/POST /api/looks`, `POST /api/fashion/apply {characterId, look}`.
  - **Perk Finder (`/perks`, perk-finder.html — shipped 2026-07-04):** a pickable library
    of **every *legendary* trait perk in the game** (~229 after filters; `pc === 'frames'` only, so
    barrels/mags/stocks/grips are excluded; **exotic weapons skipped** (`d.tt===6`) since their
    perks are fixed intrinsics, not random rolls — Diego's call). Each perk shows a **popularity** bar split PvE (green) / PvP (red)
    and a raw count. **"Popularity" = the DIM community wishlist**, not light.gg (which has no
    public API). `buildPerkLibrary` (vault-verdict.js) merges the manifest perk list with
    `loadWishlist`, which downloads the aggregated **voltron** list
    (`48klocs/dim-wish-list-sources`, ~25MB), folds hash→name (enhanced + base variants share a
    name), and caches the compact result to `.dim-wishlist.json` (re-downloaded weekly).
    **Popularity algorithm (rewritten 2026-07-05 — old-perk inflation fix):** raw wishlist
    roll-line counts badly favored old perks — the voltron list accumulates many curator-submitted
    roll variants for the same long-lived weapons over years, so an ancient perk racks up dozens of
    near-duplicate entries while a perk added last season has had only months to accumulate any,
    independent of how good either currently is (this is what Diego flagged: "the older perks are
    very inflated"). Fix: `parseWishlist` now reads the wishlist's `item=<hash>` field (previously
    ignored) to track, per perk, the **distinct weapons** (by name, reissues folded) recommended for
    it, not a raw line count. `buildPerkLibrary` then computes, per perk, `poolN` (how many CURRENT
    weapons can roll it, from the existing pool-building loop) and `wcount` (how many of the
    recommending weapons still can, intersected with the current pool so `wcount<=poolN`), and sets
    **`pop` = the Wilson score lower bound** of `wcount/poolN` (`wilsonLB(successes,n,z=1.96)` — the
    same statistic Reddit uses to rank comments by rate-of-upvotes without letting tiny-sample items
    cheat to the top). This ranks by adoption *rate*, not raw magnitude, while still discounting
    perks with a thin sample (e.g. 1/1 weapons recommended ≠ automatically "100%"). Verified live:
    Kill Clip/Rampage/Outlaw (ancient, huge legacy pools) dropped to ranks #55/#87/#81 while Firing
    Line/Chill Clip/Frenzy (current, genuinely in-demand) now rank #1/#3/#4. The on-disk cache shape
    changed (`{weapons:[],pve:[],pvp:[]}` name-arrays instead of `{total,pve,pvp}` numbers);
    `loadWishlist` detects the old shape and force-refreshes rather than silently degrading to 0.
    **`pop` now drives sort order everywhere perks are listed** (Diego's ask): a shared
    `perkPopMap(e)` (reuses `buildPerkLibrary`'s cache) sorts `fetchWeapons`'s `cols` (the actual
    roll — shown in Weapon Watch copies, Weapon Vault inspect, New Drops, Perk Finder inventory
    card) and `pool` (full per-weapon pool — Weapon Watch tracker, Weapon Vault watch-picker), and
    `buildWeaponPools`'s pool (Perk Finder Farmable card), all most-popular-first.
    **Enhanced/base perk folding — `foldPerkName()` (2026-07-06):** every perk list dedupes by exact
    manifest name (enhanced + base normally share one) — Bungie's manifest breaks that for **Golden
    Tricorn** specifically (the enhanced version's name is literally "Golden Tricorn Enhanced", the
    only trait perk with a trailing "Enhanced" in the name). `foldPerkName()` strips that suffix;
    applied everywhere a perk is keyed by name (`buildPerkLibrary`, `fetchWeapons`'s roll/pool
    building, `buildWeaponPools`, `parseWishlist`, `loadClarity`). If a future season introduces
    another perk with this same manifest quirk, it folds automatically — no per-perk list to maintain.
    Endpoints:
    `GET /api/perks` (`?fresh=1` rebuilds) → `{perks,count,
    wishlistAt}`; `GET/POST /api/combos` → the user's saved combos (`perk-combos.json`,
    saveJsonSafe + `.bak`; stored `{name,role,slots:[[...],[...]]}`, back-compat for old flat
    `{perks:[...]}` → Slot 1). **Combo model = TWO SLOTS** (Diego's correction 2026-07-04): a
    combo is Slot 1 + Slot 2, each holding one or more *interchangeable* perks ("any of these");
    the user never picks a game column. **Match** is client-side (`scoreCopy`): a copy is a
    **full match only if it can put one Slot-1 perk and one Slot-2 perk in *different* trait
    columns at once** (tests both assignments against the copy's per-column `cols[0]`/`cols[1]`),
    so two perks stuck in the same column are NOT a combo — they read as a `½` partial. cyan
    "rolled now" = combo currently equipped on that copy. Sort: rolled → can-roll → partial, each
    by power, top 80. Combo tagged **ad-clear / pve / pvp / dps**. Verified live: Voltshot|Rolling
    Storm + Jolting Feedback → 5 full matches (Keening = Voltshot col3 / Jolting col4; Snipehunt
    rolled-now), Horror's Least correctly demoted to partial (both perks only in col4).
  - **Perk Finder match modes — Inventory vs Farmable (2026-07-04):** a toggle on the matches
    card. **Inventory** = the above (your owned copies). **Farmable** = which weapons in the
    *whole game* can DROP the combo — matches each weapon's full trait pool (`poolMatch`, same
    different-columns rule) from `GET /api/weapon-pools` (server `buildWeaponPools`: every manifest
    weapon's col-3/col-4 `frames` perks, reissues merged by name+type+bucket, ~1272 weapons, 535KB,
    lazy-loaded on first Farmable use). Owned weapons are badged "owned" and listed first; each row
    shows the weapon's drop source (`src`). Verified: Voltshot|Rolling Storm + Jolting Feedback →
    15 farmable weapons (owned Keening/Antedate/… first, then Arc Logic→The Moon etc.).
  - **In-game nameplate banner (2026-07-04, `banner.js` on every page):** Diego wants the app
    to look like his BrayTech character page — top banner with his emblem + name. `GET /api/account`
    (server `fetchAccount`, component 200) returns `{name, code, chars:[{id,cls,light,emblemBg,
    emblem,lastPlayed}]}` sorted most-recently-played first. `banner.js` paints the emblem
    background art + name (Aquarius) + ✦power + class + emblem dots to switch character, and the
    section nav right-aligned (BrayTech style). The old per-page top nav was removed in favour of
    this shared bar. Verified: banner + character-switch (Warlock ✦532 ↔ Titan ✦550) work on all
    pages, no content regressed. **Still open per Diego's ask** (surface, don't assume): a left
    filter rail (element/ammo/rarity like BrayTech) and a right power/currency rail — see NEXT_PHASE.
  - **Two sessions, same two complaints — how they were reconciled (2026-08-29):** The banner
    was fixed twice. `main` broke `#gbanner` out of each page's column (`width:100vw`,
    `.gb{max-width:1160px}`, `html{overflow-x:clip}`); this branch removed the cause instead —
    no page owns a width, so the banner inherits nothing inconsistent. **The shell was kept and
    the break-out dropped**, because `.gb{max-width:1160px}` would re-constrain the full-bleed
    nameplate and `overflow-x:clip` would mask the horizontal-overflow regressions the page sweep
    exists to catch. The two guardrails that asserted the old CSS were re-pointed at the rule
    rather than deleted. Everything else from `main` — the Apply-button fix, the live-DIM armor
    fix, `dimLoadoutCounts`, the sole-exotic and in-a-loadout junk rescues — is untouched and
    re-verified here (Apply button confirmed visible and disabled on a **cold** load in a real
    browser, per their rule 17).
  - **Armor reads LIVE DIM tags, and three safety nets came back to life (2026-08-29, from a
    parallel session — recorded here because it only had a NEXT_PHASE entry):** Diego — *"sync with
    dim not working appearantly, double check and fix"*. `fetchArmor()` read tags from
    `dimOverlay()`, a parse of the static `dim-data.json` export that **does not exist on his PC**,
    while `fetchWeapons()` had always used the live DIM API. **555 armor pieces carried DIM tags the
    app never displayed**, and 148 pieces sitting in DIM loadouts scored as 0. Armor now uses
    `dimTagsFresh(e)` plus a new cached `dimLoadoutCounts(e)` (2 min TTL, keeps the last good map on
    failure so a DIM blip cannot silently zero the in-a-loadout rescue). Verified: all 555 agree,
    0 mismatches.
    **Three declutter safety nets had never once fired** because all three key off `it.tag` / `it.lo`
    (DIEGO_RULES §4f rule 19): "you tagged it junk", "kept from junk: you tagged it favorite", and
    the DIM-loadout rescue. Any earlier claim that his review count was legitimately 0 was this bug.
    **Rules 20-21:** a DIM junk tag now drops to `review` (never written by Apply) when the piece is
    in a loadout or is the only copy of that exotic he owns, plus a final sweep so no exotic can ever
    have all its copies junked. The first live run caught 12 sole exotics and 19 in-loadout pieces
    carrying junk tags whose names match the unexplained 2026-08-23 bulk tagging, and the sweep
    caught 4 more where both copies were junk-tagged.
    Audit after the fix, all zero: exotics he would stop owning, equipped in junk, DIM-loadout in
    junk, favourite-tagged in junk, set slots broken, slots emptied. Apply dry-run 164 locked ·
    31 unlocked · **261** tagged (was 564 — 303 pieces already carried the right tag, which is what
    working sync looks like).
    **Worth Diego knowing:** the Armor Vault page now reflects his DIM tags, so its counters moved
    too; and the 2026-08-23 junk tags are still sitting in DIM — the app simply could not see them
    before. Clearing them in DIM is his call.
  - **Junk staging pushes ONE batch and then waits (2026-08-29):** Diego — *"Auto manager keeps
    pushing junk to my character every other minute - it should push junk pieces once and wait
    until I deleted and then push new ones."* Two compounding faults.
    **(1) It topped up rather than batching.** `need = cfg.junkStage - junkStaged[slot]` meant
    dismantling one piece caused the next pass, 60s later, to push one more — a permanent trickle
    instead of a batch. **(2) Postmaster junk was invisible.** A transfer into a full slot lands in
    the postmaster; those items are in the list with `loc:'postmaster'`, but "already staged" only
    counted `loc:'char'`, so they never counted and every pass piled more on top — unbounded.
    Reproduced against the old rules: pass 1 stages 15, Diego dismantles one, pass 2 stages 1
    again; and with 5 pieces already in the postmaster the old rule pushes 5 more *every pass*.
    **Now:** the decision is the pure, unit-tested `planStaging()`. A slot holding any pushed junk
    (character **or** postmaster) is left completely alone; a slot holding none gets one fresh
    batch of `junkStage`. Measured after the fix: 15, 0, 0, 0, 0 across five passes; dismantling
    4 of 5 still pushes nothing; clearing all 5 delivers a fresh batch to that slot only.
    A latent bug fell out of it too — the spill lookup could pick the **same** piece to vault twice
    in one run, because nothing excluded pieces already queued; it now can't.
    The run log gains a `wait` action ("waiting on you"), shown on the Auto-Manager page, and the
    one-line summary says how many slots are waiting. 13/13 assertions.
  - **DIM troubleshooting is fully automatic (2026-08-29):** Diego — *"I want you to fully
    automate this troubleshooting so you can do without my intervention."* Nothing about DIM now
    requires him to run anything. `dim-diagnose.js` holds the whole diagnosis as one pure
    function; `dimSelfHeal()` in the server runs it **20 seconds after boot**, then a 15-minute
    timer re-runs it **only if the last check failed or is over an hour old** (so about hourly when
    healthy), and **on a failed DIM tag read, at most once per 5 minutes**. It applies the fix it can, and re-verifies by doing
    a real tag read — so a healed sync is immediately correct, not merely quiet.
    **What it repairs unattended:** a token DIM rejects (cleared, re-minted); a
    `platformMembershipId` DIM refuses (corrected from the token's own `profileIds`); a token
    issued for a different app or a different Bungie account (cleared); an unusable DIM app on
    `OriginMismatch` (re-registered, old `.dim-app.json` kept as `.bak`).
    **The one case it cannot fix** is Diego's Bungie login lapsing — no code can — and it says so
    in plain words instead of a 401 in a log.
    **Where he sees it:** a **DIM sync** card at the top of `/settings` showing Working / Repairing
    itself / Needs you, when it last checked, and what the last automatic fix was, plus a "Check
    now" button; `GET/POST /api/dim/health`; and the banner chip, which reads "DIM sync error"
    rather than a vague red dot.
    **Verified** against a stand-in DIM driving the real `dimSelfHeal`: a wrong profile id, a
    mismatched app key and an `OriginMismatch` each repair themselves end-to-end and repopulate
    the tag cache; an expired Bungie login is correctly reported as needing him. 12/12 assertions,
    plus 9/9 on the 401-recovery path.
  - **DIM sync can recover from a rejected token, and says when it can't (2026-08-29):**
    **Correction first: this was NOT what Diego was seeing.** His actual fault was found in a
    parallel session and is fixed on `main` — `fetchArmor()` read tags from the static
    `dim-data.json` export, which does not exist on his PC, so 555 tagged armor pieces showed as
    untagged (see the 2026-08-29b entry). What follows is separate hardening of the same
    subsystem: a real defect, found by reading DIM's source, that would have bitten later. The
    two compose — armor now reads live tags through `dimTagsFresh`, which is the call this
    hardening wrapped.
    Read against DIM's own server source
    (`github.com/DestinyItemManager/dim-api`, commit `826bcc2`), the shape of the bug is this:
    `GET/POST /profile` answers **401** for five distinct reasons — `OriginMismatch`,
    `ApiKeyMismatch`, `UnknownProfileId`, an expired/invalid JWT, and `WebAuthRequired` — and
    **none of them make our cached token look invalid**, because `dimAuth` only checked its
    `exp`. So the server re-sent the same dead token every 30 seconds indefinitely,
    `dimTagsFresh` swallowed the error into `DIM_LAST_ERR`, and the app went on serving the
    cached tag map. The only thing that ever cleared `.dim-token.json` was a re-login through
    `/setup`. **Sync could be dead for weeks and the UI looked normal.**
    **Fixed:** every DIM call now goes through `dimCall()`, which on a 401 drops the token,
    re-authenticates once, and retries; if a *brand-new* token is refused too it sets a 10-minute
    `DIM_RETRY_AFTER` backoff and writes a `DIM_LAST_ERR` naming `dim-doctor.js`, instead of
    hammering DIM and Bungie. A successful read clears the backoff.
    **Also fixed — the wrong-profile trap:** `dimAuth` picks `platformMembershipId` from
    `primaryMembershipId`, else the first membership Bungie lists. DIM only accepts a profile in
    the token's `profileIds` (`api/utils.ts` → `checkPlatformMembershipId`), and with cross-save
    or a leftover membership from an old platform those can differ — a permanent 401 with no way
    to self-correct. The token is a JWT, so `dimAuth` now decodes it (no secret needed) and, when
    our pick isn't in `profileIds`, uses the profile DIM named (they arrive primary-first).
    **Verified** against a stand-in DIM server exercising the real `dimAuth`/`dimCall`: a 401 on
    a cached token self-heals and reads its tags; a refused profile id is corrected to the one
    DIM named; a persistently-refused token re-auths exactly once, stops after two attempts, and
    the backoff suppresses further calls. 9/9 assertions.
    **And made visible:** a DIM failure used to show only as a red dot on the "Updated" chip,
    which reads as "data is a bit old" — that is how this went unnoticed. The chip now reads
    **"DIM sync error"** with the DIM error and the fix in its tooltip.
  - **ONE page shell for every page (2026-08-28, `theme.css` + `banner.js` + `<main class="page">`):**
    Diego: *"make them all consistent, banner size, positioning, right now every page behaves like an
    independent style and this is ugly."* He was right — every page used to set its **own**
    `body{padding}` and its **own** `body{max-width}` at its **own** breakpoint (880 / 900 / 1000 /
    1080 / 1100 / 1160 / 1180 / 1280px), so at a 1440px window the banner measured 856 / 976 / 1056 /
    1076 / 1136 / 1156 / 1256 / 1416px wide and started at x = 12 / 92 / 142 / 152 / 182 / 192 / 232 /
    292px depending on which tab you were on. `h1` was 20px on one page, 22px on seven, 32px on two;
    body text 14 / 15 / 16px; `.disp` was uppercase on six pages and mixed-case on five (only those
    six declared it locally); `setup.html` even loaded `theme.css` *before* its own `<style>`, so the
    shared skin lost the cascade there.
    **How it works now** — three pieces, no per-page geometry anywhere:
      1. `theme.css` owns the shell: `--page-max:1240px`, `--page-pad:16px`, `--page-bottom:84px`,
         `body{margin:0;padding:0 0 var(--page-bottom);max-width:none;font-size:15px}`, and
         `.page{max-width:var(--page-max);margin:0 auto;padding:0 var(--page-pad)}`. `h1` (24px),
         `.sub`, and `.disp` (uppercase; `input.disp` exempt so a typed build name isn't shouted)
         are sized here and **only** here.
      2. `banner.js` renders the banner as **two full-bleed strips** — the emblem-art nameplate, then
         the 10 section tabs on their own strip. Each centres its contents in `.gb-in`, which uses the
         same `--page-max`/`--page-pad` as `.page`, so the banner, the `<h1>` and the content all line
         up on one left edge. The tab strip is **one non-wrapping row** (`flex-wrap:nowrap` +
         `overflow-x:auto`); it used to wrap to 2 rows on every page and to different heights on
         different pages. On a phone it scrolls sideways with a fade on the right edge, and the active
         tab is `scrollIntoView`-ed so you can always see where you are.
      3. Every page (all 10, plus `setup.html`) wraps its content in `<main class="page">` and no
         longer declares `body{max-width}` or `body{padding}`. `settings.html` / `auto-manager.html`
         keep a 900px form column but it is now **left-aligned** with the banner instead of separately
         centred; `setup.html` gained a static nameplate strip of identical geometry (it has no account
         yet, so no `banner.js`) and lost its rounded corners so it matches the square house style.
    Vault Verdict's armor list (`#list`) became a responsive grid — it used to be a single column
    capped at 880px and now flows into 2 columns at the shared width, 1 on a phone.
    **Verified** with headless Chromium at 1440×900 and 390×844 on all 11 pages: banner box
    `x=0 w=viewport h=93`, inner column `x=100 w=1240`, tab strip `h=41`, `h1` at `x=116 y=154` at
    24px, body 15px — **identical on every page**, one row of tabs everywhere, zero horizontal
    overflow, and no new console errors versus the pre-change baseline.
    `node tests/guardrails.js --static` grew checks that fail the build if any page declares its own
    `body{max-width}`/`body{padding}` again or drops its `<main class="page">` wrapper.
  - **One source of truth for the skin — 430 dead declarations deleted (2026-08-28, follow-up
    to the shell):** the pages were carrying a second, *losing* copy of the theme. Nine of them
    declared their own `:root` palette; `theme.css` loads after every page's inline `<style>`, so
    its values always won and the copies did nothing — editing a page's `:root` was a no-op, which
    is exactly how `artifacts.html` ended up calling `var(--void)` when **no file defined `--void`**
    (its Void filter chip rendered with a transparent fill and a near-black border; fixed here).
    The same was true of the component rules: `.btn` was re-declared on nine pages with its own
    background/border/colour/padding/font, and `theme.css` overrode every one of them.
    **What was done:** the 11 tokens the pages declared that `theme.css` did *not* have
    (`--void --arc --kinetic --stasis --strand --exotic --fav --und --el --pve --pvp`) moved up
    into `theme.css`; all nine page-level `:root` blocks were deleted; and every page declaration
    that `theme.css` already overrode was stripped (`.btn` collapses to `cursor:pointer`,
    `.btn.sm`/`.btn.mut`/`.btn.red`/`.tab.on` disappear entirely, `.card` keeps only its padding).
    The orphaned `.nav`/`.nav a` rules from the pre-banner top nav went too. **430 declarations,
    218 net lines.**
    **Proof it changed nothing:** a computed-style fingerprint of all 1535 elements on all 11 pages
    (26 properties each) is byte-identical before and after, and so is a hover/focus fingerprint of
    every `.btn .btn.sm .btn.mut .btn.red .tab .chip .pk select input a` on every page. `--void`
    is the one deliberate difference.
  - **Static assets are cached and revalidated (2026-08-28):** `theme.css`, `banner.js` and
    `perktip.js` went out with **no `Cache-Control` at all**, and every HTML page hit did a fresh
    `fs.readFileSync` off disk. Both servers now share the same pattern: read once, keep it in
    memory, re-read only when the file's **mtime** changes, and send an **ETag** — so Diego's
    "edit HTML/CSS, hard-refresh, no restart" workflow still works exactly as before (verified: an
    edit is picked up live, the ETag changes, the new bytes are served). CSS/JS get
    `max-age=60, must-revalidate`, fonts keep `max-age=604800`, HTML gets `no-cache` (always
    revalidate — a 304 still saves the whole body). **34.6KB of shared CSS+JS stopped being
    re-sent on every tab switch**, plus the HTML body when unchanged.
  - **The TRMNL display's SETTINGS PAGE ONLY joined the suite (2026-08-28):** `/settings` on
    port 3000 was a light-grey Arial page with rounded cards. `server.js` now serves `/theme.css`
    and `/fonts/` itself (cached, ETag) and renders that one page through a
    `shell(title, active, body, extraCss)` helper: same nameplate strip, same single-row tab bar,
    same `.page` column, same square dark cards. Measured identical to the 8787 pages at 1440×900
    and 390×844. Verified functionally end-to-end: driving the real page changed rotation 30→120s,
    description size 25→32, and enabled Quests at 5 per screen, and `GET /api/config` confirmed
    all three landed.
    **The status page at `/` was ALSO restyled in the first pass and then reverted** — Diego
    2026-08-28: *"you can change the settings page, but not the terminal, it works well and I
    didn't ask you to change that."* It is byte-identical to its pre-branch markup again, and
    `tests/guardrails.js` now fails if anyone moves it onto the shell. The phone `/display` page
    was never touched. **Neither was the e-ink render** (`render.js` → SVG → 1-bit BMP → the
    panel): `/screen.bmp` from the pre-branch commit and from this branch are byte-for-byte
    identical (48,062 bytes, sha256 `7856a68a…`), and `/api/display` + `/api/setup` — the
    endpoints the physical panel calls — return the same fields.
  - **Two smaller unifications (2026-08-28):** the right-hand control rail is one `--rail` token
    (340px) instead of 320px on Weapon Vault and 360px on Perk Finder; and a bare `h2` is 14px in
    `theme.css` instead of 15/13/12px on three pages (scoped `.card h2` / `.panel h2` / `.step h2`
    / `.mbox h2` are component headings and keep their own size).
  - **Smart exotic swap (2026-07-04, `smartEquipWeapon` in vault-verdict.js, used by `/api/equip`):**
    Bungie AUTO-unequips an existing exotic when you equip a 2nd one, but leaves the freed slot
    however it likes. To control it we equip a matching-ammo legendary into the old exotic's slot
    first, THEN the chosen exotic. **CRITICAL (learned from a live failure):** the replacement must be
    one **already on the character — NEVER a vault pull**. Bungie forbids vault transfers inside
    activities (`DestinyCannotPerformActionAtThisLocation`); the first version's vault-fallback hit
    exactly that error where DIM's plain equip works, because DIM never transfers. `pickSlotLegendary`
    now checks the character first; if the only option is in the vault it tries but **falls back to a
    plain equip** (letting the game move the old exotic, like DIM) so it always succeeds; if there's no
    spare at all, plain equip. `POST /api/equip {id,hash,own,dryRun}` — `dryRun:true` returns the plan
    `{swap:{removed,added,fromVault?,note?}}` without moving anything (USE THIS to test — never fire
    real equip/transfer writes on his account in testing). `hash` must be the copy's REAL hash
    (`rhash`). Verified via dry-run: Khvostov (Kinetic) equipped → equip an Energy exotic plans remove
    Khvostov → add Seventh Seraph Carbine (on-character Kinetic legendary, no vault transfer).
  - **Perk hover popup — redesigned (2026-07-05, `perktip.js`):** hovering any perk (Weapon Watch
    pools/rolls, Perk Finder rows, Weapon Vault inspect) pops the sectioned card described in the
    files table — **in-game description** (manifest `dsc`) up top in an inset box, then the **community
    insight** as cleaned, coloured bullets. Insight source = **Clarity** (`loadClarity` downloads
    `.../descriptions/dim.json` weekly → `.clarity.json`); `insightBullets` serves curated
    `.clarity-clean.json` bullets else the **lossless** `cleanClarityBullets` fallback. The slim
    manifest stores each plug's `dsc` (**bumped slim5→slim6**, one-time re-download; ~1169 Clarity
    perks, 307 descriptions). `/api/weapons` → `perkDescs` + `perkInsights` (bullets `[{type,text}]`);
    `/api/perks` adds `dsc` + `insight` bullets per perk. **Never-drop-info rule** (Diego): audit via
    `scratchpad/gen-report.js` — it flagged and we fixed two silent-drop bugs (the fallback 5-sentence
    cap; the editorial filter eating whole data bullets). Now 0 real number-drops across 278 perks.
    Colours/symbols/layout were locked with Diego over ~8 live in-browser mockups. **TODO: localisation**
    — everything API-derived (manifest text, Clarity insight) must be pulled per-locale for pt-BR +
    future langs; see NEXT_PHASE l10n spec. Curated English bullets are en-only.
  - **Weapon Vault tile score = THE ACTUAL ROLL (2026-07-09, Diego: "I never care about the weapon's
    potential, the only score that's important is the actual roll"):** the old pool-based `favScore`
    (favorited perks ÷ the weapon's whole trait pool) is GONE from the UI. `fetchWeapons` now computes
    **`w.rollScore` per copy, server-side, once** — watched weapon → tracked-perk match %
    (`scoreWeaponCopy`); anything else → grade-normalized ★-favorite score of the roll (`favRollScore`,
    100% = 3★ favorites in both columns), floored at `thr.comboFloor` when the roll completes a saved
    Perk Finder combo (`w.comboFloored`). Also `w.rollBasis` ('watched'|'favorites'). **The Auto-Manager
    consumes the same `w.rollScore`** (`autoDecide(w, def, thr)` no longer recomputes) so the number on a
    vault tile and the number in the /auto log can never disagree. Weapon Vault: tile % (score mode is
    always available now, no favorites required), Min-score slider, and the `Roll score` sort all use it;
    tile tooltip shows the basis. Cache rule: POSTs to `/api/watch`, `/api/favorites`, `/api/auto`
    (comboFloor), `/api/combos` all null `wcache` because rollScore is baked into the weapons payload.
    Perk Finder's 3-star grading (`perk-favorites.json`, weights 1★=1 · 2★=1.5 · 3★=2) is unchanged and
    is what feeds the favorites-basis score. **Tracked-perk union (2026-07-16, Diego: "app is not
    considering the tracked perks to score unwatched weapons — afraid it will junk actual good rolls"):**
    when scoring UNWATCHED weapons, every perk tracked on ANY watch config counts as at least a **2★
    favorite** (explicit 3★ stars win; built as `favEff` in `fetchWeapons` right before the score loop).
    22 tracked perks had no ★ at all (Slideshot, Snapshot Sights, Keep Away, Stopping Power, Lucky
    Shot…), so unwatched rolls carrying them read 0–50% = junk band. 2★, not 3★, on purpose: two
    tracked perks = 75% — above the unwatched junk bar (60) but below keep (80) and favorite (90), so
    tracking alone can never mass-keep/favorite. Verified live 2026-07-16 (old 8787 vs patched 8788):
    118 affected copies, junk band 150→122, keep band 178→263 (3★ + tracked = 88%), favorites 119→119.
    **BEST-OF-BOTH for watched weapons (2026-07-16, Diego picked it from the scoring-review options):**
    a WATCHED copy's `w.rollScore` = max(tracked-perk match %, ★-favorite score) — found by auditing
    his manual tags: 23 of his 41 low-scoring keeps were watched weapons with great ALTERNATE rolls
    (Fatebringer Timelost read 22% while rolling Kinetic Tremors + Firefly, both his 3★; now 100%).
    New per-copy fields: `w.watchScore` (raw tracked-match %), `w.rollVia` ('perks'|'stars' — which
    side won; vault tile tooltip shows "watched · via ★ favorites"). GUARDRAIL: auto-favorite still
    requires the RAW tracked match ≥ thr.fav (folded into `favEligible` in `autoDecide`, so the
    dedup's `isFav` inherits it) — without it 64 watched copies would have crossed 90% via stars.
    Verified by dry-run: 0 star-rescued copies favorited; only 2 favorites, both legit unwatched 100%s.
    Manual keeps scoring <60 dropped 41→18 (the rest are one-good-column raid/adept keeps — see
    NEXT_PHASE "replaceability guard" idea, not built, Diego didn't pick it).
  - **First-run setup wizard + SETUP MODE (2026-07-17, "my friend is interested in utilizing the
    app"):** `vault-verdict.js` now BOOTS WITHOUT `.env` instead of crashing — `main()`'s `const e`
    became `let e` (null = setup mode); a request-handler gate 302s every page to `/setup` and
    answers `{setup:true}` on `/api/*` (whitelist: /setup, /api/setup, /api/status, theme/banner/
    fonts); all four background pollers (`pollDrops`, background refresh, `checkBuilds`, `autoTick`)
    no-op while `e` is null. The wizard's endpoints (`/api/setup/status|keys|bungie|dim`) write
    `.env` / `tokens.json` / `.dim-app.json` / `.dim-token.json` and REASSIGN `e` live — no restart.
    A NEW Bungie login clears `wcache`/`cache` + deletes the DIM token (it belongs to the previous
    account). OAuth flow is unchanged from auth-and-snapshot.js (authorize on bungie.net → paste the
    landing address → code exchange); DIM app registration uses a random `vault-verdict-XXXXXX` id
    to dodge global id collisions. Verified on an isolated no-.env instance (port 8790): gate 302s,
    api gated, keys→env transition live, garbage-URL errors clean, all-green `ready:true`, both
    wizard states screenshot-checked. Friend distribution: GitHub ZIP is clean (personal data all
    gitignored) + Diego privately sends `.env` and `.dim-app.json` (see `docs/FRIEND_SETUP.md`).
  - **Perk Finder "★ Rate ungraded" review (2026-07-16, Diego picked it):** a toolbar button (shows a
    live count) opens an overlay listing every trait perk that appears on rolls Diego HAND-tagged
    keep/favorite (app-applied favorites excluded via `w.autoFav`) but has **no ★ grade and isn't
    tracked** on any watched weapon — i.e. perks the Vault score is blind to (found 106: Rangefinder
    on 18 kept rolls, Adagio 15, Swashbuckler/Eye of the Storm 14…). Rows show icon, count, up to 3
    example weapons, and the standard 1–3★ widget; grading writes the normal `/api/favorites` map
    (server nulls `wcache`, so scores refresh on next fetch). All client-side in `perk-finder.html`
    (`perkGaps()`/`renderGaps()`/`updateGapBtn()`, `#gapOv` overlay) — computed from the already-
    fetched `/api/weapons` + `/api/watch` + FAV; list is snapshotted on open so rows don't jump
    away mid-grading. No server change, no restart needed. **2026-07-17 fix (Diego: "erroneously
    you included exotic perks and weapon frames… heavily inflating it"):** the list is restricted
    to LEGENDARY weapons (tt 5) and to perks present in the curated trait library LIB (the
    `pc==='frames'` manifest rule from 2026-07-04's "drop exotic perks" ruling) — count 106 → 68.
    All Diego rulings now live in **`docs/DIEGO_RULES.md`** (created same day at his request).
  - **Perk Finder weapon cards + tag filter (2026-07-05, perk layout redone 2026-07-05 night):** click a
    **Best-Match** weapon (Inventory) → a smart card — perks cols 3/4 **side by side, listed vertically**
    (`.cols2`/`.pool.vert`, same layout as Weapon Watch's tracker; was stacked `.wccol` blocks), rolled perk
    lit cyan, MW, kills, power/element/lock — + **Equip / To Vault / Lock / Keep / Fav / Junk** (ported from
    `weapon-vault.html` `inspect()`; same `/api/equip|vault|lock|tag`). Click a **Farmable** weapon → a card
    of all rollable perks in the same side-by-side layout, **tap to cycle track → ★ high priority → off**
    (6 max — was a binary checkbox) → **Save to Weapon Watch** (merges into `weapon-watch.json`, keyed by
    the pool's weapon hash, priorities preserved; verified it preserves existing entries). A **perk
    tag filter** (chips: Damage/Reload/Stability/Handling/Range/Ability/Ammo/Healing + element verbs
    Jolt/Scorch/Slow/Sever/Volatile) narrows the library; tags come from `/api/perks` (`tagsFor` classifier
    over perk name + dsc + insight). Perks in the cards keep the `perktip.js` hover (`data-pn`).
  - **Weapon Watch top search + source filter (2026-07-04):** one search box at the **top** narrows
    **both** the watched list and the add list, matching name/type/**source** — so `crucible`, `iron banner`,
    `raid`, `trials`, `nightfall`, `dungeon`, `gambit` all work (matches the manifest `src` string;
    raid weapons read e.g. `"Vault of Glass" Raid`). Shared `matchesQuery(d)` helper over n/ty/src/slot/ammo/dmg.
    **Punctuation-insensitive (2026-07-06):** search is normalized through `normQ()` (strips `'`/`'`)
    on both the query and the target string, so typing `archons thunder` (no apostrophe — how most
    people type) still finds `Archon's Thunder`. Diego reported the weapon as "not present"; it was
    always in the data (owned + all-weapons lists both had it) — only the search was punctuation-
    sensitive. Same `normQ()` pattern applied to `weapon-vault.html`'s tile-grid search and
    `vault-verdict.html`'s Armor Vault search (both had the identical latent bug).
  - **Weapon Vault character layout (2026-07-04/05):** the equipped weapon renders **~1.7× the tile**
    (`.wgrid.eqbig`) — Diego confirmed this is correct. The character's **inventory** below it is a
    **3-column grid** (`.charside .wgrid` = `repeat(3,90px)`) to match his in-game/BrayTech character screen
    (he sent a picture; the earlier 5-column inventory was the thing he meant by "3×3", not the equipped tile).
    The shared **vault** stays on the right, capped to 3 rows. The character inventory is now also
    capped to a true 3×3 (`.invcap`, fixed 2026-07-05 — see the postmaster note above).
  - **Weapon Vault manager batch (2026-07-05, watch-picker redone 2026-07-05 night):** inspect card shows
    perks/MW/kills/element + Equip / To Vault / Lock / Keep / Fav / Junk (`/api/equip|vault|lock|tag`) AND
    a **watch-perk picker** — **Column 3 | Column 4 side by side, perks listed vertically, tap to cycle
    track → ★ high priority → off** (`.cols2`/`.pool.vert`/`.pk.t1`/`.pk.t2`, matching Weapon Watch's
    tracker exactly — was a flat wrapped row of binary chips) → Save to Weapon Watch, 6-perk cap with the
    same "6 max!" feedback. `pickSet` (a plain Set) became `pickPerks` (`{name:1|2}`) so priority actually
    saves. **Gotcha:** the click handler must NOT call `inspect()` again to re-render — `inspect()`
    re-derives `pickPerks` from the *saved* WATCH config every time, so re-opening the card would wipe an
    unsaved edit; the handler instead mutates the clicked button + the `#wpcount` counter directly.
    **Trait Columns 3 & 4 side by side** (`.ispcols2`, the read-only roll viewer, unchanged), perks
    vertical. **Equip make-space:** `smartEquipWeapon` vaults an unlocked weapon from a FULL slot
    (1 equipped + 9 stored) before pulling from the vault — the real reason equip failed; card reports
    "vaulted X to make room". **Clean inventory** rail control (Weapons/Armor/Both) → `cleanInventory`
    + `POST /api/clean-inventory {characterId,kind}` vaults every unequipped weapon/armor for the
    selected guardian. **Official element icons** on tiles (`loadDamageIcons` → `DamageTypeDefinition`
    icon, `def.dmgIcon`, `.wt .elic`). **Weapon-type filter + sort-by-stat dropdowns** (`fType`,
    `statSort` over `statsMax`). **Filter fix (2026-07-05 late):** `chipRow` uses `el.onclick=` (not
    `addEventListener`) so re-running it on every `load()` no longer stacks duplicate handlers (that
    double-bind was why chips did nothing / didn't highlight). **Quick filters now HIDE non-matches**
    (name/type/element/ammo/rarity/tag → `passQuick` fail = `continue` in `render()`, real narrowing);
    the **combo + min-score** overlay still dims/floats matches (`softActive`), with `only matches`
    to hard-hide those. `capVaultRows`→ generalized `capRows(sel)`, applied to both the vault and the
    character inventory (`.invcap`, capped to a 3×3). **Postmaster split out:** `fetchWeapons` tags
    `loc:'postmaster'` when live `it.bucketHash===215593132` (postmaster lives in
    `characterInventories`, so it used to inflate the char inventory to >9 — the "14 tiles" bug); the
    UI shows a separate **"Postmaster · N"** subcol so the real inventory is a true ≤9 (3×3).
  - **Weapon Watch + popup polish (2026-07-05):** copies within a weapon sort by **tag**
    (favorite→keep→none→junk, then score); a **"Junk untagged"** top-bar button mass-junks every
    untagged copy (DIM write + confirm). The perk hover popup (`perktip.js`) now waits **400ms**
    (`HOVER_DELAY`) before showing. God-roll drop alert fires **once per drop** (`ALERTED` Set in
    `pollDrops` — it was re-firing every 25s because a fresh drop stays flagged until acked).
  - **Weapon Watch copy table redesign (2026-07-06, Diego's ask — "it's small, not organized, not
    following the organization seen in other sections"):** the old copy row was a cramped 3-column
    grid at 10-12px font packing 10+ fields together. Presented 3 mockup directions as Artifacts
    (sample data); Diego picked **the organized table** (explicit column headers: Score | Column 3 |
    Column 4 | Stats | Location/Kills | Actions), then asked for corrections, all shipped:
    - **Full stat names, never abbreviated** (Range/Stability/Handling, not RNG/STB/HND).
    - **MW badge rides inline with its actual stat**, not a disconnected line. Gotcha: the copy's
      real masterwork (`w.mw`) is a lowercase plug identifier (`"charge_time"`, `"reload"`) while
      watched-stat names are Title Case (`"Charge Time"`, `"Reload Speed"`) — they don't match as
      plain strings, and a couple don't even follow a simple case-conversion rule. Checked directly
      against the manifest (every `weapons.masterworks.stat.*` plug's display name) rather than
      guessed: `MW_STAT_NAME` maps `reload→"Reload Speed"`, `projectile_speed→"Velocity"`,
      `damage→"Impact"`, `accuracy→"Accuracy"` (the plug's own tier text says "Target Acquisition",
      but the actual stat key used by `w.stats`/`w.statsMax` is "Accuracy" — don't trust tier-text
      flavor strings for this mapping). If the copy's real MW stat isn't in the watched-stats list,
      it falls back to its own "MW <name>" line so it's never silently dropped. Computed **per copy**
      (each copy can have a different real masterwork), not per weapon.
    - **Current → best-possible per stat** (`46 → 52`) when a barrel/mag swap could push it higher;
      just the number when already at the ceiling. Verified: ranking (gold/teal/red) and the god-roll
      criteria check both key off `statsMax` (the best-achievable value across every barrel/mag
      option in both sockets, summed — confirmed equivalent to trying every combination since barrel
      and magazine stat contributions are independent), never the live/current value alone.
    - **Kill tracker** added per copy (was missing entirely before).
    - Tag-priority sort (already shipped 2026-07-05, confirmed unchanged: favorite→keep→none→junk).
    Body widened to 1080px to give the table room. Verified against live data via direct DOM
    inspection (not just visually): MW badge landed on the correct per-copy stat, fallback line fired
    correctly when the real MW wasn't a watched stat, sort order held for a 4-tag-variety weapon.
  - **Server stability (2026-07-05):** global `uncaughtException`/`unhandledRejection` handlers keep
    the server alive on any stray error; EADDRINUSE retries are **bounded** (exit after ~20s, no zombie
    procs); server binds **dual-stack** `listen(PORT,'::')`. The launcher (`start-vault.ps1`) restarts
    node 5s after any exit. **Restarting the server = a ~5s offline blip; UI/HTML changes need NO
    restart (served from disk). Don't kill-and-relaunch to deploy HTML.**
  - **`node vault-verdict.js` now honors `PORT` + `VV_CACHE_DIR` env vars** (default 8787 /
    `vault-manifest-cache/`) so a throwaway test instance can run on another port with an isolated cache
    without touching the always-on server.
  - DIM overlay (armor): optional `dim-data.json` (tags + loadouts) merges into verdicts.
  - **DIM two-way tag sync (weapons, shipped):** Weapon Watch keep/favorite/junk tags are
    synced live with DIM's cloud. `vault-verdict.js` holds a small DIM Sync API client:
    `dimAuth` (exchanges the Bungie token for a ~30-day DIM token, cached in `.dim-token.json`;
    app key in `.dim-app.json`), `dimReadTags`, `dimWriteTag`. `fetchWeapons` pulls live DIM
    tags into each copy's `w.tag`; `GET /api/tags` serves them (source of truth); `POST
    /api/tag {id,tag}` writes ONE tag to DIM (`none` → `tag:null` clears it). The chips/batch
    UI call `/api/tag` per item — no whole-file overwrite (kills the old clobber hazard).
    Falls back to the `weapon-tags.json` mirror if DIM is unreachable. **Bootstrap:** Diego
    ran `node dim-probe.js` once to register the DIM app (agent's sandbox blocks sending the
    Bungie token to a third party; the server process is not gated). Verified: 992 tags read,
    reversible write. The "Copy junk DIM query" button remains as a manual export too.

  - **BUILD CRAFTER (`/builds`, shipped 2026-07-12 evening — Diego's plan-mode session):** a
    DIM-Loadout-Optimizer-like system, "similar but better". Everything verified on an isolated
    8799 instance + real browser (0 console errors); server-side lives in one
    `// Build Crafter` section of vault-verdict.js.
    - **Subclass catalog (`GET /api/subclass-catalog`, `buildSubclassCatalog`):** supers /
      grenades / melees / class abilities / movement / ASPECTS / FRAGMENTS per class+element,
      with official Bungie icons+names+descriptions — ALL already in the slim manifest (every
      plug item is kept). **Manifest quirks (hard-won):** stasis aspects are pc
      `<cls>.stasis.totems`, stasis fragments `shared.stasis.trinkets`; per-class prismatic
      grenades `<cls>.prism.grenades` (exclude `prism_grenade` transcendence); an aspect's
      FRAGMENT-SLOT COUNT is its investmentStat hash **2223994109** (in `wi`) — so no
      itemType-16 subclass fetch is needed. Lists deduped by name.
    - **builds.json** (gitignored, saveJsonSafe): `{v:1, builds:[{id,rev,name,cls,classType,
      elem,plugs{super,grenade,melee,classAbility,movement,aspects[≤2],fragments[≤cap]},
      exotic{hash,slot},prio[6 ordered stat keys],min{},max{} (0-200),watch,draft,src,dimId,
      notes}]}`. `rev` bumps on any scoring-relevant edit (cls/exotic/prio/min/max via
      `upsertBuild`) which orphans that build's seen-keys → full re-check, feed-only.
    - **Upgrade engine (v1, greedy per-slot — deliberately explainable):** `championSet` =
      exotic anchor fixed in its slot + best non-exotic per other slot by the build's weighted
      priorities (PRIO_W [10,6,3,2,1,.5]; separable → greedy is optimal for the uncapped
      score). `isUpgrade`: tier 1 = reduces min-target deficit (wins outright), tier 2 =
      raises the max-capped weighted sum by >1; never a second exotic; never moves away from a
      min. Known tier-1 tradeoff: a min-gap closer can drop other (min-less) stats — the text
      says so honestly; protect a stat by giving it a min. Verified vs a hand-check.
    - **Background watcher (60s in main(), separate from autoTick):** evaluates each piece
      ONCE per build+rev (`builds-seen.json`), appends explained entries to
      `builds-alerts.json` (cap 200, in-memory mirror for /api/status), and for a FRESH drop
      while gameUp writes `drop-alert.json {title:'ARMOR UPGRADE',...}` (+`beepUpgrade`) —
      render.js title override `a.title || 'GOD ROLL DROP'`, server.js untouched. Armor is
      NEVER acted on — notify only. `/api/status` gains `builds:{unread}`; banner.js paints
      the Builds nav tab as `Builds (N)` in gold.
    - **Tuning notes (`tuneNoteFor`):** fetchArmor now emits per piece `tune` (plug name) +
      `tuneKind` — stat tunings are named `+X / -Y` (carry inv), **Balanced Tuning (3122197216)
      carries NO inv** (conditionally-active stats are dropped by the slimmer) so it's detected
      by NAME and noted as "+1 to three lowest, not counted"; an empty tuning socket on T3+
      gear notes "could be tuned toward <prio #1>". Verified live: 220 tuned pieces (120 stat
      / 100 balanced).
    - **Endpoints:** `GET/POST /api/builds` (POST=upsert), `POST /api/builds/delete`,
      `GET /api/builds/suggestions[?id=]` (pure preview — no seen/alert writes),
      `POST /api/builds/alerts/ack {buildId?}`, `GET /api/builds/alerts`,
      `POST /api/builds/import-dim`.
    - **UI/UX pass (2026-07-13, Diego: "take your time making this look good"):** list cards
      with **Destiny-style diamond super icons** (element-colored ring, rotated square) +
      exotic art tile + mini stat meters (current vs min marker, met=green/unmet=red);
      abilities selection moved into a **game-style MODAL** (element tabs → SUPER / CLASS
      ABILITY / MOVEMENT / MELEE / GRENADE / ASPECTS (slot math shown) / FRAGMENTS (cap
      counter), 58px tiles, element-glow selected state with ✓ corner); **exotic anchor
      picker = its own modal, grouped by slot** (Helmet/Gauntlets/Chest/Leg/Class Item),
      gold-framed official art, **deduped by NAME** (reissues share a name across hashes —
      the whole engine now matches the anchor by hash OR name: championSet, isUpgrade,
      exoOf/exoPickList client-side; build.exotic carries `n`); stat goals got **sliders**
      (range+number synced, element-colored thumbs); **hover popups everywhere** via
      perktip.js — abilities/aspects/fragments AND exotic armor show in-game text +
      **Clarity community insights**. Server: `/api/subclass-catalog` returns
      `{catalog, insights}` (insight bullets keyed by name, incl. exotic armor);
      **`loadClarity` now also builds `byItem`** (Clarity's `itemName` — how exotic ARMOR
      insight is keyed by the armor's own name, not its intrinsic perk); the cache shape
      gained `byItem` — old caches without it auto-refresh. fetchArmor emits `icon` per
      piece. **Set-bonus selection per build** (superseded 2026-07-26, see below —
      originally single-select `setBonus:{name,want:0|2|4}`): 4pc locks the four
      non-exotic slots to set pieces (gap chip when a slot has none), 2pc converts the two
      cheapest slots; suggestion candidates respect locked slots. "Delete all DIM drafts"
      button (`POST /api/builds/delete {drafts:true}`). CSS gotcha that broke the first
      modal render: tile frames were `<span>`s — width/height silently ignored on inline
      elements; every sized span needs `display:block`.
    - **Multi-select set bonus + stat-icon sliders + badge-clipping fix (2026-07-26).**
      Diego: single-set dropdown wasn't enough ("let me select as many armor sets as I
      wanted"), "watch drops" had no tooltip, min/max sliders were two separate bars with
      no stat glyphs, and icons looked "misaligned/sloppy." All shipped, verified on an
      isolated 8799 instance + real browser (0 console errors):
      - **`setBonus` is now an array** of `{name,want:2|4}` (was a single object) — a build
        can target several sets at once. `normalizeSetBonus`/`setBonusList`/
        `buildSetVariants` in vault-verdict.js tolerate BOTH the old single-object shape
        (already-saved builds) and the new array everywhere setBonus is read, so no data
        migration was needed. `championSet(build, items, sb)` now takes `sb` as an
        explicit param instead of deriving it from `build.setBonus` internally.
      - **Sets never compete (Diego's AskUserQuestion pick: "show all as separate options,
        no auto-pick")** — `/api/builds/suggestions` and the background watcher
        (`checkBuilds`) both loop `buildSetVariants(build)` and compute one full
        `championSet` + suggestion list PER selected set (or one "no set preference"
        variant if none selected). Response shape changed: `outB[build.id]` is now
        `{variants:[{setName,want,champion,suggestions}]}` (was flat `{champion,
        suggestions}`) — `builds.html` renders each variant as its own "current best set"
        block, stacked. Background watcher's seen-keys gained the variant into the key
        (`buildId:rev:setName:want:candId`) so a piece is evaluated once per set-variant,
        not just once per build.
      - **Set bonus UI** (`builds.html`): single dropdown → filterable checkbox list
        (`#sbFilter` + `.setrow` per known set, Off/2pc/4pc chips) showing every set from
        `ARMOR.sets`. Filtering is a live DOM show/hide (`applySetFilter`), NOT a
        re-render, so typing doesn't steal focus from the input.
      - **Real stat icons:** manifest slimming now captures
        `DestinyStatDefinition.displayProperties.icon` per stat (keyed by the existing
        `STAT` hash→letter map) as `MANIFEST.statIcons`; served via
        `GET /api/subclass-catalog` → `{catalog,insights,statIcons}`. Older cached
        manifests get it patched in-place (small `DestinyStatDefinition`-only fetch,
        mirrors the existing `sets.src` patch) rather than forcing a full manifest
        re-download. `builds.html`'s `statIco(k)` renders the `<img>` next to stat names.
      - **Combined min/max slider:** the old two-separate-`<input type=range>` layout
        became one `.dualrange` — two range inputs absolutely stacked on the same track,
        each thumb's own `::-webkit-slider-thumb`/`::-moz-range-thumb` set
        `pointer-events:auto` while the input itself is `pointer-events:none`, so only the
        thumb graphics are draggable and they don't fight each other. `sync()` clamps so
        min can't pass max and vice versa (pushes the other handle along) and updates a
        `.fill` div's `left`/`width` percentage live while dragging.
      - **Checkmark badge clipping bug, root cause found:** the ✓ badge on selected
        ability/perk/exotic tiles was a `::after` pseudo-element positioned
        `top:-7px;right:-7px` INSIDE `.fr`/`.pk2 .fr` — but that same element has
        `overflow:hidden` (needed to clip the `object-fit:cover` art), which silently
        chopped off the top half of every badge (looked like a stray orange sliver, not a
        checkmark). Fixed by moving the badge to a real sibling `<span class="badge">`
        outside `.fr`, positioned absolutely relative to the button itself (which has no
        overflow:hidden) — same fix applied to both `.pk2` (ability/perk grids) and
        `.xpick` (exotic picker).
    - **DIM import (`dimReadLoadouts` — components=loadouts, separate from dimReadTags;
      `importDimLoadouts`):** maps DIM loadouts → **drafts** (watch OFF until Diego finishes
      + saves): subclass plugs classified BY pc (totems/trinkets fold to aspects/fragments),
      exotic = first equipped tt6 armor, `parameters.statConstraints` order → prio with
      minStat/maxStat (legacy minTier×10 fallback), dedupe by dimId. **Verified live: 90 of
      Diego's DIM loadouts imported correctly** (real subclass configs, exotics, stat mins).
  - **Data freshness overhaul (2026-07-12 — the "DIM not syncing / taking too long" fix):**
    Diego reported DIM sync broken; the DIM cloud connection was actually healthy (direct probe:
    200 OK, 965 tags, ~290ms; token valid to 2026-08-02). **The real bug: `GET /api/weapons`
    served `wcache` FOREVER** — it only refetched when a config POST nulled the cache or while
    Destiny was running (pollDrops). With the game closed, every page showed a frozen snapshot,
    tags Diego set in DIM never appeared, and vice-versa looked "not synced". Fixes, all in
    `vault-verdict.js` `main()`:
    - Plain `GET /api/weapons` now refreshes when the snapshot is older than **`SNAPSHOT_TTL`
      (30s)**; `?fresh=1` still always re-pulls. `GET /api/armor` got the same 30s TTL
      (it had the identical forever-cache bug).
    - A **60s background keep-warm interval** re-pulls even when Destiny is closed, so data is
      never more than ~1 min old (while playing, pollDrops' 25s cycle already keeps it fresher).
    - **`GET /api/status`** (cheap, zero Bungie/DIM calls) → `{weaponsAt, fetching, gameUp,
      dim:{off,at,err}, auto:{at,state,enabled}}`. `DIM_LAST_ERR` records the last DIM read
      failure so sync problems are finally VISIBLE (they only went to the lost console before).
    - **"Updated Xs ago" chip (banner.js, EVERY page):** rendered by banner.js but **pinned
      `position:fixed` to the bottom-right of the viewport** (`.gb-upd` in theme.css) — the first
      in-banner placement wrapped badly against the 9-tab nav and scrolled away (Diego rejected it
      same day). Polls `/api/status` every 10s, repaints every 5s; dot = green <90s, gold <5min,
      red older or a DIM error (error text in the tooltip). Also shows the **detected current
      activity** (`status.activity.name` — e.g. "Updated 12s ago · Orbit") so Diego can SEE
      activity detection working; tooltip adds safe/unsafe + when it was checked. **Click = force
      `/api/weapons?fresh=1`** then reload the page's data. **Gentle auto-reload:** pages expose `window.GRELOAD = () => load(...)`
      (wired in vault-verdict/weapon-vault/weapon-watch/weapon-drops/perk-finder/fashion); the
      banner calls it when the server has newer data AND the tab is visible AND Diego hasn't
      touched the page for 45s (never re-render under his finger), plus immediately when the tab
      regains visibility. Pages without the hook (auto/settings/artifacts) only full-reload on an
      explicit chip click. Chip style `.gb-upd` in theme.css.

  - **Auto inventory manager (`/auto`, phase-3 — shipped 2026-07-06):** a server-side pass
    (`autoManage` inside `main()` in `vault-verdict.js`, on a 120s interval + a 45s first pass)
    that auto-tags weapon copies and stages junk for dismantling **while Destiny is running AND
    you're safely out of an activity.** Diego's agreed rules (answered 2026-07-06):
    - **Activity gate (`fetchActivity`, component 204) — FIXED 2026-07-12 (the "junk staging
      never runs" bug):** reads the most-recently-played character's `currentActivityHash` /
      `currentActivityModeType`. **CRITICAL FACT: orbit is NOT hash 0 — orbit is its own
      ACTIVITY, hash `82913930`, whose def has an EMPTY name and `placeHash 2961497387`
      ("Orbit").** Hash 0 basically only appears when logged out. The original gate
      (`safe = hash===0 || mode 40`) therefore treated orbit as "in an activity" and a live
      pass only ever ran in the Tower — the 2026-07-06 "verified" note (which read hash
      82913930 as an activity) was a misdiagnosis. Now **safe = hash 0 OR hash 82913930 OR
      social (mode/modes 40) OR the activity def's `placeHash` resolves to the Orbit place**
      (`activityDefLite`, on-demand cached `DestinyActivityDefinition` lookup — future-proof if
      the orbit hash ever changes). `fetchActivity` also returns the resolved activity **name**,
      recorded in `AUTO_LOG.activity.name` (verified live: mid-Trials showed
      `{hash:1229253616, mode:84, name:"The Burnout"}, safe:false`). A **live** pass only runs
      when safe; a **dry-run preview** runs anytime (writes nothing). While unsafe the tick polls
      every **15s** (mid-activity a pass is just the cheap activity check) so staging fires within
      seconds of an activity ENDING — Diego's 2026-07-12 ask.
    - **Legendaries only** — `def.tt===5`. **Exotics (`tt===6`) and rares are never touched**
      (Diego's rule). Locked, equipped, and postmaster copies are also skipped, and a human
      keep/favorite tag is never downgraded to junk.
    - **Scoring (REWRITTEN 2026-07-09 — the "mass fake favorites" fix):** a **watched** weapon (has
      tracked perks in `weapon-watch.json`) scores by the server `scoreWeaponCopy` perk-match %; an
      **unwatched** weapon scores by `favRollScore`, now **grade-normalized**: each trait column
      contributes its BEST favorited perk's ★ weight (1★=1 · 2★=1.5 · 3★=2), score = sum ÷ (2×2★★★),
      so **100% needs a 3★ favorite in BOTH columns; two 1★ favorites = 50%**. Since 2026-07-16 the
      favorites map used here is the **effective** one (`favEff`): perks tracked on ANY watched weapon
      count as at least 2★, so unwatched rolls carrying Diego's tracked perks can't fall in the junk band.
      Watched copies score best-of-both (tracked match vs ★ score, `w.rollVia` says which won); the
      auto-favorite gate additionally requires the raw tracked match (`w.watchScore`) ≥ thr.fav. The old formula
      ("fraction of rolled perks favorited") hit 100% whenever a standard 1+1-perk roll landed two of
      Diego's ~94 grade-1 favorites → the app mass-favorited mediocre weapons (Diego's 2026-07-09 bug
      report; he suspected two scoring systems — the vault tile % IS a different, pool-based number,
      but the bug was the saturation). **Combo floor:** a roll completing one of Diego's saved Perk
      Finder combos (one slot-1 + one slot-2 perk in DIFFERENT columns — `comboMatches`, same rule as
      Perk Finder) never scores below `thr.comboFloor` (default 80 = kept, never auto-favorited on
      the combo alone). **HEALING:** app-applied favorites (`w.autoFav`, ids in `auto-applied.json`)
      are re-decided from scratch each pass — the locked-skip is bypassed for them (the app locked
      them itself) and on demotion the app's own auto-lock is removed (`wasAutoFav && w.locked` →
      unlock). Diego's manual (pink) favorites remain sacred (`isFav` in the dedup requires
      `!d.w.autoFav` for tag-based favorite survival). Verified by dry-run: fav 0, 16 bogus favorites
      demoted (36-88% scores), 3 re-earned favorite legitimately.
    - **PVE/PVP roll tags (2026-07-09):** `fetchWeapons` sets per copy `w.combos` (names of matching
      saved combos) and `w.rollTag` = `'pvp'` if any matching combo's role is pvp, else `'pve'`
      (Diego: "what's not PVP is considered PVE"). Shown as red PVP / teal PVE chips (`.rolltag` in
      theme.css) on Weapon Watch copy rows, New Drops cards, Weapon Vault inspect; NEW badge
      (`.newflag` / `.wt .nwt`) on fresh copies in Weapon Watch + Weapon Vault tiles. POST
      `/api/combos` nulls the weapons cache so tags update on the next load.
    - **Decision bands (`autoDecide`):** `>=fav%` → favorite (+ auto-lock); `>=keep%` → keep;
      `< junk bar` → junk (watched bar defaults 75% = the god-roll bar Diego chose; unwatched bar
      60%); the middle band is left untouched. A **fresh watched drop that beats your best kept
      copy** is auto-kept and chimes with a **different sound** (`beepUpgrade`, a rising 660/990/1320
      triad vs the god-roll `beep`). **Chimes fire only for `w.fresh` drops** — never during the bulk
      re-tag of your existing vault (which would beep dozens of times).
    - **Per-weapon dedup + last-copy guarantee (Diego, 2026-07-06):** decisions are computed for every
      copy first, then a **per-weapon pass** (`decByWeapon`) enforces Diego's dedup rule: for a weapon
      with multiple copies (refined 2026-07-06): **keep ALL favorites + exactly ONE keep, junk the other
      duplicates.** Precisely: (1) **favorites** = every copy with score≥fav% OR a favorite tag are kept;
      (2) **one keep** = the single highest-scored copy at ≥keep%, and **only if the weapon has no keep
      yet** — if a keep already exists (yours or a prior run) the app adds none and **never replaces it**
      with a "better" copy; (3) **manual junk is never overwritten** — a copy YOU tagged junk stays junk
      even with a god roll; (4) everything else junks. Locked / equipped / exotic / postmaster copies are
      **untouchable and survive on their own** (a locked keeper is why a weapon can have all its
      *unlocked* copies junked). Baked-in **last-copy guarantee:** if a weapon would otherwise keep
      nothing, its best copy is kept (`protectedLast`, "last copy" badge) — the app **never removes your
      last copy, only duplicates.** Verified live via dry-run with **0 rule violations**: 0 manual-junk
      copies re-tagged keep/favorite, 0 weapons given >1 keep, 0 existing keeps junked.
      **Side effect of "keep all favorites":** a weapon whose rolls are ALL favorited (100% coverage on
      every copy) keeps every copy — dedup can't trim it. Expected; loosen by un-favoriting some perks.
    - **Auto vs manual favorites — green/pink (Diego, 2026-07-06):** the app records every favorite IT
      applies in `auto-applied.json` (gitignored, instance-id set; an id is dropped when the app retags
      it keep/junk, and a favorite the app never touches stays OUT → manual). `fetchWeapons` sets
      `w.autoFav` (true = app-applied). The UI paints **app favorites light green (`--fav-auto`)** and
      **your own favorites pink (`--fav-man`)** — new shared theme.css vars — on the Weapon Vault tile
      corner flag (`.wt.tg-favorite.af`), Weapon Watch copy chips, and New Drops chips; the `/auto` page
      has a colour legend. Verified: field present on all weapons, 0 green until the first live run
      (Diego's 37 existing favorites correctly read as manual/pink).
    - **Junk staging (per slot; count raised 2026-07-12):** keeps `junkStage` (default **5** — Diego
      2026-07-12: "instead of transferring 3, transfer 5"; was 3) junk-tagged
      legendaries staged **in EACH weapon slot — Kinetic / Energy / Power — so 15 total** — on a character
      (default `stageCid = LOCK_CTX.characterId` = first char = the Warlock main `2305843010375154553`)
      so Diego dismantles them in-game (**there is no Bungie dismantle API**). **⚠ Superseded
      2026-08-29 — see "Junk staging pushes ONE batch and then waits":** it no longer tops up. A slot
      holding any pushed junk (character or postmaster) is left alone until it is empty; then it
      gets one fresh batch of the **lowest-power** vault junk of that slot (`planStaging()`). If a slot
      bucket is full (1 equipped + 9) it first vaults one **unlocked, non-junk, non-keep/fav** weapon
      from that slot to make room (`spill`). `maxMovesPerRun` raised to **20** (up to 15 stages + spills).
      The live `auto-manage.json` was updated to match (junkStage 5, maxMovesPerRun 20, re-enabled —
      it had been sitting at `enabled:false`, another reason nothing was transferring).
      Verified live via dry-run: main had Kinetic 9 / Energy 9 / Power 0 junk staged → the app added
      **Power 0→3** and left the already-stocked slots (need ≤ 0).
    - **Safety caps:** `maxJunkPerRun` (25) and `maxMovesPerRun` (20) bound how much one pass can do,
      so a logic bug can't sweep the whole vault in one tick (verified junk capped at exactly 25).
      Config lives in `auto-manage.json` (gitignored, `saveJsonSafe` + `.bak`); `enabled` defaults
      **true** (Diego chose "go fully live"). **`AUTO_DRYRUN=1` env forces decide-only** — used for
      all agent testing so no real writes hit the account.
    - **Endpoints:** `GET /api/auto` → `{cfg,last,gameUp}`; `POST /api/auto` saves a config patch;
      `POST /api/auto/run {dryRun}` runs a pass immediately (dry by default) and returns the log.
    - **Cadence (SPLIT 2026-07-12, Diego: "save API calls"):** `activeSeconds` is GONE, replaced by
      **`orbitSeconds` (60)** — pass cadence while SAFE in orbit/social (junk top-up speed) — and
      **`activitySeconds` (15)** — the cheap 1-call "did the activity end?" check while INSIDE an
      activity, so staging fires within seconds of finishing; `idleSeconds` (120s) paces the no-op
      tick while the game is closed. Inputs updated in both `/auto` and `/settings`. While the game
      runs the tick polls `fetchActivity` **even when the Auto-Manager is disabled** so the banner
      chip can display the detected activity (`/api/status` → `activity:{safe,hash,mode,name,at}`,
      from the `LAST_ACT` module var). API-load context: steady state is ~2-6 Bungie calls/min
      (pollDrops each 25s + this tick) — far under Bungie's throttle (~20+ req/s bursts), so
      throttling risk is negligible; the split is still the right economy. `onGameStart` kicks a
      pass ~3s after destiny2.exe appears.
      **⚠ STATUS 2026-07-12: Auto-Manager is DISABLED** — after the orbit fix it ran live at
      07:33-07:36 and mass-retagged (~94 junk). Tag snapshot: `audit-backup-20260712-074440/`.
      Diego then CONFIRMED the spec and a full audit ran the same day. **Only Diego re-enables it**
      (hard rule). See NEXT_PHASE for the two open behavior questions.
    - **2026-07-12 AUDIT RESULTS (spec confirmed by Diego, then code vs spec):**
      - **One-global-score (Diego's requirement):** all consumers verified on the same number —
        Weapon Vault tiles/slider/sort read `w.rollScore`; Weapon Watch + New Drops client
        `scoreCopy` is formula-identical to server `scoreWeaponCopy` (incl. rankOf built the same
        way over the same copy set); the Auto-Manager consumes `w.rollScore`. ONE divergence found
        + fixed: `fetchWeapons` treated a weapon as "watched" only if it had tracked PERKS — a
        watch config with only a masterwork/stat scored by favorites server-side while pages showed
        the perk-match number. Watched now = any tracked criteria (perks OR mw OR stats).
      - **"staged 57" root cause (FIXED):** the staging loop only counted SUCCESSFUL transfers
        toward `maxMovesPerRun` and `continue`d past failures — when Bungie refused transfers
        (Diego re-entered an activity mid-pass) it marched the whole junk pool logging phantom
        "add"s. Real transfers never exceeded the cap; the counter/log lied. Now an ATTEMPT counts
        toward the cap (dry-run too, so previews are honest), a failed transfer `break`s the slot,
        and the staged/spilled counters decrement on error.
      - **Spec compliance verified by reading `autoDecide`+`decByWeapon`:** manual junk is never
        overwritten (dedup nulls any decision on a `tag==='junk'` copy); manual keep/favorite never
        downgraded; exotics/rares/locked/equipped/postmaster untouched; one-keep rule + last-copy
        guarantee as spec'd. Two behavior questions flagged to Diego (last-copy tags `keep`;
        auto-favorite with 1 tracked perk) — see NEXT_PHASE.
      - **DIM has NO audit-log API** (`GET /audit` 404 — probed) → the pre-incident tags are not
        recoverable. Consequence ↓
    - **Diego's 2026-07-12 follow-up rules (all shipped):**
      - **Last-copy guarantee keeps tagging `keep` AND writes a DIM note "best copy"** (his call:
        "keep as KEEP and add note as best copy"). Implementation: `dimReadTags` now also caches
        notes (`DIM_NOTES`); `dimWriteTag(e,id,tag,notes)` takes an optional notes arg (omitted =
        DIM keeps the existing note); the apply loop appends " · best copy" after any existing
        note so nothing Diego wrote is lost.
      - **Auto-favorite gate `AUTO_FAV_MIN_CRIT = 3`:** a WATCHED weapon may only be auto-favorited
        when ≥3 criteria are tracked (`w.rollCrit`, baked in fetchWeapons = tracked perks + mw +
        stats). One matching tracked perk reads 100% but proves nothing — that's what mass-favorited
        Shayura's Wrath (2 criteria). Below the gate a high score still earns the (single) keep; the
        dedup `isFav` respects the same gate via `dec.favEligible`. Favorites-basis is not gated
        (needs 3★+3★ anyway). One-keep rule (only if no keep exists) confirmed unchanged.
      - **Unified TAG HISTORY (`tag-history.json`, gitignored, last 4000):** every tag change with
        source — `manual` (chip in this app, logged in /api/tag), `auto` (Auto-Manager pass),
        `dim` (edited inside the DIM app — caught by diffing each 30s `dimReadTags` against the
        last-known map, or the disk mirror right after a restart; our own writes update `DIM_TAGS`
        first so they never double-log), `revert` (undo). `GET /api/tag-history` (newest first,
        last 1000). `/auto` has a "Tag history — every change, by source" card with source-filter
        chips; names for `dim` entries resolve client-side from the weapons payload (id→name,
        weapons + armor).
    - **Per-run history + one-click UNDO (2026-07-12):** every LIVE pass appends its tag changes
      (`{id,name,from,to}` per action) to `auto-history.json` (gitignored, saveJsonSafe, last 40
      runs; dry-runs never recorded). `GET /api/auto/history` (newest first);
      `POST /api/auto/revert {at}` writes every `from` tag back to DIM (and for app-applied
      favorites also removes the app's own lock + green flag), then nulls `wcache`. `/auto` shows
      a "Recent live runs — one-click undo" card with a Revert button per run. Staging moves are
      not reverted (location, not data). Runs before 2026-07-12 were never recorded.
    - **ARMOR junk-staging (2026-07-12, Diego: "junk staging also works for armor… start with
      staging before auto tagging, I don't want you messing up what I have already tagged"):**
      `fetchWeapons` now also returns a compact `armor` list ({id,hash,rhash,n,slot,tt,own,loc
      (postmaster-aware),ownCid,locked,pwr,tag}) — tag from the LIVE DIM tags (same source as
      weapons; NOT the optional dim-data.json the armor page merges). The staging pass is a shared
      `stageJunkSet(kind,items,SLOTS,info)` run for weapons (Kinetic/Energy/Power) and — when
      `armorStage` (default true, checkbox in /auto + /settings) — armor (Helmet/Gauntlets/Chest/
      Leg/Class Item), same junkStage-per-slot, lowest-power-first, spill + caps, actions logged
      with `kind:'armor'` so /auto shows "(armor)" rows. **Armor is staging-ONLY: the app never
      writes an armor tag.** Legendaries only (a junk-tagged EXOTIC armor piece is ignored, same
      as weapons — Diego's vault had exactly one, verified excluded). Armor auto-tagging is a
      future feature (NEXT_PHASE, design with Diego first). **Fetch dedup:** `freshWeapons(maxAgeMs=15000)` in `main()` — pollDrops
      (25s) + auto passes share one deduped Bungie pull; an explicit `/api/weapons?fresh=1` always
      re-pulls. **Dry-run cache poisoning guard:** a dry-run mutates the in-memory snapshot with
      pretend tags (so its staging preview works) — `wcache` is nulled in the pass's `finally` so no
      later reader acts on tags that were never written. `fetchActivity` caches the membership
      resolution (`ACT_MEMBER`) — was an extra API call every pass.
    - **First-run note:** with Diego's 87 favorite perks + the per-weapon dedup, an uncapped preview
      showed **favorite 23 / keep 69 / junk 112** across ~101 weapons (best fav + best keep per weapon,
      rest junked). The live default caps junk at **25/pass** (every 2 min), so a big cleanup trickles
      through over several passes rather than all at once — safe and gradual. That's expected from the rules; if
      it's too aggressive, raise the keep/fav thresholds on `/auto` before enabling. **Not yet fired
      live** — the always-on 8787 server must be restarted to load this code (agent did NOT restart it,
      so Diego is present for the first live sweep). Reversible: tags are DIM tags, staging is a move.

---

### Per-class set choices + fewest pieces (2026-12-14)
- `armor-ratings.json` values: string (all classes) or `{Warlock,Hunter,Titan}`; `protect` = `true` or `{cls:true}`.
  Helpers `ratingFor / protectFor / withClassValue / cleanRatings / cleanProtect` in vault-verdict.js. POST
  `/api/armor/ratings {set, rating|protect, cls?, v:2}`; no `cls` = all classes; a click without `v:2` on a split
  set is refused (stale page). Armor Vault set panel: class tabs (`setCls`, `data-setcls`), split rows show a gold
  "Chosen per class" line; the browser niche engine reads `rateOf(sb, cls)`.
- Engine: `ratedFor(cls)`, `isDontCare(set, cls)`, `inScopeFor(set, cls)`, protected sets per class.
- `minPieceSolve(build, pool, sb, isFree, slack, goalOverride)`: exact search over Pareto-pruned pieces per slot
  (only stats with a minimum matter for the deficit); goal = floor, else best + `thr.keepSlack` (default 10,
  /settings "Close-enough points"); fewest non-free pieces wins. `armorDeclutter()` collects every exotic × set
  into `jobs`, re-solves them against each other (≤ 6 passes), then a DROP PASS removes pieces every user can do
  without. Result field `minimize {slack, jobs, passes, dropped, buildPieces, protectedFree}`; each variant now has
  `bestDeficit`, `goal`, `newPieces`. ~250 ms on 877 pieces. Numbers + reasoning: NEXT_PHASE 2026-12-14.

## How Diego runs it (the plain-English setup)

**Opening the app (2026-11-27, Diego: *"I need an easy way to open the webpage, I can never
find it"*):** a **"Vault Verdict"** icon (gold VV, `assets/vault-verdict.ico`) on his Desktop and
in the Start menu runs `chrome.exe --profile-directory=Default --app=http://127.0.0.1:8787/`, so
the app gets its own window, the way his DIM shortcut does. It must stay on Chrome's **Default**
profile: his set ratings (`vv-ratings`) live in that profile's localStorage. Every page is one
tab away in the top bar, Armor Review included. Shortcuts live outside the repo; recreate them
if lost.

### Which kind of Claude session is this? (2026-08-29 — read before anything else)

**The app runs on Diego's Windows PC.** `C:\Users\diego\Desktop\cola_ai_v3\trmnl_display` is the
app: his `.env`, Bungie tokens, DIM login, `config.json`, `weapon-tags.json` and `vault.log` exist
only there, and that folder is what serves 8787 and 3000. **GitHub is a backup of it.**

Run `node tests/guardrails.js --where` — it prints one of two things:

| | LOCAL | CLOUD |
|---|---|---|
| What it is | Claude Code on his PC | Claude Code on the web (claude.ai/code) |
| Platform | Windows | Linux, throwaway container |
| His `.env` / tokens | present | **absent** — a GitHub clone can never have them |
| Can edit the live app | **yes** | no |
| Can reboot his servers | **yes** (rule 22) | no |
| Can read his logs / DIM token | **yes** | no |
| How work reaches him | it is already there; push is the backup | only after merge **and** he updates his copy |

**Diego avoids cloud sessions by opening Claude Code from his PC** — the desktop app, or a
terminal in that folder — instead of the web. Opening the web app "from the folder" does not
help: it still clones from GitHub into a Linux container.

**A cloud session must say so in its first reply.** It happened on 2026-08-29 that one did not,
and Diego spent the session hunting for `DIM-DOCTOR.cmd` and being told to double-click
`REBOOT.cmd` — files that existed only in an unmerged branch in the cloud.


1. **One-time always-on setup** (run once in PowerShell):
   `powershell -ExecutionPolicy Bypass -File "C:\Users\diego\Desktop\cola_ai_v3\trmnl_display\start-display.ps1" -Install`
   This starts the server now **and** adds a hidden login item so it comes back at every
   Windows login -- running **whether or not Destiny is open** (the board is always available).
   The data comes from Bungie (`tokens.json`), so the game does **not** need to be running.
   - **Auto-start uses the Startup folder, not Task Scheduler.** Task Scheduler is blocked on
     this PC (`Register-ScheduledTask` / `schtasks` both return "Access is denied") -- this is
     why the old `watch-destiny.ps1 -Setup` task never actually registered. The login item lives
     at `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\TRMNL D2 Display.lnk`.
   - **To remove it:** `... start-display.ps1 -Uninstall`. **Manual start** (no auto-start): just
     `... start-display.ps1`. The server logs to `server.log` in the repo folder (includes every
     TRMNL device request, so panel bring-up is visible).
   - `watch-destiny.ps1` (start/stop the server **with the game**) still exists as the optional
     alternative if Diego ever wants the game-coupled behavior instead of always-on.
1b. **Always-on Vault Verdict** (weapons tools + god-roll drop alerts + DIM sync) — run once:
   `powershell -ExecutionPolicy Bypass -File "C:\Users\diego\Desktop\cola_ai_v3\trmnl_display\start-vault.ps1" -Install`
   Same Startup-folder mechanism (`TRMNL Vault Verdict.lnk`), logs to `vault.log`, port 8787.
   This is what runs the live god-roll poller + DIM tag sync, so keep it installed. `-Uninstall`
   to remove. It's separate from the display server — install/remove either without affecting the other.
2. **Point the panel at the PC:** on the TRMNL panel, set **Custom Server URL =
   `http://192.168.1.130:3000`** (plain http, no trailing slash, **not** usetrmnl.com). If it's
   stuck at "wifi connected," this is almost always because the server wasn't running (fixed by
   step 1) or the URL points at a stale IP. Best check: load `http://192.168.1.130:3000/` from a
   phone on home Wi-Fi -- if the phone sees it, the panel will too.
3. **Configure the look:** open `http://localhost:3000/settings` -> set **Orders per screen =
   2**, tick **"Show remaining orders on a 2nd page"**, pick a big **Description text size**
   (32-40), Save. Preview updates at the bottom.
4. **Phone display:** on the Pixel 3, open `http://192.168.1.130:3000/display` (fullscreen,
   auto-refreshes).

---

## Connectivity learnings (these cost real time -- don't relitigate)

- **The device talks plain `http`, not `https`.** Custom Server URL must be e.g.
  `http://192.168.1.130:3000` -- **no trailing slash, no https.** Firmware appends `/api/...`.
- **The PC's IP moves** between Ethernet (`.130`), Wi-Fi (`.68`), and the VPN adapter
  (`10.14.0.2`). The device must point at whichever interface it can actually reach (the LAN
  one, `192.168.1.x`). Best diagnostic: **load `http://<ip>:3000/` from a phone on home
  Wi-Fi** -- if the phone can't reach it, the device can't either.
- **Windows Firewall:** allow inbound TCP 3000 --
  `netsh advfirewall firewall add rule name="TRMNL D2" dir=in action=allow protocol=TCP localport=3000 profile=any`.
- **No-button pairing fallback:** if the device can't find its saved SSID it re-enters the
  captive portal on its own (rename the 2.4 GHz SSID briefly to force it).
- **PowerShell 5.1 gotcha (NEW):** non-ASCII characters (em-dash, arrows, `.` middots) in a
  `.ps1` file make the 5.1 parser throw `Unexpected token` / `missing terminator` errors far
  from the real spot. **Keep `.ps1` files ASCII-only.** (This bit us on `watch-destiny.ps1`.)

---

## Open items / next steps

1. **NATIVE ANDROID APP for the Pixel 3 (the big one).** Goal: a kiosk/always-on app that
   shows the current screen natively on the backlit Pixel 3 for max readability, auto-launches
   on boot, and stays awake. Simplest viable version: a fullscreen WebView pointed at
   `http://<PC-IP>:3000/display` with keep-screen-on + auto-relaunch; better version: fetch
   `/screen.png` (or build the layout natively) and render at full resolution/scale. Consider
   showing it larger than 800x480 since the phone screen is denser. This is an Android/Kotlin
   build task (no Anthropic API involved).
2. **Tune readability defaults** once Diego reports back on the split-orders + big-text combo
   (font sizes, how many lines look good at count=2, whether count=1 "one huge order" is
   wanted as an option).
3. **VPN coexistence:** Diego needs the VPN running. Fix is almost always the VPN app's
   **"allow local network / LAN access"** toggle (whitelists `192.168.1.0/24`). **Which VPN
   he runs is still unknown** (the `10.14.0.2` adapter is the tell) -- get the name for exact
   steps.
4. **Verify auto-start end-to-end** on Diego's machine: confirm the Task Scheduler task fires
   on login, the watcher finds node, and the server starts when `destiny2.exe` appears (check
   `watcher.log`).

---

## Technical reference

- **resvg-js:** `new Resvg(svg,{fitTo:{mode:'zoom',value:3}}).render()` -> `.pixels` (RGBA),
  `.width/.height`, `.asPng()`. No emoji font -> use SVG shapes for icons.
- **1-bit "label on a fill" trick:** draw a black fill rect for the filled region, then draw
  the text twice -- white clipped to the filled region, black clipped to the empty region --
  so text stays legible whether over black or white.
- **Orders page knobs (`renderSVG` opts):** `count` (1-5), `offset` (start index, for the
  2nd page), `descSize` (14-40), `showNumbers`, `rarities[]`. `nameSize`/`glyphSc` derive
  from `count`; `maxLines` derives from row height.
- **Config schema (current):**
  ```json
  {
    "rotationSeconds": 30,
    "refreshSeconds": 60,
    "descSize": 32,
    "count": 2,
    "showNumbers": true,
    "invert": false,
    "pages": [
      { "type": "orders",   "enabled": true,  "count": 2, "offset": 0, "rarities": ["common","legendary","exotic"] },
      { "type": "orders",   "enabled": true,  "count": 5, "offset": 2, "rarities": ["common","legendary","exotic"] },
      { "type": "quests",   "enabled": false, "count": 4 },
      { "type": "triumphs", "enabled": false, "count": 6 },
      { "type": "title",    "enabled": false, "sealHash": null }
    ]
  }
  ```
  `sanitizeConfig` allows **up to 2 orders pages**; other types are single. A missing orders
  page is re-added so there's always something to show.
- **GitHub MCP gotchas:** prefer fetching the raw URL and diffing after every push;
  over-escaping (`\"` -> `\\\"`) has corrupted pushes before. Files can truncate silently --
  verify. The connector can also drop mid-session; if its tools vanish, a new chat reloads.
- **Manifest:** `getDef(type, hash)` caches to `manifest-cache.json`; bump `CACHE_SCHEMA`
  whenever the stored field shape changes (this fixed an "all Common" rarity bug caused by a
  stale cache written before `tierType` was captured).
