// Batch 20 agent B (build 130): named tokens with their own rules text, and the other wordings of this batch.   node tests/node/b162.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b162-def-${++uid}`;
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
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings }); return r; };
const defOf = (t, c) => t.game.cardDefinitions[c.definitionId];
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };

section('named tokens with rules text');
for (const s of [
  'Create a colorless artifact token named Munitions with "When this token leaves the battlefield, it deals 2 damage to any target."',
  'Create a 1/1 green Minion creature token named Moloid with "Whenever this token attacks, you may mill a card."',
  'Create a tapped Planet land token named New Planet with "{T}: Add one mana of any color."',
  "Create a 2/2 white Cat Soldier creature token named Ajani's Pridemate with \"Whenever you gain life, put a +1/+1 counter on this token.\"",
  'Create a colorless artifact token named Scrap.',
]) check(`supported: ${s.slice(0, 60)}`, comp(s).supported, JSON.stringify(comp(s).effects));
for (const s of [
  'Create a 5/5 colorless Vehicle artifact token named Zeppelin with flying and crew 3.',
  'Create a white Aura enchantment token named Contract attached to target creature an opponent controls.',
  'Create a colorless artifact creature token named Twin that\'s attacking.',
]) check(`by hand: ${s.slice(0, 60)}`, !comp(s).supported);
{
  const t = base(); run(t, 'Create a colorless artifact token named Munitions with "When this token leaves the battlefield, it deals 2 damage to any target."');
  const tok = t.P(0).deck.battlefield.find(c => defOf(t, c)?.name === 'Munitions');
  check('Munitions: an artifact token, colorless, with its rules text', tok && /Artifact/.test(defOf(t, tok).typeLine) && !/Creature/.test(defOf(t, tok).typeLine) && /leaves the battlefield/.test(defOf(t, tok).oracleText), JSON.stringify(tok && defOf(t, tok)));
  t.game.pendingTriggers = [];
  moveCard(t.game, tok.instanceId, 'graveyard', { controllerId: t.P(0).playerId, onEvent: e => queueTriggers(t.game, e) });
  check('Munitions leaving the battlefield queues its trigger', (t.game.pendingTriggers || []).some(r => r.sourceId === tok.instanceId), JSON.stringify(t.game.pendingTriggers));
}
{
  const t = base(); run(t, 'Create a 1/1 green Minion creature token named Moloid with "Whenever this token attacks, you may mill a card."');
  const tok = t.P(0).deck.battlefield.find(c => defOf(t, c)?.name === 'Moloid');
  check('Moloid: 1/1 green Minion', tok && defOf(t, tok).power === 1 && defOf(t, tok).toughness === 1 && /Minion/.test(defOf(t, tok).typeLine) && defOf(t, tok).colors.join() === 'G');
  queueTriggers(t.game, { type: 'attacks', sourceId: tok.instanceId, controllerId: t.P(0).playerId });
  check('Moloid attacking queues its trigger', pendingFor(t, tok).length === 1);
}
{
  const t = base(); run(t, 'Create a tapped Planet land token named New Planet with "{T}: Add one mana of any color."');
  const tok = t.P(0).deck.battlefield.find(c => defOf(t, c)?.name === 'New Planet');
  check('New Planet: a tapped land token, subtype Planet', tok && tok.tapped && /Land — Planet/.test(defOf(t, tok).typeLine), JSON.stringify(tok && defOf(t, tok).typeLine));
}

section('the sacrificed creature\'s stat (Witch\'s Oven)');
{
  const txt = "Create a Food token. If the sacrificed creature's toughness was 4 or greater, create two Food tokens instead.";
  check('Witch\'s Oven wording is supported', comp(txt).supported);
  const foods = t => t.P(0).deck.battlefield.filter(c => /Food/.test(defOf(t, c)?.typeLine || '')).length;
  for (const [tough, want] of [[5, 2], [4, 2], [3, 1]]) {
    const t = base(); run(t, txt, { sacrificedToughness: tough });
    check(`sacrificed toughness ${tough}: ${want} Food`, foods(t) === want, String(foods(t)));
  }
  { const t = base(); run(t, txt); check('nothing sacrificed: one Food', foods(t) === 1, String(foods(t))); }
  check('power version reads too', comp("If the sacrificed creature's power was 3 or less, draw a card.").supported);
  check('"was 4 or greater" with a different noun stays by hand', !comp("If the exiled creature's toughness was 4 or greater, draw a card.").supported);
}

section('Expel the Interlopers: the chosen number');
{
  const txt = 'Choose a number between 0 and 10. Destroy all creatures with power greater than or equal to the chosen number.';
  const r = comp(txt, 'Expel the Interlopers');
  check('supported, asks one number 0-10', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'number' && r.requirements[0].max === 10, JSON.stringify(r.requirements));
  const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), ogre = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 4, t: 4 })), wall = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 5 })), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact', '', {}));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 3 });
  const alive = c => [...t.P(0).deck.battlefield, ...t.P(1).deck.battlefield].includes(c);
  check('chosen 3: the 4-power Ogre dies, the 2-power Bear, the 0-power Wall and the artifact stay', !alive(ogre) && alive(bear) && alive(wall) && alive(rock));
  const t2 = base(); const w2 = mk(t2, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 5 })), b2 = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, X: 0 });
  check('chosen 0: every creature dies', ![...t2.P(0).deck.battlefield, ...t2.P(1).deck.battlefield].some(c => c === w2 || c === b2));
}
section('the sacrificed enchantment\'s mana value (Demon of Fate\'s Design)');
{
  const r = comp("This creature gets +X/+0 until end of turn, where X is the sacrificed enchantment's mana value.");
  check('supported, reads the sacrifice cost\'s mana value', r.supported && JSON.stringify(r.effects).includes('sacrificedManaValue'), JSON.stringify(r.effects));
}

section('"If that creature is a Bird, Frog, Otter, or Rat" (Splash Portal) and Turtle Van');
{
  const txt = "Exile target creature you control, then return it to the battlefield under its owner's control. If that creature is a Bird, Frog, Otter, or Rat, draw a card.";
  const r = comp(txt, 'Splash Portal'); check('Splash Portal supported', r.supported);
  for (const [type, want] of [['Creature — Frog', 1], ['Creature — Rat', 1], ['Creature — Bear', 0]]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Guy', type, '', { p: 1, t: 1 })); const h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId });
    check(`${type}: draws ${want}`, t.P(0).deck.hand.length - h0 === want, String(t.P(0).deck.hand.length - h0));
  }
  const v = comp("Put a +1/+1 counter on target creature that crewed it this turn. Then if that creature is a Mutant, Ninja, or Turtle, double the number of +1/+1 counters on it.", 'Turtle Van');
  check('Turtle Van supported', v.supported);
  for (const [type, want] of [['Creature — Turtle', 4], ['Creature — Human', 2]]) {
    const t = base(); const van = mk(t, 0, 'battlefield', SC('Van', 'Artifact — Vehicle', '', { p: 4, t: 4 })), c = mk(t, 0, 'battlefield', SC('Guy', type, '', { p: 1, t: 1 })); c.counters = { '+1/+1': 1 };
    applyEffects(t.game, t.P(0).playerId, v.effects, { sourceId: van.instanceId, [v.requirements[0].bind]: c.instanceId });
    check(`${type}: ends with ${want} counters (the creature, not the Van)`, (c.counters['+1/+1'] || 0) === want && !(van.counters?.['+1/+1']), JSON.stringify([c.counters, van.counters]));
  }
}

section('"mana value 4, 5, or 6" in a cast trigger (Kozilek\'s Unsealing)');
{
  const t = base();
  const src = mk(t, 0, 'battlefield', SC("Kozilek's Unsealing", 'Enchantment', 'Whenever you cast a creature spell with mana value 4, 5, or 6, create two 0/1 colorless Eldrazi Spawn creature tokens with "Sacrifice this token: Add {C}."\nWhenever you cast a creature spell with mana value 7 or greater, draw three cards.'));
  for (const [mv, want] of [[3, 0], [4, 1], [6, 1], [7, 0]]) {
    t.game.pendingTriggers = [];
    queueTriggers(t.game, { type: 'spell-cast', sourceId: `spell-${mv}`, controllerId: t.P(0).playerId, typeLine: 'Creature — Bear', colors: [], manaValue: mv });
    const rows = pendingFor(t, src).filter(r => /Spawn/.test(r.abilityText || ''));
    check(`creature spell with mana value ${mv}: ${want} Spawn trigger`, rows.length === want, String(rows.length));
  }
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'spell-cast', sourceId: 'spell-sorc', controllerId: t.P(0).playerId, typeLine: 'Sorcery', colors: [], manaValue: 5 });
  check('a sorcery with mana value 5: no trigger', pendingFor(t, src).length === 0);
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'spell-cast', sourceId: 'spell-opp', controllerId: t.P(1).playerId, typeLine: 'Creature — Bear', colors: [], manaValue: 5 });
  check('an opponent\'s creature spell: no trigger', pendingFor(t, src).length === 0);
}
done();
