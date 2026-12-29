// Phase 15 batch 51 (agent C): graveyard returns with a cost (Gigapede, Pyrewild Shaman), Woebringer Demon, "you choose … from it and exile that card"
// (Sin Collector, Appetite for Brains …), owner's top-or-bottom choice (Lost in Space …), any player may … (Argothian Wurm, Carrion Rats …),
// "target attacking <Type> gains …" (Accursed Horde …), "you may put a <type> card from your graveyard on top of your library" (Glowspore Shaman …).
//   node tests/node/b256.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { gatherB161C } from '../../src/engine/effects-b161C.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b256-def-${++uid}`;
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
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const exile = (t, i = 0) => t.P(i).deck.exile;
const util = { playerById: (g, id) => g.players.find(p => p.playerId === id), defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c, p, sub) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name, sub }) };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };

section('graveyard return: "if this card is in your graveyard, you may pay {3}. If you do, return this card to your hand" (Pyrewild Shaman)');
{
  const txt = 'If this card is in your graveyard, you may pay {3}. If you do, return this card to your hand.';
  const r = comp(txt, 'Pyrewild Shaman');
  check('compiles: zone check, may-pay, return from the graveyard', r.supported && r.effects.map(e => e.kind).join() === 'condition,may-pay,return-self-hand' && r.effects[2].fromGraveyard, JSON.stringify(r.effects));
  const t = base(); const c = mk(t, 0, 'graveyard', SC('Shaman', 'Creature — Goblin Shaman', '', { p: 2, t: 2 }));
  apply(t, r, { sourceId: c.instanceId, mayPaid: true });
  check('paid: it returns to hand', hand(t).includes(c) && !gy(t).includes(c));
  const t2 = base(); const c2 = mk(t2, 0, 'graveyard', SC('Shaman', 'Creature — Goblin Shaman', '', { p: 2, t: 2 }));
  apply(t2, r, { sourceId: c2.instanceId, mayPaid: false });
  check('not paid: it stays in the graveyard', gy(t2).includes(c2) && !hand(t2).includes(c2));
  const t3 = base(); const c3 = mk(t3, 0, 'battlefield', SC('Shaman', 'Creature — Goblin Shaman', '', { p: 2, t: 2 }));
  apply(t3, r, { sourceId: c3.instanceId, mayPaid: true });
  check('not in the graveyard (on the battlefield): nothing happens', bf(t3).includes(c3) && !hand(t3).includes(c3));
  check('pay 3 life version (Blood Operative) reads the same way', comp('If this card is in your graveyard, you may pay 3 life. If you do, return this card to your hand.').effects[1]?.lifeCost === 3);
  check('"with a creature card directly above it" (Death Spark) stays by hand', !comp('If this card is in your graveyard with a creature card directly above it, you may pay {1}. If you do, return this card to your hand.').supported);
  // the real trigger fires from the graveyard
  const t4 = base(); const sh = mk(t4, 0, 'graveyard', SC('Pyrewild Shaman', 'Creature — Goblin Shaman', 'Whenever one or more creatures you control deal combat damage to a player, if this card is in your graveyard, you may pay {3}. If you do, return this card to your hand.', { p: 2, t: 2 }));
  const atk = mk(t4, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  queueTriggers(t4.game, { type: 'combat-damage-player', sourceId: atk.instanceId, controllerId: t4.P(0).playerId, playerId: t4.P(1).playerId, amount: 2 });
  check('the trigger fires from the graveyard when my creature connects', pendingFor(t4, sh).length === 1);
}

section('Gigapede: discard a card, then return it from the graveyard');
{
  const r = comp('If this card is in your graveyard, you may discard a card. If you do, return this card to your hand.', 'Gigapede');
  check('compiles with an optional hand pick', r.supported && r.requirements[0].kind === 'hand-card' && r.effects.map(e => e.kind).join() === 'condition,b160C-hand-pick,return-self-hand', JSON.stringify(r));
  const t = base(); const c = mk(t, 0, 'graveyard', SC('Gigapede', 'Creature — Insect', '', { p: 6, t: 1 })), d = mk(t, 0, 'hand', SC('Spare', 'Land'));
  apply(t, r, { sourceId: c.instanceId, discB161C: d.instanceId });
  check('discarded the chosen card and Gigapede returned', gy(t).includes(d) && hand(t).includes(c) && !gy(t).includes(c));
  const t2 = base(); const c2 = mk(t2, 0, 'graveyard', SC('Gigapede', 'Creature — Insect', '', { p: 6, t: 1 })); mk(t2, 0, 'hand', SC('Spare', 'Land'));
  apply(t2, r, { sourceId: c2.instanceId, discB161C: null });
  check('declined: nothing discarded, Gigapede stays', gy(t2).includes(c2) && hand(t2).length === 1);
  const t3 = base(); const c3 = mk(t3, 0, 'graveyard', SC('Gigapede', 'Creature — Insect', '', { p: 6, t: 1 }));
  apply(t3, r, { sourceId: c3.instanceId, discB161C: null });
  check('empty hand: it cannot return', gy(t3).includes(c3));
  const t4 = base(); const g4 = mk(t4, 0, 'graveyard', SC('Gigapede', 'Creature — Insect', 'Shroud\nAt the beginning of your upkeep, if this card is in your graveyard, you may discard a card. If you do, return this card to your hand.', { p: 6, t: 1 }));
  queueTriggers(t4.game, { type: 'upkeep', playerId: t4.P(0).playerId, controllerId: t4.P(0).playerId });
  check('the upkeep trigger fires from the graveyard', pendingFor(t4, g4).length === 1);
}

section('Woebringer Demon: that player sacrifices a creature; if they can\'t, sacrifice the Demon');
{
  const r = comp("That player sacrifices a creature of their choice. If the player can't, sacrifice this creature.", 'Woebringer Demon');
  check('compiles', r.supported && r.effects[0].kind === 'b161C-sac-or-self' && r.effects[1].kind === 'sacrifice-many', JSON.stringify(r.effects));
  const t = base(); const dem = mk(t, 0, 'battlefield', SC('Woebringer Demon', 'Creature — Demon', '', { p: 6, t: 6 })); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  apply(t, r, { sourceId: dem.instanceId, eventPlayer: t.P(1).playerId, [r.requirements[0].bind]: [bear.instanceId] });
  check('they have a creature: it is sacrificed, the Demon stays', gy(t, 1).includes(bear) && bf(t).includes(dem), JSON.stringify([gy(t, 1).length, bf(t).length]));
  const t2 = base(); const dem2 = mk(t2, 0, 'battlefield', SC('Woebringer Demon', 'Creature — Demon', '', { p: 6, t: 6 }));
  apply(t2, r, { sourceId: dem2.instanceId, eventPlayer: t2.P(1).playerId, [r.requirements[0].bind]: [] });
  check('they have none: the Demon is sacrificed', gy(t2).includes(dem2) && !bf(t2).includes(dem2));
  const t3 = base(); const dem3 = mk(t3, 0, 'battlefield', SC('Woebringer Demon', 'Creature — Demon', '', { p: 6, t: 6 })); mk(t3, 1, 'battlefield', SC('Rock', 'Artifact'));
  apply(t3, r, { sourceId: dem3.instanceId, eventPlayer: t3.P(1).playerId, [r.requirements[0].bind]: [] });
  check('they have only a noncreature permanent: still can\'t, the Demon is sacrificed', gy(t3).includes(dem3));
  check('a different follow-up ("sacrifice a land") stays by hand', !comp("That player sacrifices a creature of their choice. If the player can't, sacrifice a land.").supported);
}

section('"You choose a <filter> card from it and exile that card" (Sin Collector, Thought-Knot Seer, Castigate, Lifebane Zombie, Appetite for Brains)');
{
  for (const [name, txt, filt] of [
    ['Sin Collector', 'Target opponent reveals their hand. You choose an instant or sorcery card from it and exile that card.', 'instant or sorcery'],
    ['Nimble Larcenist', 'Target opponent reveals their hand. You choose an artifact, instant, or sorcery card from it and exile that card.', 'artifact, instant, or sorcery'],
    ['Lifebane Zombie', 'Target opponent reveals their hand. You choose a green or white creature card from it and exile that card.', 'green or white creature'],
    ['Castigate', 'Target opponent reveals their hand. You choose a nonland card from it and exile that card.', 'nonland'],
    ['Aggressive Negotiations', 'Target opponent reveals their hand. You choose a nonland card from it and exile that card. Put a +1/+1 counter on up to one target creature you control.', 'nonland'],
  ]) {
    const r = comp(txt, name);
    const hp = r.requirements.find(q => q.kind === 'hand-pick');
    check(`${name}: compiles with the filter "${filt}", exile`, r.supported && hp?.filter === filt && r.effects[0].kind === 'hand-pick-move' && r.effects[0].to === 'exile' && !r.effects[0].untilLeaves, JSON.stringify(r));
  }
  const r = comp('Target opponent reveals their hand. You choose an instant or sorcery card from it and exile that card.', 'Sin Collector');
  const t = base(); const bolt = mk(t, 1, 'hand', SC('Bolt', 'Instant')), bear = mk(t, 1, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  apply(t, r, { player0: t.P(1).playerId, handPick0: [bolt.instanceId] });
  check('the chosen card is exiled, the rest of the hand stays', exile(t, 1).includes(bolt) && hand(t, 1).includes(bear) && hand(t, 1).length === 1);
  // the picker only offers cards that fit
  const asked = []; const ask = (key, f) => { const d = f(); asked.push(d); return [d.options.find(o => !o.disabled)?.id]; };
  const t2 = base(); mk(t2, 1, 'hand', SC('Bolt', 'Instant')); mk(t2, 1, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t2, 1, 'hand', SC('Forest', 'Basic Land — Forest'));
  const q = comp('Target opponent reveals their hand. You choose a nonland card from it and exile that card.').requirements[1];
  gatherB161C(t2.game, { player: t2.P(0) }, q, {}, ask, 'k', 'T', {}, util);   // (not our kind: returns false; the catalog's hand-pick gather is covered by older suites)
  const ra = comp('Target opponent reveals their hand. You choose a card from it with mana value 4 or greater and exile that card.', 'Appetite for Brains');
  const hpf = ra.requirements.find(x => x.kind === 'hand-pick')?.filter;
  const d4 = scryfallToDefinition(SC('Big', 'Creature — Ogre', '', { p: 4, t: 4, cmc: 4 })), d2 = scryfallToDefinition(SC('Small', 'Creature — Ogre', '', { p: 1, t: 1, cmc: 2 }));
  check('Appetite for Brains: the mana value limit decides which cards can be picked', ra.supported && cardFitsWords(d4, hpf) && !cardFitsWords(d2, hpf), JSON.stringify(hpf));
  check('"exile that card until this leaves" (Brain Maggot style) is not touched by this reader', comp('Target opponent reveals their hand. You choose a nonland card from it. Exile that card until this creature leaves the battlefield.').effects[0]?.untilLeaves === true);
}

section('owner puts it on the top or bottom (Lost in Space, Unlucky Drop, Run Out of Town, Guidance Failure)');
{
  const r = comp("Target artifact or creature's owner puts it on their choice of the top or bottom of their library. Surveil 1.", 'Lost in Space');
  check('compiles: target, owner choice, then surveil', r.supported && r.effects.map(e => e.kind).join() === 'b161C-owner-library,surveil' && r.requirements.map(q => q.kind).join() === 'target,b161C-owner-top-bottom,surveil', JSON.stringify(r));
  const t = base(); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  apply(t, r, { target0: bear.instanceId, tbB161C: 'top', surveil0: { top: [lib(t, 0)[0].instanceId], graveyard: [] } });
  check('top: it is the top card of its OWNER\'s library', lib(t, 1)[0] === bear && !bf(t, 1).includes(bear), String(lib(t, 1)[0]?.instanceId));
  const t2 = base(); const bear2 = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  apply(t2, comp("Target artifact or creature's owner puts it on their choice of the top or bottom of their library."), { target0: bear2.instanceId, tbB161C: 'bottom' });
  check('bottom: it is the last card', lib(t2, 1).at(-1) === bear2);
  // a stolen creature goes to its owner's library, the owner chooses
  const t3 = base(); const stolen = mk(t3, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); stolen.ownerId = t3.P(1).playerId; stolen.controllerId = t3.P(0).playerId;
  t3.P(1).deck.battlefield.splice(t3.P(1).deck.battlefield.indexOf(stolen), 1); t3.P(0).deck.battlefield.push(stolen);
  const asked = []; const ask = (key, f) => { const d = f(); asked.push(d); return 'top'; };
  const b3 = { target0: stolen.instanceId };
  const rq = comp("The owner of target nonland permanent puts it on their choice of the top or bottom of their library.").requirements[1];
  gatherB161C(t3.game, { player: t3.P(0), sourceName: 'Run Out of Town' }, rq, b3, ask, 'k', 'T', { source: 'x' }, util);
  check('the OWNER (not the caster) is asked', asked[0]?.playerId === t3.P(1).playerId && b3.tbB161C === 'top', JSON.stringify(asked[0]));
  // a token just disappears
  const t4 = base(); const tok = mk(t4, 1, 'battlefield', SC('Token', 'Creature — Goblin', '', { p: 1, t: 1 })); tok.token = true;
  apply(t4, comp("Target artifact or creature's owner puts it on their choice of the top or bottom of their library."), { target0: tok.instanceId, tbB161C: 'top' });
  check('a token put into a library ceases to exist', !bf(t4, 1).includes(tok) && !lib(t4, 1).includes(tok));
  check('"target spell or creature" (Swat Away) is read since batch 77 (b335); the Subtlety wording since batch 71 (b318)', comp("The owner of target spell or creature puts it on their choice of the top or bottom of their library.").supported && comp("Choose up to one target creature spell or planeswalker spell. Its owner puts it on their choice of the top or bottom of their library.").supported);
  check('Guidance Failure wording reads (creature or Spacecraft)', comp("Target creature or Spacecraft's owner puts it on their choice of the top or bottom of their library.").supported);
}

section('any player may … (Argothian Wurm, Shivan Wumpus, Prowling Pangolin, Carrion Rats, Carrion Wurm)');
{
  const rw = comp('Any player may sacrifice a land of their choice. If a player does, put this creature on top of its owner\'s library.', 'Argothian Wurm');
  check('Wurm compiles', rw.supported && rw.effects[0].kind === 'b161C-any-player' && rw.effects[1].kind === 'b161C-self-top' && rw.requirements[0].how === 'sacrifice' && rw.requirements[0].n === 1 && rw.requirements[0].type === 'land', JSON.stringify(rw));
  const t = base(); const wurm = mk(t, 0, 'battlefield', SC('Argothian Wurm', 'Creature — Wurm', '', { p: 6, t: 6 })); const land = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island'));
  apply(t, rw, { sourceId: wurm.instanceId, anyB161C: { playerId: t.P(1).playerId, how: 'sacrifice', ids: [land.instanceId] } });
  check('an opponent sacrificed their land: the Wurm goes on top of ITS OWNER\'s library', gy(t, 1).includes(land) && lib(t, 0)[0] === wurm && !bf(t).includes(wurm));
  const t2 = base(); const wurm2 = mk(t2, 0, 'battlefield', SC('Argothian Wurm', 'Creature — Wurm', '', { p: 6, t: 6 })); const land2 = mk(t2, 1, 'battlefield', SC('Island', 'Basic Land — Island'));
  apply(t2, rw, { sourceId: wurm2.instanceId, anyB161C: null });
  check('nobody did: the Wurm stays and the land is kept', bf(t2).includes(wurm2) && bf(t2, 1).includes(land2), JSON.stringify([bf(t2).includes(wurm2), bf(t2, 1).includes(land2), lib(t2)[0] === wurm2]));
  const rp = comp('Any player may sacrifice two creatures of their choice. If a player does, sacrifice this creature.', 'Prowling Pangolin');
  const t3 = base(); const pang = mk(t3, 0, 'battlefield', SC('Pangolin', 'Creature — Pangolin', '', { p: 6, t: 5 })); const a = mk(t3, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t3, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 }));
  apply(t3, rp, { sourceId: pang.instanceId, anyB161C: { playerId: t3.P(1).playerId, how: 'sacrifice', ids: [a.instanceId, b.instanceId] } });
  check('Pangolin: two creatures sacrificed, the Pangolin sacrificed', gy(t3, 1).length === 2 && gy(t3).includes(pang));
  const rc = comp('Any player may exile three cards from their graveyard. If a player does, this creature assigns no combat damage this turn.', 'Carrion Wurm');
  check('Carrion Wurm compiles (exile 3 from a graveyard)', rc.supported && rc.requirements[0].how === 'exile' && rc.requirements[0].n === 3 && rc.effects[1].kind === 'no-combat-damage', JSON.stringify(rc));
  const t4 = base(); const cw = mk(t4, 0, 'battlefield', SC('Carrion Wurm', 'Creature — Zombie Wurm', '', { p: 6, t: 5 })); const g1 = mk(t4, 1, 'graveyard', SC('x1', 'Land')), g2 = mk(t4, 1, 'graveyard', SC('x2', 'Land')), g3 = mk(t4, 1, 'graveyard', SC('x3', 'Land'));
  apply(t4, rc, { sourceId: cw.instanceId, anyB161C: { playerId: t4.P(1).playerId, how: 'exile', ids: [g1.instanceId, g2.instanceId, g3.instanceId] } });
  check('three cards exiled from THEIR graveyard and the Wurm assigns no combat damage', exile(t4, 1).length === 3 && (cw.temporaryEffects || []).some(e => e.kind === 'no-combat-damage'), JSON.stringify(cw.temporaryEffects));
  // the question: asked of each player in turn order starting with the controller; a player who can't pay is not asked
  const asked = []; const ask = (key, f) => { const d = f(); asked.push(d); return d.options?.[0]?.id === 'do' && d.playerId === t.P(1).playerId ? 'do' : (d.options?.length === 1 ? d.options[0].id : d.options[0].id); };
  const t5 = base(3); const w5 = mk(t5, 0, 'battlefield', SC('Wurm', 'Creature — Wurm')); mk(t5, 1, 'battlefield', SC('Island', 'Basic Land — Island')); mk(t5, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  const b5 = { sourceId: w5.instanceId };
  const ask2 = (key, f) => { const d = f(); asked.push(d); if (d.options.some(o => o.id === 'do')) return d.playerId === t5.P(1).playerId ? 'do' : 'no'; return d.options[0].id; };
  gatherB161C(t5.game, { player: t5.P(0), sourceName: 'Argothian Wurm' }, rw.requirements[0], b5, ask2, 'k', 'T', { source: 'x' }, util);
  const who = asked.filter(d => d.options.some(o => o.id === 'do')).map(d => t5.game.players.findIndex(p => p.playerId === d.playerId));
  check('players with no land are not asked; asked in turn order until someone does', who.join() === '1' && b5.anyB161C?.playerId === t5.P(1).playerId && b5.anyB161C.ids.length === 1, JSON.stringify([who, b5.anyB161C]));
  check('"two lands OR 5 damage" (Worms of the Earth) stays by hand', !comp('Any player may sacrifice two lands of their choice or have this enchantment deal 5 damage to that player. If a player does either, destroy this enchantment.').supported);
}

section('"target attacking <Type> gains …" (Accursed Horde, Unraveling Mummy, Ogre Errant)');
{
  const r = comp('Target attacking Zombie gains indestructible until end of turn.', 'Accursed Horde');
  check('compiles with an attacking Zombie target', r.supported && r.requirements[0].scope === 'target zombie creature attacking' && r.effects[0].keyword === 'indestructible', JSON.stringify(r));
  const t = base(); const z1 = mk(t, 0, 'battlefield', SC('Zed', 'Creature — Zombie', '', { p: 2, t: 2 })), z2 = mk(t, 0, 'battlefield', SC('Zee', 'Creature — Zombie', '', { p: 2, t: 2 })), el = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 2, t: 2 }));
  t.game.combatState = { attackers: [{ instanceId: z1.instanceId }, { instanceId: el.instanceId }], blocks: {} };
  const ids = rq => candidatesFor(t.game, rq, t.P(0), null).map(x => x.id);
  const offered = ids(r.requirements[0]);
  check('Accursed Horde: only the ATTACKING Zombie is a legal target (not the other Zombie, not the attacking Elf)', offered.length === 1 && offered[0] === z1.instanceId, JSON.stringify(offered));
  t.game.combatState = { attackers: [], blocks: {} };
  check('outside combat there is no legal target', ids(r.requirements[0]).length === 0);
  { const t2 = base(); const k1 = mk(t2, 0, 'battlefield', SC('Ogre Errant', 'Creature — Ogre Knight', '', { p: 3, t: 3 })), k2 = mk(t2, 0, 'battlefield', SC('Sir Bob', 'Creature — Human Knight', '', { p: 2, t: 2 })), bear = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    t2.game.combatState = { attackers: [k1, k2, bear].map(c => ({ instanceId: c.instanceId })), blocks: {} };
    const rq = comp('Another target attacking Knight gains menace until end of turn.').requirements[0];
    const got = candidatesFor(t2.game, rq, t2.P(0), k1).map(x => x.id).filter(id => id !== k1.instanceId || false);
    check('Ogre Errant: the other attacking Knight (not the Bear)', got.includes(k2.instanceId) && !got.includes(bear.instanceId), JSON.stringify(got));
    const ids2 = candidatesFor(t2.game, { ...rq, notSource: true }, t2.P(0), k1).map(x => x.id);
    console.log('   (info) Ogre Errant offers', ids2.length, ids2.includes(k1.instanceId) ? 'including itself (excluded later by notSource)' : 'not itself'); }
  check('Mummy: both abilities read', comp('Target attacking Zombie gains lifelink until end of turn.').supported && comp('Target attacking Zombie gains deathtouch until end of turn.').supported);
  const ro = comp('Another target attacking Knight gains menace until end of turn.', 'Ogre Errant');
  check('Ogre Errant: another attacking Knight', ro.supported && ro.requirements[0].notSource && /knight creature attacking/.test(ro.requirements[0].scope), JSON.stringify(ro.requirements));
  check('a non-creature-type word stays by hand', !comp('Target attacking Foo gains menace until end of turn.').supported);
  check('"each equipped attacking creature gains" is not this reader', !/attacking$/.test(comp('Each attacking Zombie gains menace until end of turn.').requirements?.[0]?.scope || ''));
}

section('"you may put a <type> card from your graveyard on top of your library" (Glowspore Shaman, Sequestered Stash, Halo-Charged Skaab)');
{
  const r = comp('Mill three cards. You may put a land card from your graveyard on top of your library.', 'Glowspore Shaman');
  check('compiles: mill then a pick as it resolves', r.supported && r.effects.map(e => e.kind).join() === 'mill,b161C-gy-top' && r.requirements[0].kind === 'b161C-gy-pick' && r.requirements[0].plusMill === 3, JSON.stringify(r));
  const t = base(); const g = mk(t, 0, 'graveyard', SC('Old Land', 'Land'));
  apply(t, r, { gyTopB161C: g.instanceId });
  check('the picked land from the graveyard is on top of the library', lib(t)[0] === g && !gy(t).includes(g));
  // the pick may be one of the cards just milled
  const t2 = base(); const top1 = mk(t2, 0, 'library', SC('Top Land', 'Land')); lib(t2).splice(lib(t2).indexOf(top1), 1); lib(t2).unshift(top1);
  const asked = []; const ask = (key, f) => { const d = f(); asked.push(d); return d.options[0].id; };
  const b2 = {}; gatherB161C(t2.game, { player: t2.P(0) }, r.requirements[0], b2, ask, 'k', 'T', {}, util);
  check('a land among the top three cards (about to be milled) is offered', asked[0]?.options.some(o => o.id === top1.instanceId) && b2.gyTopB161C === top1.instanceId, JSON.stringify(asked[0]?.options));
  apply(t2, r, b2);
  check('…and after the mill it is back on top of the library', lib(t2)[0] === top1 && !gy(t2).includes(top1), String(lib(t2)[0]?.instanceId));
  const t3 = base(); mk(t3, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); for (let i = 0; i < 3; i++) { const o = SC('Rock', 'Artifact'); const c = mk(t3, 0, 'library', o); lib(t3).splice(lib(t3).indexOf(c), 1); lib(t3).unshift(c); }
  const b3 = {}; asked.length = 0; gatherB161C(t3.game, { player: t3.P(0) }, r.requirements[0], b3, ask, 'k', 'T', {}, util);
  check('no land to pick: no question', asked.length === 0 && b3.gyTopB161C === null);
  apply(t3, r, b3);
  const t4 = base(); const x = mk(t4, 0, 'graveyard', SC('Gone', 'Land'));
  apply(t4, r, { gyTopB161C: null });
  check('declined: the graveyard land stays', gy(t4).includes(x) && !lib(t4).includes(x));
  const rs = comp('Each player mills two cards. Then you may put an instant, sorcery, or battle card from your graveyard on top of your library.', 'Halo-Charged Skaab');
  check('Halo-Charged Skaab: each player mills, then an instant/sorcery/battle pick', rs.supported && rs.effects[0].scope === 'each-player' && rs.requirements[0].types.join() === 'instant,sorcery,battle', JSON.stringify(rs));
  check('Sequestered Stash reads (artifact)', comp('Mill five cards. Then you may put an artifact card from your graveyard on top of your library.').supported);
  check('"put target card … on top" (a real target) is not changed', comp('Put target instant or sorcery card from your graveyard on top of your library.').requirements[0].kind === 'graveyard-target');
}

section('real casts through the stack: Lost in Space (the owner is asked) and Argothian Wurm (any player may sacrifice a land)');
{
  const asked = [];
  const auto = pick => d => { asked.push(d); const open = (d.options || []).filter(o => !o.disabled); const p = pick(d, open); return p !== undefined ? p : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; };
  const settle = (t, answer) => { for (let g = 0; g < 40; g++) { t.passAll(); const d = t.decision(); if (!d) break; const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: answer(d) }, { playerId: d.playerId, isHost: false }); if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`); } };
  const t = base(); for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const spell = mk(t, 0, 'hand', SC('Lost in Space', 'Instant', "Target artifact or creature's owner puts it on their choice of the top or bottom of their library. Surveil 1.", { cost: '{3}{U}', colors: ['U'] }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(0));
  check('cast Lost in Space', r.ok, r.error);
  settle(t, auto((d, open) => d.playerId === t.P(1).playerId && open.some(o => o.id === 'top') ? 'top' : d.options?.some(o => o.id === bear.instanceId) ? bear.instanceId : undefined));
  const owner = asked.find(d => (d.options || []).some(o => o.id === 'top'));
  check('the creature\'s OWNER (the opponent) was asked top or bottom', owner && owner.playerId === t.P(1).playerId, JSON.stringify(owner?.playerId));
  check('the Bear is on top of its owner\'s library after the spell resolved', lib(t, 1)[0] === bear && !bf(t, 1).includes(bear), String(lib(t, 1)[0]?.instanceId));
}
{
  const asked = [];
  const settle = (t, answer) => { for (let g = 0; g < 40; g++) { t.passAll(); const d = t.decision(); if (!d) break; asked.push(d); const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: answer(d) }, { playerId: d.playerId, isHost: false }); if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`); } };
  const t = base(); for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  const land = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island'));
  const wurm = mk(t, 0, 'hand', SC('Argothian Wurm', 'Creature — Wurm', 'Trample\nWhen this creature enters, any player may sacrifice a land of their choice. If a player does, put this creature on top of its owner\'s library.', { cost: '{3}{G}', colors: ['G'], p: 6, t: 6 }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: wurm.instanceId }, t.as(0));
  check('cast Argothian Wurm', r.ok, r.error);
  settle(t, d => { const yes = (d.options || []).find(o => o.id === 'do'); return d.playerId === t.P(1).playerId && yes ? 'do' : yes ? 'no' : d.kind === 'confirm' ? true : (d.options || []).find(o => !o.disabled)?.id; });
  const q = asked.filter(d => (d.options || []).some(o => o.id === 'do'));
  check('each player with a land was asked (me first, then the opponent)', q.length === 2 && q[0].playerId === t.P(0).playerId && q[1].playerId === t.P(1).playerId, JSON.stringify(q.map(d => d.playerId)));
  check('the opponent sacrificed their Island and the Wurm went back on top of MY library', gy(t, 1).includes(land) && lib(t, 0)[0] === wurm && !bf(t).includes(wurm), `${gy(t, 1).length} ${lib(t, 0)[0] === wurm}`);
}

done();
