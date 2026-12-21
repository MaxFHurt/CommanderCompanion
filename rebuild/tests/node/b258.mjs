// Phase 15 batch 52 (agent B): Jungle Wayfinder, Sifa Grent, Renounce the Guilds, Shadows' Verdict, Skullslither Worm, Ichorid, Sunken Hope,
// Urborg Justice, Mindstorm Crown, Doomsday Specter, Memory Leak (effects-b162B.js).
//   node tests/node/b258.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(258);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { castText, triggerBindings } from '../../src/game/ops.js';
import { gatherB162B } from '../../src/engine/effects-b162B.js';
import { gatherCatalogRequirement } from '../../src/engine/effects-catalog.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b258-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const hand = (t, i = 0) => t.P(i).deck.hand;
const exile = (t, i = 0) => t.P(i).deck.exile;
const util = { playerById: (g, id) => g.players.find(p => p.playerId === id), defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c, p, sub) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name, sub }) };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const goaded = c => (c.temporaryEffects || []).some(e => e.kind === 'goad');
const gather = (t, req, bindings, who = 0, answer = d => d.options[0]?.id) => { const asked = []; const ask = (key, mk2) => { const d = mk2(); asked.push({ key, ...d }); return typeof answer === 'function' ? answer(d) : answer; }; gatherB162B(t.game, { player: t.P(who), sourceName: 'Test Card' }, req, bindings, ask, 'k', 'T', { playerId: t.P(who).playerId }, util); return asked; };
const asCard = (t, name, text) => { const c = t.hand(0, name); t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], oracleText: text }; return c; };
const settle = (t, picks = {}, seen = []) => {
  for (let guard = 0; guard < 30 && t.decision(); guard++) {
    const d = t.decision(), key = Object.keys(picks).find(k => d.key.includes(k));
    let v = key !== undefined ? picks[key] : undefined;
    if (typeof v === 'function') v = v(d);
    seen.push({ key: d.key, playerId: d.playerId, min: d.min, prompt: d.prompt, options: d.options });
    if (v === undefined) { const open = (d.options || []).filter(o => !o.disabled); v = d.kind === 'choose-many' ? open.slice(0, Math.max(d.min || 0, 1)).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; }
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  t.passAll();
};
const cast = (t, card, picks, seen) => { t.autoPass = false; const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error); settle(t, picks, seen); };const isLand = (t, c) => /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '');
const setupSpell = () => { const t = newGame(['simic', 'simic']); t.keepAll(); for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield'); for (let i = 0; i < 2; i++) t.give(0, 'Island', 'battlefield'); t.give(0, 'Giant Growth'); return t; };

section('Jungle Wayfinder: each player may search for a basic land card and put it into their hand');
{
  const TXT = 'Each player may search their library for a basic land card, reveal it, put it into their hand, then shuffle.';
  const r = comp(TXT, 'Jungle Wayfinder');
  check('compiles to a their-search for every player, into the hand', r.supported && r.effects.length === 1 && r.effects[0].kind === 'their-search' && r.effects[0].each && r.effects[0].toHand && !r.effects[0].others && r.effects[0].filter === 'basic land', JSON.stringify(r.effects));
  check('a plain "put it onto the battlefield" wording keeps its older reader (not toHand)', !comp(TXT.replace('into their hand', 'onto the battlefield')).effects?.[0]?.toHand);
  for (const take of [true, false]) {
    const t = setupSpell(), spell = asCard(t, 'Giant Growth', castText(TXT, {})), seen = [];
    const h0 = hand(t, 0).length - 1, h1 = hand(t, 1).length, l0 = t.P(0).deck.remainingLibrary.length, l1 = t.P(1).deck.remainingLibrary.length;
    cast(t, spell, { 'their-search': d => take ? [d.options[0].id] : [] }, seen);
    const asks = seen.filter(s => s.key.includes('their-search'));
    check(`${take ? 'takes' : 'declines'}: BOTH players are asked and may choose none`, asks.length === 2 && new Set(asks.map(a => a.playerId)).size === 2 && asks.every(a => a.min === 0), JSON.stringify(asks.map(a => [a.key, a.min])));
    check(take ? 'each player gets a basic land card in hand and a smaller library' : 'nobody gets a card', take ? hand(t, 0).length === h0 + 1 && hand(t, 1).length === h1 + 1 && hand(t, 0).concat(hand(t, 1)).filter(c => isLand(t, c)).length >= 2 && t.P(0).deck.remainingLibrary.length === l0 - 1 && t.P(1).deck.remainingLibrary.length === l1 - 1 : hand(t, 0).length === h0 && hand(t, 1).length === h1 && t.P(1).deck.remainingLibrary.length === l1, `${h0}/${h1} -> ${hand(t, 0).length}/${hand(t, 1).length}`);
  }
}

section('Sifa Grent: goad up to two target creatures');
{
  const r = comp('Goad up to two target creatures.', 'Sifa Grent');
  check('compiles with an up-to-two pick', r.supported && r.effects[0].kind === 'b162B-goad-many' && r.requirements[0].kind === 'multi-target' && r.requirements[0].max === 2 && r.requirements[0].min === 0, JSON.stringify(r));
  check('"up to one" and "target creature an opponent controls" are not taken by this reader', !comp('Goad up to one target creature.').effects?.some(e => e.kind === 'b162B-goad-many') && !comp('Goad up to two target creatures an opponent controls.').effects?.some(e => e.kind === 'b162B-goad-many'));
  const t = base(); const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Elf', '', { p: 1, t: 1 })), c = mk(t, 1, 'battlefield', SC('C', 'Creature — Elf', '', { p: 1, t: 1 }));
  apply(t, r, { multi0: [a.instanceId, b.instanceId] });
  check('both chosen creatures are goaded by me until my next turn; the third is not', goaded(a) && goaded(b) && !goaded(c) && a.temporaryEffects.find(e => e.kind === 'goad').by === t.P(0).playerId && /^turn-start:/.test(a.temporaryEffects.find(e => e.kind === 'goad').expires));
  const t2 = base(); const d = mk(t2, 1, 'battlefield', SC('D', 'Creature — Elf', '', { p: 1, t: 1 })), e = mk(t2, 1, 'battlefield', SC('E', 'Creature — Elf', '', { p: 1, t: 1 }));
  moveCard(t2.game, e.instanceId, 'graveyard');
  apply(t2, r, { multi0: [d.instanceId, e.instanceId] });
  check('a target that already left is skipped, the other is still goaded; choosing none is fine', goaded(d)); apply(t2, r, { multi0: [] });
}

section('Renounce the Guilds: each player sacrifices a multicolored permanent of their choice');
{
  const TXT = 'Each player sacrifices a multicolored permanent of their choice.';
  const r = comp(TXT, 'Renounce the Guilds');
  check('compiles with each-player card selections that use a multicolored filter', r.supported && r.effects[0].kind === 'sacrifice-many' && r.effects[0].scope === 'each-player' && /b162b-multi/.test(r.effects[0].filter) && r.requirements[0].filter === r.effects[0].filter, JSON.stringify(r));
  const t = setupSpell(); t.give(0, 'Giant Growth');
  const m0 = mk(t, 0, 'battlefield', SC('Gold Mine', 'Creature — Elf', '', { p: 2, t: 2, colors: ['G', 'W'] })), s0 = mk(t, 0, 'battlefield', SC('Green Guy', 'Creature — Elf', '', { p: 2, t: 2, colors: ['G'] })), l0 = mk(t, 0, 'battlefield', SC('Plain Relic', 'Artifact', ''));
  const m1 = mk(t, 1, 'battlefield', SC('Gold A', 'Creature — Elf', '', { p: 2, t: 2, colors: ['U', 'R'] })), m1b = mk(t, 1, 'battlefield', SC('Gold B', 'Creature — Elf', '', { p: 2, t: 2, colors: ['B', 'R'] })), s1 = mk(t, 1, 'battlefield', SC('Red Guy', 'Creature — Elf', '', { p: 2, t: 2, colors: ['R'] }));
  const spell = asCard(t, 'Giant Growth', castText(TXT, {})), seen = [];
  cast(t, spell, { [t.P(1).playerId]: d => [d.options.find(o => o.label === 'Gold B').id] }, seen);
  check('I sacrificed my only multicolored permanent (no choice needed); my mono-coloured creature and artifact stay', gy(t, 0).includes(m0) && bf(t).includes(s0) && bf(t).includes(l0), JSON.stringify(gy(t, 0).map(c => c.instanceId)));
  check('the opponent was offered only multicolored permanents and sacrificed the one they chose', gy(t, 1).includes(m1b) && bf(t, 1).includes(m1) && bf(t, 1).includes(s1), JSON.stringify(seen.filter(s => s.playerId === t.P(1).playerId).map(s => (s.options || []).map(o => o.label))));
  const t2 = setupSpell(); const q = mk(t2, 1, 'battlefield', SC('Mono', 'Creature — Elf', '', { p: 2, t: 2, colors: ['R'] }));
  cast(t2, asCard(t2, 'Giant Growth', castText(TXT, {})), {}, []);
  check('a player with no multicolored permanent sacrifices nothing', bf(t2, 1).includes(q) && gy(t2, 1).length === 0);
}

section("Shadows' Verdict: exile creatures and planeswalkers with mana value 3 or less from the battlefield AND from all graveyards");
{
  const TXT = "Exile all creatures and planeswalkers with mana value 3 or less from the battlefield and all creature and planeswalker cards with mana value 3 or less from all graveyards.";
  const r = comp(TXT, "Shadows' Verdict");
  check('compiles to one exile effect with the types and the mana value', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b162B-exile-mv' && r.effects[0].mv === 3 && r.effects[0].types.join() === 'creature,planeswalker', JSON.stringify(r.effects));
  check('mismatched halves (different value or types) stay by hand', !comp(TXT.replace('and all creature and', 'and all creature,').replace('3 or less from all', '4 or less from all')).supported && !comp(TXT.replace('and planeswalker cards', 'and artifact cards')).supported);
  const t = base();
  const c2 = mk(t, 0, 'battlefield', SC('Small Mine', 'Creature — Elf', '', { p: 1, t: 1, cmc: 2 })), c3 = mk(t, 1, 'battlefield', SC('Small Theirs', 'Creature — Elf', '', { p: 1, t: 1, cmc: 3 })), c4 = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 4, t: 4, cmc: 4 })), pw = mk(t, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test', '', { cmc: 3 })), art = mk(t, 0, 'battlefield', SC('Rock', 'Artifact', '', { cmc: 1 }));
  const g1 = mk(t, 0, 'graveyard', SC('Dead Small', 'Creature — Elf', '', { p: 1, t: 1, cmc: 1 })), g2 = mk(t, 1, 'graveyard', SC('Dead Big', 'Creature — Giant', '', { p: 4, t: 4, cmc: 5 })), g3 = mk(t, 1, 'graveyard', SC('Dead Spell', 'Sorcery', '', { cmc: 2 })), g4 = mk(t, 1, 'graveyard', SC('Dead Walker', 'Planeswalker — Test', '', { cmc: 2 }));
  apply(t, r);
  check('battlefield: the MV 2 and MV 3 creatures and the MV 3 planeswalker are exiled; the MV 4 creature and the artifact stay', !bf(t).includes(c2) && !bf(t, 1).includes(c3) && !bf(t, 1).includes(pw) && bf(t, 1).includes(c4) && bf(t).includes(art), `${bf(t).length} ${bf(t, 1).length}`);
  check('graveyards: small creature and planeswalker cards are exiled; the big creature and the sorcery stay', exile(t).concat(exile(t, 1)).some(c => c.instanceId === g1.instanceId) && exile(t, 1).some(c => c.instanceId === g4.instanceId) && gy(t, 1).includes(g2) && gy(t, 1).includes(g3) && !gy(t).includes(g1), JSON.stringify([gy(t).length, gy(t, 1).length]));
}

section('Skullslither Worm: each opponent discards a card; two counters for each opponent who can\'t');
{
  const TXT = 'Each opponent discards a card. For each opponent who can\'t, put two +1/+1 counters on this creature.';
  const r = comp(TXT, 'Skullslither Worm');
  check('compiles: count, discard, counters', r.supported && r.effects.map(e => e.kind).join() === 'b162B-count-empty,discard,b162B-repeat' && r.requirements[0].kind === 'discard-cards', JSON.stringify(r.effects));
  check('a different rider (e.g. "for each opponent who does") is not taken', !comp(TXT.replace("who can't", 'who does')).effects?.some(e => e.kind === 'b162B-count-empty'));
  const setup = (n, hands) => { const t = base(n); const w = mk(t, 0, 'battlefield', SC('Skullslither Worm', 'Creature — Worm', '', { p: 3, t: 3 })); const cards = hands.map((k, i) => Array.from({ length: k }, () => mk(t, i + 1, 'hand', SC('Spare', 'Land')))); return { t, w, cards }; };
  { const { t, w } = setup(2, [0]); apply(t, r, { sourceId: w.instanceId, discardCards0: { [t.P(1).playerId]: [] } });
    check('opponent with an empty hand: two +1/+1 counters', w.counters?.['+1/+1'] === 2, JSON.stringify(w.counters)); }
  { const { t, w, cards } = setup(2, [2]); apply(t, r, { sourceId: w.instanceId, discardCards0: { [t.P(1).playerId]: [cards[0][0].instanceId] } });
    check('opponent with cards: they discard, no counters', gy(t, 1).includes(cards[0][0]) && !w.counters?.['+1/+1'], JSON.stringify(w.counters)); }
  { const { t, w, cards } = setup(3, [0, 1]); apply(t, r, { sourceId: w.instanceId, discardCards0: { [t.P(1).playerId]: [], [t.P(2).playerId]: [cards[1][0].instanceId] } });
    check('three players: only the opponent who can\'t gives counters (2, not 4), the other discards', w.counters?.['+1/+1'] === 2 && gy(t, 2).includes(cards[1][0])); }
  { const { t, w } = setup(3, [0, 0]); apply(t, r, { sourceId: w.instanceId, discardCards0: {} });
    check('two opponents who can\'t: four counters', w.counters?.['+1/+1'] === 4, JSON.stringify(w.counters)); }
}

section('Ichorid: exile a black creature card from your graveyard to return it to the battlefield');
{
  const TXT = 'If this card is in your graveyard, you may exile a black creature card other than this card from your graveyard. If you do, return this card to the battlefield.';
  const r = comp(TXT, 'Ichorid');
  check('compiles: zone check, a graveyard pick, the exile-and-return', r.supported && r.effects.map(e => e.kind).join() === 'condition,b162B-exile-return' && r.requirements[0].kind === 'b162B-gy-pick' && r.requirements[0].color === 'B', JSON.stringify(r));
  check('without "you may" (a forced exile) and with a non-colour word it is not taken', !comp(TXT.replace('you may ', '')).effects?.some(e => e.kind === 'b162B-exile-return') && !comp(TXT.replace('black', 'shiny')).supported);
  const setup = () => { const t = base(); const ich = mk(t, 0, 'graveyard', SC('Ichorid', 'Creature — Horror', '', { p: 3, t: 1, colors: ['B'] })), blk = mk(t, 0, 'graveyard', SC('Black Guy', 'Creature — Zombie', '', { p: 1, t: 1, colors: ['B'] })), grn = mk(t, 0, 'graveyard', SC('Green Guy', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G'] })), art = mk(t, 0, 'graveyard', SC('Black Spell', 'Instant', '', { colors: ['B'] })); return { t, ich, blk, grn, art }; };
  { const { t, ich, blk } = setup(); apply(t, r, { sourceId: ich.instanceId, gyPickB162B: blk.instanceId });
    check('a black creature card is exiled and Ichorid returns to the battlefield', exile(t).includes(blk) && bf(t).includes(ich) && !gy(t).includes(ich) && !gy(t).includes(blk)); }
  { const { t, ich, grn } = setup(); apply(t, r, { sourceId: ich.instanceId, gyPickB162B: grn.instanceId });
    check('a non-black pick (forced in) does nothing: Ichorid stays, the card is not exiled', gy(t).includes(ich) && gy(t).includes(grn) && !exile(t).includes(grn)); }
  { const { t, ich, art } = setup(); apply(t, r, { sourceId: ich.instanceId, gyPickB162B: art.instanceId });
    check('a black noncreature card does nothing either', gy(t).includes(ich) && gy(t).includes(art)); }
  { const { t, ich } = setup(); apply(t, r, { sourceId: ich.instanceId, gyPickB162B: ich.instanceId });
    check('"other than this card": Ichorid cannot be its own cost', gy(t).includes(ich) && !bf(t).includes(ich)); }
  { const { t, ich, blk } = setup(); apply(t, r, { sourceId: ich.instanceId, gyPickB162B: null });
    check('declined (no pick): nothing happens', gy(t).includes(ich) && gy(t).includes(blk)); }
  { const t = base(); const ich = mk(t, 0, 'battlefield', SC('Ichorid', 'Creature — Horror', '', { p: 3, t: 1, colors: ['B'] })), blk = mk(t, 0, 'graveyard', SC('Black Guy', 'Creature — Zombie', '', { p: 1, t: 1, colors: ['B'] })); apply(t, r, { sourceId: ich.instanceId, gyPickB162B: blk.instanceId });
    check('Ichorid not in the graveyard (already on the battlefield): the black card is not exiled', gy(t).includes(blk) && bf(t).includes(ich)); }
  { const { t, ich, blk, grn } = setup(); const asked = gather(t, r.requirements[0], { sourceId: ich.instanceId }, 0, d => d.options[0].id);
    const b = { sourceId: ich.instanceId }; gather(t, r.requirements[0], b, 0, d => d.options.find(o => o.label === 'Black Guy').id);
    check('the pick is offered only black creature cards other than Ichorid, and may be declined', asked.length === 1 && asked[0].options.length === 1 && asked[0].options[0].label === 'Black Guy' && asked[0].allowNone === true && b.gyPickB162B === blk.instanceId, JSON.stringify(asked[0]?.options)); }
  { const t = base(); const ich = mk(t, 0, 'graveyard', SC('Ichorid', 'Creature — Horror', '', { p: 3, t: 1, colors: ['B'] })); const b = { sourceId: ich.instanceId }; const asked = gather(t, r.requirements[0], b, 0); check('with no other black creature card in the graveyard it asks nothing', asked.length === 0 && b.gyPickB162B === null); void ich; }
  { const t = base(); const ich = mk(t, 0, 'graveyard', SC('Ichorid', 'Creature — Horror', 'Haste\nAt the beginning of your upkeep, if this card is in your graveyard, you may exile a black creature card other than this card from your graveyard. If you do, return this card to the battlefield.', { p: 3, t: 1, colors: ['B'] }));
    queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
    check('the upkeep trigger fires from the graveyard', pendingFor(t, ich).length === 1); }
}

section('Sunken Hope: that player returns a creature they control to its owner\'s hand');
{
  const r = comp("That player returns a creature they control to its owner's hand.", 'Sunken Hope');
  check('compiles to a pick by the trigger\'s player and a return', r.supported && r.effects[0].kind === 'b162B-bounce-chosen' && r.effects[0].playerBind === 'eventPlayer' && r.requirements[0].playerBind === 'eventPlayer', JSON.stringify(r));
  check('"each player returns a land they control" reads per player; "target creature" is not taken', comp("Each player returns a land they control to its owner's hand.").supported && !comp("That player returns target creature they control to its owner's hand.").effects?.some(e => e.kind === 'b162B-bounce-chosen'));
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Mine A', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('Mine B', 'Creature — Elf', '', { p: 1, t: 1 })), o = mk(t, 0, 'battlefield', SC('Other', 'Creature — Elf', '', { p: 1, t: 1 }));
  apply(t, r, { eventPlayer: t.P(1).playerId, [r.requirements[0].bind]: [b.instanceId] });
  check('the chosen creature of THAT player returns to its owner\'s hand; their other creature and mine stay', hand(t, 1).includes(b) && bf(t, 1).includes(a) && bf(t).includes(o));
  const t2 = base(); const x = mk(t2, 0, 'battlefield', SC('Controller\'s', 'Creature — Elf', '', { p: 1, t: 1 }));
  apply(t2, r, { eventPlayer: t2.P(1).playerId, [r.requirements[0].bind]: [x.instanceId] });
  check('a creature the named player does not control is never returned', bf(t2).includes(x));
  const t3 = base(); apply(t3, r, { eventPlayer: t3.P(1).playerId, [r.requirements[0].bind]: [] });
  check('a player with no creature just does nothing', hand(t3, 1).length === 0);
  const rr = comp("Each player returns a creature they control to its owner's hand.");
  const t4 = base(); const m0 = mk(t4, 0, 'battlefield', SC('M0', 'Creature — Elf', '', { p: 1, t: 1 })), m1 = mk(t4, 1, 'battlefield', SC('M1', 'Creature — Elf', '', { p: 1, t: 1 }));
  apply(t4, rr, { [rr.requirements[0].bind]: { [t4.P(0).playerId]: [m0.instanceId], [t4.P(1).playerId]: [m1.instanceId] } });
  check('each player: both chosen creatures return', hand(t4, 0).includes(m0) && hand(t4, 1).includes(m1));
  // the upkeep trigger: "that player" is the player whose upkeep it is
  const t5 = base(); const hope = mk(t5, 0, 'battlefield', SC('Sunken Hope', 'Enchantment', "At the beginning of each player's upkeep, that player returns a creature they control to its owner's hand.", {}));
  queueTriggers(t5.game, { type: 'upkeep', playerId: t5.P(1).playerId, controllerId: t5.P(1).playerId });
  const pend = pendingFor(t5, hope);
  check('it triggers at the OTHER player\'s upkeep too, and "that player" is that player (not Sunken Hope\'s controller)', pend.length === 1 && triggerBindings(t5.game, pend[0]).eventPlayer === t5.P(1).playerId, JSON.stringify(pend[0] && triggerBindings(t5.game, pend[0]).eventPlayer));
}

section('Urborg Justice: target opponent sacrifices a creature for each creature put into your graveyard from the battlefield this turn');
{
  const TXT = 'Target opponent sacrifices a creature of their choice for each creature put into your graveyard from the battlefield this turn.';
  const r = comp(TXT, 'Urborg Justice');
  check('compiles: a target opponent, a counted sacrifice', r.supported && r.effects[0].kind === 'b162B-sac-ids' && r.requirements.map(q => q.kind).join() === 'player,b162B-sac-count', JSON.stringify(r));
  const died = (t, owner, token = false) => queueTriggers(t.game, { type: 'dies', sourceId: 'x' + Math.random(), controllerId: owner, ownerId: owner, typeLine: 'Creature — Elf', token });
  const setup = nDead => { const t = setupSpell(); const o = [1, 2, 3].map(i => mk(t, 1, 'battlefield', SC('Opp ' + i, 'Creature — Elf', '', { p: i, t: i }))); for (let i = 0; i < nDead; i++) died(t, t.P(0).playerId); return { t, o }; };
  { const { t, o } = setup(2); cast(t, asCard(t, 'Giant Growth', castText(TXT, {})), { [t.P(1).playerId]: d => d.kind === 'choose-many' ? [d.options[0].id, d.options[1].id] : undefined }, []);
    check('two of my creatures died: the opponent sacrifices two (their choice), the third stays', gy(t, 1).length === 2 && bf(t, 1).length === 1, `${gy(t, 1).length}/${bf(t, 1).length}`); }
  { const { t, o } = setup(0); cast(t, asCard(t, 'Giant Growth', castText(TXT, {})), {}, []);
    check('nothing of mine died: nothing is sacrificed', gy(t, 1).length === 0 && bf(t, 1).length === 3); }
  { const { t, o } = setup(0); died(t, t.P(1).playerId); died(t, t.P(0).playerId, true);
    cast(t, asCard(t, 'Giant Growth', castText(TXT, {})), {}, []);
    check('only creatures put into MY graveyard count (the opponent\'s death does not); a token of mine does', gy(t, 1).length === 1 && bf(t, 1).length === 2, `${gy(t, 1).length}`); }
  { const { t, o } = setup(5); cast(t, asCard(t, 'Giant Growth', castText(TXT, {})), {}, []);
    check('more deaths than creatures: they sacrifice them all', bf(t, 1).length === 0 && gy(t, 1).length === 3); }
}

section('Mindstorm Crown: draw if you had no cards in hand at the beginning of the turn, else 1 damage to you');
{
  const TXT = 'Draw a card if you had no cards in hand at the beginning of this turn. If you had a card in hand, this artifact deals 1 damage to you.';
  const r = comp(TXT, 'Mindstorm Crown');
  check('compiles', r.supported && r.effects[0].kind === 'b162B-crown', JSON.stringify(r.effects));
  check('another number or a creature as the source is not taken by mistake', !comp(TXT.replace('this artifact', 'a goblin')).effects?.some(e => e.kind === 'b162B-crown'));
  const life = t => t.P(0).life ?? t.P(0).deck?.life;
  { const t = base(); const crown = mk(t, 0, 'battlefield', SC('Mindstorm Crown', 'Artifact')); t.game.handAtTurnStartB162B = { turn: t.game.turnNumber, sizes: { [t.P(0).playerId]: 0, [t.P(1).playerId]: 0 } }; const h = hand(t).length, l = life(t);
    apply(t, r, { sourceId: crown.instanceId });
    check('no cards in hand at the start of the turn: draws a card, takes no damage', hand(t).length === h + 1 && life(t) === l, `${h}->${hand(t).length} life ${l}->${life(t)}`); }
  { const t = base(); const crown = mk(t, 0, 'battlefield', SC('Mindstorm Crown', 'Artifact')); t.game.handAtTurnStartB162B = { turn: t.game.turnNumber, sizes: { [t.P(0).playerId]: 1, [t.P(1).playerId]: 0 } }; const h = hand(t).length, l = life(t);
    apply(t, r, { sourceId: crown.instanceId });
    check('a card in hand at the start of the turn: 1 damage to me and no draw', hand(t).length === h && life(t) === l - 1, `${h}->${hand(t).length} life ${l}->${life(t)}`); }
  { const t = base(); const crown = mk(t, 0, 'battlefield', SC('Mindstorm Crown', 'Artifact')); mk(t, 0, 'hand', SC('Spare', 'Land')); t.game.handAtTurnStartB162B = { turn: t.game.turnNumber, sizes: { [t.P(0).playerId]: 0 } }; const h = hand(t).length, l = life(t);
    apply(t, r, { sourceId: crown.instanceId });
    check('a card that arrived LATER (e.g. in the upkeep) does not change the answer: the start-of-turn count rules', hand(t).length === h + 1 && life(t) === l); }
  { const t = newGame(['simic', 'simic']); t.keepAll(); t.give(1, 'Forest', 'hand'); t.give(1, 'Forest', 'hand'); t.autoPass = false;
    t.end(0);
    const snap = t.game.handAtTurnStartB162B;
    check('the untap step (flow.js) notes how many cards each player holds at the start of the turn', !!snap && snap.turn === t.game.turnNumber && snap.sizes?.[t.P(1).playerId] === 2 && typeof snap.sizes?.[t.P(0).playerId] === 'number', JSON.stringify(snap)); }
}

section('Doomsday Specter: look at that player\'s hand, choose a card, they discard it');
{
  const r = comp("Look at that player's hand and choose a card from it. The player discards that card.", 'Doomsday Specter');
  check('compiles to the revealed-hand pick for the player who was hit', r.supported && r.effects[0].kind === 'hand-pick-move' && r.effects[0].playerBind === 'eventPlayer' && r.effects[0].to === 'graveyard' && r.requirements[0].kind === 'hand-pick', JSON.stringify(r));
  const t = base(); const a = mk(t, 1, 'hand', SC('Card A', 'Land')), b = mk(t, 1, 'hand', SC('Card B', 'Creature — Elf', '', { p: 1, t: 1 })), mine = mk(t, 0, 'hand', SC('Mine', 'Land'));
  apply(t, r, { eventPlayer: t.P(1).playerId, [r.requirements[0].bind]: [b.instanceId] });
  check('the chosen card is discarded from THEIR hand; the other card and my hand are untouched', gy(t, 1).includes(b) && hand(t, 1).includes(a) && hand(t).includes(mine));
}

section('Memory Leak: you choose a nonland card from that player\'s graveyard or hand and exile it');
{
  const TXT = "Target opponent reveals their hand. You choose a nonland card from that player's graveyard or hand and exile it.";
  const r = comp(TXT, 'Memory Leak');
  check('compiles: a target opponent, the reveal, a graveyard-or-hand pick, the exile', r.supported && r.effects.map(e => e.kind).join() === 'reveal-hand,b162B-exile-picked' && r.requirements.map(q => q.kind).join() === 'player,b162B-hg-pick' && r.requirements[1].nonland, JSON.stringify(r));
  check('"a creature card" (a type filter) is not taken', !comp(TXT.replace('a nonland card', 'a creature card')).effects?.some(e => e.kind === 'b162B-exile-picked'));
  const setup = () => { const t = base(); const hl = mk(t, 1, 'hand', SC('Hand Land', 'Land')), hs = mk(t, 1, 'hand', SC('Hand Spell', 'Instant')), gs = mk(t, 1, 'graveyard', SC('Gy Spell', 'Sorcery')), gl = mk(t, 1, 'graveyard', SC('Gy Land', 'Land')), mine = mk(t, 0, 'graveyard', SC('My Gy Spell', 'Sorcery')); return { t, hl, hs, gs, gl, mine }; };
  { const { t, hl, hs, gs, gl, mine } = setup(); const b = { [r.requirements[0].bind]: t.P(1).playerId }; const asked = gather(t, r.requirements[1], b, 0, d => d.options.find(o => o.label === 'Gy Spell').id);
    check('only the opponent\'s nonland cards from the hand and the graveyard are offered, to ME', asked.length === 1 && asked[0].playerId === t.P(0).playerId && asked[0].options.map(o => o.label).sort().join() === 'Gy Spell,Hand Spell', JSON.stringify(asked[0]?.options));
    apply(t, r, b); apply(t, { effects: [r.effects[1]] }, { ...b }); 
    check('the graveyard card is exiled; the rest stay', exile(t, 1).includes(gs) && hand(t, 1).includes(hs) && hand(t, 1).includes(hl) && gy(t, 1).includes(gl) && gy(t).includes(mine)); }
  { const { t, hs } = setup(); const b = { [r.requirements[0].bind]: t.P(1).playerId }; gather(t, r.requirements[1], b, 0, d => d.options.find(o => o.label === 'Hand Spell').id); apply(t, { effects: [r.effects[1]] }, b);
    check('a card from their hand can be chosen too', exile(t, 1).includes(hs) && !hand(t, 1).includes(hs)); }
  { const t = base(); mk(t, 1, 'hand', SC('Only Land', 'Land')); const b = { [r.requirements[0].bind]: t.P(1).playerId }; const asked = gather(t, r.requirements[1], b, 0); apply(t, { effects: [r.effects[1]] }, b);
    check('only lands: nothing to choose, nothing exiled', asked.length === 0 && b.hgPickB162B === null && exile(t, 1).length === 0); }
}

done();
