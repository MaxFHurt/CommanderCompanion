// Card rules batch 107 (agent A): each new wording played through the real game.   node tests/node/b423.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { abilityRows, playCheck } from '../../src/game/legal.js';
import { defOf } from '../../src/game/helpers.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { readFileSync } from 'node:fs';
import { validateBlock } from '../../src/engine/rules.js';
import { castText } from '../../src/game/ops.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || (/Land/.test(type) ? '' : '{0}'), type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: x.faces ? 'transform' : x.layout || 'normal', ...(x.faces ? { card_faces: x.faces } : {}) });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b423-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(n === 3 ? ['simic', 'simic', 'simic'] : ['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const zoneOf = (t, id) => { for (const p of t.game.players) for (const z of ['hand', 'battlefield', 'graveyard', 'exile', 'remainingLibrary']) { const c = (p.deck[z] || []).find(x => x.instanceId === id); if (c) return { z, c, p }; } return null; };
/** Answer every question with pick(decision) (default: the first option) and pass until the stack is empty. */
function drive(t, pick = () => undefined) {
  const asked = [];
  for (let n = 0; n < 40; n++) {
    if (!t.decision()) flowSettle(t.game);
    const d = t.decision();
    if (d) {
      asked.push(d);
      let v = pick(d);
      if (v === undefined) v = d.kind === 'choose-many' ? d.options.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? d.min : d.options?.[0]?.id;
      t.answer(v);
      continue;
    }
    if (!(t.game.stack || []).length) break;
    const before = t.game.stack.length; t.passAll();
    if (!t.decision()) flowSettle(t.game);
    if (!t.decision() && t.game.stack.length === before) break;
  }
  return asked;
}
const toMain = t => { for (let i = 0; i < 10 && t.game.phase !== 'precombat-main'; i++) t.do(0, { type: 'next-phase' }); };
const supported = (scry) => {
  const r = analyzeDefinitionSupport(scryfallToDefinition(scry));
  if (/Instant|Sorcery/.test(scry.type_line)) return { ...r, fullyAutomated: r.spell?.supported === true && r.unsupported.every(u => /^Static: /.test(u)) };
  return { ...r, fullyAutomated: r.unsupported.every(u => /^Static: Enchant /.test(u)) };
};
const trigger = (t, ev) => { queueTriggers(t.game, ev); };


// The printed cards (from the oracle data; kept here so the test needs no download).
const CARDS = {"Tajuru Paragon": {"name": "Tajuru Paragon", "mana_cost": "{1}{G}", "type_line": "Creature — Elf", "oracle_text": "Tajuru Paragon is also a Cleric, Rogue, Warrior, and Wizard.\nKicker {3}\nWhen this creature enters, if it was kicked, reveal the top six cards of your library. You may put a card that shares a creature type with it from among them into your hand. Put the rest on the bottom of your library in a random order.", "colors": ["G"], "color_identity": ["G"], "keywords": ["Kicker"], "power": "3", "toughness": "2", "cmc": 2, "layout": "normal"}, "Fog Patch": {"name": "Fog Patch", "mana_cost": "{1}{G}", "type_line": "Instant", "oracle_text": "Cast this spell only during the declare blockers step.\nAttacking creatures become blocked. (This spell works on creatures that can't be blocked.)", "colors": ["G"], "color_identity": ["G"], "keywords": [], "cmc": 2, "layout": "normal"}, "Plagiarize": {"name": "Plagiarize", "mana_cost": "{3}{U}", "type_line": "Instant", "oracle_text": "Until end of turn, if target player would draw a card, instead that player skips that draw and you draw a card.", "colors": ["U"], "color_identity": ["U"], "keywords": [], "cmc": 4, "layout": "normal"}, "General's Regalia": {"name": "General's Regalia", "mana_cost": "{3}", "type_line": "Artifact", "oracle_text": "{3}: The next time a source of your choice would deal damage to you this turn, that damage is dealt to target creature you control instead.", "colors": [], "color_identity": [], "keywords": [], "cmc": 3, "layout": "normal"}, "Swallow Whole": {"name": "Swallow Whole", "mana_cost": "{W}", "type_line": "Sorcery", "oracle_text": "As an additional cost to cast this spell, tap an untapped creature you control.\nExile target tapped creature. Put a +1/+1 counter on the creature tapped to pay this spell's additional cost.", "colors": ["W"], "color_identity": ["W"], "keywords": [], "cmc": 1, "layout": "normal"}, "Kithkin Armor": {"name": "Kithkin Armor", "mana_cost": "{W}", "type_line": "Enchantment — Aura", "oracle_text": "Enchant creature\nEnchanted creature can't be blocked by creatures with power 3 or greater.\nSacrifice this Aura: The next time a source of your choice would deal damage to enchanted creature this turn, prevent that damage.", "colors": ["W"], "color_identity": ["W"], "keywords": ["Enchant"], "cmc": 1, "layout": "normal"}, "Dream Salvage": {"name": "Dream Salvage", "mana_cost": "{U/B}", "type_line": "Instant", "oracle_text": "Draw cards equal to the number of cards target opponent discarded this turn.", "colors": ["B", "U"], "color_identity": ["B", "U"], "keywords": [], "cmc": 1, "layout": "normal"}, "Reflect Damage": {"name": "Reflect Damage", "mana_cost": "{3}{R}{W}", "type_line": "Instant", "oracle_text": "The next time a source of your choice would deal damage this turn, that damage is dealt to that source's controller instead.", "colors": ["R", "W"], "color_identity": ["R", "W"], "keywords": [], "cmc": 5, "layout": "normal"}, "Welcome to the Fold": {"name": "Welcome to the Fold", "mana_cost": "{2}{U}{U}", "type_line": "Sorcery", "oracle_text": "Madness {X}{U}{U} (If you discard this card, discard it into exile. When you do, cast it for its madness cost or put it into your graveyard.)\nGain control of target creature if its toughness is 2 or less. If this spell's madness cost was paid, instead gain control of that creature if its toughness is X or less.", "colors": ["U"], "color_identity": ["U"], "keywords": ["Madness"], "cmc": 4, "layout": "normal"}, "Sungold Sentinel": {"name": "Sungold Sentinel", "mana_cost": "{1}{W}", "type_line": "Creature — Human Soldier", "oracle_text": "Whenever this creature enters or attacks, exile up to one target card from a graveyard.\nCoven — {1}{W}: Choose a color. This creature gains hexproof from that color until end of turn and can't be blocked by creatures of that color this turn. Activate only if you control three or more creatures with different powers.", "colors": ["W"], "color_identity": ["W"], "keywords": ["Coven"], "power": "3", "toughness": "2", "cmc": 2, "layout": "normal"}, "Dead-Iron Sledge": {"name": "Dead-Iron Sledge", "mana_cost": "{1}", "type_line": "Artifact — Equipment", "oracle_text": "Whenever equipped creature blocks or becomes blocked by a creature, destroy both creatures.\nEquip {2} ({2}: Attach to target creature you control. Equip only as a sorcery.)", "colors": [], "color_identity": [], "keywords": ["Equip"], "cmc": 1, "layout": "normal"}, "Corpse Cobble": {"name": "Corpse Cobble", "mana_cost": "{U}{B}", "type_line": "Instant", "oracle_text": "As an additional cost to cast this spell, sacrifice any number of creatures.\nCreate an X/X blue and black Zombie creature token with menace, where X is the total power of the sacrificed creatures.\nFlashback {3}{U}{B} (You may cast this card from your graveyard for its flashback cost and any additional costs. Then exile it.)", "colors": ["B", "U"], "color_identity": ["B", "U"], "keywords": ["Flashback"], "cmc": 2, "layout": "normal"}, "Hezrou // Demonic Stench": {"name": "Hezrou // Demonic Stench", "mana_cost": "{5}{B}{B} // {B}", "type_line": "Creature — Frog Demon // Instant — Adventure", "colors": ["B"], "color_identity": ["B"], "keywords": [], "power": "6", "toughness": "6", "cmc": 7, "layout": "adventure", "card_faces": [{"name": "Hezrou", "mana_cost": "{5}{B}{B}", "type_line": "Creature — Frog Demon", "oracle_text": "Whenever one or more creatures you control become blocked, each blocking creature gets -1/-1 until end of turn.", "power": "6", "toughness": "6"}, {"name": "Demonic Stench", "mana_cost": "{B}", "type_line": "Instant — Adventure", "oracle_text": "Each creature that blocked this turn gets -1/-1 until end of turn. (Then exile this card. You may cast the creature later from exile.)"}]}, "Blaze Commando": {"name": "Blaze Commando", "mana_cost": "{3}{R}{W}", "type_line": "Creature — Minotaur Soldier", "oracle_text": "Whenever an instant or sorcery spell you control deals damage, create two 1/1 red and white Soldier creature tokens with haste.", "colors": ["R", "W"], "color_identity": ["R", "W"], "keywords": [], "power": "5", "toughness": "3", "cmc": 5, "layout": "normal"}, "Aegis of Honor": {"name": "Aegis of Honor", "mana_cost": "{W}", "type_line": "Enchantment", "oracle_text": "{1}: The next time an instant or sorcery spell would deal damage to you this turn, that spell deals that damage to its controller instead.", "colors": ["W"], "color_identity": ["W"], "keywords": [], "cmc": 1, "layout": "normal"}};

const card = (n, x = {}) => ({ id: `z${++uid}`, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal', colors: [], keywords: [], ...CARDS[n], color_identity: [], ...x });
const free = (n, x = {}) => card(n, { mana_cost: '{0}', cmc: 0, ...x });
const cr = (name, p, tt, x = {}) => SC(name, x.type || 'Creature — Beast', x.text || '', { p: String(p), t: String(tt), colors: x.colors, keywords: x.keywords });
const P = (t, i) => t.P(i);
const onBf = (t, id) => zoneOf(t, id)?.z === 'battlefield';
const handN = (t, i) => t.P(i).deck.hand.length;
const cast = (t, i, c, pick) => { t.do(i, { type: 'play', instanceId: c.instanceId }); return drive(t, pick); };
const ready = (t, n = 2) => { toMain(t); };
const pickIds = (...ids) => d => { const hit = ids.find(id => d.options?.some(o => o.id === id)); if (hit === undefined) return undefined; return d.kind === 'choose-many' ? ids.filter(id => d.options.some(o => o.id === id)) : hit; };
const fx = (t, i, effects, bindings = {}) => applyEffects(t.game, t.P(i).playerId, effects, { ...bindings, onEvent: e => queueTriggers(t.game, e) });
const dmg = (t, i, amount, targetId, sourceId) => fx(t, i, [{ kind: 'damage', amount, targetId }], { sourceId });

section('all fifteen read as automatic');
for (const [n, c] of Object.entries(CARDS)) {
  const printed = scryfallToDefinition(card(n));
  const r = analyzeDefinitionSupport(/Instant|Sorcery/.test(c.type_line) ? { ...printed, oracleText: castText(printed.oracleText) } : printed);
  check(`reads: ${n}`, (/Instant|Sorcery/.test(c.type_line) ? r.spell?.supported === true : true) && r.unsupported.every(u => /^Static: /.test(u)), JSON.stringify(r.unsupported));
}

section('Corpse Cobble: the Zombie is as big as the creatures sacrificed');
{
  const t = base(); ready(t);
  const a = mk(t, 0, 'battlefield', cr('Bear', 2, 2)), b = mk(t, 0, 'battlefield', cr('Ox', 3, 3)), c = mk(t, 0, 'battlefield', cr('Cat', 1, 1));
  const s = mk(t, 0, 'hand', free('Corpse Cobble'));
  cast(t, 0, s, d => (d.kind === 'choose-many' && d.options.some(o => o.id === a.instanceId) ? [a.instanceId, b.instanceId] : undefined));
  const z = P(t, 0).deck.battlefield.find(x => x.token);
  check('two sacrificed, one kept', !onBf(t, a.instanceId) && !onBf(t, b.instanceId) && onBf(t, c.instanceId));
  check('a 5/5 Zombie with menace', !!z && effectivePower(z, defOf(t.game, z), t.game) === 5 && cardHasKeyword(z, defOf(t.game, z), 'Menace', t.game), z && JSON.stringify(defOf(t.game, z)));
}

section('Swallow Whole: the counter goes on the creature that was tapped');
{
  const t = base(); ready(t);
  const mine = mk(t, 0, 'battlefield', cr('Bear', 2, 2)), other = mk(t, 0, 'battlefield', cr('Cat', 1, 1)), foe = mk(t, 1, 'battlefield', cr('Ox', 3, 3)); foe.tapped = true;
  const s = mk(t, 0, 'hand', free('Swallow Whole'));
  cast(t, 0, s, pickIds(mine.instanceId, foe.instanceId));
  check('the tapped creature is exiled', zoneOf(t, foe.instanceId).z === 'exile');
  check('the creature tapped to pay got the counter', mine.tapped && mine.counters['+1/+1'] === 1 && !other.counters?.['+1/+1'], JSON.stringify([mine.tapped, mine.counters]));
  const t2 = base(); ready(t2);
  const f2 = mk(t2, 1, 'battlefield', cr('Ox', 3, 3)); f2.tapped = true;
  const s2 = mk(t2, 0, 'hand', free('Swallow Whole'));
  check('no untapped creature: cannot be cast', !playCheck(t2.game, P(t2, 0), s2).legal);
}

section('Dream Salvage: draws what the chosen opponent discarded this turn');
{
  const t = base(); ready(t);
  const d1 = mk(t, 1, 'hand', cr('A', 1, 1)), d2 = mk(t, 1, 'hand', cr('B', 1, 1));
  moveCard(t.game, d1.instanceId, 'graveyard', { onEvent: () => {} });
  queueTriggers(t.game, { type: 'discard', playerId: P(t, 1).playerId, sourceId: d1.instanceId });
  queueTriggers(t.game, { type: 'discard', playerId: P(t, 1).playerId, sourceId: d2.instanceId });
  const s = mk(t, 0, 'hand', free('Dream Salvage')); const h = handN(t, 0);
  cast(t, 0, s);
  check('two discards: two cards', handN(t, 0) === h - 1 + 2, `${h} -> ${handN(t, 0)}`);
  const t2 = base(); ready(t2);
  const s2 = mk(t2, 0, 'hand', free('Dream Salvage')); const h2 = handN(t2, 0);
  cast(t2, 0, s2);
  check('no discards: none', handN(t2, 0) === h2 - 1);
}

section('Fog Patch: attackers become blocked and deal no damage to the player');
{
  const t = base(); ready(t);
  const a = mk(t, 1, 'battlefield', cr('Ox', 3, 3));
  const s = mk(t, 0, 'hand', free('Fog Patch'));
  check('not castable in the main phase', !playCheck(t.game, P(t, 0), s).legal);
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: P(t, 1).playerId, defenderId: P(t, 0).playerId }], blocks: {} };
  fx(t, 0, compileEffectText(CARDS['Fog Patch'].oracle_text, { sourceName: 'Fog Patch' }).effects);
  check('the attacker is blocked', t.game.combatState.attackers[0].blocked === true);
}

section('Welcome to the Fold: toughness 2 or less, X or less when cast for madness');
{
  const run = (tough, mode, X) => {
    const t = base(); ready(t);
    const foe = mk(t, 1, 'battlefield', cr('Ox', 1, tough));
    const r = compileEffectText(CARDS['Welcome to the Fold'].oracle_text.split('\n').slice(1).join('\n'), { sourceName: 'Welcome to the Fold' });
    fx(t, 0, r.effects, { target0: foe.instanceId, X, castModeB217A: mode });
    return zoneOf(t, foe.instanceId).p === P(t, 0);
  };
  check('toughness 2: taken', run(2, 'normal'));
  check('toughness 3: not taken', !run(3, 'normal'));
  check('madness with X=4: toughness 4 taken', run(4, 'madness', 4));
  check('madness with X=1: toughness 2 not taken', !run(2, 'madness', 1));
  const t = base(); ready(t);
  const foe = mk(t, 1, 'battlefield', cr('Ox', 1, 2)); const s = mk(t, 0, 'hand', free('Welcome to the Fold'));
  cast(t, 0, s, pickIds(foe.instanceId));
  check('cast for real: taken', zoneOf(t, foe.instanceId).p === P(t, 0));
}

{
  // Madness for real: discarded, then cast from exile for {X}{U}{U} with X chosen.
  const t = base(); ready(t);
  const foe = mk(t, 1, 'battlefield', cr('Ox', 1, 5));
  for (let i = 0; i < 8; i++) t.give(0, 'Forest', 'battlefield');
  const s = mk(t, 0, 'hand', card('Welcome to the Fold', { oracle_text: CARDS['Welcome to the Fold'].oracle_text.replace('{X}{U}{U}', '{X}') }));
  moveCard(t.game, s.instanceId, 'graveyard', {});
  queueTriggers(t.game, { type: 'discard', playerId: P(t, 0).playerId, sourceId: s.instanceId });
  const asked = drive(t, d => (d.kind === 'number' ? 5 : pickIds(foe.instanceId)(d) ?? (d.options?.find(o => /cast|madness/i.test(o.id + o.label)) || {}).id));
  check('madness with X=5 takes a toughness 5 creature', zoneOf(t, foe.instanceId).p === P(t, 0), JSON.stringify([zoneOf(t, s.instanceId).z, asked.map(d => [d.title, d.options?.map(o => o.id)])]));
}
{
  // Corpse Cobble from the graveyard: flashback, with its additional cost.
  const t = base(); ready(t);
  const a = mk(t, 0, 'battlefield', cr('Ox', 4, 4));
  const s = mk(t, 0, 'graveyard', card('Corpse Cobble', { oracle_text: CARDS['Corpse Cobble'].oracle_text.replace('{3}{U}{B}', '{0}') }));
  cast(t, 0, s, d => (d.kind === 'choose-many' && d.options.some(o => o.id === a.instanceId) ? [a.instanceId] : undefined));
  const z = P(t, 0).deck.battlefield.find(x => x.token);
  check('flashback: a 4/4 Zombie, the card exiled', !!z && effectivePower(z, defOf(t.game, z), t.game) === 4 && zoneOf(t, s.instanceId).z === 'exile' && !onBf(t, a.instanceId), JSON.stringify([zoneOf(t, s.instanceId).z, !!z]));
}

section('Reflect Damage');
{
  const t = base(); ready(t);
  const src = mk(t, 1, 'battlefield', cr('Pyro', 2, 2));
  const s = mk(t, 0, 'hand', free('Reflect Damage'));
  cast(t, 0, s, pickIds(src.instanceId));
  const l0 = P(t, 0).life, l1 = P(t, 1).life;
  dmg(t, 1, 3, P(t, 0).playerId, src.instanceId);
  check('its controller takes it instead', P(t, 0).life === l0 && P(t, 1).life === l1 - 3, `${P(t, 0).life} ${P(t, 1).life}`);
  dmg(t, 1, 3, P(t, 0).playerId, src.instanceId);
  check('only the next time', P(t, 0).life === l0 - 3);
}

section("General's Regalia");
{
  const t = base(); ready(t);
  const src = mk(t, 1, 'battlefield', cr('Pyro', 2, 2)), other = mk(t, 1, 'battlefield', cr('Imp', 1, 1)), wall = mk(t, 0, 'battlefield', cr('Wall', 0, 9));
  const reg = mk(t, 0, 'battlefield', free("General's Regalia", { oracle_text: CARDS["General's Regalia"].oracle_text.replace('{3}', '{0}') }));
  const row = abilityRows(t.game, P(t, 0), reg)[0];
  t.do(0, { type: 'activate', instanceId: reg.instanceId, abilityId: row.ability.id });
  drive(t, pickIds(src.instanceId, wall.instanceId));
  const l0 = P(t, 0).life;
  dmg(t, 1, 2, P(t, 0).playerId, other.instanceId);
  check('another source still hits you', P(t, 0).life === l0 - 2);
  dmg(t, 1, 3, P(t, 0).playerId, src.instanceId);
  check('the chosen source hits the creature instead', P(t, 0).life === l0 - 2 && wall.damageMarked === 3, `${P(t, 0).life} ${wall.damageMarked}`);
}

section('Kithkin Armor');
{
  const t = base(); ready(t);
  const host = mk(t, 0, 'battlefield', cr('Bear', 2, 4)), src = mk(t, 1, 'battlefield', cr('Pyro', 2, 2)), big = mk(t, 1, 'battlefield', cr('Ogre', 3, 3)), small = mk(t, 1, 'battlefield', cr('Imp', 2, 2));
  const arm = mk(t, 0, 'battlefield', free('Kithkin Armor')); arm.attachedTo = host.instanceId; flowSettle(t.game);
  const blockCheck = b => validateBlock({ blocker: b, definition: defOf(t.game, b), attackerDefinition: defOf(t.game, host), attacker: host, game: t.game }).legal;
  check('power 3 cannot block it; power 2 can', !blockCheck(big) && blockCheck(small), JSON.stringify([host.attachments, arm.attachedTo, blockCheck(big), blockCheck(small), validateBlock({ blocker: small, definition: defOf(t.game, small), attackerDefinition: defOf(t.game, host), attacker: host, game: t.game }).reasons]));
  const row = abilityRows(t.game, P(t, 0), arm)[0];
  t.do(0, { type: 'activate', instanceId: arm.instanceId, abilityId: row.ability.id });
  drive(t, pickIds(src.instanceId));
  check('the Aura is sacrificed', zoneOf(t, arm.instanceId).z === 'graveyard');
  dmg(t, 1, 3, host.instanceId, src.instanceId);
  check('the damage is prevented', !host.damageMarked, String(host.damageMarked));
  dmg(t, 1, 1, host.instanceId, src.instanceId);
  check('only once', host.damageMarked === 1);
}

section('Aegis of Honor');
{
  const t = base(); ready(t);
  const aegis = mk(t, 0, 'battlefield', free('Aegis of Honor', { oracle_text: CARDS['Aegis of Honor'].oracle_text.replace('{1}', '{0}') }));
  const row = abilityRows(t.game, P(t, 0), aegis)[0];
  t.do(0, { type: 'activate', instanceId: aegis.instanceId, abilityId: row.ability.id }); drive(t);
  const pyro = mk(t, 1, 'battlefield', cr('Pyro', 2, 2));
  const l0 = P(t, 0).life, l1 = P(t, 1).life;
  dmg(t, 1, 2, P(t, 0).playerId, pyro.instanceId);
  check('a creature still hits you', P(t, 0).life === l0 - 2);
  const bolt = mk(t, 1, 'hand', SC('Zap', 'Instant', 'Zap deals 3 damage to any target.'));
  t.do(1, { type: 'play', instanceId: bolt.instanceId });
  drive(t, pickIds(P(t, 0).playerId));
  check('an instant deals it to its controller', P(t, 0).life === l0 - 2 && P(t, 1).life === l1 - 3, `${P(t, 0).life} ${P(t, 1).life}`);
}

section('Blaze Commando');
{
  const t = base(); ready(t);
  mk(t, 0, 'battlefield', free('Blaze Commando'));
  const bolt = mk(t, 0, 'hand', SC('Zap', 'Instant', 'Zap deals 3 damage to any target.'));
  cast(t, 0, bolt, pickIds(P(t, 1).playerId));
  const toks = () => P(t, 0).deck.battlefield.filter(x => x.token).length;
  check('two Soldiers', toks() === 2, String(toks()));
  const pyro = mk(t, 0, 'battlefield', cr('Pyro', 2, 2));
  dmg(t, 0, 1, P(t, 1).playerId, pyro.instanceId); drive(t);
  check('a creature dealing damage does not trigger', toks() === 2);
}

section('Plagiarize');
{
  const t = base(); ready(t);
  const s = mk(t, 0, 'hand', free('Plagiarize'));
  cast(t, 0, s, pickIds(P(t, 1).playerId));
  const h0 = handN(t, 0), h1 = handN(t, 1);
  fx(t, 1, [{ kind: 'draw', scope: 'you', amount: 2 }]);
  check('they draw nothing and you draw instead, all turn', handN(t, 1) === h1 && handN(t, 0) === h0 + 2, `${h0}->${handN(t, 0)} ${h1}->${handN(t, 1)}`);
  t.game.turnNumber += 1;
  fx(t, 1, [{ kind: 'draw', scope: 'you', amount: 1 }]);
  check('gone next turn', handN(t, 1) === h1 + 1);
}

section('Sungold Sentinel: coven');
{
  const t = base(); ready(t);
  const sg = mk(t, 0, 'battlefield', free('Sungold Sentinel', { oracle_text: CARDS['Sungold Sentinel'].oracle_text.replace('{1}{W}', '{0}') }));
  const act = () => abilityRows(t.game, P(t, 0), sg)[0];
  mk(t, 0, 'battlefield', cr('Cat', 1, 1));
  check('two different powers: not yet', !act().legal, JSON.stringify(act().reasons));
  mk(t, 0, 'battlefield', cr('Ox', 4, 4));
  check('three different powers: legal', act().legal, JSON.stringify(act().reasons));
  t.do(0, { type: 'activate', instanceId: sg.instanceId, abilityId: act().ability.id });
  drive(t, d => (d.options?.some(o => o.id === 'R') ? 'R' : undefined));
  const red = mk(t, 1, 'battlefield', cr('Goblin', 1, 1, { colors: ['R'] })), green = mk(t, 1, 'battlefield', cr('Elf', 1, 1, { colors: ['G'] }));
  const can = b => validateBlock({ blocker: b, definition: defOf(t.game, b), attackerDefinition: defOf(t.game, sg), attacker: sg, game: t.game }).legal;
  check('red cannot block, green can', !can(red) && can(green));
  check('hexproof from red', cardHasKeyword(sg, defOf(t.game, sg), 'hexproof from red', t.game) || (sg.temporaryEffects || []).some(e => /hexproof from red/i.test(e.keyword || '')));
}

section('Dead-Iron Sledge');
{
  const t = base(); ready(t);
  const mine = mk(t, 0, 'battlefield', cr('Bear', 2, 2)), foe = mk(t, 1, 'battlefield', cr('Ox', 3, 3)), by = mk(t, 1, 'battlefield', cr('Cow', 3, 3));
  const sl = mk(t, 0, 'battlefield', free('Dead-Iron Sledge')); sl.attachedTo = mine.instanceId; flowSettle(t.game);
  trigger(t, { type: 'blocks', attackerId: mine.instanceId, blockerId: foe.instanceId, sourceId: foe.instanceId, controllerId: P(t, 1).playerId });
  drive(t);
  check('blocked: both are destroyed', !onBf(t, mine.instanceId) && !onBf(t, foe.instanceId) && onBf(t, by.instanceId));
  const t2 = base(); ready(t2);
  const m2 = mk(t2, 0, 'battlefield', cr('Bear', 2, 2)), a2 = mk(t2, 1, 'battlefield', cr('Ox', 3, 3));
  const s2 = mk(t2, 0, 'battlefield', free('Dead-Iron Sledge')); s2.attachedTo = m2.instanceId; flowSettle(t2.game);
  trigger(t2, { type: 'blocks', attackerId: a2.instanceId, blockerId: m2.instanceId, sourceId: m2.instanceId, controllerId: P(t2, 0).playerId });
  drive(t2);
  check('blocking: both are destroyed', !onBf(t2, m2.instanceId) && !onBf(t2, a2.instanceId));
}

section('Tajuru Paragon');
{
  const run = kicked => {
    const t = base(); ready(t);
    const lib = P(t, 0).deck.remainingLibrary;
    const w = mk(t, 0, 'library', cr('Mage', 1, 1, { type: 'Creature — Human Wizard' })), g = mk(t, 0, 'library', cr('Gob', 1, 1, { type: 'Creature — Goblin' }));
    for (const c of [g, w]) { lib.splice(lib.indexOf(c), 1); lib.unshift(c); }
    const p = mk(t, 0, 'hand', free('Tajuru Paragon', { oracle_text: CARDS['Tajuru Paragon'].oracle_text.replace('Kicker {3}', 'Kicker {0}') }));
    const h = handN(t, 0);
    let offered = null;
    cast(t, 0, p, d => { if (d.kind === 'confirm') return kicked; if (d.options?.some(o => o.id === w.instanceId || o.instanceId === w.instanceId)) { offered = d.options.filter(o => !o.disabled).map(o => o.instanceId || o.id); return d.kind === 'choose-many' ? [w.instanceId] : w.instanceId; } if (d.options?.some(o => /kick/i.test(`${o.id} ${o.label}`))) return d.options.find(o => kicked ? /^(?!.*(?:no|don)).*kick/i.test(o.label) : /no|don|without/i.test(o.label))?.id; return undefined; });
    return { got: zoneOf(t, w.instanceId).z, gob: offered ? offered.includes(g.instanceId) : false };
  };
  const a = run(true), b = run(false);
  check('kicked: the Wizard may be taken, the Goblin not', a.got === 'hand' && !a.gob, JSON.stringify(a));
  check('not kicked: nothing', b.got === 'remainingLibrary', JSON.stringify(b));
}

section('Hezrou // Demonic Stench');
{
  const t = base(); ready(t);
  mk(t, 0, 'battlefield', free('Hezrou // Demonic Stench', { type_line: 'Creature — Frog Demon', oracle_text: CARDS['Hezrou // Demonic Stench'].card_faces[0].oracle_text, card_faces: undefined, power: '6', toughness: '6' }));
  const a = mk(t, 0, 'battlefield', cr('Bear', 2, 2)), a2 = mk(t, 0, 'battlefield', cr('Ox', 3, 3));
  const b1 = mk(t, 1, 'battlefield', cr('Wall', 0, 4)), b2 = mk(t, 1, 'battlefield', cr('Wall2', 0, 4));
  t.game.combatState = { attackers: [a, a2].map(x => ({ instanceId: x.instanceId, playerId: P(t, 0).playerId, defenderId: P(t, 1).playerId })), blocks: { [P(t, 1).playerId]: { confirmed: true, assignments: [{ blockerId: b1.instanceId, attackerId: a.instanceId }, { blockerId: b2.instanceId, attackerId: a2.instanceId }] } } };
  trigger(t, { type: 'blocks', attackerId: a.instanceId, blockerId: b1.instanceId, sourceId: b1.instanceId, controllerId: P(t, 1).playerId });
  trigger(t, { type: 'blocks', attackerId: a2.instanceId, blockerId: b2.instanceId, sourceId: b2.instanceId, controllerId: P(t, 1).playerId });
  drive(t);
  const p = x => effectivePower(x, defOf(t.game, x), t.game);
  const tough = x => (x.temporaryEffects || []).filter(e => e.kind === 'pt').reduce((n, e) => n + e.toughness, 0);
  check('each blocker gets -1/-1 once; attackers do not', tough(b1) === -1 && tough(b2) === -1 && tough(a) === 0, JSON.stringify([tough(b1), tough(b2), p(a)]));
  const stench = compileEffectText(CARDS['Hezrou // Demonic Stench'].card_faces[1].oracle_text.split('\n')[0], { sourceName: 'Demonic Stench' });
  fx(t, 0, stench.effects);
  check('Demonic Stench: each creature that blocked', tough(b1) === -2 && tough(b2) === -2 && tough(a) === 0, JSON.stringify([tough(b1), tough(b2)]));
}

done();
