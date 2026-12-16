// Phase 14 batch 18 (agent A): reveal-until splits, walk + damage to you, Worldfire, Awaken the Erstwhile, Rhonas, Mercy Killing.   node tests/node/b155.mjs
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b114-def-${++uid}`;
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

const lib = t => t.P(0).deck.remainingLibrary;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const by = (arr, name) => arr.find(c => t0.game.cardDefinitions[c.definitionId]?.name === name);
let t0;
const named = (t, arr, name) => arr.filter(c => t.game.cardDefinitions[c.definitionId]?.name === name);
const BEAR = SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 });

section('compile: new wordings are supported');
for (const s of [
  'Reveal cards from the top of your library until you reveal a basic land card. Put that card into your hand and all other cards revealed this way into your graveyard.',
  'Reveal cards from the top of your library until you reveal a land card. If you do, put that card onto the battlefield and put all other cards revealed this way into your graveyard.',
  'Reveal cards from the top of your library until you reveal two land cards. Put those land cards onto the battlefield tapped and the rest on the bottom of your library in a random order.',
  'Put a +1/+1 counter on it, then reveal cards from the top of your library until you reveal a land card. Put that card onto the battlefield tapped and the rest on the bottom of your library in a random order.',
  'This creature gains swampwalk until end of turn and deals 1 damage to you.',
  "Exile all cards from all hands and graveyards. Each player's life total becomes 1.",
  'Each player discards all the cards in their hand, then creates that many 2/2 black Zombie creature tokens.',
  'Double the power of each other creature you control until end of turn. Those creatures gain vigilance until end of turn.',
  "Target creature's controller sacrifices it, then creates X 1/1 green and white Elf Warrior creature tokens, where X is that creature's power.",
]) check(`supported: ${s.slice(0, 70)}`, comp(s).supported && !comp(s).unsupported.length, JSON.stringify(comp(s).unsupported));
check('near-miss stays by hand: reveal until two cards but only one put', !comp('Reveal cards from the top of your library until you reveal two land cards. Put that card into your hand and all other cards revealed this way into your graveyard.').supported);
check('near-miss stays by hand: "two land cards" then "those creature cards"', !comp('Reveal cards from the top of your library until you reveal two land cards. Put those creature cards onto the battlefield tapped and the rest on the bottom of your library in a random order.').supported);
check('near-miss stays by hand: Mercy Killing with "its controller" drawing a card', !comp("Target creature's controller sacrifices it, then draws X cards, where X is that creature's power.").supported);

section('reveal until: Hermit Druid (basic land to hand, the rest to the graveyard)');
{
  const t = base(); t0 = t;
  top(t, 0, [SC('Bolt', 'Instant'), SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Nonbasic', 'Land'), SC('Hermit Grove', 'Basic Land — Forest'), SC('Deep', 'Sorcery')]);
  const n0 = lib(t).length, h0 = hand(t);
  run(t, 'Reveal cards from the top of your library until you reveal a basic land card. Put that card into your hand and all other cards revealed this way into your graveyard.');
  check('the Forest is in hand', hand(t) === h0 + 1 && t.P(0).deck.hand.some(c => t.game.cardDefinitions[c.definitionId]?.name === 'Hermit Grove'));
  check('the three before it are in the graveyard (the nonbasic land too)', gy(t).length === 3 && ['Bolt', 'Bear', 'Nonbasic'].every(n => named(t, gy(t), n).length === 1), gy(t).map(c => t.game.cardDefinitions[c.definitionId]?.name).join());
  check('the card after it stays on the library', lib(t).length === n0 - 4 && t.game.cardDefinitions[lib(t)[0].definitionId]?.name === 'Deep');
}
{ // no basic land in the library at all: everything is revealed and goes to the graveyard
  const t = base(); t0 = t;
  top(t, 0, [SC('Bolt', 'Instant'), SC('Nonbasic', 'Land')]); lib(t).splice(2); const h0 = hand(t);
  run(t, 'Reveal cards from the top of your library until you reveal a basic land card. Put that card into your hand and all other cards revealed this way into your graveyard.');
  check('no basic land: nothing to hand, both cards in the graveyard', hand(t) === h0 && lib(t).length === 0 && named(t, gy(t), 'Bolt').length === 1 && named(t, gy(t), 'Nonbasic').length === 1);
}

section('reveal until: Avenging Druid (to the battlefield, the rest to the graveyard)');
{
  const t = base(); t0 = t;
  top(t, 0, [SC('Bolt', 'Instant'), SC('Mountain', 'Basic Land — Mountain'), SC('Deep', 'Sorcery')]);
  run(t, 'Reveal cards from the top of your library until you reveal a land card. If you do, put that card onto the battlefield and put all other cards revealed this way into your graveyard.');
  const m = named(t, bf(t), 'Mountain')[0];
  check('the land is on the battlefield untapped', !!m && !m.tapped);
  check('the instant is in the graveyard, the sorcery below stays', named(t, gy(t), 'Bolt').length === 1 && t.game.cardDefinitions[lib(t)[0].definitionId]?.name === 'Deep');
}

section('reveal until: U.S.S. Voyager (two lands tapped, the rest to the bottom)');
{
  const t = base(); t0 = t;
  top(t, 0, [SC('Bolt', 'Instant'), SC('L1', 'Basic Land — Island'), SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }), SC('L2', 'Basic Land — Swamp'), SC('Deep', 'Sorcery')]);
  const n0 = lib(t).length;
  run(t, 'Reveal cards from the top of your library until you reveal two land cards. Put those land cards onto the battlefield tapped and the rest on the bottom of your library in a random order.');
  const l1 = named(t, bf(t), 'L1')[0], l2 = named(t, bf(t), 'L2')[0];
  check('both lands are on the battlefield, tapped', !!l1 && !!l2 && l1.tapped && l2.tapped);
  const L = lib(t), names = L.map(c => t.game.cardDefinitions[c.definitionId]?.name);
  check('library lost two cards; Deep is on top; Bolt and Bear went to the bottom', L.length === n0 - 2 && names[0] === 'Deep' && names.slice(-2).sort().join() === 'Bear,Bolt', names.slice(0, 2).join() + ' ... ' + names.slice(-3).join());
  check('nothing went to the graveyard', gy(t).length === 0);
}
{ // only one land in the whole library: that one is put onto the battlefield
  const t = base(); t0 = t;
  top(t, 0, [SC('Bolt', 'Instant'), SC('L1', 'Basic Land — Island')]); lib(t).splice(2);
  run(t, 'Reveal cards from the top of your library until you reveal two land cards. Put those land cards onto the battlefield tapped and the rest on the bottom of your library in a random order.');
  check('one land only: it enters tapped, the instant is back in the library', named(t, bf(t), 'L1').length === 1 && named(t, lib(t), 'Bolt').length === 1);
}

section('Janice Rand: counter on the commander, then reveal until a land');
{
  const t = base(); t0 = t; const cmd = mk(t, 0, 'battlefield', SC('Cmdr', 'Legendary Creature — Human', '', { p: 2, t: 2 }));
  top(t, 0, [SC('Bolt', 'Instant'), SC('Plains', 'Basic Land — Plains'), SC('Deep', 'Sorcery')]);
  run(t, 'Put a +1/+1 counter on it, then reveal cards from the top of your library until you reveal a land card. Put that card onto the battlefield tapped and the rest on the bottom of your library in a random order.', { eventCard: cmd.instanceId });
  check('the commander got a +1/+1 counter', Number(cmd.counters?.['+1/+1'] || 0) === 1, JSON.stringify(cmd.counters));
  const p = named(t, bf(t), 'Plains')[0];
  check('the Plains entered tapped; the Bolt went to the bottom', !!p && p.tapped && named(t, lib(t), 'Bolt').length === 1 && t.game.cardDefinitions[lib(t)[lib(t).length - 1].definitionId]?.name === 'Bolt');
}

section('Wormwood Dryad: a walk keyword and damage to you');
{
  const t = base(); t0 = t; const d = mk(t, 0, 'battlefield', SC('Wormwood Dryad', 'Creature — Dryad', '', { p: 2, t: 2 })); const life0 = t.P(0).life, l1 = t.P(1).life;
  const def = () => t.game.cardDefinitions[d.definitionId];
  const before = hasKeyword(d, def(), 'swampwalk', t.game);
  run(t, 'This creature gains swampwalk until end of turn and deals 1 damage to you.', { sourceId: d.instanceId });
  check('swampwalk gained', !before && hasKeyword(d, def(), 'swampwalk', t.game));
  check('its controller took 1, the opponent nothing', t.P(0).life === life0 - 1 && t.P(1).life === l1);
  check('not forestwalk', !hasKeyword(d, def(), 'forestwalk', t.game));
}

section('Worldfire: hands and graveyards exiled, life totals become 1');
{
  const t = base(); t0 = t; mk(t, 0, 'graveyard', SC('G0', 'Instant')); mk(t, 1, 'graveyard', SC('G1', 'Instant')); const keep = mk(t, 0, 'battlefield', SC('Perm', 'Artifact'));
  const h = [t.P(0).deck.hand.length, t.P(1).deck.hand.length]; t.P(0).life = 31; t.P(1).life = 12;
  run(t, "Exile all cards from all hands and graveyards. Each player's life total becomes 1.");
  check('hands empty, graveyards empty', t.P(0).deck.hand.length === 0 && t.P(1).deck.hand.length === 0 && gy(t, 0).length === 0 && gy(t, 1).length === 0, JSON.stringify([h, t.P(0).deck.hand.length, gy(t, 0).length]));
  check('the cards are in exile, a permanent stays', (t.P(0).deck.exile || []).length >= 1 && (t.P(1).deck.exile || []).length >= 1 && bf(t).includes(keep));
  check('both life totals are 1', t.P(0).life === 1 && t.P(1).life === 1);
}

section('Awaken the Erstwhile: each player makes as many Zombies as they discarded');
{
  const t = base(); t0 = t; const h0 = t.P(0).deck.hand, h1 = t.P(1).deck.hand;
  while (h0.length < 3) mk(t, 0, 'hand', SC('A', 'Instant')); while (h0.length > 3) { const c = h0.pop(); c.zone = 'library'; lib(t).push(c); }
  while (h1.length < 2) mk(t, 1, 'hand', SC('B', 'Instant')); while (h1.length > 2) { const c = h1.pop(); c.zone = 'library'; t.P(1).deck.remainingLibrary.push(c); }
  run(t, 'Each player discards all the cards in their hand, then creates that many 2/2 black Zombie creature tokens.');
  const z = i => bf(t, i).filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Zombie');
  check('player 1 discarded 3 and made 3 Zombies; player 2 discarded 2 and made 2', h0.length === 0 && h1.length === 0 && z(0).length === 3 && z(1).length === 2, `${z(0).length}/${z(1).length}`);
  check('each Zombie is under its maker\'s control and 2/2', z(0).every(c => (c.controllerId || t.P(0).playerId) === t.P(0).playerId) && z(1).every(c => (c.controllerId || t.P(1).playerId) === t.P(1).playerId) && effectivePower(z(1)[0], t.game.cardDefinitions[z(1)[0].definitionId], t.game) === 2);
  check('discarded cards are in the graveyards', gy(t, 0).length >= 3 && gy(t, 1).length >= 2);
}
{ // an empty hand: no tokens
  const t = base(); t0 = t; t.P(0).deck.hand.length = 0;
  run(t, 'Each player discards all the cards in their hand, then creates that many 2/2 black Zombie creature tokens.');
  check('empty hand: no Zombies for that player', bf(t, 0).filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Zombie').length === 0);
}

section('God-Eternal Rhonas: double the power of each other creature you control, vigilance');
{
  const t = base(); t0 = t; const rh = mk(t, 0, 'battlefield', SC('Rhonas', 'Creature — Zombie God', '', { p: 5, t: 5 })), a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 3, t: 3 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 4 })), o = mk(t, 1, 'battlefield', SC('Opp', 'Creature — Bear', '', { p: 4, t: 4 }));
  const P = c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game), K = c => hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'vigilance', t.game);
  run(t, 'Double the power of each other creature you control until end of turn. Those creatures gain vigilance until end of turn.', { sourceId: rh.instanceId });
  check('A 3 -> 6, B 1 -> 2', P(a) === 6 && P(b) === 2, `${P(a)} ${P(b)}`);
  check('toughness unchanged', effectiveToughness(a, t.game.cardDefinitions[a.definitionId], t.game) === 3);
  check('Rhonas itself is not doubled and has no vigilance; the opponent\'s creature is untouched', P(rh) === 5 && !K(rh) && P(o) === 4 && !K(o));
  check('the doubled creatures gain vigilance', K(a) && K(b));
}

section('Mercy Killing: the controller sacrifices it and gets Elves equal to its power');
{
  const t = base(); t0 = t; const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Ogre', '', { p: 4, t: 4 }));
  const r = comp("Target creature's controller sacrifices it, then creates X 1/1 green and white Elf Warrior creature tokens, where X is that creature's power.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId });
  const elves = i => bf(t, i).filter(c => /Elf/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || ''));
  check('the opponent\'s creature is sacrificed (in its owner\'s graveyard)', !bf(t, 1).includes(v) && gy(t, 1).includes(v));
  check('the opponent (its controller) gets four Elf Warriors, the caster none', elves(1).length === 4 && elves(0).length === 0, `${elves(1).length}/${elves(0).length}`);
  check('the tokens are 1/1', effectivePower(elves(1)[0], t.game.cardDefinitions[elves(1)[0].definitionId], t.game) === 1);
}
{ // the power it has NOW counts (a pumped creature), and a 0-power creature gives nothing
  const t = base(); t0 = t; const v = mk(t, 0, 'battlefield', SC('Victim', 'Creature — Ogre', '', { p: 2, t: 2 })); v.temporaryEffects = [{ kind: 'pt', power: 3, toughness: 0, expires: 'cleanup' }];
  const r = comp("Target creature's controller sacrifices it, then creates X 1/1 green and white Elf Warrior creature tokens, where X is that creature's power.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId });
  check('own pumped creature (power 5): five tokens', bf(t, 0).filter(c => /Elf/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length === 5);
  const t2 = base(); t0 = t2; const z = mk(t2, 1, 'battlefield', SC('Zero', 'Creature — Wall', '', { p: 0, t: 3 }));
  const r2 = comp("Target creature's controller sacrifices it, then creates X 1/1 green and white Elf Warrior creature tokens, where X is that creature's power.");
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: z.instanceId });
  check('power 0: sacrificed, no tokens', gy(t2, 1).includes(z) && bf(t2, 1).length === 0);
}

section('more reveal-until splits: Gamekeeper, Sacred Guide, Treasure Hunt, Nissa (conditions)');
for (const s2 of [
  'Reveal cards from the top of your library until you reveal a creature card. Put that card onto the battlefield and put all other cards revealed this way into your graveyard.',
  'Reveal cards from the top of your library until you reveal a white card. Put that card into your hand and exile all other cards revealed this way.',
  'Reveal cards from the top of your library until you reveal a nonland card, then put all cards revealed this way into your hand.',
  'If this is the second time this ability has resolved this turn, reveal cards from the top of your library until you reveal an Elf or Elemental card. Put that card into your hand and the rest on the bottom of your library in a random order.',
  'Exile it. If you do, reveal cards from the top of your library until you reveal a creature card. Put that card onto the battlefield and put all other cards revealed this way into your graveyard.',
]) check(`supported: ${s2.slice(0, 80)}`, comp(s2).supported && !comp(s2).unsupported.length, JSON.stringify(comp(s2).unsupported));
check('a "with mana value" filter stays by hand', !comp('Reveal cards from the top of your library until you reveal a creature card with mana value 3 or less. Put that card into your hand and all other cards revealed this way into your graveyard.').supported);
check('a made-up type word stays by hand', !comp('Reveal cards from the top of your library until you reveal a Foo card. Put that card into your hand and all other cards revealed this way into your graveyard.').supported);
{ // Gamekeeper
  const t = base(); t0 = t;
  top(t, 0, [SC('Bolt', 'Instant'), SC('Beast', 'Creature — Beast', '', { p: 2, t: 2 }), SC('Deep', 'Sorcery')]);
  const dead = mk(t, 0, 'graveyard', SC('Keeper', 'Creature — Elf', '', { p: 1, t: 1 }));
  run(t, 'Exile it. If you do, reveal cards from the top of your library until you reveal a creature card. Put that card onto the battlefield and put all other cards revealed this way into your graveyard.', { eventCard: dead.instanceId });
  check('Gamekeeper: the dead creature is exiled, the Beast enters, the Bolt goes to the graveyard', (t.P(0).deck.exile || []).includes(dead) && named(t, bf(t), 'Beast').length === 1 && named(t, gy(t), 'Bolt').length === 1 && !gy(t).includes(dead));
}
{ // Sacred Guide: a white card (colours, not type words); the others are exiled
  const t = base(); t0 = t;
  top(t, 0, [SC('RedBolt', 'Instant', '', { colors: ['R'] }), SC('WhiteBear', 'Creature — Bear', '', { colors: ['W'], p: 2, t: 2 }), SC('Deep', 'Sorcery')]);
  run(t, 'Reveal cards from the top of your library until you reveal a white card. Put that card into your hand and exile all other cards revealed this way.');
  check('Sacred Guide: the white card is in hand, the red one exiled, nothing in the graveyard', named(t, t.P(0).deck.hand, 'WhiteBear').length === 1 && named(t, t.P(0).deck.exile || [], 'RedBolt').length === 1 && gy(t).length === 0);
}
{ // Treasure Hunt: everything revealed, up to and including the first nonland card, goes to hand
  const t = base(); t0 = t;
  top(t, 0, [SC('L1', 'Basic Land — Island'), SC('L2', 'Basic Land — Swamp'), SC('Bolt', 'Instant'), SC('Deep', 'Sorcery')]); const h0 = hand(t);
  run(t, 'Reveal cards from the top of your library until you reveal a nonland card, then put all cards revealed this way into your hand.');
  check('Treasure Hunt: two lands and the Bolt in hand, the Sorcery stays', hand(t) === h0 + 3 && named(t, t.P(0).deck.hand, 'Bolt').length === 1 && t.game.cardDefinitions[lib(t)[0].definitionId]?.name === 'Deep');
}
{ // Nissa, Resurgent Animist: only the second resolution of the ability reveals
  const t = base(); t0 = t; const nissa = mk(t, 0, 'battlefield', SC('Nissa', 'Legendary Creature — Elf Scout', '', { p: 3, t: 3 }));
  top(t, 0, [SC('Bolt', 'Instant'), SC('Elfy', 'Creature — Elf Druid', '', { p: 1, t: 1 }), SC('Deep', 'Sorcery')]);
  const txt = 'If this is the second time this ability has resolved this turn, reveal cards from the top of your library until you reveal an Elf or Elemental card. Put that card into your hand and the rest on the bottom of your library in a random order.';
  const h0 = hand(t); run(t, txt, { sourceId: nissa.instanceId });
  check('first resolution: nothing revealed', hand(t) === h0 && t.game.cardDefinitions[lib(t)[0].definitionId]?.name === 'Bolt');
  run(t, txt, { sourceId: nissa.instanceId });
  check('second resolution: the Elf is in hand, the Bolt went to the bottom', hand(t) === h0 + 1 && named(t, t.P(0).deck.hand, 'Elfy').length === 1 && t.game.cardDefinitions[lib(t)[lib(t).length - 1].definitionId]?.name === 'Bolt');
}

done();
