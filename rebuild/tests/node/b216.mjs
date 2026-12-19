// Phase 14 batch 148 (agent B): wordings read by effects-b148B.js. Each one is played through the real engine, with a negative case where it matters.
//   node tests/node/b216.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b216-def-${++uid}`;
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
const fire = (t, r, binds = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, ...binds, onEvent: e => queueTriggers(t.game, e) });
const crit = (t, i, name, type, text, x) => mk(t, i, 'battlefield', SC(name, type, text, { p: 2, t: 2, ...x }));
const auto = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))).fullyAutomated;
const inBf = (t, i, c) => t.P(i).deck.battlefield.includes(c);

section('Unnerving Assault: each colour half is checked on its own');
{
  const txt = 'Creatures your opponents control get -1/-0 until end of turn if {U} was spent to cast this spell, and creatures you control get +1/+0 until end of turn if {R} was spent to cast this spell.';
  const r = comp(txt, 'Unnerving Assault');
  check('supported', r.supported && r.effects.length === 4, JSON.stringify(r.effects));
  for (const [spent, mine, foe] of [[['U'], 2, 1], [['R'], 3, 2], [['U', 'R'], 3, 1], [[], 2, 2]]) {
    const t = base(), spell = mk(t, 0, 'hand', SC('Unnerving Assault', 'Instant', txt)); spell.colorsSpent = spent;
    const a = crit(t, 0, 'Mine', 'Creature — Bear', ''), b = crit(t, 1, 'Foe', 'Creature — Bear', '');
    fire(t, r, { sourceId: spell.instanceId });
    check(`spent ${spent.join('') || 'nothing'}: mine ${mine}, foe ${foe}`, effectivePower(a, t.game.cardDefinitions[a.definitionId], t.game) === mine && effectivePower(b, t.game.cardDefinitions[b.definitionId], t.game) === foe, `${effectivePower(a, t.game.cardDefinitions[a.definitionId], t.game)} ${effectivePower(b, t.game.cardDefinitions[b.definitionId], t.game)}`);
  }
}

section('Return of the Nightstalkers: that subtype only, then your Swamps are destroyed');
{
  const txt = 'Return all Nightstalker permanent cards from your graveyard to the battlefield. Then destroy all Swamps you control.';
  const r = comp(txt, 'Return of the Nightstalkers');
  check('supported', r.supported && r.effects.length === 2, JSON.stringify(r.effects));
  const t = base();
  const n1 = mk(t, 0, 'graveyard', SC('Night One', 'Creature — Nightstalker', '', { p: 1, t: 1 })), z = mk(t, 0, 'graveyard', SC('Zed', 'Creature — Zombie', '', { p: 1, t: 1 }));
  const theirs = mk(t, 1, 'graveyard', SC('Night Two', 'Creature — Nightstalker', '', { p: 1, t: 1 }));
  const sw = mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp')), fo = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), esw = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  fire(t, r);
  check('your Nightstalker returns', inBf(t, 0, n1));
  check('a Zombie and their Nightstalker stay', t.P(0).deck.graveyard.includes(z) && t.P(1).deck.graveyard.includes(theirs));
  check('your Swamp is destroyed, your Forest and their Swamp stay', !inBf(t, 0, sw) && inBf(t, 0, fo) && inBf(t, 1, esw));
}

section('Rakalite: shield, then it returns to hand at the next end step');
{
  const txt = 'Prevent the next 1 damage that would be dealt to any target this turn. Return this artifact to its owner\'s hand at the beginning of the next end step.';
  const r = comp(txt, 'Rakalite');
  check('supported with a target and a delayed return', r.supported && r.requirements.length === 1 && r.effects.some(e => e.kind === 'delay'), JSON.stringify(r.effects));
  const t = base(), rak = mk(t, 0, 'battlefield', SC('Rakalite', 'Artifact', txt)), bear = crit(t, 0, 'Bear', 'Creature — Bear', '');
  fire(t, r, { sourceId: rak.instanceId, [r.requirements[0].bind]: bear.instanceId });
  check('a shield was left on the Bear', (t.game.damagePrevention || []).some(s => s.targetId === bear.instanceId && s.amount === 1), JSON.stringify(t.game.damagePrevention));
  const d = (t.game.delayedTriggers || []).at(-1);
  check('a delayed return at the end step', d?.when?.event === 'end-step' && d.effects[0]?.kind === 'bounce' && d.effects[0].targetId === rak.instanceId, JSON.stringify(d));
  applyEffects(t.game, t.P(0).playerId, d.effects, { sourceId: d.sourceId });
  check('it returns to its owner\'s hand', t.P(0).deck.hand.includes(rak) && !inBf(t, 0, rak));
}

section('Chimeric Sphere / Chariot of the Sun: loses a keyword, base toughness');
{
  const r = comp('Until end of turn, this artifact becomes a 3/2 Construct artifact creature and loses flying.', 'Chimeric Sphere');
  check('Sphere supported', r.supported && r.effects.length === 2, JSON.stringify(r.effects));
  const t = base(), s = mk(t, 0, 'battlefield', SC('Chimeric Sphere', 'Artifact', ''));
  fire(t, comp('Until end of turn, this artifact becomes a 2/1 Construct artifact creature with flying.', 'Chimeric Sphere'), { sourceId: s.instanceId });
  const dd = () => definitionFor(t.game, s);
  check('first ability: flying 2/1', hasKeyword(s, dd(), 'flying', t.game) && effectivePower(s, dd(), t.game) === 2, `${effectivePower(s, dd(), t.game)}`);
  fire(t, r, { sourceId: s.instanceId });
  check('second ability: 3/2 and no flying', !hasKeyword(s, dd(), 'flying', t.game) && effectivePower(s, dd(), t.game) === 3 && effectiveToughness(s, dd(), t.game) === 2, `${effectivePower(s, dd(), t.game)}/${effectiveToughness(s, dd(), t.game)}`);
}
{
  const r = comp('Until end of turn, target creature you control gains flying and has base toughness 1.', 'Chariot of the Sun');
  check('Chariot supported with a "you control" target', r.supported && r.requirements.length === 1 && /you control/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  const t = base(), big = crit(t, 0, 'Big', 'Creature — Giant', '', { p: 4, t: 5 });
  fire(t, r, { [r.requirements[0].bind]: big.instanceId });
  const d = definitionFor(t.game, big);
  check('flying, toughness 1, power stays 4', hasKeyword(big, d, 'flying', t.game) && effectiveToughness(big, d, t.game) === 1 && effectivePower(big, d, t.game) === 4, `${effectivePower(big, d, t.game)}/${effectiveToughness(big, d, t.game)}`);
}

section('Saprazzan Outrigger: put it on top of its owner\'s library at end of combat');
{
  const txt = 'When this creature attacks or blocks, put it on top of its owner\'s library at end of combat.';
  const t = base(), o = crit(t, 0, 'Saprazzan Outrigger', 'Creature — Merfolk', txt);
  const r = comp('Put it on top of its owner\'s library at end of combat.', 'Saprazzan Outrigger');
  check('supported', r.supported && r.effects.length === 1 && r.effects[0].kind === 'delay', JSON.stringify(r.effects));
  check('the card as a whole is automatic', auto('Saprazzan Outrigger', 'Creature — Merfolk', txt, { p: 2, t: 2 }));
  fire(t, r, { sourceId: o.instanceId });
  const d = (t.game.delayedTriggers || []).at(-1);
  check('a delayed effect for end of combat', d?.when?.event === 'end-combat', JSON.stringify(d?.when));
  applyEffects(t.game, t.P(0).playerId, d.effects, { sourceId: d.sourceId });
  check('it goes on top of its owner\'s library', t.P(0).deck.remainingLibrary[0] === o && !inBf(t, 0, o));
}

section('Elvish Healer: 1 damage prevented, 2 if the target is a green creature');
{
  const r = comp('Prevent the next 1 damage that would be dealt to any target this turn. If it\'s a green creature, prevent the next 2 damage instead.', 'Elvish Healer');
  check('supported, one target', r.supported && r.requirements.length === 1, JSON.stringify(r.effects));
  const shield = (t, id) => (t.game.damagePrevention || []).filter(s => s.targetId === id).map(s => s.amount);
  const t = base(), g = crit(t, 0, 'Elf', 'Creature — Elf', '', { colors: ['G'] }), w = crit(t, 0, 'Soldier', 'Creature — Human', '', { colors: ['W'] });
  fire(t, r, { [r.requirements[0].bind]: g.instanceId }); fire(t, r, { [r.requirements[0].bind]: w.instanceId }); fire(t, r, { [r.requirements[0].bind]: t.P(1).playerId });
  check('green creature: 2', JSON.stringify(shield(t, g.instanceId)) === '[2]', JSON.stringify(shield(t, g.instanceId)));
  check('white creature: 1', JSON.stringify(shield(t, w.instanceId)) === '[1]', JSON.stringify(shield(t, w.instanceId)));
  check('a player: 1', JSON.stringify(shield(t, t.P(1).playerId)) === '[1]', JSON.stringify(shield(t, t.P(1).playerId)));
}

section('Selfless Exorcist: the exiled card deals its power to this creature');
{
  const r = comp('Exile target creature card from a graveyard. That card deals damage equal to its power to this creature.', 'Selfless Exorcist');
  check('supported, one graveyard target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-target', JSON.stringify(r.requirements));
  const t = base(), ex = crit(t, 0, 'Selfless Exorcist', 'Creature — Human Cleric', '', { p: 2, t: 6 }), v = mk(t, 1, 'graveyard', SC('Victim', 'Creature — Ogre', '', { p: 4, t: 4 }));
  fire(t, r, { sourceId: ex.instanceId, [r.requirements[0].bind]: v.instanceId });
  check('the card is exiled', t.P(1).deck.exile.includes(v));
  check('4 damage on the Exorcist (its own damage, not the card\'s toughness)', Number(ex.damageMarked || 0) === 4, String(ex.damageMarked));
}

section('Disorder: each white creature and each player who controls one');
{
  const r = comp('Disorder deals 2 damage to each white creature and each player who controls a white creature.', 'Disorder');
  check('supported', r.supported, JSON.stringify(r.effects));
  const t = base(), w = crit(t, 1, 'Soldier', 'Creature — Human', '', { colors: ['W'], p: 2, t: 3 }), g = crit(t, 0, 'Elf', 'Creature — Elf', '', { colors: ['G'], p: 2, t: 3 });
  const l0 = t.P(0).life, l1 = t.P(1).life;
  fire(t, r, { sourceId: null });
  check('the white creature is hit, the green one is not', Number(w.damageMarked || 0) === 2 && Number(g.damageMarked || 0) === 0, `${w.damageMarked} ${g.damageMarked}`);
  check('the opponent who controls it loses 2, you do not', t.P(1).life === l1 - 2 && t.P(0).life === l0, `${t.P(0).life}/${t.P(1).life}`);
  const t2 = base(), l = t2.P(1).life; crit(t2, 0, 'Elf', 'Creature — Elf', '', { colors: ['G'] });
  fire(t2, r);
  check('no white creature: nobody loses life', t2.P(0).life === 40 && t2.P(1).life === l);
  const t3 = base(), w3 = crit(t3, 1, 'Dies', 'Creature — Human', '', { colors: ['W'], p: 1, t: 1 }); const lf = t3.P(1).life;
  fire(t3, r);
  check('a white creature that dies from it still counts for its controller', t3.P(1).life === lf - 2, String(t3.P(1).life));
}

section('Reign of Terror: the colour is asked; no regeneration; 2 life per creature');
{
  const txt = 'Destroy all green creatures or all white creatures. They can\'t be regenerated. You lose 2 life for each creature that died this way.';
  const r = comp(txt, 'Reign of Terror');
  check('supported with a yes/no', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'yes-no', JSON.stringify(r.requirements));
  for (const [yes, gone] of [[true, 'green'], [false, 'white']]) {
    const t = base(), g1 = crit(t, 0, 'G1', 'Creature — Elf', '', { colors: ['G'] }), g2 = crit(t, 1, 'G2', 'Creature — Elf', '', { colors: ['G'] }), w1 = crit(t, 1, 'W1', 'Creature — Human', '', { colors: ['W'] }), u1 = crit(t, 0, 'U1', 'Creature — Merfolk', '', { colors: ['U'] });
    const l = t.P(0).life;
    fire(t, r, { [r.requirements[0].bind]: yes });
    if (gone === 'green') check('yes: both green creatures die, white and blue stay', !inBf(t, 0, g1) && !inBf(t, 1, g2) && inBf(t, 1, w1) && inBf(t, 0, u1));
    else check('no: the white creature dies, green and blue stay', inBf(t, 0, g1) && inBf(t, 1, g2) && !inBf(t, 1, w1) && inBf(t, 0, u1));
    check(`${gone}: you lose 2 per creature that died`, t.P(0).life === l - (gone === 'green' ? 4 : 2), `${l} -> ${t.P(0).life}`);
  }
}

section('Hint of Insanity / Trapfinder\'s Trick: the rules text picks the discards');
{
  const r = comp('Target player reveals their hand. That player discards all nonland cards with the same name as another card in their hand.', 'Hint of Insanity');
  check('Hint supported', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r.effects));
  const t = base(), p1 = t.P(1); p1.deck.hand.splice(0);
  const a1 = mk(t, 1, 'hand', SC('Bolt', 'Instant')), a2 = mk(t, 1, 'hand', SC('Bolt', 'Instant')), b1 = mk(t, 1, 'hand', SC('Ox', 'Creature — Ox', '', { p: 1, t: 1 })), f1 = mk(t, 1, 'hand', SC('Forest', 'Basic Land — Forest')), f2 = mk(t, 1, 'hand', SC('Forest', 'Basic Land — Forest'));
  fire(t, r, { [r.requirements[0].bind]: p1.playerId });
  check('both Bolts go; the single Ox and the two Forests stay', p1.deck.graveyard.includes(a1) && p1.deck.graveyard.includes(a2) && p1.deck.hand.includes(b1) && p1.deck.hand.includes(f1) && p1.deck.hand.includes(f2), `${p1.deck.hand.length} in hand`);
  const r2 = comp('Target player reveals their hand and discards all Trap cards.', 'Trapfinder\'s Trick');
  check('Trapfinder\'s Trick supported', r2.supported && r2.requirements.length === 1, JSON.stringify(r2.effects));
  const t2 = base(), q = t2.P(1); q.deck.hand.splice(0);
  const trap = mk(t2, 1, 'hand', SC('Lure', 'Instant — Trap')), inst = mk(t2, 1, 'hand', SC('Bolt', 'Instant'));
  fire(t2, r2, { [r2.requirements[0].bind]: q.playerId });
  check('only the Trap is discarded', q.deck.graveyard.includes(trap) && q.deck.hand.includes(inst) && !q.deck.hand.includes(trap));
}

section('Kamahl\'s Sledge: threshold adds the damage to the creature\'s controller');
{
  const txt = 'Kamahl\'s Sledge deals 4 damage to target creature.\nThreshold — If there are seven or more cards in your graveyard, instead Kamahl\'s Sledge deals 4 damage to that creature and 4 damage to that creature\'s controller.';
  const r = comp(txt.replace('\n', ' '), 'Kamahl\'s Sledge');
  check('supported', r.supported && r.requirements.length === 1, JSON.stringify(r.effects));
  for (const [n, face] of [[3, 0], [7, 4]]) {
    const t = base(), c = crit(t, 1, 'Wall', 'Creature — Wall', '', { p: 0, t: 9 }), l = t.P(1).life;
    for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', SC('Junk' + i, 'Sorcery'));
    fire(t, r, { [r.requirements[0].bind]: c.instanceId });
    check(`${n} cards in your graveyard: creature takes 4, controller loses ${face}`, Number(c.damageMarked || 0) === 4 && t.P(1).life === l - face, `${c.damageMarked} ${t.P(1).life}`);
  }
}

section('Street Sweeper / Parallax Inhibitor / Psychic Transfer');
{
  const r = comp('Destroy all Auras attached to target land.', 'Street Sweeper');
  check('Street Sweeper supported', r.supported && r.requirements.length === 1 && /land/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  const t = base(), land = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')), other = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  const a1 = mk(t, 0, 'battlefield', SC('Wild Growth', 'Enchantment — Aura', 'Enchant land')), a2 = mk(t, 1, 'battlefield', SC('Fertile Ground', 'Enchantment — Aura', 'Enchant land')), a3 = mk(t, 0, 'battlefield', SC('Wild Growth', 'Enchantment — Aura', 'Enchant land')), eq = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment'));
  a1.attachedTo = land.instanceId; a2.attachedTo = land.instanceId; a3.attachedTo = other.instanceId; eq.attachedTo = land.instanceId;
  fire(t, r, { [r.requirements[0].bind]: land.instanceId });
  check('both Auras on the land are destroyed (any controller)', !inBf(t, 0, a1) && !inBf(t, 1, a2));
  check('an Aura on another land and a non-Aura stay', inBf(t, 0, a3) && inBf(t, 0, eq));
}
{
  const r = comp('Put a fade counter on each permanent with fading you control.', 'Parallax Inhibitor');
  check('supported', r.supported, JSON.stringify(r.effects));
  const t = base(), f = mk(t, 0, 'battlefield', SC('Fader', 'Enchantment', 'Fading 3')), p = mk(t, 0, 'battlefield', SC('Plain', 'Enchantment', '')), th = mk(t, 1, 'battlefield', SC('Theirs', 'Enchantment', 'Fading 3'));
  f.counters = { fade: 1 }; th.counters = { fade: 1 };
  fire(t, r);
  check('your fading permanent gets one; the plain one and theirs do not', f.counters.fade === 2 && !(p.counters?.fade) && th.counters.fade === 1, JSON.stringify([f.counters, p.counters, th.counters]));
}
{
  const r = comp('If the difference between your life total and target player\'s life total is 5 or less, exchange life totals with that player.', 'Psychic Transfer');
  check('supported', r.supported && r.requirements.length === 1, JSON.stringify(r.effects));
  for (const [mine, theirs, swap] of [[20, 25, true], [20, 26, false], [30, 25, true], [20, 14, false]]) {
    const t = base(); t.P(0).life = mine; t.P(1).life = theirs;
    fire(t, r, { [r.requirements[0].bind]: t.P(1).playerId });
    check(`${mine} vs ${theirs}: ${swap ? 'exchanged' : 'unchanged'}`, swap ? t.P(0).life === theirs && t.P(1).life === mine : t.P(0).life === mine && t.P(1).life === theirs, `${t.P(0).life}/${t.P(1).life}`);
  }
}

section('Wild Mammoth / Thoughtbound Primoc: the player with the most gains control');
{
  const r = comp('If a player controls more creatures than each other player, the player who controls the most creatures gains control of this creature.', 'Wild Mammoth');
  check('supported', r.supported && r.effects.length === 1, JSON.stringify(r.effects));
  const run = (mine, theirs) => { const t = base(), m = crit(t, 0, 'Wild Mammoth', 'Creature — Elephant', ''); for (let i = 0; i < mine - 1; i++) crit(t, 0, 'B' + i, 'Creature — Bear', ''); for (let i = 0; i < theirs; i++) crit(t, 1, 'F' + i, 'Creature — Bear', ''); fire(t, r, { sourceId: m.instanceId }); return inBf(t, 1, m) ? 'theirs' : 'mine'; };
  check('they control more: they take it', run(2, 3) === 'theirs');
  check('tied: it stays', run(2, 2) === 'mine');
  check('you control more: it stays', run(3, 2) === 'mine');
  const rw = comp('If a player controls more Wizards than each other player, the player who controls the most Wizards gains control of this creature.', 'Thoughtbound Primoc');
  const t = base(), p = crit(t, 0, 'Thoughtbound Primoc', 'Creature — Bird Beast', ''); crit(t, 1, 'W1', 'Creature — Human Wizard', ''); crit(t, 1, 'Bear', 'Creature — Bear', ''); crit(t, 1, 'Bear', 'Creature — Bear', ''); crit(t, 1, 'Bear', 'Creature — Bear', '');
  fire(t, rw, { sourceId: p.instanceId });
  check('Wizards only count Wizards: their one Wizard beats your none', inBf(t, 1, p));
  const t2 = base(), p2 = crit(t2, 0, 'Thoughtbound Primoc', 'Creature — Bird Beast', ''); crit(t2, 1, 'Bear', 'Creature — Bear', '');
  fire(t2, rw, { sourceId: p2.instanceId });
  check('no Wizards anywhere: it stays', inBf(t2, 0, p2));
}

section('Drekavac / Port Inspector / Retromancer');
{
  const r = comp('Sacrifice it unless you discard a noncreature card.', 'Drekavac');
  check('Drekavac: asks for a noncreature card', r.supported && r.requirements[0]?.kind === 'b101-hand-cards' && r.requirements[0].filter === 'noncreature', JSON.stringify(r.requirements));
  const t = base(); t.P(0).deck.hand.splice(0);
  const d = crit(t, 0, 'Drekavac', 'Creature — Beast', ''), spell = mk(t, 0, 'hand', SC('Shock', 'Instant')), ox = mk(t, 0, 'hand', SC('Ox', 'Creature — Ox', '', { p: 1, t: 1 }));
  fire(t, r, { sourceId: d.instanceId, [r.requirements[0].bind]: [spell.instanceId] });
  check('discarding the noncreature card keeps it', inBf(t, 0, d) && t.P(0).deck.graveyard.includes(spell) && t.P(0).deck.hand.includes(ox));
  const t2 = base(), d2 = crit(t2, 0, 'Drekavac', 'Creature — Beast', '');
  fire(t2, r, { sourceId: d2.instanceId, [r.requirements[0].bind]: [] });
  check('discarding nothing: it is sacrificed', !inBf(t2, 0, d2));
}
{
  const r = comp('You may look at defending player\'s hand.', 'Port Inspector');
  check('Port Inspector supported and bound to the defending player', r.supported && r.effects[0]?.playerBind === 'defendingPlayer', JSON.stringify(r.effects));
  const t = base(), pi = crit(t, 0, 'Port Inspector', 'Creature — Human', '');
  const b = triggerBindings(t.game, { sourceId: pi.instanceId, event: { type: 'blocks', sourceId: pi.instanceId, attackerId: pi.instanceId, blockerId: 'x', defenderId: t.P(1).playerId, controllerId: t.P(0).playerId } });
  check('the defending player is the opponent being attacked', b.defendingPlayer === t.P(1).playerId, String(b.defendingPlayer));
  const t2 = base();
  fire(t2, r, { defendingPlayer: t2.P(1).playerId });
  check('applies without error', true);
}
{
  const r = comp('This creature deals 3 damage to that spell or ability\'s controller.', 'Retromancer');
  check('Retromancer supported', r.supported && r.effects[0]?.bind === 'eventPlayer', JSON.stringify(r.effects));
  const t = base(), ret = crit(t, 0, 'Retromancer', 'Creature — Lizard Shaman', '', { p: 2, t: 2 });
  const b = triggerBindings(t.game, { sourceId: ret.instanceId, event: { type: 'becomes-target', sourceId: ret.instanceId, controllerId: t.P(0).playerId, byPlayerId: t.P(1).playerId, bySourceId: 'spell', byKind: 'spell' } });
  const l0 = t.P(0).life, l1 = t.P(1).life;
  fire(t, r, { sourceId: ret.instanceId, ...b });
  check('the player who targeted it takes 3, its controller does not', t.P(1).life === l1 - 3 && t.P(0).life === l0, `${t.P(0).life}/${t.P(1).life}`);
}

done();
