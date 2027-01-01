// Phase 14 batch 101 (agent C): wordings in effects-b211C.js, played through the real stack.   node tests/node/b407.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { applyEffects, preventDamage, moveCard } from '../../src/engine/effects.js';
import { castOptions } from '../../src/game/casting.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { defOf } from '../../src/game/helpers.js';
import { castText } from '../../src/game/ops.js';


const CARDS = {
  "Songbirds' Blessing": {"name": "Songbirds' Blessing", "mana_cost": "{3}{W}", "type_line": "Enchantment — Aura", "oracle_text": "Enchant creature\nWhenever enchanted creature attacks, reveal cards from the top of your library until you reveal an Aura card. You may put that card onto the battlefield. If you don't, put it into your hand. Put the rest on the bottom of your library in a random order.", "colors": ["W"], "keywords": ["Enchant"], "cmc": 4.0, "layout": "normal"},
  "Rottenmouth Viper": {"name": "Rottenmouth Viper", "mana_cost": "{5}{B}", "type_line": "Creature — Elemental Snake", "oracle_text": "As an additional cost to cast this spell, you may sacrifice any number of nonland permanents. This spell costs {1} less to cast for each permanent sacrificed this way.\nWhenever this creature enters or attacks, put a blight counter on it. Then for each blight counter on it, each opponent loses 4 life unless that player sacrifices a nonland permanent of their choice or discards a card.", "colors": ["B"], "keywords": [], "cmc": 6.0, "layout": "normal", "power": "6", "toughness": "6"},
  "Atraxa, Grand Unifier": {"name": "Atraxa, Grand Unifier", "mana_cost": "{3}{G}{W}{U}{B}", "type_line": "Legendary Creature — Phyrexian Angel", "oracle_text": "Flying, vigilance, deathtouch, lifelink\nWhen Atraxa enters, reveal the top ten cards of your library. For each card type, you may put a card of that type from among the revealed cards into your hand. Put the rest on the bottom of your library in a random order. (Artifact, battle, creature, enchantment, instant, land, planeswalker, and sorcery are card types.)", "colors": ["B", "G", "U", "W"], "keywords": ["Deathtouch", "Flying", "Lifelink", "Vigilance"], "cmc": 7.0, "layout": "normal", "power": "7", "toughness": "7"},
  "Retether": {"name": "Retether", "mana_cost": "{3}{W}", "type_line": "Sorcery", "oracle_text": "Return each Aura card from your graveyard to the battlefield. Only creatures can be enchanted this way. (Aura cards that can't enchant a creature on the battlefield remain in your graveyard.)", "colors": ["W"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Resurgent Belief": {"name": "Resurgent Belief", "mana_cost": "", "type_line": "Sorcery", "oracle_text": "Suspend 2—{1}{W} (Rather than cast this card from your hand, pay {1}{W} and exile it with two time counters on it. At the beginning of your upkeep, remove a time counter. When the last is removed, you may cast it without paying its mana cost.)\nReturn all enchantment cards from your graveyard to the battlefield. (Auras with nothing to enchant remain in your graveyard.)", "colors": ["W"], "keywords": ["Suspend"], "cmc": 0.0, "layout": "normal"},
  "Primevals' Glorious Rebirth": {"name": "Primevals' Glorious Rebirth", "mana_cost": "{5}{W}{B}", "type_line": "Legendary Sorcery", "oracle_text": "(You may cast a legendary sorcery only if you control a legendary creature or planeswalker.)\nReturn all legendary permanent cards from your graveyard to the battlefield.", "colors": ["B", "W"], "keywords": [], "cmc": 7.0, "layout": "normal"},
  "Lathiel, the Bounteous Dawn": {"name": "Lathiel, the Bounteous Dawn", "mana_cost": "{2}{G}{W}", "type_line": "Legendary Creature — Unicorn", "oracle_text": "Lifelink\nAt the beginning of each end step, if you gained life this turn, distribute up to that many +1/+1 counters among any number of other target creatures.", "colors": ["G", "W"], "keywords": ["Lifelink"], "cmc": 4.0, "layout": "normal", "power": "2", "toughness": "2"},
  "Lost Monarch of Ifnir": {"name": "Lost Monarch of Ifnir", "mana_cost": "{3}{B}", "type_line": "Creature — Zombie Noble", "oracle_text": "Afflict 3 (Whenever this creature becomes blocked, defending player loses 3 life.)\nOther Zombies you control have afflict 3.\nAt the beginning of your second main phase, if a player was dealt combat damage by a Zombie this turn, mill three cards, then you may return a creature card from your graveyard to your hand.", "colors": ["B"], "keywords": ["Afflict", "Mill"], "cmc": 4.0, "layout": "normal", "power": "4", "toughness": "4"},
  "Hope of Ghirapur": {"name": "Hope of Ghirapur", "mana_cost": "{1}", "type_line": "Legendary Artifact Creature — Thopter", "oracle_text": "Flying\nSacrifice Hope of Ghirapur: Until your next turn, target player who was dealt combat damage by Hope of Ghirapur this turn can't cast noncreature spells.", "colors": [], "keywords": ["Flying"], "cmc": 1.0, "layout": "normal", "power": "1", "toughness": "1"},
  "Comeuppance": {"name": "Comeuppance", "mana_cost": "{3}{W}", "type_line": "Instant", "oracle_text": "Prevent all damage that would be dealt to you and planeswalkers you control this turn by sources you don't control. If damage from a creature source is prevented this way, Comeuppance deals that much damage to that creature. If damage from a noncreature source is prevented this way, Comeuppance deals that much damage to the source's controller.", "colors": ["W"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Inventory Management": {"name": "Inventory Management", "mana_cost": "{R}{W}", "type_line": "Instant", "oracle_text": "Split second (As long as this spell is on the stack, players can't cast spells or activate abilities that aren't mana abilities.)\nFor each Aura and Equipment you control, you may attach it to a creature you control.", "colors": ["R", "W"], "keywords": ["Split second"], "cmc": 2.0, "layout": "normal"},
  "Chain of Smog": {"name": "Chain of Smog", "mana_cost": "{1}{B}", "type_line": "Sorcery", "oracle_text": "Target player discards two cards. That player may copy this spell and may choose a new target for that copy.", "colors": ["B"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  "Titan's Presence": {"name": "Titan's Presence", "mana_cost": "{3}", "type_line": "Instant", "oracle_text": "As an additional cost to cast this spell, reveal a colorless creature card from your hand.\nExile target creature if its power is less than or equal to the revealed card's power.", "colors": [], "keywords": [], "cmc": 3.0, "layout": "normal"},
  "Reckless Endeavor": {"name": "Reckless Endeavor", "mana_cost": "{5}{R}{R}", "type_line": "Sorcery", "oracle_text": "Roll two d12 and choose one result. Reckless Endeavor deals damage equal to that result to each creature. Then create a number of Treasure tokens equal to the other result.", "colors": ["R"], "keywords": ["Treasure"], "cmc": 7.0, "layout": "normal"},
  "Rose Room Treasurer": {"name": "Rose Room Treasurer", "mana_cost": "{3}{R}", "type_line": "Creature — Ogre Warrior", "oracle_text": "Alliance — Whenever another creature you control enters, create a Treasure token if this is the first or second time this ability has resolved this turn. Otherwise, you may pay {X}. When you do, this creature deals X damage to any target.", "colors": ["R"], "keywords": ["Alliance", "Treasure"], "cmc": 4.0, "layout": "normal", "power": "4", "toughness": "3"}
};
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b407-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', 'library'); c.definitionId = id;
  if (zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone });
  const z = zone === 'library' ? 'remainingLibrary' : zone;
  const got = t.P(i).deck[z].find(x => x.instanceId === c.instanceId); got.enteredTurn = 0; got.controlSinceTurn = 0;
  if (zone === 'library') { const lib = t.P(i).deck.remainingLibrary; lib.splice(lib.indexOf(got), 1); lib.unshift(got); }
  return got;
}
const card = (t, n, zone = 'hand', i = 0) => mk(t, i, zone, CARDS[n]);
const land = (t, i, extra = '') => mk(t, i, 'battlefield', SC(`Prism${++uid}`, 'Land', `{T}: Add one mana of any color.${extra}`));
function base(lands = 12) {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  for (let i = 0; i < lands; i++) land(t, 0);
  return t;
}
const bear = (t, i, n, p = 2, tough = p, x = {}) => mk(t, i, 'battlefield', SC(n, x.type || 'Creature — Bear', x.text || '', { p: String(p), t: String(tough), mv: 2, cost: '{2}', ...x }));
const def = (t, c) => defOf(t.game, c);
const pid = (t, i) => t.P(i).playerId;
const ZONES = ['battlefield', 'hand', 'graveyard', 'exile', 'remainingLibrary'];
const where = (t, c) => { for (const [i, p] of t.game.players.entries()) for (const z of ZONES) { const h = (p.deck[z] || []).find(x => x.instanceId === c.instanceId); if (h) return { zone: z === 'remainingLibrary' ? 'library' : z, i, card: h }; } return { zone: null }; };
const zone = (t, c) => where(t, c).zone;
const now = (t, c) => where(t, c).card;
/** Answer every decision with pick(decision) (undefined: the first / minimum choice) and pass until the stack is empty. */
function flow(t, pick = () => undefined, log = []) {
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) {
      log.push(d);
      let v = pick(d);
      if (v === undefined) v = d.kind === 'choose-many' ? d.options.slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.kind === 'text' ? 'Nothing' : d.options?.[0]?.id;
      const who = t.game.players.findIndex(p => p.playerId === d.playerId);
      const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, t.as(who));
      if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
      continue;
    }
    if (t.game.flow.priority?.holderId) {
      if (!t.game.stack.length && !(t.game.pendingTriggers || []).length) break;
      const r = t.ctl.dispatch({ type: 'pass' }, { playerId: t.game.flow.priority.holderId, isHost: false }); if (!r.ok) throw new Error(r.error); continue;
    }
    if ((t.game.pendingTriggers || []).length || t.game.stack.length) { t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 }); continue; }
    break;
  }
  return log;
}
const want = (...ids) => d => { if (!d.options) return undefined; const hit = ids.filter(id => d.options.some(o => o.id === id)); return d.kind === 'choose-many' ? (hit.length ? hit.slice(0, d.max) : undefined) : hit[0]; };
const say = (name, rest = () => undefined) => d => (d.kind === 'text' ? name : rest(d));
function cast(t, c, pick, log) { const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) throw new Error(`cast ${def(t, c).name}: ${r.error}`); return flow(t, pick, log); }
function activate(t, c, n, pick, log) { const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: parseActivatedAbilities(def(t, c))[n].id }, t.as(0)); if (!r.ok) return r.error; flow(t, pick, log); return ''; }

section('audit: the cards are read');
for (const n of Object.keys(CARDS)) {
  const p = scryfallToDefinition({ color_identity: [], ...CARDS[n] }), r = analyzeDefinitionSupport(/Instant|Sorcery/.test(p.typeLine) ? { ...p, oracleText: castText(p.oracleText) } : p);
  check(`${n}: nothing unread`, !(r.unsupported || []).some(x => /^(Spell|Trigger|Activated):/.test(x)), JSON.stringify(r.unsupported));
}
const run = (t, i, fx, b = {}) => applyEffects(t.game, pid(t, i), fx, b);
const life = (t, i) => t.P(i).life;
const g = (t, name, type, text = '', x = {}) => mk(t, 0, 'graveyard', SC(name, type, text, x));
const libTop = (t, i, rows) => rows.slice().reverse().map(([n, ty]) => mk(t, i, 'library', SC(n, ty, ''))).reverse();
const emit = (t, e) => { queueTriggers(t.game, e); };

section('Atraxa');
{
  const t = base(20);
  const top = libTop(t, 0, [['Art Beast', 'Artifact Creature — Golem'], ['Bolt', 'Instant'], ['Bolt2', 'Instant'], ['Field', 'Land'], ['C1', 'Creature — Bear'], ['S1', 'Sorcery'], ['x1', 'Instant'], ['x2', 'Instant'], ['x3', 'Instant'], ['x4', 'Instant'], ['Eleventh', 'Enchantment']]);
  const a = card(t, 'Atraxa, Grand Unifier');
  const log = [];
  const [beast, bolt, bolt2, field, c1, s1] = top;
  cast(t, a, d => {
    if (!d.options) return undefined;
    if (/an artifact card/.test(d.prompt)) return null;   // decline: keep it for the creature pick
    if (/a creature card/.test(d.prompt)) return beast.instanceId;
    if (/an instant card/.test(d.prompt)) return bolt.instanceId;
    if (/a land card/.test(d.prompt)) return field.instanceId;
    return null;
  }, log);
  check('picked cards go to hand, one per type', zone(t, beast) === 'hand' && zone(t, bolt) === 'hand' && zone(t, field) === 'hand' && zone(t, bolt2) === 'library' && zone(t, c1) === 'library' && zone(t, s1) === 'library', [beast, bolt, bolt2, field, c1].map(c => zone(t, c)).join());
  check('no enchantment offered (the eleventh card is not revealed)', !log.some(d => /an enchantment card/.test(d.prompt || '')), log.map(d => d.prompt).join(' | '));
  const lib = t.P(0).deck.remainingLibrary;
  check('the rest is at the bottom, the eleventh on top', lib[0].instanceId === top[10].instanceId && lib.slice(-7).some(c => c.instanceId === s1.instanceId), def(t, lib[0]).name);
}

section('Retether');
{
  const t = base(), c = card(t, 'Retether');
  const a1 = g(t, 'Strength', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/+2.'), curse = g(t, 'Curse', 'Enchantment — Aura Curse', 'Enchant player'), plain = g(t, 'Anthem', 'Enchantment', 'Creatures you control get +1/+1.');
  const landAura = g(t, 'Growth', 'Enchantment — Aura', 'Enchant land');
  const b = bear(t, 0, 'Host'), foe = bear(t, 1, 'Foe');
  cast(t, c, want(b.instanceId));
  check('the creature Aura returns attached to the chosen creature', zone(t, a1) === 'battlefield' && now(t, a1).attachedTo === b.instanceId, `${zone(t, a1)} ${now(t, a1).attachedTo}`);
  check('Curse, land Aura and non-Aura enchantment stay', zone(t, curse) === 'graveyard' && zone(t, landAura) === 'graveyard' && zone(t, plain) === 'graveyard', [curse, landAura, plain].map(x => zone(t, x)).join());
  const t2 = base(), c2 = card(t2, 'Retether'), a2 = g(t2, 'Strength', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/+2.');
  cast(t2, c2);
  check('no creature: the Aura stays in the graveyard', zone(t2, a2) === 'graveyard', zone(t2, a2));
}

section('Resurgent Belief');
{
  const t = base(), rc = CARDS['Resurgent Belief'];
  const c = mk(t, 0, 'hand', { ...rc, mana_cost: '{1}' });   // the spell line only (the printed card is cast through suspend)
  const plain = g(t, 'Anthem', 'Enchantment', 'Creatures you control get +1/+1.'), aura = g(t, 'Growth', 'Enchantment — Aura', 'Enchant land'), curse = g(t, 'Curse', 'Enchantment — Aura Curse', 'Enchant player'), art = g(t, 'Rock', 'Artifact', ''), lone = g(t, 'Strength', 'Enchantment — Aura', 'Enchant creature');
  const forest = t.P(0).deck.battlefield[0];
  cast(t, c, d => d.options?.find(o => o.id === forest.instanceId || o.id === pid(t, 1))?.id);
  check('enchantments return; Auras to a land and a player; artifact stays', zone(t, plain) === 'battlefield' && now(t, aura).attachedTo === forest.instanceId && now(t, curse).attachedTo === pid(t, 1) && zone(t, art) === 'graveyard', `${zone(t, plain)} ${now(t, aura).attachedTo} ${now(t, curse).attachedTo} ${zone(t, art)}`);
  check('an Aura with nothing to enchant stays', zone(t, lone) === 'graveyard', zone(t, lone));
}

section("Primevals' Glorious Rebirth");
{
  const t = base(), c = card(t, "Primevals' Glorious Rebirth");
  bear(t, 0, 'Legend', 2, 2, { type: 'Legendary Creature — Bear' });
  const k = g(t, 'King', 'Legendary Creature — Bear', '', { p: '3', t: '3' }), pw = g(t, 'Walker', 'Legendary Planeswalker — Bob', '+1: Draw a card.'), plain = g(t, 'Grunt', 'Creature — Bear'), spell = g(t, 'Epic', 'Legendary Sorcery', '');
  t.game.cardDefinitions[pw.definitionId].loyalty = '4';
  cast(t, c);
  check('legendary permanents return, others stay', zone(t, k) === 'battlefield' && zone(t, pw) === 'battlefield' && zone(t, plain) === 'graveyard' && zone(t, spell) === 'graveyard', [k, pw, plain, spell].map(x => zone(t, x)).join());
  check('the planeswalker has its loyalty', Number(now(t, pw)?.counters?.loyalty) === 4, JSON.stringify(now(t, pw)?.counters));
}

section('Lathiel');
{
  const t = base(), l = card(t, 'Lathiel, the Bounteous Dawn', 'battlefield'), a = bear(t, 0, 'A'), b = bear(t, 1, 'B'), c = bear(t, 0, 'C');
  emit(t, { type: 'life-gained', playerId: pid(t, 0), controllerId: pid(t, 0), amount: 4 });
  const log = [];
  emit(t, { type: 'end-step', playerId: pid(t, 0) });
  flow(t, d => { if (d.kind === 'choose-many') return [a.instanceId, b.instanceId]; if (/How many/.test(d.prompt || '')) return '3'; return undefined; }, log);
  const n = x => Number(now(t, x).counters?.['+1/+1'] || 0);
  check('4 life: 3 on the first, 1 on the second, none elsewhere', n(a) === 3 && n(b) === 1 && n(c) === 0 && n(l) === 0, `${n(a)} ${n(b)} ${n(c)} ${n(l)}`);
  check('Lathiel is not offered as a target', !log.some(d => d.kind === 'choose-many' && d.options.some(o => o.id === l.instanceId)));
  const t2 = base(), a2 = bear(t2, 0, 'A'); card(t2, 'Lathiel, the Bounteous Dawn', 'battlefield');
  emit(t2, { type: 'end-step', playerId: pid(t2, 0) }); flow(t2, d => (d.kind === 'choose-many' ? [a2.instanceId] : undefined));
  check('no life gained: no counters', !Number(now(t2, a2).counters?.['+1/+1'] || 0));
}

section('Lost Monarch of Ifnir');
for (const zombie of [true, false]) {
  const t = base(); card(t, 'Lost Monarch of Ifnir', 'battlefield');
  const hitter = bear(t, 0, 'Hitter', 2, 2, { type: zombie ? 'Creature — Zombie' : 'Creature — Bear' });
  const old = g(t, 'OldBear', 'Creature — Bear');
  const [m1, m2] = libTop(t, 0, [['Top1', 'Creature — Elf'], ['Top2', 'Instant'], ['Top3', 'Land']]);
  emit(t, { type: 'combat-damage-player', sourceId: hitter.instanceId, definitionId: hitter.definitionId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 2 });
  flow(t);
  const log = [];
  t.game.phase = 'postcombat-main';
  emit(t, { type: 'postcombat-main-start', playerId: pid(t, 0) });
  flow(t, d => d.options?.find(o => o.id === m1.instanceId)?.id, log);
  if (zombie) check('milled three, a creature card just milled returned', zone(t, m1) === 'hand' && zone(t, m2) === 'graveyard' && zone(t, old) === 'graveyard', `${zone(t, m1)} ${zone(t, m2)} ${log.map(d => d.prompt).join('|')}`);
  else check('no Zombie damage: nothing happens', zone(t, m1) === 'library' && zone(t, m2) === 'library', `${zone(t, m1)}`);
}

section('Hope of Ghirapur');
for (const dealt of [true, false]) {
  const t = base(), h = card(t, 'Hope of Ghirapur', 'battlefield');
  if (dealt) { emit(t, { type: 'combat-damage-player', sourceId: h.instanceId, definitionId: h.definitionId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 1 }); flow(t); }
  const err = activate(t, h, 0, want(pid(t, 1)));
  const bolt = mk(t, 1, 'hand', SC('Jolt', 'Instant', 'Draw a card.', { cost: '{0}' })), cub = mk(t, 1, 'hand', SC('Cub', 'Creature — Bear', '', { cost: '{0}', p: '1', t: '1' }));
  const locked = castOptions(t.game, t.P(1), now(t, bolt), def(t, now(t, bolt)));
  const why = JSON.stringify(locked);
  check(dealt ? 'the damaged player cannot cast noncreature spells' : 'not damaged by it: no lock', !err && /Hope of Ghirapur/.test(why) === dealt, `${err} ${why.slice(0, 200)}`);
  if (dealt) {
    check('creature spells are still fine', !/Hope of Ghirapur/.test(JSON.stringify(castOptions(t.game, t.P(1), now(t, cub), def(t, now(t, cub))))));
    t.game.activePlayerId = pid(t, 0); t.game.turnNumber += 2;
    check('over at your next turn', !/Hope of Ghirapur/.test(JSON.stringify(castOptions(t.game, t.P(1), now(t, bolt), def(t, now(t, bolt))))));
  }
}

section('Comeuppance');
{
  const t = base(), c = card(t, 'Comeuppance');
  const beast = bear(t, 1, 'Beast', 3, 9), rock = mk(t, 1, 'battlefield', SC('Cannon', 'Artifact', '')), mine = bear(t, 0, 'Mine', 2, 9);
  cast(t, c);
  const a = life(t, 0), b = life(t, 1);
  run(t, 1, [{ kind: 'damage', amount: 3, targetId: pid(t, 0) }], { sourceId: beast.instanceId });
  check('creature source: prevented, and the creature takes it', life(t, 0) === a && Number(now(t, beast)?.damageMarked || 0) === 3, `${life(t, 0)} ${now(t, beast)?.damageMarked}`);
  run(t, 1, [{ kind: 'damage', amount: 2, targetId: pid(t, 0) }], { sourceId: rock.instanceId });
  check('noncreature source: its controller takes it', life(t, 0) === a && life(t, 1) === b - 2, `${life(t, 0)} ${life(t, 1)}`);
  run(t, 0, [{ kind: 'damage', amount: 2, targetId: pid(t, 0) }], { sourceId: mine.instanceId });
  check('your own source is not prevented', life(t, 0) === a - 2, String(life(t, 0)));
}

section('Inventory Management');
{
  const t = base(), c = card(t, 'Inventory Management');
  const a = bear(t, 0, 'A'), b = bear(t, 0, 'B'), foe = bear(t, 1, 'Foe');
  const sword = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {2}')), helm = mk(t, 0, 'battlefield', SC('Helm', 'Artifact — Equipment', 'Equip {1}'));
  const log = [];
  cast(t, c, d => (d.options && /attach Sword/.test(d.prompt) ? b.instanceId : d.options && /attach Helm/.test(d.prompt) ? null : undefined), log);
  check('the sword moves to the chosen creature, the helm stays loose', now(t, sword).attachedTo === b.instanceId && !now(t, helm).attachedTo, `${now(t, sword).attachedTo} ${now(t, helm).attachedTo}`);
  check("opponent's creatures are not offered", !log.some(d => (d.options || []).some(o => o.id === foe.instanceId)));
}

section('Chain of Smog');
for (const copy of [true, false]) {
  const t = base(), c = card(t, 'Chain of Smog');
  const theirs = [1, 2, 3].map(n => mk(t, 1, 'hand', SC(`T${n}`, 'Instant'))), mine = [1, 2, 3].map(n => mk(t, 0, 'hand', SC(`M${n}`, 'Instant')));
  let asked = 0;
  cast(t, c, d => {
    if (/copy this spell/.test(d.prompt || '')) return copy && !asked++ ? 'yes' : 'no';
    if (d.kind === 'confirm') return true;   // new targets
    if (d.options?.some(o => o.id === pid(t, 1))) return d.playerId === pid(t, 1) ? pid(t, 0) : pid(t, 1);
    return undefined;
  });
  const left = i => t.P(i).deck.hand.length;
  if (copy) check('they discard two, copy it back at you', left(1) === 1 && left(0) === 1, `${left(0)} ${left(1)}`);
  else check('no copy: only they discard', left(1) === 1 && left(0) === 3, `${left(0)} ${left(1)}`);
}

section("Titan's Presence");
for (const [power, gone] of [[4, true], [2, false]]) {
  const t = base(), c = card(t, "Titan's Presence");
  mk(t, 0, 'hand', SC('Titan', 'Creature — Eldrazi', '', { p: String(power), t: '4' }));
  const foe = bear(t, 1, 'Foe', 3);
  cast(t, c, want(foe.instanceId));
  check(`revealed power ${power} against power 3: ${gone ? 'exiled' : 'stays'}`, zone(t, foe) === (gone ? 'exile' : 'battlefield'), zone(t, foe));
}

section('Reckless Endeavor');
{
  const t = base(), c = card(t, 'Reckless Endeavor');
  const big = bear(t, 1, 'Wall', 0, 30), small = bear(t, 0, 'Pup', 1, 1);
  let chosen = null;
  cast(t, c, d => { if (/You rolled/.test(d.prompt || '')) { const o = d.options[d.options.length - 1]; chosen = o.id.split('/').map(Number); return o.id; } return undefined; });
  const treasures = t.P(0).deck.battlefield.filter(x => def(t, x).name === 'Treasure').length;
  check('damage is the chosen result, Treasures the other', !!chosen && Number(now(t, big).damageMarked || 0) === chosen[0] && treasures === chosen[1] && zone(t, small) !== 'battlefield', `${chosen} ${now(t, big).damageMarked} ${treasures} ${zone(t, small)}`);
}

section('Rose Room Treasurer');
{
  const t = base(6); card(t, 'Rose Room Treasurer', 'battlefield');
  const count = () => t.P(0).deck.battlefield.filter(x => def(t, x).name === 'Treasure').length;
  const log = [], before = life(t, 1);
  for (let n = 1; n <= 3; n++) {
    const b = bear(t, 0, `Ally${n}`);
    flow(t, d => (d.kind === 'number' ? 3 : d.options?.find(o => o.id === pid(t, 1))?.id), log);   // (the setup move onto the battlefield already queued the trigger)
    if (n < 3) check(`resolution ${n}: a Treasure, no payment asked`, count() === n && !log.some(d => d.kind === 'number'), `${count()}`);
  }
  check('third: pay X=3, 3 damage, no Treasure', count() === 2 && life(t, 1) === before - 3, `${count()} ${before} -> ${life(t, 1)}`);
}

section("Songbirds' Blessing");
for (const put of [true, false]) {
  const t = base(), s = card(t, "Songbirds' Blessing", 'battlefield'), host = bear(t, 0, 'Host'), other = bear(t, 0, 'Other');
  now(t, s).attachedTo = host.instanceId;
  const [x1, x2, au, x3] = libTop(t, 0, [['N1', 'Instant'], ['N2', 'Land'], ['Wings', 'Enchantment — Aura'], ['Deep', 'Instant']]);
  emit(t, { type: 'attacks', sourceId: host.instanceId, definitionId: host.definitionId, controllerId: pid(t, 0), defenderId: pid(t, 1) });
  flow(t, d => (d.options?.some(o => o.id === other.instanceId) ? (put ? other.instanceId : null) : undefined));
  if (put) check('the Aura enters attached where chosen', zone(t, au) === 'battlefield' && now(t, au).attachedTo === other.instanceId, `${zone(t, au)} ${now(t, au).attachedTo}`);
  else check('declined: it goes to your hand', zone(t, au) === 'hand', zone(t, au));
  const lib = t.P(0).deck.remainingLibrary;
  check('the other revealed cards go to the bottom', zone(t, x1) === 'library' && lib[0].instanceId === x3.instanceId && lib.slice(-2).every(c => [x1.instanceId, x2.instanceId].includes(c.instanceId)), def(t, lib[0]).name);
}

section('Rottenmouth Viper');
{
  const t = base(), v = card(t, 'Rottenmouth Viper', 'hand');
  const rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), junk = mk(t, 1, 'hand', SC('Junk', 'Instant')), forest = mk(t, 1, 'battlefield', SC('Wood', 'Land'));
  const before = life(t, 1), mine = life(t, 0);
  now(t, v); t.edit({ kind: 'move', instanceId: v.instanceId, to: 'battlefield' });
  const log = [];
  flow(t, d => (d.options?.find(o => o.id === rock.instanceId)?.id), log);
  check('one counter: they sacrifice the artifact instead of losing life', Number(now(t, v).counters?.blight) === 1 && zone(t, rock) === 'graveyard' && life(t, 1) === before && life(t, 0) === mine, `${now(t, v).counters?.blight} ${zone(t, rock)} ${life(t, 1)} ${log.map(d => d.prompt)}`);
  check('lands are not offered', !log.some(d => (d.options || []).some(o => o.id === forest.instanceId)));
  emit(t, { type: 'attacks', sourceId: v.instanceId, definitionId: v.definitionId, controllerId: pid(t, 0), defenderId: pid(t, 1) });
  let n = 0;
  flow(t, d => (d.options?.some(o => o.id === 'life') ? (n++ ? 'life' : junk.instanceId) : undefined));
  check('two counters: discard once, lose 4 once', Number(now(t, v).counters?.blight) === 2 && zone(t, junk) === 'graveyard' && life(t, 1) === before - 4, `${now(t, v).counters?.blight} ${zone(t, junk)} ${before - life(t, 1)}`);
}
done();
