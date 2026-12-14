// weapon-sources.js — where a weapon drops NOW, from Bungie's own manifest (2026-12-13).
//
// Diego: "the tool should also be able to understand typos on the name of the dungeon, find
// the correct weapon loot for that activity and current and correct perks that roll in that
// drop" + "bungie has this correctly" + no unobtainable weapons (Ghost Primus).
//
// Signals used (all verified against manifest 245114.26.10.13.2000-1-bnet.66137):
//  * Release trait: DestinyInventoryItemDefinition.traitIds holds 'releases.v970.core' etc.
//    A reissue is a NEW item hash with a higher release; the newest is the one that drops.
//  * Random roll: a trait column (WEAPON_PERKS socket 3/4) with randomizedPlugSetHash.
//    Ghost Primus 2505533224 has only reusablePlugSetHash -> fixed roll, never farmable.
//  * Collections badges (presentation node 498211331): a raid/dungeon badge lists exactly
//    the weapons that drop there now (Ghosts of the Deep badge = the 4 v970 weapons; the
//    old Rapacious Appetite is not on it). Badges exclude exotics. Old seasonal badges
//    (Season of Dawn, Black Armory...) are skipped because their weapons' collectible
//    sources do not name one playable raid/dungeon.
//  * Activity reward lists: DestinyActivityDefinition.rewards[].rewardItems names the real
//    weapon drops of Portal activities, strikes/Nightfalls, Crucible, Iron Banner, Trials,
//    Gambit, exotic missions. Raids/dungeons only list "Powerful Gear" there.
//  * Playable now: DestinyFireteamFinderActivityGraphDefinition names every activity the
//    game still offers. Leviathan / Crown of Sorrow / Scourge of the Past are not in it.


const BADGES_NODE = 498211331;
const RAID_TYPE = 2043403989, DUNGEON_TYPE = 608898761;
const WEAPON_PERKS_CAT = 4241085061;
// activity TYPES whose reward lists are aggregated into one searchable entry (a Crucible
// weapon is "Crucible loot", whichever playlist listed it).
const TYPE_AGG = new Set(['The Crucible', 'Iron Banner', 'Trials of Osiris', 'Gambit', 'Nightfall',
  'Vanguard Op', 'Solo Ops', 'Onslaught', 'Seasonal Arena', 'Crawl', 'Sparrow Racing League']);
// of those, the ones authoritative enough to call a weapon "retired" when its source names
// the activity but the current list doesn't carry it.
const RETIRE_BY_TYPE = new Set(['The Crucible', 'Iron Banner', 'Trials of Osiris', 'Gambit', 'Nightfall']);
const TYPE_LABEL = { 'The Crucible': 'Crucible', 'Vanguard Op': 'Vanguard Ops' };

const relNum = (traitIds) => {
  const t = (traitIds || []).find((x) => typeof x === 'string' && x.startsWith('releases.v'));
  const m = t && t.match(/^releases\.v(\d+)/);
  return m ? Number(m[1]) : 0;
};

// trait columns 3 + 4 of a full item def -> does it roll random perks?
function isRandomRoll(def) {
  const cat = def?.sockets?.socketCategories?.find((c) => c.socketCategoryHash === WEAPON_PERKS_CAT);
  const idx = cat?.socketIndexes || [];
  return [idx[2], idx[3]].some((i) => i !== undefined && !!def.sockets.socketEntries[i]?.randomizedPlugSetHash);
}

// Normalise for comparison: lower case, no apostrophes/quotes/punctuation, no leading "the".
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/['’"“”.,:!?()]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^the /, '');
const cleanSrc = (s) => String(s || '').replace(/^Source:\s*/i, '').trim();

// "The Pantheon: Oryx Exalted" -> "The Pantheon"; "The Desert Perpetual (Epic)" -> "The Desert
// Perpetual"; "Leviathan, Spire of Stars" -> "Leviathan"; "Vault of Glass: Challenge Mode" -> VoG.
const baseActName = (n) => String(n || '').replace(/\s*\([^)]*\)\s*$/, '').split(/[:,]/)[0].trim();

// Does a collectible source string name this raid/dungeon? Needs the activity name AND either
// the word raid/dungeon or the source being exactly the name — "aboard the Leviathan" (the
// Menagerie) must not count as the Leviathan raid.
function mentionsActivity(src, actName) {
  const s = ` ${norm(cleanSrc(src))} `, a = norm(actName);
  if (!a) return false;
  if (s.trim() === a) return true;
  return s.includes(` ${a} `) && /\b(raid|dungeon)\b/.test(s);
}
// Plain whole-word mention, for PvP/Gambit/Nightfall type names ("Iron Banner").
function mentionsWord(src, word) {
  const s = ` ${norm(cleanSrc(src))} `, a = norm(word);
  return !!a && s.includes(` ${a} `);
}

// Build the loot index once per manifest. Inputs are the raw Bungie tables.
//   -> { acts: {name: {k, w:[itemHash], via}}, playable:[raid/dungeon names], vaulted:[...] }
function buildLootIndex({ items, collectibles, nodes, activities, activityTypes, ffGraph }) {
  const isWeapon = (h) => items[h]?.itemType === 3;
  const ff = new Set(Object.values(ffGraph || {}).map((g) => norm(g.displayProperties?.name)).filter(Boolean));

  // raid + dungeon names, split into playable (in the fireteam finder) and vaulted.
  const rd = {};   // base name -> 'raid'|'dungeon'
  for (const a of Object.values(activities || {})) {
    const k = a.activityTypeHash === RAID_TYPE ? 'raid' : a.activityTypeHash === DUNGEON_TYPE ? 'dungeon' : '';
    if (!k) continue;
    const n = baseActName(a.originalDisplayProperties?.name || a.displayProperties?.name);
    if (!n || /^featured /i.test(n)) continue;
    if (!rd[n] || rd[n] === 'raid') rd[n] = rd[n] || k;
  }
  const playable = Object.keys(rd).filter((n) => ff.has(norm(n)));
  const vaulted = Object.keys(rd).filter((n) => !ff.has(norm(n)));
  const rdOfSrc = (src, pool) => pool.find((n) => mentionsActivity(src, n)) || '';

  const acts = {};
  const add = (name, k, via, hashes) => {
    const e = acts[name] || (acts[name] = { k, via, w: [] });
    for (const h of hashes) if (!e.w.includes(Number(h))) e.w.push(Number(h));
  };

  // 1) Collections badges -> current raid/dungeon loot.
  const colItems = (nh, out = []) => {
    const n = nodes?.[nh]; if (!n) return out;
    for (const c of n.children?.collectibles || []) out.push(c.collectibleHash);
    for (const c of n.children?.presentationNodes || []) colItems(c.presentationNodeHash, out);
    return out;
  };
  for (const c of nodes?.[BADGES_NODE]?.children?.presentationNodes || []) {
    const ws = [...new Set(colItems(c.presentationNodeHash))].map((ch) => collectibles[ch])
      .filter((col) => col && isWeapon(col.itemHash));
    if (!ws.length) continue;
    const votes = {};
    for (const col of ws) { const a = rdOfSrc(col.sourceString, playable); if (a) votes[a] = (votes[a] || 0) + 1; }
    const best = Object.entries(votes).sort((x, y) => y[1] - x[1])[0];
    if (!best || best[1] < ws.length * 0.6) continue;    // seasonal/destination badge, not one activity
    for (const col of ws) {
      const own = rdOfSrc(col.sourceString, playable);
      add(own || best[0], rd[own || best[0]], 'badge', [col.itemHash]);
    }
  }

  // 2) Activity reward lists (Portal, strikes, Crucible, Iron Banner, Trials, Gambit...).
  for (const a of Object.values(activities || {})) {
    const ws = [];
    for (const r of a.rewards || []) for (const ri of r.rewardItems || []) if (isWeapon(ri.itemHash)) ws.push(ri.itemHash);
    if (!ws.length) continue;
    const n = baseActName(a.originalDisplayProperties?.name || a.displayProperties?.name);
    const tn = activityTypes?.[a.activityTypeHash]?.displayProperties?.name || '';
    if (rd[n]) continue;                                     // raid/dungeon: the badge is authoritative
    if (n && n !== tn) add(n, 'activity', 'rewards', ws);
    if (TYPE_AGG.has(tn)) add(TYPE_LABEL[tn] || tn, 'type', 'rewards', ws);
  }
  for (const [n, k] of Object.entries(rd)) if (acts[n]) acts[n].k = k;
  for (const e of Object.values(acts)) e.mx = Math.max(0, ...e.w.map((h) => relNum(items[h]?.traitIds)));
  return { acts, playable, vaulted, rd };
}

// Classify weapon groups (all versions of one weapon, grouped by name|type|slot).
//   versions: [{h, rel, rr, src, tt}]  ->  {cur, st, acts, why, rel}
//   st: 'loot'    — on a current Bungie loot list (raid/dungeon badge or activity rewards)
//       'source'  — its source names a playable raid/dungeon that has no badge list
//       'retired' — no longer drops: (a) its raid/dungeon badge lists newer gear without it,
//                   (b) its raid is gone (Leviathan, Crown of Sorrow, Scourge of the Past), or
//                   (c) a pre-Edge-of-Fate Crucible/Iron Banner/Trials/Gambit/Nightfall weapon
//                   missing from that playlist's list
//       'old'     — random-roll legendary whose newest version predates Edge of Fate (v900)
//                   and Bungie lists no current way to earn it
//       'fixed'   — no version rolls random perks (legendary: never farmable, e.g. Ghost Primus)
//       'open'    — current-era (v900+) weapon Bungie gives only a source text for
// Exotics are never 'retired'/'old' (the Exotic Archive / Collections hand them out).
// The PvP/Nightfall reward lists are NOT complete (Iron Banner's lists only the shared
// Crucible pool — The Forward Path v970 is missing), so they may only retire OLD weapons.
const CURRENT_ERA = 900;
const goodSrc = (s) => !!s && !/random perks|cannot be reacquired/i.test(s);
function classifyGroups(groups, loot) {
  const inList = {};   // itemHash -> [activity names]
  for (const [n, e] of Object.entries(loot.acts)) for (const h of e.w) (inList[h] = inList[h] || []).push(n);
  const badgeActs = Object.entries(loot.acts).filter(([, e]) => e.via === 'badge').map(([n, e]) => ({ n, mx: e.mx || 0 }));
  const typeActs = Object.entries(loot.acts)
    .filter(([n, e]) => e.k === 'type' && RETIRE_BY_TYPE.has(Object.keys(TYPE_LABEL).find((k) => TYPE_LABEL[k] === n) || n))
    .map(([n]) => n);
  const out = {};
  for (const g of groups) {
    const vs = g.versions.slice().sort((a, b) => (b.rel - a.rel) || (b.h - a.h));
    const rand = vs.filter((v) => v.rr);
    const listed = vs.filter((v) => inList[v.h]);
    const exotic = vs.some((v) => v.tt === 6);
    // The newest copy's collectible often carries only filler ("Random Perks: This item cannot
    // be reacquired from Collections.") — fall back to the newest REAL source text.
    const srcOf = (v) => (goodSrc(v.src) ? v.src : (vs.find((x) => goodSrc(x.src))?.src || ''));
    let cur, st, acts = [], why = '', also = [];
    if (listed.length) {
      cur = (listed.find((v) => v.rr) || listed[0]);
      st = 'loot';
      acts = [...new Set(listed.flatMap((v) => inList[v.h]))];
      why = `On Bungie's current loot list: ${acts.join(', ')}`;
      // The list names an OLDER copy while a newer random-roll copy also exists (Last Wish
      // lists the 2018 Supremacy, a 2023 copy exists; 21 raid weapons like this). Bungie's
      // data can't say which one drops, so both copies' perks count — never guess.
      also = rand.filter((v) => v.rel > cur.rel && !inList[v.h]).map((v) => v.h);
      if (also.length) why += ' — Bungie lists an older copy and a newer one also exists, so perks of both are shown';
    } else if (!rand.length && !exotic) {
      cur = vs[0]; st = 'fixed'; why = 'Fixed perks — it never drops with random rolls';
    } else {
      cur = rand[0] || vs[0];
      const src = srcOf(cur);
      // a source borrowed from an OLDER copy is a label only — it can't prove where the
      // newest copy drops (Seventh Seraph Officer Revolver's old copy said Spire of the Watcher)
      const own = goodSrc(cur.src);
      const pl = own && loot.playable.find((n) => mentionsActivity(src, n));
      const va = own && loot.vaulted.find((n) => mentionsActivity(src, n));
      const badge = own && badgeActs.find((a) => mentionsActivity(src, a.n));
      const typ = own && typeActs.find((n) => mentionsWord(src, n));
      if (!exotic && badge && cur.rel < badge.mx) { st = 'retired'; acts = [badge.n]; why = `Not on Bungie's current ${badge.n} loot list — no longer drops`; }
      else if (!exotic && va && !pl) { st = 'retired'; acts = [va]; why = `${va} can no longer be played`; }
      else if (!exotic && typ && cur.rel < CURRENT_ERA) { st = 'retired'; acts = [typ]; why = `Older ${typ} weapon, not on its current loot list — no longer drops`; }
      else if (pl) { st = 'source'; acts = [pl]; why = `Bungie's source: ${cleanSrc(src)}`; }
      else if (!exotic && cur.rel && cur.rel < CURRENT_ERA) { st = 'old'; why = `Older release (before Edge of Fate) — not on any current Bungie loot list${src ? `; its old source: ${cleanSrc(src)}` : ''}`; }
      else { st = 'open'; why = src ? `Bungie's source${own ? '' : ' (earlier copy)'}: ${cleanSrc(src)}` : 'Bungie gives no source'; }
    }
    out[g.key] = { cur: cur.h, st, acts, why, rel: cur.rel, src: cleanSrc(srcOf(cur)), also };
  }
  // Adept / Timelost / Harrowed copies inherit the base weapon's activity when the base is
  // current loot (they drop from the master/challenge version of the same activity).
  const byName = {};
  for (const g of groups) byName[g.n] = g.key;
  for (const g of groups) {
    const m = g.n.match(/^(.*?)\s*\((Adept|Timelost|Harrowed)\)$/);
    if (!m) continue;
    const base = out[byName[m[1]]], me = out[g.key];
    if (!base || me.st === 'loot' || me.st === 'fixed') continue;
    if (base.st === 'loot' || base.st === 'source') { me.st = base.st; me.acts = base.acts.slice(); me.why = `${m[2]} version of ${m[1]} — ${base.acts.join(', ')}`; }
    else if (base.st === 'retired' && me.st !== 'retired' && me.st !== 'open') { me.st = 'retired'; me.acts = base.acts.slice(); me.why = `${m[2]} version of a retired weapon`; }
  }
  return out;
}

// ---- armor sets: which playlists Bungie's reward lists name (2026-12-13, Diego: "yes, show
// bungie's playlist names next to the armor labels"). Raid/dungeon armor is never on a reward
// list (those only say "Powerful Gear"), so this only fills in the broad sets ("Vanguard Ops",
// "Rewards Pass") with the specific places Bungie lists them.
//   -> { setHash: { s: 'short line', f: 'full list for the hover' } }
// Rules: activities grouped by their type. PvP playlists (Crucible, Iron Banner, Trials, Gambit)
// show just the playlist — its sub-modes (Control, Clash) add nothing. Other types list the
// activity names when there are 3 or fewer, else a count (full names in the hover). Only
// activities still in the fireteam finder are named; a type whose listed activities are all
// gone (Disaster Corps: only Crucible events like Red Rum) still shows the type, never names.
const PVP_TYPES = new Set(['The Crucible', 'Iron Banner', 'Trials of Osiris', 'Gambit']);
const ARMOR_TYPE_LABEL = { 'The Crucible': 'Crucible', 'Vanguard Op': 'Vanguard Ops', Mission: 'Strikes',
  'Exotic Mission': 'Exotic Missions', Nightfall: 'Nightfalls' };
function armorSetActs({ sets, activities, activityTypes, ffGraph }) {
  const ff = new Set(Object.values(ffGraph || {}).map((g) => norm(g.displayProperties?.name)).filter(Boolean));
  const setOf = {};
  for (const [h, s] of Object.entries(sets || {})) for (const ih of s.setItems || []) setOf[ih] = h;
  const per = {};   // setHash -> typeName -> {c: count, names: Set}
  for (const a of Object.values(activities || {})) {
    const hit = new Set();
    for (const r of a.rewards || []) for (const ri of r.rewardItems || []) if (setOf[ri.itemHash]) hit.add(setOf[ri.itemHash]);
    if (!hit.size) continue;
    const tn = activityTypes?.[a.activityTypeHash]?.displayProperties?.name || '';
    if (!tn) continue;
    const n = baseActName(a.originalDisplayProperties?.name || a.displayProperties?.name);
    const named = n && norm(n) !== norm(tn) && !/^quickplay$/i.test(n) && ff.has(norm(n));
    for (const sh of hit) {
      const t = ((per[sh] = per[sh] || {})[tn] = per[sh][tn] || { c: 0, names: new Set() });
      t.c++;
      if (named && !PVP_TYPES.has(tn)) t.names.add(n);
    }
  }
  const out = {};
  for (const [sh, types] of Object.entries(per)) {
    const ts = Object.entries(types).sort((x, y) => (PVP_TYPES.has(y[0]) - PVP_TYPES.has(x[0])) || (y[1].c - x[1].c));
    const short = [], full = [];
    for (const [tn, t] of ts) {
      const lbl = ARMOR_TYPE_LABEL[tn] || tn, names = [...t.names].sort();
      // a non-PvP type whose only entries are gone/unnamed is kept only if it's a real playlist
      if (!names.length && !PVP_TYPES.has(tn) && !(tn in ARMOR_TYPE_LABEL) && tn !== 'Solo Ops') continue;
      if (lbl === 'Strikes' && !names.length) continue;
      short.push(names.length && names.length <= 3 ? `${lbl}: ${names.join(', ')}` : names.length ? `${lbl} (${names.length})` : lbl);
      full.push(names.length ? `${lbl}: ${names.join(', ')}` : lbl);
    }
    if (short.length) out[sh] = { s: short.join(' · '), f: full.join('\n') };
  }
  return out;
}

// ---- fuzzy activity search (shared by the server tests and the page) ----
const STOP = new Set(['of', 'the', 'a', 'an', 'and']);
// edit distance where swapping two neighbouring letters counts as ONE typo ("trails" -> "trials")
function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
// plural-insensitive ("ghost"/"ghosts", "nightmare"/"nightmares") but "glass" stays "glass"
const stem = (w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const toks = (s) => norm(s).split(' ').map(stem).filter((t) => t && !STOP.has(t));
// words that describe WEAPONS, not activities: "strand" must find Strand weapons, not the
// STRANDED mission. A query made only of these never names an activity.
const WEAPON_WORDS = new Set(['kinetic', 'energy', 'power', 'primary', 'special', 'heavy', 'arc', 'solar', 'void',
  'stasis', 'strand', 'prismatic', 'exotic', 'legendary', 'raid', 'dungeon', 'adept', 'timelost', 'harrowed']);
const acronym = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean).map((w) => w[0]).join('');
// 0 = no match; higher = better. Every meaningful query word must match a name word
// (typo-tolerant), or the query must be the name's acronym (vog, dsc, gotd).
function actScore(query, name) {
  const q = toks(query), nt = toks(name);
  if (!q.length || !nt.length) return 0;
  if (norm(query).split(' ').every((w) => WEAPON_WORDS.has(w))) return 0;
  const qa = String(query).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (qa.length >= 2 && qa === acronym(name)) return 100;
  if (norm(query) === norm(name)) return 99;
  let total = 0;
  for (const t of q) {
    const k = t.length <= 3 ? 0 : t.length <= 5 ? 1 : 2;
    let best = Infinity;
    for (const w of nt) {
      const d = Math.min(lev(t, w), w.length > t.length ? lev(t, w.slice(0, t.length)) + (t.length < 4 ? 9 : 0) : Infinity);
      if (d < best) best = d;
    }
    if (best > k) return 0;
    total += best;
  }
  return Math.max(1, 90 - total * 10 - (nt.length - q.length) * 3);
}

export { relNum, isRandomRoll, buildLootIndex, classifyGroups, armorSetActs, mentionsActivity, mentionsWord, actScore, norm, baseActName, BADGES_NODE };
