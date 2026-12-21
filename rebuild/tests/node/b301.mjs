// Phase 14 batch 66 (agent C): Worldly Counsel (Domain prefix), Scholar of Combustion, Iwamori of the Open Fist, Anurid Scavenger,
// Goblin Lyre, Retaliate, Vizier of Deferment, Hixus Prison Warden (effects-b176C.js).   node tests/node/b301.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(301);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b301-def-${++uid}`;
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
const G = t => t.game;
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const ev = t => e => queueTriggers(G(t), e);
const apply = (t, r, bindings = {}, who = 0) => applyEffects(G(t), t.P(who).playerId, r.effects, { sourceId: null, onEvent: ev(t), ...bindings });
const drain = t => { const rows = G(t).pendingTriggers.splice(0); for (const row of rows) resolveTrigger(G(t), row, triggerBindings(G(t), row)); return rows; };
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;
const where = (t, c) => locateCardInGame(G(t), c.instanceId)?.zone;
const auto = (t, card) => { const d = t.game.cardDefinitions[card.definitionId]; const spell = /Instant|Sorcery/i.test(d.typeLine); const r = analyzeDefinitionSupport(spell ? { ...d, oracleText: castText(d.oracleText) } : d); const un = r.unsupported.filter(u => !(spell && u.startsWith('Static: '))); return { fullyAutomated: !un.length, unsupported: un }; };
const creature = (t, i, name, type = 'Creature — Bear', p = 2, tough = 2, text = '') => mk(t, i, 'battlefield', SC(name, type, text, { p, t: tough }));

// ---------------------------------------------------------------- Worldly Counsel
section('Worldly Counsel: the Domain prefix no longer blocks the dig');
{
  const TXT = 'Domain — Look at the top X cards of your library, where X is the number of basic land types among lands you control. Put one of those cards into your hand and the rest on the bottom of your library in any order.';
  const r = comp(TXT, 'Worldly Counsel');
  check('compiles to a dig sized by the basic land types', r.supported && r.effects[0].kind === 'dig' && r.effects[0].amountExpr?.kind === 'b101-domain', JSON.stringify(r.effects));
  check('a Domain line with a condition stays by hand', !comp('Domain — If you control a Forest, draw a card.').supported || !/b176/.test(JSON.stringify(comp('Domain — If you control a Forest, draw a card.').effects)));
  const t = base(); const c = mk(t, 0, 'hand', SC('Worldly Counsel', 'Instant', TXT, { mc: '{1}{U}' }));
  check('the card is fully automatic', auto(t, c).fullyAutomated, JSON.stringify(auto(t, c).unsupported));
}

// ---------------------------------------------------------------- Scholar of Combustion
section('Scholar of Combustion: exile an instant or sorcery from your graveyard, cast it until the end of your next turn');
{
  const TXT = 'Exile up to one target instant or sorcery card from your graveyard. You may cast that card until the end of your next turn.';
  const r = comp(TXT, 'Scholar of Combustion');
  check('compiles: exile then a cast-only permission until next turn', r.supported && r.effects[1]?.kind === 'permit-recent' && r.effects[1].until === 'next-turn' && r.effects[1].castOnly === true, JSON.stringify(r.effects));
  const t = base(); const bolt = mk(t, 0, 'graveyard', SC('Bolt', 'Instant', 'Deal 3.', { mc: '{R}' }));
  apply(t, r, { grave0: bolt.instanceId });
  const hit = locateCardInGame(G(t), bolt.instanceId);
  check('the card is exiled with a cast permission for you until next turn', hit.zone === 'exile' && hit.card.playPermission?.until === 'next-turn' && hit.card.playPermission.castOnly === true && hit.card.playPermission.playerId === t.P(0).playerId, JSON.stringify(hit.card.playPermission));
  const sc = mk(t, 0, 'battlefield', SC('Scholar of Combustion', 'Creature — Human Wizard', 'When this creature enters, ' + TXT, { p: 2, t: 3 }));
  check('the card is fully automatic', auto(t, sc).fullyAutomated, JSON.stringify(auto(t, sc).unsupported));
}

// ---------------------------------------------------------------- Iwamori
section('Iwamori of the Open Fist: each opponent may put a LEGENDARY creature card from hand onto the battlefield');
{
  const TXT = 'Each opponent may put a legendary creature card from their hand onto the battlefield.';
  const r = comp(TXT, 'Iwamori of the Open Fist');
  check('compiles to the each-put effect with legendary', r.supported && r.effects[0].kind === 'b167C-each-put' && r.effects[0].legendary && r.effects[0].others, JSON.stringify(r.effects));
  const t = base();
  const king = mk(t, 1, 'hand', SC('King', 'Legendary Creature — Human', '', { p: 3, t: 3 })), bear = mk(t, 1, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  apply(t, r, { eachPut0: { [t.P(1).playerId]: king.instanceId } });
  check('the legendary creature enters under its owner', where(t, king) === 'battlefield' && bf(t, 1).includes(king));
  const t2 = base();
  const bear2 = mk(t2, 1, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  apply(t2, r, { eachPut0: { [t2.P(1).playerId]: bear2.instanceId } });
  check('a nonlegendary creature does not enter', where(t2, bear2) === 'hand');
  const t3 = base(); const me = mk(t3, 0, 'hand', SC('Mine', 'Legendary Creature — Human', '', { p: 1, t: 1 }));
  apply(t3, r, { eachPut0: { [t3.P(0).playerId]: me.instanceId } });
  check('you do not put one yourself', where(t3, me) === 'hand');
  const t4 = base(); const iw = mk(t4, 0, 'battlefield', SC('Iwamori of the Open Fist', 'Legendary Creature — Human Monk', 'When Iwamori of the Open Fist enters, ' + TXT, { p: 2, t: 2 }));
  check('the card is fully automatic', auto(t4, iw).fullyAutomated, JSON.stringify(auto(t4, iw).unsupported));
}

// ---------------------------------------------------------------- Anurid Scavenger
section('Anurid Scavenger: sacrifice unless you put a card from your graveyard on the bottom of your library');
{
  const TXT = 'Sacrifice this creature unless you put a card from your graveyard on the bottom of your library.';
  const r = comp(TXT, 'Anurid Scavenger');
  check('compiles with an optional graveyard pick', r.supported && r.effects[0].kind === 'b176C-sac-unless-grave' && r.requirements[0].kind === 'graveyard-multi' && r.requirements[0].min === 0, JSON.stringify(r));
  const t = base(); const an = creature(t, 0, 'Anurid Scavenger', 'Creature — Frog Beast', 3, 3); const junk = mk(t, 0, 'graveyard', SC('Junk', 'Sorcery', ''));
  apply(t, r, { sacGraveB176C: [junk.instanceId], sourceId: an.instanceId });
  const lib = t.P(0).deck.remainingLibrary;
  check('with a card: it goes to the BOTTOM of the library and the creature stays', where(t, an) === 'battlefield' && where(t, junk) === 'remainingLibrary' && lib[lib.length - 1] === junk, `${where(t, an)} ${where(t, junk)}`);
  const t2 = base(); const an2 = creature(t2, 0, 'Anurid Scavenger', 'Creature — Frog Beast', 3, 3); mk(t2, 0, 'graveyard', SC('Junk', 'Sorcery', ''));
  apply(t2, r, { sacGraveB176C: [], sourceId: an2.instanceId });
  check('choosing none: it is sacrificed', where(t2, an2) === 'graveyard', where(t2, an2));
  const t3 = base(); const an3 = creature(t3, 0, 'Anurid Scavenger', 'Creature — Frog Beast', 3, 3);
  apply(t3, r, { sacGraveB176C: [], sourceId: an3.instanceId });
  check('empty graveyard: it is sacrificed', where(t3, an3) === 'graveyard');
  const t4 = base(); const an4 = mk(t4, 0, 'battlefield', SC('Anurid Scavenger', 'Creature — Frog Beast', 'At the beginning of your upkeep, ' + TXT.replace('this creature', 'Anurid Scavenger'), { p: 3, t: 3 }));
  check('the card is fully automatic', auto(t4, an4).fullyAutomated, JSON.stringify(auto(t4, an4).unsupported));
  const r2 = comp('Sacrifice this creature unless you put a land card from your graveyard on top of your library.');
  check('a typed pick keeps its filter and position', r2.supported && r2.effects[0].position === 'top' && r2.requirements[0].filter === 'land', JSON.stringify(r2));
}

// ---------------------------------------------------------------- Goblin Lyre
section('Goblin Lyre: coin flip; win damages the target, lose damages you by the target controller\'s creatures');
{
  const TXT = 'Flip a coin. If you win the flip, this artifact deals damage to target opponent or planeswalker equal to the number of creatures you control. If you lose the flip, this artifact deals damage to you equal to the number of creatures that opponent or that planeswalker\'s controller controls.';
  const r = comp(TXT, 'Goblin Lyre');
  check('compiles with the target requirement', r.supported && r.effects[0].kind === 'b176C-lyre' && r.requirements[0].scope === 'target opponent or planeswalker', JSON.stringify(r));
  const setup = () => { const t = base(); for (let i = 0; i < 3; i++) creature(t, 0, `Mine${i}`); for (let i = 0; i < 2; i++) creature(t, 1, `Foe${i}`); return t; };
  let seen = { win: false, lose: false };
  for (let s = 0; s < 40 && !(seen.win && seen.lose); s++) {
    const t = setup(); const l0 = t.P(0).life, l1 = t.P(1).life;
    apply(t, r, { target0: t.P(1).playerId, sourceId: null });
    const d0 = l0 - t.P(0).life, d1 = l1 - t.P(1).life;
    if (d1 === 3 && d0 === 0) seen.win = true;
    else if (d0 === 2 && d1 === 0) seen.lose = true;
    else check('an unexpected result', false, `d0=${d0} d1=${d1}`);
  }
  check('both outcomes occur and are right (win: 3 to them; lose: 2 to you)', seen.win && seen.lose, JSON.stringify(seen));
  // a planeswalker target: the lose branch counts ITS CONTROLLER's creatures
  let lose = null;
  for (let s = 0; s < 40 && lose === null; s++) {
    const t = setup(); const pw = mk(t, 1, 'battlefield', SC('Walker', 'Planeswalker — Test', '')); pw.counters = { loyalty: 5 };
    const l0 = t.P(0).life; apply(t, r, { target0: pw.instanceId, sourceId: null });
    if (t.P(0).life < l0) lose = l0 - t.P(0).life;
  }
  check('planeswalker target, lost flip: damage = creatures its controller controls (2)', lose === 2, String(lose));
  const t5 = base(); const lyre = mk(t5, 0, 'battlefield', SC('Goblin Lyre', 'Artifact', 'Sacrifice this artifact: ' + TXT, { mc: '{3}' }));
  check('the card is fully automatic', auto(t5, lyre).fullyAutomated, JSON.stringify(auto(t5, lyre).unsupported));
}

// ---------------------------------------------------------------- Retaliate
section('Retaliate: destroy all creatures that dealt damage to you this turn');
{
  const TXT = 'Destroy all creatures that dealt damage to you this turn.';
  const r = comp(TXT, 'Retaliate');
  check('compiles', r.supported && r.effects[0].kind === 'b176C-destroy-hurters', JSON.stringify(r));
  const t = base();
  const hitter = creature(t, 1, 'Hitter'), other = creature(t, 1, 'Bystander'), mineHit = creature(t, 0, 'Mine');
  ev(t)({ type: 'combat-damage-player', sourceId: hitter.instanceId, definitionId: hitter.definitionId, controllerId: t.P(1).playerId, playerId: t.P(0).playerId, amount: 2 });
  ev(t)({ type: 'combat-damage-player', sourceId: other.instanceId, definitionId: other.definitionId, controllerId: t.P(1).playerId, playerId: t.P(1).playerId, amount: 2 });   // damage to the OTHER player does not count
  apply(t, r);
  check('only the creature that damaged you is destroyed', where(t, hitter) === 'graveyard' && where(t, other) === 'battlefield' && where(t, mineHit) === 'battlefield', `${where(t, hitter)} ${where(t, other)}`);
  const t2 = base(); const h2 = creature(t2, 1, 'Hitter2');
  ev(t2)({ type: 'combat-damage-player', sourceId: h2.instanceId, definitionId: h2.definitionId, controllerId: t2.P(1).playerId, playerId: t2.P(0).playerId, amount: 0 });
  apply(t2, r);
  check('zero damage does not count', where(t2, h2) === 'battlefield');
  const t3 = base(); const h3 = creature(t3, 1, 'Hitter3');
  ev(t3)({ type: 'combat-damage-player', sourceId: h3.instanceId, definitionId: h3.definitionId, controllerId: t3.P(1).playerId, playerId: t3.P(0).playerId, amount: 3 });
  t3.game.turnNumber += 1;
  apply(t3, r);
  check('damage from an earlier turn does not count', where(t3, h3) === 'battlefield');
  const t4 = base(); const rc = mk(t4, 0, 'hand', SC('Retaliate', 'Instant', TXT, { mc: '{2}{W}' }));
  check('the card is fully automatic', auto(t4, rc).fullyAutomated, JSON.stringify(auto(t4, rc).unsupported));
}

// ---------------------------------------------------------------- Vizier of Deferment
section('Vizier of Deferment: exile the creature only if it attacked or blocked; it returns at the next end step');
{
  const TXT = 'You may exile target creature if it attacked or blocked this turn. Return that card to the battlefield under its owner\'s control at the beginning of the next end step.';
  const r = comp(TXT, 'Vizier of Deferment');
  check('compiles', r.supported && r.effects.some(e => e.kind === 'b176C-if-combatant'), JSON.stringify(r.effects));
  const run = (flag, may) => { const t = base(); const vz = creature(t, 0, 'Vizier of Deferment'); const tg = creature(t, 1, 'Target'); if (flag === 'attacked') tg.attackedTurn = t.game.turnNumber; if (flag === 'blocked') tg.blockedTurn = t.game.turnNumber; apply(t, r, { target0: tg.instanceId, mayDo0: may, sourceId: vz.instanceId }); return { t, tg, vz }; };
  const endStep = x => { G(x.t).pendingTriggers = []; ev(x.t)({ type: 'end-step', playerId: x.t.P(0).playerId, controllerId: x.t.P(0).playerId }); drain(x.t); };
  let x = run('attacked', true); check('attacked: exiled', where(x.t, x.tg) === 'exile', where(x.t, x.tg)); endStep(x); check('and back on the battlefield at the end step, under its owner', where(x.t, x.tg) === 'battlefield' && bf(x.t, 1).includes(x.tg), where(x.t, x.tg));
  x = run('blocked', true); check('blocked: exiled', where(x.t, x.tg) === 'exile'); endStep(x); check('blocked: it returns too', where(x.t, x.tg) === 'battlefield');
  x = run(null, true); check('neither: stays on the battlefield', where(x.t, x.tg) === 'battlefield'); endStep(x); check('and the end step returns nothing extra (the Vizier is not duplicated)', bf(x.t, 0).filter(c => c === x.vz).length === 1 && bf(x.t, 0).length === 1);
  check('and the Vizier is not exiled either', where(x.t, x.vz) === 'battlefield');
  x = run('attacked', false); check('declined: stays', where(x.t, x.tg) === 'battlefield' && where(x.t, x.vz) === 'battlefield');
  const t = base(); const vz = mk(t, 0, 'battlefield', SC('Vizier of Deferment', 'Creature — Human Cleric', 'Flash\nWhen this creature enters, ' + TXT.replace('this card', 'that card'), { p: 3, t: 2 }));
  check('the card is fully automatic', auto(t, vz).fullyAutomated, JSON.stringify(auto(t, vz).unsupported));
}

// ---------------------------------------------------------------- Hixus
section('Hixus, Prison Warden: exile the creature that dealt combat damage to you, only if Hixus entered this turn');
{
  const TXT = 'Whenever a creature deals combat damage to you, if Hixus entered this turn, exile that creature until Hixus leaves the battlefield.';
  const go = entered => {
    const t = base(); const hx = mk(t, 0, 'battlefield', SC('Hixus, Prison Warden', 'Legendary Creature — Giant', 'Flash\n' + TXT, { p: 4, t: 4 })); hx.enteredTurn = entered ? t.game.turnNumber : 0;
    const foe = creature(t, 1, 'Raider', 'Creature — Orc', 3, 3);
    ev(t)({ type: 'combat-damage-player', sourceId: foe.instanceId, definitionId: foe.definitionId, controllerId: t.P(1).playerId, playerId: t.P(0).playerId, amount: 3, typeLine: 'Creature — Orc' });
    const rows = drain(t);
    return { t, hx, foe, rows };
  };
  let x = go(true);
  check('Hixus is fully automatic', auto(x.t, x.hx).fullyAutomated, JSON.stringify(auto(x.t, x.hx).unsupported));
  check('entered this turn: the attacker is exiled', x.rows.length === 1 && where(x.t, x.foe) === 'exile', `${x.rows.length} ${where(x.t, x.foe)}`);
  x = go(false);
  check('did not enter this turn: nothing happens', where(x.t, x.foe) === 'battlefield', where(x.t, x.foe));
}

done();
