// Phase 14 batch 146 (agent C): whole-card readers in effects-b146C.js. Each wording is played through the real engine, with a
// negative case where it matters.   node tests/node/b211.mjs
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { cardMatchesFilter } from '../../src/engine/effects.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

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


const grave = (t, i) => t.P(i).deck.graveyard, bf = (t, i) => t.P(i).deck.battlefield;
const inBf = (t, i, c) => bf(t, i).some(x => x.instanceId === c.instanceId);
const names = (t, i) => bf(t, i).map(c => t.game.cardDefinitions[c.definitionId]?.name);
const pid = i => `P${i}`;

section('Dark Temper / Toxic Stench: instead destroy');
{
  const DT = 'Dark Temper deals 2 damage to target creature. If you control a black permanent, destroy the creature instead.';
  const r = comp(DT, 'Dark Temper'); check('Dark Temper compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  for (const black of [false, true]) {
    const t = base(); const v = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 }));
    if (black) mk(t, 0, 'battlefield', SC('Dark', 'Creature — Zombie', '', { p: 1, t: 1, colors: ['B'] }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
    check(black ? 'black permanent: the 5/5 is destroyed' : 'no black permanent: 2 damage only, it lives', inBf(t, 1, v) === !black && (black || v.damageMarked === 2), `dmg ${v.damageMarked}`);
  }
  const TS = "Target nonblack creature gets -1/-1 until end of turn. Threshold — If there are seven or more cards in your graveyard, instead destroy that creature. It can't be regenerated.";
  const r2 = comp(TS, 'Toxic Stench'); check('Toxic Stench compiles with noRegen', r2.supported && r2.effects.some(e => e.kind === 'destroy' && e.noRegen), JSON.stringify(r2));
  for (const n of [6, 7]) {
    const t = base(); const v = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 3, t: 3 }));
    for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', SC('G' + i, 'Sorcery'));
    applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: null, target0: v.instanceId });
    check(n === 7 ? 'threshold: destroyed' : 'six cards: only -1/-1, the 3/3 lives', inBf(t, 1, v) === (n !== 7), `${n}`);
  }
  check('a "destroy the creature instead" after something else stays by hand', !comp('Draw a card. If you control a black permanent, destroy the creature instead.').supported);
}

section('Hope and Glory');
{
  const r = comp('Untap two target creatures. Each of them gets +1/+1 until end of turn.', 'Hope and Glory');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Elf', '', { p: 2, t: 2 })), c = mk(t, 0, 'battlefield', SC('C', 'Creature — Elf', '', { p: 4, t: 4 }));
  a.tapped = b.tapped = c.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  const pw = x => effectivePower(x, t.game.cardDefinitions[x.definitionId], t.game);
  check('both targets untap and get +1/+1, the third stays tapped and plain', !a.tapped && !b.tapped && c.tapped && pw(a) === 2 && pw(b) === 3 && pw(c) === 4, `${pw(a)} ${pw(b)} ${pw(c)}`);
}

section('Sanctified Charge: "also gain"');
{
  const r = comp('Creatures you control get +2/+1 until end of turn. White creatures you control also gain first strike until end of turn.', 'Sanctified Charge');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const w = mk(t, 0, 'battlefield', SC('W', 'Creature — Soldier', '', { p: 1, t: 1, colors: ['W'] })), g = mk(t, 0, 'battlefield', SC('G', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G'] })), o = mk(t, 1, 'battlefield', SC('O', 'Creature — Soldier', '', { p: 1, t: 1, colors: ['W'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const pw = x => effectivePower(x, t.game.cardDefinitions[x.definitionId], t.game), fs = x => hasKeyword(x, t.game.cardDefinitions[x.definitionId], 'first strike', t.game);
  check('both of mine get +2/+1; only the white one gains first strike; the opponent\'s is untouched', pw(w) === 3 && pw(g) === 3 && pw(o) === 1 && fs(w) && !fs(g) && !fs(o), `${pw(w)} ${pw(g)} ${pw(o)} ${fs(w)} ${fs(g)} ${fs(o)}`);
}

section('Immobilizer Eldrazi / Droning Bureaucrats');
{
  const r = comp("Each creature with toughness greater than its power can't block this turn.", 'Immobilizer Eldrazi');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4 })), b = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 0, 'battlefield', SC('Tank', 'Creature — Ox', '', { p: 1, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const nb = x => (x.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-block');
  check('toughness > power creatures (any controller) can\'t block; the 2/2 can', nb(a) && nb(c) && !nb(b));
  const r2 = comp('Each creature with mana value X can\'t attack or block this turn.', 'Droning Bureaucrats');
  check('Droning compiles', r2.supported, JSON.stringify(r2));
  const t2 = base(); const two = mk(t2, 1, 'battlefield', { ...SC('Two', 'Creature — Bear', '', { p: 2, t: 2 }), cmc: 2 }), three = mk(t2, 1, 'battlefield', { ...SC('Three', 'Creature — Bear', '', { p: 2, t: 2 }), cmc: 3 });
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, X: 2 });
  const ab = x => (x.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-attack-or-block');
  check('X = 2: only the mana value 2 creature is stopped', ab(two) && !ab(three));
}

section('Searing Rays');
{
  const r = comp('Choose a color. Searing Rays deals damage to each player equal to the number of creatures of that color that player controls.', 'Searing Rays');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); for (let i = 0; i < 2; i++) mk(t, 0, 'battlefield', SC('R' + i, 'Creature — Goblin', '', { p: 1, t: 1, colors: ['R'] }));
  for (let i = 0; i < 3; i++) mk(t, 1, 'battlefield', SC('S' + i, 'Creature — Goblin', '', { p: 1, t: 1, colors: ['R'] }));
  mk(t, 1, 'battlefield', SC('Gr', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G'] }));
  const l0 = t.P(0).life, l1 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: 'R' });
  check('each player takes damage equal to their own red creatures (2 and 3)', t.P(0).life === l0 - 2 && t.P(1).life === l1 - 3, `${l0 - t.P(0).life} ${l1 - t.P(1).life}`);
}

section('Funeral Pyre: the OWNER gets the token');
{
  const r = comp('Exile target card from a graveyard. Its owner creates a 1/1 white Spirit creature token with flying.', 'Funeral Pyre');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const c = mk(t, 1, 'graveyard', SC('Dead', 'Creature — Elf', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId });
  check('the opponent (owner) gets the Spirit, I do not; the card is exiled', names(t, 1).includes('Spirit') && !names(t, 0).includes('Spirit') && !grave(t, 1).some(x => x.instanceId === c.instanceId));
}

section('Ugin\'s Construct');
{
  const r = comp("Sacrifice a permanent that's one or more colors.", 'Ugin\'s Construct');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const col = mk(t, 0, 'battlefield', SC('Green', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G'] })), art = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  check('the filter accepts a colored permanent, not an artifact', cardMatchesFilter(t.game, col, r.requirements[0].filter) && !cardMatchesFilter(t.game, art, r.requirements[0].filter));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [col.instanceId] });
  check('the chosen colored permanent is sacrificed', !inBf(t, 0, col) && inBf(t, 0, art));
}

section('Goblin Test Pilot: random target');
{
  const r = comp('This creature deals 2 damage to any target chosen at random.', 'Goblin Test Pilot');
  check('compiles, no target asked', r.supported && r.requirements.length === 0, JSON.stringify(r));
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Pilot', 'Creature — Goblin', '', { p: 1, t: 99 })), hx = mk(t, 1, 'battlefield', SC('Hex', 'Creature — Elf', 'Hexproof', { p: 1, t: 9, keywords: ['Hexproof'] }));
  t.P(0).life = t.P(1).life = 1000; let hitHex = 0, me = 0, opp = 0, pil = 0;
  for (let i = 0; i < 60; i++) {
    const a = t.P(0).life, b = t.P(1).life, d = Number(src.damageMarked || 0);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
    if (Number(hx.damageMarked || 0) > 0) hitHex++;
    if (t.P(0).life < a) me++; if (t.P(1).life < b) opp++; if (Number(src.damageMarked || 0) > d) pil++;
    src.damageMarked = 0;
  }
  check('the opponent\'s hexproof creature is never picked; me, the opponent and the Pilot are each hit sometimes, and every run hits something', hitHex === 0 && me > 0 && opp > 0 && pil > 0 && me + opp + pil === 60, `${hitHex} ${me} ${opp} ${pil}`);
}

section('Traitor\'s Roar');
{
  const r = comp("Tap target untapped creature. It deals damage equal to its power to its controller.", "Traitor's Roar");
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 4, t: 4 }));
  const l0 = t.P(1).life, m0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
  check('the creature is tapped and its controller (not the caster) takes 4', v.tapped && t.P(1).life === l0 - 4 && t.P(0).life === m0, `${l0 - t.P(1).life}`);
}

section('Kaervek\'s Purge');
{
  const r = comp("Destroy target creature with mana value X. If that creature dies this way, Kaervek's Purge deals damage equal to the creature's power to the creature's controller.", "Kaervek's Purge");
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 4, t: 4 })); const l0 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId, X: 0 });
  check('it dies and its controller takes damage equal to its power', !inBf(t, 1, v) && t.P(1).life === l0 - 4, `${l0 - t.P(1).life}`);
  const t2 = base(); const ind = mk(t2, 1, 'battlefield', SC('Rock', 'Creature — Golem', 'Indestructible', { p: 4, t: 4, keywords: ['Indestructible'] })); const l2 = t2.P(1).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, target0: ind.instanceId, X: 0 });
  check('an indestructible creature does not die: no damage', inBf(t2, 1, ind) && t2.P(1).life === l2, `${l2 - t2.P(1).life}`);
}

section('Essence Filter: the player picks all, or only the nonwhite ones');
{
  const r = comp('Destroy all enchantments or all nonwhite enchantments.', 'Essence Filter');
  check('compiles with one yes/no', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'yes-no', JSON.stringify(r));
  for (const all of [true, false]) {
    const t = base(); const w = mk(t, 1, 'battlefield', SC('White Aura', 'Enchantment', '', { colors: ['W'] })), g = mk(t, 1, 'battlefield', SC('Green Ench', 'Enchantment', '', { colors: ['G'] })), cl = mk(t, 0, 'battlefield', SC('Colorless Ench', 'Enchantment')), a = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: all });
    check(all ? 'all: every enchantment goes, the artifact stays' : 'nonwhite: the white one stays; green and colorless go; the artifact stays', all ? !inBf(t, 1, w) && !inBf(t, 1, g) && !inBf(t, 0, cl) && inBf(t, 0, a) : inBf(t, 1, w) && !inBf(t, 1, g) && !inBf(t, 0, cl) && inBf(t, 0, a));
  }
}

section('Magma Mine: counters it had when it was sacrificed');
{
  const r = comp('It deals damage equal to the number of pressure counters on it to any target.', 'Magma Mine');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const m = mk(t, 0, 'graveyard', SC('Magma Mine', 'Artifact')); m.counters = { pressure: 3 };
  const l0 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: m.instanceId, target0: t.P(1).playerId });
  check('3 pressure counters: 3 damage', t.P(1).life === l0 - 3, `${l0 - t.P(1).life}`);
  check('a "+1/+1 counters on it" wording is not taken by this reader', !comp('It deals damage equal to the number of +1/+1 counters on it to any target.').effects.some(e => e.kind === 'b146C-x'));
}

section('Pah-Wraith: differently named lands');
{
  const r = comp('Creatures you control get +X/+0 until end of turn, where X is the number of differently named lands you control.', 'Pah-Wraith');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(); for (const n of ['Forest', 'Forest', 'Mountain']) mk(t, 0, 'battlefield', SC(n, 'Basic Land — ' + n));
  mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  const c = mk(t, 0, 'battlefield', SC('Guy', 'Creature — Elf', '', { p: 1, t: 1 })), o = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Elf', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const pw = x => effectivePower(x, t.game.cardDefinitions[x.definitionId], t.game);
  check('2 differently named lands (Forest, Mountain): my creature +2, theirs untouched', pw(c) === 3 && pw(o) === 1, `${pw(c)} ${pw(o)}`);
}

section('Auriok Survivors: return an Equipment, then may attach it');
{
  const r = comp('You may return target Equipment card from your graveyard to the battlefield. If you do, you may attach it to this creature.', 'Auriok Survivors');
  check('compiles with the may, the target and the attach question', r.supported && r.requirements.length === 3, JSON.stringify(r.requirements));
  const mkRun = (may, attach) => {
    const t = base(); const eq = mk(t, 0, 'graveyard', SC('Sword', 'Artifact — Equipment')), me = mk(t, 0, 'battlefield', SC('Survivor', 'Creature — Human', '', { p: 2, t: 2 }));
    const b = { sourceId: me.instanceId }; for (const q of r.requirements) b[q.bind] = q.kind === 'graveyard-target' ? eq.instanceId : q.bind === 'b146Cattach' ? attach : may;
    applyEffects(t.game, t.P(0).playerId, r.effects, b); return { t, eq, me };
  };
  let x = mkRun(true, true);
  check('yes, yes: the Sword is on the battlefield attached to the creature', inBf(x.t, 0, x.eq) && (x.eq.attachedTo === x.me.instanceId || x.eq.attachedToId === x.me.instanceId || JSON.stringify(x.eq).includes(x.me.instanceId)), JSON.stringify(x.eq).slice(0, 200));
  x = mkRun(true, false);
  check('yes, no: returned but unattached', inBf(x.t, 0, x.eq) && !JSON.stringify(x.eq).includes(x.me.instanceId));
  x = mkRun(false, true);
  check('no: the Sword stays in the graveyard', !inBf(x.t, 0, x.eq) && grave(x.t, 0).some(c => c.instanceId === x.eq.instanceId));
}

done();
