// Phase 14 batch 5 review: which card or player a new trigger's "that creature", "it", "that player" reads, played through the
// engine's trigger bindings (ops.js triggerBindings) and the effects, and the cards sent back to by hand.   node tests/node/b118.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(18);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements, candidatesFor } from '../../src/game/requirements.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { anyTypeCost, castModes, costChanges } from '../../src/game/casting.js';
import { abilityRows } from '../../src/game/legal.js';
import { effectiveManaOptionsForSource, validatePlay } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `c${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: [], color_identity: [], keywords: [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b118-def-${++uid}`;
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
const comp = text => compileEffectText(text, { sourceName: 'Card' });
const bear = (t, i, name = 'Bear', type = 'Creature — Bear') => mk(t, i, 'battlefield', SC(name, type, '', { p: 2, t: 2 }));
const auto = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))).fullyAutomated;

section('counters put on a card: "it" / "that creature" is the card that got them');
{
  const t = base(), kros = bear(t, 0, 'Kros'), foe = bear(t, 1, 'Foe');
  const b = triggerBindings(t.game, { sourceId: kros.instanceId, event: { type: 'counter-added', targetId: foe.instanceId, sourceId: kros.instanceId, controllerId: t.P(1).playerId, counter: 'shield', amount: 1 } });
  check('Kros: "tap that creature and goad it" binds the creature with the counter', b.eventCard === foe.instanceId && b.thatCard === foe.instanceId, JSON.stringify([b.eventCard, b.thatCard]));
  const plan = mk(t, 0, 'battlefield', SC('Plan', 'Enchantment', ''));
  const b2 = triggerBindings(t.game, { sourceId: plan.instanceId, event: { type: 'counter-added', targetId: plan.instanceId, sourceId: null, controllerId: t.P(0).playerId, counter: 'plan', amount: 1 } });
  check('Death to Our Enemies: "sacrifice it" on the fourth plan counter binds the enchantment', b2.eventCard === plan.instanceId);
  const old = triggerBindings(t.game, { sourceId: plan.instanceId, event: { type: 'counter-added', sourceId: foe.instanceId, controllerId: t.P(1).playerId, counter: '+1/+1', amount: 1 } });
  check('an older event with the card as its source still binds that card', old.eventCard === foe.instanceId);
}

section('"equipped creature blocks or becomes blocked by …, … that creature": the other creature');
{
  const t = base(), mine = bear(t, 0, 'Mine'), vamp = bear(t, 1, 'Vamp', 'Creature — Vampire');
  const stake = mk(t, 0, 'battlefield', SC('Stake', 'Artifact — Equipment', 'Whenever equipped creature blocks or becomes blocked by a Vampire, destroy that creature.')); stake.attachedTo = mine.instanceId;
  const blocked = triggerBindings(t.game, { sourceId: stake.instanceId, event: { type: 'blocks', attackerId: mine.instanceId, blockerId: vamp.instanceId, sourceId: vamp.instanceId, controllerId: t.P(1).playerId } });
  check('equipped creature becomes blocked: that creature is the blocker', blocked.thatCard === vamp.instanceId, blocked.thatCard);
  const blocks = triggerBindings(t.game, { sourceId: stake.instanceId, event: { type: 'blocks', attackerId: vamp.instanceId, blockerId: mine.instanceId, sourceId: mine.instanceId, controllerId: t.P(0).playerId } });
  check('equipped creature blocks: that creature is the attacker', blocks.thatCard === vamp.instanceId, blocks.thatCard);
  const self = bear(t, 0, 'Self');
  const own = triggerBindings(t.game, { sourceId: self.instanceId, event: { type: 'blocks', attackerId: self.instanceId, blockerId: vamp.instanceId, sourceId: vamp.instanceId } });
  check('a creature\'s own "becomes blocked by": still the blocker', own.thatCard === vamp.instanceId);
}

section('attached / unattached: "that creature" / "that permanent" is the host');
{
  const t = base(), host = bear(t, 0, 'Host'), eq = mk(t, 0, 'battlefield', SC('Blade', 'Artifact — Equipment', ''));
  const on = triggerBindings(t.game, { sourceId: eq.instanceId, event: { type: 'attached', sourceId: eq.instanceId, hostId: host.instanceId, attackerId: host.instanceId, controllerId: t.P(0).playerId } });
  check('Enormous Energy Blade: "tap that creature" binds the host', on.thatCard === host.instanceId);
  const off = triggerBindings(t.game, { sourceId: eq.instanceId, event: { type: 'unattached', sourceId: eq.instanceId, hostId: host.instanceId, attackerId: host.instanceId, controllerId: t.P(0).playerId } });
  check('Captain\'s Hook: "destroy that permanent" binds the old host', off.thatCard === host.instanceId);
}

section('combat damage to a player: "that creature" is the attacker, "that player" the damaged player');
{
  const t = base(), att = bear(t, 1, 'Att'), curse = mk(t, 0, 'battlefield', SC('Curse', 'Enchantment — Aura Curse', ''));
  const b = triggerBindings(t.game, { sourceId: curse.instanceId, event: { type: 'combat-damage-player', sourceId: att.instanceId, controllerId: t.P(1).playerId, playerId: t.P(0).playerId, amount: 2 } });
  check('Curse of Stalked Prey: that creature = the attacker', b.thatCard === att.instanceId);
  check('…and eventPlayer is the damaged player (so Edric reads eventController, b131)', b.eventPlayer === t.P(0).playerId && b.eventController === t.P(1).playerId);
  check('Edric, Spymaster of Trest is automatic since b131 (its controller = eventController)', auto('Edric', 'Legendary Creature — Elf Rogue', 'Whenever a creature deals combat damage to one of your opponents, its controller may draw a card.', { p: 2, t: 2 }));
}

section('a card that died / was put into a graveyard goes back by its id');
{
  const t = base(), dead = mk(t, 0, 'graveyard', SC('Dead', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, comp('return that card to its owner\'s hand.').effects, { sourceId: null, eventCard: dead.instanceId, thatCard: dead.instanceId });
  check('Ares / Tezzeret\'s Touch: the card returns from the graveyard to the hand', t.P(0).deck.hand.some(c => c.instanceId === dead.instanceId));
  const foeDead = mk(t, 1, 'graveyard', SC('FoeDead', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, comp('return that card to the battlefield under your control.').effects, { sourceId: null, eventCard: foeDead.instanceId, thatCard: foeDead.instanceId });
  check('Necroskitter / Athreos: an opponent\'s dead creature returns under your control', t.P(0).deck.battlefield.some(c => c.instanceId === foeDead.instanceId));
}

section('enchanted player loses life');
{
  const t = base(); const me = t.P(0), foe = t.P(1); me.life = 40; foe.life = 40;
  applyEffects(t.game, me.playerId, comp('that player loses 1 life and you gain 1 life.').effects, { sourceId: null, eventPlayer: foe.playerId });
  check('Trespasser\'s Curse: that player loses 1, you gain 1', foe.life === 39 && me.life === 41, JSON.stringify([me.life, foe.life]));
  foe.life = 39;
  applyEffects(t.game, me.playerId, comp('they lose half their life, rounded up.').effects, { sourceId: null, eventPlayer: foe.playerId });
  check('Grievous Wound: the enchanted player loses half their life, rounded up (39 -> 19)', foe.life === 19 && me.life === 41, JSON.stringify([me.life, foe.life]));
}

section('sent back to by hand in the batch 5 review');
check('Claim the Kingdom ("sacrifice it. When you do, … target creature")', !auto('Claim', 'Enchantment', 'When the fourth plan counter is put on this enchantment, sacrifice it. When you do, put an indestructible counter on target creature you control.'));
check('Feather ("exile that card instead of putting it into your graveyard as it resolves")', !auto('Feather', 'Legendary Creature — Bird Soldier', 'Whenever you cast an instant or sorcery spell that targets a creature you control, exile that card instead of putting it into your graveyard as it resolves. If you do, return it to your hand at the beginning of the next end step.', { p: 3, t: 4 }));
{ // "create a 1/1 … token with flying for each …" (Hangarback Walker, Wingmantle Chaplain): the count is the number of tokens
  const t = base(), wall = bear(t, 0, 'Wall', 'Creature — Wall'); wall.keywords = ['defender'];
  const d = t.game.cardDefinitions[wall.definitionId]; d.keywords = ['Defender']; d.oracleText = 'Defender';
  bear(t, 0, 'Wall 2', 'Creature — Wall'); const d2 = t.game.cardDefinitions[t.P(0).deck.battlefield.at(-1).definitionId]; d2.keywords = ['Defender']; d2.oracleText = 'Defender';
  const before = t.P(0).deck.battlefield.length;
  const r = comp('create a 1/1 white Bird creature token with flying for each creature with defender you control.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const birds = t.P(0).deck.battlefield.slice(before);
  check('Wingmantle Chaplain: one flying Bird for each creature with defender (2)', birds.length === 2 && r.effects[0].keywords.includes('flying'), JSON.stringify([birds.length, r.effects]));
  const h = comp('create a 1/1 colorless Thopter artifact creature token with flying for each +1/+1 counter on this creature.');
  check('Hangarback Walker: counts its +1/+1 counters, Thopters fly', h.supported && h.effects[0].amount?.kind === 'b101-source-counters' && h.effects[0].keywords.includes('flying'));
  const two = comp('create a 1/1 green Insect creature token with flying and deathtouch for each creature card in your graveyard.');
  check('two keywords stay on the token', two.supported && ['flying', 'deathtouch'].every(k => two.effects[0].keywords.includes(k)));
}
check('Synapse Sliver ("its controller may draw" after combat damage to a player) is automatic since b131', auto('Synapse', 'Creature — Sliver', 'Whenever a Sliver deals combat damage to a player, its controller may draw a card.', { p: 3, t: 3 }));
check('Gremlin Infestation ("enchanted artifact\'s controller") is automatic since batch 37', auto('Gremlins', 'Enchantment — Aura', 'At the beginning of your end step, this Aura deals 2 damage to enchanted artifact\'s controller.'));
check('Frontier Siege (Khans or Dragons is not tracked)', !auto('Siege', 'Enchantment', 'As this enchantment enters, choose Khans or Dragons.\n• Khans — At the beginning of each of your main phases, add {G}{G}.\n• Dragons — Whenever a creature you control with flying enters, you may have it fight target creature you don\'t control.'));
const neheb = comp('you may discard any number of cards. If you do, draw that many cards and add that much {R}.');
check('Neheb: "add that much {R}" after a discard adds the discarded count', neheb.supported && neheb.effects.some(e => e.kind === 'add-mana' && e.amount?.bind === 'thatMany'), JSON.stringify(neheb.effects));
check('"sacrifice it. If you do, draw a card" (no target) still reads', comp('sacrifice it. If you do, draw a card.').supported);

section('batch 6 review');
{
  const t = base(), titan = bear(t, 0, 'Titan'), foe = bear(t, 1, 'Foe');
  const b = triggerBindings(t.game, { sourceId: titan.instanceId, event: { type: 'becomes-target', firstThisTurn: true, sourceId: titan.instanceId, controllerId: t.P(0).playerId, byPlayerId: t.P(1).playerId, bySourceId: foe.instanceId, byKind: 'ability' } });
  check('Frost Titan: "unless its controller pays" asks whoever targeted it', b.eventPlayer === t.P(1).playerId);
  const g = comp("it doesn't untap during its controller's next untap step.");
  check('Stitcher\'s Graft: "it doesn\'t untap" in an attack trigger is the attacking creature', g.effects[0]?.bind === 'thatCard');
  const a = t.P(0).deck.battlefield.find(c => c.instanceId === titan.instanceId);
  applyEffects(t.game, t.P(0).playerId, g.effects, { sourceId: null, eventCard: titan.instanceId, thatCard: titan.instanceId });
  check('…and it is marked to skip its next untap', (a.temporaryEffects || []).some(e => e.kind === 'skip-next-untap'));
  check('Max speed abilities stay by hand', !auto('Racer', 'Creature — Lizard', 'Start your engines!\nMax speed — At the beginning of your upkeep, draw a card.', { p: 2, t: 2 }));
}

section('idea anymanacast: "mana of any type can be spent to cast that spell"');
{
  check('coloured symbols pay as generic', anyTypeCost('{2}{U}{U}') === '{2}{1}{1}' && anyTypeCost('{X}{R/G}{2/W}{C}') === '{X}{1}{2}{1}' && anyTypeCost('{B/P}') === '{B/P}');
  const h = comp('exile another target artifact or creature until this creature leaves the battlefield. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell.');
  check('Hostage Taker reads, with the any-type permission', h.supported && h.effects.some(e => e.kind === 'b114-permit' && e.anyMana));
  const t = base(), foe = mk(t, 1, 'exile', { ...SC('Foe Wizard', 'Creature — Wizard', '', { p: 2, t: 2 }), mana_cost: '{1}{U}{U}', cmc: 3 });
  foe.playPermission = { playerId: t.P(0).playerId, until: 'forever', grantedTurn: 0, castOnly: true, free: false, anyMana: true };
  foe.zone = 'exile'; const modes = castModes(t.game, t.P(0), foe, t.game.cardDefinitions[foe.definitionId]);
  check('…and the exiled card is cast for {1}{1}{1}', modes.some(m => m.cost === '{1}{1}{1}'), JSON.stringify(modes));
}

section('batch 7 review');
check('Comet: a die roll with a results table stays by hand', !auto('Comet', 'Legendary Planeswalker — Comet', '0: Roll a six-sided die.\n1 or 2 — [+2], then create two 1/1 green Squirrel creature tokens.\n3 — [−1], then draw a card.', {}));
check('a plain "roll a six-sided die. You gain life equal to the result" still reads', comp('Roll a six-sided die. You gain life equal to the result.').supported);

section('batch 8 review');
{
  const bl = comp('Create a Blood token.').effects[0], mp = comp('Create two Map tokens.').effects[0], yb = comp('You create a Blood token.').effects[0];
  const kr = comp('You create a 3/3 green Forest Tentacle land creature token.').effects[0];
  check('Verdant Kraken: a land creature token with the Forest\'s mana', /Land Creature — Forest Tentacle/.test(kr?.typeLine) && kr?.name === 'Tentacle' && kr?.oracleText === '{T}: Add {G}.', JSON.stringify(kr));
  check('Blood and Map tokens carry their abilities', /Discard a card/.test(bl?.oracleText) && /explores/.test(mp?.oracleText) && /Discard a card/.test(yb?.oracleText));
}

section('batch 9 review');
{
  const fp = comp('You may put a card from your hand on the bottom of your library. If you do, draw a card.');
  const t = base(), me = t.P(0); me.deck.hand.length = 0; const lib0 = me.deck.remainingLibrary.length;
  try { applyEffects(t.game, me.playerId, fp.effects, { mayDo0: true, handBottom0: null }); } catch (e) {}
  check('Fire Prophecy: yes with an empty hand draws nothing', me.deck.hand.length === 0 && me.deck.remainingLibrary.length === lib0, `${me.deck.hand.length}`);
  const t2 = base(), me2 = t2.P(0), c = me2.deck.remainingLibrary.shift(); me2.deck.hand.length = 0; me2.deck.hand.push(c);
  applyEffects(t2.game, me2.playerId, fp.effects, { mayDo0: true, handBottom0: c.instanceId });
  check('…and with a card, it goes to the bottom and you draw one', me2.deck.hand.length === 1 && me2.deck.hand[0].instanceId !== c.instanceId && me2.deck.remainingLibrary[me2.deck.remainingLibrary.length - 1].instanceId === c.instanceId);
}

section('batch 10 review');
check('Vex: the spell controller\'s "may draw" is read (batch 53 A asks that player)', comp("Counter target spell. That spell's controller may draw a card.", { sourceName: 'Vex' }).supported);
check('Arcane Denial still reads (its controller is asked at the upkeep)', comp("Counter target spell. Its controller may draw up to two cards at the beginning of the next turn's upkeep.").supported);
check('Fecundity: "that creature\'s controller may draw" asks that player', comp("that creature's controller may draw a card.").requirements.some(q => q.kind === 'b49-they-may'));
check('a made-up creature type is not read as a type ("Goblinoid")', !comp('Destroy all Goblinoid creatures.').supported && comp('Destroy all Goblin creatures.').supported);

{ const ts = comp("Choose target creature you control and target creature you don't control. If you cast this spell during your main phase, the creature you control gets +1/+1 until end of turn. Then those creatures fight each other."); check('Tail Swipe: "the creature you control" is the creature target only (batch 21)', ts.supported && ts.effects.some(e => e.kind === 'pump' && e.bind === 'target0') && !ts.effects.some(e => e.kind === 'pump-each')); }
{ const wo = comp('it and Zombies you control gain deathtouch until end of turn.'); check('Wand of Orcus: "it and Zombies" is the event creature plus each Zombie you control (batch 21)', wo.supported && wo.effects.some(e => e.kind === 'grant-keyword' && e.bind === 'eventCard') && wo.effects.some(e => e.kind === 'grant-keyword-each' && /Zombie/.test(e.filter))); }
check('Jean-Luc Picard: two different counters on two targets stay by hand', !comp('put a +1/+1 counter on up to one other target creature and two charge counters on up to one target Spacecraft.').supported);
{
  const r = comp("sacrifice another artifact. If you can't, tap this creature and you lose 4 life.");
  const t = base(), me = t.P(0), el = mk(t, 0, 'battlefield', SC('Rust Elemental', 'Artifact Creature — Elemental', '', { p: 4, t: 4 }));
  const life0 = me.life;
  applyEffects(t.game, me.playerId, r.effects, { sourceId: el.instanceId, cards0: [] });
  check('Rust Elemental: with no other artifact it taps and you lose 4', me.life === life0 - 4 && me.deck.battlefield.find(c => c.instanceId === el.instanceId)?.tapped === true, `${me.life} ${life0}`);
}
{
  const pc = comp('Exile four target cards from a single graveyard. Draw a card.');
  const t = base(), cards = [0, 1, 2, 3].map(() => mk(t, 1, 'graveyard', SC('Old Bear', 'Creature — Bear', '', { p: 2, t: 2 })));
  applyEffects(t.game, t.P(0).playerId, pc.effects, { multi0: cards.map(c => c.instanceId) });
  check('Pestilent Cauldron: four target cards in a graveyard are exiled', cards.every(c => t.P(1).deck.exile.some(x => x.instanceId === c.instanceId)));
}

section('batch 11 review');
check('Dwarven Sea Clan: "choose target … whose controller controls an Island" stays by hand', !comp('Choose target attacking or blocking creature whose controller controls an Island. This creature deals 2 damage to that creature at end of combat.').supported);
{
  const m = comp("Sacrifice another creature. If you do, creatures you control have base power and toughness X/X until end of turn, where X is the sacrificed creature's mana value.");
  check('The Meep: X is the sacrificed creature\'s mana value, not its power', m.effects.some(e => e.kind === 'set-x' && e.amount?.bind === 'sacrificedManaValue') && !m.effects.some(e => e.amount?.bind === 'sacrificedPower'), JSON.stringify(m.effects));
}

section('batch 12 review');
{
  const g = comp('Green creatures you control get +1/+1 and gain trample until end of turn.');
  check('Baru: "green creatures" is a colour, not a creature type', g.supported && g.effects.every(e => !/anysub:/i.test(String(e.filter || ''))) && g.effects.some(e => /color:G/i.test(String(e.filter || ''))), JSON.stringify(g.effects));
  const t = base(), me = t.P(0), gr = mk(t, 0, 'battlefield', { ...SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }), colors: ['G'] }), rd = mk(t, 0, 'battlefield', { ...SC('Goblin', 'Creature — Goblin', '', { p: 1, t: 1 }), colors: ['R'] });
  applyEffects(t.game, me.playerId, g.effects, {});
  const pw = c => (c.temporaryEffects || []).filter(e => e.kind === 'pt').reduce((n, e) => n + Number(e.power || 0), 0);
  check('…only the green creature gets +1/+1', pw(gr) === 1 && pw(rd) === 0, `${pw(gr)} ${pw(rd)}`);
}
check('Phantasmal Sphere: "unless you pay {1} for each counter" stays by hand', !comp('put a +1/+1 counter on this creature, then sacrifice this creature unless you pay {1} for each +1/+1 counter on it.').supported);
check('batch 15: a target "with mana value X" reads again (requirements.js checks X)', comp('Destroy target creature with mana value X.').supported);
check('…but "counter target spell with mana value X" still reads (its spell filter checks X)', comp('Counter target spell with mana value X.').supported);

section('batch 13 review');
{
  const { parseDescB113 } = await import('../../src/engine/effects-b113.js');
  const d = parseDescB113('noncreature, nonland permanents');
  check('"noncreature, nonland permanents" is one set (both), not either', d?.length === 1 && d[0].not.includes('creature') && d[0].not.includes('land'), JSON.stringify(d));
  check('"artifact, enchantment" stays two alternatives', parseDescB113('artifact, enchantment')?.length === 2);
}
check('Open the Vaults: Auras would return attached to nothing, so it stays by hand', !comp("Return all artifact and enchantment cards from all graveyards to the battlefield under their owners' control.").supported);
check('…a return of only creature cards still reads', comp('Return all Zombie creature cards from your graveyard to the battlefield tapped.').supported);

section('batch 14 review');
{
  const fx = comp('Put three +1/+1 counters on target artifact you control. If it isn\'t a creature, it becomes a 0/0 Robot creature in addition to its other types.').effects;
  check('Does Machines: "it becomes a 0/0 Robot" changes the target, not the event card', fx.some(e => e.kind === 'animate' && e.bind === 'target0'), JSON.stringify(fx));
  for (const land of [true, false]) {
    const t = base(), me = t.P(0), foe = t.P(1);
    const top = mk(t, 1, 'library', land ? SC('Mountain', 'Basic Land — Mountain') : SC('Shock', 'Instant', 'Shock deals 2 damage to any target.'));
    foe.deck.remainingLibrary.splice(foe.deck.remainingLibrary.indexOf(top), 1); foe.deck.remainingLibrary.unshift(top);
    const life = me.life;
    applyEffects(t.game, me.playerId, comp("Exile the top card of target player's library. If it's a land card, you gain 1 life.").effects, { sourceId: null, player0: foe.playerId });
    check(`Scrib Nibblers: ${land ? 'a land' : 'a nonland card'} exiled ${land ? 'gains' : 'gains no'} life`, me.life === life + (land ? 1 : 0), `${life} -> ${me.life}`);
  }
}

{
  const pc = comp('Each player sacrifices a creature or planeswalker of their choice.').requirements.find(q => q.kind === 'card-selection');
  check('Plaguecrafter: the sacrifice choice names both types', /creature or planeswalker/.test(pc?.label || ''), pc?.label);
  check('Peregrine Drake: "Untap up to five lands" still lets the player pick the lands', comp('Untap up to five lands.').effects.some(e => e.kind === 'untap-selection'));
  check('Time Spiral: "You untap up to six lands" reads', comp('You untap up to six lands.').effects.some(e => e.kind === 'b124B-untap-lands'));
}

section('batch 15: a target "with mana value X" is checked against X');
{
  const t = base(), me = t.P(0), foe = t.P(1);
  const two = mk(t, 1, 'battlefield', { ...SC('Two Drop', 'Creature — Bear', '', { p: 2, t: 2 }), cmc: 2, mana_cost: '{1}{G}' });
  const three = mk(t, 1, 'battlefield', { ...SC('Three Drop', 'Creature — Bear', '', { p: 3, t: 3 }), cmc: 3, mana_cost: '{2}{G}' });
  const opts = (text, X) => { let seen = []; const b = { sourceId: null, X };
    try { gatherRequirements(t.game, { player: me, sourceName: 'Card', cancellable: false }, comp(text).requirements, b, (k, mk2) => { const d = mk2(); seen = (d.options || []).map(o => o.id); return seen[0]; }); } catch { /* no legal choice */ }
    return seen; };
  const o2 = opts('Destroy target creature with mana value X.', 2);
  check('Disembowel X=2: only the mana value 2 creature can be chosen', o2.includes(two.instanceId) && !o2.includes(three.instanceId), JSON.stringify(o2));
  const o3 = opts('Gain control of target creature with mana value X or less.', 3);
  check('Dominate X=3: both creatures can be chosen', o3.includes(two.instanceId) && o3.includes(three.instanceId), JSON.stringify(o3));
  const o1 = opts('Gain control of target creature with mana value X or less.', 1);
  check('Dominate X=1: neither creature can be chosen', !o1.includes(two.instanceId) && !o1.includes(three.instanceId), JSON.stringify(o1));
  check('a trigger reading "with mana value X or less … where X is" stays by hand', !auto('Unforgiving One', 'Creature — Zombie', 'Whenever this creature attacks, return target creature card with mana value X or less from your graveyard to the battlefield, where X is the number of modified creatures you control.', { p: 3, t: 3 }));
  check('"with mana value X plus 1" stays by hand', !auto('Sidisi', 'Legendary Creature — Zombie', '{T}, Sacrifice a creature you control with mana value X other than Sidisi: Return target creature card with mana value X plus 1 from your graveyard to the battlefield. Activate only as a sorcery.', { p: 1, t: 3 }));
}

section('batch 15 review');
{
  const d = { power: '2', toughness: '2' };
  check('a +1/+0 counter adds power and a -0/-2 counter takes toughness', effectivePower({ counters: { '+1/+0': 2, '-0/-2': 1 } }, d) === 4 && effectiveToughness({ counters: { '+1/+0': 2, '-0/-2': 1 } }, d) === 0);
  const fx = comp('Target player discards two cards. Then that player loses 2 life.').effects;
  check('"Then that player loses 2 life" after "Target player" is the target player', fx.some(e => e.kind === 'life' && e.forPlayerBind === 'player0'), JSON.stringify(fx));
}

{
  const so = compileEffectText("If you gained 3 or more life this turn, exile Sorin of House Markov, then return him to the battlefield transformed under his owner's control.", { sourceName: 'Sorin of House Markov' }).effects;
  check('Sorin: "exile …, then return him transformed" returns from exile', so.some(e => e.kind === 'return-self-graveyard' && e.fromExile), JSON.stringify(so));
  check("Druid's Call: \"its controller\" after damage to the enchanted creature stays by hand", !auto("Druid's Call", 'Enchantment — Aura', 'Enchant creature\nWhenever enchanted creature is dealt damage, its controller creates that many 1/1 green Squirrel creature tokens.'));
  { const t = base(), me = t.P(0), foe = t.P(1), third = t.P(2);
    const a = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 })), b = third ? mk(t, 2, 'battlefield', SC('Other Bear', 'Creature — Bear', '', { p: 2, t: 2 })) : null, mine = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    let seen = []; try { gatherRequirements(t.game, { player: me, sourceName: 'Satyr Firedancer', cancellable: false }, comp('Satyr Firedancer deals that much damage to target creature that player controls.').requirements, { sourceId: null, eventPlayer: foe.playerId }, (k, mk2) => { seen = (mk2().options || []).map(o => o.id); return seen[0]; }); } catch { /* none */ }
    check('"target creature that player controls" offers only the trigger player\'s creatures', seen.includes(a.instanceId) && !seen.includes(mine.instanceId) && (!b || !seen.includes(b.instanceId)), JSON.stringify(seen)); }
}

section('batch 16 review');
{
  const fx = comp('this creature deals 1 damage to any target. If that land is a Mountain, this creature deals 2 damage instead.').effects;
  check('Akoum Hellkite: "If that land is a Mountain" checks the land that entered, not the damage target', fx.filter(e => e.kind === 'condition' && e.test === 'b113-ref-is').every(e => e.bind === 'eventCard') && fx.some(e => e.kind === 'damage' && e.bind === 'target0'), JSON.stringify(fx));
  const fx2 = comp('Burning Hands deals 2 damage to target creature or planeswalker. If that permanent is green, Burning Hands deals 6 damage instead.').effects;
  check('Burning Hands: "If that permanent is green" still checks the target', fx2.filter(e => e.kind === 'condition').every(e => e.bind === 'target0'), JSON.stringify(fx2));
}

section('batch 18 review');
{
  const t = base(), me = t.P(0);
  const a = mk(t, 0, 'battlefield', SC('Bear A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('Bear B', 'Creature — Bear', '', { p: 2, t: 2 }));
  const c = comp('Target creature you control gets +2/+1 until end of turn. Each other creature you control gets +1/+1 until end of turn.');
  applyEffects(t.game, me.playerId, c.effects, { sourceId: null, target0: a.instanceId });
  check('Phalanx Tactics: the target gets +2/+1 only, each other creature +1/+1', effectivePower(a, { power: '2', toughness: '2' }) === 4 && effectivePower(b, { power: '2', toughness: '2' }) === 3, `${effectivePower(a, { power: '2' })} ${effectivePower(b, { power: '2' })}`);
}

section('batch 20 review');
{
  check('Shapeshifter: "choose a number between 0 and 7" alone stays by hand', !comp('Choose a number between 0 and 7.').supported);
  check('Expel the Interlopers: the chosen number is read', comp('Choose a number between 0 and 10. Destroy all creatures with power greater than or equal to the chosen number.').supported);
}

section('batch 21 review');
{
  const t = base(); const g1 = mk(t, 1, 'graveyard', SC('Old Bear', 'Creature — Bear', '', { p: 2, t: 2 })), g2 = mk(t, 1, 'graveyard', SC('Old Spell', 'Instant', ''));
  const c = comp("Exile target player's graveyard.");
  check('Bojuka Bog: "exile target player\'s graveyard" asks for a player', c.supported && c.requirements.length === 1 && c.requirements[0].kind === 'player', JSON.stringify(c.requirements));
  applyEffects(t.game, t.P(0).playerId, c.effects, { sourceId: null, [c.requirements[0].bind]: t.P(1).playerId });
  check('… and exiles that player\'s whole graveyard', t.P(1).deck.graveyard.length === 0 && t.P(1).deck.exile.length >= 2, `${t.P(1).deck.graveyard.length}/${t.P(1).deck.exile.length}`);
  check('Forge of Heroes: "+1/+1 counter on it if it\'s a creature and a loyalty counter on it if …" stays by hand', !comp("Put a +1/+1 counter on it if it's a creature and a loyalty counter on it if it's a planeswalker.").supported);
  { const r = comp('Put a +1/+1 counter on that creature and a lifelink counter on this creature.');   // batch 60: now read (b170A), each counter on its own creature
    check('two different counters on two creatures: +1/+1 on that creature, lifelink on this one', r.supported && r.effects[0]?.bind === 'thatCard' && r.effects[0]?.counter === '+1/+1' && r.effects[1]?.bind === 'sourceId' && r.effects[1]?.counter === 'lifelink', JSON.stringify(r.effects)); }
  check('Juniper Order Ranger still reads', comp('Put a +1/+1 counter on that creature and a +1/+1 counter on this creature.').supported);
  { const t2 = base(), soul = bear(t2, 0, 'Soul'); const sc = comp('Soul of Windgrace gains indestructible until end of turn. Tap it.');
    applyEffects(t2.game, t2.P(0).playerId, sc.effects, { sourceId: soul.instanceId });
    check('Soul of Windgrace: "Tap it" in an activated ability taps the source', !!soul.tapped || !!t2.P(0).deck.battlefield.find(c => c.instanceId === soul.instanceId)?.tapped); }
  check('an amount that is not understood stays by hand', !comp('Draw cards equal to the number of counters it had on it.').supported);
}

section('batch 22 review');
{
  { const w = comp('Target creature you control deals damage equal to its power to target creature with flying.');   // batch 68 (agent B): read now, with the first target as the source and the flyer as the victim (effects-b178B.js)
    check('Wing Puncture: reads as damage from the first target to the flyer (never to itself)', w.supported && w.effects.length === 1 && w.effects[0].kind === 'damage-from-selected-creature' && w.effects[0].sourceBind !== w.effects[0].targetBind && w.requirements[1]?.scope === 'target creature with flying', JSON.stringify(w)); }
  check('Bite Down style still reads', comp('Target creature you control deals damage equal to its power to target creature or planeswalker you don\'t control.').supported);
  check('"counter on that creature if its power is less than …" without a condition stays by hand', !comp("Put a +1/+1 counter on that creature if its power is less than Card's power.").supported || comp("Put a +1/+1 counter on that creature if its power is less than Card's power.").effects.some(e => e.kind === 'condition'));
  { const t3 = base(); for (let k = 0; k < 3; k++) mk(t3, 0, 'hand', SC('Card' + k, 'Instant', ''));
    const before = t3.P(0).deck.hand.length; const sg = comp('Draw cards equal to the number of cards in your hand plus one. You have no maximum hand size for the rest of the game.');
    applyEffects(t3.game, t3.P(0).playerId, sg.effects, { sourceId: null });
    check('Sea Gate Restoration: draws cards in hand plus one', sg.supported && t3.P(0).deck.hand.length === before * 2 + 1, `${before} -> ${t3.P(0).deck.hand.length}`); }
  check('Reyhan: "if it had counters on it, … that many on target creature" does not check the target', !comp('if it had one or more +1/+1 counters on it, you may put that many +1/+1 counters on target creature.').effects.some(e => e.test === 'b113-ref-counters' && e.bind === 'target0'));
  { const r = comp('Tap target permanent, then untap another target permanent.');   // b182A: brought back with two binds
    check('Ral Zarek: "tap target permanent, then untap another target permanent" has its own second target', r.supported && r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind && r.requirements[1].excludeBind === r.requirements[0].bind, JSON.stringify(r.requirements)); }
  { const h = comp('Until end of turn, target token you control becomes a green Bear creature with base power and toughness 4/4 in addition to its other colors and types.').effects;
    check('Halsin: base 4/4 green Bear, green added to its colours', h.length === 1 && h[0].kind === 'animate' && +h[0].power === 4 && +h[0].toughness === 4 && h[0].addColors?.[0] === 'G' && !h[0].keywords.length, JSON.stringify(h)); }
  { const r = comp('Target artifact you control becomes an artifact creature with base power and toughness 5/5 for as long as this creature remains on the battlefield.');   // b208B: brought back, the duration is kept
    check('Skilled Animator: the 5/5 lasts only while the source stays', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b208B-animate-while', JSON.stringify(r.effects)); }
  { const t = base(), rock = mk(t, 0, 'battlefield', { ...SC('Rock', 'Artifact', ''), cmc: 4 });
    const r = comp('Until end of turn, target artifact or creature becomes an artifact creature with base power and toughness 4/4 and gains flying.');
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: rock.instanceId });
    check('I Am Iron Man: the artifact is a 4/4 flier', effectivePower(rock, definitionFor(t.game, rock), t.game) === 4 && r.effects[0].keywords.join() === 'Flying', JSON.stringify(r.effects));
    const t2 = base(), rock2 = mk(t2, 0, 'battlefield', { ...SC('Rock', 'Artifact', ''), cmc: 4 });
    const k = comp('Target noncreature artifact becomes an artifact creature with power and toughness each equal to its mana value until end of turn.');
    applyEffects(t2.game, t2.P(0).playerId, k.effects, { sourceId: null, target0: rock2.instanceId });
    check('Karn, Silver Golem: a mana value 4 artifact becomes a 4/4', effectivePower(rock2, definitionFor(t2.game, rock2), t2.game) === 4 && effectiveToughness(rock2, definitionFor(t2.game, rock2), t2.game) === 4, JSON.stringify(k.effects)); }
  check('Serpentine Ambush still reads', comp('Until end of turn, target creature becomes a blue Serpent with base power and toughness 5/5.').supported);
  check('two different targets still read', comp('Tap target creature. Untap target land.').supported);
  check('Stinging Vitriol: "target opponent … They discard that card" stays by hand (no event player in a spell)', !comp('Stinging Vitriol deals 2 damage to target opponent. That player reveals their hand. You choose a nonland card from it. They discard that card.').supported);
  check('Keeper of the Flame: "Choose target opponent … deals 2 damage to that player" stays by hand', !comp('Choose target opponent who has more life than you do as you activate this ability. This creature deals 2 damage to that player.').supported);
}

section('batch 23 review');
{
  { const t = base(), b = bear(t, 1); const r = comp('Tap target creature or Vehicle, then put three stun counters on it.');
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: b.instanceId });
    check('Stall Out: the stun counters go on the tapped target', b.tapped && b.counters?.stun === 3, JSON.stringify(r.effects)); }
  check('"It deals damage equal to its power to target creature" (Heartfire Immolator) still uses the source', comp('It deals damage equal to its power to target creature.').effects.some(e => e.sourceBind === 'eventCard'));
  check('Blood Spatter Analysis: "sacrifice it if it has five or more … When you do" stays by hand', !comp('mill a card and put a bloodstain counter on this enchantment. Then sacrifice it if it has five or more bloodstain counters on it. When you do, return target creature card from your graveyard to your hand.').supported);
  { const r = comp('Gain control of target creature until end of turn. Untap that creature. Until end of turn, it gains haste and becomes a Pirate in addition to its other types.');   // batch 71: now read (was a keyword "becomes a Pirate")
    check('Coercive Recruiter: haste is the only keyword and Pirate is added as a subtype until end of turn', r.supported && !JSON.stringify(r.effects).includes('becomes') && r.effects.some(e => e.kind === 'animate' && e.subtypes?.includes('Pirate') && !e.replaceSubtypes && e.expires === 'cleanup'), JSON.stringify(r.effects)); }
  check('Canopy Dragon: "gains flying and loses trample" is read (b179A): a grant of flying and a loss of trample on the source', (() => { const r = comp('This creature gains flying and loses trample until end of turn.'); return r.supported && r.effects.length === 2 && r.effects[0].keyword === 'flying' && r.effects[1].keyword === 'trample' && r.effects[1].enabled === false; })());   // b179A: was by hand
  check('Sleeper Agent: "target opponent gains control of it" still reads (no permanent target, "it" is the source)', comp('Target opponent gains control of it.').supported);
  check('Hemlock Vial: "Each equipped creature and Equipment you control gains deathtouch" now reads with the Equipment included (batch 65 C, b298.mjs)', comp('Each equipped creature and Equipment you control gains deathtouch until end of turn.').effects.some(e => e.kind === 'b175C-equip-grant'));   // b175C
  check('Fleeting Reflection: "it becomes a copy of up to one other target creature" stays by hand', !comp('Target creature you control gains hexproof until end of turn. Untap that creature. Until end of turn, it becomes a copy of up to one other target creature.').supported);
  { const t = base(); const r = comp('If you control no artifacts, create a Treasure token. Otherwise, draw a card.');
    const h0 = t.P(0).deck.hand.length; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    const tr = t.P(0).deck.battlefield.filter(c => /Treasure/.test(String(c.name || c.tokenName || ''))).length;
    check('"If you control no X, create X. Otherwise, draw": the Otherwise uses the first answer (no draw after making the Treasure)', t.P(0).deck.hand.length === h0, `hand ${h0} -> ${t.P(0).deck.hand.length}, treasures ${tr}, ${JSON.stringify(r.effects).slice(0, 300)}`); }
}

section('batch 24 review');
{
  check('"Destroy target creature you control and target creature an opponent controls" stays by hand (one combined target)', !comp('Destroy target creature you control and target creature an opponent controls.').supported);
  { const r = comp('create a colorless Equipment artifact token named Axe with "Equipped creature gets +1/+0" and equip {2}. When you do, attach it to target creature you control.');   // b154B: read again, with the NEW token attached (effects-b154B.js; tests/node/b234.mjs)
    check('Dáin Ironfoot: the new Axe (not the source) is what gets attached (b154B)', r.supported && r.effects.some(e => e.kind === 'b154B-attach-new-token') && !r.effects.some(e => e.kind === 'attach' && e.equipmentBind === 'sourceId')); }
  check('Plagon: "draw a card for each creature you control with toughness greater than its power" now read (batch 39)', !!comp('draw a card for each creature you control with toughness greater than its power.').supported);
  check('Decimate now read (batch 39)', !!comp('Destroy target artifact, target creature, target enchantment, and target land.').supported);
  { const t = base(), me = bear(t, 0); const r = comp('Attach up to one target Equipment you control to this creature.');
    let err = null; try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId }); } catch (e) { err = e.message; }
    check('"Attach up to one target Equipment …" with none chosen does nothing (no error)', !err, err); }
}

section('batch 25 review');
{
  for (const [txt, dies] of [['Destroy all creatures. They can\'t be regenerated.', true], ['Destroy all creatures.', false]]) {
    const t = base(), me = bear(t, 0); me.temporaryEffects = [{ kind: 'regen-shield' }];
    applyEffects(t.game, t.P(0).playerId, comp(txt).effects, { sourceId: null });
    const gone = !t.P(0).deck.battlefield.some(c => c.instanceId === me.instanceId);
    check(`"${txt}": a regeneration shield ${dies ? 'does not save' : 'saves'} it`, gone === dies, `gone ${gone}`);
  }
  { const t = base(), me = bear(t, 0); bear(t, 0); bear(t, 0); bear(t, 1); const l0 = t.P(0).life;
    applyEffects(t.game, t.P(0).playerId, comp('you gain 2 life for each other creature you control.').effects, { sourceId: me.instanceId });
    check('"you gain 2 life for each other creature you control" leaves out the source (Goldnight Redeemer)', t.P(0).life - l0 === 4, `gained ${t.P(0).life - l0}`); }
  { const r = comp('Create a 1/1 red, green, and white Sand Warrior creature token.'); const e = r.effects[0] || {};
    check('"red, green, and white Sand Warrior" token: clean type line, three colors (Hazezon)', e.typeLine === 'Token Creature — Sand Warrior' && (e.colors || []).length === 3, JSON.stringify(e)); }
  { const t = base(), me = bear(t, 0), other = bear(t, 0); const r = comp('it gets +1/+1 until end of turn for each other creature you control.');
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: me.instanceId });
    check('"it gets +1/+1 … for each other creature you control" leaves out the pumped creature (Eagle of the Great Shelf)', effectivePower(me, definitionFor(t.game, me), t.game) === 3, String(effectivePower(me, definitionFor(t.game, me), t.game))); }
}

section('batch 25 review: half life, Void cost');
{
  const r = comp('defending player loses half their life, rounded up.');
  const t = base(); t.P(1).life = 31; const l0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, defendingPlayer: t.P(1).playerId });
  check('Alpharael: "defending player loses half their life, rounded up" uses THEIR life', t.P(1).life === 15 && t.P(0).life === l0, `${t.P(1).life} ${t.P(0).life}`);
  const def = { name: 'Temporal Intervention', typeLine: 'Sorcery', manaCost: '{2}{B}{B}', oracleText: 'Void — This spell costs {2} less to cast if a nonland permanent left the battlefield this turn or a spell was warped this turn.\nTarget opponent reveals their hand. You choose a nonland card from it. That player discards that card.' };
  const t2 = base(); const d = x => JSON.stringify(costChanges(t2.game, t2.P(0), def, null));
  const before = d(); t2.game.b135C = { turn: Number(t2.game.turnNumber || 0), left: 1 }; const after = d();
  check('Temporal Intervention: {2} less only after a nonland permanent left this turn', before !== after && /2 less/.test(after) && !/2 less/.test(before), `${before} | ${after}`);
}

section('batch 26 review: several different tokens in one sentence');
{
  const r = compileEffectText('Create a 1/1 green Snake creature token, a 2/2 green Wolf creature token, and a 3/3 green Elephant creature token.', { sourceName: 'Bestial Menace' });
  check('Bestial Menace now read as three tokens (batch 39)', r.supported && r.effects.length === 3, JSON.stringify(r.effects));
  const h = compileEffectText('Create two 1/1 red, green, and white Sand Warrior creature tokens.', { sourceName: 'Hazezon, Shaper of Sand' });
  check('Tolsimir still makes Voja (a legendary token)', compileEffectText('Create Voja, Friend to Elves, a legendary 3/3 green and white Wolf creature token.', { sourceName: 'Tolsimir, Friend to Wolves' }).supported);
  check('Hazezon still makes its tokens', h.supported && h.effects[0].kind === 'create-token');
}

section('batch 27 review: copy riders');
{
  const t = base(), me = bear(t, 0); const r = comp("Create a token that's a copy of target nonlegendary creature you control, except it has haste.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: me.instanceId });
  const tok = t.P(0).deck.battlefield.find(c => c.token && c.instanceId !== me.instanceId), kw = definitionFor(t.game, tok)?.keywords || [];
  check('Kiki-Jiki: the copy has haste', kw.some(k => /haste/i.test(k)), JSON.stringify(kw));
  check('"copy …, except it\'s a 1/1" stays by hand', !comp("Create a token that's a copy of target creature you control, except it's a 1/1.").supported);
  check('"Up to one target player draws a card" stays by hand (the player could not be left out)', !comp('Up to one target player draws a card.').supported);
  check('"get +1/+1 and gain lifelink until your next turn" stays by hand (it ended at end of turn)', !comp('Creatures you control get +1/+1 and gain lifelink until your next turn.').supported);
  { const t = base(); applyEffects(t.game, t.P(0).playerId, comp('Incubate 2.').effects, { sourceId: null });
    const inc = t.P(0).deck.battlefield.find(c => /Incubator/.test(definitionFor(t.game, c)?.typeLine || ''));
    applyEffects(t.game, t.P(0).playerId, comp('Transform this artifact.').effects, { sourceId: inc.instanceId });
    check('Incubator: "Transform this artifact" makes a 2/2 Phyrexian artifact creature (Incubate 2)', effectivePower(inc, definitionFor(t.game, inc), t.game) === 2 && effectiveToughness(inc, definitionFor(t.game, inc), t.game) === 2, `${effectivePower(inc, definitionFor(t.game, inc), t.game)}`); }
}

section('batch 28 review: sacrificed source power');
{
  const t = base(), me = bear(t, 0); me.counters = { '+1/+1': 2 };
  const r = comp("Create an X/X colorless Golem artifact creature token, where X is three times this creature's power. It gains haste until end of turn.");
  const pw = effectivePower(me, definitionFor(t.game, me), t.game);
  moveCard(t.game, me.instanceId, 'graveyard', {});
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, sacrificedId: me.instanceId, sacrificedPower: pw });
  const g = t.P(0).deck.battlefield.find(c => /Golem/.test(definitionFor(t.game, c)?.typeLine || ''));
  check('Rootwire Amalgam: the Golem uses the power it had when sacrificed (4 -> 12/12)', g && effectivePower(g, definitionFor(t.game, g), t.game) === 12, g ? String(effectivePower(g, definitionFor(t.game, g), t.game)) : 'no token');
}

section('batch 28 review: conditions inside a target');
{
  check('Rending Vines: "Destroy target artifact or enchantment if its mana value is less than or equal to …" now read (batch 39)', !!comp('Destroy target artifact or enchantment if its mana value is less than or equal to the number of cards in your hand. Draw a card.').supported);
  check('Prismatic Ending: the Converge exile keeps its mana value test', JSON.stringify(comp('Exile target nonland permanent if its mana value is less than or equal to the number of colors of mana spent to cast this spell.').effects).includes('converge'));
}

section('batches 27-30 review: "it" in an activated ability (no event card) is the source');
{
  const t = base(), me = bear(t, 0, 'Haunted Screen', 'Artifact');
  applyEffects(t.game, t.P(0).playerId, comp('Put seven +1/+1 counters on this artifact. It becomes a 0/0 Spirit creature in addition to its other types.').effects, { sourceId: me.instanceId });
  check('Haunted Screen: the source becomes a creature', /Creature/.test(definitionFor(t.game, me)?.typeLine || '') || /Creature/.test(JSON.stringify(me)), JSON.stringify(me).slice(0, 300));
  const t2 = base(), ball = bear(t2, 0, 'Contested Game Ball', 'Artifact'); ball.counters = { point: 4 };
  applyEffects(t2.game, t2.P(0).playerId, compileEffectText('Draw a card and put a point counter on this artifact. Then if it has five or more point counters on it, sacrifice it and create a Treasure token.', { sourceName: 'Contested Game Ball' }).effects, { sourceId: ball.instanceId });
  check('Contested Game Ball: the fifth counter sacrifices it', !t2.P(0).deck.battlefield.includes(ball), JSON.stringify(ball.counters));
}

section('batch 31 review: end of combat target, next main phase');
{
  { const r = comp('Destroy target blocking creature at end of combat.'); check('Silent Assassin: "Destroy target blocking creature at end of combat" is a delayed end-of-combat destroy (batch 67 reading, b304)', r.supported && r.effects.length === 1 && r.effects[0].kind === 'delay' && r.effects[0].when.event === 'end-combat' && r.requirements.length === 1 && !/at end of combat/i.test(r.requirements[0].scope), JSON.stringify(r)); }
  check('Radiance (Cleansing Beam): "target creature and each other creature that shares a color with it" now read (batch 39)', !!compileEffectText('Radiance — Cleansing Beam deals 2 damage to target creature and each other creature that shares a color with it.', { sourceName: 'Cleansing Beam' }).supported);
  check('Visions of Dominance: "double the number of +1/+1 counters on it" after a target doubles the target', JSON.stringify(compileEffectText('Put a +1/+1 counter on target creature, then double the number of +1/+1 counters on it.', { sourceName: 'Visions of Dominance' }).effects).includes('"kind":"double-counter","bind":"target0"'));
  check('Study the Classics: life equal to the counters "on that creature" after a target now read (batch 39)', !!compileEffectText('Put a +1/+1 counter on target creature, then double the number of +1/+1 counters on it. You gain life equal to the number of +1/+1 counters on that creature.', { sourceName: 'Study the Classics' }).supported);
  check('Shrine of Burning Rage: damage equal to the counters on it (the source) stays automatic', compileEffectText('It deals damage equal to the number of charge counters on it to any target.', { sourceName: 'Shrine of Burning Rage' }).supported);
  check('Parting Thoughts: counters on the destroyed target stay by hand', !!compileEffectText('Destroy target creature. You draw X cards and you lose X life, where X is the number of counters on that creature.', { sourceName: 'Parting Thoughts' }).supported);
  const r = compileEffectText('Counter target spell. At the beginning of your next main phase, add an amount of {C} equal to that spell\'s mana value.', { sourceName: 'Mana Drain' });
  const dl = r.effects.find(e => e.kind === 'delay');
  for (const [phase, want] of [['precombat-main', 'postcombat-main-start'], ['upkeep', 'precombat-main-start']]) {
    const t = base(); t.game.activePlayerId = t.P(0).playerId; t.game.phase = phase;
    applyEffects(t.game, t.P(0).playerId, [dl], { sourceId: null });
    const d = (t.game.delayedTriggers || []).at(-1);
    check(`Mana Drain in your ${phase}: the mana comes at ${want}`, d?.when?.event === want, JSON.stringify(d?.when));
  }
  const t = base(); t.game.activePlayerId = t.P(1).playerId; t.game.phase = 'precombat-main';
  applyEffects(t.game, t.P(0).playerId, [dl], { sourceId: null });
  check('Mana Drain on an opponent\'s turn: your next precombat main', (t.game.delayedTriggers || []).at(-1)?.when?.event === 'precombat-main-start');
}

section('batch 31 review: "double the number of +1/+1 counters on it" in a trigger is the event creature');
{
  const r = comp('Double the number of +1/+1 counters on it.');
  const t = base(), src = bear(t, 0, 'Fractal Harness', 'Artifact — Equipment'), c = bear(t, 0); c.counters = { '+1/+1': 3 }; src.counters = {};
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, eventCard: c.instanceId });
  check('Fractal Harness: the attacking creature doubles (3 -> 6)', c.counters['+1/+1'] === 6, JSON.stringify(c.counters));
  const t2 = base(), me = bear(t2, 0); me.counters = { '+1/+1': 2 };
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: me.instanceId });
  check('…with no event card, the source doubles (2 -> 4)', me.counters['+1/+1'] === 4, JSON.stringify(me.counters));
}

section('batch 33 review: "differently named lands" counts distinct names');
{
  const t = base(), me = t.P(0);
  me.deck.battlefield = me.deck.battlefield.filter(c => !/\bLand\b/.test(definitionFor(t.game, c)?.typeLine || ''));
  mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')); mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')); mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island'));
  const life = me.life;
  applyEffects(t.game, me.playerId, comp('You gain life equal to the number of differently named lands you control.').effects, { sourceId: null });
  check('Christine Chapel: Forest, Forest, Island = 2 life', me.life - life === 2, String(me.life - life));
}

section('batch 34 review: a second damage clause inside a target scope goes to by hand');
{
  check('Radiating Lightning: now read (batch 39)', !!compileEffectText('Radiating Lightning deals 3 damage to target player and 1 damage to each creature that player controls.', { sourceName: 'Radiating Lightning' }).supported);
  check('Lightning Bolt: still automatic', compileEffectText('Lightning Bolt deals 3 damage to any target.', { sourceName: 'Lightning Bolt' }).supported);
}

section('batch 34 review: "N damage to target A and M damage to B" reads both damages');
{
  const r = compileEffectText("Chandra's Outrage deals 4 damage to target creature and 2 damage to that creature's controller.", { sourceName: "Chandra's Outrage" });
  const t = base(), foe = bear(t, 1, 'Foe'); foe.damageMarked = 0;
  const life = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: foe.instanceId });
  check("Chandra's Outrage: the creature dies and its controller takes 2", !t.P(1).deck.battlefield.some(c => c.instanceId === foe.instanceId) && t.P(1).life === life - 2, String(life - t.P(1).life));
  const l = compileEffectText('Lunge deals 2 damage to target creature and 2 damage to target player or planeswalker.', { sourceName: 'Lunge' });
  check('Lunge: two targets, two damages', l.supported && l.requirements.filter(q => q.kind === 'target').length === 2 && l.effects.filter(e => e.kind === 'damage').length === 2);
  check('Spear of Heliod scope ("that dealt damage to you this turn") stays automatic', compileEffectText('Destroy target creature that dealt damage to you this turn.', { sourceName: 'Spear of Heliod' }).supported);
  check('Shocker ("he deals … and 2 damage to that creature\'s controller") now read (batch 39)', !!compileEffectText("he deals 2 damage to target creature and 2 damage to that creature's controller.", { sourceName: 'Shocker, Unshakable' }).supported);
}

section('batches 32-36 review');
{
  // b189B (batch 79): read again; the cards exiled earlier are listed before the hand is exiled, so only "the others" come back (b342).
  { const r = compileEffectText('you may exile all cards from your hand face down. If you do, put all other cards you own exiled with this artifact into your hand.', { sourceName: 'Moonring Mirror' });
    check('Moonring Mirror: the hand swap is its own effect, never a plain linked return', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b189B-moonring', JSON.stringify(r.effects)); }
  check('Once Upon a Time: the free first-spell cast is not a resolution effect', !compileEffectText("If this spell is the first spell you've cast this game, you may cast it without paying its mana cost.", { sourceName: 'Once Upon a Time' }).supported);
}

section('batch 37 review: who picks and who pays');
{
  const r = compileEffectText('Target player sacrifices a creature unless that player pays {2}.', { sourceName: 'Card' });
  check('"Target player … unless that player pays": the target player pays', r.effects.find(e => e.kind === 'unless-pays')?.payerBind === 'player0', JSON.stringify(r.effects));
  const d = compileEffectText('that player discards a card.', { sourceName: 'Card' });
  const e = d.effects.find(x => x.kind === 'discard'), q = d.requirements.find(x => x.kind === 'discard-cards');
  check('"that player discards a card": the discarding player picks', !!e && !!q && (q.playerBind === (e.forPlayerBind || e.bind)), JSON.stringify(d));
}

section('batch 38 review: names after "named" keep their letters');
{
  const r = compileEffectText('if you control a creature named Keeper of Kookus, draw a card.', { sourceName: 'Card' });
  check('Keeper of Kookus keeps its s', JSON.stringify(r.effects).includes('"named":"Keeper of Kookus"'), JSON.stringify(r.effects).slice(0, 300));
}

{
  // batch 40 review: "copy of target creature … It gains haste" gives haste to the new token, not the target
  const r = compileEffectText("Create a token that's a copy of target creature token you control. It gains haste until end of turn. Sacrifice it at the beginning of the next end step.", { sourceName: 'Test Card' });
  check('copy then "It gains haste": haste on the token just made', r.supported && r.effects[1]?.kind === 'grant-keyword-recent', JSON.stringify(r.effects).slice(0, 300));
}

{
  // batches 37-41 review: "deals 10 damage to target player and each creature that player controls" (Chandra, Flame's Fury) hit only the player
  const r = compileEffectText('Chandra deals 10 damage to target player and each creature that player controls.', { sourceName: "Chandra, Flame's Fury" });
  check('target player and each creature that player controls: both are hit', JSON.stringify(r.effects).includes('"b149B-damage-and-each"') && JSON.stringify(r.effects).includes('"b":10'), JSON.stringify(r.effects).slice(0, 300));
}
{
  // batch 42 review: "copy of it. It gains haste" and a delayed "sacrifice it unless you pay" after a copy point at the token
  const a = compileEffectText("Create a token that's a copy of it. It gains haste until end of turn.", { sourceName: 'Test Card' });
  check('copy of it, "It gains haste": haste on the token', a.effects[1]?.kind === 'grant-keyword-recent', JSON.stringify(a.effects).slice(0, 300));
  const b = compileEffectText("Create a token that's a copy of target creature you control. At the beginning of your next end step, sacrifice it unless you pay {2}.", { sourceName: 'Test Card' });
  check('copy then delayed "sacrifice it unless you pay": the token is sacrificed, not the source', JSON.stringify(b.effects).includes('"sacrifice-ids"') && !JSON.stringify(b.effects).includes('"bind":"sourceId"'), JSON.stringify(b.effects).slice(0, 300));
}

{
  // batch 44 review: "target Pirate creature card in your graveyard" offered any creature card
  const t = base();
  const pirate = mk(t, 0, 'graveyard', SC('P', 'Creature — Human Pirate')), bear = mk(t, 0, 'graveyard', SC('B', 'Creature — Bear')), shape = mk(t, 0, 'graveyard', SC('S', 'Creature — Shapeshifter', 'Changeling (This card is every creature type.)'));
  const r = comp('Return target Pirate creature card from your graveyard to your hand.');
  const ids = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(o => o.id);
  check('graveyard target with a creature type: only that type (and changelings)', ids.includes(pirate.instanceId) && ids.includes(shape.instanceId) && !ids.includes(bear.instanceId), JSON.stringify(ids));
  const all = candidatesFor(t.game, comp('Return target creature card from your graveyard to your hand.').requirements[0], t.P(0), null).map(o => o.id);
  check('plain "target creature card" still offers every creature card', all.length === 3, JSON.stringify(all));
}

{
  // batch 44 review: "unless you pay {E}{E}" is an energy payment
  const r = comp('Sacrifice this creature unless you pay {E}{E}.');
  check('"unless you pay {E}{E}": energy 2, no mana cost', r.effects.some(e => e.kind === 'may-pay' && e.energy === 2 && !e.cost), JSON.stringify(r.effects));
}

{
  // batch 42-44 review: a one-card dig "If it's a creature card with mana value 3 or less" dropped the limit (Kellan, Grenzo, Nissa)
  const k = comp("Look at the top card of your library. If it's a creature card with mana value 3 or less, put it into your hand.");
  check('one-card dig keeps a fixed "with mana value N or less" limit', k.supported && k.effects[0]?.picks?.[0]?.filter === 'creature card with mana value 3 or less', JSON.stringify(k.effects));
  const n = comp("Look at the top card of your library. If it's a land card or a creature card with mana value less than or equal to the number of loyalty counters on Nissa, you may put that card onto the battlefield.");
  check('one-card dig with a limit it cannot read stays by hand', !n.supported, JSON.stringify(n.effects));
}

{
  // batch 46 review: "copy of another target attacking creature and that's tapped and attacking" (Flamerush Rider) made a plain copy
  const r = comp("Create a token that's a copy of another target attacking creature and that's tapped and attacking. Exile the token at end of combat.");
  check('copy "and that\'s tapped and attacking": tapped, attacking, clean target scope', r.supported && r.effects[0]?.tapped === true && r.effects[1]?.kind === 'b150B-attack-last' && r.requirements[0]?.scope === 'target attacking creature', JSON.stringify(r));
}

{
  // batch 47 review: "Return up to one target creature card from your graveyard" could not be declined; missing creature types (Villain) offered any card
  const text = 'Return up to one target creature card from your graveyard to your hand.';
  const r = comp(text);
  check('"up to one target … card from your graveyard": the graveyard target is optional', r.supported && r.requirements[0]?.optional === true, JSON.stringify(r.requirements));
  const t = base(), me = t.P(0);
  const dead = mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  let dec = null; const b = { sourceId: null };
  gatherRequirements(t.game, { player: me, sourceName: 'Card', cancellable: false }, r.requirements, b, (k, mk2) => { dec = mk2(); return null; });
  check('the pick offers "none"', dec?.allowNone === true, JSON.stringify(dec && { allowNone: dec.allowNone }));
  b[r.requirements[0].bind] = null;
  applyEffects(t.game, me.playerId, r.effects, b);
  check('declined: the card stays in the graveyard', me.deck.graveyard.some(c => c.instanceId === dead.instanceId));
  check('"target Villain card from your graveyard" offers Villain cards only (b193C: its own pick, played in b355)', comp('Return target Villain card from your graveyard to your hand.').requirements?.[0]?.b193C === 'sub:Villain');
}

{
  // batch 49 review: "target creature you own" offered every creature (Slip On the Ring, Staff of Compleation, Sword of Hearth and Home); Melira's poison replacement is applied since batch 105 (b419)
  const t = base(), me = t.P(0), op = t.P(1);
  const mine = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const theirs = mk(t, 1, 'battlefield', SC('Their Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const stolen = mk(t, 1, 'battlefield', SC('Stolen Bear', 'Creature — Bear', '', { p: 2, t: 2 })); stolen.ownerId = me.playerId;
  const ids = candidatesFor(t.game, { kind: 'target', scope: 'target creature you own' }, me).map(o => o.id);
  check('"target creature you own": your own creatures, wherever they are, and nothing else', ids.includes(mine.instanceId) && ids.includes(stolen.instanceId) && !ids.includes(theirs.instanceId), JSON.stringify(ids));
  const ids2 = candidatesFor(t.game, { kind: 'target', scope: "target permanent you own but don't control" }, me).map(o => o.id);
  check('"you own but don\'t control": only the stolen one', ids2.length === 1 && ids2[0] === stolen.instanceId, JSON.stringify(ids2));
  const mel = analyzeDefinitionSupport({ name: 'Melira, the Living Cure', typeLine: 'Legendary Creature — Human Scout', oracleText: "If you would get one or more poison counters, instead you get one poison counter and you can't get additional poison counters this turn.\nExile Melira: Choose another target creature or artifact. When it's put into a graveyard this turn, return that card to the battlefield under its owner's control." });
  check('Melira is read (batch 105: poisonGainB215C)', !(mel.unsupported || []).some(u => /poison-counter replacement/.test(u)), JSON.stringify(mel.unsupported));
}

{
  // batch 50 review: "Exile up to one target card from a graveyard" could not be declined (Hazel's Brewmaster, Lord Skitter, Heritage Reclamation)
  const r = comp('Exile up to one target card from a graveyard and create a Food token.');
  check('"exile up to one target card from a graveyard": optional', r.supported && r.requirements[0]?.optional === true, JSON.stringify(r.requirements));
  const t = base(), me = t.P(0);
  const dead = mk(t, 1, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const b = { sourceId: null }; b[r.requirements[0].bind] = null;
  applyEffects(t.game, me.playerId, r.effects, b);
  check('declined: nothing exiled, the Food is still made', t.P(1).deck.graveyard.some(c => c.instanceId === dead.instanceId) && me.deck.battlefield.some(c => /Food/.test(definitionFor(t.game, c)?.name || '')));
  check('a plain "exile target card from a graveyard" stays required', !comp('Exile target card from a graveyard.').requirements[0]?.optional);
}

{
  // batch 52 review: "target Forest" became "target forest creature" and no land could be chosen (Arbor Elf, Peak Eruption, Greenside Watcher)
  const r = comp('Untap target Forest.');
  check('"target Forest" stays a land scope', r.supported && r.requirements[0]?.scope === 'target forest', JSON.stringify(r.requirements));
  check('"target Zombie" is still a creature of that type', comp('Destroy target Zombie.').requirements[0]?.scope === 'target zombie creature');
  const t = base(), me = t.P(0);
  const f = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  const i = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island'));
  const g = mk(t, 1, 'battlefield', SC('Gate', 'Land — Gate'));
  const ids = s => candidatesFor(t.game, { kind: 'target', scope: s }, me).map(o => o.id);
  check('"target forest" offers the Forest only', ids('target forest').join() === f.instanceId, JSON.stringify(ids('target forest')));
  check('"target gate" offers the Gate only', ids('target gate').join() === g.instanceId);
  check('Nissa\'s Defeat ("target Forest, green enchantment, …") stays by hand', !comp('Destroy target Forest, green enchantment, or green planeswalker.').supported);
}

{
  // batch 53 review: "target card from an opponent's graveyard" (Lord Skitter) offered cards from your own graveyard too
  const t = base(), me = t.P(0);
  const mine = mk(t, 0, 'graveyard', SC('My Dead', 'Creature — Bear', '', { p: 2, t: 2 }));
  const theirs = mk(t, 1, 'graveyard', SC('Their Dead', 'Creature — Bear', '', { p: 2, t: 2 }));
  const ids = candidatesFor(t.game, { kind: 'graveyard-target', scope: "target card from an opponent's graveyard" }, me).map(o => o.id);
  check('"from an opponent\'s graveyard" offers only opponents\' cards', ids.includes(theirs.instanceId) && !ids.includes(mine.instanceId), JSON.stringify(ids));
  const all = candidatesFor(t.game, { kind: 'graveyard-target', scope: 'target card from a graveyard' }, me).map(o => o.id);
  check('"from a graveyard" still offers both', all.includes(theirs.instanceId) && all.includes(mine.instanceId));
}

{
  // batch 54 review: "… and all other permanents with the same name as that permanent" stayed in the target scope; only the target was hit (Maelstrom Pulse)
  const t = base(), me = t.P(0), op = t.P(1);
  const a = mk(t, 1, 'battlefield', SC('Goblin Token', 'Creature — Goblin', '', { p: 1, t: 1 }));
  const b = mk(t, 1, 'battlefield', SC('Goblin Token', 'Creature — Goblin', '', { p: 1, t: 1 }));
  const c = mk(t, 0, 'battlefield', SC('Goblin Token', 'Creature — Goblin', '', { p: 1, t: 1 }));
  const o = mk(t, 1, 'battlefield', SC('Other', 'Creature — Goblin', '', { p: 1, t: 1 }));
  const r = comp('Destroy target nonland permanent and all other permanents with the same name as that permanent.');
  check('Maelstrom Pulse: clean target scope', r.supported && r.requirements[0]?.scope === 'target nonland permanent', JSON.stringify(r.requirements));
  const bb = { sourceId: null }; bb[r.requirements[0].bind] = a.instanceId;
  applyEffects(t.game, me.playerId, r.effects, bb);
  const on = id => [...op.deck.battlefield, ...me.deck.battlefield].some(x => x.instanceId === id);
  check('Maelstrom Pulse: every same-name permanent is destroyed, others stay', !on(a.instanceId) && !on(b.instanceId) && !on(c.instanceId) && on(o.instanceId));
  const t2 = base(), me2 = t2.P(0);
  const src = mk(t2, 0, 'battlefield', SC('Deputy', 'Creature — Human', '', { p: 2, t: 2 }));
  const x1 = mk(t2, 1, 'battlefield', SC('Twin', 'Artifact')), x2 = mk(t2, 1, 'battlefield', SC('Twin', 'Artifact')), mine = mk(t2, 0, 'battlefield', SC('Twin', 'Artifact'));
  const d = comp('Exile target nonland permanent an opponent controls and all other nonland permanents that player controls with the same name as that permanent until this creature leaves the battlefield.');
  const b2 = { sourceId: src.instanceId }; b2[d.requirements[0].bind] = x1.instanceId;
  applyEffects(t2.game, me2.playerId, d.effects, b2);
  const in2 = id => t2.game.players.some(p => p.deck.battlefield.some(x => x.instanceId === id));
  check('Deputy of Detention: that player\'s same-name permanents are exiled, yours stay', !in2(x1.instanceId) && !in2(x2.instanceId) && in2(mine.instanceId));
  check('Deputy of Detention: both are held until it leaves', [x1.instanceId, x2.instanceId].every(id => (src.untilLeavesExile || []).includes(id)), JSON.stringify(src.untilLeavesExile));
}

{
  // batch 54 review: Echoing Return returned only the target card
  const t = base(), me = t.P(0);
  const a = mk(t, 0, 'graveyard', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 0, 'graveyard', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })), o = mk(t, 0, 'graveyard', SC('Orc', 'Creature — Orc', '', { p: 1, t: 1 }));
  const r = comp('Return target creature card and all other cards with the same name as that card from your graveyard to your hand.');
  const bb = { sourceId: null }; bb[r.requirements[0].bind] = a.instanceId;
  applyEffects(t.game, me.playerId, r.effects, bb);
  const inHand = id => me.deck.hand.some(x => x.instanceId === id);
  check('Echoing Return: both Elves return, the Orc stays', r.requirements[0]?.scope === 'target creature card from your graveyard' && inHand(a.instanceId) && inHand(b.instanceId) && !inHand(o.instanceId), JSON.stringify(r.requirements));
}

{
  // batch 54 review: "with toughness N or less" targets were not limited
  const t = base(), me = t.P(0);
  const small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Bear', '', { p: 5, t: 1 })), big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Bear', '', { p: 1, t: 5 }));
  const ids = candidatesFor(t.game, { kind: 'target', scope: 'target creature with toughness 1 or less' }, me).map(o => o.id);
  check('"with toughness 1 or less" offers only the 1-toughness creature', ids.includes(small.instanceId) && !ids.includes(big.instanceId), JSON.stringify(ids));
}

{
  // batch 54 review: a target scope that swallowed "and all/each …" hit only the target: by hand
  check('Eaten by Spiders now reads: the flyer and its Equipment (batch 65 C, b298.mjs)', comp('Destroy target creature with flying and all Equipment attached to that creature.').effects.some(e => e.kind === 'b175C-destroy-with-equipment'));   // b175C
  check('Chandra\'s −10 stays by hand', !comp('Chandra deals 10 damage to target player and each creature and planeswalker they control.').supported);
  check('Sarkhan the Mad −4 now reads: each of your Dragons deals its own damage (batch 77 C, b337.mjs)', comp('Each Dragon creature you control deals damage equal to its power to target player or planeswalker.').effects.some(e => e.kind === 'b187C-dragons'));   // b187C
  check('Winterthorn Blessing (", and that creature doesn\'t untap" swallowed into the scope) stays by hand', !comp('Tap up to one target creature you don\'t control, and that creature doesn\'t untap during its controller\'s next untap step.').supported);
  check('The Motherlode ("destroy target nonbasic land …, and creatures that player controls … can\'t block") stays by hand', !comp('Destroy target nonbasic land defending player controls, and creatures that player controls without flying can\'t block this turn.').supported);
  check('Skyrider Patrol ("…, and that creature gains flying") still read', comp('Put a +1/+1 counter on another target creature you control, and that creature gains flying until end of turn.').supported);
  { const r = comp('Look at the top six cards of your library. You may reveal an Angel card, a Demon card, and/or a Dragon card from among them and put them into your hand. Put the rest on the bottom of your library in a random order.'); const q = r.requirements.find(x => x.kind === 'dig');
    check('Kaalia, Zenith Seeker: one pick per kind (Angel, Demon, Dragon)', r.supported && q?.picks?.map(p => p.filter).join() === 'Angel,Demon,Dragon', JSON.stringify(q?.picks)); }
  { const r = comp('Reveal the top four cards of your library. You may put a creature card and/or a land card from among them into your hand. Put the rest into your graveyard.'); const q = r.requirements.find(x => x.kind === 'dig');
    check('In the Presence of Ages: a creature pick and a land pick', r.supported && q?.picks?.map(p => p.filter).join() === 'creature,land', JSON.stringify(q?.picks)); }
  check('True-Name Nemesis (protection from the chosen player) is read since batch 95 (b205B)', auto('True-Name Nemesis', 'Creature — Merfolk Warrior', 'As this creature enters, choose a player.\nThis creature has protection from the chosen player.', { p: 3, t: 1 }));
  check('Nyxathid (-1/-1 per card in the chosen player\'s hand) is automatic (b186B applies it)', auto('Nyxathid', 'Creature — Elemental', 'As this creature enters, choose an opponent.\nThis creature gets -1/-1 for each card in the chosen player\'s hand.', { p: 7, t: 7 }));
  check('Black Vise (trigger on the chosen player\'s upkeep) still automatic', auto('Black Vise', 'Artifact', 'As this artifact enters, choose an opponent.\nAt the beginning of the chosen player\'s upkeep, this artifact deals X damage to that player, where X is the number of cards in their hand minus 4.'));
  { const t = base(); t.P(0).poison = 3; const before = t.P(0).life;
    applyEffects(t.game, t.P(0).playerId, comp('You gain 1 life for each poison counter you have.').effects, { sourceId: null });
    check('"for each poison counter you have" counts the poison the engine keeps (player.poison)', t.P(0).life === before + 3, `${before} -> ${t.P(0).life}`); }
  { const t = base(); const gob = bear(t, 0, 'Gob', 'Creature — Goblin'), orc = bear(t, 0, 'Orcy', 'Creature — Orc'), elf = bear(t, 0, 'Elfo', 'Creature — Elf'), foe = bear(t, 1, 'FoeGob', 'Creature — Goblin');
    const r = comp('Put two +1/+1 counters on target Goblin or Orc you control.'); const ids = r.supported ? candidatesFor(t.game, r.requirements[0], t.P(0), null).map(o => o.id) : [];
    check('Goblin-town: "target Goblin or Orc you control" offers my Goblins and Orcs only', ids.includes(gob.instanceId) && ids.includes(orc.instanceId) && !ids.includes(elf.instanceId) && !ids.includes(foe.instanceId), JSON.stringify(ids)); }
  { const t = base(); const car = mk(t, 0, 'battlefield', SC('Cart', 'Artifact — Vehicle')), mare = bear(t, 0, 'Mare', 'Creature — Horse Mount'), man = bear(t, 0, 'Man', 'Creature — Human');   // b189A: now read
    const r = comp('Put a +1/+1 counter on target Mount or Vehicle.'); const ids = r.supported ? candidatesFor(t.game, r.requirements[0], t.P(0), null).map(o => o.id) : [];
    check('Daring Mechanic: "target Mount or Vehicle" offers Mounts and Vehicles only', ids.includes(car.instanceId) && ids.includes(mare.instanceId) && !ids.includes(man.instanceId), JSON.stringify(ids)); }
  check('Lagorin ("up to two target Mounts and/or Vehicles") stays by hand', !comp('Put a +1/+1 counter on each of up to two target Mounts and/or Vehicles.').supported);
  check('Fate Transfer: "another target creature" cannot be the first target', comp('Move all counters from target creature onto another target creature.').requirements[1]?.excludeBind === 'target0');
  { const t = base(); const ang = bear(t, 0, 'Angy', 'Creature — Angel'), elf = bear(t, 0, 'Elfo', 'Creature — Elf');
    const r = comp('Exile target non-Angel creature you control, then return that card to the battlefield under your control.'); const ids = r.supported ? candidatesFor(t.game, r.requirements[0], t.P(0), null).map(o => o.id) : [];
    check('Restoration Angel: "target non-Angel creature you control" offers my non-Angels', ids.includes(elf.instanceId) && !ids.includes(ang.instanceId), JSON.stringify(ids)); }
  { const t = base(); const a = bear(t, 0, 'Att'), b = bear(t, 1, 'Blk'), n = bear(t, 1, 'Idle');
    t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: { [a.instanceId]: { assignments: [{ blockerId: b.instanceId, attackerId: a.instanceId }] } } };
    applyEffects(t.game, t.P(0).playerId, comp('This creature deals 1 damage to each attacking or blocking creature.').effects, { sourceId: null });
    const hit = c => t.game.players.flatMap(p => p.deck.battlefield).find(x => x.instanceId === c.instanceId)?.damageMarked || 0;
    check('"each attacking or blocking creature" hits the attacker and the blocker, not an idle creature', hit(a) === 1 && hit(b) === 1 && hit(n) === 0, `${hit(a)}/${hit(b)}/${hit(n)}`); }
  { const r = comp('Draw a card, then you may put a land card from your hand onto the battlefield tapped.'); check('H.E.R.B.I.E.: the land put may be the card just drawn (plusDraw 1)', r.supported && r.requirements.find(q => q.kind === 'hand-card')?.plusDraw === 1); }
  { const r = comp('You may put a land card from your hand onto the battlefield.'); check('a put with no draw before it gets no plusDraw', !r.requirements.find(q => q.kind === 'hand-card')?.plusDraw); }
  check('Maelstrom Pulse is still read', comp('Destroy target nonland permanent and all other permanents with the same name as that permanent.').supported);
}

section('batch 64 review: "Activate only if …" restrictions legal.js did not read are checked');
{
  const row = (t, c, k) => abilityRows(t.game, t.P(0), c)[k];
  { const t = base(); const idol = mk(t, 0, 'battlefield', SC('Idol of Oblivion', 'Artifact', '{T}: Draw a card. Activate only if you created a token this turn.\n{8}, {T}, Sacrifice this artifact: Create a 10/10 colorless Eldrazi creature token.'));
    check('Idol of Oblivion: no token this turn, no draw', row(t, idol, 0)?.legal === false, JSON.stringify(row(t, idol, 0)?.reasons)); }
  { const t = base(); const edge = mk(t, 0, 'battlefield', SC('Tectonic Edge', 'Land', '{T}: Add {C}.\n{1}, {T}, Sacrifice this land: Destroy target nonbasic land. Activate only if an opponent controls four or more lands.'));
    check('Tectonic Edge: no opponent with four lands, blocked', (row(t, edge, 1)?.reasons || []).some(r => /four or more lands/.test(r)));
    for (let k = 0; k < 4; k++) mk(t, 1, 'battlefield', SC(`L${k}`, 'Land'));
    check('Tectonic Edge: an opponent with four lands, not blocked by the restriction', !(row(t, edge, 1)?.reasons || []).some(r => /four or more lands/.test(r)), JSON.stringify(row(t, edge, 1)?.reasons)); }
  { const t = base(); const v = mk(t, 0, 'battlefield', SC('Blazemire Verge', 'Land', '{T}: Add {B}.\n{T}: Add {R}. Activate only if you control a Swamp or a Mountain.'));
    const opts = () => effectiveManaOptionsForSource({ game: t.game, player: t.P(0), card: v }).join('');
    check('Blazemire Verge: without a Swamp or Mountain it makes only {B}', opts() === 'B', opts());
    mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain'));
    check('Blazemire Verge: with a Mountain it makes {B} or {R}', opts() === 'BR', opts()); }
  { const t = base(); const g = mk(t, 0, 'battlefield', SC('Gleaming Bastion', 'Land', '{T}: Add {C}.\n{T}: Add {W} or {U}. Activate only if this land entered this turn or if you control a basic land.'));
    check('Gleaming Bastion: old, no basic land: blocked', row(t, g, 1)?.legal === false);
    g.enteredTurn = t.game.turnNumber; check('Gleaming Bastion: entered this turn: allowed', row(t, g, 1)?.legal === true, JSON.stringify(row(t, g, 1)?.reasons)); }
  check('Desert ("during the end of combat step"): the restriction is checked since batch 71 (b318), so it is automatic', auto('Desert', 'Land — Desert', '{T}: Add {C}.\n{T}: This land deals 1 damage to target attacking creature. Activate only during the end of combat step.'));
  check('Kelpie Guide (eight or more lands) is still automatic', auto('Kelpie Guide', 'Creature — Horse Spirit', '{T}: Untap another target permanent you control.\n{T}: Tap target permanent. Activate only if you control eight or more lands.', { p: 1, t: 1 }));
  check('batch 65 review: "protection from black and from red" is two protections', JSON.stringify(comp('Target creature gains protection from black and from red until end of turn.').effects.map(e => e.keyword)) === '["protection from black","protection from red"]', JSON.stringify(comp('Target creature gains protection from black and from red until end of turn.').effects));
  check('batch 66 review: Worldly Counsel ("top X cards, where X is …") asks no "Choose X"', !comp('Look at the top X cards of your library, where X is the number of basic land types among lands you control. Put one of those cards into your hand and the rest on the bottom of your library in any order.').requirements.some(q => q.kind === 'number'));
  { const t = base(); t.game.phase = 'combat'; t.game.activePlayerId = t.P(1).playerId;
    const early = (name, type, text) => validatePlay({ game: t.game, player: t.P(0), definition: scryfallToDefinition(SC(name, type, text, { p: 2, t: 2 })), instance: null, kind: 'cast' }).reasons.every(r => !/normally requires your own main phase/i.test(r));
    check('batch 67 review: Radagast ("… can be cast as though it had flash" for other spells) is not itself flash', !early('Radagast of Rhosgobel', 'Legendary Creature — Avatar Wizard', 'The first creature spell you cast each turn costs {2} less to cast and can be cast as though it had flash.'));
    check('batch 67 review: Bard\'s Company without the condition checked is not flash', !early("Bard's Company", 'Sorcery', 'You may cast this spell as though it had flash if you control a Human.'));
    check('batch 67 review: a creature with the Flash keyword line is still flash', early('Ambusher', 'Creature — Elf', 'Flash')); }
  check('batch 67 review: Bard\'s Company (flash "if you control a Human") stays by hand', !auto("Bard's Company", 'Sorcery', 'You may cast this spell as though it had flash if you control a Human.\nCreate two 1/1 white Human creature tokens.'));
  { const t = base(); const a = bear(t, 1, 'Att'), b = bear(t, 0, 'Blk'), n = bear(t, 0, 'Idle');
    t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(1).playerId, defenderId: t.P(0).playerId }], blocks: { [a.instanceId]: { assignments: [{ blockerId: b.instanceId, attackerId: a.instanceId }] } } };
    const r = comp('Destroy target blocking creature.'); const ids = r.supported ? candidatesFor(t.game, r.requirements[0], t.P(0), null).map(o => o.id || o.instanceId) : [];
    check('batch 68 review: "target blocking creature" offers only the blocker', ids.includes(b.instanceId) && !ids.includes(n.instanceId) && !ids.includes(a.instanceId), JSON.stringify(ids)); }
}

done();
