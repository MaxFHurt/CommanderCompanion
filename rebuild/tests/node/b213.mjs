// Phase 14 batch 37 (agent B): effects-b147B.js. Each wording is played through the real engine.   node tests/node/b213.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(13);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b213-def-${++uid}`;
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
const hasKeyword = (g, c, k) => cardHasKeyword(c, definitionFor(g, c), k, g);
const tl = (t, c) => definitionFor(t.game, c).typeLine;

section('compile: new wordings are supported');
for (const s of [
  'Target land an opponent controls becomes an Island until end of turn.',
  "Target land becomes a Swamp until its controller's next untap step.",
  'Until end of turn, this creature becomes a Dragon, gets +5/+3, and gains flying and trample.',
  'This creature loses defender and becomes a Human until end of turn.',
  "This creature's base power becomes equal to target creature's power.",
  "This creature's base toughness becomes equal to 1 plus the number of creature cards in your graveyard.",
  'This creature deals X damage to any target and X damage to itself, where X is the number of Elemental cards in your graveyard.',
  'Count the number of permanents you control. Your life total becomes that number.',
  "Tap target creature. Prevent all combat damage that would be dealt by that creature this turn. It doesn't untap during its controller's next two untap steps.",
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));

section('Kukemssa Serpent / Orcish Farmer: land types');
{
  const t = base(); const land = mk(t, 1, 'battlefield', SC('Fields', 'Land — Plains'));
  const r = run(t, 'Target land an opponent controls becomes an Island until end of turn.', { target0: land.instanceId });
  check('the opponent\'s land is an Island', /Island/.test(tl(t, land)) && !/Plains/.test(tl(t, land)), tl(t, land));
  check('the scope keeps "an opponent controls"', /opponent controls/.test(r.requirements[0].scope), r.requirements[0].scope);
  advanceTurn(t.game);
  check('back to a Plains after the turn', /Plains/.test(tl(t, land)) && !/Island/.test(tl(t, land)), tl(t, land));
}
{
  const t = base(); const land = mk(t, 1, 'battlefield', SC('Fields', 'Land — Plains'));
  run(t, "Target land becomes a Swamp until its controller's next untap step.", { target0: land.instanceId });
  check('Orcish Farmer: a Swamp now', /Swamp/.test(tl(t, land)) && !/Plains/.test(tl(t, land)), tl(t, land));
  advanceTurn(t.game);   // to player 2's turn (the land's controller): the effect ends as that turn begins
  check('still the land\'s controller\'s turn: reverted', /Plains/.test(tl(t, land)) && !/Swamp/.test(tl(t, land)), tl(t, land));
  const t2 = base(); const land2 = mk(t2, 0, 'battlefield', SC('Fields', 'Land — Plains'));
  run(t2, "Target land becomes a Swamp until its controller's next untap step.", { target0: land2.instanceId });
  advanceTurn(t2.game);   // the opponent's turn begins: the land's controller's next untap step has not come yet
  check('not reverted before its controller\'s untap step', /Swamp/.test(tl(t2, land2)), tl(t2, land2));
  advanceTurn(t2.game);
  check('reverted when its controller\'s turn begins', /Plains/.test(tl(t2, land2)), tl(t2, land2));
}

section('Dragonsoul Knight / Wishful Merfolk');
{
  const t = base(); const k = mk(t, 0, 'battlefield', SC('Dragonsoul Knight', 'Creature — Human Knight', 'First strike', { p: 2, t: 2 }));
  run(t, 'Until end of turn, this creature becomes a Dragon, gets +5/+3, and gains flying and trample.', { sourceId: k.instanceId });
  const d = definitionFor(t.game, k);
  check('a 7/5 Dragon with flying and trample', /Dragon/.test(d.typeLine) && !/Knight/.test(d.typeLine) && effectivePower(k, d, t.game) === 7 && effectiveToughness(k, d, t.game) === 5 && hasKeyword(t.game, k, 'flying') && hasKeyword(t.game, k, 'trample'), `${d.typeLine} ${effectivePower(k, d, t.game)}/${effectiveToughness(k, d, t.game)}`);
  advanceTurn(t.game);
  const d2 = definitionFor(t.game, k);
  check('all of it ends with the turn', /Knight/.test(d2.typeLine) && effectivePower(k, d2, t.game) === 2 && !hasKeyword(t.game, k, 'flying'), d2.typeLine);
}
{
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Wishful Merfolk', 'Creature — Merfolk', 'Defender', { p: 3, t: 3, keywords: ['Defender'] }));
  check('has defender first', hasKeyword(t.game, w, 'defender'));
  run(t, 'This creature loses defender and becomes a Human until end of turn.', { sourceId: w.instanceId });
  check('no defender, a Human', !hasKeyword(t.game, w, 'defender') && /Human/.test(tl(t, w)) && !/Merfolk/.test(tl(t, w)), tl(t, w));
  advanceTurn(t.game);
  check('back to a Merfolk with defender', hasKeyword(t.game, w, 'defender') && /Merfolk/.test(tl(t, w)));
}

section('Riptide Mangler / Wall of Tombstones: base P/T changes');
{
  const t = base(); const m = mk(t, 0, 'battlefield', SC('Riptide Mangler', 'Creature — Beast', '', { p: 1, t: 5 }));
  const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 6, t: 6 }));
  run(t, "This creature's base power becomes equal to target creature's power.", { sourceId: m.instanceId, target0: big.instanceId });
  const d = definitionFor(t.game, m);
  check('Mangler is 6/5 for good', effectivePower(m, d, t.game) === 6 && effectiveToughness(m, d, t.game) === 5);
  advanceTurn(t.game); advanceTurn(t.game);
  check('and it stays so', effectivePower(m, definitionFor(t.game, m), t.game) === 6);
  // a counter on top still counts, and the copied number is the target's CURRENT power
  const t2 = base(); const m2 = mk(t2, 0, 'battlefield', SC('Riptide Mangler', 'Creature — Beast', '', { p: 1, t: 5 }));
  const buffed = mk(t2, 1, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 1, t: 1 }));
  buffed.counters = { '+1/+1': 2 };
  run(t2, "This creature's base power becomes equal to target creature's power.", { sourceId: m2.instanceId, target0: buffed.instanceId });
  check('uses the target\'s current power (1 + two counters = 3)', effectivePower(m2, definitionFor(t2.game, m2), t2.game) === 3);
}
{
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Wall of Tombstones', 'Creature — Wall', 'Defender', { p: 0, t: 1 }));
  for (let i = 0; i < 3; i++) mk(t, 0, 'graveyard', SC(`Dead ${i}`, 'Creature — Elf', '', { p: 1, t: 1 }));
  mk(t, 0, 'graveyard', SC('Spell', 'Instant'));
  run(t, "This creature's base toughness becomes equal to 1 plus the number of creature cards in your graveyard.", { sourceId: w.instanceId });
  check('toughness is 1 + 3 creature cards = 4 (power untouched)', effectiveToughness(w, definitionFor(t.game, w), t.game) === 4 && effectivePower(w, definitionFor(t.game, w), t.game) === 0);
}

section('Sunflare Shaman / Touch of the Eternal');
{
  const t = base(); const s = mk(t, 0, 'battlefield', SC('Sunflare Shaman', 'Creature — Elemental Shaman', '', { p: 1, t: 5 }));
  mk(t, 0, 'graveyard', SC('Fire Elemental', 'Creature — Elemental', '', { p: 1, t: 1 }));
  mk(t, 0, 'graveyard', SC('Air Elemental', 'Creature — Elemental', '', { p: 1, t: 1 }));
  mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = run(t, 'This creature deals X damage to any target and X damage to itself, where X is the number of Elemental cards in your graveyard.', { sourceId: s.instanceId, target0: t.P(1).playerId });
  check('2 to the opponent and 2 to itself', t.P(1).life === 38 && Number(s.damageMarked || 0) === 2, `${t.P(1).life} ${s.damageMarked}`);
}
{
  const t = base(); for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC(`Rock ${i}`, 'Artifact'));
  const n = t.P(0).deck.battlefield.length;
  run(t, 'Count the number of permanents you control. Your life total becomes that number.');
  check(`life total becomes the ${n} permanents`, t.P(0).life === n, `${t.P(0).life}`);
}

section('Telekinesis: two untap steps');
{
  const t = base(); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, "Tap target creature. Prevent all combat damage that would be dealt by that creature this turn. It doesn't untap during its controller's next two untap steps.", { target0: bear.instanceId });
  check('tapped', bear.tapped === true);
  const skip = (bear.temporaryEffects || []).find(e => e.kind === 'skip-next-untap');
  check('two steps stored', skip && skip.steps === 2, JSON.stringify(bear.temporaryEffects));
  t.end(0);   // the opponent's turn 1: first untap step
  check('still tapped after the first untap step', bear.tapped === true);
  t.end(1); t.end(0);   // the opponent's turn 2: second untap step
  check('still tapped after the second untap step', bear.tapped === true);
  t.end(1); t.end(0);   // the opponent's turn 3: it untaps
  check('untaps on the third', bear.tapped === false);
}

done();
