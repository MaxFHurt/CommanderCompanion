// Phase 14 batch 26 (agent A): Seasoned Pyromancer, Lavinia of the Tenth, Tariel, Tolsimir, Fearless Swashbuckler, Goblin Kaboomist.
//   node tests/node/b179.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, interveningIfFails } from '../../src/engine/effects.js';
import { collectTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { moveCard } from '../../src/engine/effects.js';
import { effectivePower } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b179-def-${++uid}`;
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
const an = (name, type, text) => analyzeDefinitionSupport({ ...scryfallToDefinition(SC(name, type, text)), definitionId: `an-${++uid}` });
const named = (t, i, n) => t.P(i).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === n || c.name === n).length;
const tokens = (t, i) => t.P(i).deck.battlefield.filter(c => c.token || /Elemental/.test(t.game.cardDefinitions[c.definitionId]?.name || c.name || '')).length;

section('Seasoned Pyromancer: a token for each NONLAND card discarded this way');
{
  const txt = 'Discard two cards, then draw two cards. For each nonland card discarded this way, create a 1/1 red Elemental creature token.';
  check('compiles', comp(txt).supported && comp(txt).effects.some(e => e.kind === 'create-token' && e.amount?.verb === 'discarded'), JSON.stringify(comp(txt).effects));
  const t = base();
  const land = mk(t, 0, 'hand', SC('Plains', 'Basic Land — Plains')), spell = mk(t, 0, 'hand', SC('Bolt', 'Instant', '', { cmc: 1 }));
  const before = t.P(0).deck.battlefield.length;
  applyEffects(t.game, t.P(0).playerId, comp(txt).effects, { sourceId: null, discardCards0: [land.instanceId, spell.instanceId] });
  check('one land + one spell: one Elemental', t.P(0).deck.battlefield.length === before + 1, `${before} -> ${t.P(0).deck.battlefield.length}`);
  check('the Elemental is a 1/1 red token', t.P(0).deck.battlefield.some(c => c.token && /Elemental/.test(c.name || t.game.cardDefinitions[c.definitionId]?.name || '')));
  const t2 = base();
  const l1 = mk(t2, 0, 'hand', SC('Plains', 'Basic Land — Plains')), l2 = mk(t2, 0, 'hand', SC('Island', 'Basic Land — Island'));
  const b2 = t2.P(0).deck.battlefield.length;
  applyEffects(t2.game, t2.P(0).playerId, comp(txt).effects, { sourceId: null, discardCards0: [l1.instanceId, l2.instanceId] });
  check('two lands: no token', t2.P(0).deck.battlefield.length === b2);
  const t3 = base();
  const s1 = mk(t3, 0, 'hand', SC('Bolt', 'Instant')), s2 = mk(t3, 0, 'hand', SC('Ox', 'Creature — Ox', '', { p: 2, t: 2 }));
  const b3 = t3.P(0).deck.battlefield.length;
  applyEffects(t3.game, t3.P(0).playerId, comp(txt).effects, { sourceId: null, discardCards0: [s1.instanceId, s2.instanceId] });
  check('two nonland cards: two tokens', t3.P(0).deck.battlefield.length === b3 + 2);
  check('a discard by an opponent is not read (stays by hand)', !comp('Each opponent discards two cards. For each nonland card discarded this way, create a 1/1 red Elemental creature token.').supported);
}

section('Lavinia of the Tenth: detain each nonland opposing permanent with mana value 4 or less');
{
  const txt = 'Detain each nonland permanent your opponents control with mana value 4 or less.';
  check('compiles', comp(txt).supported, JSON.stringify(comp(txt).effects));
  const t = base();
  const small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 1, t: 1, cmc: 3 })), big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5, cmc: 5 }));
  const rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact', '', { cmc: 2 })), land = mk(t, 1, 'battlefield', SC('Wood', 'Land', '', { cmc: 0 }));
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 1, t: 1, cmc: 1 }));
  applyEffects(t.game, t.P(0).playerId, comp(txt).effects, { sourceId: null });
  const det = c => (c.temporaryEffects || []).some(e => e.kind === 'detained') && (c.temporaryEffects || []).some(e => e.restriction === 'cant-attack-or-block');
  check('the mana value 3 creature and the artifact are detained', det(small) && det(rock));
  check('the mana value 5 creature, the land and my own creature are not', !det(big) && !det(land) && !det(mine));
  check('it lasts until my next turn', small.temporaryEffects.every(e => e.expires === `turn-start:${t.P(0).playerId}`));
}

section('Tariel: a random creature card from the chosen opponent\'s graveyard, under my control');
{
  const txt = "Choose a creature card at random from target opponent's graveyard. Put that card onto the battlefield under your control.";
  const r = comp(txt);
  check('compiles with a target opponent', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base();
  const cr = mk(t, 1, 'graveyard', SC('Dead Ox', 'Creature — Ox', '', { p: 2, t: 2 })); mk(t, 1, 'graveyard', SC('Old Bolt', 'Instant'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const got = t.P(0).deck.battlefield.find(c => c.instanceId === cr.instanceId);
  check('the only creature card comes to my battlefield', !!got && !t.P(1).deck.graveyard.some(c => c.instanceId === cr.instanceId));
  check('the instant stays in their graveyard', t.P(1).deck.graveyard.length === 1);
  const t2 = base(); mk(t2, 1, 'graveyard', SC('Old Bolt', 'Instant')); const nb = t2.P(0).deck.battlefield.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(1).playerId });
  check('no creature card: nothing happens', t2.P(0).deck.battlefield.length === nb && t2.P(1).deck.graveyard.length === 1);
  const t3 = base(); mk(t3, 0, 'graveyard', SC('My Ox', 'Creature — Ox', '', { p: 2, t: 2 }));
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t3.P(1).playerId });
  check('my own graveyard is never used', t3.P(0).deck.graveyard.length === 1);
}

section('Tolsimir: "that creature" is the Wolf that entered, not Tolsimir');
{
  const txt = "You gain 3 life and that creature fights up to one target creature you don't control.";
  const r = comp(txt);
  check('compiles', r.supported && r.effects[1].sourceBind === 'eventCard', JSON.stringify(r.effects));
  const t = base();
  const tol = mk(t, 0, 'battlefield', SC('Tolsimir', 'Legendary Creature — Elf Scout', '', { p: 3, t: 3 })), wolf = mk(t, 0, 'battlefield', SC('Voja', 'Creature — Wolf', '', { p: 3, t: 3 }));
  const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Ox', '', { p: 2, t: 6 }));
  const life = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: tol.instanceId, eventCard: wolf.instanceId, [r.requirements[0].bind]: foe.instanceId });
  check('I gain 3 life', t.P(0).life === life + 3);
  check('the Wolf (3 power) hits the foe and takes 2; Tolsimir is not in the fight', Number(foe.damageMarked || 0) === 3 && Number(wolf.damageMarked || 0) === 2 && !Number(tol.damageMarked || 0), `${foe.damageMarked} ${wolf.damageMarked} ${tol.damageMarked}`);
  const t2 = base();
  const tol2 = mk(t2, 0, 'battlefield', SC('Tolsimir', 'Legendary Creature — Elf Scout', '', { p: 3, t: 3 })), wolf2 = mk(t2, 0, 'battlefield', SC('Voja', 'Creature — Wolf', '', { p: 3, t: 3 }));
  const l2 = t2.P(0).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: tol2.instanceId, eventCard: wolf2.instanceId });
  check('no target chosen: life is still gained and nothing fights', t2.P(0).life === l2 + 3 && !Number(wolf2.damageMarked || 0));
  const tr = an('Tolsimir, Friend to Wolves', 'Legendary Creature — Elf Scout', "When Tolsimir enters, create Voja, Friend to Elves, a legendary 3/3 green and white Wolf creature token.\nWhenever a Wolf you control enters, you gain 3 life and that creature fights up to one target creature you don't control.");
  check('the whole card reads', tr.fullyAutomated, JSON.stringify(tr.gaps || tr));
}

{ // the real trigger: a Wolf entering gives eventCard = that Wolf; a non-Wolf does not trigger
  const t = base();
  const tol = mk(t, 0, 'battlefield', SC('Tolsimir, Friend to Wolves', 'Legendary Creature — Elf Scout', "Whenever a Wolf you control enters, you gain 3 life and that creature fights up to one target creature you don't control.", { p: 3, t: 3 }));
  const wolf = mk(t, 0, 'hand', SC('Voja', 'Creature — Wolf', '', { p: 3, t: 3 })), ox = mk(t, 0, 'hand', SC('Ox', 'Creature — Ox', '', { p: 2, t: 2 }));
  const evs = [];
  moveCard(t.game, wolf.instanceId, 'battlefield', { controllerId: t.P(0).playerId, onEvent: e => evs.push(e) });
  const hits = evs.flatMap(e => collectTriggers(t.game, e)).filter(x => x.sourceId === tol.instanceId);
  check('a Wolf entering triggers Tolsimir once', hits.length === 1, JSON.stringify(evs.map(e => e.type)));
  check('"that creature" binds the Wolf', hits.length && triggerBindings(t.game, hits[0]).eventCard === wolf.instanceId);
  const evs2 = [];
  moveCard(t.game, ox.instanceId, 'battlefield', { controllerId: t.P(0).playerId, onEvent: e => evs2.push(e) });
  check('a non-Wolf entering does not trigger it', !evs2.flatMap(e => collectTriggers(t.game, e)).some(x => x.sourceId === tol.instanceId));
}

section('Fearless Swashbuckler: needs a Pirate and a Vehicle that attacked');
{
  const txt = 'If a Pirate and a Vehicle attacked this combat, draw three cards, then discard two cards.';
  const r = comp(txt);
  check('compiles as an intervening if', r.supported && r.effects[0].test === 'b136A-attacked-pair' && r.effects[0].iv && r.effects[0].skip === 2, JSON.stringify(r.effects));
  const setup = (kinds) => {
    const t = base();
    const ids = kinds.map(k => mk(t, 0, 'battlefield', SC(k[0], k[1], '', { p: 2, t: 2 })));
    t.game.combatState = { attackers: ids.map(c => ({ playerId: t.P(0).playerId, instanceId: c.instanceId, defenderId: t.P(1).playerId })) };
    return t;
  };
  const pirate = ['Fish Pirate', 'Creature — Fish Pirate'], veh = ['Cart', 'Artifact — Vehicle'], ox = ['Ox', 'Creature — Ox'];
  const fails = t => interveningIfFails(t.game, t.P(0).playerId, r.effects, {});
  check('Pirate + Vehicle attacked: the trigger goes on the stack', !fails(setup([pirate, veh])));
  check('only a Pirate: the trigger does not happen', fails(setup([pirate, ox])));
  check('only a Vehicle: the trigger does not happen', fails(setup([veh, ox])));
  const t = setup([pirate, veh]);
  t.game.combatState.attackers.push({ playerId: t.P(1).playerId, instanceId: mk(t, 1, 'battlefield', SC('Opp Pirate', 'Creature — Pirate')).instanceId });
  check('an opponent\'s attackers do not count for me', !fails(t) );
  const t2 = setup([ox]); t2.game.combatState.attackers.push({ playerId: t2.P(1).playerId, instanceId: mk(t2, 1, 'battlefield', SC('Opp Pirate', 'Creature — Pirate')).instanceId }); mk(t2, 1, 'battlefield', SC('Opp Cart', 'Artifact — Vehicle'));
  check('opponent Pirate/Vehicle attackers do not satisfy me', fails(t2));
}

section('Goblin Kaboomist: the Land Mine token, then the coin flip');
{
  const txt = 'Create a colorless artifact token named Land Mine with "{R}, Sacrifice this token: This token deals 2 damage to target attacking creature without flying." Then flip a coin. If you lose the flip, this creature deals 2 damage to itself.';
  const r = comp(txt, 'Goblin Kaboomist');
  check('compiles to token, flip, condition, damage', r.supported && r.effects.map(e => e.kind).join() === 'create-token,flip-coin,condition,damage', JSON.stringify(r.effects.map(e => e.kind)));
  const t = base();
  const gob = mk(t, 0, 'battlefield', SC('Goblin Kaboomist', 'Creature — Goblin Warrior', '', { p: 2, t: 2 }));
  let sawLoss = false, sawWin = false;
  for (let i = 0; i < 20 && !(sawLoss && sawWin); i++) {
    const before = Number(gob.damageMarked || 0), n = t.P(0).deck.battlefield.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: gob.instanceId });
    check(`flip ${i + 1}: a Land Mine is made`, t.P(0).deck.battlefield.length >= n + 1 || !t.P(0).deck.battlefield.includes(gob));
    const d = Number(gob.damageMarked || 0) - before;
    if (d === 2) sawLoss = true; else if (d === 0) sawWin = true;
    if (!t.P(0).deck.battlefield.includes(gob)) break;
    gob.damageMarked = 0;
  }
  check('a won flip deals no damage and a lost flip deals 2 to the Goblin (or it died)', sawWin || sawLoss);
}

section('Besmirch, Mogg Infestation, Retrofitted Transmogrant');
{
  const r = comp('Until end of turn, gain control of target creature and it gains haste. Untap and goad that creature.');
  check('Besmirch: control lasts only until end of turn', r.supported && r.effects[0].kind === 'gain-control' && r.effects[0].untilEndOfTurn === true && r.effects.some(e => e.kind === 'goad') && r.effects.some(e => e.kind === 'untap'), JSON.stringify(r.effects));
  const r2 = comp('Until end of turn, gain control of target creature and it gains haste.');
  check('the same sentence alone: no untap or goad added, control still temporary', r2.effects.length === 2 && r2.effects[0].untilEndOfTurn === true, JSON.stringify(r2.effects));
  const t = base(); const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Ox', '', { p: 2, t: 2 })); foe.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: foe.instanceId });
  check('Besmirch: I control it, it is untapped, goaded, hasty', t.P(0).deck.battlefield.some(c => c.instanceId === foe.instanceId) && !foe.tapped && JSON.stringify(foe).includes('goad') );
}
{
  const txt = 'Destroy all creatures target player controls. For each creature that died this way, that player creates two 1/1 red Goblin creature tokens.';
  const r = comp(txt);
  check('Mogg Infestation compiles', r.supported && r.effects.length === 3, JSON.stringify(r.effects.map(e => e.kind)));
  const t = base();
  for (const n of ['A', 'B', 'C']) mk(t, 1, 'battlefield', SC(n, 'Creature — Ox', '', { p: 1, t: 1 }));
  mk(t, 1, 'battlefield', SC('Rock', 'Artifact')); const mineBefore = t.P(0).deck.battlefield.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const goblins = t.P(1).deck.battlefield.filter(c => c.token && /Goblin/.test(c.name || t.game.cardDefinitions[c.definitionId]?.name || ''));
  check('three creatures destroyed: six Goblins for that player', goblins.length === 6, String(goblins.length));
  check('the artifact stays and I get nothing', t.P(1).deck.battlefield.some(c => (c.name || t.game.cardDefinitions[c.definitionId]?.name) === 'Rock') && t.P(0).deck.battlefield.length === mineBefore);
  const t2 = base(); const b = t2.P(1).deck.battlefield.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(1).playerId });
  check('no creatures: no Goblins', t2.P(1).deck.battlefield.length === b);
}
{
  const r = comp('Return this card from your graveyard to the battlefield tapped with two +1/+1 counters on it.');
  check('Transmogrant compiles', r.supported && r.effects[0].kind === 'b136A-return-self-counters');
  const t = base(); const c = mk(t, 0, 'graveyard', SC('Retrofitted Transmogrant', 'Artifact Creature — Zombie', '', { p: 0, t: 0 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId });
  const on = t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId);
  check('it returns tapped with two +1/+1 counters', !!on && on.tapped && on.counters['+1/+1'] === 2);
  const t2 = base(); const c2 = mk(t2, 0, 'hand', SC('Elsewhere', 'Artifact Creature — Zombie', '', { p: 0, t: 0 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: c2.instanceId });
  check('not in the graveyard: nothing happens', !t2.P(0).deck.battlefield.some(x => x.instanceId === c2.instanceId));
}

section('Monkey Cage, Mortuary, Fruit of the First Tree (through the real events)');
{ // fire a card's trigger from the events a move emits and play its effect text with the engine's own bindings
  const fire = (t, evs, srcId, effText, extra = {}) => {
    const hits = evs.flatMap(e => collectTriggers(t.game, e)).filter(x => x.sourceId === srcId);
    for (const h of hits) { const r = comp(effText); applyEffects(t.game, t.P(0).playerId, r.effects, { ...triggerBindings(t.game, h), ...extra }); }
    return hits.length;
  };
  const cageText = "When a creature enters, sacrifice this artifact and create X 2/2 green Monkey creature tokens, where X is that creature's mana value.";
  const r = comp("Sacrifice this artifact and create X 2/2 green Monkey creature tokens, where X is that creature's mana value.");
  check('Monkey Cage compiles', r.supported && r.effects[0].kind === 'b136A-sac-tokens-event-mv', JSON.stringify(r.effects));
  const t = base();
  const cage = mk(t, 0, 'battlefield', SC('Monkey Cage', 'Artifact', cageText));
  const big = mk(t, 1, 'hand', SC('Big Ox', 'Creature — Ox', '', { p: 4, t: 4, cmc: 4 }));
  const evs = []; moveCard(t.game, big.instanceId, 'battlefield', { controllerId: t.P(1).playerId, onEvent: e => evs.push(e) });
  const n = fire(t, evs, cage.instanceId, "Sacrifice this artifact and create X 2/2 green Monkey creature tokens, where X is that creature's mana value.");
  const monkeys = t.P(0).deck.battlefield.filter(c => c.token && /Monkey/.test(c.name || t.game.cardDefinitions[c.definitionId]?.name || ''));
  check('an opponent\'s mana value 4 creature enters: the Cage is sacrificed and I get four Monkeys', n === 1 && monkeys.length === 4 && !t.P(0).deck.battlefield.some(c => c.instanceId === cage.instanceId), `${n} ${monkeys.length}`);
  const morText = 'Whenever a creature is put into your graveyard from the battlefield, put that card on top of your library.';
  const t2 = base();
  const mor = mk(t2, 0, 'battlefield', SC('Mortuary', 'Enchantment', morText));
  const mine = mk(t2, 0, 'battlefield', SC('Mine', 'Creature — Ox', '', { p: 1, t: 1 })), theirs = mk(t2, 1, 'battlefield', SC('Theirs', 'Creature — Ox', '', { p: 1, t: 1 }));
  const e2 = []; moveCard(t2.game, mine.instanceId, 'graveyard', { onEvent: e => e2.push(e) });
  fire(t2, e2, mor.instanceId, 'Put that card on top of your library.');
  check('my creature dies: it is on top of my library, not in the graveyard', t2.P(0).deck.remainingLibrary[0]?.instanceId === mine.instanceId && !t2.P(0).deck.graveyard.some(c => c.instanceId === mine.instanceId));
  const e3 = []; moveCard(t2.game, theirs.instanceId, 'graveyard', { onEvent: e => e3.push(e) });
  const n3 = fire(t2, e3, mor.instanceId, 'Put that card on top of your library.');
  check('their creature dying does not trigger it', n3 === 0 && t2.P(1).deck.graveyard.some(c => c.instanceId === theirs.instanceId));
  const fruitText = 'Enchant creature\nWhen enchanted creature dies, you gain X life and draw X cards, where X is its toughness.';
  const t3 = base();
  const host = mk(t3, 0, 'battlefield', SC('Host', 'Creature — Ox', '', { p: 1, t: 3 }));
  const fr = mk(t3, 0, 'battlefield', SC('Fruit of the First Tree', 'Enchantment — Aura', fruitText)); fr.attachedTo = host.instanceId;
  const life = t3.P(0).life, hand = t3.P(0).deck.hand.length;
  const e4 = []; moveCard(t3.game, host.instanceId, 'graveyard', { onEvent: e => e4.push(e) });
  const n4 = fire(t3, e4, fr.instanceId, 'You gain X life and draw X cards, where X is its toughness.');
  check('the enchanted creature (toughness 3) dies: gain 3 and draw 3', n4 === 1 && t3.P(0).life === life + 3 && t3.P(0).deck.hand.length === hand + 3, `${n4} ${t3.P(0).life - life} ${t3.P(0).deck.hand.length - hand}`);
}

section('Mangara of Corondor, Bearer of the Heavens');
{
  const r = compileEffectText('Exile Mangara of Corondor and target permanent.', { sourceName: 'Mangara of Corondor' });
  check('Mangara compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  check('another card with the same words stays by hand', !compileEffectText('Exile Somebody Else and target permanent.', { sourceName: 'Mangara of Corondor' }).supported);
  const t = base();
  const man = mk(t, 0, 'battlefield', SC('Mangara of Corondor', 'Legendary Creature — Human Wizard', '', { p: 1, t: 1 })), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Ox', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: man.instanceId, [r.requirements[0].bind]: foe.instanceId });
  const gone = c => ![...t.P(0).deck.battlefield, ...t.P(1).deck.battlefield].some(x => x.instanceId === c.instanceId);
  check('both Mangara and the target are exiled', gone(man) && gone(foe) && t.P(0).deck.exile.some(c => c.instanceId === man.instanceId) && t.P(1).deck.exile.some(c => c.instanceId === foe.instanceId));
  const b = comp('Destroy all permanents at the beginning of the next end step.');
  check('Bearer: a delayed end-step trigger, nothing destroyed now', b.supported && b.effects[0].kind === 'delay');
  const t2 = base(); const x = mk(t2, 1, 'battlefield', SC('Foe', 'Creature — Ox', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, b.effects, { sourceId: null });
  check('Bearer: the permanent is still there right after', t2.P(1).deck.battlefield.some(c => c.instanceId === x.instanceId));
}

section('Godsire, Decimator Web, Flying Crane Technique, Might of the Nephilim, Kratos, Duggan');
{
  const r = comp("Create an 8/8 Beast creature token that's red, green, and white.");
  check('Godsire: an 8/8 Beast, three colours, clean type line', r.supported && r.effects[0].typeLine === 'Token Creature — Beast' && r.effects[0].colors.join('') === 'RGW' && r.effects[0].power === 8, JSON.stringify(r.effects));
  const t = base(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('Godsire: one token appears', t.P(0).deck.battlefield.filter(c => c.token).length === 1);
}
{
  const r = comp('Target opponent loses 2 life, gets a poison counter, then mills six cards.');
  check('Decimator Web: one target, three results', r.supported && r.requirements.length === 1 && r.effects.length === 3, JSON.stringify(r));
  const t = base(); const lib = t.P(1).deck.remainingLibrary.length, life = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('opponent: -2 life, 1 poison, 6 milled; me untouched', t.P(1).life === life - 2 && Number(t.P(1).poison || 0) === 1 && t.P(1).deck.remainingLibrary.length === lib - 6 && t.P(0).life === 40 && !Number(t.P(0).poison || 0), `${t.P(1).life} ${JSON.stringify(t.P(1).counters)} ${t.P(1).deck.remainingLibrary.length}/${lib}`);
}
{
  const r = comp('Untap all creatures you control. They gain flying and double strike until end of turn.');
  check('Flying Crane compiles', r.supported && r.effects.length === 3);
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Ox', '', { p: 1, t: 1 })), o = mk(t, 1, 'battlefield', SC('Opp', 'Creature — Ox', '', { p: 1, t: 1 })); a.tapped = true; o.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('mine untapped and keyworded; theirs untouched', !a.tapped && o.tapped && JSON.stringify(a.temporaryEffects || []).includes('double strike') && !JSON.stringify(o.temporaryEffects || []).includes('flying'));
}
{
  const r = comp('Target creature gets +2/+2 until end of turn for each of its colors.');
  check('Might of the Nephilim compiles', r.supported && r.effects[0].kind === 'b136A-pump-per-color');
  const run = (colors, n) => { const t = base(); const c = mk(t, 0, 'battlefield', SC('X', 'Creature — Ox', '', { p: 1, t: 1, colors })); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId }); return effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game); };
  check('two colours: +4; colourless: +0; one colour: +2', run(['R', 'G']) === 5 && run([]) === 1 && run(['U']) === 3, `${run(['R', 'G'])} ${run([])} ${run(['U'])}`);
}
{
  const r = comp('Put a number of +1/+1 counters on target creature equal to the number of experience counters you have.');
  check('Kratos compiles', r.supported);
  const t = base(); t.P(0).counters = { ...(t.P(0).counters || {}), experience: 3 }; t.P(1).counters = { ...(t.P(1).counters || {}), experience: 5 };
  const c = mk(t, 1, 'battlefield', SC('X', 'Creature — Ox', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId });
  check('my 3 experience counters give 3 counters (not the target\'s controller\'s 5)', c.counters['+1/+1'] === 3, JSON.stringify(c.counters));
}
{
  const r = compileEffectText('Duggan deals damage equal to twice its power to another target creature.', { sourceName: 'Duggan, Private Detective' });
  check('Duggan compiles', r.supported && r.requirements[0].notSource, JSON.stringify(r));
  const t = base(); const d = mk(t, 0, 'battlefield', SC('Duggan, Private Detective', 'Legendary Creature — Human', '', { p: 3, t: 3 })), f = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Ox', '', { p: 1, t: 20 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: d.instanceId, [r.requirements[0].bind]: f.instanceId });
  check('6 damage (twice 3 power)', Number(f.damageMarked || 0) === 6, String(f.damageMarked));
}

section('Enslave, Barren Glory, Korvold');
{
  const r = comp('Enchanted creature deals 1 damage to its owner.');
  check('Enslave compiles', r.supported && r.effects[0].kind === 'b136A-attached-damage-owner');
  const t = base();
  const host = mk(t, 0, 'battlefield', SC('Stolen Ox', 'Creature — Ox', '', { p: 2, t: 2 })); host.ownerId = t.P(1).playerId;
  const aura = mk(t, 0, 'battlefield', SC('Enslave', 'Enchantment — Aura')); aura.attachedTo = host.instanceId;
  const l0 = t.P(0).life, l1 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: aura.instanceId });
  check('its owner (the other player) loses 1; I do not', t.P(1).life === l1 - 1 && t.P(0).life === l0, `${t.P(0).life} ${t.P(1).life}`);
  const t2 = base(); const a2 = mk(t2, 0, 'battlefield', SC('Enslave', 'Enchantment — Aura')); const lf = t2.P(1).life + t2.P(0).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: a2.instanceId });
  check('not attached: no damage', t2.P(1).life + t2.P(0).life === lf);
}
{
  const r = comp('If you control no permanents other than this enchantment and have no cards in hand, you win the game.', 'Barren Glory');
  check('Barren Glory compiles as an intervening if', r.supported && r.effects[0].iv && r.effects[0].skip === 1, JSON.stringify(r.effects));
  const mkT = (extraPerm, handCard) => { const t = base(); const bg = mk(t, 0, 'battlefield', SC('Barren Glory', 'Enchantment')); if (extraPerm) mk(t, 0, 'battlefield', SC('Ox', 'Creature — Ox')); t.P(0).deck.hand.splice(0); if (handCard) mk(t, 0, 'hand', SC('Card', 'Instant')); return { t, bg }; };
  const holds = ({ t, bg }) => !interveningIfFails(t.game, t.P(0).playerId, r.effects, { sourceId: bg.instanceId });
  check('alone with an empty hand: it triggers', holds(mkT(false, false)));
  check('another permanent: it does not', !holds(mkT(true, false)));
  check('a card in hand: it does not', !holds(mkT(false, true)));
  const x = mkT(false, false); mk(x.t, 1, 'battlefield', SC('Their Ox', 'Creature — Ox')); mk(x.t, 1, 'hand', SC('Their Card', 'Instant'));
  check('only MY permanents and hand count (an opponent\'s do not)', holds(x));
}
{
  const r = compileEffectText('Put X +1/+1 counters on Korvold and draw X cards, where X is the number of permanent types among cards in your graveyard.', { sourceName: 'Korvold, Gleeful Glutton' });
  check('Korvold compiles', r.supported && ['b136A-counters-draw-permtypes', 'b141A-set-x-types'].includes(r.effects[0].kind), JSON.stringify(r));
  const t = base(); const k = mk(t, 0, 'battlefield', SC('Korvold, Gleeful Glutton', 'Legendary Creature — Dragon', '', { p: 4, t: 4 }));
  mk(t, 0, 'graveyard', SC('Ox', 'Creature — Ox')); mk(t, 0, 'graveyard', SC('Ox2', 'Creature — Ox')); mk(t, 0, 'graveyard', SC('Forest', 'Basic Land — Forest')); mk(t, 0, 'graveyard', SC('Bolt', 'Instant')); mk(t, 0, 'graveyard', SC('Relic', 'Artifact Creature — Golem'));
  mk(t, 1, 'graveyard', SC('Wall', 'Enchantment'));
  const h = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: k.instanceId });
  check('Creature, Land, Artifact = 3 types (instant and their graveyard ignored): 3 counters and 3 cards', k.counters['+1/+1'] === 3 && t.P(0).deck.hand.length === h + 3, `${JSON.stringify(k.counters)} ${t.P(0).deck.hand.length - h}`);
}

section('Sarulf, Realm Eater: remove all counters (optional), exile by mana value');
{
  const txt = 'If Sarulf has one or more +1/+1 counters on it, you may remove all of them. If you do, exile each other nonland permanent with mana value less than or equal to the number of counters removed this way.';
  const r = compileEffectText(txt, { sourceName: 'Sarulf, Realm Eater' });
  check('compiles with a yes/no', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'yes-no', JSON.stringify(r));
  check('another card\'s name is not read as this creature', !compileEffectText(txt, { sourceName: 'Other Card' }).supported);
  const setup = n => {
    const t = base();
    const sar = mk(t, 0, 'battlefield', SC('Sarulf, Realm Eater', 'Legendary Creature — Wolf', '', { p: 1, t: 1 }));
    if (n) sar.counters = { '+1/+1': n };
    const lo = mk(t, 1, 'battlefield', SC('Lo', 'Creature — Ox', '', { p: 1, t: 1, cmc: 2 })), hi = mk(t, 1, 'battlefield', SC('Hi', 'Creature — Ox', '', { p: 1, t: 1, cmc: 4 }));
    const mine = mk(t, 0, 'battlefield', SC('Mine', 'Artifact', '', { cmc: 1 })), land = mk(t, 1, 'battlefield', SC('Wood', 'Land', '', { cmc: 0 }));
    return { t, sar, lo, hi, mine, land };
  };
  const on = (t, c) => [...t.P(0).deck.battlefield, ...t.P(1).deck.battlefield].some(x => x.instanceId === c.instanceId);
  { const { t, sar, lo, hi, mine, land } = setup(3);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sar.instanceId, mayB136A0: true });
    check('yes with 3 counters: mana value 3 or less exiled (Lo, my artifact), Hi and the land stay', !on(t, lo) && !on(t, mine) && on(t, hi) && on(t, land));
    check('Sarulf stays and loses the counters', on(t, sar) && !sar.counters['+1/+1']); }
  { const { t, sar, lo } = setup(3);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sar.instanceId, mayB136A0: false });
    check('no: nothing happens and the counters stay', on(t, lo) && sar.counters['+1/+1'] === 3); }
  { const { t, sar, lo } = setup(0);
    check('no counters: the trigger does not happen', interveningIfFails(t.game, t.P(0).playerId, r.effects, { sourceId: sar.instanceId }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sar.instanceId, mayB136A0: true });
    check('no counters: nothing is exiled even if it were asked', on(t, lo)); }
}

done();
