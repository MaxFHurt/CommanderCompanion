// ===== Cards that don't get used, or work against the game plan (owner, 28 Dec: "Playtesting should also look for cards that
// don't get used or conflict a gameplan and flag them as health issues") =====
// Reads the Practice panel's own games (practiceGames: the same games every time for the same deck) and asks of every spell, in
// every game: held from turn 5, does it get to do something by turn 9? Every game answers for every card, drawn or not, so the
// answer rests on all the games and does not flip with a shuffle.
// Only what the games can follow is judged. Each line of a card is read as a need (Zombies you control, a creature card in your
// graveyard, gaining life ...) or left open. A card with one open line is never called unused: not simulated is not the same as
// not used. Cards held for the right moment (removal, counterspells, protection, board wipes) are left out for the same reason.
const CU = {games: 300, seed: 11, from: 5, to: 9, idle: 0.5, dear: 0.75, hits: 5, kill: 0.45, tok: 0.3};
// ----- what a line asks for -----
const CU_TYPES = {
  creature: 'creature', artifact: 'artifact', enchantment: 'enchantment', planeswalker: 'planeswalker', land: 'land', permanent: '*', spell: '*', card: '*',
  instant: 'instant', sorcery: 'sorcery', token: 'token', nontoken: '!token', noncreature: '!creature', nonland: '!land', legendary: 'legendary',
  equipment: 'equipment', aura: 'aura', vehicle: 'vehicle', saga: 'saga', treasure: 'treasure', food: 'food', clue: 'clue', blood: 'blood', shrine: 'shrine'
};
const CU_COLOR = {white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G'};
const CU_SKIP = /^(?:a|an|another|other|one|two|three|more|each|target|the|up|to|of)$/;
const cuOne = w => (/ies$/i.test(w) ? [w.replace(/ies$/i, 'y'), w] : /ves$/i.test(w) ? [w.replace(/ves$/i, 'f'), w.replace(/s$/, ''), w] : [w, w.replace(/s$/, '')]);
// "another nontoken creature", "Goblin or Orc", "instant or sorcery" as [[words that must all hold], ... any of these]; null when it
// says something the games do not follow ("creature with power 4 or greater")
function cuKind(np) {
  const alts = [];
  let has = [];
  // "with power 4 or greater", "with mana value 3 or less"
  np = String(np).replace(/ (?:each )?with (power|mana value) (\d+) or (greater|less)\b/i, (_, a, b, c) => ((has = [(a === 'power' ? 'p' : 'v') + (c === 'greater' ? '>' : '<') + b]), ''));
  for (const part of String(np).trim().split(/\s*,?\s+(?:or|and|and\/or)\s+(?!more\b)|\s*,\s*/)) {
    const all = [];
    for (const w of part.replace(/\bone or more\b/gi, '').trim().split(/\s+/).filter(Boolean)) {
      const l = w.toLowerCase();
      if (CU_SKIP.test(l)) continue;
      const t = CU_COLOR[l] ? l : cuOne(l).map(x => CU_TYPES[x]).find(Boolean),
        tr = !t && /^[A-Z]/.test(w) && cuOne(w).find(x => TRIBE_SET.has(x));
      if (!t && !tr) return null;
      if (t !== '*') all.push(t || tr);
    }
    alts.push(all.concat(has));
  }
  // "Goblin or Orc creatures": the last noun holds for every alternative that names no card type of its own; harmless to leave out
  return alts.length ? alts : null;
}
// x: {t: type line, cr: it counts as a creature, tok: a token, all: every creature type}
function cuIs(x, w) {
  if (w[0] === '!') return !cuIs(x, w.slice(1));
  if (w === 'token') return !!x.tok;
  if (/^[pv][<>]/.test(w)) return w[1] === '>' ? (x[w[0]] || 0) >= +w.slice(2) : (x[w[0]] || 0) <= +w.slice(2);
  if (CU_COLOR[w]) return x.col ? x.col.includes(CU_COLOR[w]) : new RegExp('\\b' + w + '\\b', 'i').test(x.t);
  if (/^[a-z]/.test(w)) return new RegExp('\\b' + w + '\\b', 'i').test(x.t) || (w === 'artifact' && /\b(?:Treasure|Food|Clue|Blood|Map|Powerstone)\b/.test(x.t));
  return (x.all && /\bCreature\b/i.test(x.t)) || new RegExp('\\b' + w + '\\b').test(x.t);
}
const cuFits = (x, kind) => kind.some(all => all.every(w => cuIs(x, w)));
const cuCard = c => c._cu || (c._cu = {n: c.n, t: frontType(c), all: /\bChangeling\b/.test(c.o || ''), p: parseInt(c.pt, 10) || 0, v: c.cmc || 0, col: [...new Set(String(c.m || '').match(/[WUBRG]/g) || [])]});
// The need of one line: {e: the event or thing, k: its kind, say: in words}. null: open, the games can't tell. false: says nothing
// about use (a keyword, "enters tapped").
const CU_KW = /^(?:(?:flying|trample|haste|vigilance|lifelink|deathtouch|menace|reach|first strike|double strike|indestructible|hexproof|shroud|defender|flash|fear|intimidate|ward(?: [—-]? ?[^,.]*)?|protection from [^.]*|changeling|this spell can't be countered)(?:[,;]\s*|\.?$))+$/i;
function cuLine(line, c) {
  let m;
  const me = cuCard(c),
    named = s => s.replace(new RegExp('\\b' + String(c.n).split(' // ')[0].split(',')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g'), 'this card'),
    own = np => /\b(?:another|other)\b/i.test(np),
    // a need the card meets by itself (a Goblin that rewards Goblins attacking) is no need
    gives = e => cuGives(c).once.concat(cuGives(c).each).some(g => g.e === e),
    need = (e, np, say) => {
      const k = cuKind(np);
      // lands leaving play or the hand are not followed
      if (!k || gives(e) || (e !== 'have' && e !== 'cast' && k.some(a => a.includes('land'))) || (!own(np) && e !== 'cast' && cuFits(me, k))) return null;
      return {e, k, say: say || cuSay(np)};
    },
    s = named(line).replace(/\s+/g, ' ').trim();
  if (CU_KW.test(s) || /^this (?:card|artifact|enchantment|creature|permanent) enters tapped\.?$/i.test(s)) return false;
  if (/^equip\b/i.test(s) || /^equipped creature\b/i.test(s) || /^whenever equipped creature\b/i.test(s) || /^enchant creature you control\b/i.test(s)) return {e: 'have', k: [['creature']], say: 'creatures'};
  // "Other Zombies you control get ...", "Goblin spells you cast cost {1} less"
  if ((m = /^(?:each )?((?:other )?[A-Z][\w' ,/-]*?)(?: creatures)? you control (?:have|has|get|gets|gain|are|can)\b/.exec(s))) return need(/\bspells?$/i.test(m[1]) ? 'cast' : 'have', m[1]);
  if ((m = /^([A-Z][\w' ,-]*?) spells you cast cost\b/.exec(s))) return need('cast', m[1]);
  if (/^whenever\b/i.test(s)) {
    const w = s.slice(9).split(/,(?! (?:artifact|enchantment|creature|instant|sorcery|or|and)\b)/)[0].replace(/ (?:for the first time each turn|during your turn|under your control|the battlefield)\b/gi, '').trim();
    if ((m = /^you cast (.+?) spells?$/i.exec(w))) return need('cast', m[1]);
    if ((m = /^(.+?) you control enters?$/i.exec(w))) return need('enter', m[1]);
    if ((m = /^(.+?) you control (?:attacks?|deals? combat damage to a player|deals? combat damage)$/i.exec(w))) return need('attack', m[1]);
    if ((m = /^(.+?) you control (?:leaves? the battlefield|dies?|is put into a graveyard|are put into a graveyard)$/i.exec(w))) return need('dies', m[1]);
    if ((m = /^you sacrifice (.+)$/i.exec(w))) return need('sac', m[1], cuSay(m[1]) + ' to sacrifice');
    if ((m = /^you create or sacrifice (.+)$/i.exec(w))) return need('token', m[1]);
    if ((m = /^you create (.+)$/i.exec(w))) return need('token', m[1]);
    if (/^you gain life$/i.test(w)) return gives('life') ? null : {e: 'life', k: null, say: 'ways to gain life'};
    if (/^you discard (?:a|one or more|another) cards?$/i.test(w)) return gives('discard') ? null : {e: 'discard', k: null, say: 'ways to discard'};
    if (/^(?:you put )?(?:a|one or more) \+1\/\+1 counters?(?: are| is)?(?: put)? on (?:a |another )?(?:creatures?|permanents?) you control$/i.test(w)) return gives('counter') ? null : {e: 'counter', k: null, say: '+1/+1 counters'};
    return null;
  }
  // speaks of one creature type and nothing else ("{1}{B}, {T}: All Zombies gain menace until end of turn")
  if ((m = /(?:^|: )(?:all |each |target |another target |other )*([A-Z][a-z]+)(?: creatures?)?(?: you control)? (?:gains?|gets?|has|have)\b/.exec(s)) && cuOne(m[1]).some(w => TRIBE_SET.has(w))) return need('have', 'another ' + m[1]);
  // an ability that spends something: "{1}, Sacrifice a Food: ..."
  if ((m = /^[^:"]*\bsacrifice (another [\w ]+?|an? [\w ]+?)(?:,[^:"]*)?:/i.exec(s))) return need('have', m[1], cuSay(m[1]) + ' to sacrifice');
  // brings something back from your graveyard
  if ((m = CU_BACK.exec(s)) && !/from (?:a|any|each|all) graveyards?|opponent/i.test(s)) {
    const k = cuKind(m[1]);
    return k && !k.some(a => a.includes('land')) ? {e: 'grave', k, say: cuSay(m[1]) + ' in your graveyard'} : null;
  }
  return null;
}
const CU_BACK = /\b(?:return|put|returns) (?:up to \w+ )?(?:target |an? |two target |all |each )?([\w ,/]+?) cards? (?:with [^.]*? )?(?:from|in) your graveyard\b/i;
// "another nontoken creature" -> "nontoken creatures", "Goblin or Orc" -> "Goblins or Orcs"
function cuSay(np) {
  return String(np).replace(/\b(?:one or more|another|other|an?|each|target|cards?)\b/gi, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\b(\w+)(?=$| or\b| and\b|,)/g, w => (/(?:s|equipment)$/i.test(w) ? w : /[^aeiou]y$/i.test(w) ? w.slice(0, -1) + 'ies' : /elf$|dwarf$|wolf$/i.test(w) ? w.slice(0, -1) + 'ves' : w + 's'));
}
// A whole card: {hard: needs before it can be cast, any: one of these has to happen for it to do something, open: some line the
// games can't follow, hold: a card held for the right moment}
const CU_ALT = /rather than pay|without paying|costs? (?:up to )?(?:\{\w+\}|X) less|\b(?:convoke|delve|affinity|improvise|emerge|evoke|cycling|landcycling|channel|madness|suspend|foretell|morph|megamorph|disguise|sneak|ninjutsu|web-slinging|unearth|warp|plot|mutate|escape|flashback|embalm|eternalize|encore|bestow|dash|blitz|prototype|miracle|mayhem|harmonize|reinforce|bloodrush|spectacle|surge|discard this card)\b/i;
function cuRead(c) {
  if (c._cur) return c._cur;
  const t = frontType(c),
    perm = !/^(?:Instant|Sorcery)/.test(t),
    r = tags(c).roles,
    body = String(c.o || '').split(' // ')[0].replace(/\([^)]*\)/g, ''),
    x = {hard: [], any: [], open: false, perm, hold: ['removal', 'counter', 'wipe', 'protect'].some(k => r.has(k)), alt: CU_ALT.test(c.o || '') || / \/\/ /.test(c.n) || /\{X\}/.test(c.m || ''), body: /\bCreature\b/.test(t)};
  if (/ \/\/ /.test(c.t || '') || (/ \/\/ /.test(c.o || '')) || /Planeswalker|Class|Saga|Vehicle/.test(t)) x.open = true;
  for (let line of body.split('\n').map(l => l.trim()).filter(Boolean)) {
    const add = /^as an additional cost to cast this spell, sacrifice (an? [\w ]+?)(?:\.|$)/i.exec(line);
    if (add) {
      const k = cuKind(add[1]);
      if (k) x.hard.push({e: 'have', k, say: cuSay(add[1]) + ' to sacrifice'});
      else x.open = true;
      continue;
    }
    if (/^(?:as an additional cost|this spell costs|cast this spell only)/i.test(line)) continue;
    if (!perm) {
      // a spell: what its first sentence brings back, or the creature of yours it is cast on
      const m = CU_BACK.exec(line),
        any = /from (?:a|any|each|all) graveyards?|graveyards\b|opponent/i.test(line);
      if (m && !any && !x.any.length && !x.open) {
        const k = cuKind(m[1]);
        if (k && !k.some(a => a.includes('land'))) {
          x.hard.push({e: 'grave', k, say: cuSay(m[1]) + ' in your graveyard'});
          x.any.push(true);
          continue;
        }
      }
      const g = /^((?:up to \w+ )?target (?:[\w]+ )?creature you control|(?:other )?(?:[A-Z]\w+ )?creatures you control)\b/i.exec(line),
        k = g && cuKind(g[1].replace(/up to \w+|you control/gi, ''));
      if (k) {
        x.hard.push({e: 'have', k, say: cuSay(g[1].replace(/up to \w+|you control/gi, ''))});
        x.any.push(true);
        continue;
      }
      if (!x.any.length) x.open = true;
      continue;
    }
    // a one-time trigger is read by what it does
    line = line.replace(/^when (?:this [\w ]+|[^,]{1,40}) enters(?: the battlefield)?, (?:you may )?/i, '');
    const n = cuLine(line, c);
    if (n === false) continue;
    if (n) x.any.push(n);
    else x.open = true;
  }
  if (!x.any.length) x.open = true; // a plain body, or nothing the games judge
  return (c._cur = x);
}
// ----- what happens in a game -----
const CU_N = {a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5};
function cuGives(c) {
  if (c._cug) return c._cug;
  const g = {once: [], each: []},
    fx = effectsOf(c).effects,
    at = again => (again ? g.each : g.once);
  fx.forEach(e => {
    if (e.kind !== 'token' || !e.mine) return;
    const w = String(e.what || '').replace(/\bcreature\b/i, 'Creature').replace(/\btokens?\b.*/i, '');
    at(!e.once).push({e: 'token', x: {n: '', t: w, tok: true, all: false, p: +(/(\d+)\/\d+/.exec(w) || [0, 0])[1], v: 0}, q: Math.min(3, CU_N[(/^\w+/.exec(w) || [''])[0].toLowerCase()] || 1)});
  });
  planFacts(c).forEach(f => {
    const ev = {glg: 'life', gdc: 'discard', gct: 'counter', gpr: 'counter', gsc: 'sac', ggy: 'mill'}[f.code.slice(0, 3)];
    if (ev && f.src !== 'y') at(f.code[5] === '1').push({e: ev, k: f.code[4]});
  });
  // (what a card waits for is not what it does: "Whenever you gain life")
  const o = String(c.o || '').replace(/\b(?:whenever|if) you (?:would )?(?:gain|discard)[^,.]*[,.]/gi, '');
  if (/\blifelink\b|\byou gain (?:\w+ )?life\b/i.test(o) && !g.once.concat(g.each).some(x => x.e === 'life')) at(/\blifelink\b|\bwhenever\b|\bat the beginning\b|:/i.test(o)).push({e: 'life'});
  if (/\bdiscard\b/i.test(o) && !/opponent|target player|each player/i.test(o) && !g.once.concat(g.each).some(x => x.e === 'discard')) g.once.push({e: 'discard'});
  if (/\bmills? |surveil|into your graveyard/i.test(o) && !g.once.concat(g.each).some(x => x.e === 'mill')) at(/\bwhenever\b|\bat the beginning\b/i.test(o)).push({e: 'mill'});
  return (c._cug = g);
}
// One game's story, turn by turn, from its log: mana and colours to cast with, what is in play, what is in the graveyard, what
// happened. Opponents take a creature now and then (as in engine/judge.js); one dead card in the opening hand is one more.
function cuStory(G, g, cmds, ident, spells) {
  const rnd = rng32((CU.seed * 7919 + g * 104729) >>> 0),
    bf = [],
    gy = [],
    ev = [],
    mana = [],
    cols = [],
    src = {},
    drawn = [];
  const put = (x, t) => (bf.push(Object.assign({in: t, out: 99}, x)), ev.push({e: 'enter', x, t}));
  const does = (L, t, by) => {
    for (const a of L) {
      if (a.e === 'token') {
        for (let i = 0; i < a.q && bf.length < 60; i++) put(a.x, t);
        ev.push({e: 'token', x: a.x, t, by});
      } else if (a.e === 'sac') {
        const v = bf.filter(b => b.out > t && !b.cmd && b.by !== by && (a.k === 'c' ? /\bCreature\b/i.test(b.t) : true) && !/\bLand\b/.test(b.t)).sort((p, q) => (q.tok ? 1 : 0) - (p.tok ? 1 : 0) || (p.v || 0) - (q.v || 0))[0];
        if (v && (v.tok || rnd() < 0.5)) {
          v.out = t;
          ev.push({e: 'sac', x: v, t, by});
          if (/\bCreature\b/i.test(v.t)) ev.push({e: 'dies', x: v, t, by});
          if (!v.tok) gy.push(Object.assign({}, v, {in: t, by: ''}));
        }
      } else if (a.e === 'mill') {
        for (let i = 0; i < 3; i++) {
          const c = spells[Math.floor(rnd() * spells.length)];
          if (rnd() < 0.63) gy.push(Object.assign({in: t, by}, cuCard(c)));
        }
        ev.push({e: 'mill', t, by});
      } else {
        if (a.e === 'discard') {
          const c = drawn.length ? drawn.reduce((p, q) => (q.cmc > p.cmc ? q : p)) : null;
          if (c) (gy.push(Object.assign({in: t, by}, cuCard(c))), drawn.splice(drawn.indexOf(c), 1));
        }
        ev.push({e: a.e, t, by});
      }
    }
  };
  (G.hand1 || G.hand0).forEach(n => {
    const c = find(n);
    if (c && !tags(c).land) drawn.push(c);
  });
  G.turns.forEach(T => {
    const t = T.turn;
    const dc = T.draw && find(T.draw);
    if (dc && !tags(dc).land) drawn.push(dc);
    // what repeats each turn
    bf.filter(b => b.out > t && b.c).forEach(b => does(cuGives(b.c).each, t, b.n));
    const names = (T.land ? [T.land] : []).concat(T.cast.map(x => x.n));
    names.forEach(n => {
      const c = find(n);
      if (!c) return;
      const land = tags(c).land,
        me = cuCard(c),
        s = simCard(c, ident),
        i = drawn.indexOf(c);
      if (i >= 0) drawn.splice(i, 1);
      if (!land) ev.push({e: 'cast', x: me, t, by: n});
      if (land || s.mana) (s.fetch || s.chosen || !s.cols.length ? (land && !s.fetch && !s.chosen ? ['C'] : ident) : s.cols).forEach(z => (src[z] = (src[z] || 0) + Math.max(1, s.mana || 1)));
      if (s.ramp) ident.forEach(z => (src[z] = (src[z] || 0) + s.ramp));
      if (land || s.perm) put(Object.assign({c, cmd: cmds.includes(c)}, me), t);
      else gy.push(Object.assign({in: t, by: n}, me));
      does(cuGives(c).once, t, n);
    });
    mana[t] = T.mana;
    cols[t] = Object.assign({}, src);
    bf.filter(b => b.out > t && b.in < t && /\bCreature\b/i.test(b.t)).forEach(b => ev.push({e: 'attack', x: b, t}));
    // an opponent takes one of your creatures, and a token falls in combat
    const r1 = rnd(),
      r2 = rnd();
    if (t >= 4) {
      const cr = bf.filter(b => b.out > t && !b.cmd && /\bCreature\b/i.test(b.t)),
        a = r1 < CU.kill && cr.filter(b => !b.tok).sort((p, q) => q.v - p.v)[0],
        b = r2 < CU.tok && cr.find(x => x.tok);
      [a, b].filter(Boolean).forEach(v => {
        v.out = t + 0.5;
        ev.push({e: 'dies', x: v, t});
        if (!v.tok) gy.push(Object.assign({}, v, {in: t + 0.5, by: ''}));
      });
    }
  });
  return {bf, gy, ev, mana, cols};
}
// is the need met on turn t (things that stay), or at any time from t on (events)? The card's own doing does not count.
function cuMet(S, n, t, me) {
  if (n.e === 'have') return S.bf.some(b => b.in <= t && b.out > t && b.n !== me && cuFits(b, n.k));
  if (n.e === 'grave') return S.gy.some(b => b.in <= t && b.n !== me && b.by !== me && cuFits(b, n.k));
  return S.ev.some(e => e.t === t && e.by !== me && (!e.x || e.x.n !== me) && e.e === n.e && (!n.k || cuFits(e.x, n.k)));
}
function cuCastable(S, c, x, t, late) {
  const m = S.mana[t] || 0;
  if (!x.free && (c.cmc || 0) > m) return 'cost';
  const need = Object.entries(simCard(c, []).pips);
  if (!need.every(([k, q]) => k.split('/').reduce((a, z) => a + (S.cols[t][z] || 0), 0) >= q)) return 'color';
  return '';
}
// ----- cards that shut off the deck's own plan -----
// Each: the plans it hurts, the text that hurts them for you too, what it stops (which of your cards), in words.
const CU_THEIRS = /\b(?:your opponents?|an opponent|each opponent|opponents|target player|target opponent|you don't control)\b/i;
const cuFact = re => c => planFacts(c).some(f => f.src !== 'y' && re.test(f.code));
const cuType = re => c => re.test(frontType(c));
// takes creatures out of graveyards: 2 = only opponents', 1 = anyone's, 0 = no
const cuRobs = c => {
  const L = String(c.o || '').replace(/\([^)]*\)/g, '').split(/\n|\.\s/).filter(s => /\bcreature (?:or [a-z]+ )?(?:cards?|spells?)\b/i.test(s) && /\b(?:onto the battlefield|cast|to the battlefield)\b/i.test(s));
  return L.some(s => /\b(?:opponents?['’]s?|that player's|defending player's) graveyards?/i.test(s)) ? 2 : L.some(s => /\bfrom (?:a|any|all|target player's)?\s?graveyards?\b/i.test(s)) ? 1 : 0;
};
// gives back what it exiles (owner, 28 Dec, The Darkness Crystal: "you can resurrect from exile with it so it's self contained"): it
// is a way to take those creatures, not a card in the way of it
const cuGivesBack = o => /\b(?:put|return|cast|play)s?\b[^.]*\b(?:exiled with|from exile|in exile|exiled cards?|exiled this way|you own in exile)\b|\bexiled\b[^.]*\b(?:void|ice|[a-z]+) counters? on (?:it|them)[^]*\b(?:play|cast|put)\b/i.test(o);
const CU_CLASH = [
  {aims: /^(?:reanimator|graveyard|selfmill|castgrave|delirium|recursion|plan:graveyard|edh:(?:reanimator|graveyard|self-mill|dredge|flashback|delirium|unearth|recursion))$/,
    // theirs: it only touches opponents, and the deck takes creatures out of their graveyards (Leyline of the Void beside Supper for
    // Spiders). need: two cards that can use nothing else; a Reanimate finds your own creatures just as well
    theirs: true, re: /if [^.]*\b(?:creatures?|permanents?) an opponent controls would die[^.]*exile|if [^.]*\bcards? would be put into an opponent's graveyard[^.]*exile/i,
    hit: c => cuRobs(c) > 0, need: c => cuRobs(c) === 2, few: 2, min: 2, say: 'It keeps your opponents’ creatures out of their graveyards, and {n} of your cards take creatures from there.'},
  {aims: /^(?:reanimator|graveyard|selfmill|castgrave|delirium|recursion|plan:graveyard|edh:(?:reanimator|graveyard|self-mill|dredge|flashback|delirium|unearth|recursion))$/,
    re: /if (?:a|one or more|any) (?:nontoken )?(?:cards?|creatures?|permanents?)(?: or tokens?)? would (?:be put into a graveyard|die)[^.]*exile|exile all (?:cards from all )?graveyards|exile (?:all cards from )?each graveyard|cards? in graveyards (?:can't|lose)|graveyards? (?:and [a-z]+ )?can't (?:enter|be)|can't cast spells from (?:graveyards|anywhere other than their hands)|each player exiles (?:all cards from )?their graveyard|shuffles? (?:it|this [a-z]+) and your graveyard into|shuffles? your graveyard into/i,
    hit: c => cuFact(/^wgy/)(c) || /\bfrom your graveyard\b|\bin your graveyard\b|\bfrom graveyards\b/i.test(c.o || ''), say: 'It shuts off your graveyard too, and {n} of your cards use it.'},
  {aims: /^(?:sacrifice|aristocrats|plan:aristocrats|edh:(?:sacrifice|aristocrats|death-triggers))$/,
    re: /if (?:a|one or more|any) (?:nontoken )?(?:cards?|creatures?|permanents?)(?: or tokens?)? would (?:be put into a graveyard|die)[^.]*exile|creatures dying (?:doesn't|don't) cause/i,
    hit: cuFact(/^wdy/), say: 'Your creatures are exiled instead of dying, and {n} of your cards wait for one to die.'},
  {aims: /^(?:etb|blink|flicker|plan:(?:blink|recast)|edh:(?:etb|blink|flicker))$/,
    re: /entering(?: the battlefield)? (?:doesn't|don't) cause (?:abilities|triggered abilities) to trigger|all creatures lose all abilities/i,
    hit: cuFact(/^wen/), say: 'It stops creatures from triggering as they enter, yours too, and {n} of your cards do that.'},
  {aims: /^(?:lifegain|lifegained|plan:lifegain|edh:lifegain)$/, re: /(?:^|\n|, |\. )(?:players|you) can't gain life|life totals? can't change/i,
    hit: c => cuGives(c).once.concat(cuGives(c).each).some(g => g.e === 'life') || cuFact(/^wlg/)(c), say: 'You can’t gain life while it is out, and {n} of your cards gain life.'},
  {aims: /^(?:tokens|plan:tokens|populate|edh:(?:tokens|populate))$/, re: /tokens? can't (?:enter|be created)|tokens would be created[^.]*no tokens|(?:destroy|exile) all tokens/i,
    hit: cuFact(/^gtk/), say: 'It stops or removes tokens, yours too, and {n} of your cards make them.'},
  {aims: /^(?:spells|storm|cantrips|prowess|plan:spells|edh:(?:spellslinger|storm|cantrips|prowess))$/, re: /(?:each player|players) can't cast more than one|(?:^|\n)noncreature spells cost \{?\w\}? more/i,
    hit: cuType(/Instant|Sorcery/), min: 15, say: 'It slows down your own spells too, and you have {n} instants and sorceries.'},
  {aims: /^(?:artifacts|treasure|affinity|eggs|modular|edh:(?:artifacts|treasure|affinity|eggs))$/, re: /activated abilities of artifacts can't|(?:^|\n|\. |: )destroy all (?:artifacts|nonland permanents)\b/i,
    hit: cuType(/Artifact/), min: 18, say: 'It hits artifacts, yours too, and you have {n} of them.'},
  {aims: /^(?:enchantments|enchantress|auras|edh:(?:enchantress|auras))$/, re: /(?:^|\n|\. |: )destroy all (?:enchantments|artifacts and enchantments|nonland permanents)\b|all enchantments lose/i,
    hit: cuType(/Enchantment/), min: 18, say: 'It hits enchantments, yours too, and you have {n} of them.'},
  {aims: /^(?:counters|proliferate|allcounters|plan:counters|edh:(?:plus-1-plus-1-counters|counters|proliferate))$/, re: /counters can't be put|can't have counters/i,
    hit: cuFact(/^gct|^gpr/), say: 'No counters can be placed while it is out, and {n} of your cards place them.'},
  {aims: /^(?:draw|wheels|seconddraw|handsize|edh:(?:wheels|card-draw|second-draw|hand-size))$/, re: /(?:each player|players) can't draw more than one/i,
    hit: c => tags(c).roles.has('draw'), say: 'It holds you to one card a turn too, and {n} of your cards draw more.'},
  {aims: /^(?:aggro|voltron|extracombats|attack|myriad|saboteurs|edh:(?:aggro|attack-triggers|voltron|extra-combats|combat))$/, re: /(?:^|\n|\. )(?:all )?creatures can't attack\b(?! you)|(?:^|\n)prevent all combat damage that would be dealt\.?(?:\n|$)/i,
    hit: cuType(/Creature/), min: 15, say: 'Your {n} creatures can’t attack or deal damage while it is out either.'}
];
// The card shuts off the plan for its own side too, and enough of the deck's cards run on it. A spell that lasts one turn (a fog,
// Teferi's Protection) or lets you choose is used when it suits you, so it is no conflict.
function cardClash(c, d) {
  const gb = d.goal && cgBad(c, d); // the goal the player confirmed (engine/cmdgoal.js)
  if (gb) return {aim: (d.aims || [])[0] || '', hits: 1, goal: true, say: 'It works against your goal: it ' + gb + '.'};
  const o = String(c.o || '').split(' // ')[0].replace(/\([^)]*\)/g, '');
  if (/\bchoose (?:one|two|up to)\b/i.test(o)) return null;
  const once = /^(?:Instant|Sorcery)/.test(frontType(c));
  for (const r of CU_CLASH) {
    const aim = (d.aims || []).find(a => r.aims.test(a)),
      m = aim && r.re.exec(o);
    if (!m) continue;
    const at = m.index + m[0].search(/\w/),
      from = Math.max(o.lastIndexOf('.', at), o.lastIndexOf('\n', at)) + 1,
      s = o.slice(from, m.index + m[0].length + 80).split(/\.(?:\s|$)|\n/).filter(Boolean)[0] || '';
    // an ability you pay for goes off when you choose (Relic of Progenitus); a sweep of the board is all that such a card is for
    if (/graveyard/i.test(m[0]) && /^[^."]*:\s/.test(o.slice(Math.max(o.lastIndexOf('\n', at), o.lastIndexOf('. ', at)) + 1, at))) continue;
    if (/graveyard/i.test(r.say) && cuGivesBack(o)) continue;
    if ((!r.theirs && CU_THEIRS.test(s)) || (once && /this turn|until|your next turn|prevent|can't/i.test(s))) continue;
    let n = 0,
      sure = 0;
    d.cards.forEach(e => {
      const x = e.n !== c.n && find(e.n);
      if (!x || tags(x).land || !r.hit(x)) return;
      n += e.q || 1;
      if (r.need && r.need(x)) sure++;
    });
    if (r.need && sure < r.few) continue;
    if (n >= (r.min || CU.hits)) return {aim, hits: n, say: r.say.replace('{n}', n)};
  }
  return null;
}
// ----- the reading -----
// {list: [{n, why: 'need' | 'cost' | 'color' | 'clash', rate: share of games it did nothing in, say, body}], open: spells the games can't
// judge, hold: spells held on purpose, read: spells judged, games}. Kept for the last decks read.
const CU_M = new Map();
const cuKey = d => [d.commander, d.partner || '', (d.aims || []).join(), d.tribe || '', CU.games, CU.idle].concat(cgKey(d) || []).concat(d.cards.map(e => e.n + '×' + e.q).sort()).join('|');
function cardUse(d) {
  const key = cuKey(d),
    hit = CU_M.get(key);
  if (hit) return hit;
  const v = cardUse0(d);
  CU_M.set(key, v);
  if (CU_M.size > 40) CU_M.delete(CU_M.keys().next().value);
  return v;
}
function cardUse0(d) {
  const ident = ctxOf(d).ident.length ? ctxOf(d).ident : ['C'],
    cmds = [d.commander, d.partner].filter(Boolean).map(find).filter(Boolean),
    spells = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land),
    R = {list: [], open: 0, hold: 0, read: 0, games: CU.games, rate: {}};
  if (!spells.length) return R;
  const S = practiceGames(Object.assign({}, d, {cards: d.cards.slice().sort((a, b) => (a.n < b.n ? -1 : a.n > b.n ? 1 : 0))}), CU.games, CU.seed).logs.map((G, g) => cuStory(G, g, cmds, ident, spells)),
    // a big creature waits in hand to be discarded, brought back or put into play: its price is not a problem there
    cheat = (d.aims || []).some(a => /reanim|cheat|graveyard|pod|sneak|polymorph|selfmill|discard/i.test(a)) || cmds.some(c => /without paying|onto the battlefield|spells? [^.]*costs? [^.]*less/i.test(c.o || ''));
  for (const c of spells) {
    if (CORE.has(c._n)) continue; // the format's core staples are never in question
    const cl = cardClash(c, d);
    if (cl) {
      R.list.push({n: c.n, why: 'clash', rate: 1, say: cl.say, aim: cl.aim});
      continue;
    }
    const x = cuRead(c);
    if (x.hold && (x.open || !x.perm)) {
      R.hold++;
      continue;
    }
    if (x.open && !x.hard.length) R.open++;
    else R.read++;
    const priced = !x.alt && !(cheat && x.body) && (c.ci || []).every(z => ident.includes(z)); // off its colors: the rules check says so
    let idle = 0;
    const by = {};
    for (const s of S) {
      let why = '',
        cast = 0;
      for (let t = CU.from; t <= CU.to && !cast; t++) {
        why = priced ? cuCastable(s, c, x, t) : '';
        if (!why) {
          const h = x.hard.find(n => !cuMet(s, n, t, c.n));
          if (h) why = h.say;
          else cast = t;
        }
      }
      if (cast && !x.open && x.any.length && x.any[0] !== true) {
        let ok = false;
        for (let t = cast; t <= CU.to && !ok; t++) ok = x.any.some(n => cuMet(s, n, t, c.n));
        if (!ok) (why = x.any.map(n => n.say).filter((w, i, L) => L.indexOf(w) === i).join(' or ')), (cast = 0);
      }
      if (!cast) idle++, (by[why] = (by[why] || 0) + 1);
    }
    const rate = idle / S.length;
    R.rate[c.n] = rate;
    if (rate < CU.idle) continue;
    const top = Object.keys(by).sort((a, b) => by[b] - by[a])[0];
    if (top === 'cost' && rate < CU.dear) continue; // a finisher may wait for its mana in more games than a small card may
    R.list.push({n: c.n, why: top === 'cost' || top === 'color' ? top : 'need', rate, say: top, body: x.body});
  }
  R.list.sort((a, b) => (b.why === 'clash') - (a.why === 'clash') || b.rate - a.rate || (a.n < b.n ? -1 : 1));
  return R;
}
// ----- what goes in for a card that isn't used -----
// The cards of the deck's own plan that could take its place, best first: [{c, v}]. A card counts when it does the main plan's work, or
// fits or feeds a picked plan: a mana rock the commander's players all run fits the deck too, but it is no answer to a card that does
// nothing for the plan. o: {own: names that cost nothing, ok(c): the caller's price and set limits, wide: any card that fits the deck}.
function usePool(d, o) {
  const cx = ctxOf(d),
    str = strengthOn(d),
    val = c => (str ? strValue(c, d, false) : baseScore(c, d, cx).s),
    dis = new Set((d.dismissed || []).map(norm)),
    inD = new Set(d.cards.map(e => keyOf(e.n)).concat([d.commander, d.partner].filter(Boolean).map(keyOf))),
    J = planJob(d),
    serves = c => (!!J && J.did(c)) || (d.aims || []).some(a => matchAim(c, a, cx.tribe || d.tribe) >= 0.7 || aimFeed(c, a)),
    on = (d.aims || []).length && !o.wide ? serves : c => planCard(c, d) && !tags(c).roles.has('ramp'),
    first = c => (J && J.have < J.want && J.did(c) ? 1 : 0); // the main plan short of cards: those before the rest
  return LIB.filter(
    c =>
      c.r && c.r < 12000 && !tags(c).land && legalIn(c, 'commander') && (c.ci || []).every(z => cx.ident.includes(z)) && !inD.has(c._k) && !dis.has(c._n) &&
      mustOk(c, d) && (o.own.has(c._n) || o.ok(c)) && on(c) && !cardClash(c, d)
  )
    .map(c => ({c, v: val(c)}))
    .sort((a, b) => first(b.c) - first(a.c) || b.v - a.v || (a.c.n < b.c.n ? -1 : 1));
}
// The cards of a pool that would sit unused too: read with all of them in the deck at once.
function useBad(d, out, pool) {
  const t = Object.assign({}, d, {cards: d.cards.filter(e => !out.includes(e.n)).concat(pool.map(x => ({n: x.c.n, q: 1})))});
  return new Set(cardUse0(t).list.map(x => x.n));
}
// The last step of a build (UP.hUse): a new deck starts with no card its own practice games never use (owner's rule: a generated deck
// never starts with a health problem). Each goes for the best card of the plan that is used, within the total (o.cap, as in jobsFill)
// and with every other check as it was. Returns the swaps [{cut, add, k: 'use'}].
function useFix(d, o) {
  const out = [];
  if (!UP.hUse || d.format !== 'commander' || !find(d.commander)) return out;
  const own = o.own || new Set(),
    cap = o.cap > 0 ? o.cap : Infinity,
    keep = new Set([...CORE, ...(o.keep || []).map(norm), ...((d.contract && d.contract.required) || []).map(norm)]);
  // cards of the plan first; then any card that fits the deck; then a theme lock lets in one from outside the theme, as jobsFill does
  for (const lv of [0, 1, 2]) {
    const r0 = THEME_RELAX;
    if (lv === 2) THEME_RELAX = true;
    try {
      const list = cardUse(d).list.filter(x => !keep.has(norm(x.n)) && !(entryOf(d, x.n) || {l: 1}).l);
      if (!list.length) break;
      const room = Math.max(0, cap - deckCost(d, own)) + Math.max(...list.map(x => (find(x.n) || {}).p || 0)),
        pool = usePool(d, {
          own,
          wide: lv > 0,
          ok: c => (cap === Infinity || (c.p != null && c.p <= room + 0.005)) && (!d.tier || d.tier === 'apex' || c.p == null || underCap(c.p, d.tier)) && (typeof gbOk !== 'function' || gbOk(c, d))
        }).slice(0, 40),
        bad = useBad(d, list.map(x => x.n), pool);
      for (const x of list) {
        const G = healthGap(d),
          m = manaGap(d),
          cost = deckCost(d, own);
        for (const y of pool) {
          if (bad.has(y.c.n) || d.cards.some(e => keyOf(e.n) === y.c._k)) continue;
          const u = withSwap(d, x.n, y.c.n);
          if (deckCost(u, own) > Math.max(cap, cost) + 0.005 || !gapHolds(G, healthGap(u)) || manaGap(u) > m + 1e-9) continue;
          d.cards = u.cards;
          out.push({cut: x.n, add: y.c.n, k: 'use'});
          break;
        }
      }
    } finally {
      THEME_RELAX = r0;
    }
  }
  return out;
}
