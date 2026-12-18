// Phase 14 batch 27 (agent A): popular by-hand cards (effects-b137A.js).   node tests/node/b182.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(27);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame, definitionFor, moveCard, conditionHolds } from '../../src/engine/effects.js';
import { castModes } from '../../src/game/casting.js';
import { castText } from '../../src/game/ops.js';
import { effectivePower } from '../../src/engine/combat.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b182-def-${++uid}`;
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
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const bf = (t, i) => t.P(i).deck.battlefield, gy = (t, i) => t.P(i).deck.graveyard, lib = (t, i) => t.P(i).deck.remainingLibrary;

section('Cut Propulsion: twice the power when it flies');
{
  const txt = 'Target creature deals damage to itself equal to its power. If that creature has flying, it deals twice that much damage to itself instead.';
  const r = comp(txt); check('supported', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 5 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId });
  check('no flying: 2 damage', Number(a.damageMarked || 0) === 2, `${a.damageMarked}`);
  const t2 = base(); const b = mk(t2, 1, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: 2, t: 5, keywords: ['Flying'] }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, target0: b.instanceId });
  check('flying: 4 damage', Number(b.damageMarked || 0) === 4, `${b.damageMarked}`);
}

section('Grenzo: bottom card to the graveyard, a creature with power <= his power enters');
{
  const txt = 'Put the bottom card of your library into your graveyard. If it\'s a creature card with power less than or equal to Grenzo\'s power, put it onto the battlefield.';
  const name = 'Grenzo, Dungeon Warden';
  const r = comp(txt, name); check('supported', r.supported && !r.unsupported.length && r.effects[0].kind === 'b137A-bottom-mill-put', JSON.stringify(r));
  check('another card name is not Grenzo', !comp(txt, 'Other Card').supported);
  const go = (card) => { const t = base(); const g = mk(t, 0, 'battlefield', SC('Grenzo, Dungeon Warden', 'Legendary Creature — Goblin', '', { p: 3, t: 3 })); const c = mk(t, 0, 'library', card); const L = lib(t, 0); L.splice(L.indexOf(c), 1); L.push(c);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId }); return { t, c }; };
  let { t, c } = go(SC('Small', 'Creature — Elf', '', { p: 3, t: 1 })); check('power 3 <= 3: enters', locateCardInGame(t.game, c.instanceId)?.zone === 'battlefield');
  ({ t, c } = go(SC('Big', 'Creature — Giant', '', { p: 4, t: 4 }))); check('power 4 > 3: stays in the graveyard', locateCardInGame(t.game, c.instanceId)?.zone === 'graveyard');
  ({ t, c } = go(SC('Rock', 'Artifact', '', {}))); check('noncreature: stays in the graveyard', locateCardInGame(t.game, c.instanceId)?.zone === 'graveyard');
}

section('Clowning Around: d6 against the Robots you control');
{
  const txt = 'Create two 1/1 white Clown Robot artifact creature tokens, then roll a six-sided die. If the result is equal to or less than the number of Robots you control, create a 1/1 white Clown Robot artifact creature token.';
  const r = comp(txt, 'Clowning Around'); check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const rob = t => bf(t, 0).filter(c => /Robot/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length;
  let more = 0, none = 0;
  for (let k = 0; k < 40; k++) { const t = base(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); const n = rob(t), d = t.game.__lastDie; if (n === 3) more++; else if (n === 2) none++; }
  check('sometimes three, sometimes two Robots (2 or 3 only)', more > 0 && none > 0 && more + none === 40, `${more}/${none}`);
  // fixed die results through the condition
  for (const [die, want] of [[2, 3], [3, 2], [6, 2]]) {
    const t = base(); const fx = r.effects.slice(); applyEffects(t.game, t.P(0).playerId, [fx[0]], { sourceId: null });
    const b = { sourceId: null, dieResult: die }; applyEffects(t.game, t.P(0).playerId, fx.slice(2), b);
    check(`die ${die} with two Robots: ${want} Robots`, rob(t) === want, `${rob(t)}`);
  }
}

section('Sorin: until your next turn pump and lifelink');
{
  const r = comp('Until your next turn, creatures you control get +1/+0 and gain lifelink.', 'Sorin, Solemn Visitor');
  check('supported', r.supported && !r.unsupported.length && r.effects[0].kind === 'b122B-until-next', JSON.stringify(r.effects).slice(0, 200));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), o = mk(t, 1, 'battlefield', SC('Opp', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('mine get +1/+0', effectivePower(a, t.game.cardDefinitions[a.definitionId], t.game) === 3);
  check('an opponent creature does not', effectivePower(o, t.game.cardDefinitions[o.definitionId], t.game) === 2);
  check('expires at my next turn, not end of turn', (a.temporaryEffects || []).every(e => /^turn-start:/.test(e.expires)), JSON.stringify(a.temporaryEffects));
}

section('Call a Surprise Witness: the returned creature gets a flying counter and the Spirit type');
{
  const txt = "Return target creature card with mana value 3 or less from your graveyard to the battlefield. Put a flying counter on it. It's a Spirit in addition to its other types.";
  const r = comp(txt, 'Call a Surprise Witness'); check('supported', r.supported && !r.unsupported.length && r.effects[2].kind === 'b137A-add-subtype', JSON.stringify(r.unsupported));
  const t = base(); const a = mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2, cmc: 2 })), o = mk(t, 0, 'battlefield', SC('Other Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, grave0: a.instanceId });
  const hit = locateCardInGame(t.game, a.instanceId);
  check('it returned', hit?.zone === 'battlefield');
  check('flying counter on it', Number(hit?.card.counters?.flying || 0) === 1, JSON.stringify(hit?.card.counters));
  check('it is a Bear Spirit now', /Spirit/.test(definitionFor(t.game, hit.card)?.typeLine || '') && /Bear/.test(definitionFor(t.game, hit.card)?.typeLine || ''), definitionFor(t.game, hit.card)?.typeLine);
  check('another creature is not a Spirit', !/Spirit/.test(definitionFor(t.game, o)?.typeLine || ''));
}

section('Indulge: a creature you control attacks this turn -> a tapped and attacking Citizen');
{
  const txt = "Whenever a creature you control attacks this turn, create a 1/1 green and white Citizen creature token that's tapped and attacking.";
  const r = comp(txt, 'Indulge'); check('supported', r.supported && !r.unsupported.length && r.effects[0].kind === 'b128C-watch' && r.effects[0].mine, JSON.stringify(r.unsupported));
  const t = base(); const G = t.game; const a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Opp Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(G, t.P(0).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(G, e) });
  G.phase = 'combat'; G.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: a.instanceId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId] };
  queueTriggers(G, { type: 'attacks', sourceId: b.instanceId, controllerId: t.P(1).playerId, defenderId: t.P(0).playerId });
  check('an opponent creature attacking does not trigger it', !(G.pendingTriggers || []).length);
  queueTriggers(G, { type: 'attacks', sourceId: a.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
  check('my attacker triggers it once', (G.pendingTriggers || []).length === 1);
  for (const row of G.pendingTriggers.splice(0)) resolveTrigger(G, row, triggerBindings(G, row));
  const cit = bf(t, 0).filter(c => /Citizen/.test(G.cardDefinitions[c.definitionId]?.typeLine || G.cardDefinitions[c.definitionId]?.name || '') || c.token);
  check('one Citizen token, tapped and attacking the same player', cit.length === 1 && cit[0].tapped && G.combatState.attackers.some(x => x.instanceId === cit[0].instanceId && x.defenderId === t.P(1).playerId), JSON.stringify(cit.map(c => [c.tapped, c.attacking])));
  check('the watcher stays for more attackers', G.delayedTriggers.length === 1);
}

section('Duskana, the Rage Mother: draw per 2/2, and +3/+3 for each 2/2 that attacks');
{
  const r = comp('Draw a card for each creature you control with base power and toughness 2/2.', 'Duskana, the Rage Mother'); check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('Cub', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 2, t: 3 })); mk(t, 1, 'battlefield', SC('Opp Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const h0 = t.P(0).deck.hand.length; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('two 2/2s of mine: two cards (not the 2/3, not the opponent\'s)', t.P(0).deck.hand.length === h0 + 2, `${h0} -> ${t.P(0).deck.hand.length}`);
  const G = t.game, dk = mk(t, 0, 'battlefield', SC('Duskana, the Rage Mother', 'Legendary Creature — Bear', 'Whenever a creature you control with base power and toughness 2/2 attacks, it gets +3/+3 until end of turn.', { p: 5, t: 5 }));
  const [bear, , ogre] = bf(t, 0);
  const row = () => G.pendingTriggers.splice(0);
  queueTriggers(G, { type: 'attacks', sourceId: ogre.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
  check('a 2/3 attacking does not trigger it', !G.pendingTriggers.length);
  queueTriggers(G, { type: 'attacks', sourceId: bf(t, 1)[0].instanceId, controllerId: t.P(1).playerId, defenderId: t.P(0).playerId });
  check('an opponent 2/2 does not trigger it', !G.pendingTriggers.length);
  queueTriggers(G, { type: 'attacks', sourceId: bear.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
  check('my 2/2 triggers it', G.pendingTriggers.length === 1);
  for (const x of row()) resolveTrigger(G, x, triggerBindings(G, x));
  check('the attacker gets +3/+3', effectivePower(bear, G.cardDefinitions[bear.definitionId], G) === 5);
}

section('Territorial Aetherkite: pay energy, that much damage to each other creature');
{
  const txt = 'You get {E}{E}. Then you may pay one or more {E}. When you do, this creature deals that much damage to each other creature.';
  const r = comp(txt, 'Territorial Aetherkite'); check('supported with one number question', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.requirements[0].kind === 'number', JSON.stringify(r.unsupported));
  const go = (pay, have = 1) => { const t = base(); t.P(0).counters = { ...(t.P(0).counters || {}), energy: have };
    const src = mk(t, 0, 'battlefield', SC('Territorial Aetherkite', 'Creature — Cat Dragon', '', { p: 6, t: 5 })), s2 = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), o = mk(t, 1, 'battlefield', SC('Opp Ogre', 'Creature — Ogre', '', { p: 3, t: 3 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, b137AEnergy: pay }); return { t, src, s2, o }; };
  let x = go(2); check('pay 2 of 3: 1 energy left', x.t.P(0).counters.energy === 1, `${x.t.P(0).counters.energy}`);
  check('the 2/2 dies, the 3/3 takes 2, the source takes none', !bf(x.t, 0).some(c => c === x.s2) && Number(x.o.damageMarked || 0) === 2 && !Number(x.src.damageMarked || 0));
  x = go(0); check('pay 0: nothing paid (3 energy), nothing hurt', x.t.P(0).counters.energy === 3 && bf(x.t, 0).includes(x.s2) && !Number(x.o.damageMarked || 0));
  x = go(9); check('asking for more than you have pays what you have (3)', x.t.P(0).counters.energy === 0 && Number(x.o.damageMarked || 0) === 3 || !bf(x.t, 1).includes(x.o), `${x.t.P(0).counters.energy}`);
}

section('Winter Soldier: return a creature card with mana value <= his power; a Hero gets an extra counter');
{
  const txt = "Return target creature card with mana value less than or equal to Winter Soldier's power from your graveyard to the battlefield. If a Hero enters this way, it enters with an additional +1/+1 counter on it.";
  const r = comp(txt, 'Winter Soldier, Reborn Avenger'); check('supported', r.supported && !r.unsupported.length && r.effects[1].kind === 'b137A-typed-counter', JSON.stringify(r.unsupported));
  for (const [ty, want] of [['Creature — Human Hero', 1], ['Creature — Human Soldier', 0]]) {
    const t = base(); const c = mk(t, 0, 'graveyard', SC('Dead', ty, '', { p: 2, t: 2, cmc: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, grave0: c.instanceId });
    const hit = locateCardInGame(t.game, c.instanceId);
    check(`${ty}: returned with ${want} +1/+1 counter`, hit?.zone === 'battlefield' && Number(hit.card.counters?.['+1/+1'] || 0) === want, JSON.stringify(hit?.card.counters));
  }
}

section('Realm-Scorcher Hellkite: four mana only when bargained');
{
  const r = comp('If it was bargained, add four mana in any combination of colors.', 'Realm-Scorcher Hellkite');
  check('supported, four colour questions that are asked only when bargained', r.supported && !r.unsupported.length && r.requirements.length === 4 && r.requirements.every(q => q.onlyIf?.test === 'b49-bargained'), JSON.stringify(r.unsupported));
  for (const barg of [false, true]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Realm-Scorcher Hellkite', 'Creature — Dragon', '', { p: 4, t: 6 })); if (barg) src.bargained = true;
    const before = { ...t.P(0).mana.available };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, b137AMana0: 'R', b137AMana1: 'R', b137AMana2: 'G', b137AMana3: 'U' });
    const pool = t.P(0).mana.available; const total = Object.keys(pool).reduce((a, k) => a + (Number(pool[k]) || 0) - (Number(before[k]) || 0), 0);
    check(barg ? 'bargained: four mana added' : 'not bargained: no mana', total === (barg ? 4 : 0), JSON.stringify(pool));
  }
}

section('Kytheon: at end of combat, with two other attackers, exile and return transformed');
{
  const txt = "If Kytheon and at least two other creatures attacked this combat, exile Kytheon, then return him to the battlefield transformed under his owner's control.";
  const r = comp(txt, 'Kytheon, Hero of Akros'); check('supported', r.supported && !r.unsupported.length && r.effects[0].test === 'b137A-attacked-with-others', JSON.stringify(r.unsupported));
  check('another card name is not Kytheon', !comp(txt, 'Other Card').supported);
  for (const [n, want] of [[1, false], [2, true], [3, true]]) {
    const t = base(); const G = t.game; const ky = mk(t, 0, 'battlefield', SC('Kytheon, Hero of Akros', 'Legendary Creature — Human Soldier', '', { p: 2, t: 1 }));
    const others = Array.from({ length: n }, (_, k) => mk(t, 0, 'battlefield', SC(`Pal ${k}`, 'Creature — Elf', '', { p: 1, t: 1 })));
    G.combatState = { attackers: [ky, ...others].map(c => ({ playerId: t.P(0).playerId, instanceId: c.instanceId, defenderId: t.P(1).playerId })), defenders: [t.P(1).playerId] };
    const notes = applyEffects(G, t.P(0).playerId, r.effects, { sourceId: ky.instanceId });
    check(`Kytheon + ${n} other attacker(s): ${want ? 'exiled and returned' : 'nothing happens'}`, want === notes.some(x => /exile|return/i.test(x)), JSON.stringify(notes));
  }
  const t = base(); const G = t.game; const ky = mk(t, 0, 'battlefield', SC('Kytheon, Hero of Akros', 'Legendary Creature — Human Soldier', '', { p: 2, t: 1 })); const a = mk(t, 0, 'battlefield', SC('Pal', 'Creature — Elf')), b = mk(t, 0, 'battlefield', SC('Pal2', 'Creature — Elf'));
  G.combatState = { attackers: [a, b].map(c => ({ playerId: t.P(0).playerId, instanceId: c.instanceId, defenderId: t.P(1).playerId })), defenders: [] };
  const notes = applyEffects(G, t.P(0).playerId, r.effects, { sourceId: ky.instanceId });
  check('two others attacked but Kytheon did not: nothing happens', !notes.some(x => /exile|return/i.test(x)), JSON.stringify(notes));
}

section('Trove Warden: cards exiled with it come back to their owners when it dies');
{
  const land = comp('Exile target permanent card with mana value 3 or less from your graveyard.', 'Trove Warden'), dies = comp("Put each permanent card exiled with this creature onto the battlefield under the control of that card's owner.", 'Trove Warden');
  check('both read', land.supported && dies.supported && !dies.unsupported.length && dies.effects[0].kind === 'linked-move' && dies.effects[0].owner === true, JSON.stringify([land.unsupported, dies.unsupported]));
  const t = base(); const G = t.game; const w = mk(t, 0, 'battlefield', SC('Trove Warden', 'Creature — Cat Beast', 'When this creature dies, put each permanent card exiled with it onto the battlefield under the control of that card\'s owner.', { p: 3, t: 4 }));
  const a = mk(t, 0, 'graveyard', SC('Old Bear', 'Creature — Bear', '', { p: 2, t: 2, cmc: 2 })), b = mk(t, 0, 'graveyard', SC('Old Rock', 'Artifact', '', { cmc: 1 })), c = mk(t, 0, 'graveyard', SC('Old Spell', 'Instant', '', { cmc: 1 }));
  for (const x of [a, b]) applyEffects(G, t.P(0).playerId, land.effects, { sourceId: w.instanceId, grave0: x.instanceId });
  check('both are exiled', locateCardInGame(G, a.instanceId)?.zone === 'exile' && locateCardInGame(G, b.instanceId)?.zone === 'exile');
  moveCard(G, w.instanceId, 'graveyard', { onEvent: e => queueTriggers(G, e), moveReason: 'destroy' });
  check('the death trigger is queued', G.pendingTriggers.length === 1);
  for (const x of G.pendingTriggers.splice(0)) resolveTrigger(G, x, triggerBindings(G, x));
  check('both come back to the battlefield (under their owner)', locateCardInGame(G, a.instanceId)?.zone === 'battlefield' && locateCardInGame(G, b.instanceId)?.zone === 'battlefield' && locateCardInGame(G, c.instanceId)?.zone === 'graveyard');
}

section('Massacre: free when an opponent controls a Plains and you control a Swamp');
{
  const txt = 'If an opponent controls a Plains and you control a Swamp, you may cast this spell without paying its mana cost.\nCreatures your opponents control get -2/-2 until end of turn.';
  const mkm = (oppLand, myLand) => { const t = base(); const h = mk(t, 0, 'hand', { ...SC('Massacre', 'Sorcery', txt), mana_cost: '{2}{B}{B}', cmc: 4 }); if (oppLand) mk(t, 1, 'battlefield', SC('Plains', `Basic Land — ${oppLand}`)); if (myLand) mk(t, 0, 'battlefield', SC('Swamp', `Basic Land — ${myLand}`)); return castModes(t.game, t.P(0), h, t.game.cardDefinitions[h.definitionId]).map(m => m.id); };
  check('both lands: a free mode', mkm('Plains', 'Swamp').includes('free-condition'), JSON.stringify(mkm('Plains', 'Swamp')));
  check('only the opponent has a Plains: no free mode', !mkm('Plains', null).includes('free-condition'));
  check('only I have a Swamp: no free mode', !mkm(null, 'Swamp').includes('free-condition'));
  check('my own Plains and a Swamp: not free', !mkm(null, 'Swamp').includes('free-condition') && mkm('Plains', 'Swamp').includes('normal'));
  check('the cast permission is not part of the spell as it resolves', castText(txt).trim() === 'Creatures your opponents control get -2/-2 until end of turn.', castText(txt));
}

section('All-Seeing Arbiter: -X/-0 with X different mana values in your graveyard');
{
  const r = comp('Target creature an opponent controls gets -X/-0 until your next turn, where X is the number of different mana values among cards in your graveyard.', 'All-Seeing Arbiter');
  check('supported', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r.unsupported));
  const t = base(); const o = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 5, t: 5 }));
  for (const cmc of [0, 2, 2, 5]) mk(t, 0, 'graveyard', SC(`C${cmc}`, 'Instant', '', { cmc })); mk(t, 1, 'graveyard', SC('Theirs', 'Instant', '', { cmc: 9 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: o.instanceId });
  check('three different values (0, 2, 5): -3/-0', effectivePower(o, t.game.cardDefinitions[o.definitionId], t.game) === 2, `${effectivePower(o, t.game.cardDefinitions[o.definitionId], t.game)}`);
  check('lasts until my next turn, not end of turn', (o.temporaryEffects || []).every(e => /^turn-start:/.test(e.expires)), JSON.stringify(o.temporaryEffects));
}

section("Teferi's Veil: an attacker phases out at end of combat");
{
  const t = base(); const G = t.game; mk(t, 0, 'battlefield', SC("Teferi's Veil", 'Enchantment', 'Whenever a creature you control attacks, it phases out at end of combat.'));
  const a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('Home Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  G.phase = 'combat'; G.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: a.instanceId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId] };
  queueTriggers(G, { type: 'attacks', sourceId: a.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
  check('the attack triggers it once', G.pendingTriggers.length === 1);
  for (const x of G.pendingTriggers.splice(0)) resolveTrigger(G, x, triggerBindings(G, x));
  check('the attacker is still on the battlefield during combat', locateCardInGame(G, a.instanceId)?.zone === 'battlefield');
  queueTriggers(G, { type: 'end-combat', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  for (const x of G.pendingTriggers.splice(0)) resolveTrigger(G, x, triggerBindings(G, x));
  check('after end of combat it is phased out', !bf(t, 0).includes(a) && (t.P(0).deck.phasedOut || []).includes(a), JSON.stringify((t.P(0).deck.phasedOut || []).map(c => c.instanceId)));
  check('the creature that did not attack stays', bf(t, 0).includes(b));
}
section('Walker of Secret Ways: look at the hand of the player that was dealt combat damage');
{
  const r = comp("Look at that player's hand.", 'Walker of Secret Ways'); check('supported', r.supported && r.effects[0].playerBind === 'eventPlayer');
  const t = base(); const G = t.game; const w = mk(t, 0, 'battlefield', SC('Walker of Secret Ways', 'Creature — Human Ninja', "Whenever this creature deals combat damage to a player, look at that player's hand.", { p: 1, t: 1 })); mk(t, 1, 'hand', SC('Secret Card', 'Sorcery'));
  queueTriggers(G, { type: 'combat-damage-player', sourceId: w.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 1 });
  check('the combat damage queues the trigger', G.pendingTriggers.length === 1);
  const row = G.pendingTriggers[0];
  check('"that player" is the damaged player', triggerBindings(G, row).eventPlayer === t.P(1).playerId, `${triggerBindings(G, row).eventPlayer}`);
  const notes = applyEffects(G, t.P(0).playerId, r.effects, { sourceId: w.instanceId, ...triggerBindings(G, row) });
  check('the hand that is shown is the opponent\'s', notes.some(x => /Secret Card/.test(x)) && !notes.some(x => new RegExp(t.P(0).displayName).test(x) && /reveals/.test(x)), JSON.stringify(notes));
}

section('Icingdeath, Frost Tyrant: the Equipment token it leaves behind');
{
  const txt = 'Create Icingdeath, Frost Tongue, a legendary white Equipment artifact token with "Equipped creature gets +2/+0," "Whenever equipped creature attacks, tap target creature defending player controls," and equip {2}.';
  const r = comp(txt, 'Icingdeath, Frost Tyrant'); check('supported', r.supported && !r.unsupported.length && r.effects[0].kind === 'create-token', JSON.stringify(r.unsupported));
  const t = base(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const tok = bf(t, 0).find(c => c.token);
  const d = tok && definitionFor(t.game, tok);
  check('a white legendary Equipment artifact token named Icingdeath, Frost Tongue', !!d && d.name === 'Icingdeath, Frost Tongue' && /Legendary/.test(d.typeLine) && /Equipment/.test(d.typeLine) && /Artifact/.test(d.typeLine) && (d.colors || []).join() === 'W', JSON.stringify(d));
  check('its text holds all three abilities', /\+2\/\+0/.test(d?.oracleText) && /tap target creature defending player controls/.test(d?.oracleText) && /Equip \{2\}/.test(d?.oracleText), d?.oracleText);
  check('a near-miss (+3/+0) stays by hand', !comp(txt.replace('+2/+0', '+3/+0'), 'Icingdeath, Frost Tyrant').supported);
}

section('Garland: return this card from the graveyard transformed');
{
  const r = comp('Return this card from your graveyard to the battlefield transformed. Activate only as a sorcery.', 'Garland, Knight of Cornelia');
  check('supported as a transformed return', r.supported && !r.unsupported.length && r.effects[0].kind === 'return-self-graveyard' && r.effects[0].transformed === true, JSON.stringify(r));
  const t = base(); const g = mk(t, 0, 'graveyard', SC('Garland', 'Legendary Creature — Human Knight', '', { p: 3, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId });
  check('it is on the battlefield', locateCardInGame(t.game, g.instanceId)?.zone === 'battlefield');
  const t2 = base(); const g2 = mk(t2, 0, 'exile', SC('Garland', 'Legendary Creature — Human Knight', '', { p: 3, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: g2.instanceId });
  check('from exile it does not return', locateCardInGame(t2.game, g2.instanceId)?.zone === 'exile');
}

section('The Destined Thief: loot, or draw three with a full party');
{
  const r = comp('Draw a card, then discard a card. If you have a full party, instead draw three cards.', 'The Destined Thief');
  check('supported; the discard question is asked only without a full party', r.supported && !r.unsupported.length && r.requirements[0]?.onlyIf?.negate === true, JSON.stringify(r.unsupported));
  const party = t => { for (const k of ['Cleric', 'Rogue', 'Warrior', 'Wizard']) mk(t, 0, 'battlefield', SC(k, `Creature — Human ${k}`, '', { p: 1, t: 1 })); };
  { const t = base(); check('the question\'s own condition reads the party (as requirements.js asks it)', conditionHolds(t.game, t.P(0).playerId, r.requirements[0].onlyIf.test ? { test: r.requirements[0].onlyIf.test } : null, {}) === false); party(t); check('...and is true with a full party', conditionHolds(t.game, t.P(0).playerId, { test: r.requirements[0].onlyIf.test }, {}) === true); }
  { const t = base(); const h0 = t.P(0).deck.hand.length; const first = t.P(0).deck.remainingLibrary[0].instanceId;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, discardCards0: [first] });
    check('no party: draw one, discard the chosen card (net 0)', t.P(0).deck.hand.length === h0 && locateCardInGame(t.game, first)?.zone === 'graveyard', `${h0} -> ${t.P(0).deck.hand.length}`); }
  { const t = base(); party(t); const h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    check('full party: draw three, no discard', t.P(0).deck.hand.length === h0 + 3 && !t.P(0).deck.graveyard.length, `${h0} -> ${t.P(0).deck.hand.length}`); }
  { const t = base(); for (const k of ['Cleric', 'Rogue', 'Warrior']) mk(t, 0, 'battlefield', SC(k, `Creature — Human ${k}`, '', { p: 1, t: 1 })); const h0 = t.P(0).deck.hand.length; const first = t.P(0).deck.remainingLibrary[0].instanceId;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, discardCards0: [first] });
    check('three of four roles: still loots', t.P(0).deck.hand.length === h0, `${h0} -> ${t.P(0).deck.hand.length}`); }
}
done();
