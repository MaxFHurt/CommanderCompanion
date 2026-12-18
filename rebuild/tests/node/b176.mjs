// Phase 14 batch 25 (agent A): popular by-hand cards. Each wording is played through the real engine.   node tests/node/b176.mjs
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
import { triggerBindings } from '../../src/game/ops.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { pruneWhileTapped } from '../../src/engine/combat.js';
import { validateBlock } from '../../src/engine/rules.js';
import { powerBlockedB116A } from '../../src/engine/effects-b116A.js';
const PID = t => t.P(0).playerId;
const bf = (t, i) => t.P(i).deck.battlefield;
const pw = (t, c) => effectivePower(c, withOverlay(c, t.game.cardDefinitions[c.definitionId]), t.game);

section('Rootha: greatest mana value among instant and sorcery spells cast this turn');
{
  const txt = "if you've cast an instant or sorcery spell this turn, create an X/X blue and red Elemental creature token with flying and haste, where X is the greatest mana value among instant and sorcery spells you've cast this turn.";
  const r = comp(txt, 'Rootha, Mastering the Moment'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const n0 = bf(t, 0).length;
  t.P(0).counters = t.P(0).counters || {}; t.P(0).counters.castThisTurn = [{ typeLine: 'Creature — Bear', colors: [], manaValue: 6 }];
  applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  check('only a creature spell cast: no token', bf(t, 0).length === n0);
  t.P(0).counters.castThisTurn = [{ typeLine: 'Creature — Bear', colors: [], manaValue: 6 }, { typeLine: 'Instant', colors: ['U'], manaValue: 2 }, { typeLine: 'Sorcery', colors: ['R'], manaValue: 4 }];
  applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  const tok = bf(t, 0).find(c => c.token);
  check('instant 2 and sorcery 4 (creature 6 ignored): one 4/4 token', bf(t, 0).length === n0 + 1 && tok && pw(t, tok) === 4, `${bf(t, 0).length - n0} ${tok && pw(t, tok)}`);
}

section('Let the Galaxy Burn: X plus 2 to each creature that did not enter this turn');
{
  const r = comp("Let the Galaxy Burn deals X plus 2 damage to each creature that didn't enter this turn.", 'Let the Galaxy Burn'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); t.game.turnNumber = 5;
  const old = mk(t, 0, 'battlefield', SC('Old Bear', 'Creature — Bear', '', { p: 2, t: 5 })), fresh = mk(t, 1, 'battlefield', SC('New Bear', 'Creature — Bear', '', { p: 2, t: 5 }));
  old.enteredTurn = 3; fresh.enteredTurn = 5;
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, X: 1 });
  check('X=1: the old creature takes 3, the one that entered this turn takes none', Number(old.damageMarked || 0) === 3 && Number(fresh.damageMarked || 0) === 0, `${old.damageMarked} ${fresh.damageMarked}`);
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, X: 0 });
  check('X=0: 2 more damage (5 total, so it dies)', !bf(t, 0).includes(old) || Number(old.damageMarked || 0) >= 5, `${old.damageMarked}`);
}

section("Karametra's Blessing: the extra keywords only for an enchanted or enchantment creature");
{
  const txt = "Target creature gets +2/+2 until end of turn. If it's an enchanted creature or enchantment creature, it also gains hexproof and indestructible until end of turn.";
  const r = comp(txt, "Karametra's Blessing"); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const kw = (t, c, k) => hasKeyword(c, t.game.cardDefinitions[c.definitionId], k, t.game);
  { const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: c.instanceId });
    check('plain creature: +2/+2 only', pw(t, c) === 4 && !kw(t, c, 'hexproof') && !kw(t, c, 'indestructible')); }
  { const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), a = mk(t, 1, 'battlefield', SC('Pacifism', 'Enchantment — Aura'));
    a.attachedTo = c.instanceId;
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: c.instanceId });
    check('enchanted creature (any controller\'s Aura): hexproof and indestructible too', pw(t, c) === 4 && kw(t, c, 'hexproof') && kw(t, c, 'indestructible')); }
  { const t = base(); const c = mk(t, 0, 'battlefield', SC('Nyx Bear', 'Enchantment Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: c.instanceId });
    check('enchantment creature: hexproof and indestructible too', kw(t, c, 'hexproof') && kw(t, c, 'indestructible')); }
  { const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), q = mk(t, 0, 'battlefield', SC('Rod', 'Artifact — Equipment'));
    q.attachedTo = c.instanceId;
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: c.instanceId });
    check('an Equipment is not an Aura: no keywords', !kw(t, c, 'hexproof')); }
}

section("Phytotitan: back tapped at its OWNER's next upkeep");
{
  const r = comp("Return it to the battlefield tapped under its owner's control at the beginning of their next upkeep.", 'Phytotitan'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); t.game.turnNumber = 4;
  const g = mk(t, 0, 'graveyard', SC('Phytotitan', 'Creature — Plant Elemental', '', { p: 7, t: 7 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: g.instanceId, eventCard: g.instanceId });
  check('a delayed trigger is left, the card stays in the graveyard', (t.game.delayedTriggers || []).length === 1 && t.P(0).deck.graveyard.includes(g));
  check('not at this turn\'s upkeep', queueTriggers(t.game, { type: 'upkeep', playerId: PID(t) }).length === 0);
  check('not at the opponent\'s upkeep', queueTriggers(t.game, { type: 'upkeep', playerId: t.P(1).playerId }).length === 0);
  t.game.turnNumber = 6;
  const rows = queueTriggers(t.game, { type: 'upkeep', playerId: PID(t) });
  check('its owner\'s next upkeep fires it', rows.length === 1, String(rows.length));
  if (rows[0]) applyEffects(t.game, rows[0].controllerId, rows[0].compiled.effects, { sourceId: null });
  check('it is back on the battlefield, tapped', bf(t, 0).includes(g) && !!g.tapped);
}
{ // stolen and killed: it goes back for the OWNER, at the owner's upkeep
  const r = comp("Return it to the battlefield tapped under its owner's control at the beginning of their next upkeep.", 'Phytotitan');
  const t = base(); t.game.turnNumber = 4;
  const g = mk(t, 0, 'graveyard', SC('Phytotitan', 'Creature — Plant Elemental', '', { p: 7, t: 7 }));
  applyEffects(t.game, t.P(1).playerId, r.effects, { sourceId: g.instanceId, eventCard: g.instanceId });
  t.game.turnNumber = 5;
  check('the thief\'s upkeep does not fire it', queueTriggers(t.game, { type: 'upkeep', playerId: t.P(1).playerId }).length === 0);
  const rows = queueTriggers(t.game, { type: 'upkeep', playerId: PID(t) });
  check('the owner\'s upkeep does', rows.length === 1, String(rows.length));
}

section('Slurrk: only if the creature that died had a +1/+1 counter');
{
  const txt = "if it had a +1/+1 counter on it, put a +1/+1 counter on each creature you control that has a +1/+1 counter on it.";
  const r = comp(txt, 'Slurrk, All-Ingesting'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  for (const [had, label] of [[true, 'had a counter'], [false, 'had none']]) {
    const t = base();
    const dead = mk(t, 0, 'graveyard', SC('Dead', 'Creature — Ooze', '', { p: 1, t: 1 }));
    const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 })), o = mk(t, 1, 'battlefield', SC('O', 'Creature — Bear', '', { p: 1, t: 1 }));
    a.counters = { '+1/+1': 1 }; o.counters = { '+1/+1': 1 };
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, eventCard: dead.instanceId, eventCounters: had ? { '+1/+1': 2 } : {} });
    const n = c => Number(c.counters?.['+1/+1'] || 0);
    if (had) check(`${label}: my creature with a counter gets one more, mine without and the opponent's do not`, n(a) === 2 && n(b) === 0 && n(o) === 1, `${n(a)} ${n(b)} ${n(o)}`);
    else check(`${label}: nothing changes`, n(a) === 1 && n(b) === 0 && n(o) === 1, `${n(a)} ${n(b)} ${n(o)}`);
  }
  // end to end: the engine's own death event
  const t = base();
  const s = mk(t, 0, 'battlefield', SC('Slurrk, All-Ingesting', 'Legendary Creature — Ooze', 'Whenever Slurrk or another creature you control dies, if it had a +1/+1 counter on it, put a +1/+1 counter on each creature you control that has a +1/+1 counter on it.', { p: 3, t: 3 }));
  const v = mk(t, 0, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 1, t: 1 }));
  s.counters = { '+1/+1': 1 }; v.counters = { '+1/+1': 1 };
  const rows = [];
  moveCard(t.game, v.instanceId, 'graveyard', { onEvent: e => rows.push(...queueTriggers(t.game, e)) });
  check('Slurrk triggers when a creature with a counter dies', rows.length === 1, String(rows.length));
  if (rows[0]) { applyEffects(t.game, rows[0].controllerId, rows[0].compiled.effects, { ...triggerBindings(t.game, rows[0]), sourceId: s.instanceId }); check('and Slurrk gets the counter', Number(s.counters['+1/+1']) === 2, JSON.stringify(s.counters)); }
}

section("Denry Klin: the creature that entered gets the same counters");
{
  const txt = "if Denry Klin has counters on it, put the same number of each kind of counter on that creature.";
  const r = comp(txt, 'Denry Klin, Editor in Chief'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const wrong = comp(txt, 'Other Card'); check('another card\'s name is not read', !wrong.supported);
  const t = base(); const d = mk(t, 0, 'battlefield', SC('Denry Klin, Editor in Chief', 'Legendary Creature — Cat Advisor', '', { p: 2, t: 2 })), n = mk(t, 0, 'battlefield', SC('Newcomer', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: d.instanceId, eventCard: n.instanceId });
  check('no counters on Denry: nothing is copied', !Object.values(n.counters || {}).some(x => x > 0));
  d.counters = { '+1/+1': 2, 'first strike': 1 };
  applyEffects(t.game, PID(t), r.effects, { sourceId: d.instanceId, eventCard: n.instanceId });
  check('Denry has a +1/+1 counter ×2 and a first strike counter: the same go on the new creature', n.counters?.['+1/+1'] === 2 && n.counters?.['first strike'] === 1 && d.counters['+1/+1'] === 2, JSON.stringify(n.counters));
}

section('Warbriar Blessing / Cartouche / Novel Nunchaku: the attached creature fights');
{
  const r = comp("Enchanted creature fights up to one target creature you don't control.", 'Warbriar Blessing'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  check('the target is optional ("up to one")', r.requirements.length === 1 && r.requirements[0].optional === true);
  const c2 = comp('Have enchanted creature fight target creature an opponent controls.', 'Cartouche of Strength'); check('Cartouche compiles with a required target', c2.supported && c2.requirements.length === 1 && !c2.requirements[0].optional);
  check('"Target creature you control fights" is not this reading', comp('Target creature you control fights target creature you don\'t control.').effects[0]?.kind === 'fight');
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 3, t: 4 })), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 })), aura = mk(t, 0, 'battlefield', SC('Warbriar', 'Enchantment — Aura')), bystander = mk(t, 0, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 5, t: 5 }));
  aura.attachedTo = mine.instanceId;
  applyEffects(t.game, PID(t), r.effects, { sourceId: aura.instanceId, [r.requirements[0].bind]: foe.instanceId });
  check('the enchanted creature and the target fight (3 and 2 damage); a bystander is untouched', Number(mine.damageMarked || 0) === 2 && !bf(t, 1).includes(foe) && Number(bystander.damageMarked || 0) === 0, `${mine.damageMarked} ${bf(t, 1).includes(foe)}`);
  const t2 = base(); const m2 = mk(t2, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 3, t: 4 })), a2 = mk(t2, 0, 'battlefield', SC('Warbriar', 'Enchantment — Aura')); a2.attachedTo = m2.instanceId;
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: a2.instanceId });
  check('"up to one" with no target chosen: no fight, no error', Number(m2.damageMarked || 0) === 0);
}

section('Ghirapur Guide / Bright-Palm: can\'t be blocked by creatures with power 2 or less');
{
  const r = comp("Target creature you control can't be blocked by creatures with power 2 or less this turn.", 'Ghirapur Guide'); check('Guide compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const r2 = comp("Double the number of +1/+1 counters on target creature. That creature can't be blocked by creatures with power 2 or less this turn.", 'Bright-Palm, Soul Awakener'); check('Bright-Palm compiles with one target', r2.supported && r2.requirements.length === 1 && r2.effects[1].bind === r2.requirements[0].bind, JSON.stringify(r2));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2 })), other = mk(t, 0, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 })), small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Bear', '', { p: 2, t: 2 })), big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Bear', '', { p: 3, t: 3 }));
  a.counters = { '+1/+1': 1 };
  applyEffects(t.game, PID(t), r2.effects, { sourceId: null, [r2.requirements[0].bind]: a.instanceId });
  const def = c => t.game.cardDefinitions[c.definitionId];
  check('the target\'s counters doubled (1 -> 2)', a.counters['+1/+1'] === 2);
  check('a power 2 creature can\'t block the target, a power 3 one can', powerBlockedB116A(a, small, def(small), t.game) && !powerBlockedB116A(a, big, def(big), t.game));
  check('another attacker is not affected', !powerBlockedB116A(other, small, def(small), t.game));
}

section("Possession Engine: control, and can't attack or block, only while the Vehicle is controlled");
{
  const txt = "Gain control of target creature an opponent controls for as long as you control this Vehicle. That creature can't attack or block for as long as you control this Vehicle.";
  const r = comp(txt, 'Possession Engine'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const eng = mk(t, 0, 'battlefield', SC('Possession Engine', 'Artifact — Vehicle')), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 })), atk = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: eng.instanceId, [r.requirements[0].bind]: foe.instanceId });
  const def = c => t.game.cardDefinitions[c.definitionId];
  check('I control the creature now', bf(t, 0).includes(foe) && foe.controllerId === PID(t));
  check('it can\'t block', !validateBlock({ blocker: foe, definition: def(foe), attackerDefinition: def(atk), attacker: atk, game: t.game }).legal);
  moveCard(t.game, eng.instanceId, 'graveyard', {});
  pruneWhileTapped(t.game);
  check('the Vehicle left: the creature goes back to the opponent', bf(t, 1).includes(foe) && !bf(t, 0).includes(foe));
  check('and the restriction is gone', validateBlock({ blocker: foe, definition: def(foe), attackerDefinition: def(atk), attacker: atk, game: t.game }).legal);
}

section("Captain America: other Heroes get +X/+X, X = its toughness");
{
  const r = comp("Each other Hero you control gets +X/+X until end of turn, where X is Captain America's toughness.", 'Captain America, Wings of Freedom'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const cap = mk(t, 0, 'battlefield', SC('Captain America', 'Legendary Creature — Human Soldier Hero', '', { p: 3, t: 4 })), h = mk(t, 0, 'battlefield', SC('Other Hero', 'Creature — Human Hero', '', { p: 1, t: 1 })), n = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 })), oh = mk(t, 1, 'battlefield', SC('Their Hero', 'Creature — Human Hero', '', { p: 1, t: 1 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: cap.instanceId });
  check('my other Hero 5/5, Captain America, the Bear and their Hero unchanged', pw(t, h) === 5 && pw(t, cap) === 3 && pw(t, n) === 1 && pw(t, oh) === 1, `${pw(t, h)} ${pw(t, cap)} ${pw(t, n)} ${pw(t, oh)}`);
  check('another card\'s name is not read', !comp("Each other Hero you control gets +X/+X until end of turn, where X is Captain America's toughness.", 'Somebody').supported);
}

section('Wisecrack / Asmoranomardicadaistinaculdacar: the creature damages itself');
{
  const r = comp('Target creature deals damage equal to its power to itself. If that creature is attacking, Wisecrack deals 2 damage to that creature\'s controller.', 'Wisecrack'); check('Wisecrack compiles', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r));
  const go = (attacking) => { const t = base(); const c = mk(t, 1, 'battlefield', SC('Big', 'Creature — Bear', '', { p: 3, t: 5 })); c.attacking = attacking; const l = t.P(1).life, l0 = t.P(0).life;
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId }); return { dmg: Number(c.damageMarked || 0), life1: l - t.P(1).life, life0: l0 - t.P(0).life }; };
  const a = go(true), n = go(false);
  check('attacking: 3 to itself and 2 to its controller (not to me)', a.dmg === 3 && a.life1 === 2 && a.life0 === 0, JSON.stringify(a));
  check('not attacking: 3 to itself only', n.dmg === 3 && n.life1 === 0, JSON.stringify(n));
  const r2 = comp('Target creature deals 6 damage to itself.', 'Asmoranomardicadaistinaculdacar'); check('fixed amount compiles', r2.supported && r2.requirements.length === 1, JSON.stringify(r2));
  const t = base(); const c = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 9, t: 7 }));
  applyEffects(t.game, PID(t), r2.effects, { sourceId: null, [r2.requirements[0].bind]: c.instanceId });
  check('6 damage to itself (not its power 9)', Number(c.damageMarked || 0) === 6, String(c.damageMarked));
}

section('Belligerent Yearling / Eldrazi Mimic: base power (and toughness) become that creature\'s');
{
  const r = comp("Have this creature's base power become equal to that creature's power until end of turn.", 'Belligerent Yearling'); check('Yearling compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const r2 = comp("Have this creature's base power and toughness become equal to that creature's power and toughness until end of turn.", 'Eldrazi Mimic'); check('Mimic compiles', r2.supported && !r2.unsupported.length, JSON.stringify(r2));
  const t = base(); const y = mk(t, 0, 'battlefield', SC('Yearling', 'Creature — Dinosaur', '', { p: 2, t: 2 })), d = mk(t, 0, 'battlefield', SC('Rex', 'Creature — Dinosaur', '', { p: 5, t: 4 })); y.counters = { '+1/+1': 1 }; d.counters = { '+1/+1': 1 };
  const tou = c => effectiveToughness(c, withOverlay(c, t.game.cardDefinitions[c.definitionId]), t.game);
  applyEffects(t.game, PID(t), r.effects, { sourceId: y.instanceId, eventCard: d.instanceId });
  check('Yearling: base power 6 (Rex with its counter) + its own counter = 7; toughness untouched (2+1)', pw(t, y) === 7 && tou(y) === 3, `${pw(t, y)}/${tou(y)}`);
  const t2 = base(); const m = mk(t2, 0, 'battlefield', SC('Mimic', 'Creature — Eldrazi', '', { p: 1, t: 1 })), c = mk(t2, 0, 'battlefield', SC('Big', 'Creature — Eldrazi', '', { p: 6, t: 7 }));
  applyEffects(t2.game, PID(t2), r2.effects, { sourceId: m.instanceId, eventCard: c.instanceId });
  check('Mimic: 6/7', pw(t2, m) === 6 && effectiveToughness(m, withOverlay(m, t2.game.cardDefinitions[m.definitionId]), t2.game) === 7);
  moveCard(t2.game, c.instanceId, 'graveyard', {});
  const t3 = base(); const m3 = mk(t3, 0, 'battlefield', SC('Mimic', 'Creature — Eldrazi', '', { p: 1, t: 1 }));
  applyEffects(t3.game, PID(t3), r2.effects, { sourceId: m3.instanceId, eventCard: 'gone' });
  check('the creature that entered is gone: no change', pw(t3, m3) === 1);
}

section('Extraction Specialist: the creature brought back can\'t attack or block while this creature is controlled');
{
  const txt = "Return target creature card with mana value 2 or less from your graveyard to the battlefield. That creature can't attack or block for as long as you control this creature.";
  const r = comp(txt, 'Extraction Specialist'); check('compiles', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const spec = mk(t, 0, 'battlefield', SC('Extraction Specialist', 'Creature — Human Rogue', '', { p: 2, t: 2 })), dead = mk(t, 0, 'graveyard', SC('Cheap', 'Creature — Bear', '', { p: 2, t: 2 })), atk = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: spec.instanceId, [r.requirements[0].bind]: dead.instanceId });
  const def = c => t.game.cardDefinitions[c.definitionId];
  const canBlock = () => validateBlock({ blocker: dead, definition: def(dead), attackerDefinition: def(atk), attacker: atk, game: t.game }).legal;
  check('it is back on the battlefield and can\'t block', bf(t, 0).includes(dead) && !canBlock());
  pruneWhileTapped(t.game);
  check('still restricted while Extraction Specialist stays', !canBlock());
  moveCard(t.game, spec.instanceId, 'graveyard', {});
  pruneWhileTapped(t.game);
  check('Specialist gone: it can block again, and stays on the battlefield', canBlock() && bf(t, 0).includes(dead));
}

section('Flare of Faith: a Human gets the bigger bonus INSTEAD');
{
  const r = comp("Target creature gets +2/+2 until end of turn. If it's a Human, instead it gets +3/+3 and gains indestructible until end of turn.", 'Flare of Faith'); check('compiles', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r));
  const kw = (t, c, k) => hasKeyword(c, t.game.cardDefinitions[c.definitionId], k, t.game);
  { const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId });
    check('a Bear: +2/+2 only (4/4), no indestructible', pw(t, c) === 4 && !kw(t, c, 'indestructible'), String(pw(t, c))); }
  { const t = base(); const c = mk(t, 0, 'battlefield', SC('Cleric', 'Creature — Human Cleric', '', { p: 2, t: 2 }));
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId });
    check('a Human: +3/+3 (5/5, not 7/7) and indestructible', pw(t, c) === 5 && kw(t, c, 'indestructible'), String(pw(t, c))); }
}

section('Aetherwind Basker: {E} for each creature you control');
{
  const r = comp('You get {E} for each creature you control.', 'Aetherwind Basker'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  check('two of my creatures: 2 energy (not the opponent\'s, not the artifact)', Number(t.P(0).counters?.energy || 0) === 2, String(t.P(0).counters?.energy));
  check('"for each X" with no plural stays exact: a plural word is left alone', !comp('You get {E} for each creatures you control.').supported);
}

section('Vrondiss: the creature deals damage to itself (own name only)');
{
  const r = comp('Have Vrondiss deal 1 damage to itself.', 'Vrondiss, Rage of Ancients'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const v = mk(t, 0, 'battlefield', SC('Vrondiss', 'Creature — Dragon', '', { p: 5, t: 5 })), o = mk(t, 1, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: v.instanceId });
  check('Vrondiss has 1 damage, the other creature none', Number(v.damageMarked || 0) === 1 && Number(o.damageMarked || 0) === 0);
  check('another card\'s name is not read', !comp('Have Vrondiss deal 1 damage to itself.', 'Somebody Else').supported);
}

section('Haze Frog: other creatures deal no combat damage this turn');
{
  const r = comp('Prevent all combat damage that other creatures would deal this turn.', 'Haze Frog'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const f = mk(t, 0, 'battlefield', SC('Haze Frog', 'Creature — Frog', '', { p: 3, t: 3 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: f.instanceId });
  const pv = t.game.combatPrevention || [];
  check('a prevention for every creature except the Frog is recorded for this turn', pv.length === 1 && pv[0].scope === 'not-card' && pv[0].cardId === f.instanceId && pv[0].turn === t.game.turnNumber);
}

section('Ich-Tekik: a counter on itself and one on each Golem');
{
  const txt = 'Put a +1/+1 counter on Ich-Tekik and a +1/+1 counter on each Golem you control.';
  const r = comp(txt, 'Ich-Tekik, Salvage Splicer'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const i = mk(t, 0, 'battlefield', SC('Ich-Tekik', 'Legendary Creature — Phyrexian Human', '', { p: 2, t: 2 })), g = mk(t, 0, 'battlefield', SC('Golem', 'Token Artifact Creature — Phyrexian Golem', '', { p: 3, t: 3 })), x = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), og = mk(t, 1, 'battlefield', SC('Their Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: i.instanceId });
  const n = c => Number(c.counters?.['+1/+1'] || 0);
  check('Ich-Tekik 1, my Golem 1, my Bear 0, their Golem 0', n(i) === 1 && n(g) === 1 && n(x) === 0 && n(og) === 0, `${n(i)} ${n(g)} ${n(x)} ${n(og)}`);
  check('another card\'s name is not read', !comp(txt, 'Somebody Else').supported);
}

section('Mutalith Vortex Beast: a coin for each opponent');
{
  const r = comp('Flip a coin for each opponent you have. For each flip you win, draw a card. For each flip you lose, this creature deals 3 damage to that player.', 'Mutalith Vortex Beast'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  let drew = 0, hit = 0, both = 0;
  for (let k = 0; k < 40; k++) {
    const t = base(); t.game.players.push(JSON.parse(JSON.stringify(t.game.players[1]))); t.game.players[2].playerId = 'third'; // a third player
    const h0 = hand(t), l1 = t.P(1).life, l2 = t.game.players[2].life; const src = mk(t, 0, 'battlefield', SC('Mutalith', 'Creature — Mutant Beast', '', { p: 6, t: 6 }));
    applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId });
    const won = hand(t) - h0, lost1 = l1 - t.P(1).life, lost2 = l2 - t.game.players[2].life;
    const lostN = (lost1 ? 1 : 0) + (lost2 ? 1 : 0);
    if (won + lostN !== 2 || ![0, 3].includes(lost1) || ![0, 3].includes(lost2)) { check('each opponent: one flip, a win draws, a loss is 3 to THAT opponent', false, `${won} ${lost1} ${lost2}`); break; }
    drew += won; hit += lostN; if (won && lostN) both++;
    if (k === 39) check('over 40 games every flip drew or hurt, both outcomes happened', drew > 0 && hit > 0 && both > 0, `${drew} ${hit} ${both}`);
  }
}

done();
