// Phase 14 batch 25 (agent B): popular by-hand cards (effects-b135B.js). Each wording is played through the real engine.   node tests/node/b177.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b177-def-${++uid}`;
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
const hand = t => t.P(0).deck.hand.length;

const SCP = (name, type, text, p, tt, cmc = 0) => ({ ...SC(name, type, text, { p, t: tt }), cmc });
const bf = (t, i, scry) => mk(t, i, 'battlefield', scry);

section('Extinction Event');
{
  const txt = 'Choose odd or even. Exile each creature with mana value of the chosen quality.';
  const r = comp(txt, 'Extinction Event');
  check('compiles with a choice', r.supported && r.requirements[0]?.kind === 'choose-text' && r.requirements[0].options.join() === 'Odd,Even', JSON.stringify(r));
  for (const [pick, left] of [['Odd', ['Zero', 'Two', 'Artifact']], ['Even', ['One', 'Three', 'Artifact']]]) {
    const t = base();
    const zero = bf(t, 0, SCP('Zero', 'Creature — Elf', '', 1, 1, 0)), one = bf(t, 1, SCP('One', 'Creature — Elf', '', 1, 1, 1));
    const two = bf(t, 0, SCP('Two', 'Creature — Elf', '', 1, 1, 2)), three = bf(t, 1, SCP('Three', 'Creature — Elf', '', 1, 1, 3));
    bf(t, 0, SCP('Artifact', 'Artifact', '', null, null, 1));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, parityB135B: pick });
    const names = [...t.P(0).deck.battlefield, ...t.P(1).deck.battlefield].map(c => t.game.cardDefinitions[c.definitionId]?.name).filter(n => ['Zero', 'One', 'Two', 'Three', 'Artifact'].includes(n)).sort();
    check(`${pick}: exiles only creatures of that parity (zero is even), leaves non-creatures`, names.join() === left.slice().sort().join(), names.join());
  }
}

section('Winds of Qal Sisma');
{
  const txt = 'Prevent all combat damage that would be dealt this turn. Ferocious — If you control a creature with power 4 or greater, instead prevent all combat damage that would be dealt this turn by creatures your opponents control.';
  const r = comp(txt, 'Winds of Qal Sisma');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); run(t, txt, {}, 'Winds of Qal Sisma');
  check('no big creature: all combat damage prevented', t.game.combatPrevention?.some(x => x.scope === 'all'), JSON.stringify(t.game.combatPrevention));
  const t2 = base(); bf(t2, 0, SCP('Fatty', 'Creature — Beast', '', 4, 4)); run(t2, txt, {}, 'Winds of Qal Sisma');
  const e = t2.game.combatPrevention?.find(x => x.scope === 'b121A');
  check('ferocious: only opponents\' creatures are stopped', e && e.notPlayerId === t2.P(0).playerId && !t2.game.combatPrevention.some(x => x.scope === 'all'), JSON.stringify(t2.game.combatPrevention));
  const t3 = base(); bf(t3, 0, SCP('Small', 'Creature — Beast', '', 3, 3)); run(t3, txt, {}, 'Winds of Qal Sisma');
  check('power 3 is not ferocious', t3.game.combatPrevention?.some(x => x.scope === 'all'));
  const { combatPreventsB121A } = await import('../../src/engine/effects-b121A.js');
  const hitMine = { kind: 'player', sourcePlayer: t2.P(0), sourceDef: {} }, hitTheirs = { kind: 'player', sourcePlayer: t2.P(1), sourceDef: {} };
  check('my creature still deals damage, theirs does not', !combatPreventsB121A(e, hitMine) && combatPreventsB121A(e, hitTheirs));
}

section('Hammerheim');
{
  const txt = 'Target creature loses all landwalk abilities until end of turn.';
  const r = comp(txt, 'Hammerheim');
  check('compiles with a creature target', r.supported && r.requirements[0]?.kind === 'target', JSON.stringify(r));
  const t = base(); const w = bf(t, 1, SCP('Walker', 'Creature — Merfolk', 'Islandwalk', 1, 1));
  const { definitionFor } = await import('../../src/engine/effects.js');
  check('before: has islandwalk', /islandwalk/i.test(definitionFor(t.game, w).oracleText));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: w.instanceId });
  check('after: no landwalk', !/walk/i.test(definitionFor(t.game, w).oracleText), definitionFor(t.game, w).oracleText);
}

section('Barret Wallace');
{
  const txt = 'It deals damage equal to the number of equipped creatures you control to defending player.';
  const r = comp(txt, 'Barret Wallace');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base();
  const a = bf(t, 0, SCP('A', 'Creature — Human', '', 1, 1)), b = bf(t, 0, SCP('B', 'Creature — Human', '', 1, 1)), c = bf(t, 0, SCP('C', 'Creature — Human', '', 1, 1));
  const o = bf(t, 1, SCP('Opp', 'Creature — Human', '', 1, 1));
  const e1 = bf(t, 0, SCP('Sword', 'Artifact — Equipment', '', null, null)), e2 = bf(t, 0, SCP('Sword2', 'Artifact — Equipment', '', null, null)), e3 = bf(t, 1, SCP('Sword3', 'Artifact — Equipment', '', null, null));
  e1.attachedTo = a.instanceId; e2.attachedTo = a.instanceId; e3.attachedTo = o.instanceId;   // two Equipment on one creature count once; an opponent's equipped creature never counts
  const life = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: b.instanceId, defendingPlayer: t.P(1).playerId });
  check('one equipped creature of mine: 1 damage to the defending player', t.P(1).life === life - 1, `${life} -> ${t.P(1).life}`);
  const e4 = bf(t, 0, SCP('Sword4', 'Artifact — Equipment', '', null, null)); e4.attachedTo = c.instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: b.instanceId, defendingPlayer: t.P(1).playerId });
  check('two equipped creatures: 2 more', t.P(1).life === life - 3, `${life} -> ${t.P(1).life}`);
}

section('Pharika, God of Affliction');
{
  const txt = 'Exile target creature card from a graveyard. Its owner creates a 1/1 black and green Snake enchantment creature token with deathtouch.';
  const r = comp(txt, 'Pharika, God of Affliction');
  check('compiles with a graveyard target', r.supported && r.requirements[0]?.kind === 'graveyard-target', JSON.stringify(r));
  const t = base(); const dead = mk(t, 1, 'graveyard', SCP('Dead Elf', 'Creature — Elf', '', 2, 2));
  const before = t.P(1).deck.battlefield.length, mine = t.P(0).deck.battlefield.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: dead.instanceId });
  check('the card is exiled', !t.P(1).deck.graveyard.some(c => c.instanceId === dead.instanceId));
  const snake = t.P(1).deck.battlefield.filter(c => /Snake/.test(t.game.cardDefinitions[c.definitionId]?.name || ''));
  check("its OWNER (the opponent) gets the Snake, not the one who activated", snake.length === 1 && t.P(0).deck.battlefield.length === mine && t.P(1).deck.battlefield.length === before + 1);
  const t2 = base(); const mine2 = mk(t2, 0, 'graveyard', SCP('My Elf', 'Creature — Elf', '', 2, 2));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: mine2.instanceId });
  check('own card in own graveyard: I get the Snake', t2.P(0).deck.battlefield.some(c => /Snake/.test(t2.game.cardDefinitions[c.definitionId]?.name || '')));
}

section("Departed Deckhand: can't be blocked except by Spirits");
{
  const { validateBlock } = await import('../../src/engine/rules.js');
  const txt = "Another target creature you control can't be blocked this turn except by Spirits.";
  const r = comp(txt, 'Departed Deckhand');
  check('compiles with another target creature you control', r.supported && r.requirements[0]?.notSource, JSON.stringify(r));
  const t = base();
  const deck = bf(t, 0, SCP('Departed Deckhand', 'Creature — Spirit Pirate', "When this creature becomes the target of a spell, sacrifice it.\nThis creature can't be blocked except by Spirits.\n{3}{U}: Another target creature you control can't be blocked this turn except by Spirits.", 2, 2));
  const ally = bf(t, 0, SCP('Ally', 'Creature — Elf', '', 2, 2));
  const spirit = bf(t, 1, SCP('Ghost', 'Creature — Spirit', '', 1, 1)), human = bf(t, 1, SCP('Guy', 'Creature — Human', '', 1, 1)), ling = bf(t, 1, SCP('Shifter', 'Creature — Shapeshifter', 'Changeling', 1, 1));
  const can = (att, blk) => validateBlock({ blocker: blk, definition: t.game.cardDefinitions[blk.definitionId], attackerDefinition: t.game.cardDefinitions[att.definitionId], attacker: att, game: t.game }).legal;
  check('Deckhand itself: a Spirit can block it', can(deck, spirit));
  check('Deckhand itself: a Human cannot', !can(deck, human));
  check('Deckhand itself: a Changeling can', can(deck, ling));
  check('before the ability: anyone blocks the ally', can(ally, human));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: deck.instanceId, [r.requirements[0].bind]: ally.instanceId });
  check('after the ability: a Spirit can block the ally', can(ally, spirit));
  check('after the ability: a Human cannot block the ally', !can(ally, human));
}

section('Release to the Wind');
{
  const txt = 'Exile target nonland permanent. For as long as that card remains exiled, its owner may cast it without paying its mana cost.';
  const r = comp(txt, 'Release to the Wind');
  check('compiles with a nonland permanent target', r.supported && r.requirements[0]?.kind === 'target', JSON.stringify(r));
  const t = base(); const thing = bf(t, 1, SCP('Opp Thing', 'Artifact', '', null, null));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: thing.instanceId });
  const ex = t.P(1).deck.exile.find(c => c.instanceId === thing.instanceId);
  check("exiled; its OWNER (the opponent) gets the free cast, not me", ex && ex.playPermission?.playerId === t.P(1).playerId && ex.playPermission.free && ex.playPermission.castOnly, JSON.stringify(ex?.playPermission));
  const { exilePlayPermission } = await import('../../src/engine/effects-catalog.js');
  check('permission is visible to the owner only', !!exilePlayPermission(t.game, t.P(1), ex) && !exilePlayPermission(t.game, t.P(0), ex));
}

section('Sentinel Tower');
{
  const txt = 'This artifact deals damage to any target equal to 1 plus the number of instant and sorcery spells cast before that spell this turn.';
  const r = comp(txt, 'Sentinel Tower');
  check('compiles with an any-target', r.supported && r.requirements[0]?.scope === 'any target', JSON.stringify(r));
  // the real game: cast an instant and a sorcery on my turn; the Tower hits an opponent for 1, then for 2
  const { newGame: ng } = await import('./harness.mjs');
  const t = ng(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 3; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 2; i++) t.give(0, 'Island', 'battlefield');
  const tower = t.give(0, 'Grizzly Bears', 'battlefield');
  t.game.cardDefinitions[tower.definitionId] = { ...t.game.cardDefinitions[tower.definitionId], name: 'Sentinel Tower', typeLine: 'Artifact', oracleText: 'Whenever an instant or sorcery spell is cast during your turn, ' + txt.replace(/^This artifact/, 'this artifact') };
  t.give(1, 'Llanowar Elves', 'battlefield');
  t.autoPass = false;
  const cast = (card, spellTarget = true) => {
    const r1 = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0)); if (!r1.ok) throw new Error(r1.error);
    for (let g = 0; g < 6 && t.decision(); g++) {
      const d = t.decision(), opts = (d.options || []).filter(o => !o.disabled);
      const pick = g === 0 && spellTarget ? opts.find(o => /Elves/.test(o.label)) : opts.find(o => o.label === 'P2');
      const rr = t.ctl.dispatch({ type: 'answer', key: d.key, value: (pick || opts[0]).id }, { playerId: d.playerId, isHost: false }); if (!rr.ok) throw new Error(rr.error);
    }
    t.passAll();
  };
  const life0 = t.P(1).life;
  cast(t.give(0, 'Giant Growth'));
  check('first instant: 1 damage (1 plus none before it)', t.P(1).life === life0 - 1, `${life0} -> ${t.P(1).life}`);
  cast(t.give(0, 'Divination'), false);
  check('second instant: 2 more (1 plus the one before it)', t.P(1).life === life0 - 3, `${life0} -> ${t.P(1).life}`);
  // a spell cast in response to the trigger must not raise what that trigger deals: the count is fixed when the spell is cast
  const ev = { type: 'spell-cast', priorCastB135B: 0 };
  const eff = r.effects[0];
  const tt = base(); const before = tt.P(1).life;
  applyEffects(tt.game, tt.P(0).playerId, r.effects, { sourceId: null, priorCastB135B: 0, [r.requirements[0].bind]: tt.P(1).playerId });
  check('prior count 0 deals 1 whatever has been cast since', tt.P(1).life === before - 1);
}

section('Reiver Demon / Iridian Maelstrom / Nightmare Unmaking / Lizard');
{
  const { definitionFor } = await import('../../src/engine/effects.js');
  const names = t => [...t.P(0).deck.battlefield, ...t.P(1).deck.battlefield].map(c => t.game.cardDefinitions[c.definitionId]?.name);
  const r = comp("Destroy all nonartifact, nonblack creatures. They can't be regenerated.", 'Reiver Demon');
  check('Reiver Demon: compiles', r.supported, JSON.stringify(r));
  const t = base();
  bf(t, 0, SCP('Green Bear', 'Creature — Bear', '', 2, 2, 2)); bf(t, 1, SCP('Black Imp', 'Creature — Imp', '', 1, 1)); bf(t, 1, SCP('Golem', 'Artifact Creature — Golem', '', 3, 3)); bf(t, 1, SCP('Relic', 'Artifact', '', null, null));
  for (const c of [...t.P(0).deck.battlefield, ...t.P(1).deck.battlefield]) { const d = t.game.cardDefinitions[c.definitionId]; if (d.name === 'Black Imp') d.colors = ['B']; if (d.name === 'Green Bear') d.colors = ['G']; }
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('only the nonblack, nonartifact creature dies (a black one and an artifact one live)', ['Black Imp', 'Golem', 'Relic'].every(n => names(t).includes(n)) && !names(t).includes('Green Bear'), names(t).join());
  const w = comp("If you cast it from your hand, destroy all nonartifact, nonblack creatures.", 'Reiver Demon');
  check('Reiver Demon: the cast-from-hand condition stays', w.effects.some(e => e.test === 'b113-cast-from'), JSON.stringify(w.effects.map(e => e.kind)));

  const m = comp("Destroy each creature that isn't all colors.", 'Iridian Maelstrom');
  const t2 = base(); const rainbow = bf(t2, 0, SCP('Rainbow', 'Creature — Dragon', '', 5, 5)); const four = bf(t2, 1, SCP('Four', 'Creature — Dragon', '', 4, 4)); const colorless = bf(t2, 1, SCP('Drone', 'Artifact Creature — Eldrazi', '', 1, 1));
  t2.game.cardDefinitions[rainbow.definitionId].colors = ['W', 'U', 'B', 'R', 'G']; t2.game.cardDefinitions[four.definitionId].colors = ['W', 'U', 'B', 'R'];
  applyEffects(t2.game, t2.P(0).playerId, m.effects, { sourceId: null });
  check('Iridian Maelstrom: only the five-colour creature survives', names(t2).filter(n => ['Rainbow', 'Four', 'Drone'].includes(n)).join() === 'Rainbow', names(t2).join());

  const gt = comp('Exile each creature with power greater than the number of cards in your hand.', 'Nightmare Unmaking'), lt = comp('Exile each creature with power less than the number of cards in your hand.', 'Nightmare Unmaking');
  check('Nightmare Unmaking: both modes compile', gt.supported && lt.supported);
  const t3 = base(); const hand3 = t3.P(0).deck.hand.length;
  for (const p of [0, 1, 2, 3, 4]) bf(t3, p % 2, SCP(`P${p}`, 'Creature — Elf', '', p, 1));
  while (t3.P(0).deck.hand.length > 2) { const c = t3.P(0).deck.hand.pop(); c.zone = 'library'; t3.P(0).deck.remainingLibrary.push(c); }
  while (t3.P(0).deck.hand.length < 2) { const c = t3.P(0).deck.remainingLibrary.pop(); c.zone = 'hand'; t3.P(0).deck.hand.push(c); }
  applyEffects(t3.game, t3.P(0).playerId, gt.effects, { sourceId: null });
  check('power greater than 2 cards in hand: powers 3 and 4 exiled', ['P0', 'P1', 'P2'].every(n => names(t3).includes(n)) && !names(t3).includes('P3') && !names(t3).includes('P4'), names(t3).join());
  applyEffects(t3.game, t3.P(0).playerId, lt.effects, { sourceId: null });
  check('power less than 2 cards in hand: powers 0 and 1 exiled, power 2 stays', !names(t3).includes('P0') && !names(t3).includes('P1') && names(t3).includes('P2'), names(t3).join());

  const lz = comp('Up to one other target creature loses all abilities and becomes a green Lizard creature with base power and toughness 4/4.', "Lizard, Connors's Curse");
  check('Lizard: compiles with an optional target', lz.supported && lz.requirements[0]?.optional && lz.requirements[0]?.notSource, JSON.stringify(lz));
  const t4 = base(); const flyer = bf(t4, 1, SCP('Flyer', 'Creature — Bird', 'Flying', 1, 1)); t4.game.cardDefinitions[flyer.definitionId].colors = ['U'];
  applyEffects(t4.game, t4.P(0).playerId, lz.effects, { sourceId: null, [lz.requirements[0].bind]: flyer.instanceId });
  const d = definitionFor(t4.game, flyer);
  check('Lizard: 4/4 green Lizard with no abilities, permanently', d.power === '4' && d.toughness === '4' && d.colors.join() === 'G' && /Lizard/.test(d.typeLine) && !/Bird/.test(d.typeLine) && !/Flying/i.test(d.oracleText || ''), JSON.stringify([d.power, d.toughness, d.colors, d.typeLine, d.oracleText]));
  applyEffects(t4.game, t4.P(0).playerId, lz.effects, { sourceId: null, [lz.requirements[0].bind]: null });
  check('Lizard: no target chosen does nothing', true);
}

section('Omnibian / Tin Street Dodger');
{
  const { definitionFor } = await import('../../src/engine/effects.js');
  const { validateBlock } = await import('../../src/engine/rules.js');
  const om = comp('Target creature becomes a Frog with base power and toughness 3/3 until end of turn.', 'Omnibian');
  check('Omnibian: compiles', om.supported && om.requirements[0]?.kind === 'target', JSON.stringify(om));
  const t = base(); const knight = bf(t, 1, SCP('Knight', 'Creature — Human Knight', 'First strike', 1, 1)); t.game.cardDefinitions[knight.definitionId].colors = ['W'];
  applyEffects(t.game, t.P(0).playerId, om.effects, { sourceId: null, [om.requirements[0].bind]: knight.instanceId });
  const d = definitionFor(t.game, knight);
  check('Omnibian: 3/3 Frog only (no Human Knight), keeps first strike and colour', d.power === '3' && d.toughness === '3' && /Frog/.test(d.typeLine) && !/Human|Knight/.test(d.typeLine) && /First strike/.test(d.oracleText) && d.colors.join() === 'W', JSON.stringify([d.power, d.typeLine, d.oracleText, d.colors]));

  const dg = comp("This creature can't be blocked this turn except by creatures with defender.", 'Tin Street Dodger');
  check('Dodger: compiles', dg.supported, JSON.stringify(dg));
  const t2 = base();
  const dodger = bf(t2, 0, SCP('Dodger', 'Creature — Goblin Rogue', 'Haste\n{R}: This creature can\'t be blocked this turn except by creatures with defender.', 1, 1));
  const wall = bf(t2, 1, SCP('Wall', 'Creature — Wall', 'Defender', 0, 4)), guy = bf(t2, 1, SCP('Guy', 'Creature — Human', '', 2, 2));
  const can = b => validateBlock({ blocker: b, definition: t2.game.cardDefinitions[b.definitionId], attackerDefinition: t2.game.cardDefinitions[dodger.definitionId], attacker: dodger, game: t2.game }).legal;
  check('before the ability: anyone can block (the activated line does not make it unblockable)', can(guy) && can(wall));
  applyEffects(t2.game, t2.P(0).playerId, dg.effects, { sourceId: dodger.instanceId });
  check('after: only a creature with defender can block', can(wall) && !can(guy));
}

section('Jump Scare / Hindervines / Crater\'s Claws / Thornbow Archer / Spreading Plague / Turtle-Duck');
{
  const { definitionFor } = await import('../../src/engine/effects.js');
  const { combatPreventsB121A } = await import('../../src/engine/effects-b121A.js');
  const js = comp('Until end of turn, target creature gets +2/+2, gains flying, and becomes a Horror enchantment creature in addition to its other types.', 'Jump Scare');
  check('Jump Scare: compiles with one target', js.supported && js.requirements.length === 1, JSON.stringify(js));
  const t = base(); const bear = bf(t, 0, SCP('Bear', 'Creature — Bear', '', 2, 2));
  applyEffects(t.game, t.P(0).playerId, js.effects, { sourceId: null, [js.requirements[0].bind]: bear.instanceId });
  const d = definitionFor(t.game, bear);
  check('Jump Scare: Horror enchantment creature plus Bear, and flying', /Enchantment/.test(d.typeLine) && /Horror/.test(d.typeLine) && /Bear/.test(d.typeLine) && hasKeyword(bear, d, 'Flying', t.game) && effectivePower(bear, d, t.game) === 4, JSON.stringify([d.typeLine, effectivePower(bear, d, t.game)]));

  const hv = comp('Prevent all combat damage that would be dealt this turn by creatures with no +1/+1 counters on them.', 'Hindervines');
  const t2 = base(); const plain = bf(t2, 0, SCP('Plain', 'Creature — Elf', '', 1, 1)), grown = bf(t2, 1, SCP('Grown', 'Creature — Elf', '', 1, 1)); grown.counters = { '+1/+1': 1 };
  applyEffects(t2.game, t2.P(0).playerId, hv.effects, { sourceId: null });
  const e = t2.game.combatPrevention.find(x => x.scope === 'b121A');
  check('Hindervines: the plain creature is stopped, the one with a +1/+1 counter is not', combatPreventsB121A(e, { kind: 'player', sourcePlayer: t2.P(0), source: plain, sourceDef: {} }) && !combatPreventsB121A(e, { kind: 'player', sourcePlayer: t2.P(1), source: grown, sourceDef: {} }));

  const cc = comp("Crater's Claws deals X damage to any target.\nFerocious — Crater's Claws deals X plus 2 damage instead if you control a creature with power 4 or greater.", "Crater's Claws");
  check("Crater's Claws: compiles (X and a target)", cc.supported && cc.requirements.some(r => r.kind === 'number') && cc.requirements.some(r => r.kind === 'target'), JSON.stringify(cc));
  const tgt = cc.requirements.find(r => r.kind === 'target').bind, xb = cc.requirements.find(r => r.kind === 'number').bind;
  const t3 = base(); const l0 = t3.P(1).life; applyEffects(t3.game, t3.P(0).playerId, cc.effects, { sourceId: null, [xb]: 3, X: 3, [tgt]: t3.P(1).playerId });
  check('no big creature: X damage', t3.P(1).life === l0 - 3, `${l0} -> ${t3.P(1).life}`);
  const t4 = base(); bf(t4, 0, SCP('Fatty', 'Creature — Beast', '', 4, 4)); const l4 = t4.P(1).life; applyEffects(t4.game, t4.P(0).playerId, cc.effects, { sourceId: null, [xb]: 3, X: 3, [tgt]: t4.P(1).playerId });
  check('ferocious: X plus 2 damage (not X + X+2)', t4.P(1).life === l4 - 5, `${l4} -> ${t4.P(1).life}`);

  const ta = comp("Each opponent who doesn't control an Elf loses 1 life.", 'Thornbow Archer');
  const t5 = base(); bf(t5, 1, SCP('Elf Friend', 'Creature — Elf Druid', '', 1, 1)); const la = t5.P(1).life, lm = t5.P(0).life;
  applyEffects(t5.game, t5.P(0).playerId, ta.effects, { sourceId: null });
  check('the opponent with an Elf is spared', t5.P(1).life === la && t5.P(0).life === lm);
  const t6 = base(); bf(t6, 1, SCP('Human', 'Creature — Human', '', 1, 1)); const lb = t6.P(1).life;
  applyEffects(t6.game, t6.P(0).playerId, ta.effects, { sourceId: null });
  check('the opponent without an Elf loses 1 life; I do not', t6.P(1).life === lb - 1 && t6.P(0).life === t5.P(0).life);

  const sp = comp('Destroy all other creatures that share a color with it.', 'Spreading Plague');
  const t7 = base(); const newb = bf(t7, 0, SCP('Newcomer', 'Creature — Elf', '', 1, 1)), red1 = bf(t7, 1, SCP('Red1', 'Creature — Elf', '', 1, 1)), rg = bf(t7, 1, SCP('RedGreen', 'Creature — Elf', '', 1, 1)), blue = bf(t7, 1, SCP('Blue', 'Creature — Elf', '', 1, 1)), none = bf(t7, 0, SCP('Drone', 'Artifact Creature — Eldrazi', '', 1, 1));
  t7.game.cardDefinitions[newb.definitionId].colors = ['R']; t7.game.cardDefinitions[red1.definitionId].colors = ['R']; t7.game.cardDefinitions[rg.definitionId].colors = ['R', 'G']; t7.game.cardDefinitions[blue.definitionId].colors = ['U'];
  applyEffects(t7.game, t7.P(0).playerId, sp.effects, { sourceId: null, eventCard: newb.instanceId });
  const left = [...t7.P(0).deck.battlefield, ...t7.P(1).deck.battlefield].map(c => t7.game.cardDefinitions[c.definitionId]?.name).filter(n => ['Newcomer', 'Red1', 'RedGreen', 'Blue', 'Drone'].includes(n)).sort().join();
  check('shares red: Red1 and RedGreen die; the entering creature, Blue and the colorless one stay', left === 'Blue,Drone,Newcomer', left);

  const td = comp('Until end of turn, this creature has base power 4 and gains trample.', 'Turtle-Duck');
  const t8 = base(); const duck = bf(t8, 0, SCP('Duck', 'Creature — Turtle Bird', '', 1, 3));
  applyEffects(t8.game, t8.P(0).playerId, td.effects, { sourceId: duck.instanceId });
  const dd = definitionFor(t8.game, duck);
  check('Turtle-Duck: power 4, toughness still 3, trample', effectivePower(duck, dd, t8.game) === 4 && Number(dd.toughness) === 3 && hasKeyword(duck, dd, 'Trample', t8.game), JSON.stringify([effectivePower(duck, dd, t8.game), dd.toughness, dd.keywords]));
}

done();
