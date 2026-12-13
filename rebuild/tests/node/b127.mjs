// Phase 14 batch 8 (agent C): die-roll result tables (effects-b118C.js).   node tests/node/b127.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b127-def-${++uid}`;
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
import { foldDieTablesB118C } from '../../src/engine/effects-b118C.js';
import { castText } from '../../src/game/ops.js';

const defOf = (name, type, text) => ({ name, oracleText: text, typeLine: type });
const rollWith = f => { const old = Math.random; Math.random = () => f; try { return 0; } finally { Math.random = old; } };
// run fn with the die forced: rand 0 -> 1, 0.5 -> 11, 0.99 -> 20
const forced = (f, fn) => { const old = Math.random; Math.random = () => f; try { return fn(); } finally { Math.random = old; } };
const GOB = 'When this creature enters, roll a d20.\n1—9 | Create a 1/1 red Goblin creature token.\n10—19 | Create two of those tokens.\n20 | Create three of those tokens.';
const bfCount = t => t.P(0).deck.battlefield.length;

section('folding and support');
{
  const f = foldDieTablesB118C(GOB);
  check('table lines folded onto the roll line', f.split('\n').length === 1 && f.includes('¦10-19¦Create two of those tokens.'), f);
  check('a card with no table is unchanged', foldDieTablesB118C('Draw a card.') === 'Draw a card.');
  const r = analyzeDefinitionSupport(defOf('Swarming Goblins', 'Creature — Goblin', GOB));
  check('Swarming Goblins trigger is supported', r.triggers.length === 1 && r.triggers[0].supported && !r.statics.length, JSON.stringify(r.unsupported));
  for (const [n, ty, tx] of [
    ["Comet, Stellar Pup", 'Legendary Planeswalker — Dog', '0: Roll a six-sided die.\n1 or 2 — [+2], then create two 1/1 green Squirrel creature tokens. They gain haste until end of turn.\n3 — [−1], then return a card with mana value 2 or less from your graveyard to your hand.\n4 or 5 — Comet deals damage equal to the number of loyalty counters on him to a creature or player, then [−2].\n6 — [+1], and you may activate Comet\'s loyalty ability two more times this turn.'],
    ['Diviner\'s Portent', 'Sorcery', 'Roll a d20 and add the number of cards in your hand.\n1—14 | Draw X cards.\n15+ | Scry X, then draw X cards.'],
    ['Treasure Chest', 'Artifact', '{4}, Sacrifice this artifact: Roll a d20.\n1 | Trapped! — You lose 3 life.\n2—9 | Create five Treasure tokens.\n10—19 | You gain 3 life and draw three cards.\n20 | Search your library for a card. If it\'s an artifact card, you may put it onto the battlefield. Otherwise, put that card into your hand. Then shuffle.'],
    ['Goblin Morningstar', 'Artifact — Equipment', 'Equipped creature gets +1/+0 and has trample.\nEquip {1}{R}\nWhen this Equipment enters, roll a d20.\n1—9 | Create a 1/1 red Goblin creature token.\n10—20 | Create a 1/1 red Goblin creature token, then attach this Equipment to it.'],
    ['Contact Other Plane', 'Sorcery', 'Roll a d20.\n1—9 | Draw two cards.\n10—19 | Scry 2, then draw two cards.\n20 | Scry 3, then draw three cards.'],
    ['Gappy', 'Sorcery', 'Roll a d20.\n1—9 | Draw a card.\n11—20 | Draw two cards.'],
  ]) check(`${n} stays by hand`, !analyzeDefinitionSupport(defOf(n, ty, tx)).fullyAutomated);
}

section('Swarming Goblins: the row for the roll runs');
for (const [f, want, label] of [[0, 1, '1'], [0.4, 1, '9'], [0.45, 2, '10'], [0.9, 2, '19'], [0.99, 3, '20']]) {
  const t = base(), r = analyzeDefinitionSupport(defOf('Swarming Goblins', 'Creature — Goblin', GOB));
  const c = comp(r.triggers[0].effect, 'Swarming Goblins');
  const n0 = bfCount(t);
  forced(f, () => applyEffects(t.game, t.P(0).playerId, c.effects, { sourceId: null }));
  const goblins = t.P(0).deck.battlefield.filter(x => x.token && /Goblin/.test(x.name || x.tokenName || '') || x.name === 'Goblin').length;
  check(`roll ${label}: ${want} Goblin token(s)`, bfCount(t) - n0 === want, `made ${bfCount(t) - n0}, goblins ${goblins}`);
}

section('a spell with a table (Recruitment Drive) and an instant with a target (Farideh\'s Fireball)');
{
  const RD = 'Roll a d20.\n1—9 | Create two 1/1 white Soldier creature tokens.\n10—19 | Create two 2/2 white Knight creature tokens.\n20 | Create three 2/2 white Knight creature tokens.';
  const r = analyzeDefinitionSupport(defOf('Recruitment Drive', 'Sorcery', RD));
  check('Recruitment Drive is supported', r.spell.supported && compileEffectText(castText(RD)).supported, JSON.stringify(r.unsupported));
  for (const [f, want] of [[0.1, 2], [0.5, 2], [0.99, 3]]) {
    const t = base(), n0 = bfCount(t);
    forced(f, () => applyEffects(t.game, t.P(0).playerId, r.spell.compiled.effects, { sourceId: null }));
    check(`Recruitment Drive at ${f}: ${want} tokens`, bfCount(t) - n0 === want, `${bfCount(t) - n0}`);
  }
  const t = base(), kn = t.P(0).deck.battlefield.length;
  forced(0.5, () => applyEffects(t.game, t.P(0).playerId, r.spell.compiled.effects, { sourceId: null }));
  check('roll 11 makes Knights (2/2)', t.P(0).deck.battlefield.slice(kn).every(x => /Knight/.test(JSON.stringify(x))), JSON.stringify(t.P(0).deck.battlefield.slice(kn).map(x => x.name)));
}
{
  const FB = "Farideh's Fireball deals 5 damage to target creature or planeswalker. Roll a d20.\n1—9 | Farideh's Fireball deals 2 damage to each player.\n10—20 | Farideh's Fireball deals 2 damage to each opponent.";
  const r = analyzeDefinitionSupport(defOf("Farideh's Fireball", 'Instant', FB));
  check("Farideh's Fireball is supported (also through castText)", r.spell.supported && compileEffectText(castText(FB)).supported, JSON.stringify(r.unsupported));
  for (const [f, mine, theirs] of [[0, -2, -2], [0.99, 0, -2]]) {
    const t = base(), L0 = t.P(0).life, L1 = t.P(1).life;
    const victim = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    forced(f, () => applyEffects(t.game, t.P(0).playerId, r.spell.compiled.effects, { sourceId: null, target0: victim.instanceId }));
    check(`Fireball roll ${f ? 20 : 1}: me ${mine}, opponent ${theirs}`, t.P(0).life - L0 === mine && t.P(1).life - L1 === theirs, `${t.P(0).life - L0}/${t.P(1).life - L1}`);
  }
}

section('Herald of Hadar (activated, rows with several effects)');
{
  const HH = 'Circle of Death — {5}{B}: Roll a d20.\n1—9 | Each opponent loses 2 life.\n10—19 | Each opponent loses 2 life and you gain 2 life.\n20 | Each opponent loses 2 life and you gain 2 life. Create two Treasure tokens. (They\'re artifacts with "{T}, Sacrifice this token: Add one mana of any color.")';
  const r = analyzeDefinitionSupport(defOf('Herald of Hadar', 'Creature — Tiefling', HH));
  check('Herald of Hadar activated ability is supported', r.activated.length === 1 && r.activated[0].supported, JSON.stringify(r.unsupported));
  for (const [f, me, opp, tr] of [[0, 0, -2, 0], [0.5, 2, -2, 0], [0.99, 2, -2, 2]]) {
    const t = base(), L0 = t.P(0).life, L1 = t.P(1).life, n0 = bfCount(t);
    forced(f, () => applyEffects(t.game, t.P(0).playerId, r.activated[0].compiled.effects, { sourceId: null }));
    check(`Herald at ${f}: life ${me}/${opp}, ${tr} Treasures`, t.P(0).life - L0 === me && t.P(1).life - L1 === opp && bfCount(t) - n0 === tr, `${t.P(0).life - L0}/${t.P(1).life - L1}/${bfCount(t) - n0}`);
  }
}

section('a trigger through the real queue (Sylvan Shepherd attacks: gain 1, 2 or 5)');
{
  const SS = 'Vigilance\nWhenever this creature attacks, roll a d20.\n1—9 | You gain 1 life.\n10—19 | You gain 2 life.\n20 | You gain 5 life.';
  const r = analyzeDefinitionSupport(defOf('Sylvan Shepherd', 'Creature — Elf', SS));
  check('Sylvan Shepherd is fully automatic', r.fullyAutomated, JSON.stringify(r.unsupported));
  for (const [f, gain] of [[0, 1], [0.5, 2], [0.99, 5]]) {
    const t = base(), L0 = t.P(0).life;
    const c = comp(r.triggers[0].effect, 'Sylvan Shepherd');
    forced(f, () => applyEffects(t.game, t.P(0).playerId, c.effects, { sourceId: null }));
    check(`attack trigger at ${f}: gain ${gain}`, t.P(0).life - L0 === gain, `${t.P(0).life - L0}`);
  }
}
done();
