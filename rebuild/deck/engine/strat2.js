// ===== Strategy second pass (idea strategy2, owner approved 6 Dec; UP.strat2, off by default) =====
// A closer reading of what a commander's own text asks for, used only while the commander has little or no play data (with
// data its players' themes lead, as before). Three parts, all read from the words on the card, no per-commander table:
//   1. s2Options: a strategy option stops leading when the commander's trigger does not really set up that plan. A cast trigger
//      for one class of spell (Edgar Markov: Vampire spells; Sram: Aura, Equipment or Vehicle spells; Zaxara: X spells) is not
//      a "spells" or a "re-cast" plan; an enters trigger for something that is not a creature (Light-Paws: Auras) is not a
//      blink or a creatures-entering plan; re-cast leads only when the commander itself returns things to hand.
//   2. s2Themes: themes read from a keyword or a side effect are dropped (lifelink is not a life-gain deck, haste is not a
//      combat deck), and themes the trigger's class points at are added (Auras: enchantments and voltron; combat damage to a
//      player: evasion; "whenever you draw": card draw).
//   3. s2Fit: the commander's subjects, the class of card its text names (cards with madness for Anje, Auras for Light-Paws,
//      X spells for Zaxara, cheap spells that target your own creature for Feather and Zada, upkeep triggers for Obeka,
//      legendary cards for Sisay). A card in that class fits the deck like a card on its first aim (baseScoreRaw, UP.s2W).
// Measured with tools/tests/suite/v4/strat2.js: decks built with the commander's EDHREC page withheld, compared with the page.
const S2_KW = ['madness', 'cycling', 'flashback', 'kicker', 'flash', 'infect', 'toxic', 'morph', 'disguise', 'suspend', 'foretell', 'cascade', 'convoke', 'mutate', 'exalted', 'modular', 'evoke', 'unearth', 'dredge', 'escape', 'ninjutsu', 'partner', 'changeling', 'affinity', 'improvise', 'delve', 'prowess', 'landcycling', 'bestow', 'outlast', 'myriad', 'undying', 'persist', 'devoid'];
const S2_TYPE = {artifact: /\bArtifact\b/, enchantment: /\bEnchantment\b/, legendary: /\bLegendary\b/, historic: /\bLegendary\b|\bArtifact\b|\bSaga\b/, planeswalker: /\bPlaneswalker\b/, snow: /\bSnow\b/, saga: /\bSaga\b/};
const S2_GENERIC = /^(?:creature|creatures|noncreature|instant|sorcery|permanent|permanents|nonland|land|lands|token|tokens|nontoken|spell|spells|card|cards|other|another|attacking|blocking|tapped|untapped|face-down|colored|colorless|multicolored|white|blue|black|red|green|and|or|a|an|one|more|each|your|first|second|third|that|player|opponent|opponents)$/i;
const S2_OUTLAW = ['Assassin', 'Mercenary', 'Pirate', 'Rogue', 'Warlock'];
// a commander with enough play data of its own keeps the reading it had (its players' themes lead)
const s2Thin = cmd => !(typeof EDH !== 'undefined' && EDH.key === cmd.n && EDH.map && EDH.map.size >= 60);
// the commander's rules text, every face, without reminder text and without lines that are only keywords
function s2Text(c) {
  const o = String(c.o || '').replace(/\([^)]*\)/g, ' ');
  return o
    .split(/\n| \/\/ /)
    .filter(l => !/^(?:[A-Z][a-z'-]*(?: [a-z'-]+){0,2}(?: \{[^}]+\})*(?: \d+)?)(?:, [A-Za-z][a-z'-]*(?: [a-z'-]+){0,2}(?: \{[^}]+\})*(?: \d+)?)*\s*$/.test(l.trim()))
    .join('\n');
}
// a class phrase ("an Aura, Equipment, or Vehicle", "another Vampire", "artifact") -> [{types: [regex], sub: [names]}] (any of)
function s2Class(phrase) {
  const out = [];
  for (const alt of String(phrase || '').split(/,| or | and\/or /)) {
    const types = [], sub = [];
    let known = true;
    for (const w of alt.trim().split(/\s+/).filter(Boolean)) {
      const lw = w.toLowerCase();
      if (S2_TYPE[lw]) types.push(lw);
      else if (/^outlaws?$/i.test(w)) sub.push(...S2_OUTLAW);
      else if (S2_GENERIC.test(w)) continue;
      else if (/^[A-Z][a-z]+$/.test(w)) sub.push(w);
      else known = false;
    }
    if (known && (types.length || sub.length)) out.push({types, sub});
  }
  return out;
}
const s2ClassTest = (cls, c) => {
  const t = String(c.t || ''), st = t.split(' // ').map(x => x.split('—')[1] || '').join(' ');
  return cls.some(a => a.types.every(k => S2_TYPE[k].test(t)) && (!a.sub.length || a.sub.some(s => new RegExp('\\b' + s + '\\b').test(st))));
};
const s2ClassLabel = cls => cls.map(a => a.types.concat(a.sub.length > 3 ? ['outlaw'] : a.sub).join(' ')).join(' or ');
// What the commander's text reads as: {cast: [{cls, raw}], enter: [{cls, raw}], subs: [{label, fit(c)}], add: [themes], flags}
function s2Read(c) {
  if (c._s2 && c._s2k === (UP.strat3 ? 1 : 0)) return c._s2;
  const o = s2Text(c), R = {cast: [], enter: [], subs: [], add: [], openCast: false, creEnter: false, tokEnter: false};
  const tribe = w => (typeof TRIBES !== 'undefined' && TRIBES.includes(w)) || false;
  let m;
  // cast triggers and the class of spell they wait for
  const reCast = /whenever you cast (?:an? |another |your (?:first|second|third) |one or more )?([^.:]*?)\s*spells?\b([^.]*)/gi;
  while ((m = reCast.exec(o))) {
    const raw = m[1].trim(), tail = m[2] || '', cls = s2Class(raw), x = /\{X\}/.test(tail);
    R.cast.push({cls, raw, x});
    if (!cls.length && !x && !/\bcreature\b/i.test(raw) || /\binstant\b|\bsorcery\b|\bnoncreature\b/i.test(raw)) R.openCast = true;
    // artifact or enchantment spells as a whole are most of a deck's noncreature spells: the spells plan still reads them
    if (cls.length && cls.every(a => !a.sub.length && a.types.every(k => k === 'artifact' || k === 'enchantment')) && !/mana value/i.test(tail)) R.openCast = true;
    if (/\bcreature\b/i.test(raw) && !cls.length) R.creCast = true;
    if (x) R.subs.push({label: 'X spells', fit: k => (/\{X\}/.test(String(k.m || '')) ? 1 : 0)});
    // spells aimed at your own creatures (Feather, Zada): cheap instants and sorceries that target a creature
    if (/\b(?:instant|sorcery)\b/i.test(raw) && /\bthat targets? (?:only )?[^.]*/i.test(tail))
      R.subs.push({label: 'cheap spells that target your creature', fit: k => /\b(?:Instant|Sorcery)\b/.test(frontType(k)) && /\btarget creature\b(?! (?:you don't control|an opponent controls))/i.test(String(k.o || '')) && !/\b(?:destroy|exile|damage to) target creature\b|target creature gets -/i.test(String(k.o || '')) ? (k.cmc <= 2 ? 1 : k.cmc === 3 ? 0.6 : 0) : 0});
  }
  // enters triggers and what has to enter
  const reEnt = /whenever (?:[A-Z][^.:]{0,40}? or )?(?:an? |another |one or more (?:other )?)([^.:]*?)\s*(?:you control )?enters?\b/gi;
  while ((m = reEnt.exec(o))) {
    const raw = m[1].trim(), cls = s2Class(raw);
    R.enter.push({cls, raw});
    if (/\btokens?\b/i.test(raw)) R.tokEnter = true;
    else if (/\bcreatures?\b/i.test(raw) || cls.some(a => a.sub.length && !a.sub.some(s => /^(?:Aura|Equipment|Vehicle|Saga|Treasure|Food|Clue)$/.test(s)))) R.creEnter = true;
  }
  // lords and cost reducers: "<class> creatures you control have …", "<class> spells you cast cost …"
  const reLord = /(?:^|\n|\. )(?:other |each (?:other )?)?([A-Za-z][A-Za-z ,-]*?) (?:creatures? |spells? |cards? |permanents? )?you (?:control|cast) (?:have|has|gets?|gains?|costs?)\b/g, lord = [];
  while ((m = reLord.exec(o))) lord.push(s2Class(m[1]));
  // legendary cards: the legendary plan carries them (s2Options), so no subject of their own
  if (/\b(?:legendary|historic) (?:permanents?|creatures?|spells?|cards?)\b/i.test(o)) {
    R.legend = true;
    // … but the cards that reward legendary cards (Relic of Legends, Urza's Ruinous Blast) are a subject: no plan fact reads them
    if (THEMES.legends && THEMES.legends.re) R.subs.push({label: 'cards that reward legendary cards', fit: k => (THEMES.legends.re.test(String(k.o || '').replace(/\([^)]*\)/g, ' ')) ? 1 : 0)});
  }
  // every class named becomes a subject; a class that is only the commander's tribe is left to the tribal aim
  const seen = new Set();
  for (const cls of R.cast.map(x => x.cls).concat(R.enter.map(x => x.cls), lord)) {
    const keep = cls.filter(a => (a.types.length || a.sub.some(s => !tribe(s))) && !(a.types.length === 1 && !a.sub.length && /^(?:legendary|historic)$/.test(a.types[0])));
    if (!keep.length) continue;
    const label = s2ClassLabel(keep);
    if (seen.has(label)) continue;
    seen.add(label);
    // a card that names the class in its own text (an enchantress for "enchantment spells", Puresteel Paladin for Equipment) is
    // the surest fit; a card that is simply of the class fits less, least when the class is as wide as "artifact"
    const subOnly = keep.every(a => a.sub.length), words = keep.flatMap(a => (a.sub.length ? a.sub : a.types.filter(x => x !== 'artifact' && x !== 'enchantment'))),
      wre = words.length ? new RegExp('\\b(?:' + words.join('|') + ')s?\\b', subOnly ? '' : 'i') : null,
      th = keep.flatMap(a => (a.sub.length ? [] : a.types.filter(x => x === 'artifact' || x === 'enchantment').map(x => x + 's'))),
      of = subOnly ? 0.8 : 0.5,
      cares = k => (wre && wre.test(String(k.o || '').replace(/\([^)]*\)/g, ' ').replace(/[^.\n]*\b(?:destroy|exile|counter) (?:up to \w+ )?(?:target|all|each)[^.\n]*/gi, ' '))) || th.some(x => tags(k).th[x] === 1);
    R.subs.push({label: label + ' cards', fit: k => (cares(k) ? 1 : s2ClassTest(keep, k) ? of : 0)});
    const all = keep.flatMap(a => a.types.concat(a.sub));
    if (all.includes('Aura')) R.add.push('voltron', 'enchantments');
    if (all.includes('Equipment')) R.add.push('voltron', 'artifacts');
    if (all.includes('Vehicle') || all.includes('artifact')) R.add.push('artifacts');
    if (all.includes('enchantment')) R.add.push('enchantments');
  }
  // a keyword the commander asks its cards to have ("if it has madness", "cards with cycling")
  for (const kw of S2_KW)
    if (new RegExp('\\b(?:if (?:it|that card|that spell|that creature) (?:has|had)|(?:cards?|spells?|creatures?|permanents?) (?:you (?:control|cast|own) )?(?:with|that (?:has|have))) ' + kw + '\\b', 'i').test(o)) {
      const re = new RegExp('(?:^|\\n|, )' + kw + '\\b', 'i');
      R.subs.push({label: 'cards with ' + kw, fit: k => (re.test(String(k.o || '')) ? 1 : 0)});
    }
  // extra steps: the triggers that fire in them
  const st = /additional (upkeep|end|draw) steps?/i.exec(o);
  if (st) {
    const re = new RegExp('at the beginning of (?:your|each|each player(?:\'|’)s) ' + st[1].toLowerCase() + (st[1].toLowerCase() === 'upkeep' ? '' : ' step'), 'i');
    R.subs.push({label: st[1].toLowerCase() + ' triggers', fit: k => (re.test(String(k.o || '')) ? 1 : 0)});
  }
  // creatures of yours connecting is the trigger (Yuriko's Ninjas, Gonti): evasion; the commander connecting itself is left alone
  if (/(?:creatures?|[A-Z][a-z]+s?|outlaws?) you control deals? combat damage to (?:a player|an opponent|one of your opponents|one or more (?:players|opponents))/.test(o)) R.add.push('evasion');
  else if (/deals? combat damage to (?:a player|an opponent|one of your opponents)/i.test(o)) R.selfHit = true;
  // proliferate: every kind of counter is a subject (proliferate cards first, then what carries counters worth adding to)
  if (/\bproliferate\b/i.test(o)) R.subs.push({label: 'proliferate and counters worth adding to', fit: k => { const t = String(k.o || ''); return /\bproliferate\b/i.test(t) ? 1 : /\bPlaneswalker\b|\bSaga\b/.test(frontType(k)) || /\b(?:poison|charge|oil|experience|energy|shield) counters?\b|\binfect\b|\btoxic \d/i.test(t) ? 0.6 : 0; }});
  if (/(?<!has )\bpower (?:is )?[4-7] or greater\b|greatest power|total power of creatures/i.test(o)) R.add.push('big');
  if (/whenever you draw (?:a|your \w+|one or more) cards?/i.test(o)) R.add.push('draw');
  if (/spells? you cast but don't own|you may (?:play|cast) (?:that card|those cards|it|them)[^.]*(?:mana of any type|as though it were mana of any)/i.test(o) && /\b(?:that player|opponent)(?:'|’)s library\b/i.test(o)) R.add.push('theft');
  if (UP.strat3) s3Read(c, o, R);
  R.add = [...new Set(R.add)];
  c._s2k = UP.strat3 ? 1 : 0;
  return (c._s2 = R);
}
// 1. strategy options: [{key, label, strength, why}] from strategyOptions, with the plans the trigger does not set up held below
// the lead (strength 2) and the plans its class does set up raised
function s2Options(c, out) {
  if (!c || !s2Thin(c)) return out.sort((a, b) => b.strength - a.strength);
  const R = s2Read(c), f = planFacts(c).filter(x => x.src !== 'y'), alt = planAltCost(c);
  const returns = f.some(x => /^gth/.test(x.code)) || alt.some(x => x.kw === 'web-slinging' || x.kw === 'ninjutsu');
  const cap = (id, why) => { const x = out.find(y => y.key === 'plan:' + id); if (x && x.strength > 2) { x.strength = 2; x.s2 = why; R.t2 = true; } };
  if (!returns) cap('recast', 'no returns of its own');
  if (R.cast.length && !R.openCast) cap('spells', 'its cast trigger is for one class of spell');
  if (R.enter.length && !R.creEnter) { cap('blink', 'what enters is not a creature'); if (!R.tokEnter) cap('tokens', 'what enters is not a creature'); }
  else if (R.enter.length && R.tokEnter && !R.enter.some(x => /\bcreatures?\b/i.test(x.raw) && !/\btokens?\b/i.test(x.raw))) cap('blink', 'tokens do not come back from a blink');
  // punishing every opponent's draws again and again is the plan (Nekusar)
  if (f.some(x => /^wdrt.1/.test(x.code))) { const x = out.find(y => y.key === 'plan:drawpunish'); if (x) x.strength = Math.max(x.strength, 3); }
  // a commander built around legendary cards leads the legendary plan (Sisay)
  if (R.legend && UP.ledger && !out.some(x => x.key === 'plan:legendary')) {
    const ch = chainsOn().find(x => x.id === 'legendary');
    if (ch) out.push({key: 'plan:legendary', label: ch.label, strength: 3, why: 'it names legendary cards'});
  }
  return out.sort((a, b) => b.strength - a.strength);
}
// 2. themes: detectStrategy's list with keyword noise dropped and the trigger's own themes first
function s2Themes(c, themes) {
  if (!c || !s2Thin(c)) return themes;
  const R = s2Read(c), o = s2Text(c), f = planFacts(c).filter(x => x.src !== 'y');
  const ok = k => !!THEMES[k] && !(THEMES[k].v2 && !UP.newTh.includes(k));
  let t = themes.filter(k => {
    if (k === 'lifegain') return /\byou(?:'ve| have)? gain(?:ed)?\b|\bgains? (?:\d+|x|that much) life\b|whenever you gain life|\byour life total\b|\bor more life\b|\blifelink\b[^.]*\byou control\b|creatures you control (?:have|gain)[^.]*lifelink/i.test(o);
    if (k === 'aggro') return THEMES.aggro.re.test(o);
    if (k === 'graveyard') return THEMES.graveyard.re ? THEMES.graveyard.re.test(o.replace(/instead of putting (?:it|that card|them) into [^.]*graveyard[^.]*\./gi, ' ')) : true;
    // one token when the commander enters is not a tokens deck
    if (k === 'tokens') { const cr = o.split(/\.|\n/).filter(x => /\bcreates?\b/i.test(x)); return !(cr.length && cr.every(x => /^\s*When\b[^,]*\benters\b/.test(x)) && !R.tokEnter); }
    return true;
  });
  if (UP.strat3) {
    // a single enters trigger of the commander's own is not a blink deck
    if (!f.some(x => /^gfl|^wenm/.test(x.code)) && !/whenever (?:a|another|one or more)[^.]*\benters\b|then return/i.test(o)) t = t.filter(k => k !== 'blink');
    // a plan the text spells out (forced combat, theft, tap and untap, mill) leads over the side effects (life, combat, damage)
    const sp = t.filter(k => /^(?:goad|theft|untap|mill|voting|stax)$/.test(k)), ge = t.filter(k => /^(?:lifegain|aggro|burn)$/.test(k));
    if (sp.length && ge.length) t = t.filter(k => !ge.includes(k) && !sp.includes(k)).concat(sp, ge).sort((a, b) => (sp.includes(b) ? 1 : 0) - (sp.includes(a) ? 1 : 0) || 0);
  }
  const add = R.add.filter(ok), lead = add.filter(k => k !== 'evasion' && k !== 'draw'), tail = add.filter(k => k === 'evasion' || k === 'draw');
  const tr = t[0] === 'tribal' ? ['tribal'] : [];
  t = t.filter(k => k !== 'tribal' && !add.includes(k));
  // class themes lead; card draw takes the second place, evasion the last
  const rest = lead.concat(t);
  const ev = tail.filter(k => k === 'evasion'), dr = tail.filter(k => k !== 'evasion');
  let res = tr.concat(rest.slice(0, 1), dr, rest.slice(1), ev);
  if (!res.length && R.selfHit && ok('evasion')) res = ['evasion'];   // nothing else read: a commander that must connect wants to get through
  if (res.join() !== themes.join()) R.t2 = true;
  return res.length || !themes.length ? res : themes.slice(0, 1);   // never left without a theme it had
}
// 3. subjects: how well card k is the class of card the commander's text names: {v: 0..1, why}
function s2Fit(cmd, k) {
  if (!cmd || !k || k === cmd) return null;
  const R = s2Read(cmd);
  if (!R.subs.length) return null;
  let v = 0, why = '';
  for (const s of R.subs) { const x = s.fit(k); if (x > v) { v = x; why = s.label; } }
  return v ? {v, why} : null;
}
// the second pass reads this commander differently from the first (a subject, a theme added or dropped, an option held back)
function s2Touched(cmd) {
  if (!cmd || !s2Thin(cmd)) return false;
  const R = s2Read(cmd);
  if (R.t2 === undefined) { R.t2 = false; try { strategyOptions(cmd); detectStrategy(cmd, {cards: []}); } catch (e) {} }
  return R.subs.length > 0 || R.add.length > 0 || !!R.t2;
}
// ===== Third pass (idea noaims, owner approved 7 Dec; UP.strat3, off by default) =====
// The commanders the second pass still could not read. s3Read adds to s2Read: things the text names that other cards also name
// (the monarch, Treasure, energy), triggers it doubles (Isshin: attack triggers), its own non-creature type (a Vehicle), and
// the defenders and pillow-fort plans. s3Fallback: a commander still left with no theme at all gets the plainest reading of
// what it is: colourless (big mana and artifacts), a flier, its own creature type.
const S3_NAMED = [['monarch', /\bthe monarch\b/i], ['the initiative', /\bthe initiative\b/i], ['energy', /\{E\}|\benergy counters?\b/i], ['Treasure', /\bTreasures?\b/], ['Food', /\bFoods?\b/], ['Clue', /\bClues?\b/], ['Blood', /\bBlood tokens?\b/], ['experience counters', /\bexperience counters?\b/i], ['the Ring', /\bthe Ring tempts you\b|\bRing-bearer\b/i], ['dungeons', /\bventure into the dungeon\b|\bcompleted a dungeon\b/i], ['poison', /\bpoison counters?\b|\btoxic \d|\binfect\b/i]];
function s3Read(c, o, R) {
  const full = String(c.o || '');
  for (const [label, re] of S3_NAMED) if (re.test(o) || (label === 'Treasure' || label === 'Food' || label === 'Clue' ? false : re.test(full))) R.subs.push({label: 'cards about ' + label, fit: k => (re.test(String(k.o || '')) ? 1 : 0)});
  // triggers the commander doubles
  if (/attacking causes a triggered ability/i.test(o)) {
    R.subs.push({label: 'attack triggers', fit: k => (/whenever (?:[^.,]{0,40} )?attacks?\b|whenever you attack\b|\b(?:myriad|battle cry|mobilize|melee|annihilator|exalted)\b/i.test(String(k.o || '')) ? 1 : 0)});
    R.add.push('aggro');
  }
  if (/\bVehicle\b/.test(String(c.t || ''))) R.subs.push({label: 'Vehicles and their crews', fit: k => (/\bVehicles?\b|\bcrews?\b/.test(String(k.o || '').replace(/\([^)]*\)/g, ' ')) && !/\bVehicle\b/.test(String(k.t || '')) ? 1 : /\bVehicle\b/.test(String(k.t || '')) ? 0.8 : 0)});
  if (THEMES.defenders && THEMES.defenders.re.test(o)) R.add.unshift('defenders');
  if (/whenever a creature attacks you\b|\bthe monarch\b/i.test(o)) R.pillow = true;
}
// themes and tribe for a commander nothing else was read for
function s3Fallback(c, themes, tribe) {
  if (!c || !UP.strat3 || !s2Thin(c)) return {themes, tribe};
  const R = s2Read(c), ok = k => !!THEMES[k] && !(THEMES[k].v2 && !UP.newTh.includes(k));
  let t = themes.slice();
  if (R.pillow && ok('pillowfort') && !t.includes('pillowfort')) t.push('pillowfort');
  const lead = typeof strategyOptions === 'function' && strategyOptions(c).some(x => x.strength >= 3);
  if (t.filter(k => k !== 'pillowfort' && k !== 'evasion').length || lead || tribe) { if (t.join() !== themes.join()) R.t2 = true; return {themes: t, tribe}; }
  const add = [];
  if (!(c.ci || []).length) add.push('bigmana', 'artifacts');
  if (/(?:^|\n)(?:[A-Za-z][a-z]*(?: [a-z]+)?, )*flying(?:,|\n|$| \()/i.test(String(c.o || ''))) add.push('flying');
  const types = (String(c.t || '').split(' // ')[0].split('—')[1] || '').trim().split(/\s+/).filter(w => typeof TRIBES !== 'undefined' && TRIBES.includes(w) && w !== 'Human');
  const tr = t.length ? '' : types[0] || '';   // its own creature type only when nothing at all was read
  const res = (tr ? ['tribal'] : []).concat(add.filter(ok), t);
  if (res.length) R.t2 = true;
  return {themes: res, tribe: tr || tribe};
}
