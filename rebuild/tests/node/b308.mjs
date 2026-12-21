// Phase 14 batch 69 (agent A): reveal-at-random cards, Extortion / Discordant Dirge, Sadistic Augermage, Twinstrike, Canopy Dragon, Goblin Sappers, Kookus, Broken Visage.   node tests/node/b308.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { pruneWhileTapped, resolveCombat, effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { validateBlock } from '../../src/engine/rules.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b308-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const PID = t => t.P(0).playerId;
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;
const hd = (t, i) => t.P(i).deck.hand;
const inZone = (t, i, z, c) => t.P(i).deck[z].some(x => x.instanceId === c.instanceId);


const sup = (txt, name) => { const r = comp(txt, name); return r.supported && !r.unsupported.length; };
const CRE = (n, p, tt, cmcv = 0, x = {}) => SC(n, 'Creature — Bear', '', { p, t: tt, cmc: cmcv, ...x });
const eff = (t, c) => ({ p: effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game), t: effectiveToughness(c, t.game.cardDefinitions[c.definitionId], t.game) });

section('Hired Torturer: lose 2 life, then reveal a card at random');
{
  const txt = 'Target opponent loses 2 life, then reveals a card at random from their hand.';
  const r = comp(txt, 'Hired Torturer'); check('compiles: an opponent target, the life loss, then the reveal', sup(txt, 'Hired Torturer') && r.requirements.length === 1 && r.effects.map(e => e.kind).join() === 'life,b179A-reveal-random', JSON.stringify(r));
  const t = base(); hd(t, 1).splice(0); const c1 = mk(t, 1, 'hand', CRE('Seven', 1, 1, 7)); const l0 = t.P(1).life;
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, player0: t.P(1).playerId });
  check('they lose 2, I lose nothing, the card stays in their hand', t.P(1).life === l0 - 2 && hd(t, 1).length === 1 && t.P(0).life === 40, `${l0} -> ${t.P(1).life}`);
  const t2 = base(); hd(t2, 1).splice(0); applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, player0: t2.P(1).playerId });
  check('an empty hand: still loses 2', t2.P(1).life === 38);
}

section("Planeswalker's Mirth: gain life equal to the revealed card's mana value");
{
  const txt = "Target opponent reveals a card at random from their hand. You gain life equal to that card's mana value.";
  const r = comp(txt, "Planeswalker's Mirth"); check('compiles', sup(txt, "Planeswalker's Mirth") && r.effects.map(e => e.kind).join() === 'b179A-reveal-random,life', JSON.stringify(r));
  for (const [mv, label] of [[5, 'a 5-drop in hand'], [0, 'a land (0)']]) {
    const t = base(); hd(t, 1).splice(0); mk(t, 1, 'hand', CRE('Only', 1, 1, mv)); const l0 = t.P(0).life;
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, player0: t.P(1).playerId });
    check(`${label}: I gain ${mv}, they lose nothing`, t.P(0).life === l0 + mv && t.P(1).life === 40, `${l0} -> ${t.P(0).life}`);
  }
  { // the card is picked at random among several: over many tries both values show up
    const seen = new Set();
    for (let i = 0; i < 30; i++) { const t = base(); hd(t, 1).splice(0); mk(t, 1, 'hand', CRE('Two', 1, 1, 2)); mk(t, 1, 'hand', CRE('Six', 1, 1, 6)); const l0 = t.P(0).life; applyEffects(t.game, PID(t), r.effects, { sourceId: null, player0: t.P(1).playerId }); seen.add(t.P(0).life - l0); }
    check('with a 2 and a 6 in hand, only 2 or 6 is ever gained, and both happen', [...seen].every(v => v === 2 || v === 6) && seen.size === 2, JSON.stringify([...seen]));
  }
  const t = base(); hd(t, 1).splice(0); const l0 = t.P(0).life; applyEffects(t.game, PID(t), r.effects, { sourceId: null, player0: t.P(1).playerId });
  check('an empty hand: no life', t.P(0).life === l0);
  const t2 = base(); const stale = 9; applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, player0: t2.P(1).playerId, __lastManaValue: stale }); hd(t2, 1).splice(0);
  const t3 = base(); hd(t3, 1).splice(0); const l3 = t3.P(0).life; applyEffects(t3.game, PID(t3), r.effects, { sourceId: null, player0: t3.P(1).playerId, __lastManaValue: stale });
  check('an earlier mana value never leaks into an empty reveal', t3.P(0).life === l3);
  const full = "{3}{W}: " + txt;
  check('the whole enchantment reads as automatic', analyzeDefinitionSupport(scryfallToDefinition(SC("Planeswalker's Mirth", 'Enchantment', full, { colors: ['W'], cmc: 3 }))).supported !== false);
}

section("Planeswalker's Scorn: target creature gets -X/-X, X = the revealed card's mana value");
{
  const txt = "Target opponent reveals a card at random from their hand. Target creature gets -X/-X until end of turn, where X is the revealed card's mana value.";
  const r = comp(txt, "Planeswalker's Scorn"); check('compiles: an opponent and a creature', sup(txt, "Planeswalker's Scorn") && r.requirements.map(q => q.kind).join() === 'player,target', JSON.stringify(r));
  const t = base(); hd(t, 1).splice(0); mk(t, 1, 'hand', CRE('Three', 1, 1, 3)); const big = mk(t, 1, 'battlefield', CRE('Big', 6, 6));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, player0: t.P(1).playerId, target0: big.instanceId });
  check('a 3-drop revealed: the 6/6 becomes 3/3', eff(t, big).p === 3 && eff(t, big).t === 3, JSON.stringify(eff(t, big)));
  const t2 = base(); hd(t2, 1).splice(0); const big2 = mk(t2, 1, 'battlefield', CRE('Big', 6, 6));
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, player0: t2.P(1).playerId, target0: big2.instanceId });
  check('an empty hand: -0/-0', eff(t2, big2).p === 6 && eff(t2, big2).t === 6);
  const t3 = base(); hd(t3, 1).splice(0); mk(t3, 1, 'hand', CRE('Two', 1, 1, 2)); const mine = mk(t3, 0, 'battlefield', CRE('Mine', 4, 4));
  applyEffects(t3.game, PID(t3), r.effects, { sourceId: null, player0: t3.P(1).playerId, target0: mine.instanceId });
  check('the target may be any creature (mine too): 4/4 -> 2/2', eff(t3, mine).p === 2 && eff(t3, mine).t === 2);
  const full = '{3}{B}: ' + txt + ' Activate only as a sorcery.';
  check('the whole enchantment reads as automatic', analyzeDefinitionSupport(scryfallToDefinition(SC("Planeswalker's Scorn", 'Enchantment', full, { colors: ['B'], cmc: 3 }))).supported !== false);
}

section('Extortion: look at their hand, choose up to two cards, they discard them');
{
  const txt = "Look at target player's hand and choose up to two cards from it. That player discards those cards.";
  const r = comp(txt, 'Extortion'); check('compiles: a player and a pick of up to two (min 0)', sup(txt, 'Extortion') && r.requirements.map(q => q.kind).join() === 'player,hand-pick' && r.requirements[1].min === 0 && r.requirements[1].max === 2, JSON.stringify(r));
  check('"up to three" and "one" are not confused with it', comp("Look at target player's hand and choose up to one card from it. That player discards those cards.", 'X').requirements[1]?.max === 1);
  const play = (pickIdx) => {
    const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
    const spell = mk(t, 0, 'hand', SC('Extortion', 'Sorcery', txt, { colors: ['G'], cost: '{G}', cmc: 1 })); t.give(0, 'Forest', 'battlefield');
    hd(t, 1).splice(0); const cards = ['A', 'B', 'C'].map(n => mk(t, 1, 'hand', SC('Card ' + n, 'Sorcery')));
    const out = { asked: [], cards, t };
    try {
      const res = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(0)); if (!res.ok) throw new Error('cast: ' + res.error);
      for (let i = 0; i < 10 && t.game.flow.op?.decision; i++) {
        const d = t.game.flow.op.decision; out.asked.push(`${d.kind}:${d.playerId === t.P(0).playerId ? 'me' : 'them'}`);
        t.answer(d.kind === 'choose-many' ? pickIdx.map(i => cards[i].instanceId) : (d.options.find(o => o.id === t.P(1).playerId) || d.options[0]).id);
      }
      t.passAll();
    } catch (e) { out.err = e.message.slice(0, 300); }
    return out;
  };
  const a = play([0, 2]);
  check('I was asked to choose (privately); they discard exactly those two; the third stays', !a.err && a.asked.every(x => /:me$/.test(x)) && inZone(a.t, 1, 'graveyard', a.cards[0]) && inZone(a.t, 1, 'graveyard', a.cards[2]) && inZone(a.t, 1, 'hand', a.cards[1]) && gy(a.t, 1).length === 2, JSON.stringify(a.asked) + (a.err || ''));
  const b = play([1]);
  check('choosing only one: only that one is discarded (up to two)', !b.err && inZone(b.t, 1, 'graveyard', b.cards[1]) && hd(b.t, 1).length === 2 && gy(b.t, 1).length === 1, JSON.stringify(b.asked) + (b.err || ''));
  const c0 = play([]);
  check('choosing none: nothing is discarded', !c0.err && hd(c0.t, 1).length === 3 && gy(c0.t, 1).length === 0, JSON.stringify(c0.asked) + (c0.err || ''));
}

section('Discordant Dirge: up to X cards, X = the verse counters on this enchantment');
{
  const txt = "Look at target opponent's hand and choose up to X cards from it, where X is the number of verse counters on this enchantment. That player discards those cards.";
  const r = comp(txt, 'Discordant Dirge'); check('compiles: an opponent and a counter-capped pick', sup(txt, 'Discordant Dirge') && r.requirements.map(q => q.kind).join() === 'player,b179A-hand-pick-counters', JSON.stringify(r));
  const DIRGE = `At the beginning of your upkeep, you may put a verse counter on this enchantment.\n{G}, Sacrifice this enchantment: ${txt}`;
  const play = (verses, pickN) => {
    const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
    const ench = mk(t, 0, 'battlefield', SC('Discordant Dirge', 'Enchantment', DIRGE, { colors: ['B'], cost: '{3}{B}{B}', cmc: 5 })); ench.counters = verses ? { verse: verses } : {};
    t.give(0, 'Forest', 'battlefield');
    hd(t, 1).splice(0); const cards = ['A', 'B', 'C', 'D'].map(n => mk(t, 1, 'hand', SC('Card ' + n, 'Sorcery')));
    const out = { asked: [], cards, t, ench };
    try {
      const ab = t.view(0).players[0].battlefield.find(c => c.id === ench.instanceId).abilities.find(a => /Sacrifice/.test(a.cost || a.text || '')); if (!ab) throw new Error('no ability');
      t.do(0, { type: 'activate', instanceId: ench.instanceId, abilityId: ab.id });
      for (let i = 0; i < 10 && t.game.flow.op?.decision; i++) {
        const d = t.game.flow.op.decision; out.asked.push(`${d.kind}:${d.max ?? ''}`);
        t.answer(d.kind === 'choose-many' ? cards.slice(0, Math.min(pickN, d.max ?? pickN)).map(c => c.instanceId) : (d.options.find(o => o.id === t.P(1).playerId) || d.options[0]).id);
      }
      t.passAll();
    } catch (e) { out.err = e.message.slice(0, 300); }
    return out;
  };
  const a = play(3, 4);
  check('3 verse counters: I may choose at most 3 (asked for up to 3), 3 are discarded, the Dirge is sacrificed', !a.err && a.asked.some(x => x === 'choose-many:3') && gy(a.t, 1).length === 3 && hd(a.t, 1).length === 1 && inZone(a.t, 0, 'graveyard', a.ench), JSON.stringify(a.asked) + (a.err || ''));
  const b = play(1, 4);
  check('1 verse counter: at most 1', !b.err && b.asked.some(x => x === 'choose-many:1') && gy(b.t, 1).length === 1, JSON.stringify(b.asked) + (b.err || ''));
  const z = play(0, 4);
  check('no counters: nothing to choose, nothing discarded', !z.err && gy(z.t, 1).length === 0 && hd(z.t, 1).length === 4 && !z.asked.some(x => /^choose-many/.test(x)), JSON.stringify(z.asked) + (z.err || ''));
  check('the whole enchantment reads as automatic', analyzeDefinitionSupport(scryfallToDefinition(SC('Discordant Dirge', 'Enchantment', DIRGE, { colors: ['B'], cmc: 5 }))).supported !== false, JSON.stringify(analyzeDefinitionSupport(scryfallToDefinition(SC('Discordant Dirge', 'Enchantment', DIRGE, { colors: ['B'], cmc: 5 })))));
}

section('Sadistic Augermage: each player puts a card from their hand on top of their library');
{
  const txt = 'Each player puts a card from their hand on top of their library.';
  const r = comp(txt, 'Sadistic Augermage'); check('compiles', sup(txt, 'Sadistic Augermage') && r.effects[0].kind === 'b179A-put-top' && r.effects[0].who === 'each', JSON.stringify(r));
  const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
  const aug = mk(t, 0, 'battlefield', SC('Sadistic Augermage', 'Creature — Human Wizard', 'When this creature dies, ' + txt.charAt(0).toLowerCase() + txt.slice(1), { colors: ['B'], p: 3, t: 2, cmc: 3 }));
  hd(t, 0).splice(0); hd(t, 1).splice(0);
  const mine = ['M1', 'M2'].map(n => mk(t, 0, 'hand', SC(n, 'Sorcery'))), theirs = ['T1', 'T2', 'T3'].map(n => mk(t, 1, 'hand', SC(n, 'Sorcery')));
  const myTop = t.P(0).deck.remainingLibrary[0], theirTop = t.P(1).deck.remainingLibrary[0];
  const asked = [];
  try {
    t.edit({ kind: 'move', instanceId: aug.instanceId, to: 'graveyard' });
    for (let i = 0; i < 12 && t.game.flow.op?.decision; i++) {
      const d = t.game.flow.op.decision; asked.push(`${d.kind}:${d.playerId === t.P(0).playerId ? 'me' : 'them'}`);
      t.answer(d.playerId === t.P(0).playerId ? mine[1].instanceId : theirs[2].instanceId);
    }
    t.passAll();
  } catch (e) { asked.push('ERR ' + e.message.slice(0, 200)); }
  const lib = i => t.P(i).deck.remainingLibrary;
  check('each player was asked privately for their own card', asked.some(x => /me$/.test(x)) && asked.some(x => /them$/.test(x)) && !asked.some(x => /ERR/.test(x)), JSON.stringify(asked));
  check('my chosen card is on top of my library, theirs on top of theirs', lib(0)[0] === mine[1] && lib(0)[1] === myTop && lib(1)[0] === theirs[2] && lib(1)[1] === theirTop, JSON.stringify(asked));
  check('everything else stays in hand', hd(t, 0).length === 1 && hd(t, 1).length === 2);
  { // one card in hand: no question; empty hand: nothing
    const t2 = base(); hd(t2, 0).splice(0); hd(t2, 1).splice(0); const one = mk(t2, 1, 'hand', SC('Solo', 'Sorcery'));
    applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, putTopB179A: { [t2.P(1).playerId]: one.instanceId } });
    check('a player with a picked card puts it on top; the one with an empty hand does nothing', t2.P(1).deck.remainingLibrary[0] === one && hd(t2, 1).length === 0 && hd(t2, 0).length === 0);
  }
  // the target forms: Chimney Imp style
  const t1 = comp('Target opponent puts a card from their hand on top of their library.', 'Chimney Imp');
  check('"target opponent puts a card …" asks only that opponent', t1.supported && t1.requirements.map(q => q.kind).join() === 'player,b179A-put-top' && t1.effects[0].who === 'target', JSON.stringify(t1));
}

section('Twinstrike: 2 damage to each of two target creatures; Hellbent: destroy them instead');
{
  const txt = 'Twinstrike deals 2 damage to each of two target creatures. Hellbent \u2014 Destroy those creatures instead if you have no cards in hand.';
  const r = comp(txt, 'Twinstrike'); check('compiles: two targets', sup(txt, 'Twinstrike') && r.requirements.length === 1 && r.requirements[0].kind === 'multi-target' && r.requirements[0].min === 2, JSON.stringify(r));
  const go = (handCards) => {
    const t = base(); hd(t, 0).splice(0); for (let i = 0; i < handCards; i++) mk(t, 0, 'hand', SC('Filler' + i, 'Sorcery'));
    const a = mk(t, 1, 'battlefield', CRE('Big A', 5, 5)), b = mk(t, 1, 'battlefield', CRE('Big B', 4, 4));
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, multi0: [a.instanceId, b.instanceId] });
    return { t, a, b };
  };
  const full = go(2);
  check('with cards in hand: 2 damage each, both survive', inZone(full.t, 1, 'battlefield', full.a) && inZone(full.t, 1, 'battlefield', full.b) && (full.a.damageMarked || 0) === 2 && (full.b.damageMarked || 0) === 2, `${full.a.damageMarked}/${full.b.damageMarked}`);
  const bent = go(0);
  check('hellbent: both are destroyed (no damage dealt instead)', inZone(bent.t, 1, 'graveyard', bent.a) && inZone(bent.t, 1, 'graveyard', bent.b), JSON.stringify(gy(bent.t, 1).map(c => c.name)));
  check('the whole card reads as automatic', analyzeDefinitionSupport(scryfallToDefinition(SC('Twinstrike', 'Instant', txt, { colors: ['B', 'R'], cost: '{3}{B}{R}', cmc: 5 }))).supported !== false);
}

section('Canopy Dragon: gains flying and loses trample until end of turn');
{
  const txt = 'This creature gains flying and loses trample until end of turn.';
  const r = comp(txt, 'Canopy Dragon'); check('compiles to a grant and a loss on the source', sup(txt, 'Canopy Dragon') && r.effects.length === 2 && r.effects[0].keyword === 'flying' && r.effects[0].enabled !== false && r.effects[1].keyword === 'trample' && r.effects[1].enabled === false, JSON.stringify(r));
  const t = base(); const d = mk(t, 0, 'battlefield', SC('Canopy Dragon', 'Creature — Dragon', 'Trample\n{1}{G}: ' + txt, { colors: ['G'], p: 5, t: 5, keywords: ['Trample'], cmc: 6 }));
  const defOf = c => t.game.cardDefinitions[c.definitionId];
  const before = [cardHasKeyword(d, defOf(d), 'flying', t.game), cardHasKeyword(d, defOf(d), 'trample', t.game)];
  applyEffects(t.game, PID(t), r.effects, { sourceId: d.instanceId });
  const after = [cardHasKeyword(d, defOf(d), 'flying', t.game), cardHasKeyword(d, defOf(d), 'trample', t.game)];
  check('before: trample only; after: flying and no trample', JSON.stringify(before) === '[false,true]' && JSON.stringify(after) === '[true,false]', JSON.stringify([before, after]));
}

section('Goblin Sappers: the creature can\'t be blocked; at end of combat destroy it and this creature');
{
  const txt = "Target creature you control can't be blocked this turn. Destroy it and this creature at end of combat.";
  const r = comp(txt, 'Goblin Sappers'); check('compiles: my creature, unblockable, a delayed destroy of both', sup(txt, 'Goblin Sappers') && r.effects.length === 2 && r.effects[1].kind === 'delay' && r.effects[1].effects.length === 2, JSON.stringify(r));
  const t = base(); const sap = mk(t, 0, 'battlefield', SC('Goblin Sappers', 'Creature — Goblin', '', { colors: ['R'], p: 1, t: 1 })), pal = mk(t, 0, 'battlefield', CRE('Pal', 3, 3)), other = mk(t, 1, 'battlefield', CRE('Other', 2, 2));
  applyEffects(t.game, PID(t), r.effects, { sourceId: sap.instanceId, target0: pal.instanceId });
  check('nothing is destroyed yet', inZone(t, 0, 'battlefield', sap) && inZone(t, 0, 'battlefield', pal));
  check('a delayed trigger is waiting', (t.game.delayedTriggers || []).length === 1);
  const rows = queueTriggers(t.game, { type: 'end-combat', playerId: PID(t) });
  check('end of combat fires it', rows.length === 1, String(rows.length));
  for (const row of rows) applyEffects(t.game, row.controllerId, row.compiled.effects, { sourceId: null });
  check('both the chosen creature and Goblin Sappers are destroyed', inZone(t, 0, 'graveyard', sap) && inZone(t, 0, 'graveyard', pal), JSON.stringify(gy(t, 0).map(c => c.name)));
  check('the other player\'s creature is never touched', inZone(t, 1, 'battlefield', other));
}

section('Kookus: if you don\'t control Keeper of Kookus, 3 damage to you and it attacks this turn if able');
{
  const txt = "If you don't control a creature named Keeper of Kookus, this creature deals 3 damage to you and attacks this turn if able.";
  const r = comp(txt, 'Kookus'); check('compiles', sup(txt, 'Kookus') && r.effects.length === 3 && r.effects[0].kind === 'condition' && r.effects[0].skip === 2 && r.effects[2].restriction === 'must-attack', JSON.stringify(r));
  const run = withKeeper => {
    const t = base(); const k = mk(t, 0, 'battlefield', SC('Kookus', 'Creature — Djinn', '', { colors: ['R'], p: 6, t: 6 }));
    if (withKeeper) mk(t, 0, 'battlefield', CRE('Keeper of Kookus', 4, 4));
    const l0 = t.P(0).life; applyEffects(t.game, PID(t), r.effects, { sourceId: k.instanceId });
    return { life: l0 - t.P(0).life, forced: (k.temporaryEffects || []).some(e => e.restriction === 'must-attack') };
  };
  const a = run(false), b = run(true);
  check('without the Keeper: 3 damage to me and it must attack', a.life === 3 && a.forced, JSON.stringify(a));
  check('with the Keeper: no damage and no forced attack', b.life === 0 && !b.forced, JSON.stringify(b));
}

section('Broken Visage: destroy target nonartifact attacking creature; a Spirit token copies its power and toughness');
{
  const txt = "Destroy target nonartifact attacking creature. It can't be regenerated. Create a black Spirit creature token. Its power is equal to that creature's power and its toughness is equal to that creature's toughness. Sacrifice the token at the beginning of the next end step.";
  const r = comp(txt, 'Broken Visage'); check('compiles: one attacking-creature target', sup(txt, 'Broken Visage') && r.requirements.length === 1 && r.requirements[0].kind === 'target' && r.effects[0].kind === 'b179A-visage', JSON.stringify(r));
  const t = base(); const vic = mk(t, 1, 'battlefield', CRE('Victim', 4, 6)); vic.counters = { '+1/+1': 1 };
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: vic.instanceId });
  const tok = bf(t, 0).find(c => c.token);
  check('the victim is destroyed', inZone(t, 1, 'graveyard', vic));
  check('I get a black Spirit token with power 5 and toughness 7 (the +1/+1 counter counts)', !!tok && /Spirit/.test(definitionFor(t.game, tok).typeLine) && eff(t, tok).p === 5 && eff(t, tok).t === 7, JSON.stringify(tok && eff(t, tok)));
  check('the token is sacrificed at the next end step', (t.game.delayedTriggers || []).length === 1);
  // negative: a target that is no longer there gives no token
  const t2 = base(); const v2 = mk(t2, 1, 'battlefield', CRE('Gone', 2, 2)); moveCard(t2.game, v2.instanceId, 'graveyard', {});
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, target0: v2.instanceId });
  check('a target that already left: no token', !bf(t2, 0).some(c => c.token));
}

done();
