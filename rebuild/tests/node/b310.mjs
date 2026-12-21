// Phase 14 batch 69 (agent C): Grassland Crusader, Wandering Mage, Disciple of Kangee, Kjeldoran Elite Guard, Heart Wolf, Matopi Golem, Stormscale Anarch,
// Fyndhorn Druid, Discordant Spirit, Mammoth Harness, Spitting Slug. Each wording is played through the real game and checked, with a negative case.   node tests/node/b310.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(310);
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { parseActivatedAbilities, validateBlock } from '../../src/engine/rules.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';

const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const power = (t, c) => effectivePower(c, withOverlay(c, def(t, c)), t.game);
const tough = (t, c) => effectiveToughness(c, withOverlay(c, def(t, c)), t.game);
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : open[0]?.id; };
/** Answer every question; `picks` maps a part of the question key (or a test on the question) to an answer. */
function settle(t, picks = [], seen = []) {
  for (let guard = 0; guard < 40; guard++) {
    flowSettle(t.game);
    t.passAll();
    const d = t.decision();
    if (!d) break;
    seen.push(d);
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : d.key.includes(k)));
    let v = hit ? hit[1] : undefined;
    if (typeof v === 'function') v = v(d);
    if (v === undefined) v = auto(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  return seen;
}
function setup(decks = ['simic', 'simic']) {
  const t = newGame(decks); t.keepAll();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mana || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.kw || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
/** A card with its own definition (so tests never rewrite a definition other cards share), put into `zone` of player `i`. */
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b310-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const g = t.give(i, definitionFor(t.game, t.P(i).deck.remainingLibrary[0]).name, zone);
  const c = [...t.P(i).deck.battlefield, ...t.P(i).deck.hand, ...t.P(i).deck.graveyard, ...t.P(i).deck.exile].find(x => x.instanceId === g.instanceId) || g;
  c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return c;
}
function cast(t, scry, picks = []) {
  const c = scry.instanceId ? scry : mk(t, 0, 'hand', scry);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (!r.ok) throw new Error(`${scry.name}: ${r.error}`);
  return settle(t, picks);
}
function activate(t, card, index = 0, picks = []) {
  const ab = parseActivatedAbilities(def(t, card)).filter(a => !a.manaAbility)[index];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: ab.id }, t.as(0));
  if (!r.ok) throw new Error(`activate: ${r.error}`);
  return settle(t, picks);
}
const T = (name, text = '', x = {}) => SC(name, x.type || 'Creature — Bear', text, x);
// What tools/rules-audit.mjs counts as a gap: triggers and activated abilities the game runs by itself are not gaps; "Static:" lines are the
// spell text, "Enchant creature" and the like (checked as spells / auras elsewhere), so they are not counted here.
const gaps = (name, type, text, kw = []) => {
  const d = scryfallToDefinition(T(name, text, { type, p: 1, t: 1, kw }));
  const def = /Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d;
  const rep = analyzeDefinitionSupport(def);
  const runs = new Set([...(rep.triggers || []).filter(x => x.fires !== false && !x.noAmount && effectRunsByItself(x.effect, def.name)).map(x => `Trigger: ${x.text}`),
    ...(rep.activated || []).filter(a => !a.noAmount && effectRunsByItself(a.ability?.effect, def.name)).map(a => `Activated: ${a.ability.text}`)]);
  return rep.unsupported.filter(x => !runs.has(x) && !x.startsWith('Static: '));
};
const supported = (name, type, text) => gaps(name, type, text).length === 0;
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const bfNames = (t, i) => t.P(i).deck.battlefield.map(c => definitionFor(t.game, c)?.name);
const gyNames = (t, i) => t.P(i).deck.graveyard.map(c => definitionFor(t.game, c)?.name);
const fire = (t, ev) => queueTriggers(t.game, ev);

const hand = (t, i) => t.P(i).deck.hand, lib = (t, i) => t.P(i).deck.remainingLibrary;
const where = (t, id) => { for (const p of t.game.players) for (const z of ['battlefield', 'graveyard', 'exile', 'hand', 'remainingLibrary']) if ((p.deck[z] || []).some(c => c.instanceId === id)) return z; return null; };
const give = (t, i, scry, zone = 'hand') => mk(t, i, zone, scry);
/** Put a fresh card on TOP of the library. Call it after every mk() of the test (mk takes the first library card): the cards are taken from the library's end. */
function putTop(t, i, scry) {
  const l = lib(t, i), c = l[l.length - 1 - (t.__putTop = (t.__putTop || 0) + 1)];
  const d = scryfallToDefinition(scry), id = `b310-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id }; c.definitionId = id;
  l.splice(l.indexOf(c), 1); l.unshift(c);
  return c;
}
const tgt = id => [d => /target/.test(d.key), id];
const offered = seen => seen.flatMap(d => (d.options || []).map(o => o.id));
const hasKw = (t, c, k) => cardHasKeyword(c, withOverlay(c, def(t, c)), k, t.game);

// ───────────────────────────────────────────── Grassland Crusader
section('Grassland Crusader: target Elf or Soldier creature gets +2/+2');
const GC = '{T}: Target Elf or Soldier creature gets +2/+2 until end of turn.';
{
  check('Grassland Crusader is fully automatic', supported('Grassland Crusader', 'Creature — Human Cleric Soldier', GC));
  const t = setup();
  const gc = mk(t, 0, 'battlefield', SC('Grassland Crusader', 'Creature — Human Cleric Soldier', GC, { p: 3, t: 3 }));
  const elf = mk(t, 0, 'battlefield', SC('Elf Scout', 'Creature — Elf Scout', '', { p: 1, t: 1 }));
  const bear = mk(t, 0, 'battlefield', SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const sol = mk(t, 1, 'battlefield', SC('Foe Soldier', 'Creature — Human Soldier', '', { p: 2, t: 2 }));
  const seen = activate(t, gc, 0, [tgt(elf.instanceId)]);
  check('an Elf gets +2/+2', power(t, elf) === 3 && tough(t, elf) === 3, `${power(t, elf)}/${tough(t, elf)}`);
  const o = offered(seen);
  check('the Elf, the Soldier itself and an opposing Soldier were offered', o.includes(elf.instanceId) && o.includes(gc.instanceId) && o.includes(sol.instanceId), JSON.stringify(o));
  check('a Bear was not offered', !o.includes(bear.instanceId));
  check('the Bear is unchanged', power(t, bear) === 2);
}

// ───────────────────────────────────────────── Wandering Mage
section('Wandering Mage ({U}): prevent the next 1 damage to target Cleric or Wizard');
const WM = '{W}, Pay 1 life: Prevent the next 2 damage that would be dealt to target creature this turn.\n{U}: Prevent the next 1 damage that would be dealt to target Cleric or Wizard creature this turn.\n{B}, Put a -1/-1 counter on a creature you control: Prevent the next 2 damage that would be dealt to target player or planeswalker this turn.';
{
  const t = setup();
  const wm = mk(t, 0, 'battlefield', SC('Wandering Mage', 'Creature — Human Cleric Wizard', WM, { p: 2, t: 2 }));
  const wiz = mk(t, 0, 'battlefield', SC('Apprentice', 'Creature — Human Wizard', '', { p: 1, t: 4 }));
  const bear = mk(t, 0, 'battlefield', SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 4 }));
  const seen = activate(t, wm, 1, [tgt(wiz.instanceId)]);
  const o = offered(seen);
  check('a Wizard is offered, a Bear is not', o.includes(wiz.instanceId) && !o.includes(bear.instanceId), JSON.stringify(o));
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'damage', amount: 3, bind: 'x', sourceName: 'Test' }], { sourceId: null, x: wiz.instanceId });
  check('3 damage to the Wizard: 1 prevented, 2 marked', Number(wiz.damageMarked || 0) === 2, `${wiz.damageMarked}`);
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'damage', amount: 3, bind: 'x', sourceName: 'Test' }], { sourceId: null, x: bear.instanceId });
  check('the Bear takes all 3', Number(bear.damageMarked || 0) === 3, `${bear.damageMarked}`);
}

// ───────────────────────────────────────────── Disciple of Kangee
section('Disciple of Kangee: target creature gains flying and becomes blue until end of turn');
const DK = '{U}, {T}: Target creature gains flying and becomes blue until end of turn.';
{
  check('Disciple of Kangee is fully automatic', supported('Disciple of Kangee', 'Creature — Human Wizard', DK));
  const t = setup();
  const dk = mk(t, 0, 'battlefield', SC('Disciple of Kangee', 'Creature — Human Wizard', DK, { p: 2, t: 2, colors: ['W'] }));
  const red = mk(t, 1, 'battlefield', SC('Red Bear', 'Creature — Bear', '', { p: 2, t: 2, colors: ['R'] }));
  const other = mk(t, 1, 'battlefield', SC('Other Bear', 'Creature — Bear', '', { p: 2, t: 2, colors: ['R'] }));
  activate(t, dk, 0, [tgt(red.instanceId)]);
  check('the target has flying', hasKw(t, red, 'flying'));
  const cols = c => (withOverlay(c, def(t, c)).colors || []).join('');
  check('and is blue only', cols(red) === 'U', cols(red));
  check('another creature is untouched', !hasKw(t, other, 'flying') && cols(other) === 'R', cols(other));
}


// ───────────────────────────────────────────── Kjeldoran Elite Guard / Heart Wolf
section('Kjeldoran Elite Guard / Heart Wolf: when that creature leaves the battlefield this turn, sacrifice this creature');
const KEG = '{T}: Target creature gets +2/+2 until end of turn. When that creature leaves the battlefield this turn, sacrifice this creature. Activate only during combat.';
const HW = 'First strike\n{T}: Target Dwarf creature gets +2/+0 and gains first strike until end of turn. When that creature leaves the battlefield this turn, sacrifice this creature. Activate only during combat.';
const toCombat = t => { t.game.phase = 'declare-blockers'; };
{
  check('Kjeldoran Elite Guard is fully automatic', supported('Kjeldoran Elite Guard', 'Creature — Human Soldier', KEG));
  check('Heart Wolf is fully automatic', supported('Heart Wolf', 'Creature — Wolf', HW));
  const t = setup();
  const g = mk(t, 0, 'battlefield', SC('Kjeldoran Elite Guard', 'Creature — Human Soldier', KEG, { p: 2, t: 2 }));
  const bear = mk(t, 0, 'battlefield', SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  let err = null; try { activate(t, g, 0, [tgt(bear.instanceId)]); } catch (e) { err = e; }
  check('outside combat the ability cannot be activated', !!err && !g.tapped && power(t, bear) === 2, String(err));
}
for (const leaves of [true, false]) {
  const t = setup();
  const g = mk(t, 0, 'battlefield', SC('Kjeldoran Elite Guard', 'Creature — Human Soldier', KEG, { p: 2, t: 2 }));
  const bear = mk(t, 0, 'battlefield', SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  toCombat(t);
  activate(t, g, 0, [tgt(bear.instanceId)]);
  check(`(${leaves ? 'target leaves' : 'target stays'}) the target is 4/4`, power(t, bear) === 4 && tough(t, bear) === 4, `${power(t, bear)}/${tough(t, bear)}`);
  if (leaves) {
    moveCard(t.game, bear.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e), moveReason: 'destroy' }); settle(t);
    check('the target left: the Guard was sacrificed', where(t, g.instanceId) === 'graveyard', where(t, g.instanceId));
  } else {
    settle(t);
    check('the target stayed: the Guard is still here', where(t, g.instanceId) === 'battlefield', where(t, g.instanceId));
  }
}
{ // a creature OTHER than the target leaving does nothing; a target that leaves on a later turn does nothing
  const t = setup();
  const g = mk(t, 0, 'battlefield', SC('Kjeldoran Elite Guard', 'Creature — Human Soldier', KEG, { p: 2, t: 2 }));
  const bear = mk(t, 0, 'battlefield', SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const other = mk(t, 0, 'battlefield', SC('Other Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  toCombat(t);
  activate(t, g, 0, [tgt(bear.instanceId)]);
  moveCard(t.game, other.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e), moveReason: 'destroy' }); settle(t);
  check('another creature leaving: the Guard stays', where(t, g.instanceId) === 'battlefield');
  t.game.turnNumber += 1;
  moveCard(t.game, bear.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e), moveReason: 'destroy' }); settle(t);
  check('the target leaving in a later turn: the Guard stays', where(t, g.instanceId) === 'battlefield', where(t, g.instanceId));
}
{ // Heart Wolf: only a Dwarf is a target
  const t = setup();
  const hw = mk(t, 0, 'battlefield', SC('Heart Wolf', 'Creature — Wolf', HW, { p: 2, t: 2, kw: ['First strike'] }));
  const dwarf = mk(t, 0, 'battlefield', SC('Cave Dwarf', 'Creature — Dwarf', '', { p: 1, t: 1 }));
  const bear = mk(t, 0, 'battlefield', SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  toCombat(t);
  const seen = activate(t, hw, 0, [tgt(dwarf.instanceId)]);
  const o = offered(seen);
  check('the Dwarf is offered, the Bear is not', o.includes(dwarf.instanceId) && !o.includes(bear.instanceId), JSON.stringify(o));
  check('the Dwarf gets +2/+0 and first strike', power(t, dwarf) === 3 && tough(t, dwarf) === 1 && hasKw(t, dwarf, 'first strike'), `${power(t, dwarf)}/${tough(t, dwarf)}`);
  moveCard(t.game, dwarf.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e), moveReason: 'destroy' }); settle(t);
  check('the Dwarf left: Heart Wolf was sacrificed', where(t, hw.instanceId) === 'graveyard', where(t, hw.instanceId));
}

// ───────────────────────────────────────────── Matopi Golem
section('Matopi Golem: regenerate; when it regenerates this way, put a -1/-1 counter on it');
const MG = '{1}: Regenerate this creature. When it regenerates this way, put a -1/-1 counter on it.';
const kill = (t, c) => { applyEffects(t.game, t.P(0).playerId, [{ kind: 'destroy', bind: 'x' }], { sourceId: null, x: c.instanceId, onEvent: e => queueTriggers(t.game, e) }); settle(t); };
{
  check('Matopi Golem is fully automatic', supported('Matopi Golem', 'Artifact Creature — Golem', MG));
  const t = setup();
  const g = mk(t, 0, 'battlefield', SC('Matopi Golem', 'Artifact Creature — Golem', MG, { p: 3, t: 3 }));
  activate(t, g, 0);
  check('nothing happens until it would be destroyed: no counter yet', !g.counters?.['-1/-1']);
  kill(t, g);
  check('destroyed: it regenerated (still here, tapped)', where(t, g.instanceId) === 'battlefield' && !!g.tapped, where(t, g.instanceId));
  check('and has one -1/-1 counter', g.counters?.['-1/-1'] === 1, JSON.stringify(g.counters));
  kill(t, g);
  check('the shield is used up: the second destroy kills it', where(t, g.instanceId) === 'graveyard', where(t, g.instanceId));
}
{ // no shield: a plain destroy; activated twice: two shields, two counters
  const t = setup();
  const g = mk(t, 0, 'battlefield', SC('Matopi Golem', 'Artifact Creature — Golem', MG, { p: 3, t: 3 }));
  kill(t, g);
  check('without the ability used it just dies, with no counter', where(t, g.instanceId) === 'graveyard' && !g.counters?.['-1/-1']);
}

// ───────────────────────────────────────────── Stormscale Anarch
section('Stormscale Anarch: discard at random; 2 damage, 4 if the discarded card was multicolored');
const SA = '{2}{R}, Discard a card at random: This creature deals 2 damage to any target. If the discarded card was multicolored, this creature deals 4 damage instead.';
for (const [label, colors, dmg] of [['a multicolored card', ['R', 'G'], 4], ['a mono-coloured card', ['R'], 2], ['a colourless card', [], 2]]) {
  const t = newGame(['red', 'simic']); t.keepAll(); t.give(0, 'Sol Ring', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  const sa = mk(t, 0, 'battlefield', SC('Stormscale Anarch', 'Creature — Lizard Shaman', SA, { p: 3, t: 3, colors: ['R'] }));
  t.give(0, 'Mountain', 'battlefield');
  for (const c of hand(t, 0).splice(0)) { c.zone = 'library'; lib(t, 0).push(c); }
  give(t, 0, SC('Discard Me', 'Creature — Bear', '', { p: 1, t: 1, colors, mana: colors.map(x => `{${x}}`).join('') }));
  const life = t.P(1).life;
  activate(t, sa, 0, [tgt(t.P(1).playerId)]);
  check(`${label}: ${dmg} damage to the target`, t.P(1).life === life - dmg, `${life} -> ${t.P(1).life}`);
  check(`${label}: the card was discarded`, hand(t, 0).length === 0);
}
{ check('Stormscale Anarch is fully automatic', supported('Stormscale Anarch', 'Creature — Lizard Shaman', SA)); }


// ───────────────────────────────────────────── Fyndhorn Druid
section('Fyndhorn Druid: when it dies, if it was blocked this turn, you gain 4 life');
const FD = 'When this creature dies, if it was blocked this turn, you gain 4 life.';
{
  check('Fyndhorn Druid is fully automatic', supported('Fyndhorn Druid', 'Creature — Elf Druid', FD));
  for (const blocked of [true, false]) {
    const t = setup();
    const fd = mk(t, 0, 'battlefield', SC('Fyndhorn Druid', 'Creature — Elf Druid', FD, { p: 1, t: 1 }));
    const wall = mk(t, 1, 'battlefield', SC('Big Bear', 'Creature — Bear', '', { p: 3, t: 3 }));
    const life = t.P(0).life;
    t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); settle(t);
    const a = t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: fd.instanceId, defenderId: t.P(1).playerId }] }, t.as(0)); if (!a.ok) throw new Error(a.error);
    settle(t);
    if (blocked) t.ctl.dispatch({ type: 'block', assignments: [{ attackerId: fd.instanceId, blockerId: wall.instanceId }] }, t.as(1));
    settle(t);
    if (!blocked) { check('unblocked: it dealt damage and lives', where(t, fd.instanceId) === 'battlefield'); moveCard(t.game, fd.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e), moveReason: 'destroy' }); settle(t); }
    check(`${blocked ? 'blocked' : 'unblocked'}: it died`, where(t, fd.instanceId) === 'graveyard', where(t, fd.instanceId));
    check(`${blocked ? 'blocked: I gained 4 life' : 'unblocked: no life gained'}`, t.P(0).life === life + (blocked ? 4 : 0), `${life} -> ${t.P(0).life}`);
  }
  { // it died in the main phase of a turn in which it was never blocked
    const t = setup();
    const fd = mk(t, 0, 'battlefield', SC('Fyndhorn Druid', 'Creature — Elf Druid', FD, { p: 1, t: 1 }));
    const life = t.P(0).life;
    moveCard(t.game, fd.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e), moveReason: 'destroy' }); settle(t);
    check('never blocked: no life', t.P(0).life === life, `${life} -> ${t.P(0).life}`);
  }
}

// ───────────────────────────────────────────── Discordant Spirit
section("Discordant Spirit: at each end step on an opponent's turn, a +1/+1 counter for each 1 damage dealt to you this turn");
const DS = "At the beginning of each end step, if it's an opponent's turn, put a +1/+1 counter on this creature for each 1 damage dealt to you this turn.\nAt the beginning of your end step, remove all +1/+1 counters from this creature.";
{
  check('Discordant Spirit is fully automatic', supported('Discordant Spirit', 'Creature — Spirit', DS));
  const hurt = (t, who, n) => applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: n, bind: 'x', sourceName: 'Test' }], { sourceId: null, x: t.P(who).playerId, onEvent: e => queueTriggers(t.game, e) });
  const endStep = (t, who) => { queueTriggers(t.game, { type: 'end-step', playerId: t.P(who).playerId }); settle(t); };
  const counters = c => Number(c.counters?.['+1/+1'] || 0);
  { // damage to me (3 + 2), then the opponent's end step
    const t = setup();
    const ds = mk(t, 0, 'battlefield', SC('Discordant Spirit', 'Creature — Spirit', DS, { p: 2, t: 2 }));
    t.game.activePlayerId = t.P(1).playerId;
    hurt(t, 0, 3); hurt(t, 0, 2);
    endStep(t, 1);
    check('5 damage dealt to me: five +1/+1 counters', counters(ds) === 5, JSON.stringify(ds.counters));
  }
  { // damage to the OPPONENT does not count
    const t = setup();
    const ds = mk(t, 0, 'battlefield', SC('Discordant Spirit', 'Creature — Spirit', DS, { p: 2, t: 2 }));
    t.game.activePlayerId = t.P(1).playerId;
    hurt(t, 1, 4);
    endStep(t, 1);
    check('damage dealt to the opponent: no counters', counters(ds) === 0, JSON.stringify(ds.counters));
  }
  { // my own turn's end step: the first ability does nothing, the second removes the counters
    const t = setup();
    const ds = mk(t, 0, 'battlefield', SC('Discordant Spirit', 'Creature — Spirit', DS, { p: 2, t: 2 }));
    ds.counters = { '+1/+1': 2 };
    hurt(t, 0, 3);
    t.game.activePlayerId = t.P(0).playerId;
    endStep(t, 0);
    check("on my own turn: no counters added and the old ones are removed", counters(ds) === 0, JSON.stringify(ds.counters));
  }
  { // damage from an earlier turn is not counted
    const t = setup();
    const ds = mk(t, 0, 'battlefield', SC('Discordant Spirit', 'Creature — Spirit', DS, { p: 2, t: 2 }));
    hurt(t, 0, 3);
    t.game.turnNumber += 1; t.game.activePlayerId = t.P(1).playerId;
    endStep(t, 1);
    check('damage dealt in an earlier turn: no counters', counters(ds) === 0, JSON.stringify(ds.counters));
  }
}

// ───────────────────────────────────────────── Mammoth Harness
section('Mammoth Harness: whenever enchanted creature blocks or becomes blocked by a creature, the other creature gains first strike');
const MH = 'Enchant creature\nEnchanted creature loses flying.\nWhenever enchanted creature blocks or becomes blocked by a creature, the other creature gains first strike until end of turn.';
{
  check('Mammoth Harness is fully automatic', supported('Mammoth Harness', 'Enchantment — Aura', MH));
  for (const mode of ['enchanted blocks', 'enchanted is blocked', 'unrelated block']) {
    const t = setup();
    const mine = mk(t, 0, 'battlefield', SC('Host', 'Creature — Bear', '', { p: 2, t: 2 }));
    const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 }));
    const x = mk(t, 1, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 2, t: 2 }));
    const aura = mk(t, 0, 'battlefield', SC('Mammoth Harness', 'Enchantment — Aura', MH)); aura.attachedTo = mine.instanceId;
    if (mode === 'enchanted blocks') fire(t, { type: 'blocks', blockerId: mine.instanceId, attackerId: foe.instanceId, sourceId: mine.instanceId, controllerId: t.P(0).playerId });
    else if (mode === 'enchanted is blocked') fire(t, { type: 'blocks', blockerId: foe.instanceId, attackerId: mine.instanceId, sourceId: foe.instanceId, controllerId: t.P(1).playerId });
    else fire(t, { type: 'blocks', blockerId: foe.instanceId, attackerId: x.instanceId, sourceId: foe.instanceId, controllerId: t.P(1).playerId });
    settle(t);
    check(`${mode}: the other creature (the foe) ${mode === 'unrelated block' ? 'does not gain' : 'gains'} first strike`, hasKw(t, foe, 'first strike') === (mode !== 'unrelated block'));
    check(`${mode}: the enchanted creature does not gain it`, !hasKw(t, mine, 'first strike'));
    check(`${mode}: the bystander does not gain it`, !hasKw(t, x, 'first strike'));
  }
}

{ // the static half: "Enchanted creature loses flying."
  const t = setup();
  const bird = mk(t, 0, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: 2, t: 2, kw: ['Flying'] }));
  const bird2 = mk(t, 0, 'battlefield', SC('Other Bird', 'Creature — Bird', 'Flying', { p: 2, t: 2, kw: ['Flying'] }));
  check('before the Aura: a Bird flies', hasKw(t, bird, 'flying'));
  const aura = mk(t, 0, 'battlefield', SC('Mammoth Harness', 'Enchantment — Aura', MH)); aura.attachedTo = bird.instanceId;
  check('with Mammoth Harness the enchanted Bird loses flying', !hasKw(t, bird, 'flying'));
  check('another Bird still flies', hasKw(t, bird2, 'flying'));
  aura.attachedTo = null;
  check('the Aura gone: it flies again', hasKw(t, bird, 'flying'));
}

// ───────────────────────────────────────────── Spitting Slug
section('Spitting Slug: pay {1}{G} for first strike itself; otherwise each creature blocking or blocked by it gains first strike');
const SS = 'Whenever this creature blocks or becomes blocked, you may pay {1}{G}. If you do, this creature gains first strike until end of turn. Otherwise, each creature blocking or blocked by this creature gains first strike until end of turn.';
{
  check('Spitting Slug is fully automatic', supported('Spitting Slug', 'Creature — Slug', SS));
  for (const [pay, slugBlocks] of [[true, true], [false, true], [true, false], [false, false]]) {
    const t = setup();
    const slug = mk(t, 0, 'battlefield', SC('Spitting Slug', 'Creature — Slug', SS, { p: 2, t: 2 }));
    const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 }));
    const foe2 = mk(t, 1, 'battlefield', SC('Second Foe', 'Creature — Bear', '', { p: 2, t: 2 }));
    const att = slugBlocks ? foe : slug, blk = slugBlocks ? slug : foe;
    t.game.combatState = { attackers: [{ instanceId: att.instanceId, playerId: att.instanceId === slug.instanceId ? t.P(0).playerId : t.P(1).playerId, defenderId: att.instanceId === slug.instanceId ? t.P(1).playerId : t.P(0).playerId }], blocks: { [slugBlocks ? t.P(0).playerId : t.P(1).playerId]: { confirmed: true, assignments: [{ attackerId: att.instanceId, blockerId: blk.instanceId }] } } };
    fire(t, { type: 'blocks', blockerId: blk.instanceId, attackerId: att.instanceId, sourceId: blk.instanceId, controllerId: slugBlocks ? t.P(0).playerId : t.P(1).playerId });
    const seen = settle(t, [['may-pay', pay ? 'pay' : 'no']]);
    const lands = t.P(0).deck.battlefield.filter(c => c.tapped && /Land/.test(def(t, c).typeLine || '')).length;
    const label = `(${slugBlocks ? 'Slug blocks' : 'Slug is blocked'}, ${pay ? 'paid' : 'declined'})`;
    check(`${label}: the Slug ${pay ? 'gains' : 'does not gain'} first strike`, hasKw(t, slug, 'first strike') === pay, JSON.stringify(seen.map(d => d.key)));
    check(`${label}: the other creature ${pay ? 'does not gain' : 'gains'} first strike`, hasKw(t, foe, 'first strike') === !pay);
    check(`${label}: a creature not in the combat never gains it`, !hasKw(t, foe2, 'first strike'));
    check(`${label}: two lands tapped only when paid`, lands === (pay ? 2 : 0), `${lands}`);
  }
}


// ───────────────────────────────────────────── Righteous Indignation
section('Righteous Indignation: whenever a creature blocks a black or red creature, the blocking creature gets +1/+1');
const RI = 'Whenever a creature blocks a black or red creature, the blocking creature gets +1/+1 until end of turn.';
{
  check('Righteous Indignation is fully automatic', supported('Righteous Indignation', 'Enchantment', RI));
  for (const [colors, hit] of [[['B'], true], [['R'], true], [['G', 'B'], true], [['G'], false], [['W'], false], [[], false]]) {
    for (const mineBlocks of [true, false]) {
      const t = setup();
      mk(t, 0, 'battlefield', SC('Righteous Indignation', 'Enchantment', RI));
      const att = mk(t, mineBlocks ? 1 : 0, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2, colors }));
      const blk = mk(t, mineBlocks ? 0 : 1, 'battlefield', SC('Blocker', 'Creature — Bear', '', { p: 2, t: 2 }));
      fire(t, { type: 'blocks', blockerId: blk.instanceId, attackerId: att.instanceId, sourceId: blk.instanceId, controllerId: t.P(mineBlocks ? 0 : 1).playerId });
      settle(t);
      check(`${colors.join('') || 'colourless'} attacker, ${mineBlocks ? 'my' : "the opponent's"} blocker: blocker ${hit ? 'gets +1/+1' : 'unchanged'}`, power(t, blk) === (hit ? 3 : 2) && tough(t, blk) === (hit ? 3 : 2), `${power(t, blk)}/${tough(t, blk)}`);
      check('the attacker is never pumped', power(t, att) === 2);
    }
  }
}


// ───────────────────────────────────────────── Defiling Tears
section('Defiling Tears: until end of turn, target creature becomes black, gets +1/-1 and gains "{B}: Regenerate this creature."');
const DT = 'Until end of turn, target creature becomes black, gets +1/-1, and gains "{B}: Regenerate this creature."';
{
  check('Defiling Tears is fully automatic', supported('Defiling Tears', 'Instant', DT));
  const t = setup();
  const red = mk(t, 1, 'battlefield', SC('Red Bear', 'Creature — Bear', '', { p: 2, t: 3, colors: ['R'] }));
  const other = mk(t, 1, 'battlefield', SC('Other Bear', 'Creature — Bear', '', { p: 2, t: 3, colors: ['R'] }));
  const r = comp(DT, 'Defiling Tears');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: red.instanceId });
  const d = withOverlay(red, def(t, red));
  check('the target is black only', (d.colors || []).join('') === 'B', JSON.stringify(d.colors));
  check('it is 3/2', power(t, red) === 3 && tough(t, red) === 2, `${power(t, red)}/${tough(t, red)}`);
  check('it has the regenerate ability', /\{B\}: Regenerate this creature/.test(d.oracleText || ''), d.oracleText);
  const od = withOverlay(other, def(t, other));
  check('another creature is untouched', (od.colors || []).join('') === 'R' && power(t, other) === 2 && !/Regenerate/.test(od.oracleText || ''));
}


// ───────────────────────────────────────────── Brine Hag
section('Brine Hag: when it dies, each creature that dealt damage to it this turn has base power and toughness 0/2');
const BH = 'When this creature dies, the base power and toughness of each creature that dealt damage to it this turn become 0/2. (This effect lasts indefinitely.)';
{
  check('Brine Hag is fully automatic', supported('Brine Hag', 'Creature — Zombie Hag', BH));
  const dmg = (t, from, to, n) => applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: n, bind: 'x', sourceName: 'Test' }], { sourceId: from.instanceId, x: to.instanceId, onEvent: e => queueTriggers(t.game, e) });
  for (const earlier of [false, true]) {
    const t = setup();
    const hag = mk(t, 0, 'battlefield', SC('Brine Hag', 'Creature — Zombie Hag', BH, { p: 2, t: 2 }));
    const a = mk(t, 1, 'battlefield', SC('Bear A', 'Creature — Bear', '', { p: 5, t: 5 })), b = mk(t, 1, 'battlefield', SC('Bear B', 'Creature — Bear', '', { p: 4, t: 4 }));
    dmg(t, a, hag, 1);
    if (earlier) t.game.turnNumber += 1;
    dmg(t, b, hag, 1);
    if (earlier) { t.game.turnNumber += 0; }
    settle(t);
    check(`${earlier ? '(A hit it an earlier turn) ' : ''}the Hag died`, where(t, hag.instanceId) === 'graveyard', where(t, hag.instanceId));
    check(`${earlier ? 'A (earlier turn) is unchanged' : 'A (dealt damage) is now 0/2'}`, earlier ? power(t, a) === 5 : power(t, a) === 0 && tough(t, a) === 2, `${power(t, a)}/${tough(t, a)}`);
    check('B (dealt the killing damage) is now 0/2', power(t, b) === 0 && tough(t, b) === 2, `${power(t, b)}/${tough(t, b)}`);
  }
  { // a +1/+1 counter still adds on top of the new base
    const t = setup();
    const hag = mk(t, 0, 'battlefield', SC('Brine Hag', 'Creature — Zombie Hag', BH, { p: 2, t: 2 }));
    const a = mk(t, 1, 'battlefield', SC('Bear A', 'Creature — Bear', '', { p: 5, t: 5 })), c = mk(t, 1, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 3, t: 3 }));
    a.counters = { '+1/+1': 1 };
    dmg(t, a, hag, 2); settle(t);
    check('base 0/2 plus a +1/+1 counter is 1/3', power(t, a) === 1 && tough(t, a) === 3, `${power(t, a)}/${tough(t, a)}`);
    check('a creature that never damaged it is untouched', power(t, c) === 3);
  }
}


// ───────────────────────────────────────────── Stonewise Fortifier
section('Stonewise Fortifier: prevent all damage that would be dealt to this creature by target creature this turn');
const SF = '{4}{W}: Prevent all damage that would be dealt to this creature by target creature this turn.';
{
  check('Stonewise Fortifier is fully automatic', supported('Stonewise Fortifier', 'Creature — Giant Cleric', SF));
  const t = newGame(['white', 'simic']); t.keepAll(); t.give(0, 'Sol Ring', 'battlefield'); t.give(0, 'Mind Stone', 'battlefield'); t.give(0, 'Plains', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  const sf = mk(t, 0, 'battlefield', SC('Stonewise Fortifier', 'Creature — Giant Cleric', SF, { p: 2, t: 6 }));
  const a = mk(t, 1, 'battlefield', SC('Bear A', 'Creature — Bear', '', { p: 3, t: 3 })), b = mk(t, 1, 'battlefield', SC('Bear B', 'Creature — Bear', '', { p: 3, t: 3 }));
  const dmg = (from, n) => applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: n, bind: 'x', sourceName: 'Test' }], { sourceId: from.instanceId, x: sf.instanceId });
  activate(t, sf, 0, [tgt(a.instanceId)]);
  dmg(a, 3);
  check('damage from the chosen creature is prevented', Number(sf.damageMarked || 0) === 0, `${sf.damageMarked}`);
  dmg(b, 2);
  check('damage from another creature is not', Number(sf.damageMarked || 0) === 2, `${sf.damageMarked}`);
  dmg(a, 4);
  check('the chosen creature stays prevented (all damage, not just the next)', Number(sf.damageMarked || 0) === 2, `${sf.damageMarked}`);
}

done();
