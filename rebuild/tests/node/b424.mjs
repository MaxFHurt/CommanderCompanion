// Card rules batch 107 (agent B): each new wording played through the real game.   node tests/node/b424.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { abilityRows, playCheck } from '../../src/game/legal.js';
import { defOf } from '../../src/game/helpers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || (/Land/.test(type) ? '' : '{0}'), type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: x.faces ? 'transform' : x.layout || 'normal', ...(x.faces ? { card_faces: x.faces } : {}) });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b424-def-${++uid}`;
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
const has = (t, c, k) => cardHasKeyword(zoneOf(t, c.instanceId).c, defOf(t.game, zoneOf(t, c.instanceId).c), k, t.game);
const full = (card) => { const r = analyzeDefinitionSupport(scryfallToDefinition(card)); return /Instant|Sorcery/.test(card.type_line) ? r.spell?.supported === true : r.unsupported.every(u => /^Static: Enchant /.test(u)); };
const trigger = (t, ev) => { queueTriggers(t.game, ev); };
const ox = (t, i, name = 'Ox', x = {}) => mk(t, i, 'battlefield', SC(name, 'Creature — Ox', '', { p: '1', t: '9', ...x }));

section('Cloudform / Lightform / Rageform');
for (const [name, line, kws] of [['Cloudform', 'Enchanted creature has flying and hexproof.', ['Flying', 'Hexproof']], ['Lightform', 'Enchanted creature has flying and lifelink.', ['Flying', 'Lifelink']], ['Rageform', 'Enchanted creature has double strike. (It deals both first-strike and regular combat damage.)', ['Double strike']]]) {
  const card = SC(name, 'Enchantment', `When this enchantment enters, it becomes an Aura with enchant creature. Manifest the top card of your library and attach this enchantment to it. (To manifest a card, put it onto the battlefield face down as a 2/2 creature. Turn it face up any time for its mana cost if it's a creature card.)\n${line}`);
  const t = base(); toMain(t);
  const top = mk(t, 0, 'library', SC('Topper', 'Creature — Giant', '', { p: '7', t: '7' }));
  const lib = t.P(0).deck.remainingLibrary; lib.splice(lib.findIndex(c => c.instanceId === top.instanceId), 1); lib.unshift(top);
  const spell = mk(t, 0, 'hand', card);
  t.do(0, { type: 'play', instanceId: spell.instanceId }); drive(t);
  const m = zoneOf(t, top.instanceId), a = zoneOf(t, spell.instanceId);
  check(`${name}: the top card is a face-down 2/2 with the Aura on it`, m.z === 'battlefield' && a.z === 'battlefield' && a.c.attachedTo === top.instanceId && effectivePower(m.c, defOf(t.game, m.c), t.game) === 2, `${m.z} ${a.z} ${a.c.attachedTo}`);
  check(`${name}: it is now an Aura`, /Aura/.test(defOf(t.game, a.c).typeLine), defOf(t.game, a.c).typeLine);
  check(`${name}: keywords granted`, kws.every(k => has(t, m.c, k)), kws.map(k => has(t, m.c, k)).join());
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'destroy', bind: 'x' }], { x: top.instanceId }); flowSettle(t.game); drive(t);
  check(`${name}: the Aura goes to the graveyard when the creature leaves`, zoneOf(t, spell.instanceId).z === 'graveyard', zoneOf(t, spell.instanceId).z);
  check(`${name}: supported (only the Aura line is unverified by the analysis; tested above)`, analyzeDefinitionSupport(scryfallToDefinition(card)).unsupported.every(u => /^Static: Enchanted creature has /.test(u)));
}

section('Devouring Rage');
{
  const text = 'As an additional cost to cast this spell, you may sacrifice any number of Spirits.\nTarget creature gets +3/+0 until end of turn. For each Spirit sacrificed this way, that creature gets an additional +3/+0 until end of turn.';
  for (const n of [0, 2]) {
    const t = base(); toMain(t);
    const bear = ox(t, 0, 'Bear');
    const spirits = [1, 2].map(i => mk(t, 0, 'battlefield', SC(`Ghost ${i}`, 'Creature — Spirit', '', { p: '1', t: '1' })));
    const spell = mk(t, 0, 'hand', SC('Devouring Rage', 'Instant — Arcane', text));
    t.do(0, { type: 'play', instanceId: spell.instanceId });
    drive(t, d => (d.kind === 'choose-many' ? spirits.slice(0, n).map(c => c.instanceId) : d.options?.some(o => o.id === bear.instanceId) ? bear.instanceId : undefined));
    const p = effectivePower(zoneOf(t, bear.instanceId).c, defOf(t.game, zoneOf(t, bear.instanceId).c), t.game);
    check(`${n} Spirits sacrificed: +${3 + 3 * n}/+0`, p === 1 + 3 + 3 * n && spirits.filter(c => zoneOf(t, c.instanceId).z === 'graveyard').length === n, String(p));
  }
}

section("Inquisitor's Snare");
{
  const text = 'Prevent all damage target attacking or blocking creature would deal this turn. If that creature is black or red, destroy it.';
  const r = compileEffectText(text, { sourceName: "Inquisitor's Snare" });
  check('compiles, target is attacking or blocking', r.supported && r.requirements[0].scope === 'target attacking or blocking creature', JSON.stringify(r));
  for (const color of ['R', 'G']) {
    const t = base(); toMain(t);
    const foe = ox(t, 1, 'Foe', { colors: [color] });
    applyEffects(t.game, t.P(0).playerId, r.effects, { target0: foe.instanceId });
    const z = zoneOf(t, foe.instanceId).z;
    check(`${color} creature ${color === 'R' ? 'is destroyed' : 'survives'}`, color === 'R' ? z === 'graveyard' : z === 'battlefield', z);
    if (color === 'G') {
      const life = t.P(0).life;
      applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: 3, bind: 'p' }], { sourceId: foe.instanceId, p: t.P(0).playerId });
      check('its damage is prevented', t.P(0).life === life, `${life} -> ${t.P(0).life}`);
    }
  }
  check('supported', full(SC("Inquisitor's Snare", 'Instant', text)));
}

section('Rhystic Circle');
{
  const text = '{1}: Any player may pay {1}. If no one does, the next time a source of your choice would deal damage to you this turn, prevent that damage.';
  for (const paid of [false, true]) {
    const t = base(); toMain(t);
    const me = mk(t, 0, 'battlefield', SC('Rhystic Circle', 'Enchantment', text));
    const src = ox(t, 1, 'Pinger');
    t.give(0, 'Forest', 'battlefield'); t.give(1, 'Forest', 'battlefield');
    const row = abilityRows(t.game, t.P(0), me)[0];
    t.do(0, { type: 'activate', instanceId: me.instanceId, abilityId: row.ability.id });
    drive(t, d => (d.options?.some(o => o.id === 'pay') && d.options?.some(o => o.id === 'no') ? (paid && d.playerId === t.P(1).playerId ? 'pay' : 'no') : d.options?.some(o => o.id === src.instanceId) ? src.instanceId : undefined));
    const life = t.P(0).life;
    applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: 3, bind: 'p' }], { sourceId: src.instanceId, p: t.P(0).playerId });
    check(paid ? 'an opponent paid: damage gets through' : 'nobody paid: damage prevented once', t.P(0).life === (paid ? life - 3 : life), `${life} -> ${t.P(0).life}`);
  }
}

section('Echo Chamber');
{
  const text = "{4}, {T}: An opponent chooses target creature they control. Create a token that's a copy of that creature. That token gains haste until end of turn. Exile the token at the beginning of the next end step. Activate only as a sorcery.";
  const card = SC('Echo Chamber', 'Artifact', text);
  const t = base(3); toMain(t);
  const me = mk(t, 0, 'battlefield', card);
  const a = ox(t, 2, 'Small'), b = ox(t, 2, 'Chosen', { p: '4', t: '4' });
  ox(t, 0, 'Own'); ox(t, 1, 'Other');
  [0, 1, 2, 3].forEach(() => t.give(0, 'Forest', 'battlefield'));
  const row = abilityRows(t.game, t.P(0), me)[0];
  t.do(0, { type: 'activate', instanceId: me.instanceId, abilityId: row.ability.id });
  const asked = drive(t, d => (d.options?.some(o => o.id === t.P(2).playerId) ? t.P(2).playerId : d.options?.some(o => o.id === b.instanceId) ? (check('the chosen opponent picks among their own', d.playerId === t.P(2).playerId && d.options.length === 2), b.instanceId) : undefined));
  const tok = () => t.P(0).deck.battlefield.find(c => c.token);
  check('I get a token copy with haste', !!tok() && defOf(t.game, tok()).name === 'Chosen' && cardHasKeyword(tok(), defOf(t.game, tok()), 'Haste', t.game), `${tok() && defOf(t.game, tok()).name} ${asked.map(d => d.title)}`);
  for (let i = 0; i < 12 && t.game.activePlayerId === t.P(0).playerId && tok(); i++) { t.do(0, { type: 'next-phase' }); drive(t); }
  drive(t);
  check('the token is exiled at the next end step', !tok(), t.game.phase);
  check('supported', full(card), JSON.stringify(analyzeDefinitionSupport(scryfallToDefinition(card)).unsupported));
}

section('Ley Line');
{
  const card = SC('Ley Line', 'Enchantment', "At the beginning of each player's upkeep, that player may put a +1/+1 counter on target creature of their choice.");
  for (const yes of [true, false]) {
    const t = base(); toMain(t);
    mk(t, 0, 'battlefield', card);
    const a = ox(t, 0, 'Mine'), b = ox(t, 1, 'Theirs');
    trigger(t, { type: 'upkeep', playerId: t.P(1).playerId });
    drive(t, d => (d.options?.some(o => o.id === 'none') ? (check('the upkeep player chooses', d.playerId === t.P(1).playerId), yes ? b.instanceId : 'none') : undefined));
    const n = c => Number(zoneOf(t, c.instanceId).c.counters?.['+1/+1'] || 0);
    check(yes ? 'their pick gets the counter' : 'declined: no counter', n(a) === 0 && n(b) === (yes ? 1 : 0), `${n(a)} ${n(b)}`);
  }
  check('supported', full(card));
}

section('Temporal Firestorm');
{
  const text = 'Kicker {1}{W} and/or {1}{U} (You may pay an additional {1}{W} and/or {1}{U} as you cast this spell.)\nChoose up to X creatures and/or planeswalkers you control, where X is the number of times this spell was kicked. Those permanents phase out.\nTemporal Firestorm deals 5 damage to each creature and each planeswalker.';
  for (const kicks of [0, 1, 2]) {
    const t = base(); toMain(t);
    const a = ox(t, 0, 'A', { t: '2' }), b = ox(t, 0, 'B', { t: '2' }), c = ox(t, 0, 'C', { t: '2' }), d2 = ox(t, 1, 'D', { t: '2' });
    const spell = mk(t, 0, 'hand', SC('Temporal Firestorm', 'Sorcery', text, { cost: '{1}' }));
    for (const color of ['W', 'U', 'C']) t.edit({ kind: 'mana', playerId: t.P(0).playerId, color, delta: 3, amount: 3 });
    t.do(0, { type: 'play', instanceId: spell.instanceId });
    let n = 0;
    drive(t, d => (d.options?.some(o => o.id === 'kick') ? (n++ < kicks ? 'kick' : 'no') : d.kind === 'choose-many' ? (check(`offers at most ${kicks}, only mine`, d.max === kicks && d.options.length === 3, `${d.max} ${d.options.length}`), [a, b].slice(0, kicks).map(x => x.instanceId)) : undefined));
    const out = x => (t.P(0).deck.phasedOut || []).some(c => c.instanceId === x.instanceId);
    const dead = x => zoneOf(t, x.instanceId)?.z === 'graveyard';
    check(`kicked ${kicks}: chosen phase out, the rest die`, [a, b, c].filter(out).length === kicks && [a, b, c].filter(dead).length === 3 - kicks && dead(d2), `${[a, b, c, d2].map(x => (zoneOf(t, x.instanceId)?.z || 'out')).join()}`);
  }
}

section('Sword of the Ages');
{
  const text = 'This artifact enters tapped.\n{T}, Sacrifice this artifact and any number of creatures you control: This artifact deals X damage to any target, where X is the total power of the creatures sacrificed this way, then exile this artifact and those creature cards.';
  const card = SC('Sword of the Ages', 'Artifact', text);
  const t = base(); toMain(t);
  const me = mk(t, 0, 'battlefield', card);
  const a = ox(t, 0, 'Three', { p: '3' }), b = ox(t, 0, 'Four', { p: '4' }), keep = ox(t, 0, 'Keep', { p: '9' });
  const row = abilityRows(t.game, t.P(0), me)[0];
  const life = t.P(1).life;
  t.do(0, { type: 'activate', instanceId: me.instanceId, abilityId: row.ability.id });
  drive(t, d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : d.options?.some(o => o.id === t.P(1).playerId) ? t.P(1).playerId : undefined));
  check('7 damage to the target', t.P(1).life === life - 7, `${life} -> ${t.P(1).life}`);
  check('Sword and the sacrificed cards are exiled; the other stays', [me, a, b].every(c => zoneOf(t, c.instanceId).z === 'exile') && zoneOf(t, keep.instanceId).z === 'battlefield', [me, a, b, keep].map(c => zoneOf(t, c.instanceId).z).join());
  check('supported', full(card), JSON.stringify(analyzeDefinitionSupport(scryfallToDefinition(card)).unsupported));
}


section('Anthropede');
{
  const card = SC('Anthropede', 'Creature — Insect', 'Reach\nWhen this creature enters, you may discard a card or pay {2}. When you do, destroy target Room.', { p: '3', t: '4' });
  for (const how of ['pay', 'discard', 'none']) {
    const t = base(); toMain(t);
    const room = mk(t, 1, 'battlefield', SC('Hall', 'Enchantment — Room'));
    const extra = mk(t, 0, 'hand', SC('Spare', 'Creature — Ox', '', { p: '1', t: '1' }));
    t.give(0, 'Forest', 'battlefield'); t.give(0, 'Forest', 'battlefield');
    const spell = mk(t, 0, 'hand', card);
    t.do(0, { type: 'play', instanceId: spell.instanceId });
    drive(t, d => (d.options?.some(o => o.id === 'none') ? (how === 'discard' ? extra.instanceId : how) : undefined));
    check(`${how}: the Room ${how === 'none' ? 'stays' : 'is destroyed'}`, zoneOf(t, room.instanceId).z === (how === 'none' ? 'battlefield' : 'graveyard') && zoneOf(t, extra.instanceId).z === (how === 'discard' ? 'graveyard' : 'hand'), `${zoneOf(t, room.instanceId).z} ${zoneOf(t, extra.instanceId).z}`);
  }
  check('supported', full(card));
}

section('Evershrike');
{
  const card = SC('Evershrike', 'Creature — Elemental Spirit', "Flying\nThis creature gets +2/+2 for each Aura attached to it.\n{X}{W/B}{W/B}: Return this card from your graveyard to the battlefield. You may put an Aura card with mana value X or less from your hand onto the battlefield attached to it. If you don't, exile this creature.", { p: '2', t: '2' });
  for (const yes of [true, false]) {
    const t = base(); toMain(t);
    const me = mk(t, 0, 'graveyard', card);
    const aura = mk(t, 0, 'hand', SC('Small Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+0.', { cmc: 1, cost: '{W}' }));
    mk(t, 0, 'hand', SC('Big Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +5/+5.', { cmc: 6, cost: '{5}{W}' }));
    for (const color of ['W', 'C']) t.edit({ kind: 'mana', playerId: t.P(0).playerId, color, delta: 4, amount: 4 });
    const row = abilityRows(t.game, t.P(0), me)[0];
    check('offered from the graveyard', !!row && row.legal, JSON.stringify(row && row.reasons));
    t.do(0, { type: 'activate', instanceId: me.instanceId, abilityId: row.ability.id });
    drive(t, d => (d.kind === 'number' ? 2 : d.options?.some(o => o.id === 'none') ? (check('only the affordable Aura is offered', d.options.length === 2, d.options.map(o => o.label).join()), yes ? aura.instanceId : 'none') : undefined));
    const m = zoneOf(t, me.instanceId), a = zoneOf(t, aura.instanceId);
    if (yes) check('returns with the Aura, +2/+2 for it and the Aura bonus', m.z === 'battlefield' && a.c.attachedTo === me.instanceId && effectivePower(m.c, defOf(t.game, m.c), t.game) === 5, `${m.z} ${a.z} ${m.z === 'battlefield' && effectivePower(m.c, defOf(t.game, m.c), t.game)}`);
    else check('no Aura: exiled', m.z === 'exile' && a.z === 'hand', `${m.z} ${a.z}`);
  }
  check('supported', full(card), JSON.stringify(analyzeDefinitionSupport(scryfallToDefinition(card)).unsupported));
}

section('Carry Away');
{
  const card = SC('Carry Away', 'Enchantment — Aura', 'Enchant Equipment\nWhen this Aura enters, unattach enchanted Equipment.\nYou control enchanted Equipment.');
  const t = base(); toMain(t);
  const bear = ox(t, 1, 'Bear'), sword = mk(t, 1, 'battlefield', SC('Blade', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {1}'));
  applyEffects(t.game, t.P(1).playerId, [{ kind: 'attach', equipmentId: sword.instanceId, creatureId: bear.instanceId }], {});
  check('setup: equipped', zoneOf(t, sword.instanceId).c.attachedTo === bear.instanceId);
  const spell = mk(t, 0, 'hand', card);
  t.do(0, { type: 'play', instanceId: spell.instanceId }); drive(t);
  const s = zoneOf(t, sword.instanceId);
  check('the Equipment is unattached and mine', !s.c.attachedTo && s.p === t.P(0) && zoneOf(t, spell.instanceId).c.attachedTo === sword.instanceId, `${s.c.attachedTo} ${s.p.displayName} ${zoneOf(t, spell.instanceId).c.attachedTo}`);
  check('supported', full(card), JSON.stringify(analyzeDefinitionSupport(scryfallToDefinition(card)).unsupported));
}

section('Traveling Plague');
{
  const card = SC('Traveling Plague', 'Enchantment — Aura', "Enchant creature\nAt the beginning of each upkeep, put a plague counter on this Aura.\nEnchanted creature gets -1/-1 for each plague counter on this Aura.\nWhen enchanted creature leaves the battlefield, that creature's controller returns this Aura from its owner's graveyard to the battlefield.");
  const t = base(); toMain(t);
  const a = ox(t, 1, 'First'), b = ox(t, 1, 'Second'), c = ox(t, 0, 'Third');
  const spell = mk(t, 0, 'hand', card);
  t.do(0, { type: 'play', instanceId: spell.instanceId }); drive(t, d => (d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'counter', bind: 'x', counter: 'plague', amount: 2 }], { x: spell.instanceId });
  flowSettle(t.game);
  const pow = x => effectivePower(zoneOf(t, x.instanceId).c, defOf(t.game, zoneOf(t, x.instanceId).c), t.game);
  const th = () => effectiveToughness(zoneOf(t, a.instanceId).c, defOf(t.game, zoneOf(t, a.instanceId).c), t.game);
  check('the counters shrink the creature', th() === 7, String(th()));
  let chooser = null;
  const murder = mk(t, 0, 'hand', SC('Murder', 'Instant', 'Destroy target creature.'));
  t.do(0, { type: 'play', instanceId: murder.instanceId });
  const asked = drive(t, d => (d.options?.some(o => o.id === b.instanceId && !d.options.some(x => x.id === a.instanceId)) ? (chooser = d.playerId, b.instanceId) : d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  if (!chooser) console.log(asked.map(d => d.title), t.game.log.slice(0, 5).map(e => e.text));
  const s = zoneOf(t, spell.instanceId);
  check("that creature's controller chooses the new host", chooser === t.P(1).playerId, String(chooser));
  check('the Aura returns attached, with no counters, under their control', s.z === 'battlefield' && s.c.attachedTo === b.instanceId && s.p === t.P(1) && !s.c.counters?.plague, `${s.z} ${s.c.attachedTo} ${s.p.displayName} ${JSON.stringify(s.c.counters)}`);
  check('supported', full(card), JSON.stringify(analyzeDefinitionSupport(scryfallToDefinition(card)).unsupported));
}


section('"+N/+N for each Aura attached to it" on the creature itself (was never applied)');
for (const [name, line, each, equipToo] of [['Kor Spiritdancer', 'This creature gets +2/+2 for each Aura attached to it.', 2, false], ['Uril, the Miststalker', 'Uril gets +2/+2 for each Aura attached to it.', 2, false], ['Champion of the Flame', 'This creature gets +2/+2 for each Aura and Equipment attached to it.', 2, true]]) {
  const t = base(); toMain(t);
  const me = mk(t, 0, 'battlefield', SC(name, 'Legendary Creature — Human', line, { p: '1', t: '1' }));
  const aura = mk(t, 0, 'battlefield', SC('Plain Aura', 'Enchantment — Aura', 'Enchant creature'));
  const eq = mk(t, 0, 'battlefield', SC('Plain Blade', 'Artifact — Equipment', 'Equip {1}'));
  for (const c of [aura, eq]) applyEffects(t.game, t.P(0).playerId, [{ kind: 'attach', equipmentId: c.instanceId, creatureId: me.instanceId }], {});
  const p = effectivePower(zoneOf(t, me.instanceId).c, defOf(t.game, zoneOf(t, me.instanceId).c), t.game);
  check(`${name}: counts the Aura${equipToo ? ' and the Equipment' : ' only'}`, p === 1 + each * (equipToo ? 2 : 1), String(p));
}

done();
