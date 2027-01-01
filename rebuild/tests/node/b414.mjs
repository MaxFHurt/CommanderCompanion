// Phase 14 batch 104 (agent A): each new wording played through the real engine.   node tests/node/b414.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(14);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { gatherB214A } from '../../src/engine/effects-b214A.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b214-def-${++uid}`;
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

// The real card text, typed out, so the test does not need the data files.
const card = (name, type, cost, text, x = {}) => ({ ...SC(name, type, text, x), mana_cost: cost, ...(x.faces ? { card_faces: x.faces, layout: 'transform' } : {}) });
const creature = (t, i, name, p, tough, text = '', type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, text, { p: String(p), t: String(tough), ...x }));
const zoneOf = (t, id) => { for (const p of t.game.players) for (const [z, a] of Object.entries(p.deck)) if (Array.isArray(a) && a.some(c => c.instanceId === id)) return z === 'remainingLibrary' ? 'library' : z; return null; };
const find = (t, id) => t.game.players.flatMap(p => Object.values(p.deck).filter(Array.isArray).flat()).find(c => c.instanceId === id);
/** Answer every decision: pick(decision) gives the value; undefined takes the first option / yes / minimum. */
function answerAll(t, pick = () => undefined) {
  for (let n = 0; n < 30; n++) {
    const d = t.decision();
    if (!d) { if (t.game.flow.priority?.holderId && (t.game.stack || []).length) { t.passAll(); continue; } return; }
    let v = pick(d);
    if (v === undefined) {
      const ids = (d.options || []).map(o => o.id ?? o.value);
      v = /confirm|yes-no|may/.test(d.kind) ? true : /many/.test(d.kind) ? ids.slice(0, d.min ?? 0) : d.kind === 'number' ? d.min ?? 0 : ids[0];
    }
    t.answer(v);
  }
}
const toCombat = t => { t.do(0, { type: 'next-phase' }); answerAll(t); };
const attack = (t, list, pick) => { t.do(0, { type: 'attack', attacks: list.map(c => ({ instanceId: c.instanceId, defenderId: t.P(1).playerId })) }); answerAll(t, pick); };
const dealDamage = (t, src, target, amount) => { const events = []; applyEffects(t.game, t.P(0).playerId, [{ kind: 'damage', amount, targetId: target.instanceId || target.playerId }], { sourceId: src.instanceId, onEvent: e => events.push(e) }); return events; };

section("Tolsimir: the target blocks the attacking Wolf");
for (const tolsimirAttacks of [true, false]) {
  const t = base(); t.autoPass = true;
  const tol = mk(t, 0, 'battlefield', card("Tolsimir, Midnight's Light", 'Legendary Creature — Elf Scout', '{2}{G}{W}{W}', "Lifelink\nWhen Tolsimir enters, create Voja Fenstalker, a legendary 5/5 green and white Wolf creature token with trample.\nWhenever a Wolf you control attacks, if Tolsimir attacked this combat, target creature an opponent controls blocks that Wolf this combat if able.", { p: '3', t: '2', keywords: ['Lifelink'] }));
  const wolf = creature(t, 0, 'Wolf', 5, 5, '', 'Creature — Wolf'), blocker = creature(t, 1, 'Guard', 1, 1);
  toCombat(t);
  attack(t, tolsimirAttacks ? [tol, wolf] : [wolf]);
  const fx = (find(t, blocker.instanceId).temporaryEffects || []).filter(e => e.kind === 'forced-block');
  check(tolsimirAttacks ? 'Tolsimir attacked: the blocker must block the Wolf' : 'Tolsimir stayed home: nothing is forced', tolsimirAttacks ? fx.length === 1 && fx[0].attackerId === wolf.instanceId : fx.length === 0, JSON.stringify(fx));
}

section('Maarika: excess damage makes the controller sacrifice a noncreature, nonland permanent');
for (const [toughness, excess] of [[3, true], [9, false]]) {
  const t = base(); t.autoPass = true;
  const m = mk(t, 0, 'battlefield', card('Maarika, Brutal Gladiator', 'Legendary Creature — Human Warrior', '{2}{B}{R}{G}', "Maarika, Brutal Gladiator must be blocked if able.\nAs long as it's your turn, Maarika has indestructible.\nWhenever Maarika deals damage to a creature, if that creature was dealt excess damage this turn, that creature's controller sacrifices a noncreature, nonland permanent.", { p: '7', t: '4' }));
  check('indestructible on its controller\'s turn', cardHasKeyword(m, definitionFor(t.game, m), 'indestructible', t.game));
  const victim = creature(t, 1, 'Wall', 0, toughness), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), land = mk(t, 1, 'battlefield', SC('Wastes', 'Land'));
  const mine = mk(t, 0, 'battlefield', SC('My Rock', 'Artifact'));
  toCombat(t);
  attack(t, [m]);
  t.do(1, { type: 'block', assignments: [{ attackerId: m.instanceId, blockerId: victim.instanceId }] }); answerAll(t);
  for (let n = 0; n < 6 && t.game.phase !== 'postcombat-main'; n++) { t.do(0, { type: 'next-phase' }); answerAll(t); }
  check(excess ? 'excess: their artifact is sacrificed' : 'no excess: their artifact stays', zoneOf(t, rock.instanceId) === (excess ? 'graveyard' : 'battlefield'), zoneOf(t, rock.instanceId));
  check('lands and my own permanents are left alone', zoneOf(t, land.instanceId) === 'battlefield' && zoneOf(t, mine.instanceId) === 'battlefield');
}

section('From Father to Son: hand, or the battlefield when cast with flashback');
for (const flash of [false, true]) {
  const t = base(); t.autoPass = true;
  const spell = mk(t, 0, flash ? 'graveyard' : 'hand', card('From Father to Son', 'Sorcery', '{1}{G}', 'Search your library for a Vehicle card, reveal it, and put it into your hand. If this spell was cast from a graveyard, put that card onto the battlefield instead. Then shuffle.\nFlashback {4}{G}{G}{G} (You may cast this card from your graveyard for its flashback cost. Then exile it.)', { colors: ['G'], keywords: ['Flashback'] }));
  for (let n = 0; n < 7; n++) mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest', '({T}: Add {G}.)'));
  const v = mk(t, 0, 'library', SC('Wagon', 'Artifact — Vehicle', 'Crew 1', { p: '2', t: '2' }));
  t.do(0, { type: 'play', instanceId: spell.instanceId, ...(flash ? { mode: 'flashback' } : {}) });
  answerAll(t, d => ((d.options || []).some(o => o.id === v.instanceId) ? (/many/.test(d.kind) ? [v.instanceId] : v.instanceId) : undefined));
  check(flash ? 'flashback: the Vehicle goes onto the battlefield' : 'from the hand: the Vehicle goes to hand', zoneOf(t, v.instanceId) === (flash ? 'battlefield' : 'hand'), `${zoneOf(t, v.instanceId)} ${zoneOf(t, spell.instanceId)}`);
}

section('Mythos of Brokkos: cast through the game (only green spent)');
{
  const t = base(); t.autoPass = true;
  const spell = mk(t, 0, 'hand', card('Mythos of Brokkos', 'Sorcery', '{2}{G}{G}', 'If {U}{B} was spent to cast this spell, search your library for a card, put that card into your graveyard, then shuffle.\nReturn up to two permanent cards from your graveyard to your hand.', { colors: ['G'] }));
  for (let n = 0; n < 4; n++) mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest', '({T}: Add {G}.)'));
  const old = mk(t, 0, 'graveyard', SC('Old Relic', 'Artifact')), bolt = mk(t, 0, 'graveyard', SC('Bolt', 'Instant')), want = mk(t, 0, 'library', SC('Prize', 'Enchantment'));
  const asked = [];
  t.do(0, { type: 'play', instanceId: spell.instanceId });
  answerAll(t, d => { asked.push(d.prompt || ''); return /Return up to two/.test(d.prompt || '') ? (d.options || []).map(o => o.id).slice(0, 2) : undefined; });
  check('the old permanent comes back, the instant stays', zoneOf(t, old.instanceId) === 'hand' && zoneOf(t, bolt.instanceId) === 'graveyard', `${zoneOf(t, old.instanceId)} ${asked}`);
  check('without {U}{B}: no search', zoneOf(t, want.instanceId) === 'library' && !asked.some(a => /Search/.test(a)), `${asked}`);
}
section('Mythos of Brokkos: {U}{B} was spent');
{
  const t = base();
  const spell = mk(t, 0, 'graveyard', card('Mythos of Brokkos', 'Sorcery', '{2}{G}{G}', ''));
  const old = mk(t, 0, 'graveyard', SC('Old Relic', 'Artifact')), want = mk(t, 0, 'library', SC('Prize', 'Enchantment'));
  t.game.stack.push({ id: 'b214-stack', kind: 'spell', card: spell, colorCounts: { G: 2, U: 1, B: 1 }, controllerId: t.P(0).playerId });
  const bindings = { selfStackId: 'b214-stack', sourceId: spell.instanceId };
  const util = { cardOption: (g, c) => ({ id: c.instanceId }) };
  gatherB214A(t.game, { player: t.P(0), sourceName: 'Mythos of Brokkos' }, { kind: 'b181C-pick', bind: 'pick', mode: 'b214A-mythos' }, bindings,
    (key, make) => { const d = make(); return /search/.test(key) ? want.instanceId : d.options.map(o => o.id).filter(id => id !== spell.instanceId); }, 'k', 'Mythos', {}, util);
  check('the card searched for is offered to return', bindings.pick.search === want.instanceId && bindings.pick.back.includes(want.instanceId) && bindings.pick.back.includes(old.instanceId), JSON.stringify(bindings.pick));
  applyEffects(t.game, t.P(0).playerId, comp('If {U}{B} was spent to cast this spell, search your library for a card, put that card into your graveyard, then shuffle.\nReturn up to two permanent cards from your graveyard to your hand.', 'Mythos of Brokkos').effects, { sourceId: spell.instanceId, b214Amythos: bindings.pick });
  check('both return to hand', zoneOf(t, want.instanceId) === 'hand' && zoneOf(t, old.instanceId) === 'hand', `${zoneOf(t, want.instanceId)} ${zoneOf(t, old.instanceId)}`);
}

section('Willie Lumpkin: a draw buys no attacks next turn');
for (const takes of [true, false]) {
  const t = base(); const me = t.P(0).playerId, them = t.P(1).playerId;
  const r = comp("you draw a card and that player may draw a card. If they do, that player can't attack you or permanents you control during their next turn.", 'Willie Lumpkin, Postman');
  const h0 = t.P(0).deck.hand.length, h1 = t.P(1).deck.hand.length;
  applyEffects(t.game, me, r.effects, { sourceId: null, eventPlayer: them, theyMay0: takes });
  check(takes ? 'both draw' : 'only I draw', t.P(0).deck.hand.length === h0 + 1 && t.P(1).deck.hand.length === h1 + (takes ? 1 : 0));
  const bear = creature(t, 1, 'Bear', 2, 2);
  t.autoPass = true; t.end(0); answerAll(t);
  { for (let n = 0; n < 6 && t.game.phase !== 'precombat-main'; n++) { t.do(1, { type: 'next-phase' }); answerAll(t); } t.do(1, { type: 'next-phase' }); answerAll(t); }
  const res = t.try(1, { type: 'attack', attacks: [{ instanceId: bear.instanceId, defenderId: me }] });
  check(takes ? 'their next turn: they cannot attack me' : 'they declined: they can attack', takes ? !res.ok : res.ok, JSON.stringify(res.error));
  if (takes) {
    answerAll(t); t.end(1); answerAll(t); t.end(0); answerAll(t);
    for (let n = 0; n < 8 && !(t.game.phase === 'precombat-main' && t.game.activePlayerId === them); n++) { t.do(t.game.activePlayerId === them ? 1 : 0, { type: 'next-phase' }); answerAll(t); }
    t.do(1, { type: 'next-phase' }); answerAll(t);
    const res2 = t.try(1, { type: 'attack', attacks: [{ instanceId: bear.instanceId, defenderId: me }] });
    check('the turn after that they can attack again', res2.ok, JSON.stringify(res2.error));
  }
}

section('Chandra, Fire of Kaladesh');
{
  const faces = [
    { name: 'Chandra, Fire of Kaladesh', type_line: 'Legendary Creature — Human Shaman', mana_cost: '{1}{R}{R}', power: '2', toughness: '2', colors: ['R'], oracle_text: "Whenever you cast a red spell, untap Chandra.\n{T}: Chandra deals 1 damage to target player or planeswalker. If Chandra has dealt 3 or more damage this turn, exile her, then return her to the battlefield transformed under her owner's control." },
    { name: 'Chandra, Roaring Flame', type_line: 'Legendary Planeswalker — Chandra', mana_cost: '', loyalty: '4', colors: ['R'], oracle_text: '+1: Chandra deals 2 damage to target player or planeswalker.\n−2: Chandra deals 2 damage to target creature.\n−7: Chandra deals 6 damage to each opponent. Each player dealt damage this way gets an emblem with "At the beginning of your upkeep, this emblem deals 3 damage to you."' }];
  const chandra = t => mk(t, 0, 'battlefield', { ...card('Chandra, Fire of Kaladesh // Chandra, Roaring Flame', 'Legendary Creature — Human Shaman // Legendary Planeswalker — Chandra', '', '', { faces }), oracle_text: undefined, power: undefined });
  const ping = comp(faces[0].oracle_text.split('{T}: ')[1], 'Chandra, Fire of Kaladesh // Chandra, Roaring Flame');
  check('ping compiles', ping.supported, JSON.stringify(ping));
  for (const [before, flips] of [[0, false], [2, true]]) {
    const t = base(); const c = chandra(t);
    if (before) queueTriggers(t.game, dealDamage(t, c, t.P(1), before)[0] || {});
    const life = t.P(1).life;
    applyEffects(t.game, t.P(0).playerId, ping.effects, { sourceId: c.instanceId, target0: t.P(1).playerId, onEvent: e => queueTriggers(t.game, e) });
    const now = find(t, c.instanceId);
    check(flips ? 'third damage: she returns as Roaring Flame with 4 loyalty' : 'one damage: she stays a creature', flips ? now.activeFaceIndex === 1 && now.counters.loyalty === 4 && zoneOf(t, c.instanceId) === 'battlefield' : !now.activeFaceIndex && t.P(1).life === life - 1, `${now.activeFaceIndex} ${JSON.stringify(now.counters)} ${zoneOf(t, c.instanceId)}`);
  }
  {
    const t = base(); const c = chandra(t); c.tapped = true;
    applyEffects(t.game, t.P(0).playerId, comp('untap Chandra.', 'Chandra, Fire of Kaladesh // Chandra, Roaring Flame').effects, { sourceId: c.instanceId });
    check('a red spell untaps her', !find(t, c.instanceId).tapped);
  }
  {
    const t = base(); const c = chandra(t); const life = t.P(1).life, mine = t.P(0).life;
    const ult = comp('Chandra deals 6 damage to each opponent. Each player dealt damage this way gets an emblem with "At the beginning of your upkeep, this emblem deals 3 damage to you."', 'Chandra, Fire of Kaladesh // Chandra, Roaring Flame');
    applyEffects(t.game, t.P(0).playerId, ult.effects, { sourceId: c.instanceId });
    check('ultimate: 6 damage to the opponent only', t.P(1).life === life - 6 && t.P(0).life === mine);
    t.autoPass = true; t.end(0); answerAll(t);
    check("their upkeep: their emblem deals 3 to them", t.P(1).life === life - 9 && t.P(0).life === mine, `${t.P(1).life} ${t.P(0).life}`);
  }
}

section('Saving Grace');
{
  const t = base(); const me = t.P(0);
  const host = creature(t, 0, 'Host', 2, 20), other = creature(t, 0, 'Other', 2, 2), foe = creature(t, 1, 'Foe', 3, 3);
  const aura = mk(t, 0, 'battlefield', card('Saving Grace', 'Enchantment — Aura', '{1}{W}', 'Flash\nEnchant creature you control\nWhen this Aura enters, all damage that would be dealt this turn to you and permanents you control is dealt to enchanted creature instead.\nEnchanted creature gets +0/+3.'));
  aura.attachedTo = host.instanceId; t.edit({ kind: 'move', instanceId: foe.instanceId, to: 'battlefield' });
  check('+0/+3 applies', effectiveToughness(find(t, host.instanceId), definitionFor(t.game, host), t.game) === 23, String(effectiveToughness(find(t, host.instanceId), definitionFor(t.game, host), t.game)));
  applyEffects(t.game, me.playerId, comp('all damage that would be dealt this turn to you and permanents you control is dealt to enchanted creature instead.', 'Saving Grace').effects, { sourceId: aura.instanceId });
  const life = me.life;
  dealDamage(t, foe, me, 3); dealDamage(t, foe, other, 2); dealDamage(t, foe, host, 1); dealDamage(t, foe, foe, 1);
  check('all of it lands on the enchanted creature, once', me.life === life && !other.damageMarked && host.damageMarked === 6 && foe.damageMarked === 1, `${me.life} ${other.damageMarked} ${host.damageMarked}`);
}

section('Impulsive Maneuvers');
{
  const seen = new Set();
  for (let n = 0; n < 12 && seen.size < 2; n++) {
    const t = base(); t.autoPass = true;
    mk(t, 0, 'battlefield', card('Impulsive Maneuvers', 'Enchantment', '{2}{R}{R}', 'Whenever a creature attacks, flip a coin. If you win the flip, the next time that creature would deal combat damage this turn, it deals double that damage instead. If you lose the flip, the next time that creature would deal combat damage this turn, prevent that damage.'));
    const bear = creature(t, 0, 'Bear', 3, 3); const life = t.P(1).life;
    toCombat(t); attack(t, [bear]);
    const fx = (find(t, bear.instanceId).temporaryEffects || []).find(e => e.kind === 'b214A-next-combat');
    for (let k = 0; k < 6 && t.game.phase !== 'postcombat-main'; k++) { t.do(0, { type: 'next-phase' }); answerAll(t); }
    if (!fx) { check('a flip was made', false); break; }
    seen.add(fx.double);
    check(fx.double ? 'won: 6 damage' : 'lost: no damage', t.P(1).life === life - (fx.double ? 6 : 0), `${life} ${t.P(1).life}`);
  }
  check('both outcomes seen', seen.size === 2);
}

section('Depala');
{
  const t = base(); t.autoPass = true;
  const dep = mk(t, 0, 'battlefield', card('Depala, Pilot Exemplar', 'Legendary Creature — Dwarf Pilot', '{1}{R}{W}', "Other Dwarves you control get +1/+1.\nEach Vehicle you control gets +1/+1 as long as it's a creature.\nWhenever Depala becomes tapped, you may pay {X}. If you do, reveal the top X cards of your library, put all Dwarf and Vehicle cards from among them into your hand, then put the rest on the bottom of your library in a random order.", { p: '3', t: '3' }));
  const dwarf = creature(t, 0, 'Dwarf', 1, 1, '', 'Creature — Dwarf');
  check('other Dwarves get +1/+1', effectivePower(dwarf, definitionFor(t.game, dwarf), t.game) === 2 && effectivePower(dep, definitionFor(t.game, dep), t.game) === 3);
  const car = mk(t, 0, 'battlefield', SC('Cart', 'Artifact — Vehicle', 'Crew 1', { p: '2', t: '2' }));
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'animate', targetId: car.instanceId, addTypes: ['Creature'], expires: 'cleanup' }], {});
  check('a crewed Vehicle gets +1/+1', effectivePower(car, definitionFor(t.game, car), t.game) === 3, String(effectivePower(car, definitionFor(t.game, car), t.game)));
  const lib = t.P(0).deck.remainingLibrary;
  const put = scry => { const c = mk(t, 0, 'library', scry); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; };
  const c3 = put(SC('Plain Bear', 'Creature — Bear')), c2 = put(SC('Sky Cart', 'Artifact — Vehicle')), c1 = put(SC('Miner', 'Creature — Dwarf'));
  const r = comp('you may pay {X}. If you do, reveal the top X cards of your library, put all Dwarf and Vehicle cards from among them into your hand, then put the rest on the bottom of your library in a random order.', 'Depala, Pilot Exemplar');
  check('compiles with no look before paying', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'number', JSON.stringify(r.requirements));
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'b214A-depala' }], { sourceId: dep.instanceId, X: 3 });
  check('Dwarf and Vehicle to hand, the rest to the bottom', zoneOf(t, c1.instanceId) === 'hand' && zoneOf(t, c2.instanceId) === 'hand' && lib[lib.length - 1].instanceId === c3.instanceId);
  for (const plains of [1, 2, 3]) mk(t, 0, 'battlefield', SC('Wastes' + plains, 'Land', '{T}: Add {C}.'));
  const d2 = put(SC('Miner Two', 'Creature — Dwarf'));
  toCombat(t);
  attack(t, [dep], d => (d.kind === 'number' ? 1 : undefined));
  check('attacking taps her: pays {1} and takes the Dwarf', zoneOf(t, d2.instanceId) === 'hand', `${zoneOf(t, d2.instanceId)} ${t.game.log.slice(0, 6).map(e => e.text).join(' / ')}`);
}

done();
