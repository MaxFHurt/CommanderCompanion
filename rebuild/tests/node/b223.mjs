// Batch 150 (agent C): new readers, each played through the real engine.   node tests/node/b223.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { definitionFor } from '../../src/engine/effects.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b223-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const P0 = t => t.P(0).playerId;
const nameOf = (t, c) => t.game.cardDefinitions[c.definitionId]?.name;

section('Mask of Griselbrand: pay X life (its power), draw X');
{
  const { triggerBindings } = await import('../../src/game/ops.js');
  const txt = 'you may pay X life, where X is its power. If you do, draw X cards.';
  const r = comp(txt, 'Mask of Griselbrand');
  check('compiles with a yes/no', r.supported && r.requirements.some(q => q.kind === 'yes-no') && r.effects.some(e => e.kind === 'b150C-pay-life'), JSON.stringify(r));
  const bind = r.requirements.find(q => q.kind === 'yes-no').bind;
  const rig = () => { const t = base(); const dead = mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 3, t: 3 })); return { t, dead }; };
  { const { t, dead } = rig(); const l0 = t.P(0).life, h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, eventCard: dead.instanceId, [bind]: true });
    check('pays 3 life, draws 3', t.P(0).life === l0 - 3 && t.P(0).deck.hand.length === h0 + 3, `${l0}->${t.P(0).life}, hand ${h0}->${t.P(0).deck.hand.length}`); }
  { const { t, dead } = rig(); const l0 = t.P(0).life, h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, eventCard: dead.instanceId, [bind]: false });
    check('declined: nothing paid, nothing drawn', t.P(0).life === l0 && t.P(0).deck.hand.length === h0); }
  { const { t, dead } = rig(); const l0 = t.P(0).life, h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, eventCard: dead.instanceId, eventLastPower: 5, eventCounters: { '+1/+1': 2 }, [bind]: true });
    check('last known power 5 plus 2 counters is paid', t.P(0).life === l0 - 7 && t.P(0).deck.hand.length === h0 + 7, `${l0}->${t.P(0).life}`); }
  { const { t, dead } = rig(); t.P(0).life = 2; const h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, eventCard: dead.instanceId, [bind]: true });
    check('not enough life: nothing paid, nothing drawn', t.P(0).life === 2 && t.P(0).deck.hand.length === h0); }
  { // the real trigger: equipment attached to a creature that dies
    const t = base();
    const guy = mk(t, 0, 'battlefield', SC('Guy', 'Creature — Human', '', { p: 2, t: 2 }));
    const eq = mk(t, 0, 'battlefield', SC('Mask Test', 'Legendary Artifact — Equipment', 'Whenever equipped creature dies, you may pay X life, where X is its power. If you do, draw X cards.'));
    eq.attachedTo = guy.instanceId;
    moveCard(t.game, guy.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
    const trg = (t.game.pendingTriggers || []).filter(x => x.sourceId === eq.instanceId);
    check('one trigger when the equipped creature dies', trg.length === 1, JSON.stringify(trg.map(x => x.effectText)));
    if (trg.length) {
      const b = triggerBindings(t.game, trg[0]);
      const e = comp(trg[0].effectText, 'Mask Test'); const bb = e.requirements.find(q => q.kind === 'yes-no').bind;
      const l0 = t.P(0).life, h0 = t.P(0).deck.hand.length;
      applyEffects(t.game, P0(t), e.effects, { ...b, [bb]: true });
      check('trigger binds the dead creature: pays 2, draws 2', t.P(0).life === l0 - 2 && t.P(0).deck.hand.length === h0 + 2, `${l0}->${t.P(0).life}, hand ${h0}->${t.P(0).deck.hand.length}, ${JSON.stringify(b.eventCard)}`);
    }
  }
}

section('Tivash: pay X life (life gained this turn), create an X/X Demon');
{
  const r = comp('you may pay X life, where X is the amount of life you gained this turn. If you do, create an X/X black Demon creature token with flying.', 'Tivash, Gloom Summoner');
  check('compiles', r.supported && r.effects.some(e => e.kind === 'b150C-pay-life'), JSON.stringify(r));
  const bind = r.requirements.find(q => q.kind === 'yes-no').bind;
  const t = base();
  queueTriggers(t.game, { type: 'life-gained', playerId: P0(t), amount: 4, sourceId: null });
  const l0 = t.P(0).life, n0 = t.P(0).deck.battlefield.length;
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, [bind]: true });
  const tok = t.P(0).deck.battlefield[t.P(0).deck.battlefield.length - 1];
  check('pays 4, a 4/4 flying Demon', t.P(0).life === l0 - 4 && t.P(0).deck.battlefield.length === n0 + 1 && tok.token && /Demon/.test(t.game.cardDefinitions[tok.definitionId].typeLine), `${l0}->${t.P(0).life}`);
  check('the token is 4/4', effectivePower(tok, definitionFor(t.game, tok), t.game) === 4, String(effectivePower(tok, definitionFor(t.game, tok), t.game)));
  const t2 = base(); const n2 = t2.P(0).deck.battlefield.length;
  applyEffects(t2.game, P0(t2), r.effects, { sourceId: null, [bind]: false });
  check('declined: no token, no life paid', t2.P(0).deck.battlefield.length === n2 && t2.P(0).life === t.P(0).life + 4);
}

section('Command Bridge / Public Thoroughfare / Koskun Falls: sacrifice unless you tap an untapped permanent');
{
  const cases = [['Sacrifice it unless you tap an untapped permanent you control.', 'Command Bridge', 'permanent|untapped'], ['Sacrifice it unless you tap an untapped artifact or land you control.', 'Public Thoroughfare', 'artifact or land|untapped'], ['Sacrifice this enchantment unless you tap an untapped creature you control.', 'Koskun Falls', 'creature|untapped']];
  for (const [txt, name, filter] of cases) {
    const r = comp(txt, name);
    const mp = r.effects[0];
    check(`${name}: compiles to a tap-or-sacrifice`, r.supported && mp?.kind === 'may-pay' && mp.invert && mp.doReqs?.[0]?.filter === filter && r.effects[1]?.kind === 'sacrifice' && r.effects[1].bind === 'sourceId', JSON.stringify(r));
  }
  const r = comp(cases[0][0], 'Command Bridge'), req = r.effects[0].doReqs[0];
  const rig = () => { const t = base(); const src = mk(t, 0, 'battlefield', SC('Bridge Test', 'Land', '')); const other = mk(t, 0, 'battlefield', SC('Rock', 'Artifact', '')); return { t, src, other }; };
  { const { t, src, other } = rig();
    applyEffects(t.game, P0(t), r.effects, { sourceId: src.instanceId, mayPaid: true, [req.bind]: [other.instanceId] });
    check('paid: the chosen permanent is tapped and the land stays', other.tapped === true && t.P(0).deck.battlefield.some(c => c.instanceId === src.instanceId)); }
  { const { t, src, other } = rig();
    applyEffects(t.game, P0(t), r.effects, { sourceId: src.instanceId, mayPaid: false });
    check('not paid: the land is sacrificed, nothing tapped', !t.P(0).deck.battlefield.some(c => c.instanceId === src.instanceId) && !other.tapped); }
  { const { t, src } = rig();
    applyEffects(t.game, P0(t), r.effects, { sourceId: src.instanceId, mayPaid: true, [req.bind]: [] });
    check('"paid" with nothing to tap counts as not paid: sacrificed', !t.P(0).deck.battlefield.some(c => c.instanceId === src.instanceId)); }
  { const { t, src, other } = rig(); other.tapped = true;
    applyEffects(t.game, P0(t), r.effects, { sourceId: src.instanceId, mayPaid: true, [req.bind]: [other.instanceId] });
    check('an already tapped permanent cannot pay: sacrificed', !t.P(0).deck.battlefield.some(c => c.instanceId === src.instanceId)); }
}

section('Hashaton: pay {2}{U}, tapped 4/4 black Zombie copy of the discarded creature card');
{
  const txt = "you may pay {2}{U}. If you do, create a tapped token that's a copy of that card, except it's a 4/4 black Zombie.";
  const r = comp(txt, "Hashaton, Scarab's Fist");
  check('compiles (may-pay, then the copy)', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].cost === '{2}{U}' && !r.effects[0].invert && r.effects[1].kind === 'b150C-event-zombie-copy', JSON.stringify(r));
  check('also without "you may"', comp(txt.replace(/^you may p/, 'P'), "Hashaton, Scarab's Fist").supported);
  const t = base();
  const card = mk(t, 0, 'graveyard', SC('Bear Test', 'Creature — Bear', 'Trample', { p: 2, t: 2, colors: ['G'], keywords: ['Trample'] }));
  const n0 = t.P(0).deck.battlefield.length;
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, eventCard: card.instanceId, mayPaid: true });
  const tok = t.P(0).deck.battlefield[t.P(0).deck.battlefield.length - 1], d = t.game.cardDefinitions[tok.definitionId];
  check('one tapped token', t.P(0).deck.battlefield.length === n0 + 1 && tok.token === true && tok.tapped === true);
  check('copy: name and rules text kept; 4/4 black Zombie', d.name === 'Bear Test' && /Trample/.test(d.oracleText) && d.power === '4' && d.toughness === '4' && d.colors.join() === 'B' && /Zombie$/.test(d.typeLine) && !/Bear/.test(d.typeLine), JSON.stringify(d));
  check('the card stays in the graveyard', t.P(0).deck.graveyard.some(c => c.instanceId === card.instanceId));
  const n1 = t.P(0).deck.battlefield.length;
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, eventCard: card.instanceId, mayPaid: false });
  check('not paid: no token', t.P(0).deck.battlefield.length === n1);
  // the trigger: only creature cards discarded by you
  const src = mk(t, 0, 'battlefield', SC('Hash Test', 'Legendary Creature — Zombie', "Whenever you discard a creature card, you may pay {2}{U}. If you do, create a tapped token that's a copy of that card, except it's a 4/4 black Zombie.", { p: 2, t: 2 }));
  const cre = mk(t, 0, 'hand', SC('Disc Bear', 'Creature — Bear', '', { p: 2, t: 2 })), lnd = mk(t, 0, 'hand', SC('Disc Land', 'Land', ''));
  const fire = c => { t.game.pendingTriggers = []; queueTriggers(t.game, { type: 'discard', playerId: P0(t), sourceId: c.instanceId, definitionId: c.definitionId, typeLine: t.game.cardDefinitions[c.definitionId].typeLine }); return (t.game.pendingTriggers || []).filter(x => x.sourceId === src.instanceId); };
  const tc = fire(cre), tl = fire(lnd);
  check('discarding a creature card triggers it', tc.length === 1, `${tc.length}`);
  check('discarding a land card does not', tl.length === 0, `${tl.length}`);
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'discard', playerId: t.P(1).playerId, sourceId: cre.instanceId, definitionId: cre.definitionId, typeLine: 'Creature — Bear' });
  check('an opponent discarding a creature card does not', (t.game.pendingTriggers || []).filter(x => x.sourceId === src.instanceId).length === 0);
  if (tc.length) {
    const { triggerBindings } = await import('../../src/game/ops.js');
    check('the trigger binds the discarded card as "that card"', triggerBindings(t.game, tc[0]).eventCard === cre.instanceId);
    check('trigger text compiles', comp(tc[0].effectText, "Hashaton, Scarab's Fist").supported, tc[0].effectText);
  }
}

section('Vincent Valentine: counters equal to the dead creature\'s power');
{
  const r = comp("Put a number of +1/+1 counters on Vincent Valentine equal to that creature's power.", 'Vincent Valentine // Galian Beast');
  check('compiles to counters on this creature', r.supported && r.effects[1].kind === 'counter' && r.effects[1].bind === 'sourceId', JSON.stringify(r));
  const t = base();
  const me = mk(t, 0, 'battlefield', SC('Vincent Valentine', 'Legendary Creature — Assassin', '', { p: 2, t: 2 }));
  const dead = mk(t, 1, 'graveyard', SC('Big Foe', 'Creature — Giant', '', { p: 5, t: 5 }));
  applyEffects(t.game, P0(t), r.effects, { sourceId: me.instanceId, eventCard: dead.instanceId });
  check('5 +1/+1 counters', Number(me.counters?.['+1/+1'] || 0) === 5, JSON.stringify(me.counters));
  // negative: a different name must not match
  check('another card name is not this card', !comp("Put a number of +1/+1 counters on Somebody Else equal to that creature's power.", 'Vincent Valentine // Galian Beast').supported);
}

section('Yuna: that number of +1/+1 counters, only if it had counters');
{
  const txt = 'If it had one or more counters on it, you may put that number of +1/+1 counters on target creature.';
  const r = comp(txt, 'Yuna, Grand Summoner');
  const yn = r.requirements.find(q => q.kind === 'yes-no').bind, tg = r.requirements.find(q => q.kind === 'target').bind;
  check('compiles with the counted amount', r.supported && r.effects.some(e => e.kind === 'counter' && e.amount?.kind === 'b150C-event-counters'), JSON.stringify(r));
  const rig = () => { const t = base(); const dead = mk(t, 0, 'graveyard', SC('Dead Thing', 'Artifact', '')); const tgt = mk(t, 0, 'battlefield', SC('Target Guy', 'Creature — Elf', '', { p: 1, t: 1 })); return { t, dead, tgt }; };
  { const { t, dead, tgt } = rig();
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, eventCard: dead.instanceId, eventCounters: { charge: 2, '+1/+1': 1 }, [yn]: true, [tg]: tgt.instanceId });
    check('3 counters (2 charge + 1 +1/+1) become 3 +1/+1 counters', Number(tgt.counters?.['+1/+1'] || 0) === 3, JSON.stringify(tgt.counters)); }
  { const { t, dead, tgt } = rig();
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, eventCard: dead.instanceId, eventCounters: {}, [yn]: true, [tg]: tgt.instanceId });
    check('no counters: nothing', !Number(tgt.counters?.['+1/+1'] || 0)); }
  { // the target's own counters must not decide: the dead permanent had none
    const { t, dead, tgt } = rig(); tgt.counters = { '+1/+1': 2 };
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, eventCard: dead.instanceId, eventCounters: {}, [yn]: true, [tg]: tgt.instanceId });
    check('the target having counters does not matter', Number(tgt.counters['+1/+1']) === 2, JSON.stringify(tgt.counters)); }
  { const { t, dead, tgt } = rig();
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, eventCard: dead.instanceId, eventCounters: { charge: 2 }, [yn]: false, [tg]: tgt.instanceId });
    check('"may" declined: nothing', !Number(tgt.counters?.['+1/+1'] || 0)); }
}

section('Doubling Cube: double each type of unspent mana');
{
  const r = comp('Double the amount of each type of unspent mana you have.', 'Doubling Cube');
  check('compiles', r.supported && r.effects[0].kind === 'b150C-double-mana', JSON.stringify(r));
  const t = base(); const m = t.P(0).mana;
  m.floating = { W: 0, U: 2, B: 0, R: 1, G: 0, C: 0 }; m.available = { W: 0, U: 2, B: 0, R: 1, G: 0, C: 0 };
  applyEffects(t.game, P0(t), r.effects, { sourceId: null });
  check('U 2 -> 4, R 1 -> 2, others stay 0', m.floating.U === 4 && m.floating.R === 2 && m.floating.W === 0 && m.floating.G === 0 && m.available.U === 4 && m.available.R === 2, JSON.stringify(m.floating) + JSON.stringify(m.available));
  const t2 = base(); t2.P(0).mana.floating = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  applyEffects(t2.game, P0(t2), r.effects, { sourceId: null });
  check('no mana: still none', Object.values(t2.P(0).mana.floating).every(v => v === 0));
}

section('Hazel of the Rootbloom: two copies when the token is a Squirrel');
{
  const txt = "Create a token that's a copy of target token you control. If that token is a Squirrel, instead create two tokens that are copies of it.";
  const r = comp(txt, 'Hazel of the Rootbloom');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  check('a type that is not a creature type stays by hand', !comp(txt.replace('Squirrel', 'Wibble'), 'Hazel of the Rootbloom').supported);
  const tok = (t, type, extra = '') => { const c = mk(t, 0, 'battlefield', SC('Tok', type, extra, { p: 1, t: 1 })); c.token = true; return c; };
  const count = t => t.P(0).deck.battlefield.filter(c => c.token).length;
  { const t = base(); const s = tok(t, 'Token Creature — Squirrel'); const n0 = count(t);
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, target0: s.instanceId });
    check('Squirrel token: 2 new tokens', count(t) === n0 + 2, `${n0} -> ${count(t)}`); }
  { const t = base(); const s = tok(t, 'Token Creature — Goblin'); const n0 = count(t);
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, target0: s.instanceId });
    check('Goblin token: 1 new token', count(t) === n0 + 1, `${n0} -> ${count(t)}`); }
  { const t = base(); const s = tok(t, 'Token Artifact — Treasure'); const n0 = count(t);
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, target0: s.instanceId });
    check('Treasure token: 1 new token', count(t) === n0 + 1, `${n0} -> ${count(t)}`); }
  { const t = base(); const s = tok(t, 'Token Creature — Shapeshifter', 'Changeling'); const n0 = count(t);
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, target0: s.instanceId });
    check('a changeling token is a Squirrel: 2 new tokens', count(t) === n0 + 2, `${n0} -> ${count(t)}`); }
}

section('Devastating Onslaught / Rionya: X token copies, haste, gone at the end step');
{
  const r = comp('Create X tokens that are copies of target artifact or creature you control. Those tokens gain haste until end of turn. Sacrifice them at the beginning of the next end step.', 'Devastating Onslaught');
  check('compiles with a target and an X', r.supported && r.requirements.some(q => q.kind === 'target') && r.requirements.some(q => q.kind === 'number' && q.bind === 'X'), JSON.stringify(r));
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Orig Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const n0 = t.P(0).deck.battlefield.length;
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, target0: src.instanceId, X: 3 });
  const made = t.P(0).deck.battlefield.filter(c => c.token);
  check('three tokens, all copies of the target', made.length === 3 && made.every(c => nameOf(t, c) === 'Orig Bear'), `${made.length}`);
  check('the original did not gain haste or get sacrificed', t.P(0).deck.battlefield.some(c => c.instanceId === src.instanceId));
  check('a delayed sacrifice is set up', (t.game.delayedTriggers || []).length === 1);
  const t0 = base(); const s0 = mk(t0, 0, 'battlefield', SC('Orig Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t0.game, P0(t0), r.effects, { sourceId: null, target0: s0.instanceId, X: 0 });
  check('X = 0: nothing is created and the original stays', t0.P(0).deck.battlefield.filter(c => c.token).length === 0 && t0.P(0).deck.battlefield.some(c => c.instanceId === s0.instanceId));
  const q = comp("create X tokens that are copies of another target creature you control, where X is one plus the number of instant and sorcery spells you've cast this turn. They gain haste. Exile them at the beginning of the next end step.", 'Rionya, Fire Dancer');
  check('Rionya wording compiles with a counted X and no X question', q.supported && !q.requirements.some(x => x.kind === 'number') && q.effects[0].kind === 'set-x' && q.effects.some(e => e.kind === 'delay' && e.effects[0].kind === 'exile-ids'), JSON.stringify(q));
  const t1 = base(); const s1 = mk(t1, 0, 'battlefield', SC('Orig Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t1.game, P0(t1), q.effects, { sourceId: null, target0: s1.instanceId });
  check('Rionya with no spells cast: one copy', t1.P(0).deck.battlefield.filter(c => c.token).length === 1, `${t1.P(0).deck.battlefield.filter(c => c.token).length}`);
}


section('Brimaz: the token enters blocking the creature Brimaz blocked');
{
  const { triggerBindings } = await import('../../src/game/ops.js');
  const t = base();
  const brimaz = mk(t, 0, 'battlefield', SC('Brimaz Test', 'Legendary Creature — Cat Soldier', "Whenever Brimaz Test blocks a creature, create a 1/1 white Cat Soldier creature token with vigilance that's blocking that creature.", { p: 3, t: 4 }));
  const atk = mk(t, 1, 'battlefield', SC('Attacker', 'Creature — Ogre', '', { p: 4, t: 4 }));
  t.game.combatState = { attackers: [{ instanceId: atk.instanceId, playerId: t.P(1).playerId, defenderId: P0(t), blocksConfirmed: true }], defenders: [P0(t)], blocks: { [P0(t)]: { confirmed: true, assignments: [{ attackerId: atk.instanceId, blockerId: brimaz.instanceId }] } } };
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'blocks', blockerId: brimaz.instanceId, attackerId: atk.instanceId, sourceId: brimaz.instanceId, controllerId: P0(t) });
  const trg = (t.game.pendingTriggers || []).filter(x => x.sourceId === brimaz.instanceId);
  check('Brimaz blocking queues the trigger', trg.length === 1, `${trg.length}`);
  const e = comp(trg[0].effectText, 'Brimaz Test'); const b = triggerBindings(t.game, trg[0]);
  check('"that creature" is the attacker', b.thatCard === atk.instanceId, JSON.stringify(b.thatCard));
  applyEffects(t.game, P0(t), e.effects, { ...b });
  const tok = t.P(0).deck.battlefield.find(c => c.token);
  const as = t.game.combatState.blocks[P0(t)].assignments;
  check('the token exists, has vigilance, and blocks the attacker next to Brimaz', !!tok && as.length === 2 && as.some(x => x.blockerId === tok.instanceId && x.attackerId === atk.instanceId) && as.some(x => x.blockerId === brimaz.instanceId), JSON.stringify(as));
  // attacker gone: token only enters
  const t2 = base(); const br2 = mk(t2, 0, 'battlefield', SC('Brimaz Test', 'Legendary Creature — Cat Soldier', '', { p: 3, t: 4 }));
  t2.game.combatState = { attackers: [], defenders: [P0(t2)], blocks: {} };
  applyEffects(t2.game, P0(t2), e.effects, { sourceId: br2.instanceId, thatCard: 'gone' });
  check('attacker no longer attacking: the token enters but blocks nothing', t2.P(0).deck.battlefield.some(c => c.token) && !(t2.game.combatState.blocks[P0(t2)]?.assignments || []).length);
  // Brimaz attacking does not trigger the blocking reading
  t.game.pendingTriggers = []; queueTriggers(t.game, { type: 'attacks', sourceId: brimaz.instanceId, controllerId: P0(t) });
  check('attacking does not fire the blocks trigger', (t.game.pendingTriggers || []).filter(x => x.sourceId === brimaz.instanceId && /blocking/.test(x.effectText || '')).length === 0);
}


section('Ajani, Strength of the Pride: life for creatures plus planeswalkers; the 0 ability needs 15 more than starting life');
{
  const r = comp('You gain life equal to the number of creatures you control plus the number of planeswalkers you control.', 'Ajani, Strength of the Pride');
  const t = base();
  mk(t, 0, 'battlefield', SC('Cr1', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('Cr2', 'Creature — Elf', '', { p: 1, t: 1 }));
  mk(t, 0, 'battlefield', SC('Ajani Test', 'Legendary Planeswalker — Ajani', '')); mk(t, 1, 'battlefield', SC('Their Cr', 'Creature — Elf', '', { p: 1, t: 1 }));
  const l0 = t.P(0).life; applyEffects(t.game, P0(t), r.effects, { sourceId: null });
  check('2 creatures + 1 planeswalker = 3 life (not the opponent\'s)', t.P(0).life === l0 + 3, `${l0} -> ${t.P(0).life}`);
  const z = comp('If you have at least 15 life more than your starting life total, exile Ajani and each artifact and creature your opponents control.', 'Ajani, Strength of the Pride');
  check('0 ability compiles', z.supported && z.effects.length === 3, JSON.stringify(z));
  const rig = life => { const t = base(); const aj = mk(t, 0, 'battlefield', SC('Ajani', 'Legendary Planeswalker — Ajani', '')); const mine = mk(t, 0, 'battlefield', SC('My Cr', 'Creature — Elf', '', { p: 1, t: 1 }));
    const a = mk(t, 1, 'battlefield', SC('Their Art', 'Artifact', '')), c = mk(t, 1, 'battlefield', SC('Their Cr', 'Creature — Elf', '', { p: 1, t: 1 })), ac = mk(t, 1, 'battlefield', SC('Their ArtCr', 'Artifact Creature — Golem', '', { p: 1, t: 1 })), e = mk(t, 1, 'battlefield', SC('Their Ench', 'Enchantment', ''));
    t.P(0).life = life; return { t, aj, mine, a, c, ac, e }; };
  { const { t, aj, mine, a, c, ac, e } = rig(55); applyEffects(t.game, P0(t), z.effects, { sourceId: aj.instanceId });
    const bf = id => t.game.players.some(p => p.deck.battlefield.some(x => x.instanceId === id));
    check('55 life: Ajani, their artifact, creature and artifact creature are exiled', !bf(aj.instanceId) && !bf(a.instanceId) && !bf(c.instanceId) && !bf(ac.instanceId), '');
    check('my creature and their enchantment stay', bf(mine.instanceId) && bf(e.instanceId)); }
  { const { t, aj, a, c } = rig(54); applyEffects(t.game, P0(t), z.effects, { sourceId: aj.instanceId });
    const bf = id => t.game.players.some(p => p.deck.battlefield.some(x => x.instanceId === id));
    check('54 life: nothing happens', bf(aj.instanceId) && bf(a.instanceId) && bf(c.instanceId)); }
}


section('Jace, the Mind Sculptor -12: exile target player\'s library, they shuffle their hand into it');
{
  const r = comp("Exile all cards from target player's library, then that player shuffles their hand into their library.", 'Jace, the Mind Sculptor');
  check('compiles with a player target', r.supported && r.requirements[0]?.kind === 'player' && r.effects[0].kind === 'b150C-jace-ultimate', JSON.stringify(r));
  const t = base(); const opp = t.P(1);
  for (let i = 0; i < 3; i++) mk(t, 1, 'hand', SC('H' + i, 'Creature — Elf', '', { p: 1, t: 1 }));
  const lib0 = opp.deck.remainingLibrary.length, hand0 = opp.deck.hand.length, ex0 = (opp.deck.exile || []).length, mine = t.P(0).deck.remainingLibrary.length;
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, [r.requirements[0].bind]: opp.playerId });
  check('their library (as it was) is exiled; their hand (now) is their library; they hold nothing', opp.deck.hand.length === 0 && opp.deck.remainingLibrary.length === hand0 && (opp.deck.exile || []).length === ex0 + lib0, `lib ${lib0}->${opp.deck.remainingLibrary.length}, hand ${hand0}->${opp.deck.hand.length}, exile ${ex0}->${(opp.deck.exile || []).length}`);
  check('my library is untouched', t.P(0).deck.remainingLibrary.length === mine);
}


{ // the real trigger
  const { triggerBindings } = await import('../../src/game/ops.js');
  const t = base();
  const yuna = mk(t, 0, 'battlefield', SC('Yuna Test', 'Legendary Creature — Human Cleric', 'Whenever another permanent you control is put into a graveyard from the battlefield, if it had one or more counters on it, you may put that number of +1/+1 counters on target creature.', { p: 2, t: 2 }));
  const tgt = mk(t, 0, 'battlefield', SC('Target Guy', 'Creature — Elf', '', { p: 1, t: 1 }));
  const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact', '')); rock.counters = { charge: 3 };
  const bare = mk(t, 0, 'battlefield', SC('Bare Rock', 'Artifact', ''));
  const theirs = mk(t, 1, 'battlefield', SC('Their Rock', 'Artifact', '')); theirs.counters = { charge: 1 };
  const go = c => { t.game.pendingTriggers = []; moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); return (t.game.pendingTriggers || []).filter(x => x.sourceId === yuna.instanceId); };
  const a = go(rock);
  check('a permanent of yours with counters goes to the graveyard: a trigger', a.length === 1, `${a.length}`);
  if (a.length) {
    const e = comp(a[0].effectText, 'Yuna, Grand Summoner'), b = triggerBindings(t.game, a[0]);
    const yn = e.requirements.find(q => q.kind === 'yes-no').bind, tg = e.requirements.find(q => q.kind === 'target').bind;
    applyEffects(t.game, P0(t), e.effects, { ...b, [yn]: true, [tg]: tgt.instanceId });
    check('3 +1/+1 counters on the target', Number(tgt.counters?.['+1/+1'] || 0) === 3, `${JSON.stringify(tgt.counters)} ${JSON.stringify(b.eventCounters)} ${a[0].effectText}`);
  }
  const bb = go(bare);
  if (bb.length) { const e = comp(bb[0].effectText, 'Yuna, Grand Summoner'), b = triggerBindings(t.game, bb[0]); const yn = e.requirements.find(q => q.kind === 'yes-no').bind, tg = e.requirements.find(q => q.kind === 'target').bind; const before = Number(tgt.counters?.['+1/+1'] || 0); applyEffects(t.game, P0(t), e.effects, { ...b, [yn]: true, [tg]: tgt.instanceId }); check('no counters on it: nothing added', Number(tgt.counters?.['+1/+1'] || 0) === before); }
  check('an opponent\'s permanent does not trigger it', go(theirs).length === 0);
}

done();
