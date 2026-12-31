// Phase 14 batch 100 (agent B): wordings in effects-b210B.js, played through the real stack.   node tests/node/b404.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower } from '../../src/engine/combat.js';
import { applyEffects, preventDamage, exiledWith } from '../../src/engine/effects.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { defOf } from '../../src/game/helpers.js';
import { castText } from '../../src/game/ops.js';
import { turnFaceDown } from '../../src/game/as-enters.js';

const CARDS = {
  "Giant Albatross": {"name":"Giant Albatross","mana_cost":"{1}{U}","type_line":"Creature — Bird","oracle_text":"Flying\nWhen this creature dies, you may pay {1}{U}. If you do, for each creature that dealt damage to this creature this turn, destroy that creature unless its controller pays 2 life. A creature destroyed this way can't be regenerated.","colors":["U"],"keywords":["Flying"],"cmc":2,"layout":"normal","power":"1","toughness":"1"},
  "Break Open": {"name":"Break Open","mana_cost":"{1}{R}","type_line":"Instant","oracle_text":"Turn target face-down creature an opponent controls face up.","colors":["R"],"keywords":[],"cmc":2,"layout":"normal"},
  "Samite Alchemist": {"name":"Samite Alchemist","mana_cost":"{3}{W}","type_line":"Creature — Human Cleric","oracle_text":"{W}{W}, {T}: Prevent the next 4 damage that would be dealt this turn to target creature you control. Tap that creature. It doesn't untap during your next untap step.","colors":["W"],"keywords":[],"cmc":4,"layout":"normal","power":"0","toughness":"2"},
  "Aven Soulgazer": {"name":"Aven Soulgazer","mana_cost":"{3}{W}{W}","type_line":"Creature — Bird Cleric","oracle_text":"Flying\n{2}{W}: Look at target face-down creature.","colors":["W"],"keywords":["Flying"],"cmc":5,"layout":"normal","power":"3","toughness":"3"},
  "Smoke Teller": {"name":"Smoke Teller","mana_cost":"{1}{G}","type_line":"Creature — Human Shaman","oracle_text":"{1}{U}: Look at target face-down creature.","colors":["G"],"keywords":[],"cmc":2,"layout":"normal","power":"2","toughness":"2"},
  "Bone Mask": {"name":"Bone Mask","mana_cost":"{4}","type_line":"Artifact","oracle_text":"{2}, {T}: The next time a source of your choice would deal damage to you this turn, prevent that damage. Exile cards from the top of your library equal to the damage prevented this way.","colors":[],"keywords":[],"cmc":4,"layout":"normal"},
  "Rysorian Badger": {"name":"Rysorian Badger","mana_cost":"{2}{G}","type_line":"Creature — Badger","oracle_text":"Whenever this creature attacks and isn't blocked, you may exile up to two target creature cards from defending player's graveyard. If you do, you gain 1 life for each card exiled this way and this creature assigns no combat damage this turn.","colors":["G"],"keywords":[],"cmc":3,"layout":"normal","power":"2","toughness":"2"},
  "Suffocation": {"name":"Suffocation","mana_cost":"{1}{U}","type_line":"Instant","oracle_text":"Cast this spell only if you were dealt damage this turn by a red instant or sorcery spell.\nSuffocation deals 4 damage to the controller of the last red instant or sorcery spell that dealt damage to you this turn.\nDraw a card at the beginning of the next turn's upkeep.","colors":["U"],"keywords":[],"cmc":2,"layout":"normal"},
  "Balduvian Hydra": {"name":"Balduvian Hydra","mana_cost":"{X}{R}{R}","type_line":"Creature — Hydra","oracle_text":"This creature enters with X +1/+0 counters on it.\nRemove a +1/+0 counter from this creature: Prevent the next 1 damage that would be dealt to it this turn.\n{R}{R}{R}: Put a +1/+0 counter on this creature. Activate only during your upkeep.","colors":["R"],"keywords":[],"cmc":2,"layout":"normal","power":"0","toughness":"1"},
  "Quenchable Fire": {"name":"Quenchable Fire","mana_cost":"{3}{R}","type_line":"Sorcery","oracle_text":"Quenchable Fire deals 3 damage to target player or planeswalker. It deals an additional 3 damage to that player or planeswalker at the beginning of your next upkeep step unless that player or that planeswalker's controller pays {U} before that step.","colors":["R"],"keywords":[],"cmc":4,"layout":"normal"},
  "Reverberation": {"name":"Reverberation","mana_cost":"{2}{U}{U}","type_line":"Instant","oracle_text":"All damage that would be dealt this turn by target sorcery spell is dealt to that spell's controller instead.","colors":["U"],"keywords":[],"cmc":4,"layout":"normal"},
  "Reverse Polarity": {"name":"Reverse Polarity","mana_cost":"{W}{W}","type_line":"Instant","oracle_text":"You gain X life, where X is twice the damage dealt to you so far this turn by artifacts.","colors":["W"],"keywords":[],"cmc":2,"layout":"normal"},
  "Kruge, Genesis Seeker": {"name":"Kruge, Genesis Seeker","mana_cost":"{2}{R}","type_line":"Legendary Creature — Klingon Officer","oracle_text":"Whenever Kruge attacks, attacking Klingons you control get +1/+1 until end of turn.","colors":["R"],"keywords":[],"cmc":3,"layout":"normal","power":"2","toughness":"2"},
  "Shadowbane": {"name":"Shadowbane","mana_cost":"{1}{W}","type_line":"Instant","oracle_text":"The next time a source of your choice would deal damage to you and/or creatures you control this turn, prevent that damage. If damage from a black source is prevented this way, you gain that much life.","colors":["W"],"keywords":[],"cmc":2,"layout":"normal"},
  "Search the City": {"name":"Search the City","mana_cost":"{4}{U}","type_line":"Enchantment","oracle_text":"When this enchantment enters, exile the top five cards of your library.\nWhenever you play a card with the same name as one of the exiled cards, you may put one of those cards with that name into its owner's hand. Then if there are no cards exiled with this enchantment, sacrifice it. If you do, take an extra turn after this one.","colors":["U"],"keywords":[],"cmc":5,"layout":"normal"}
};

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b404-def-${++uid}`;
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
const hit = (t, target, n, src, i = 1) => run(t, i, [{ kind: 'damage', amount: n, targetId: target }], { sourceId: src.instanceId });
const life = (t, i) => t.P(i).life;
const spellOnStack = (t, i, name, colors, type = 'Instant') => { const c = mk(t, i, 'exile', SC(name, type, '', { colors })); return c; };

section('Kruge');
{
  const t = base(), k = card(t, 'Kruge, Genesis Seeker', 'battlefield'), a = bear(t, 0, 'Warrior', 2, 2, { type: 'Creature — Klingon' }), b = bear(t, 0, 'Other'), c = bear(t, 0, 'Home', 2, 2, { type: 'Creature — Klingon' });
  t.game.combatState = { attackers: [{ instanceId: k.instanceId, defenderId: pid(t, 1) }, { instanceId: a.instanceId, defenderId: pid(t, 1) }, { instanceId: b.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  queueTriggers(t.game, { type: 'attacks', sourceId: k.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) });
  flow(t);
  const pw = x => effectivePower(now(t, x), def(t, x), t.game);
  check('attacking Klingons get +1/+1, others and non-attackers do not', pw(k) === 3 && pw(a) === 3 && pw(b) === 2 && pw(c) === 2, [pw(k), pw(a), pw(b), pw(c)].join());
}

section('Break Open / look');
{
  const t = base(), c = card(t, 'Break Open');
  const hid = bear(t, 1, 'Secret', 5);
  turnFaceDown(t.game, now(t, hid));
  const plain = bear(t, 1, 'Plain'), log = [];
  cast(t, c, want(hid.instanceId), log);
  check('turns it face up', !now(t, hid).realDefinitionId && def(t, now(t, hid)).name === 'Secret', JSON.stringify(now(t, hid)));
  check('face-up creatures are not offered', !log.some(x => (x.options || []).some(o => o.id === plain.instanceId)));
}
for (const n of ['Smoke Teller', 'Aven Soulgazer']) {
  const t = base(), s = card(t, n, 'battlefield'), hid = bear(t, 1, 'Secret', 5);
  turnFaceDown(t.game, now(t, hid));
  const log = [], err = activate(t, s, 0, want(hid.instanceId), log);
  const seen = log.find(x => /Secret/.test(x.prompt || ''));
  check(`${n}: only you see the card, it stays face down`, !err && seen?.playerId === pid(t, 0) && seen.private === true && !!now(t, hid).realDefinitionId, `${err} ${JSON.stringify(log.map(x => x.prompt))}`);
}

section('Rysorian Badger');
for (const take of [2, 0]) {
  const t = base(), b = card(t, 'Rysorian Badger', 'battlefield');
  const x = mk(t, 1, 'graveyard', SC('Dead1', 'Creature — Bear')), y = mk(t, 1, 'graveyard', SC('Dead2', 'Creature — Bear')), mine = mk(t, 0, 'graveyard', SC('Mine', 'Creature — Bear'));
  t.game.combatState = { attackers: [{ instanceId: b.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  const before = life(t, 0), log = [];
  queueTriggers(t.game, { type: 'unblocked', sourceId: b.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) });
  flow(t, d => (!d.options ? undefined : !take ? d.options.find(o => !/:/.test(o.id))?.id ?? null : [x, y].map(k => k.instanceId).find(id => d.options.some(o => o.id === id))), log);
  const none = (now(t, b).temporaryEffects || []).some(e => e.kind === 'no-combat-damage');
  if (take) check('two exiled, 2 life, no combat damage', zone(t, x) === 'exile' && zone(t, y) === 'exile' && life(t, 0) === before + 2 && none, `${zone(t, x)} ${life(t, 0)} ${none}`);
  else check('none chosen: nothing happens', zone(t, x) === 'graveyard' && life(t, 0) === before && !none, `${zone(t, x)} ${life(t, 0)} ${none}`);
  check('your own graveyard is not offered', !log.some(d => (d.options || []).some(o => o.id === mine.instanceId)));
}

section('Shadowbane');
for (const black of [true, false]) {
  const t = base(), c = card(t, 'Shadowbane');
  const src = bear(t, 1, 'Pinger', 1, 1, { colors: black ? ['B'] : ['G'] }), other = bear(t, 1, 'Other'), mine = bear(t, 0, 'Mine', 2, 9), foe = bear(t, 1, 'Foe', 2, 9);
  const before = life(t, 0);
  cast(t, c, want(src.instanceId));
  hit(t, foe.instanceId, 1, src);
  check('damage to others is not prevented', Number(now(t, foe).damageMarked ?? now(t, foe).damage ?? 0) === 1, JSON.stringify(now(t, foe)));
  hit(t, pid(t, 0), 3, other);
  check('another source is not prevented', life(t, 0) === before - 3);
  run(t, 1, [{ kind: 'damage-each', amount: 2, filter: 'creature', creatures: 'all', players: null }], { sourceId: src.instanceId });
  check('its damage to your creature is prevented', Number(now(t, mine).damageMarked ?? now(t, mine).damage ?? 0) === 0, JSON.stringify(now(t, mine)));
  check(black ? 'black source: you gain what was prevented' : 'not black: no life', life(t, 0) === before - 3 + (black ? 2 : 0), `${before} ${life(t, 0)}`);
  const then = life(t, 0);
  hit(t, pid(t, 0), 2, src);
  check('the next damage after that goes through', life(t, 0) === then - 2, `${then} ${life(t, 0)}`);
}

section('Bone Mask');
{
  const t = base(), m = card(t, 'Bone Mask', 'battlefield'), src = bear(t, 1, 'Pinger');
  for (let i = 0; i < 4; i++) mk(t, 0, 'library', SC(`Lib${i}`, 'Land'));
  const before = life(t, 0), lib = t.P(0).deck.remainingLibrary.length, ex = (t.P(0).deck.exile || []).length;
  const err = activate(t, m, 0, want(src.instanceId));
  hit(t, pid(t, 0), 3, src);
  check('prevented and three cards exiled from the library', !err && life(t, 0) === before && t.P(0).deck.remainingLibrary.length === lib - 3 && t.P(0).deck.exile.length === ex + 3, `${err} ${life(t, 0)} ${t.P(0).deck.remainingLibrary.length}/${lib}`);
  hit(t, pid(t, 0), 3, src);
  check('only once', life(t, 0) === before - 3);
}

section('Reverberation');
{
  const t = base(), c = card(t, 'Reverberation', 'hand', 1);
  for (let i = 0; i < 5; i++) land(t, 1);
  const bolt = mk(t, 0, 'hand', SC('Lava', 'Sorcery', 'Lava deals 3 damage to any target.', { cost: '{R}', colors: ['R'] }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(0));
  check('the sorcery is cast', r.ok, r.error);
  for (let n = 0; n < 5 && t.decision(); n++) { const d = t.decision(); t.ctl.dispatch({ type: 'answer', key: d.key, value: pid(t, 1) }, t.as(0)); }
  check('the opponent gets priority', t.game.flow.priority?.holderId === pid(t, 1), String(t.game.flow.priority?.holderId));
  const a = life(t, 0), b = life(t, 1);
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(1));
  check('Reverberation is cast', r2.ok, r2.error);
  flow(t, d => d.options?.[0]?.id);
  check('the damage is dealt to the sorcery\'s controller instead', life(t, 1) === b && life(t, 0) === a - 3, `${a}->${life(t, 0)} ${b}->${life(t, 1)}`);
}

section('Reverse Polarity');
{
  const t = base(), c = card(t, 'Reverse Polarity');
  const art = mk(t, 1, 'battlefield', SC('Rod', 'Artifact')), cr = bear(t, 1, 'Pinger');
  hit(t, pid(t, 0), 3, art); hit(t, pid(t, 0), 2, cr);
  const before = life(t, 0);
  cast(t, c);
  check('twice the artifact damage only', life(t, 0) === before + 6, `${before} ${life(t, 0)}`);
}

section('Suffocation');
{
  const t = base(), c = card(t, 'Suffocation');
  const no = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  check('cannot be cast unless red spell damage', !no.ok, JSON.stringify(no));
  const red = spellOnStack(t, 1, 'Shock', ['R']);
  hit(t, pid(t, 0), 2, red);
  const b = life(t, 1);
  cast(t, c);
  check('4 damage to that spell\'s controller', life(t, 1) === b - 4, `${b} ${life(t, 1)}`);
  check('a card is drawn later', (t.game.delayedTriggers || t.game.delayed || []).length > 0, Object.keys(t.game).filter(k => /delay/i.test(k)).join());
}

section('Suffocation / Reverse Polarity after real spells');
{
  const t = base(), c = card(t, 'Suffocation'), r = card(t, 'Reverse Polarity');
  const bolt = mk(t, 0, 'hand', SC('Lava', 'Sorcery', 'Lava deals 3 damage to any target.', { cost: '{R}', colors: ['R'] }));
  cast(t, bolt, want(pid(t, 0)));
  const a = life(t, 0);
  cast(t, c);
  check('a resolved red sorcery counts (4 damage to its controller, here you)', life(t, 0) === a - 4, `${a} ${life(t, 0)}`);
  const rod = mk(t, 0, 'battlefield', SC('Rod', 'Artifact', '{T}: This artifact deals 2 damage to any target.'));
  activate(t, rod, 0, want(pid(t, 0)));
  const b = life(t, 0);
  cast(t, r);
  check("a real artifact ability's damage counts", life(t, 0) === b + 4, `${b} ${life(t, 0)}`);
}

section('Samite Alchemist');
{
  const t = base(), s = card(t, 'Samite Alchemist', 'battlefield'), mine = bear(t, 0, 'Mine', 2, 9), foe = bear(t, 1, 'Foe'), src = bear(t, 1, 'Pinger'), log = [];
  const err = activate(t, s, 0, want(mine.instanceId), log);
  check('taps the creature and only yours are offered', !err && now(t, mine).tapped && !log.some(d => (d.options || []).some(o => o.id === foe.instanceId)), err);
  hit(t, mine.instanceId, 5, src);
  check('4 of 5 damage prevented', Number(now(t, mine).damageMarked ?? now(t, mine).damage ?? 0) === 1, JSON.stringify(now(t, mine)));
  check('it will not untap', JSON.stringify(now(t, mine)).match(/untap/i), JSON.stringify(now(t, mine)));
}

section('Balduvian Hydra');
{
  const t = base(), h = card(t, 'Balduvian Hydra', 'battlefield'), src = bear(t, 1, 'Pinger');
  now(t, h).counters = { '+1/+0': 2 };
  const err = activate(t, h, 0);
  check('a +1/+0 counter is paid', !err && now(t, h).counters['+1/+0'] === 1, `${err} ${JSON.stringify(now(t, h).counters)}`);
  hit(t, h.instanceId, 1, src);
  check('the damage is prevented', zone(t, h) === 'battlefield' && Number(now(t, h).damageMarked ?? now(t, h).damage ?? 0) === 0, zone(t, h));
  now(t, h).counters = {};
  check('no counter: cannot activate', !!activate(t, h, 0));
}

section('Quenchable Fire');
for (const pays of [true, false]) {
  const t = base(), c = card(t, 'Quenchable Fire');
  land(t, 1);
  const b = life(t, 1);
  cast(t, c, want(pid(t, 1)));
  check('3 damage now', life(t, 1) === b - 3, `${b} ${life(t, 1)}`);
  t.game.turnNumber += 1;
  queueTriggers(t.game, { type: 'upkeep', playerId: pid(t, 1) });
  flow(t);
  check('nothing at their upkeep', life(t, 1) === b - 3);
  queueTriggers(t.game, { type: 'upkeep', playerId: pid(t, 0) });
  const log = [];
  flow(t, want(pays ? 'pay' : 'no'), log);
  check(pays ? 'paid: no more damage' : 'not paid: 3 more', life(t, 1) === b - (pays ? 3 : 6) && log.some(d => d.playerId === pid(t, 1)), `${b} ${life(t, 1)} ${JSON.stringify(log.map(d => d.prompt))}`);
}

section('Giant Albatross');
for (const mode of ['destroy', 'spare', 'nopay']) {
  const t = base(), al = card(t, 'Giant Albatross', 'battlefield'), a = bear(t, 1, 'Killer', 3), idle = bear(t, 1, 'Idle');
  const b = life(t, 1);
  hit(t, al.instanceId, 1, a);
  if (zone(t, al) === 'battlefield') run(t, 0, [{ kind: 'destroy', targetId: al.instanceId }]);
  queueTriggers(t.game, { type: 'dies', sourceId: al.instanceId, definitionId: al.definitionId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature — Bird' });
  flow(t, d => (d.playerId === pid(t, 0) ? want(mode === 'nopay' ? 'no' : 'pay')(d) : want(mode === 'spare' ? 'pay' : 'no')(d)));
  if (mode === 'destroy') check('the damager is destroyed, others stay', zone(t, a) === 'graveyard' && zone(t, idle) === 'battlefield' && life(t, 1) === b, `${zone(t, al)} ${zone(t, a)}`);
  else if (mode === 'spare') check('its controller pays 2 life', zone(t, a) === 'battlefield' && life(t, 1) === b - 2, `${zone(t, a)} ${life(t, 1)}`);
  else check('not paid: nothing', zone(t, a) === 'battlefield' && life(t, 1) === b);
}

section('Search the City');
{
  const t = base(), c = card(t, 'Search the City');
  for (const n of ['Zed', 'Yak', 'Xi', 'Wu']) mk(t, 0, 'library', SC(n, 'Instant', 'Draw a card.', { cost: '{1}' }));
  mk(t, 0, 'library', SC('Moor', 'Land'));
  cast(t, c);
  const city = () => now(t, c);
  check('five cards exiled', exiledWith(t.game, c.instanceId).length === 5, String(exiledWith(t.game, c.instanceId).length));
  check('the exiled cards cannot be played from exile', exiledWith(t.game, c.instanceId).every(x => !x.playPermission));
  const moor = mk(t, 0, 'hand', SC('Moor', 'Land'));
  const r = t.ctl.dispatch({ type: 'play', instanceId: moor.instanceId }, t.as(0));
  flow(t);
  check('playing a land of that name returns the exiled one', r.ok && exiledWith(t.game, c.instanceId).length === 4 && t.P(0).deck.hand.some(x => def(t, x).name === 'Moor'), `${r.error} ${exiledWith(t.game, c.instanceId).length}`);
  const other = mk(t, 0, 'hand', SC('Nothing', 'Instant', 'Draw a card.', { cost: '{1}' }));
  cast(t, other);
  check('another name does nothing', exiledWith(t.game, c.instanceId).length === 4);
  for (const n of ['Zed', 'Yak', 'Xi', 'Wu']) cast(t, mk(t, 0, 'hand', SC(n, 'Instant', 'Draw a card.', { cost: '{1}' })));
  check('the last one: sacrificed and an extra turn', zone(t, c) === 'graveyard' && JSON.stringify(t.game).includes('extraTurn'), `${zone(t, c)} ${Object.keys(t.game).filter(k => /turn/i.test(k)).join()}`);
}

done();
