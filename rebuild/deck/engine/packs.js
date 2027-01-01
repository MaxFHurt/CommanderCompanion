// ===== Game plans that bring everything they need (owner, 28 Dec: "Reanimator gameplan should contain cards of the entire kill and revive
// loop instead of having discard, sacrifice and cast from graveyard as separate toggles that have to choose priorities. If someone has a
// gameplan as their strategy it should group mechanics. Mechanics should also be able to be added separately to customize decks") =====
// A picked plan is the aim 'pack:<id>'. PACKS gives each its parts, the plan's own job first: [what it is in words, cards the deck holds of
// it when the plan comes first, the single mechanics (strats.js) it covers, its own test when those read too wide]. matchAim reads every
// part as on plan: the first part and the plan's EDHREC page in full, the other parts at PACK_PART. stratFloor (strats.js) holds a new deck
// to each part's count, so a Reanimator deck cannot fill up on ways to discard and run short of reanimation.
// A single mechanic keeps its own key ('sacrifice', 'edh:etb') and works as it always did, alone or added to a plan. One the plan already
// covers asks for more of those cards; its weight is not added a second time to a card the plan counts (aimM).
// Decks saved with single mechanics stay as they are; packGroup turns them into plans in the picker, and they count from Use this game plan.
const PACK_PART = 0.75;
// a creature worth bringing back or copying: something happens when it arrives or dies, or it is simply huge
const PACK_SELF = /\b[Ww]hen(?:ever)? (?:this creature|~|[A-Z][^.\n]{0,40}?) (?:enters|dies|or [^.\n]{1,40} enters)\b/,
  packBody = c => /Creature/.test(frontType(c)) && ((c.cmc >= 3 && PACK_SELF.test(c.o || '')) || c.cmc >= 7),
  packFeed = (...f) => c => f.some(x => feeds(c)[x]),
  packRole = (...r) => c => r.some(x => tags(c).roles.has(x)),
  PACK_GUARD = /\b(?:hexproof|shroud|indestructible|protection from|ward|phases? out)\b/i,
  PACK_FUEL = /\bwhenever [^.\n]*\b(?:dies?|sacrificed?s?|put into a graveyard from the battlefield)\b[^.\n]*\byou gain\b|\bsacrifice (?:a|an|another|x|one or more|any number of) [^:.\n]*:[^.\n]*\byou gain\b|\bsacrifice (?:a|another) creature\b[^.\n]*\.[^.\n]*\byou gain\b|\bcreature cards?\b[^\n]*\bsacrifice this artifact: you gain\b/i,
  PACK_FREE = /\bcascade\b|\bdiscover \d|\bwithout paying (?:its|their) mana costs?\b/i,
  PACK_DEATH = /\bwhenever [^.\n]*\b(?:dies|is put into a graveyard from the battlefield|(?:you|player|permanent)[^.\n]*sacrificed?s?)\b/i;
const PACKS = {
  // ----- combat
  aggro: {label: 'Attack early and often', group: 'fight', parts: [['Fast attackers and attack rewards', 12, ['aggro', 'attack']], ['Team boosts and haste', 5, ['anthems', 'haste']], ['Extra combats', 2, ['extracombats']]]},
  voltron: {label: 'Voltron (one huge creature)', group: 'fight', parts: [['Equipment and Auras that power it up', 12, ['equipment', 'auras'], null, ['voltron', 'modified']], ['Getting through blockers', 4, ['unblocked']], ['Keeping it alive', 4, ['indestructible'], c => PACK_GUARD.test(c.o || '')]]},
  saboteurs: {label: 'Combat damage rewards', group: 'fight', parts: [['Rewards for connecting', 10, ['saboteurs', 'ninjutsu']], ['Getting through blockers', 7, ['unblocked', 'flying']], ['Extra combats', 2, ['extracombats']]]},
  infect: {label: 'Poison (infect)', group: 'fight', parts: [['Creatures and cards that give poison', 12, ['infect']], ['Adding more poison', 5, ['proliferate']], ['Getting through blockers', 4, ['unblocked']]]},
  // ----- creatures
  tokens: {label: 'Tokens / go wide', group: 'creatures', parts: [['Making creature tokens', 12, ['tokens', 'amass'], packFeed('fodder')], ['Multiplying tokens', 3, ['populate']], ['Team boosts', 5, ['anthems']]]},
  etb: {label: 'Blink and enter the battlefield', group: 'creatures', parts: [['Creatures and permanents that do something when they enter', 11, ['etb']], ['Making them enter again (blink, bounce, return)', 6, ['flicker', 'leaves', 'bounce'], c => PK_FLICK.test(pkText(c)) || feeds(c).back], ['Doubling and copying those effects', 3, ['triggers'], packFeed('copies')]]},
  clones: {label: 'Clones / copies', group: 'creatures', parts: [['Cards that copy creatures and permanents', 12, ['clones', 'populate'], c => !!tags(c).th.clones || COPY_SELF.test(c.o || '')], ['Copying abilities and triggers', 3, ['triggers', 'activated'], c => copiesMore(c)], ['Creatures worth copying', 5, ['etb'], packBody]]},
  big: {label: 'Big creatures', group: 'creatures', parts: [['Huge creatures and rewards for them', 12, ['big']], ['Getting them out early', 6, ['cheatplay', 'manaramp', 'richmana'], c => pickFit(c, 'cheatplay') >= 1 || tags(c).roles.has('ramp')], ['Fighting and forcing blocks', 3, ['fight', 'lure']]]},
  legends: {label: 'Legends', group: 'creatures', parts: [['Legendary cards and rewards for them', 16, ['legends']]]},
  // ----- counters
  counters: {label: '+1/+1 counters', group: 'counters', parts: [['Cards that place or reward +1/+1 counters', 14, ['counters', 'modular']], ['Adding more counters', 4, ['proliferate', 'allcounters'], c => pickFit(c, 'proliferate') >= 1], ['Improved creatures and shared keywords', 3, ['modified', 'kwcounters'], c => pickFit(c, 'modified') >= 1 && /\bmodified\b|counters? on (?:it|them) (?:has|have)|\bkeyword counter|(?:flying|trample|lifelink|vigilance|haste|deathtouch|hexproof|menace|reach|indestructible|first strike) counter/i.test(c.o || '')]]},
  energy: {label: 'Energy', group: 'counters', parts: [['Getting and spending energy', 14, ['energy']], ['Adding more counters', 3, ['proliferate']]]},
  // ----- life
  lifegain: {label: 'Lifegain and drain', group: 'life', parts: [['Gaining life', 10, ['lifegained']], ['Draining opponents', 6, ['lifedrain']], ['Spending the extra life', 2, ['selfdamage', 'lifeswap'], c => pickFit(c, 'lifeswap') >= 1 || /\bpay (?:\d+|x|any amount of) life\b/i.test(c.o || '')]]},
  // ----- graveyard
  reanimator: {label: 'Reanimator', group: 'grave', parts: [
    ['Bringing creatures back', 12, ['reanimator', 'graveyard'], c => planJobDid(c, 'reanimator')],
    ['Getting creatures into the graveyard (discard, mill, sacrifice)', 6, ['selfdiscard', 'selfmill', 'sacrifice', 'blood', 'fling'], c => feeds(c).sac || feeds(c).dis || feeds(c).mill || AIM_TEXT.reanimator(c)],
    ['Creatures worth bringing back', 9, ['etb', 'cheatplay'], packBody],
    ['Casting from the graveyard, and creatures that return when they die', 2, ['castgrave', 'delirium', 'leaves'], c => pickFit(c, 'castgrave') >= 1 || feeds(c).back],
    // spare creatures, and creatures come back as Food, are fuel for life (owner, 28 Dec, on Supper for Spiders: "extra sacrifices for health").
    // It covers no mechanic: Lifegain and drain stays a plan of its own beside this one
    ['Life from sacrificed and dying creatures', 3, [], c => PACK_FUEL.test((c.o || '').replace(/\([^)]*\)/g, ''))]]},
  sacrifice: {label: 'Aristocrats (sacrifice and death triggers)', group: 'grave', parts: [
    ['Ways to sacrifice', 6, ['sacrifice', 'fling', 'pod'], packFeed('sac')],
    ['Rewards when creatures die', 6, ['lifedrain'], c => PACK_DEATH.test(c.o || '')],
    ['Creatures to sacrifice', 5, ['tokens'], packFeed('fodder')],
    ['Bringing them back', 3, ['reanimator', 'leaves'], c => feeds(c).back || feeds(c).recur || planJobDid(c, 'reanimator')]]},
  graveyard: {label: 'Graveyard value', group: 'grave', parts: [['Using cards from your graveyard', 9, ['graveyard', 'castgrave', 'delirium'], c => pickFit(c, 'castgrave') >= 1 || pickFit(c, 'delirium') >= 1 || /\b(?:from|in) your graveyard\b/i.test(c.o || '')], ['Filling your graveyard', 7, ['selfmill', 'selfdiscard'], packFeed('mill', 'dis')], ['Getting cards back', 4, ['reanimator'], c => feeds(c).recur || planJobDid(c, 'reanimator')]]},
  // ----- disrupt
  annoy: {label: 'Annoy the whole table', group: 'disrupt', parts: [['Steady trouble for every opponent', 12, ['annoy', 'groupslug', 'pingers', 'curses'], c => pickFit(c, 'annoy') >= 1 || feeds(c).table], ['Taking cards from their hands', 3, ['discard']], ['Taxes and forced attacks', 3, ['taxes', 'forced']]]},
  discard: {label: 'Hand disruption (discard)', group: 'disrupt', parts: [['Making opponents discard', 14, ['discard'], c => pickFit(c, 'discard') >= 0.7], ['Punishing empty hands and draws', 3, ['drawpunish', 'hellbent'], c => pickFit(c, 'drawpunish') >= 1 || /\bfewer cards in hand\b|opponent[^.\n]*no cards in hand|whenever (?:an opponent|a player) discards/i.test(c.o || '')], ['Everyone throws their hand away', 2, ['wheels']]]},
  taxes: {label: 'Slow everyone down (stax)', group: 'disrupt', parts: [['Taxes and locks', 14, ['taxes', 'hexed', 'stun']], ['Land destruction', 0, ['landkill']]]},
  control: {label: 'Control', group: 'disrupt', parts: [['Counterspells and removal', 14, ['control', 'counterspells', 'removal']], ['Card draw', 7, ['draw'], packRole('draw')], ['Playing on opponents’ turns', 3, ['flash']]]},
  milling: {label: 'Mill opponents', group: 'disrupt', parts: [['Milling opponents', 14, ['milling']], ['Using their graveyards', 3, ['reanimator', 'steal'], c => /(?:from|in) (?:an opponent's|opponents'|a|any|that player's) graveyards?/i.test(c.o || '')]]},
  steal: {label: 'Theft', group: 'disrupt', parts: [['Taking opponents’ cards', 14, ['steal']], ['Using up what you took (sacrifice, swaps)', 3, ['sacrifice', 'donate', 'fling'], packFeed('sac')]]},
  // ----- damage
  burn: {label: 'Burn', group: 'damage', parts: [['Direct damage', 12, ['burn']], ['Damage every turn', 6, ['pingers', 'groupslug']]]},
  // ----- spells
  spells: {label: 'Spellslinger', group: 'spells', parts: [['Rewards for casting spells', 9, ['spells', 'prowess', 'storm']], ['Cheap card-draw spells', 7, ['cantrips']], ['Copying and free spells', 4, ['copy', 'freecast'], c => pickFit(c, 'copy') >= 1 || PACK_FREE.test(c.o || '')]]},
  combo: {label: 'Combo', group: 'spells', parts: [['Combo pieces', 6, ['combo']], ['Finding them', 5, ['toolbox', 'draw'], packRole('tutor')]]},
  // ----- permanents
  artifacts: {label: 'Artifacts', group: 'permanents', parts: [['Artifacts and rewards for them', 14, ['artifacts', 'affinity', 'eggs']], ['Artifact tokens (Treasure, Clues, Food)', 4, ['treasure', 'clues', 'food']]]},
  enchantments: {label: 'Enchantments', group: 'permanents', parts: [['Enchantments and rewards for them', 16, ['enchantments', 'auras', 'sagas', 'shrines', 'rooms']]]},
  vehicles: {label: 'Vehicles', group: 'permanents', parts: [['Vehicles and their crew', 14, ['vehicles']], ['Artifact support', 3, ['artifacts', 'affinity'], c => pickFit(c, 'affinity') >= 1 || /\bartifacts? you control\b/i.test(c.o || '')]]},
  walkers: {label: 'Planeswalkers', group: 'permanents', parts: [['Planeswalkers and support for them', 12, ['walkers']], ['Adding loyalty', 3, ['proliferate']], ['Protecting them', 3, ['safe', 'fog']]]},
  // ----- lands and cards
  lands: {label: 'Lands matter', group: 'mana', parts: [['Rewards for lands', 9, ['landfall', 'lands', 'landanimate']], ['Playing extra lands', 7, ['manaramp'], c => /additional lands?\b|search your library for [^.\n]*\blands?\b|\blands?\b[^.\n]*from your graveyard|put [^.\n]*\bland cards?\b[^.\n]*onto the battlefield/i.test(c.o || '')]]},
  richmana: {label: 'Big mana', group: 'mana', parts: [['Making lots of mana', 12, ['richmana', 'manaramp']], ['Things to spend it on', 6, ['xspells', 'big'], c => tags(c).th.xspells >= 1 || c.cmc >= 7]]},
  wheels: {label: 'Wheels (everyone gets a new hand)', group: 'mana', parts: [['New hands for everyone', 7, ['wheels']], ['Punishing their draws and discards', 7, ['drawpunish', 'discard']], ['Rewards for your own draws', 4, ['seconddraw', 'handsize', 'draw'], c => pickFit(c, 'seconddraw') >= 1 || /whenever you draw/i.test(c.o || '')]]},
  exile: {label: 'Play cards from exile', group: 'mana', parts: [['Playing cards from exile', 12, ['exile', 'adventures', 'timecounters']], ['Free spells and top of library', 4, ['freecast', 'libtop'], c => PACK_FREE.test(c.o || '') || /\b(?:play|cast) [^.\n]*from the top of your library/i.test(c.o || '')]]},
  // ----- table
  grouphug: {label: 'Help every player (group hug)', group: 'social', parts: [['Gifts for the whole table', 12, ['grouphug']], ['Deals, votes and the monarch', 4, ['politics', 'votes', 'monarch']], ['Staying safe', 4, ['safe', 'fog']]]},
  forced: {label: 'Force opponents to fight (goad)', group: 'social', parts: [['Making opponents attack', 12, ['forced']], ['Staying safe', 4, ['safe', 'fog']], ['Deals and the monarch', 3, ['politics', 'monarch']]]},
  safe: {label: 'Hard to attack (pillow fort)', group: 'social', parts: [['Keeping attackers away', 12, ['safe']], ['Stopping combat damage', 3, ['fog', 'phasing']], ['Deals and politics', 3, ['politics']]]},
  chaos: {label: 'Chaos (random effects, swaps, surprises)', group: 'social', parts: [['Random effects and swaps', 14, ['chaos']], ['Coins and dice', 3, ['coins', 'dice']]]}
};
const PACK_GROUPS = [['fight', 'Attack'], ['creatures', 'Creatures'], ['counters', 'Counters'], ['life', 'Life'], ['grave', 'Graveyard and sacrifice'], ['disrupt', 'Disrupt opponents'], ['damage', 'Direct damage'], ['spells', 'Spells'], ['permanents', 'Artifacts, enchantments and planeswalkers'], ['mana', 'Lands and cards'], ['social', 'Politics and luck']];
// the single mechanic whose name and EDHREC theme stand for the plan, where its key differs
const PACK_CORE = {lifegain: 'lifegained', voltron: 'voltron', lands: 'landfall'},
  packId = a => String(a).slice(5).split(':')[0],
  packCore = id => PACK_CORE[id] || id;
const isPackAim = a => typeof a === 'string' && a.startsWith('pack:') && Object.prototype.hasOwnProperty.call(PACKS, packId(a));
// What the player asked a plan for is kept in the aim itself: 'pack:reanimator:pay=hurt.heal;tok=Treasure' (payoffs.js). It holds a share
// for each payoff, so that one with hundreds of cards does not crowd out the others.
const PACK_PAY = 12, PACK_OPT = new Map();
function packOpt(a) {
  let o = PACK_OPT.get(a);
  if (o) return o;
  const m = {};
  String(a).slice(5).split(':').slice(1).join(':').split(';').forEach(x => { const i = x.indexOf('='); if (i > 0) m[x.slice(0, i)] = x.slice(i + 1).split('.').filter(Boolean); });
  o = {pay: PAY_OF[packId(a)] ? (m.pay || []).filter(k => Object.prototype.hasOwnProperty.call(PAYS, k)) : [], tok: m.tok || [], cha: (m.cha || []).filter(k => CHAOS_KINDS[k])};
  PACK_OPT.set(a, o);
  return o;
}
// The aim of plan id with these choices; no choices is the plain plan
const packAim = (id, o) => { const L = ['pay', 'tok', 'cha'].filter(k => o && o[k] && o[k].length).map(k => k + '=' + o[k].join('.')); return 'pack:' + id + (L.length ? ':' + L.join(';') : ''); };
const tokHas = (c, L) => { const k = tokRead(c); return L.some(x => k.has(x)); },
  tokWords = L => L.map(x => (x === 'copy' ? 'copy' : x)).join(', ');
// A plan's parts with its choices in them. A payoff part ([5] true) never has too many cards (packTrim).
const PACK_PARTS = new Map();
function packParts(a) {
  const id = packId(a), base = PACKS[id].parts, {pay, tok, cha} = packOpt(a);
  if (!pay.length && !tok.length && !cha.length) return base;
  if (PACK_PARTS.has(a)) return PACK_PARTS.get(a);
  const ev = PAY_OF[id],
    // creatures worth bringing back become the ones that do what was asked
    out = (pay.length && id === 'reanimator' ? base.filter(p => p[3] !== packBody) : base).slice();
  if (id === 'tokens' && tok.length) out[0] = ['Making tokens (' + tokWords(tok) + ')', out[0][1], out[0][2], c => tokHas(c, tok)];
  if (id === 'chaos' && cha.length) out[0] = [out[0][0], out[0][1], out[0][2], c => chaosHas(c, cha)];
  pay.forEach(k => out.push([
    PAYS[k].label + (k === 'tokens' && tok.length ? ' (' + tokWords(tok) + ')' : ''), Math.ceil(PACK_PAY / pay.length), id === 'reanimator' ? ['etb'] : [],
    c => { const r = payRead(c, ev); return r.kinds.has(k) && (id !== 'reanimator' || r.watch.has(k) || packBody(c)) && (k !== 'tokens' || !tok.length || tokHas(c, tok)) && (k !== 'chaos' || !cha.length || chaosHas(c, cha)); }, null, true
  ]));
  PACK_PARTS.set(a, out);
  return out;
}
// The plan's name, with what it was asked for in brackets
function packLabel(a) {
  const L = PACKS[packId(a)].label, {pay, tok} = packOpt(a);
  return pay.length || tok.length ? L.replace(/ \(.*/, '') + ' (' + pay.map(k => PAYS[k].label.replace(/^[A-Z]/, x => x.toLowerCase())).concat(tok.length ? tokWords(tok) + ' tokens' : []).join(', ') + ')' : L;
}
// every single mechanic a plan covers
const PACK_KEYS = new Map();
const packKeys = a => PACK_KEYS.get(a) || (PACK_KEYS.set(a, [...new Set([packCore(packId(a))].concat(...packParts(a).map(p => p[2].concat(p[4] || []))))]), PACK_KEYS.get(a));
// The single mechanic an aim stands for: itself, or the one its EDHREC theme is
function aimKey(a) {
  if (!isEdhAim(a)) return a;
  const s = a.slice(4);
  return stratOfTag(s) || STRAT_GROUPS.flatMap(g => g.keys.map(x => (Array.isArray(x) ? x[0] : x))).find(k => stratTags(k).includes(s)) || (s === 'aristocrats' ? 'sacrifice' : '');
}
// The plan a single mechanic is the heart of, '' when it is only a part of others
const PACK_OF = {};
Object.keys(PACKS).forEach(id => { PACK_OF[packCore(id)] = PACK_OF[id] = 'pack:' + id; });
Object.assign(PACK_OF, {lands: 'pack:lands', lifegain: 'pack:lifegain', lifedrain: 'pack:lifegain', flicker: 'pack:etb'});
const packOf = a => (isPackAim(a) ? a : PACK_OF[aimKey(a)] || '');
// The plan among aims that covers single mechanic a; '' when none does
const packCovers = (aims, a) => (isPackAim(a) || !(aims || []).some(isPackAim) ? '' : (aims || []).find(p => isPackAim(p) && packKeys(p).includes(aimKey(a))) || '');
// The picked plan that already does what a asks for, so that a is no pick of its own (owner, 1 Jan: "if a gameplan covers a strategy, it should
// remove the strategy from being selected twice"); '' when none. A single mechanic: any part or payoff of the plan covers it. A whole plan:
// only a part of some size does (a deck with 3 cards that bring creatures back is no Reanimator deck), or a payoff that is the same thing.
const PAY_COVERS = {hurt: ['lifedrain', 'groupslug'], heal: ['lifegained'], hand: ['discard'], chaos: ['chaos'], counters: ['counters'], tokens: ['tokens'], draw: ['draw']},
  PLAN_BIG = 6;
function planHas(aims, a) {
  const pk = isPackAim(a), k = pk ? packCore(packId(a)) : aimKey(a);
  return (k && (aims || []).find(p => isPackAim(p) && !(pk && packId(p) === packId(a)) &&
    ((pk ? PACKS[packId(p)].parts.some(x => x[1] >= PLAN_BIG && x[2].includes(k)) : packKeys(p).includes(k)) || packOpt(p).pay.some(x => (PAY_COVERS[x] || []).includes(k))))) || '';
}
// Picks g.mech with the ones another pick covers set aside in g.fold: they come back when nothing covers them any more. The first pick never
// goes, nor a plan that was asked for payoffs of its own. Returns the ones set aside now.
function planFold(g) {
  const all = (g.mech || []).concat((g.fold || []).filter(a => !(g.mech || []).includes(a)));
  if (!(g.mech || []).length) { g.fold = []; return []; }
  const old = g.fold || [], mains = all.slice(0, Math.max(1, g.aimMain || 1)), own = a => isPackAim(a) && a.includes(':', 5), out = new Set();
  // an earlier pick covers a later one first, so two that cover each other leave the earlier
  all.forEach((a, i) => i && !own(a) && planHas(all.slice(0, i).filter(x => !out.has(x)), a) && out.add(a));
  all.slice().reverse().forEach(a => a !== all[0] && !out.has(a) && !own(a) && planHas(all.filter(x => x !== a && !out.has(x)), a) && out.add(a));
  g.mech = all.filter(a => !out.has(a));
  g.fold = [...out];
  if (g.aimMain > 1) g.aimMain = Math.max(1, mains.filter(a => !out.has(a)).length);
  return g.fold.filter(a => !old.includes(a));
}
// Single mechanics as a player picked them, read as plans: the heart of a plan becomes the plan, and one that an earlier plan covers is part
// of it, with no pick or place in the order of its own. What the deck already asks for beside a plan (an extra) stays.
function packGroup(aims) {
  const out = [];
  (aims || []).forEach(a => {
    const p = packOf(a);
    if (p && out.includes(p) && [packCore(packId(p)), packId(p)].includes(aimKey(a))) return;
    if (packCovers(out, a) && !packCovers(aims, a)) return;
    const x = isPackAim(a) || packCovers(out, a) || !p ? a : p;
    if (!out.includes(x)) out.push(x);
  });
  return out;
}
// A tap in a menu: v on or off. A plan takes the place of the single mechanic at its heart
function packToggle(aims, v) {
  const i = aims.findIndex(a => a === v || (isPackAim(a) && isPackAim(v) && packId(a) === packId(v)));
  if (i >= 0) return aims.filter((a, j) => j !== i);
  const core = isPackAim(v) ? [packCore(packId(v)), packId(v)] : [],
    at = aims.findIndex(a => !isPackAim(a) && core.includes(aimKey(a))),
    out = aims.filter(a => isPackAim(a) || !core.includes(aimKey(a)));
  at < 0 ? out.push(v) : out.splice(at, 0, v);
  return out;
}
// The EDHREC theme page an aim is read with: its own, or the plan's when enough of this commander's players build it
const PACK_SLUG = {tags: null, m: {}};
function aimSlug(a) {
  if (isEdhAim(a)) return a.slice(4);
  if (!isPackAim(a) || EDH.state !== 'ok') return '';
  if (PACK_SLUG.tags !== EDH.tags) Object.assign(PACK_SLUG, {tags: EDH.tags, m: {}});
  const M = PACK_SLUG.m;
  if (a in M) return M[a];
  const s = stratAim(packCore(packId(a)), {n: EDH.key});
  return (M[a] = isEdhAim(s) ? s.slice(4) : '');
}
const aimPage = (a, E) => { const s = aimSlug(a), m = (E || EDH).tmap; return (s && m && m[s]) || null; };
// an aim whose page is still to be read
const aimWaits = a => { const s = aimSlug(a); return !!s && !(EDH.tmap || {})[s]; };
// Which parts of the plan a card does, by its text: [part index], kept on the card
function packDoes(c, a) {
  const id = packId(a);
  if (!c._pack || c._pack.o !== c.o || c._pack.t !== c.t) c._pack = {o: c.o, t: c.t, m: {}};
  const M = c._pack.m;
  if (M[a]) return M[a];
  // a single mechanic's card that only helps it (0.7) is not read as part of a plan: the parts are what does the job
  const one = k => (isPick(k) ? pickFit(c, k) >= 1 && !(PICKS[k].land && tags(c).land) : k === 'control' || k === 'combo' ? matchAim(c, k, '') >= 1 : (tags(c).th[k] || 0) >= 1),
    v = tags(c).land ? [] : packParts(a).map((p, i) => (p[3] ? p[3](c) : p[2].some(one)) ? i : -1).filter(i => i >= 0);
  // combo reads the combo list, which loads later
  return id === 'combo' ? v : (M[a] = v);
}
function packFit(c, a) {
  const does = packDoes(c, a), {pay, tok} = packOpt(a), id = packId(a);
  if (pay.length || tok.length) {
    if (does.some(i => packParts(a)[i][5])) return 1;
    // an enter effect that is none of the payoffs asked for still serves the plan, below the ones that are
    if (id === 'etb' && pay.length && does[0] === 0) return PACK_PART;
    // tokens of another kind
    if (id === 'tokens' && tok.length && does[0] !== 0) return does.length ? PACK_PART : matchAim(c, 'tokens', '') >= 1 ? 0.5 : 0;
  }
  // a card that makes opponents discard on the side counts, below the ones built for it (strats.js discards)
  if (id === 'discard' && does.length === 1 && does[0] === 0 && pickFit(c, 'discard') < 1) return PACK_PART;
  // the first part, and whatever the single mechanic at the plan's heart counts in full (a search that fills the graveyard)
  if (does[0] === 0 || matchAim(c, packCore(packId(a)), '') >= 1) return 1;
  const s = aimSlug(a);
  if (s && EDH.tmap && EDH.tmap[s] && matchAim(c, 'edh:' + s, '') >= 1) return 1;
  return does.length ? PACK_PART : 0;
}
// What a card does for the plan, in words: the part it fills
const packWhy = (c, a) => { const i = packDoes(c, a)[0]; return i == null ? '' : PACKS[packId(a)].label.replace(/ \(.*/, '') + ': ' + packParts(a)[i][0].replace(/ \(.*/, '').replace(/^./, x => x.toLowerCase()); };
const packBrings = a => packParts(a).map(p => p[0]);
// How much aim i counts for a card where the aims' weights are added up: an extra that a picked plan covers adds nothing to a card the plan
// counts already
function aimM(c, aims, i, tribe) {
  const a = aims[i],
    m = matchAim(c, a, tribe);
  if (!m) return 0;
  const p = packCovers(aims, a);
  if (!p) return m;
  const j = aims.indexOf(p);
  return matchAim(c, p, tribe) >= 0.7 && aimAt(AIM_W, j) >= aimAt(AIM_W, i) ? 0 : m;
}
// Every plan for the menus, in groups like stratCatalog
const packCatalog = () => PACK_GROUPS.map(([id, label]) => ({id: 'p-' + id, label, items: Object.keys(PACKS).filter(k => PACKS[k].group === id).map(k => ({k: 'pack:' + k, aim: 'pack:' + k, label: PACKS[k].label}))}));
// May cut leave deck d for add? Not when a part of the first plan falls under its share, or a part beside a plan's own job goes past its limit
// (packTrim). Read by every later step of a build that swaps cards, so the budget and the strength finish keep the plan's balance.
function packHolds(d, cut, add) {
  const L = d && d.aimLocked && (d.aims || []).filter(isPackAim);
  if (!L || !L.length || !UP.packMax) return true;
  const x = find(cut), y = add ? find(add) : null;
  return L.every(a => {
    const top = d.aims.indexOf(a) < (d.aimMain || 1),
      k = top ? 1 : 0.5,
      X = x ? packDoes(x, a) : [],
      Y = y ? packDoes(y, a) : [];
    return packParts(a).every((p, i) => {
      const by = Y.includes(i) - X.includes(i);
      if (!by || ((!i || p[5]) && by > 0)) return true;
      const n = d.cards.reduce((s, e) => { const c = find(e.n); return s + (c && packDoes(c, a).includes(i) ? 1 : 0); }, 0);
      return by > 0 ? packBest(y, a) || n + 1 <= Math.ceil(p[1] * k * UP.packMax) : !top || n - 1 >= p[1];
    });
  });
}
// The best cards for a part are never the ones too many: a search that puts the very creature you want in the graveyard (Entomb)
const packBest = (c, a) => packId(a) === 'reanimator' && ENTOMB_PLAN.test(c.o || '');
// A part of plan a that holds far more cards than its share (UP.packMax times it) gives some back: measured, a Reanimator deck came out with 26
// ways to discard, mill or sacrifice and 9 to bring a creature back. The weakest cards that do nothing else for the plan make room for the
// best cards that are not more of the same. o: {ok(c): may join, held(r): stays, b: the deck's budget}
function packTrim(d, a, k, o) {
  if (!UP.packMax) return;
  const ctx = ctxOf(d),
    rows = () => d.cards.map(e => ({e, c: find(e.n)})).filter(r => r.c && !tags(r.c).land),
    parts = packParts(a),
    max = parts.map(p => Math.ceil(p[1] * k * UP.packMax)),
    cnt = max.map(() => 0),
    tell = (c, n) => packDoes(c, a).forEach(i => (cnt[i] += n));
  rows().forEach(r => tell(r.c, 1));
  const full = i => i > 0 && !parts[i][5] && cnt[i] > max[i];
  if (!cnt.some((n, i) => full(i))) return;
  const have = new Set(d.cards.map(e => norm(e.n)).concat([d.commander, d.partner].filter(Boolean).map(norm))),
    dis = new Set((d.dismissed || []).map(norm)),
    A = analyze(d),
    spare = {},
    more = c => packDoes(c, a).some(i => i > 0 && !parts[i][5] && cnt[i] >= max[i]),
    str = strengthOn(d),
    worth = c => pfQual(c, d, str),
    pool = LIB.filter(c => c.r && !have.has(c._n) && !dis.has(c._n) && !tags(c).land && c.ci.every(z => ctx.ident.includes(z)) && (ctx.cap === Infinity || underCap(c.p, d.tier || 'budget')) && !more(c) && o.ok(c))
      .map(c => ({c, s: baseScore(c, d, ctx).s})).sort((x, y) => y.s - x.s).slice(0, 200)
      // of the cards that fit best, the strongest first: a card must not come in only because it is no more of the same
      .map((x, i) => ({c: x.c, s: worth(x.c) - i / 400})).sort((x, y) => y.s - x.s);
  for (const r in A.roles) spare[r] = A.roles[r] - A.T[r];
  const cuts = rows().filter(r => !o.held(r) && packDoes(r.c, a).length && !packBest(r.c, a)).map(r => ({c: r.c, s: worth(r.c)})).sort((x, y) => x.s - y.s);
  for (const r of cuts) {
    if (!packDoes(r.c, a).every(full)) continue;
    const jobs = [...tags(r.c).roles].filter(j => j in spare),
      i = pool.findIndex(x => !more(x.c) && jobs.every(j => spare[j] > 0 || tags(x.c).roles.has(j)) && [...tags(x.c).roles].every(j => !(j in spare) || spare[j] < 2) && (!o.b || (x.c.p || 0) <= Math.max(r.c.p || 0, o.b / 60)));
    if (i < 0) continue;
    const add = pool.splice(i, 1)[0].c;
    jobs.forEach(j => spare[j]--);
    [...tags(add).roles].forEach(j => j in spare && spare[j]++);
    cutCard(d, r.c.n, 1);
    addCard(d, add.n, 1);
    tell(r.c, -1);
    tell(add, 1);
  }
}
