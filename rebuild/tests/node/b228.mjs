// Phase 14 batch 42 (agent B): Thieving Amalgam, Doomsday Excruciator, Great Unclean One, Ruinous Intrusion, Anikthea, Glamdring,
// Brood Sliver (effects-b152B.js), played through compileEffectText / applyEffects and queueTriggers + resolveTrigger.
//   node tests/node/b228.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(228);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b228-def-${++uid}`;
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
const ON = t => e => queueTriggers(t.game, e);
function fire(t, event, extra = {}) {
  t.game.pendingTriggers = [];
  const queued = queueTriggers(t.game, event) || [];
  for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), ...extra, onEvent: ON(t) });
  return queued;
}
const bf = (t, i) => t.P(i).deck.battlefield;
const names = (t, i) => bf(t, i).map(c => definitionFor(t.game, c)?.name);
const supported = (scry) => { const r = analyzeDefinitionSupport(scryfallToDefinition(scry)); return !(r.unsupported || []).filter(u => !/Equip \{/.test(u)).length; };   // (the audit reads Equip itself)

section('Thieving Amalgam: manifest the top card of the upkeep player\'s library');
{
  const AM = SC('Thieving Amalgam', 'Creature — Ape Snake', "At the beginning of each opponent's upkeep, you manifest the top card of that player's library. (Put it onto the battlefield face down as a 2/2 creature. Turn it face up any time for its mana cost if it's a creature card.)\nWhenever a creature you control but don't own dies, its owner loses 2 life and you gain 2 life.", { p: 5, t: 5, cost: '{5}{B}{B}' });
  check('whole card is automatic', supported(AM));
  const t = base(); mk(t, 0, 'battlefield', AM);
  const top1 = t.P(1).deck.remainingLibrary[0], n1 = t.P(1).deck.remainingLibrary.length, my0 = t.P(0).deck.remainingLibrary.length;
  fire(t, { type: 'upkeep', playerId: t.P(1).playerId });
  const got = bf(t, 0).find(c => c.instanceId === top1.instanceId);
  check("opponent's upkeep: I control their top card, face down", !!got && got.faceDownKind === 'manifest', names(t, 0).join());
  check("it came from THEIR library, not mine", t.P(1).deck.remainingLibrary.length === n1 - 1 && t.P(0).deck.remainingLibrary.length === my0);
  const c0 = bf(t, 0).length;
  fire(t, { type: 'upkeep', playerId: t.P(0).playerId });
  check('my own upkeep: nothing happens', bf(t, 0).length === c0);
}

section('Doomsday Excruciator: if it was cast, each player exiles all but the bottom six');
{
  const r = comp('If it was cast, each player exiles all but the bottom six cards of their library face down.');
  check('compiles', r.supported && r.effects.some(e => e.kind === 'b152B-exile-all-but-bottom'), JSON.stringify(r.effects));
  const DE = SC('Doomsday Excruciator', 'Creature — Demon', 'Flying\nWhen this creature enters, if it was cast, each player exiles all but the bottom six cards of their library face down.\nAt the beginning of your upkeep, draw a card.', { p: 6, t: 6, cost: '{B}{B}{B}{B}{B}{B}' });
  check('whole card is automatic', supported(DE));
  const t = base(); const c = mk(t, 0, 'battlefield', DE);
  const l0 = t.P(0).deck.remainingLibrary.length, l1 = t.P(1).deck.remainingLibrary.length;
  const bottom0 = t.P(0).deck.remainingLibrary.slice(-6).map(x => x.instanceId);
  c.wasCast = true;
  fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(0).playerId, typeLine: 'Creature — Demon' });
  check('cast: both libraries cut to six cards', t.P(0).deck.remainingLibrary.length === 6 && t.P(1).deck.remainingLibrary.length === 6, `${l0}->${t.P(0).deck.remainingLibrary.length}, ${l1}->${t.P(1).deck.remainingLibrary.length}`);
  check('the bottom six stay (same cards)', t.P(0).deck.remainingLibrary.every(x => bottom0.includes(x.instanceId)));
  check('the rest is in exile', t.P(0).deck.exile.length === l0 - 6 && t.P(1).deck.exile.length === l1 - 6);
  const t2 = base(); const c2 = mk(t2, 0, 'battlefield', DE); const n = t2.P(1).deck.remainingLibrary.length;
  fire(t2, { type: 'enters-battlefield', sourceId: c2.instanceId, definitionId: c2.definitionId, controllerId: t2.P(0).playerId, typeLine: 'Creature — Demon' });
  check('not cast (put onto the battlefield): nothing exiled', t2.P(1).deck.remainingLibrary.length === n && t2.P(1).deck.exile.length === 0);
}

section('Great Unclean One: each opponent loses 2, then a token for each opponent with less life');
{
  const GU = SC('Great Unclean One', 'Creature — Demon', 'Reverberating Summons — At the beginning of your end step, each opponent loses 2 life. Then for each opponent who has less life than you, create a 1/3 black Demon creature token named Plaguebearer of Nurgle.', { p: 4, t: 5, cost: '{4}{B}' });
  check('whole card is automatic', supported(GU));
  const t = base(); mk(t, 0, 'battlefield', GU); t.P(0).life = 40; t.P(1).life = 30;
  fire(t, { type: 'end-step', playerId: t.P(0).playerId });
  check('opponent lost 2 and I got one Plaguebearer', t.P(1).life === 28 && names(t, 0).filter(n => n === 'Plaguebearer of Nurgle').length === 1, `${t.P(1).life} ${names(t, 0).join()}`);
  const t2 = base(); mk(t2, 0, 'battlefield', GU); t2.P(0).life = 20; t2.P(1).life = 21;
  fire(t2, { type: 'end-step', playerId: t2.P(0).playerId });
  check('opponent still has more life (19 < 20 after the loss): the loss comes first, so one token', t2.P(1).life === 19 && names(t2, 0).filter(n => n === 'Plaguebearer of Nurgle').length === 1, `${t2.P(1).life}`);
  const t3 = base(); mk(t3, 0, 'battlefield', GU); t3.P(0).life = 10; t3.P(1).life = 30;
  fire(t3, { type: 'end-step', playerId: t3.P(0).playerId });
  check('opponent has more life: no token', names(t3, 0).filter(n => n === 'Plaguebearer of Nurgle').length === 0);
  const t4 = base(); mk(t4, 0, 'battlefield', GU); t4.P(0).life = 20; t4.P(1).life = 22;
  fire(t4, { type: 'end-step', playerId: t4.P(0).playerId });
  check('20 vs 22-2=20: not less, no token', names(t4, 0).filter(n => n === 'Plaguebearer of Nurgle').length === 0);
  const t5 = base(); mk(t5, 1, 'battlefield', GU); t5.P(1).life = 40; t5.P(0).life = 30;
  fire(t5, { type: 'end-step', playerId: t5.P(0).playerId });
  check("not my end step: nothing", t5.P(0).life === 30);
}

section('Ruinous Intrusion: counters equal to the mana value of the exiled permanent');
{
  const txt = 'Exile target artifact or enchantment. Put X +1/+1 counters on target creature you control, where X is the mana value of the permanent exiled this way.';
  const r = comp(txt);
  check('compiles with two targets', r.supported && r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind, JSON.stringify(r.requirements));
  const t = base();
  const art = mk(t, 1, 'battlefield', SC('Big Relic', 'Artifact', '', { cmc: 4, cost: '{4}' }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: art.instanceId, [r.requirements[1].bind]: bear.instanceId, onEvent: ON(t) });
  check('artifact exiled', t.P(1).deck.exile.some(c => c.instanceId === art.instanceId));
  check('four +1/+1 counters on my creature', Number(bear.counters?.['+1/+1'] || 0) === 4, JSON.stringify(bear.counters));
  const t2 = base();
  const tok = mk(t2, 1, 'battlefield', SC('Zero', 'Artifact', '', { cmc: 0 }));
  const bear2 = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: tok.instanceId, [r.requirements[1].bind]: bear2.instanceId, onEvent: ON(t2) });
  check('mana value 0: no counters', Number(bear2.counters?.['+1/+1'] || 0) === 0);
  const t3 = base();
  const art3 = mk(t3, 1, 'battlefield', SC('Big Relic', 'Artifact', '', { cmc: 4, cost: '{4}' }));
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: art3.instanceId, [r.requirements[1].bind]: 'gone', onEvent: ON(t3) });
  check('creature target gone: the artifact is still exiled, no crash', t3.P(1).deck.exile.some(c => c.instanceId === art3.instanceId));
}

section('Anikthea: exile an enchantment card, token copy that is a 3/3 black Zombie creature');
{
  const AN = SC('Anikthea, Hand of Erebos', 'Legendary Enchantment Creature — Demigod', 'Menace\nOther enchantment creatures you control have menace.\nWhenever Anikthea enters or attacks, exile up to one target non-Aura enchantment card from your graveyard. Create a token that\'s a copy of that card, except it\'s a 3/3 black Zombie creature in addition to its other types.', { p: 4, t: 4, cost: '{2}{W}{B}{G}', colors: ['W', 'B', 'G'] });
  check('whole card is automatic', supported(AN));
  const r = comp("Exile up to one target non-Aura enchantment card from your graveyard. Create a token that's a copy of that card, except it's a 3/3 black Zombie creature in addition to its other types.");
  check('compiles with an optional graveyard target', r.supported && r.requirements.length === 1 && r.requirements[0].optional === true, JSON.stringify(r));
  const t = base();
  const ench = mk(t, 0, 'graveyard', SC('Pretty Rite', 'Enchantment', 'Creatures you control get +1/+1.', { colors: ['W'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: ench.instanceId, onEvent: ON(t) });
  const tok = bf(t, 0).find(c => definitionFor(t.game, c)?.name === 'Pretty Rite');
  const d = tok && definitionFor(t.game, tok);
  check('the card is exiled', t.P(0).deck.exile.some(c => c.instanceId === ench.instanceId));
  check('a token copy exists, an Enchantment Creature — Zombie', !!tok && /Enchantment/.test(d.typeLine) && /Creature/.test(d.typeLine) && /Zombie/.test(d.typeLine), d?.typeLine);
  check('it is 3/3 and black', !!tok && Number(d.power) === 3 && Number(d.toughness) === 3 && (d.colors || []).join() === 'B', `${d?.power}/${d?.toughness} ${d?.colors}`);
  const t2 = base(); const n = bf(t2, 0).length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, onEvent: ON(t2) });
  check('no target chosen: nothing is created', bf(t2, 0).length === n);
}

section('Glamdring: cast a hand instant or sorcery with mana value up to the damage, free');
{
  const r = comp('You may cast an instant or sorcery spell from your hand with mana value less than or equal to that damage without paying its mana cost.');
  check('compiles', r.supported && r.effects[0].kind === 'free-cast-hand' && /EVENTAMOUNT/.test(r.requirements[0].fitsWords), JSON.stringify(r));
  const GL = SC('Glamdring', 'Legendary Artifact — Equipment', 'Equipped creature has first strike and gets +1/+0 for each instant and sorcery card in your graveyard.\nWhenever equipped creature deals combat damage to a player, you may cast an instant or sorcery spell from your hand with mana value less than or equal to that damage without paying its mana cost.\nEquip {3}', { cmc: 2, cost: '{2}' });
  check('whole card is automatic', supported(GL));
  const t = base();
  const gl = mk(t, 0, 'battlefield', GL), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 3, t: 3 }));
  gl.attachedTo = bear.instanceId;
  const q = queueTriggers(t.game, { type: 'combat-damage-player', sourceId: bear.instanceId, definitionId: bear.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3 }) || [];
  const tr = t.game.pendingTriggers.find(x => x.sourceId === gl.instanceId);
  check('the trigger fires for the equipped creature, amount = the damage', !!tr && triggerBindings(t.game, tr).eventAmount === 3, JSON.stringify(tr && triggerBindings(t.game, tr).eventAmount));
  const bolt = mk(t, 0, 'hand', SC('Small Bolt', 'Instant', 'Small Bolt deals 1 damage to any target.', { cmc: 2, cost: '{1}{R}' }));
  const before = t.game.stack?.length || 0;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: gl.instanceId, eventAmount: 3, [r.requirements[0].bind]: bolt.instanceId, onEvent: ON(t) });
  check('the chosen spell is set up to be cast free', t.game.flow?.freeCast?.instanceId === bolt.instanceId && t.game.flow.freeCast.playerId === t.P(0).playerId, JSON.stringify(t.game.flow?.freeCast));
}

section('Brood Sliver: the Sliver\'s controller may create the token');
{
  const r = comp('Its controller may create a 1/1 colorless Sliver creature token.');
  check('compiles with a they-may question for the creature\'s controller', r.supported && r.requirements[0].kind === 'b49-they-may' && r.requirements[0].playerBind === 'eventController', JSON.stringify(r));
  const BS = SC('Brood Sliver', 'Creature — Sliver', 'Whenever a Sliver deals combat damage to a player, its controller may create a 1/1 colorless Sliver creature token.', { p: 4, t: 4, cost: '{4}{G}' });
  check('whole card is automatic', supported(BS));
  const t = base(); mk(t, 0, 'battlefield', BS);
  const mine = mk(t, 0, 'battlefield', SC('Sliver Drone', 'Creature — Sliver', '', { p: 1, t: 1 }));
  const theirs = mk(t, 1, 'battlefield', SC('Their Sliver', 'Creature — Sliver', '', { p: 1, t: 1 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const hit = (c, who, dmg = 1) => ({ type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(who).playerId, playerId: t.P(1 - who).playerId, amount: dmg });
  const slivers = i => names(t, i).filter(n => n === 'Sliver').length;
  fire(t, hit(mine, 0), { b152Bmay0: true });
  check('my Sliver hits, I say yes: I get a Sliver token', slivers(0) === 1 && slivers(1) === 0, names(t, 0).join());
  fire(t, hit(mine, 0), { b152Bmay0: false });
  check('I say no: no token', slivers(0) === 1);
  fire(t, hit(theirs, 1), { b152Bmay0: true });
  check("the opponent's Sliver hits: THEY get the token", slivers(1) === 1 && slivers(0) === 1, `${slivers(0)} ${slivers(1)}`);
  fire(t, hit(bear, 0), { b152Bmay0: true });
  check('a non-Sliver hits: nothing', slivers(0) === 1 && slivers(1) === 1);
}

section('Sarkhan the Masterless: attackers take 1 from each Dragon; +1 makes planeswalkers 4/4 Dragons');
{
  const SK = SC('Sarkhan the Masterless', 'Legendary Planeswalker — Sarkhan', 'Whenever a creature attacks you or a planeswalker you control, each Dragon you control deals 1 damage to that creature.\n+1: Until end of turn, each planeswalker you control becomes a 4/4 red Dragon creature and gains flying.\n−3: Create a 4/4 red Dragon creature token with flying.', { cost: '{3}{R}{R}', colors: ['R'] });
  check('whole card is automatic', supported(SK));
  const t = base(); mk(t, 0, 'battlefield', SK);
  mk(t, 0, 'battlefield', SC('Whelp', 'Creature — Dragon', '', { p: 2, t: 3 })); mk(t, 0, 'battlefield', SC('Wyrmling', 'Creature — Dragon', '', { p: 2, t: 3 }));
  mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const atk = mk(t, 1, 'battlefield', SC('Raider', 'Creature — Goblin', '', { p: 2, t: 5 }));
  fire(t, { type: 'attacks', sourceId: atk.instanceId, controllerId: t.P(1).playerId, defenderId: t.P(0).playerId, targetId: t.P(0).playerId, alone: true });
  check('two Dragons: 2 damage on the attacker (the Bear does not)', Number(atk.damageMarked || 0) === 2, String(atk.damageMarked));
  const mine = mk(t, 0, 'battlefield', SC('Lone Goblin', 'Creature — Goblin', '', { p: 2, t: 5 }));
  fire(t, { type: 'attacks', sourceId: mine.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId, targetId: t.P(1).playerId, alone: true });
  check('my own creature attacking: no damage', Number(mine.damageMarked || 0) === 0);
  const r = comp('Until end of turn, each planeswalker you control becomes a 4/4 red Dragon creature and gains flying.');
  check('+1 compiles to animate-each on planeswalkers', r.supported && r.effects[0].kind === 'animate-each' && r.effects[0].filter === 'planeswalker', JSON.stringify(r.effects));
  const sk = bf(t, 0).find(c => definitionFor(t.game, c)?.name === 'Sarkhan the Masterless');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sk.instanceId, onEvent: ON(t) });
  const d = definitionFor(t.game, sk);
  check('Sarkhan is a 4/4 red Dragon creature', /Creature/.test(d.typeLine) && /Dragon/.test(d.typeLine) && Number(d.power) === 4 && Number(d.toughness) === 4 && (d.colors || []).join() === 'R', JSON.stringify([d.typeLine, d.power, d.toughness, d.colors]));
  const bear = bf(t, 0).find(c => definitionFor(t.game, c)?.name === 'Bear');
  check('the Bear (not a planeswalker) is unchanged', definitionFor(t.game, bear).typeLine === 'Creature — Bear');
  const atk2 = mk(t, 1, 'battlefield', SC('Raider2', 'Creature — Goblin', '', { p: 2, t: 5 }));
  fire(t, { type: 'attacks', sourceId: atk2.instanceId, controllerId: t.P(1).playerId, defenderId: t.P(0).playerId, targetId: t.P(0).playerId, alone: true });
  check('now Sarkhan is a Dragon too: 3 damage', Number(atk2.damageMarked || 0) === 3, String(atk2.damageMarked));
}

section('Chainer, Dementia Master: the returned creature is black and a Nightmare; Nightmares get +1/+1');
{
  const CH = SC('Chainer, Dementia Master', 'Legendary Creature — Human Minion', 'All Nightmares get +1/+1.\n{B}{B}{B}, Pay 3 life: Put target creature card from a graveyard onto the battlefield under your control. That creature is black and is a Nightmare in addition to its other creature types.\nWhen Chainer leaves the battlefield, exile all Nightmares.', { p: 3, t: 3, cost: '{3}{B}{B}', colors: ['B'] });
  const r = comp('Put target creature card from a graveyard onto the battlefield under your control. That creature is black and is a Nightmare in addition to its other creature types.');
  check('compiles with a graveyard target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-target', JSON.stringify(r));
  const t = base(); const ch = mk(t, 0, 'battlefield', CH);
  const elf = mk(t, 1, 'graveyard', SC('Dead Elf', 'Creature — Elf Warrior', '', { p: 2, t: 2, colors: ['G'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: ch.instanceId, [r.requirements[0].bind]: elf.instanceId, onEvent: ON(t) });
  const back = bf(t, 0).find(c => c.instanceId === elf.instanceId), d = back && definitionFor(t.game, back);
  check('the Elf is on MY battlefield', !!back);
  check('it is black, an Elf Warrior Nightmare', !!d && (d.colors || []).join() === 'B' && /Elf/.test(d.typeLine) && /Nightmare/.test(d.typeLine), JSON.stringify([d?.typeLine, d?.colors]));
  check('Chainer\'s +1/+1 for Nightmares applies (3/3)', !!d && effectivePower(back, d, t.game) === 3 && effectiveToughness(back, d, t.game) === 3, `${d && effectivePower(back, d, t.game)}`);
  fire(t, { type: 'leaves-battlefield', sourceId: ch.instanceId, definitionId: ch.definitionId, controllerId: t.P(0).playerId, destination: 'graveyard', typeLine: 'Legendary Creature — Human Minion' });
  check('Chainer leaving exiles all Nightmares (the Elf Nightmare)', !bf(t, 0).some(c => c.instanceId === elf.instanceId), names(t, 0).join());
}
done();
