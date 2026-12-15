// tests/guardrails.js — automatic regression checker for every locked Diego rule.
//
// WHY THIS EXISTS (Diego, 2026-07-19): "I see that sometimes you make/fix something and
// mess something else that we had discussed previously." Docs describe the rules; this
// file ENFORCES them. Every rule in docs/DIEGO_RULES.md that a machine can verify has a
// check here. Agents: run `node tests/guardrails.js` and get ALL GREEN before every push.
// When Diego states a new rule, add a check here IN THE SAME COMMIT as the doc line.
//
// Run:  node tests/guardrails.js          (or double-click CHECK.cmd)
//       node tests/guardrails.js --static (skip live-server checks)
//
// Static checks read the source files. Live checks hit the running servers (8787 vault,
// 3000 display) with GET-only requests — NEVER a write, NEVER a restart (hard rule).
// A server that is down marks its live checks SKIP, not FAIL. Exit code 1 on any FAIL.

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATIC_ONLY = process.argv.includes('--static');

// ---- WHERE AM I? (Diego 2026-08-29) -------------------------------------------------------
// "make it clear what can be done so you don't run cloud sessions moving forward. The local
// version should always be the one updated and then pushed to github as backup. The app runs
// locally not on the cloud."
// The app lives on his Windows PC; GitHub is a backup of it. A cloud session is a fresh Linux
// clone with none of his data and no route to his machine, and on 2026-08-29 an agent spent a
// whole session telling him to double-click files that only existed in the cloud. So every run
// of this checker says, in one line, which kind of session it is.
function whereAmI() {
  const win = process.platform === 'win32';
  const hasEnv = fs.existsSync(path.join(ROOT, '.env'));
  const hasTokens = fs.existsSync(path.join(ROOT, 'tokens.json'));
  const local = win && hasEnv;                       // his PC: Windows AND his real credentials
  return {
    local, platform: process.platform, root: ROOT, hasEnv, hasTokens,
    label: local ? 'LOCAL — this is Diego\'s PC, the machine that actually runs the app'
                 : 'CLOUD — a throwaway clone. It CANNOT reach his PC.',
  };
}
function printWhere() {
  const w = whereAmI();
  const bar = '='.repeat(78);
  console.log(bar);
  console.log('  ' + w.label);
  console.log(`  platform=${w.platform}  folder=${w.root}`);
  console.log(`  his .env ${w.hasEnv ? 'present' : 'NOT here'} · his tokens.json ${w.hasTokens ? 'present' : 'NOT here'}`);
  if (w.local) {
    console.log('  -> Edit these files directly, test, REBOOT.cmd yourself, THEN push to GitHub as backup.');
  } else {
    console.log('  -> You cannot reboot his servers, read his tokens, or see his logs. Nothing you');
    console.log('     change reaches him until it is merged AND his local copy is updated.');
    console.log('     Say this in your first reply. Never tell him to double-click a file he lacks.');
    console.log('     Best move: ask him to reopen the work in a session on his own PC.');
  }
  console.log(bar);
  return w;
}
if (process.argv.includes('--where')) { printWhere(); process.exit(0); }
printWhere();

let pass = 0, fail = 0, skip = 0;
const failures = [];
let section = '';

function sect(name) { section = name; console.log('\n== ' + name + ' =='); }
function ok(name)   { pass++; console.log('  [OK]   ' + name); }
function bad(name, detail) {
  fail++; failures.push(section + ': ' + name + (detail ? ' — ' + detail : ''));
  console.log('  [FAIL] ' + name + (detail ? ' — ' + detail : ''));
}
function skp(name)  { skip++; console.log('  [SKIP] ' + name); }
function info(name) { console.log('  [info] ' + name); }
function check(name, cond, detail) { cond ? ok(name) : bad(name, detail); }

const FILES = {};
function read(f) {
  if (!(f in FILES)) {
    try { FILES[f] = fs.readFileSync(path.join(ROOT, f), 'utf8'); }
    catch { FILES[f] = null; }
  }
  return FILES[f];
}
// has(file, needle[, rule]) — needle may be a string (indexOf) or RegExp.
function has(file, needle, rule) {
  const s = read(file);
  if (s === null) { bad((rule || needle) + '', file + ' MISSING'); return; }
  const found = needle instanceof RegExp ? needle.test(s) : s.includes(needle);
  check(rule || (file + ' contains ' + JSON.stringify(String(needle).slice(0, 60))), found,
    found ? '' : 'not found in ' + file);
}
function hasNot(file, needle, rule) {
  const s = read(file);
  if (s === null) { bad(rule, file + ' MISSING'); return; }
  const found = needle instanceof RegExp ? needle.test(s) : s.includes(needle);
  check(rule, !found, 'FORBIDDEN pattern present in ' + file);
}
function count(file, needle) {
  const s = read(file); if (s === null) return -1;
  return s.split(needle).length - 1;
}

async function fetchOk(url, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 10000);
  try {
    const r = await fetch(url, { signal: ctl.signal, redirect: 'manual' });
    return r;
  } finally { clearTimeout(t); }
}

(async function main() {
  console.log('Guardrails — Diego rule regression check  (' + new Date().toISOString() + ')');

  // ---------------------------------------------------------------- scoring (RULES sect 2)
  sect('Scoring — ONE SCORE, the actual roll');
  has('vault-verdict.js', /GOD_MIN_PCT *= *75/, 'god-roll bar: 75% (server)');
  has('vault-verdict.js', /GOD_MIN_MATCHES *= *3/, 'god-roll bar: >=3 matched (server)');
  has('vault-verdict.js', /GOD_MIN_SELECTED *= *4/, 'god-roll bar: >=4 selected (server)');
  has('weapon-watch.html', /GOD_MIN_PCT *= *75/, 'god-roll bar 75 mirrored in Weapon Watch');
  has('weapon-drops.html', /GOD_MIN_PCT *= *75/, 'god-roll bar 75 mirrored in New Drops');
  has('vault-verdict.js', /FAV_WEIGHT *= *\{ *1: *1, *2: *1\.5, *3: *2 *\}/, 'star weights 1/1.5/2 (server FAV_WEIGHT)');
  has('vault-verdict.js', /FAVW *= *\{ *1: *1, *2: *1\.5, *3: *2 *\}/, 'star weights 1/1.5/2 (server FAVW)');
  has('weapon-vault.html', /FAVW *= *\{ *1: *1, *2: *1\.5, *3: *2 *\}/, 'star weights 1/1.5/2 (Weapon Vault client)');
  has('vault-verdict.js', 'if (!(favEff[n] >= 2)) favEff[n] = 2;',
    'tracked-perk union: tracked perks count as >=2-star (capped at 2) for unwatched scoring');
  has('vault-verdict.js', 'w.rollScore = Math.max(wp, fp)', 'best-of-both for watched copies (2026-07-16)');
  has('vault-verdict.js', "w.rollVia = fp > wp ? 'stars' : 'perks'", 'rollVia records which side won');
  has('vault-verdict.js', /\(w\.watchScore \?\? score\) >= thr\.fav/, 'auto-favorite requires RAW tracked match >= fav bar (star-rescue guardrail)');
  has('vault-verdict.js', /AUTO_FAV_MIN_CRIT *= *3/, 'auto-favorite needs >=3 tracked criteria');
  has('vault-verdict.js', 'w.comboFloored', 'combo floor flag exists');
  // statFloor: 150 joined this object on 2026-08-15 (spec 2.2 / DIEGO_RULES 4b rule 1), so the
  // pattern no longer demands the closing brace. All five weapon thresholds stay pinned.
  has('vault-verdict.js', /thr: *\{ *unwatchedJunk: *60, *keep: *80, *fav: *90, *watchedJunk: *75, *comboFloor: *80\b/,
    'code-default thresholds 60/80/90/75/floor 80 (Diego\'s numbers)');
  has('vault-verdict.js', 'w.rollBasis', 'rollBasis (watched|favorites) computed server-side');
  has('vault-verdict.js', /autoDecide\(w, def, thr\)|const favEligible/, 'Auto-Manager consumes the same score (autoDecide)');

  // ------------------------------------------------------------ auto-manager (RULES sect 3)
  // ------------------------------------------------------------ armor declutter (RULES sect 4c)
  sect('Armor declutter — what may be called junk');
  has('vault-verdict.js', 'modernExotic',
    'a 2.0 exotic is junked only when a 3.0 copy of it is owned (Diego 2026-08-25)');
  has('vault-verdict.js', /if \(!it\.x\) \{ say\(it\.id, 'junk', 'Armor 2\.0 legacy/,
    "the 2026-07-12 'Armor 2.0 legacy - junk always' rule still fires on legendaries");
  has('vault-verdict.js', 'you have it equipped',
    'gear you are wearing is never presented as junk');
  has('vault-verdict.js', "if (it.loc === 'equipped') { run.counts.skip++",
    'Apply never touches an equipped piece');
  has('vault-verdict.js', 'statFloorUnstarred',
    'non-★ exotics have their own lower stat floor (Diego 2026-08-27: 100-120)');
  has('vault-verdict.js', 'function applyReuseBias',
    'reuse bias exists — later builds prefer pieces an earlier exotic already kept');
  has('vault-verdict.js', /minDeficit\(setTotals\(Object\.values\(trial\)\), build\) <= champ\.deficit/,
    'reuse never costs the build ground against its floor');
  // 2026-12-14 (fewest pieces): every build — ★ or not — takes already-kept pieces first and claims a
  // new piece only when the kept ones can't reach its goal. Replaces the non-★-only keptPool/wide
  // checks; the behaviour they guarded is now the rule for every build (minPieceSolve's sort).
  has('vault-verdict.js', 'ok.sort((a, b) => a.cost - b.cost || a.def - b.def',
    'every build takes already-kept pieces first (fewest NEW pieces wins)');
  has('vault-verdict.js', 'const goal = goalOverride != null ? goalOverride : (best === 0 ? 0 : best + slack);',
    'a build claims a new piece only when kept pieces miss its goal (floor, or within close-enough of the best)');
  has('vault-verdict.js', "if (it.tag === 'favorite') { run.counts.skip++",
    'Apply never touches a piece you tagged favorite');
  has('vault-verdict.js', /const dryRun = opts\.dryRun !== false;/,
    'armor Apply is preview-by-default — live writes need an explicit dryRun:false');
  has('vault-verdict.html', /id="dcApply" disabled/,
    'the Apply button is always VISIBLE (disabled until a preview exists), never hidden');
  has('vault-verdict.html', /<details class="panel" id="dcPanel" open>/,
    'the declutter panel is open by default so its buttons can be seen');
  // Diego 2026-08-29: "the banners are still all different sizes". A parallel session enforced
  // this with #gbanner{width:100vw} + .gb{max-width:1160px}; the page shell now solves it one
  // layer down (no page owns a width, so the banner inherits nothing inconsistent). Same rule,
  // different mechanism — so these two checks assert the RULE, not the old implementation.
  has('theme.css', /\.gb-in\{[^}]*max-width:var\(--page-max\)/,
    'the banner is centred at ONE fixed width on every page');
  has('REBOOT.cmd', 'Win32_Process',
    'REBOOT.cmd spawns launchers via WMI so they outlive the shell that started them');
  has('REBOOT.cmd', 'start-hidden.vbs',
    'REBOOT.cmd launches through the VBS host so no console window is ever created');
  has('REBOOT.cmd', 'ping -n 4 127.0.0.1',
    'REBOOT.cmd waits without `timeout`, which fails when run non-interactively');
  has('watchdog.ps1', 'Test-PortOpen',
    'the watchdog checks real ports, not just whether a node process exists');
  has('watchdog.ps1', 'has no launcher -- restarting it',
    'the watchdog restarts a server whose keep-alive launcher also died');
  has('theme.css', /#gbanner\{/,
    'the banner breaks out of each page column so it is one size everywhere');
  has('vault-verdict.js', /const tags = await dimTagsFresh\(e\);            \/\/ id -> tag string/,
    'armor reads LIVE DIM tags, not the dead dim-data.json export');
  has('vault-verdict.js', 'async function dimLoadoutCounts',
    'armor gets DIM loadout counts from the live API (the in-a-loadout rescue)');
  has('vault-verdict.js', 'last copy of this exotic you own',
    'no exotic can ever have ALL its copies junked');
  has('vault-verdict.js', 'but it is the only copy of this exotic you own',
    'a DIM junk tag drops to review rather than destroying a sole exotic');

  sect('Auto-Manager — tagging & staging rules');
  has('vault-verdict.js', /def\.tt !== 5\) return skip\('not a legendary'\)/, 'legendaries only — exotics/rares never touched');
  has('vault-verdict.js', "d.w.tag !== 'junk'", 'manual junk never re-tagged');
  has('vault-verdict.js', /hasKeep \? null/, 'never adds a keep when one exists (never replaces your keep)');
  has('vault-verdict.js', 'protectedLast', 'last-copy guarantee present');
  has('vault-verdict.js', "'best copy'", 'last-copy keep writes DIM note "best copy"');
  has('vault-verdict.js', /junkStage: *5/, 'junk staging default: 5 per slot (2026-07-12: 5, not 3)');
  has('vault-verdict.js', /maxJunkPerRun: *25/, 'safety cap: <=25 junk tags per run');
  has('vault-verdict.js', /maxMovesPerRun: *20/, 'safety cap: <=20 moves per run');
  has('vault-verdict.js', /orbitSeconds: *60/, 'cadence: 60s safe/orbit');
  has('vault-verdict.js', /activitySeconds: *15/, 'cadence: 15s in-activity');
  has('vault-verdict.js', /idleSeconds: *120/, 'cadence: 120s game closed');
  has('vault-verdict.js', /ORBIT_ACTIVITY_HASH *= *82913930/, 'orbit is activity hash 82913930, not 0 (hard-won fact)');
  has('vault-verdict.js', '/api/tag-history', 'tag-history endpoint (every change, by source)');
  has('vault-verdict.js', '/api/auto/revert', 'one-click revert endpoint');
  has('vault-verdict.js', 'AUTO_DRYRUN', 'AUTO_DRYRUN env guard for agent testing');
  has('vault-verdict.js', 'w.autoFav', 'app favorites (green) tracked separately from Diego\'s manual (pink)');

  // ------------------------------------------------------------------- armor (RULES sect 4)
  // ---- the handoff docs must stay a handoff, not a changelog ------------------------------
  // CLAUDE.md: "When a feature ships: move its content from NEXT_PHASE.md into HANDOFF.md's
  // 'What works now' and delete it from NEXT_PHASE.md." On 2026-08-29 NEXT_PHASE had drifted to
  // 1138 lines of shipped history, and one section still told the next agent that finished work
  // was sitting unmerged on a branch — which by then was false and actively misleading.
  has('docs/NEXT_PHASE.md', '## What is actually open',
    'NEXT_PHASE names what is OPEN, so it stays a pickup point and not a changelog');
  hasNot('docs/NEXT_PHASE.md', /BLOCKER FOR EVERYTHING ON THIS BRANCH/,
    'no stale "this is unmerged" claim left in the pickup point');
  for (const [what, needle] of [
    ['the live-DIM armor fix', 'Armor reads LIVE DIM tags'],
    ['the page shell', 'ONE page shell for every page'],
    ['the DIM self-repair', 'DIM troubleshooting is fully automatic'],
    ['junk staging batching', 'Junk staging pushes ONE batch'],
  ]) has('docs/HANDOFF.md', needle, `HANDOFF has a "what works now" entry for ${what}`);

  // ---- local is the source of truth; GitHub is the backup (Diego 2026-08-29) ---------------
  // "make it clear what can be done so you don't run cloud sessions moving forward. The local
  // version should always be the one updated and then pushed to github as backup. The app runs
  // locally not on the cloud."
  has('CLAUDE.md', 'READ THIS FIRST — where are you running?',
    'CLAUDE.md opens by telling the agent to work out local vs cloud');
  has('CLAUDE.md', 'GitHub is a backup of that copy, not the other way round',
    'local is the source of truth, GitHub is the backup');
  has('CLAUDE.md', 'guardrails.js --where', 'and points at the machine check');
  has('tests/guardrails.js', 'function whereAmI', 'the local/cloud check is machine-run, not a judgement call');
  has('tests/guardrails.js', "process.argv.includes('--where')", '--where answers it on its own');

  // ---- junk staging is a BATCH, not a trickle (Diego 2026-08-29) --------------------------
  // "Auto manager keeps pushing junk to my character every other minute - it should push junk
  // pieces once and wait until I deleted and then push new ones." Two faults: it topped up to
  // junkStage on EVERY pass (dismantle one, get one back 60s later), and junk that landed in the
  // POSTMASTER was not counted as staged, so passes piled more on top of it forever.
  has('vault-verdict.js', 'function planStaging', 'the staging decision is a pure, testable function');
  has('vault-verdict.js', /if \(held > 0\) \{ waiting\.push/,
    'a slot holding un-dismantled junk is left ALONE (batch, not top-up)');
  has('vault-verdict.js', /x\.loc === 'char' \|\| x\.loc === 'postmaster'/,
    'junk in the postmaster counts as already staged (no pile-on)');
  hasNot('vault-verdict.js', /need = cfg\.junkStage - \(junkStaged\[slot\] \|\| 0\)/,
    'the old top-up rule is gone');
  has('vault-verdict.js', '!spilled.has(y.id)', 'the same piece can never be spilled twice in one run');
  has('vault-verdict.js', "stage: 'wait'", 'the run log says WHY a slot got nothing');
  has('auto-manager.html', "'waiting on you'", 'and the Auto-Manager page shows it');

  sect('Armor');
  has('vault-verdict.js', /staging only, NEVER tag armor|NEVER auto-tagged/, 'armor is staged but NEVER auto-tagged');
  has('vault-verdict.html', 'exofavs', 'exotic favorite-stat tuning persists (vv-exofavs)');
  has('vault-verdict.js', 'CURATED_SRC', 'set drop-location curated map still present (do not remove)');

  // Armor Review (Diego 2026-11-27): teach the engine by example. It must stay read-only toward
  // the account, and its routes must sit above the /api/armor prefix route or they never answer.
  {
    const src = read('vault-verdict.js') || '';
    const fn = (src.match(/function buildReviewQueue[\s\S]*?\r?\n}\r?\n/) || [''])[0];
    check('Armor Review queue never writes to Bungie or DIM',
      !!fn && !/dimWriteTag|setLock|SetLockState|bungiePost|TransferItem/.test(fn));
    const rv = src.indexOf("startsWith('/api/armor/review"), ar = src.indexOf("startsWith('/api/armor')");
    check('Armor Review routes sit above the /api/armor prefix route', rv > 0 && ar > 0 && rv < ar);
    has('vault-verdict.js', "['/review', 'armor-review.html']", 'Armor Review page is routed at /review');
    has('banner.js', "['/review', 'Armor Review']", 'Armor Review tab is in the banner nav');
    has('armor-review.html', "'/api/armor/review/answer'", 'Armor Review saves answers to its own endpoint');
    hasNot('armor-review.html', /declutter\/apply|\/api\/lock|\/api\/tag'/, 'Armor Review page cannot reach any account-writing endpoint');
    has('.gitignore', 'armor-review.json', "Diego's review answers are never committed");

    // Rules Diego confirmed from review batch 1 (2026-11-27, DIEGO_RULES §9)
    const dsFn = (src.match(/function dropStatsOf[\s\S]*?\r?\n}\r?\n/) || [''])[0];
    let dsOk = false;
    try {
      const f = new Function('ARCH_BY_PAIR', 'STATKEYS_A', dsFn + '; return dropStatsOf;')(
        { sm: 'Paragon', wg: 'Gunner' }, ['w', 'h', 'c', 'g', 's', 'm']);
      const a = f({ w: 30, h: 20, c: 5, g: 25, s: 5, m: 5 }, 'Gunner', 5);         // masterworked
      const b = f({ w: 1, h: 1, c: 1, g: 20, s: 30, m: 25 }, 'Paragon', 5);        // Balanced Tuning
      dsOk = a.w === 30 && a.g === 25 && a.h === 20 && a.c + a.s + a.m === 0 && b.w + b.h + b.c === 0 && b.g === 20;
    } catch { dsOk = false; }
    check('Rule 1: armor compares DROP stats (masterwork + Balanced Tuning stripped)', dsOk);
    has('vault-verdict.js', 'items = items.map((it) => (it.ds ?', 'Rule 1: armorDeclutter runs on drop stats');
    has('vault-verdict.js', /DEFAULT_PROTECTED_SETS = \["Atheon's Memory", 'Swordmaster', 'Sage Protector'\]/, 'Rule 2: Atheon\'s Memory / Swordmaster / Sage Protector seed the "keep a full set" checkbox');

    // 2026-12-13: set controls + stand-in exotics (edge-case table in docs/NEXT_PHASE.md)
    const crA = src.indexOf('const ARMOR_CLASSES = '), crB = src.indexOf('function readRatingsFile');
    let crOk = false, pcOk = false, pcDetail = '';
    try {
      const H = new Function('RATING_VALUES', src.slice(crA, crB) + '; return { cleanRatings, cleanProtect, ratingFor, protectFor, withClassValue };')(['4pc', '2pc', 'dontcare', 'und']);
      const r = H.cleanRatings({ A: 'ignore', B: '4pc', C: 'dontcare', D: 'bogus' });
      crOk = r.A === 'und' && r.B === '4pc' && r.C === 'dontcare' && !('D' in r);
      // 2026-12-14 per class: Titan 4pc + Warlock Don't care on the same set
      const t = [];
      const split = H.cleanRatings({ S: H.withClassValue(H.withClassValue('und', 'Titan', '4pc', 'und'), 'Warlock', 'dontcare', 'und') });
      t.push(['split kept', H.ratingFor(split, 'S', 'Titan') === '4pc' && H.ratingFor(split, 'S', 'Warlock') === 'dontcare' && H.ratingFor(split, 'S', 'Hunter') === 'und']);
      t.push(['all-classes click = one string', H.withClassValue({ Warlock: '4pc' }, '', '2pc', 'und') === '2pc']);
      t.push(['agreeing classes collapse to a string', H.cleanRatings({ S: { Warlock: '4pc', Hunter: '4pc', Titan: '4pc' } }).S === '4pc']);
      t.push(['old string file reads on every class', H.ratingFor({ S: '4pc' }, 'S', 'Hunter') === '4pc']);
      t.push(['missing set = Undecided', H.ratingFor({}, 'S', 'Titan') === 'und']);
      t.push(['bad per-class value = Undecided', H.ratingFor(H.cleanRatings({ S: { Titan: 'bogus', Warlock: '4pc' } }), 'S', 'Titan') === 'und']);
      const pr = H.cleanProtect({ A: true, B: { Titan: true }, C: { Titan: true, Warlock: true, Hunter: true }, D: {}, E: false });
      t.push(['protect per class', pr.A === true && pr.C === true && !('D' in pr) && !('E' in pr) && H.protectFor(pr, 'B', 'Titan') && !H.protectFor(pr, 'B', 'Warlock')]);
      const bad = t.filter(([, v]) => !v).map(([n]) => n);
      pcOk = !bad.length; pcDetail = bad.join(', ');
    } catch (err) { crOk = false; pcOk = false; pcDetail = err.message; }
    check('Old "Ignore" ratings migrate to Undecided (same engine verdicts), unknown values dropped', crOk);
    check('Set ratings + "keep a full set" are per class (Titan 4pc / Warlock Don\'t care on one set)', pcOk, pcDetail);
    has('vault-verdict.js', "return json({ ok: false, error: 'this set is chosen per class now",
      'A page opened before the per-class update can never flatten a per-class choice');
    has('vault-verdict.js', 'const fitRated = ratedFor(cls).filter', 'Each class aims only for the sets rated for THAT class');
    has('vault-verdict.js', '!protectFor(protectMap, setName, it.cls)) continue;   // ticked for THIS class', '"Keep a full set" keeps only on the classes it is ticked for');

    // 2026-12-14 fewest pieces: minPieceSolve on a tiny made-up vault
    let mpOk = false, mpDetail = '';
    try {
      const a0 = src.indexOf('const PRIO_W = '), a1 = src.indexOf('function isUpgrade(');
      const M = new Function('STATKEYS', src.slice(a0, a1) + '; return { minPieceSolve };')(['w', 'h', 'c', 'g', 's', 'm']);
      const S = ['Helmet', 'Gauntlets', 'Chest', 'Leg', 'Class Item'];
      let n = 0;
      const P = (slot, s, sb, x) => ({ id: 'p' + (++n), cls: 'Warlock', slot, x: !!x, n: x ? 'Exo' : slot, hash: x ? 1 : 0, sb: sb || '', t: 5, s: Object.assign({ w: 0, h: 0, c: 0, g: 0, s: 0, m: 0 }, s) });
      const build = (min) => ({ cls: 'Warlock', exotic: { hash: 1, n: 'Exo', slot: 'Helmet' }, prio: ['s', 'm', 'w', 'h', 'c', 'g'],
        min: Object.assign({ w: 0, h: 0, c: 0, g: 0, s: 0, m: 0 }, min), max: { w: 200, h: 200, c: 200, g: 200, s: 200, m: 200 } });
      const ex = P('Helmet', { s: 30, m: 25 }, '', true);
      const t = [];
      // 1. an identical copy that is already kept beats a fresh one
      const g1 = P('Gauntlets', { s: 30, m: 25 }, 'A'), g1b = P('Gauntlets', { s: 30, m: 25 }, 'A');
      const rest = S.slice(2).map((sl) => P(sl, { s: 30, m: 25 }, 'A'));
      let r = M.minPieceSolve(build({ s: 150, m: 150 }), [ex, g1, g1b, ...rest], { name: 'A', want: 4 }, (id) => id === g1b.id, 10);
      t.push(['kept twin reused', r.slots.Gauntlets.id === g1b.id]);
      // 2. floor reachable: a kept weaker piece that still reaches the floor wins over a stronger new one
      const g2 = P('Gauntlets', { s: 30, m: 25 }, 'A'), g2k = P('Gauntlets', { s: 25, m: 20 }, 'A');
      r = M.minPieceSolve(build({ s: 100, m: 100 }), [ex, g2, g2k, ...rest], { name: 'A', want: 4 }, (id) => id === g2k.id, 0);
      t.push(['floor met with kept piece', r.slots.Gauntlets.id === g2k.id && r.deficit === 0 && r.cost === 3]);
      // 3. floor unreachable: within close-enough (10) → kept piece; with 0 → the best one
      const g3 = P('Gauntlets', { s: 30, m: 25 }, 'A'), g3k = P('Gauntlets', { s: 25, m: 25 }, 'A');
      const pool3 = [ex, g3, g3k, ...rest], kept3 = (id) => id === g3k.id;
      const r10 = M.minPieceSolve(build({ s: 200, m: 200 }), pool3, { name: 'A', want: 4 }, kept3, 10);
      const r0 = M.minPieceSolve(build({ s: 200, m: 200 }), pool3, { name: 'A', want: 4 }, kept3, 0);
      t.push(['close-enough takes the kept piece', r10.slots.Gauntlets.id === g3k.id && r10.deficit - r10.best === 5]);
      t.push(['close-enough 0 = the very best', r0.slots.Gauntlets.id === g3.id && r0.deficit === r0.best]);
      // 4. 4-piece: an off-set piece is never used while the set has one in that slot
      const off = P('Gauntlets', { s: 30, m: 30 }, 'B'), inA = P('Gauntlets', { s: 20, m: 20 }, 'A');
      r = M.minPieceSolve(build({ s: 150, m: 150 }), [ex, off, inA, ...rest], { name: 'A', want: 4 }, () => false, 10);
      t.push(['4pc stays in the set', r.slots.Gauntlets.id === inA.id]);
      // 5. 2-piece: at least two pieces of the set, even when off-set pieces score higher
      const two = S.slice(1).flatMap((sl) => [P(sl, { s: 30, m: 30 }, 'B'), P(sl, { s: 20, m: 20 }, 'A')]);
      r = M.minPieceSolve(build({ s: 300, m: 300 }), [ex, ...two], { name: 'A', want: 2 }, () => false, 0);
      t.push(['2pc has two set pieces', S.filter((sl) => r.slots[sl] && r.slots[sl].sb === 'A').length === 2]);
      const bad = t.filter(([, v]) => !v).map(([nm]) => nm);
      mpOk = !bad.length; mpDetail = bad.join(', ');
    } catch (err) { mpOk = false; mpDetail = err.message; }
    check('Fewest pieces: kept copies reused, floor = good enough, close-enough tolerance, 2pc/4pc rules hold', mpOk, mpDetail);
    has('vault-verdict.js', '// DROP PASS.', 'Fewest pieces: a final pass drops any piece every build can do without');
    const rr = src.indexOf("startsWith('/api/armor/ratings')");
    check('Set-ratings route sits above the /api/armor prefix route', rr > 0 && ar > 0 && rr < ar);
    has('vault-verdict.js', "error: 'nothing to migrate'", 'An empty browser can never upload (migrate) blank ratings');
    has('vault-verdict.js', 'refusing to replace your ratings with an empty list', 'Ratings can never be replaced with an empty list');
    has('vault-verdict.js', "error: 'no ratings on the PC yet'", '"Keep the PC\'s" never writes an empty ratings file');
    has('vault-verdict.js', 'const R = engineRatings(ratings);', 'Apply runs on the PC ratings (same as the preview), never a browser copy');
    has('vault-verdict.js', "const k = `${it.cls}|${it.slot}|${it.a || '—'}`;", 'Protected sets keep one piece per class + slot + archetype');
    has('vault-verdict.js', 'if (undecided(it.cls)) {', 'A class with no ★ exotic is never junked by the engine (stand-ins only keep)');
    has('vault-verdict.js', "if (guessOnly) { say(c.id, 'oos'", 'Extra copies of an untuned stand-in exotic are never junked');
    has('vault-verdict.js', 'pool.filter((i) => i.cls === build.cls && i.slot === slot && !i.x && keptIds.has(i.id)', 'Reuse bias only reuses pieces of the SAME class (2026-12-13 bug)');
    has('vault-verdict.js', "|| (['keep', 'favorite'].includes(b.tag) ? 1 : 0)", 'Ties between identical pieces stick to the copy already tagged keep/favorite');
    has('vault-verdict.js', 'act.hash === ORBIT_ACTIVITY_HASH', 'Exotic usage is not counted in orbit / character select');
    has('.gitignore', 'armor-ratings.json', 'Set ratings file is never committed');
    has('.gitignore', 'exotic-usage.json', 'Exotic usage log is never committed');
    hasNot('vault-verdict.html', /data-r="ignore"/, 'Armor Vault no longer offers the ambiguous Ignore button');
    has('vault-verdict.html', 'pushRating({set:nm,rating:r,cls:setCls||undefined,v:2})', 'Armor Vault saves each rating click to the PC (one class, or all three)');
    has('vault-verdict.html', 'data-setcls=', 'Armor Vault set panel has class tabs (All classes / Warlock / Hunter / Titan)');
    has('vault-verdict.html', 'is chosen per class (${rSummary(nm)}).', 'Flattening a per-class set choice from "All classes" asks first');
    has('settings.html', 'id="thKeepSlack"', 'Close-enough points is adjustable in Settings');
    has('vault-verdict.js', "'Collective Psyche': ['solar', 'strand', 'prism']", 'Rule 3: Collective Psyche judged only by Solar/Strand/Prismatic builds');
    has('vault-verdict.js', 'None of the ${rows.length} builds that use', 'Rule 4: junk reasons name every build that passed on the piece');
  }

  // ------------------------------------------- weapon sources (2026-12-13, DIEGO_RULES §10)
  // "find the correct weapon loot for that activity and current and correct perks" + no
  // unobtainable weapons (Ghost Primus). Fixtures mirror the real manifest cases.
  sect('Weapon sources — where a weapon drops NOW');
  {
    let W = null;
    try { W = await import('../weapon-sources.js'); } catch (e) { bad('weapon-sources.js loads', String(e).slice(0, 80)); }
    if (W) {
      // --- loot index from tiny Bungie-shaped tables
      const items = {
        1: { itemType: 3, traitIds: ['releases.v970.core'] },   // No Survivors (current)
        2: { itemType: 3, traitIds: ['releases.v710.season'] }, // Rapacious Appetite (old)
        3: { itemType: 3, traitIds: ['releases.v470.season'] }, // seasonal badge weapon
        4: { itemType: 3, traitIds: ['releases.v960.core'] },   // Crucible list weapon
        5: { itemType: 3, traitIds: ['releases.v450.season'] }, // Menagerie weapon
      };
      const collectibles = {
        11: { itemHash: 1, sourceString: 'Source: "Ghosts of the Deep" Dungeon' },
        13: { itemHash: 3, sourceString: 'Source: Sundial Activity on Mercury' },
        15: { itemHash: 5, sourceString: 'Acquired from the Menagerie aboard the Leviathan.' },
      };
      const nodes = {
        498211331: { children: { presentationNodes: [{ presentationNodeHash: 100 }, { presentationNodeHash: 200 }, { presentationNodeHash: 300 }] } },
        100: { children: { collectibles: [{ collectibleHash: 11 }] } },
        200: { children: { collectibles: [{ collectibleHash: 13 }] } },
        300: { children: { collectibles: [{ collectibleHash: 15 }] } },
      };
      const activities = {
        a: { activityTypeHash: 608898761, displayProperties: { name: 'Ghosts of the Deep' } },
        b: { activityTypeHash: 2043403989, displayProperties: { name: 'Leviathan' } },
        c: { activityTypeHash: 2043403989, displayProperties: { name: 'Crown of Sorrow' } },
        d: { activityTypeHash: 9, displayProperties: { name: 'Control' }, rewards: [{ rewardItems: [{ itemHash: 4 }] }] },
      };
      const activityTypes = { 9: { displayProperties: { name: 'The Crucible' } } };
      const ffGraph = { x: { displayProperties: { name: 'Ghosts of the Deep' } } };
      let L = null;
      try { L = W.buildLootIndex({ items, collectibles, nodes, activities, activityTypes, ffGraph }); } catch (e) { bad('buildLootIndex runs', String(e).slice(0, 80)); }
      if (L) {
        check('A dungeon\'s Collections badge becomes its current loot list', JSON.stringify(L.acts['Ghosts of the Deep']?.w) === '[1]');
        check('Old seasonal / Menagerie badges are NOT treated as activity loot', !Object.values(L.acts).some((a) => a.w.includes(3) || a.w.includes(5)));
        check('Raids missing from the fireteam finder count as gone (Leviathan, Crown of Sorrow)', L.vaulted.includes('Leviathan') && L.vaulted.includes('Crown of Sorrow') && L.playable.includes('Ghosts of the Deep'));
        check('Activity reward lists become loot (Crucible playlist)', L.acts.Crucible?.w.includes(4) && L.acts.Control?.w.includes(4));
      }
      // --- classification, using the real cases
      const loot = { acts: { 'Last Wish': { k: 'raid', via: 'badge', w: [100], mx: 400 }, 'Ghosts of the Deep': { k: 'dungeon', via: 'badge', w: [10], mx: 970 }, 'Iron Banner': { k: 'type', via: 'rewards', w: [40], mx: 970 } },
        playable: ['Ghosts of the Deep', 'Prophecy'], vaulted: ['Leviathan', 'Crown of Sorrow'], rd: {} };
      const G = (key, ...vs) => ({ key, n: key, versions: vs });
      const C = W.classifyGroups([
        G('No Survivors', { h: 9, rel: 710, rr: true, src: '"Ghosts of the Deep" Dungeon', tt: 5 }, { h: 10, rel: 970, rr: true, src: 'Random Perks: This item cannot be reacquired from Collections.', tt: 5 }),
        G('Rapacious Appetite', { h: 20, rel: 710, rr: true, src: '"Ghosts of the Deep" Dungeon', tt: 5 }),
        G('Ghost Primus', { h: 30, rel: 300, rr: false, src: 'Leviathan raid.', tt: 5 }),
        G('The Forward Path', { h: 41, rel: 970, rr: true, src: 'Complete Iron Banner matches and earn rank-up packages from Lord Saladin.', tt: 5 }),
        G('Talons of the Eagle', { h: 42, rel: 400, rr: true, src: 'Complete Iron Banner matches and earn rank-up packages from Lord Saladin.', tt: 5 }),
        G('Calusea Noblesse', { h: 50, rel: 450, rr: true, src: 'Acquired from the raid "Crown of Sorrow."', tt: 5 }),
        G('Berenger\'s Memory', { h: 51, rel: 450, rr: true, src: 'Acquired from the Menagerie aboard the Leviathan.', tt: 5 }),
        G('Adjudicator', { h: 60, rel: 970, rr: true, src: '"Prophecy" Dungeon', tt: 5 }),
        G('Seraph Revolver', { h: 70, rel: 970, rr: true, src: '', tt: 5 }, { h: 71, rel: 700, rr: true, src: '"Prophecy" Dungeon', tt: 5 }),
        G('The Navigator', { h: 80, rel: 710, rr: false, src: '"Ghosts of the Deep" Dungeon', tt: 6 }),
        G('Round Robin', { h: 90, rel: 700, rr: true, src: 'Exploring Neomuna', tt: 5 }),
        G('No Survivors (Adept)', { h: 11, rel: 970, rr: true, src: '', tt: 5 }),
        G('The Supremacy', { h: 100, rel: 400, rr: true, src: 'Last Wish raid.', tt: 5 }, { h: 101, rel: 710, rr: true, src: '', tt: 5 }),
      ], loot);
      check('List names an older copy but a newer one exists: both copies\' perks count, no guessing (The Supremacy)', C['The Supremacy']?.st === 'loot' && C['The Supremacy'].cur === 100 && JSON.stringify(C['The Supremacy'].also) === '[101]');
      check('Reissued weapon: the copy on the loot list is the one used (its perks, not every copy\'s)', C['No Survivors']?.st === 'loot' && C['No Survivors'].cur === 10);
      check('Filler source text on the newest copy falls back to a real one for the label', C['No Survivors']?.src === '"Ghosts of the Deep" Dungeon');
      check('Old copy missing from the dungeon\'s current list = retired (Rapacious Appetite)', C['Rapacious Appetite']?.st === 'retired');
      check('Fixed-roll legendary is never farmable (Ghost Primus)', C['Ghost Primus']?.st === 'fixed');
      check('Current-era weapon missing from an incomplete playlist list is NOT retired (The Forward Path)', C['The Forward Path']?.st === 'open');
      check('Pre-Edge-of-Fate playlist weapon missing from its list = retired', C['Talons of the Eagle']?.st === 'retired');
      check('Weapon from a raid that can no longer be played = retired (Crown of Sorrow)', C['Calusea Noblesse']?.st === 'retired');
      check('"aboard the Leviathan" (Menagerie) is not the Leviathan raid', C['Berenger\'s Memory']?.st !== 'retired' || !/Leviathan/.test(C['Berenger\'s Memory']?.why));
      check('Playable dungeon with no badge: its source names it (Prophecy)', C.Adjudicator?.st === 'source' && C.Adjudicator.acts[0] === 'Prophecy');
      check('A source borrowed from an OLDER copy is only a label, never proof of where it drops', C['Seraph Revolver']?.st === 'open');
      check('Exotics are never retired or hidden (The Navigator keeps its dungeon)', C['The Navigator']?.st === 'source');
      check('Older release not on any list is tagged "old", not hidden and not called current', C['Round Robin']?.st === 'old');
      check('Adept copy inherits its base weapon\'s activity', C['No Survivors (Adept)']?.st === 'loot' && C['No Survivors (Adept)'].acts[0] === 'Ghosts of the Deep');
      // --- typo-tolerant activity search
      const acts = ['Ghosts of the Deep', 'Deep Stone Crypt', 'Vault of Glass', 'Trials of Osiris', 'Iron Banner', 'Prophecy', 'STRANDED', "Warlord's Ruin", 'Sundered Doctrine'];
      const top = (q) => acts.map((n) => [n, W.actScore(q, n)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
      const cases = [['GHOSTS OF THE DEEP', 'Ghosts of the Deep'], ['gost of the deap', 'Ghosts of the Deep'], ['gotd', 'Ghosts of the Deep'],
        ['deep', 'Ghosts of the Deep'], ['vault of glas', 'Vault of Glass'], ['vog', 'Vault of Glass'], ['dsc', 'Deep Stone Crypt'],
        ['trails of osiris', 'Trials of Osiris'], ['iron baner', 'Iron Banner'], ['profecy', 'Prophecy'], ['warlords ruin', "Warlord's Ruin"],
        ['sundred doctrin', 'Sundered Doctrine'], ['strand', ''], ['void', ''], ['no survivors', ''], ['the', '']];
      const miss = cases.filter(([q, want]) => top(q) !== want).map(([q, want]) => `"${q}"->${top(q) || 'none'} (want ${want || 'none'})`);
      check('Activity search tolerates typos, plurals, swapped letters and acronyms; weapon words never match', miss.length === 0, miss.join('; '));
      // --- armor sets: Bungie's playlist names (2026-12-13)
      const T = { 10: 'The Crucible', 11: 'Mission', 12: 'Solo Ops', 13: 'Iron Banner' };
      const act = (n, t, ...ih) => ({ displayProperties: { name: n }, activityTypeHash: t, rewards: [{ rewardItems: ih.map((h) => ({ itemHash: h })) }] });
      const ff = Object.fromEntries(['Control', 'Exodus Crash', 'Quickplay', 'Skywatch', 'A', 'B', 'C', 'D', 'Fortress'].map((n, i) => [i, { displayProperties: { name: n } }]));
      const SA = W.armorSetActs({
        sets: { 1: { setItems: [101, 102] }, 2: { setItems: [201] }, 3: { setItems: [301] }, 4: { setItems: [401] }, 5: { setItems: [501] } },
        activityTypes: Object.fromEntries(Object.entries(T).map(([h, n]) => [h, { displayProperties: { name: n } }])),
        ffGraph: ff,
        activities: { a1: act('Control', 10, 101), a2: act('Fortress', 13, 101), a3: act('Exodus Crash', 11, 102), a4: act('Old Battleground', 11, 102),
          a5: act('Red Rum', 10, 201), a6: act('Quickplay', 12, 301), a7: act('Skywatch', 12, 301),
          a8: act('A', 11, 401), a9: act('B', 11, 401), a10: act('C', 11, 401), a11: act('D', 11, 401), a12: act('Gone', 11, 501) },
      });
      check('Armor: PvP shows just the playlist, strikes are named, PvP first', SA[1]?.s === 'Crucible · Iron Banner · Strikes: Exodus Crash', SA[1]?.s);
      check('Armor: activities gone from the game are never named (Old Battleground)', !/Battleground/.test(SA[1]?.f || ''));
      check('Armor: a set listed only in Crucible events still says Crucible (Disaster Corps)', SA[2]?.s === 'Crucible', SA[2]?.s);
      check('Armor: Quickplay is not a name, the specific op is (Solo Ops: Skywatch)', SA[3]?.s === 'Solo Ops: Skywatch', SA[3]?.s);
      check('Armor: more than 3 names become a count, full list kept', SA[4]?.s === 'Strikes (4)' && SA[4].f === 'Strikes: A, B, C, D', SA[4]?.s);
      check('Armor: a set whose only listed strike is gone shows nothing', !SA[5]);
    }
    has('vault-verdict.js', 'const cls = man.loot ? classifyGroups(list, man.loot) : {};', 'Weapon pools take perks/source from the copy that drops now');
    has('vault-verdict.js', 'const key = Math.min(...perkVs.map((v) => v.h));', 'Pool entries keep the old key so existing farm watches still resolve');
    has('vault-verdict.js', 'slim7-${version}.json', 'Manifest cache carries release + random-roll + loot index (slim7)');
    has('vault-verdict.js', "startsWith('/weapon-sources.js')", 'Pages get the same activity matcher as the server tests');
    has('weapon-watch.html', "const HIDDEN_ST=new Set(['retired','fixed']);", 'Weapon Watch never offers retired / fixed-roll weapons to farm');
    has('weapon-watch.html', '(WATCH[h]&&WATCH[h].name&&POOLNAME[WATCH[h].name])', 'A watch saved under a stale hash still shows (by name)');
    has('vault-verdict.html', '${bungieLine(s)}', 'Armor set rows show Bungie playlist names under the label');
    has('perk-finder.html', "const farmable=wp=>(wp.st!=='retired'&&wp.st!=='fixed')||OWNEDW.has(wp.n);", 'Perk Finder Farmable lists only weapons that can still drop');
  }

  // -------------------------------------------------------------- perk lists (RULES sect 5)
  sect('Perk lists & Perk Finder');
  has('vault-verdict.js', /tt === 6\) continue; \/\/ skip exotics/, 'perk library skips exotic weapons');
  check('perk library keeps only pc===\'frames\' trait plugs (>=2 uses)', count('vault-verdict.js', "pc === 'frames'") + count('vault-verdict.js', "pc==='frames'") >= 2);
  check('foldPerkName used across the pipeline (>=4 uses)', count('vault-verdict.js', 'foldPerkName') >= 4);
  has('vault-verdict.js', 'Golden Tricorn', 'Golden Tricorn Enhanced manifest quirk handled');
  has('perk-finder.html', 'const lib=new Set(LIB.map(p=>p.n));', 'Rate-ungraded restricted to curated trait library (2026-07-17 fix)');
  has('perk-finder.html', 'if(def.tt!==5) continue;', 'Rate-ungraded restricted to LEGENDARY weapons (2026-07-17 fix)');
  has('vault-verdict.js', 'wilsonLB', 'popularity = Wilson score (old-perk inflation fix)');
  has('perk-finder.html', 'perkGaps', 'Rate-ungraded review feature present');

  // --------------------------------------------------------------------- UI (RULES sect 6)
  sect('UI — BrayTech look & locked behaviors');
  const ALL_PAGES = ['vault-verdict.html', 'weapon-watch.html', 'weapon-vault.html', 'weapon-drops.html',
    'perk-finder.html', 'fashion.html', 'auto-manager.html', 'settings.html', 'artifacts.html', 'builds.html',
    'armor-review.html'];
  for (const f of ALL_PAGES) {
    check(f + ' has shared banner + theme', count(f, 'banner.js') >= 1 && count(f, 'theme.css') >= 1);
  }
  for (const f of ['weapon-watch.html', 'weapon-vault.html', 'weapon-drops.html', 'perk-finder.html', 'builds.html']) {
    check(f + ' has perk hover popup (perktip.js)', count(f, 'perktip.js') >= 1);
  }
  for (const f of ['vault-verdict.html', 'weapon-watch.html', 'weapon-vault.html', 'weapon-drops.html', 'perk-finder.html', 'fashion.html']) {
    check(f + ' has gentle auto-reload hook (GRELOAD)', count(f, 'GRELOAD') >= 1);
  }
  has('perktip.js', /HOVER_DELAY *= *400/, 'perk popup waits 400ms (cards must not move mid-tap)');
  has('theme.css', '--fav-auto', 'app-favorite green token');
  has('theme.css', '--fav-man', 'manual-favorite pink token (Diego\'s favorites are sacred)');
  has('theme.css', 'Arimo', 'self-hosted Arimo type');
  has('weapon-vault.html', 'eqbig', 'equipped tile 1.7x (Diego-confirmed proportion)');
  has('weapon-vault.html', 'invcap', 'character inventory capped to 3x3');
  for (const f of ['weapon-watch.html', 'weapon-vault.html', 'vault-verdict.html']) {
    check(f + ' search is punctuation-insensitive (normQ)', count(f, 'normQ') >= 1);
  }
  has('weapon-watch.html', "reload:'Reload Speed'", 'MW stat map: reload -> Reload Speed (manifest-checked, do not guess)');
  has('weapon-watch.html', 'renderKeepingAnchor', 'scroll anchoring — page never jumps mid-tap');
  has('weapon-watch.html', 'MW_STAT_NAME', 'MW badge rides with its actual stat');
  has('banner.js', 'gb-upd', '"Updated Xs ago" freshness chip on every page');

  // ---- one page shell for every page (RULES sect 6, Diego 2026-08-28) ----------------
  // "make them all consistent, banner size, positioning ... every page behaves like an
  // independent style". Page width + gutters live ONLY in theme.css; a page that sets its
  // own body max-width/padding again would drift the banner right back out of alignment.
  has('theme.css', '--page-max', 'one shared page width token');
  has('theme.css', '--page-pad', 'one shared page gutter token');
  has('theme.css', /\.page\{[^}]*max-width:var\(--page-max\)/, 'the .page column uses the shared width');
  has('banner.js', 'gb-in', 'banner centres on the same column as page content');
  has('banner.js', 'gb-nav', 'section tabs render as their own strip');
  for (const f of [...ALL_PAGES, 'setup.html']) {
    check(f + ' wraps content in <main class="page">', count(f, '<main class="page">') === 1);
    const src = read(f) || '';
    // (?<![\w.#-]) so `.wbody{padding}` / `.body{padding}` class rules don't false-positive
    check(f + ' sets no page width of its own', !/(?<![\w.#-])body\s*\{[^}]*max-width/.test(src),
      'a body{max-width} rule is back — width belongs in theme.css');
    check(f + ' sets no body padding of its own', !/(?<![\w.#-])body\s*\{[^}]*padding/.test(src),
      'a body{padding} rule is back — spacing belongs in theme.css');
  }

  // ---- design tokens live in ONE place (2026-08-28 cleanup) --------------------------------
  // Nine pages used to carry their own :root palette. theme.css loads last so its values always
  // won — the copies were dead, and editing one did nothing (which is how artifacts.html ended
  // up referencing an undefined --void). One :root, in theme.css.
  for (const f of [...ALL_PAGES, 'setup.html']) {
    hasNot(f, /:root\s*\{/, f + ' declares no :root palette of its own');
  }
  for (const t of ['--void', '--arc', '--kinetic', '--stasis', '--strand', '--exotic', '--fav',
                   '--und', '--el', '--pve', '--pvp', '--rail']) {
    has('theme.css', t + ':', 'theme.css defines ' + t);
  }
  // every var() a page uses must resolve — either from theme.css or an inline style="--x:..."
  {
    const themeVars = new Set((read('theme.css') || '').match(/--[\w-]+(?=\s*:)/g) || []);
    for (const f of [...ALL_PAGES, 'setup.html']) {
      const src = read(f) || '';
      const style = (src.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
      const inline = new Set(src.match(/--[\w-]+(?=\s*:)/g) || []);   // style="--elc:..." etc.
      const used = new Set(style.match(/var\(\s*(--[\w-]+)\s*\)/g) || []);
      const missing = [...used].map((u) => u.replace(/var\(\s*|\s*\)/g, ''))
        .filter((v) => !themeVars.has(v) && !inline.has(v));
      check(f + ' has no unresolved CSS variables', missing.length === 0, missing.join(', '));
    }
  }

  // ---- DIM sync must be able to recover, and must say so when it can't (2026-08-29) --------
  // Diego: "check the sync with DIM ... figure out why it's not working." Root cause was that
  // DIM answers 401 for five different reasons (OriginMismatch / ApiKeyMismatch /
  // UnknownProfileId / expired JWT / WebAuthRequired) and EVERY one of them leaves our cached
  // token looking valid — it has not hit its expiry — so the server re-sent the same dead token
  // every 30s forever and quietly served stale tags. Only a /setup re-login ever cleared it.
  has('vault-verdict.js', 'async function dimCall', 'every DIM call goes through the 401-recovering wrapper');
  has('vault-verdict.js', 'function dimForget', 'a rejected DIM token is thrown away, not reused');
  has('vault-verdict.js', 'DIM_RETRY_AFTER', 'a token DIM refuses twice backs off instead of hammering');
  has('vault-verdict.js', 'function dimJwt', 'the DIM token is decoded so we can agree with DIM about the profile');
  has('vault-verdict.js', /allowed\.includes\(String\(pid\)\)/,
    'platformMembershipId is reconciled against the token profileIds (no silent UnknownProfileId)');
  for (const call of ['\'read\'', '\'write\'', '\'bulk write\'', '\'loadouts\'']) {
    check('DIM ' + call.replace(/\\?'/g, '') + ' is routed through dimCall',
      (read('vault-verdict.js') || '').includes('], ' + call + ');'));
  }
  hasNot('vault-verdict.js', /const \{ key, token, pid \} = await dimAuth\(e\);\s*\n\s*const res = await fetch/,
    'no DIM call bypasses dimCall by calling dimAuth + fetch directly');
  check('dim-doctor.js ships (the error message points users at a file that exists)',
    read('dim-doctor.js') !== null && read('DIM-DOCTOR.cmd') !== null);
  has('banner.js', "'DIM sync error'", 'a DIM failure is named in the chip, not just a red dot');

  // ---- DIM troubleshooting is AUTOMATIC (Diego 2026-08-29) ---------------------------------
  // "I want you to fully automate this troubleshooting so you can do without my intervention."
  // The server must diagnose and repair itself; nothing may require Diego to run a command
  // except the one case no code can fix (his Bungie login lapsing).
  check('dim-diagnose.js is the single shared diagnosis', read('dim-diagnose.js') !== null);
  has('vault-verdict.js', "import { diagnose, fixText, FIX } from './dim-diagnose.js'",
    'the server uses the SAME diagnosis as the command line (they cannot drift)');
  has('dim-doctor.js', "from './dim-diagnose.js'", 'the command line is a thin shell over that module');
  has('vault-verdict.js', 'async function dimSelfHeal', 'the server repairs DIM by itself');
  has('vault-verdict.js', 'async function dimReregisterApp', 'it can re-register a dead DIM app unattended');
  has('vault-verdict.js', /dimSelfHeal\(e, 'startup'\)/, 'a self-check runs shortly after boot');
  has('vault-verdict.js', /dimSelfHeal\(e, 'periodic'\)/, 'and keeps running on a timer');
  has('vault-verdict.js', /setTimeout\(\(\) => \{ dimSelfHeal\(e, `401/,
    'a 401 that survives a re-auth triggers the self-check automatically');
  has('vault-verdict.js', "req.url.startsWith('/api/dim/health')", 'DIM health is readable without running anything');
  has('vault-verdict.js', 'DIM_APP_FILE + \'.bak\'', 're-registering keeps the old DIM app file as a .bak');
  has('settings.html', 'id="dimCard"', 'Settings shows DIM health so nothing has to be typed');
  has('settings.html', "fetch('/api/dim/health'", 'the card reads the live verdict');
  hasNot('vault-verdict.js', /run: node dim-doctor\.js/,
    'the server no longer tells Diego to run a command for something it fixes itself');

  // ---- static assets are cached, not re-read and re-sent on every hit ----------------------
  has('vault-verdict.js', 'const sendStatic', 'vault server caches static assets in memory');
  has('vault-verdict.js', "ETag: rec.tag", 'vault server sends an ETag so repeats get a 304');
  hasNot('vault-verdict.js', /return res\.end\(fs\.readFileSync\(path\.join\(__dirname, '[\w-]+\.html'\)\)\)/,
    'no page route re-reads its HTML off disk per request');
  has('server.js', 'function sendSkin', 'display server caches the shared skin too');

  // ---- the display server (3000) is on the same shell as the rest (Diego 2026-08-28) -------
  has('server.js', "path === '/theme.css'", 'display server serves the shared theme');
  has('server.js', 'function shell(', '/settings uses the shared page shell');
  has('server.js', 'class="gb-in"', '/settings renders the same banner strip');
  hasNot('server.js', /background:#f4f4f5/, 'the old light-grey settings page is gone');
  // Diego 2026-08-28, verbatim: "you can change the settings page, but not the terminal, it
  // works well and I didn't ask you to change that." ONLY /settings was restyled. The status
  // page at / keeps its original plain markup, and render.js (the e-ink pipeline) is untouched.
  has('server.js', 'Destiny 2 TRMNL dashboard</h2>', 'status page / keeps its original markup');
  has('server.js', "font-family:Arial,Helvetica,sans-serif;margin:24px", 'status page / is not on the shared theme');
  hasNot('server.js', /shell\('Destiny 2 TRMNL — Status'/, 'status page / was NOT moved onto the shell');

  // ------------------------------------------------------------------ sharing (RULES sect 7)
  sect('Setup wizard & sharing');
  hasNot('setup.html', /type=["']password["']/, 'passwords are NEVER typed into the app (bungie.net OAuth only)');
  has('vault-verdict.js', "['/setup', '/api/setup', '/api/status', '/theme.css', '/banner.js', '/fonts/']",
    'setup-mode gate whitelist intact');
  check('INSTALL.cmd + FRIEND_SETUP.md exist', read('INSTALL.cmd') !== null && read('docs/FRIEND_SETUP.md') !== null);

  // ----------------------------------------------------------------- display server (TRMNL)
  sect('TRMNL display server');
  has('server.js', /serverStartedAt < 90000/, 'startup grace: 90s of fast polling (no reset-button needed)');
  has('server.js', 'activeAlert', 'god-roll drop alert interrupts the rotation');
  has('render.js', "a.title || 'GOD ROLL DROP'", 'drop-alert title override (Build Crafter armor upgrades)');
  has('render.js', 'renderDropAlert', 'renderDropAlert page exists');
  has('server.js', '/display', 'phone /display page served');

  // --------------------------------------------------------------------- data safety & git
  sect('Data safety & git hygiene');
  check('saveJsonSafe (.bak before overwrite) used widely', count('vault-verdict.js', 'saveJsonSafe') >= 10);
  let tracked = '';
  try { tracked = execSync('git ls-files', { cwd: ROOT }).toString(); } catch { }
  if (!tracked) skp('git ls-files unavailable');
  else {
    const secret = ['tokens.json', '.env\n', 'weapon-tags.json', 'weapon-watch.json', 'auto-manage.json',
      'config.json', 'builds.json', 'fashion.json', 'perk-combos.json', 'perk-favorites.json',
      'tag-history.json', 'auto-history.json', 'auto-applied.json', 'weapon-seen.json',
      '.dim-token.json', '.dim-app.json', 'snapshot.json'];
    const leaked = secret.filter((f) => tracked.split('\n').includes(f.replace('\n', '')));
    check('no personal/secret files tracked by git', leaked.length === 0, 'TRACKED: ' + leaked.join(', '));
  }

  // ------------------------------------------------------------------------- live servers
  if (STATIC_ONLY) {
    sect('Live checks'); skp('skipped (--static)');
  } else {
    sect('Live — Vault Verdict (8787), GET-only');
    let st = null;
    try { st = await (await fetchOk('http://127.0.0.1:8787/api/status', 6000)).json(); } catch { }
    if (!st) { skp('8787 not reachable — start it (REBOOT.cmd) for full coverage'); }
    else {
      ok('/api/status answers');
      info('game ' + (st.gameUp ? 'RUNNING' : 'closed') + ' · auto-manager ' + (st.auto && st.auto.enabled ? 'ENABLED' : 'off')
        + ' · activity: ' + ((st.activity && st.activity.name) || '?'));
      if (st.dim && st.dim.err) bad('DIM sync healthy', st.dim.err); else ok('DIM sync healthy (no last error)');
      try {
        const p = await (await fetchOk('http://127.0.0.1:8787/api/perks', 30000)).json();
        const perks = p.perks || [];
        check('perk library size sane (150-400, got ' + perks.length + ')', perks.length >= 150 && perks.length <= 400,
          'inflation/deflation — frames or exotic perks may have crept in, or the library broke');
        const frames = perks.filter((x) => / Frame$| Glaive$/.test(x.n || ''));
        check('no weapon frames in the perk library', frames.length === 0, frames.slice(0, 5).map((x) => x.n).join(', '));
        check('perks carry popularity + insight fields', perks.length > 0 && 'pop' in perks[0] && ('dsc' in perks[0] || 'insight' in perks[0]));
      } catch (e) { bad('/api/perks reachable', String(e).slice(0, 80)); }
      try {
        const w = await (await fetchOk('http://127.0.0.1:8787/api/weapons', 45000)).json();
        const ws = w.weapons || [];
        check('/api/weapons returns weapons (' + ws.length + ')', ws.length > 50);
        const noScore = ws.filter((x) => typeof x.rollScore !== 'number' || !x.rollBasis);
        check('every copy has rollScore + rollBasis (ONE SCORE rule)', noScore.length === 0, noScore.length + ' copies missing');
        const watched = ws.filter((x) => x.rollBasis === 'watched');
        check('watched copies carry watchScore + rollVia', watched.length === 0 || watched.every((x) => typeof x.watchScore === 'number' && x.rollVia));
        check('armor list present for junk staging', Array.isArray(w.armor) && w.armor.length > 0);
        check('perk icons + descriptions ride along', !!w.perkIcons && !!w.perkDescs);
        check('autoFav flag present (green vs pink favorites)', ws.some((x) => 'autoFav' in x));
      } catch (e) { bad('/api/weapons reachable', String(e).slice(0, 80)); }
      try {   // weapon sources against Bungie's live data (2026-12-13)
        const p = await (await fetchOk('http://127.0.0.1:8787/api/weapon-pools', 120000)).json();
        const ws = p.weapons || [], by = (n) => ws.find((x) => x.n === n);
        check('/api/weapon-pools carries the loot index (' + (p.activities || []).length + ' activities)', p.hasLoot && (p.activities || []).length > 50);
        const gotd = ws.filter((x) => (x.acts || []).includes('Ghosts of the Deep') && x.st === 'loot' && x.tt !== 6 && !/\(Adept\)$/.test(x.n)).map((x) => x.n).sort();
        check('Ghosts of the Deep = No Survivors, New Pacific Epitaph, Cold Comfort, Greasy Luck (+ their Adept copies)', JSON.stringify(gotd) === JSON.stringify(['Cold Comfort', 'Greasy Luck', 'New Pacific Epitaph', 'No Survivors']), gotd.join(', '));
        check('Rapacious Appetite is retired, Ghost Primus is fixed-roll', by('Rapacious Appetite')?.st === 'retired' && by('Ghost Primus')?.st === 'fixed');
        const ns = by('No Survivors');
        check('No Survivors shows only perks its current copy rolls (no Surplus / Discord)', ns && ns.st === 'loot' && !ns.pool.flat().includes('Surplus') && !ns.pool.flat().includes('Discord') && ns.pool[0].includes('Demolitionist'));
        check('Current Iron Banner weapons are not called retired (The Forward Path)', by('The Forward Path') && by('The Forward Path').st !== 'retired');
        const watch = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'weapon-watch.json'), 'utf8')); } catch { return {}; } })();
        const names = new Set(ws.map((x) => x.n));
        const lost = Object.values(watch).filter((c) => c && c.name && !names.has(c.name)).map((c) => c.name);
        check('Every watched weapon still has a pool entry by name', lost.length === 0, lost.join(', '));
      } catch (e) { bad('/api/weapon-pools reachable', String(e).slice(0, 80)); }
      try {   // armor set labels + Bungie's playlist names (2026-12-13)
        const ar = await (await fetchOk('http://127.0.0.1:8787/api/armor', 120000)).json();
        const S = ar.sets || {}, ba = (n) => S[n]?.ba?.s || '';
        const lum = Object.keys(S).find((n) => /^Luminopotent/.test(n));
        if (lum) check('Luminopotent: label stays "Vanguard Ops", Bungie names Strikes + Solo Ops', S[lum].src === 'Vanguard Ops' && /Strikes/.test(ba(lum)) && /Solo Ops/.test(ba(lum)), ba(lum));
        const raid = Object.entries(S).filter(([, s]) => s.ba && /raid|dungeon/i.test(s.src)).map(([n]) => n);
        check('Raid / dungeon sets get no playlist line (their armor is not on reward lists)', raid.length === 0, raid.join(', '));
        check('Every curated label is still shown (nothing replaced)', Object.values(S).every((s) => typeof s.src === 'string'));
      } catch (e) { bad('/api/armor reachable', String(e).slice(0, 80)); }
      try {
        const a = await (await fetchOk('http://127.0.0.1:8787/api/auto', 10000)).json();
        const thr = (a.cfg && a.cfg.thr) || {};
        check('/api/auto config has all 5 thresholds', ['unwatchedJunk', 'watchedJunk', 'keep', 'fav', 'comboFloor'].every((k) => k in thr));
        info('live thresholds: junk<' + thr.unwatchedJunk + '/' + thr.watchedJunk + ' keep>=' + thr.keep + ' fav>=' + thr.fav + ' floor ' + thr.comboFloor
          + (a.cfg.enabled ? '  [auto-manager ENABLED — only Diego may switch this]' : '  [auto-manager off]'));
      } catch (e) { bad('/api/auto reachable', String(e).slice(0, 80)); }
      try {
        const acct = await (await fetchOk('http://127.0.0.1:8787/api/account', 15000)).json();
        check('/api/account has name + emblem chars', !!acct.name && Array.isArray(acct.chars) && acct.chars.length > 0 && !!acct.chars[0].emblemBg);
      } catch (e) { bad('/api/account reachable', String(e).slice(0, 80)); }
      for (const [route, marker] of [['/', 'banner.js'], ['/weapons', 'banner.js'], ['/vault', 'banner.js'],
      ['/drops', 'banner.js'], ['/perks', 'banner.js'], ['/fashion', 'banner.js'], ['/auto', 'banner.js'],
      ['/settings', 'banner.js'], ['/artifacts', 'banner.js'], ['/builds', 'banner.js'], ['/review', 'banner.js']]) {
        try {
          const r = await fetchOk('http://127.0.0.1:8787' + route, 8000);
          const body = await r.text();
          check('page ' + route + ' serves with banner', r.status === 200 && body.includes(marker), 'status ' + r.status);
        } catch (e) { bad('page ' + route, String(e).slice(0, 60)); }
      }
    }

    sect('Live — TRMNL display (3000), GET-only');
    let up3000 = false;
    try { up3000 = (await fetchOk('http://127.0.0.1:3000/', 6000)).status === 200; } catch { }
    if (!up3000) { skp('3000 not reachable — start it (REBOOT.cmd) for full coverage'); }
    else {
      ok('status page answers');
      try {
        const r = await fetchOk('http://127.0.0.1:3000/screen.png', 15000);
        const buf = Buffer.from(await r.arrayBuffer());
        check('/screen.png is a real PNG', r.status === 200 && buf[0] === 0x89 && buf[1] === 0x50);
      } catch (e) { bad('/screen.png', String(e).slice(0, 60)); }
      try {
        const r = await fetchOk('http://127.0.0.1:3000/api/display', 10000);
        const t = await r.text();
        check('/api/display BYOS endpoint answers with refresh_rate', r.status === 200 && t.includes('refresh_rate'));
      } catch (e) { bad('/api/display', String(e).slice(0, 60)); }
      try {
        const r = await fetchOk('http://127.0.0.1:3000/display', 8000);
        check('phone /display page serves', r.status === 200);
      } catch (e) { bad('/display', String(e).slice(0, 60)); }
      try {
        const r = await fetchOk('http://127.0.0.1:3000/settings', 8000);
        check('/settings page serves', r.status === 200);
      } catch (e) { bad('/settings', String(e).slice(0, 60)); }
    }
  }

  // ---------------------------------------------------------------------------- summary
  console.log('\n' + '='.repeat(60));
  console.log('RESULT: ' + pass + ' passed, ' + fail + ' failed, ' + skip + ' skipped');
  if (fail) {
    console.log('\nFAILED RULES:');
    for (const f of failures) console.log('  - ' + f);
    console.log('\nA failed check means a Diego rule regressed (or this checker is stale');
    console.log('after an agreed change — update the check ONLY with the matching doc edit).');
    process.exitCode = 1;
  } else {
    console.log('All locked rules verified.');
  }
})();
