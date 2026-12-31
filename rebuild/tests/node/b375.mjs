// Phase 14 batch 90 B: by-hand cards from the popularity list, each played through the real game.   node tests/node/b375.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(375);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { effectRunsByItself } from '../../src/game/ops.js';
import { syncAttachments } from '../../src/game/attachments.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b375-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const spare = t.P(i).deck.remainingLibrary.find(x => t.game.cardDefinitions[x.definitionId]?.name === 'Forest' && !x.b375);
  const c = spare || t.give(i, 'Forest', zone); if (spare && zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone }); c.b375 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const named = (t, i, n) => bf(t, i).filter(c => definitionFor(t.game, c)?.name === n);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const top = (t, i, cards) => { const l = lib(t, i); return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse(); };
const BEAR = (n = 'Cub', x = {}) => SC(n, 'Creature — Bear', '', { p: '2', t: '2', ...x });
let asked = [];
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); let v = pick(d); if (process.env.DBG) console.log("Q", d.kind, d.title, d.prompt, d.options && d.options.map(o => o.id + ":" + o.label).join(), "->", JSON.stringify(v)); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const fire = (t, event, pick) => { queueTriggers(t.game, event); settle(t, pick); };
const die = (t, c, pick) => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t, pick); };
const activate = (t, c, match, pick) => {
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };
const def = (t, c) => definitionFor(t.game, c)?.name;
const pid = (t, i) => t.P(i).playerId;
const zone = (t, c) => t.game.players.flatMap(p => [['battlefield', p.deck.battlefield], ['graveyard', p.deck.graveyard], ['exile', p.deck.exile], ['hand', p.deck.hand], ['library', p.deck.remainingLibrary]]).find(([, a]) => (a || []).some(x => x.instanceId === c.instanceId))?.[0];
const mana = (t, i = 0, n = 30) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: pid(t, i), color: c, delta: n, amount: n }); };
const life = (t, i = 0) => t.P(i).life;
const sp = (name, type, text, x = {}) => SC(name, type, text, x);
const perm = (t, i, s) => mk(t, i, 'battlefield', s);
const eventOf = (t, type, c, i = 0, extra = {}) => ({ type, sourceId: c.instanceId, controllerId: pid(t, i), ownerId: pid(t, i), definitionId: c.definitionId, typeLine: definitionFor(t.game, c)?.typeLine || '', ...extra });
const attach = (t, a, host) => { a.attachedTo = host.instanceId; host.attachments = [...(host.attachments || []), a.instanceId]; };
// Resolving can replace the card objects (ops.js replays on a copy), so read the card as it is now.
const now = (t, c) => locateCardInGame(t.game, c.instanceId)?.card || c;
const pow = (t, c) => effectivePower(now(t, c), definitionFor(t.game, now(t, c)), t.game);
const tough = (t, c) => effectiveToughness(now(t, c), definitionFor(t.game, now(t, c)), t.game);
const hasKw = (t, c, k) => cardHasKeyword(now(t, c), definitionFor(t.game, now(t, c)), k, t.game);
const q = (re, v) => d => (re.test(`${d.key} ${d.title} ${d.prompt}`) ? (typeof v === 'function' ? v(d) : v) : undefined);
const many = (...fs) => d => { for (const f of fs) { const v = f(d); if (v !== undefined) return v; } return undefined; };
const seen = re => asked.filter(d => re.test(`${d.key} ${d.title} ${d.prompt}`));
const cast = (t, s, pick) => {
  main(t); const c = mk(t, 0, 'hand', { ...s, mana_cost: s.mana_cost || '{1}' }); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick); else console.log('cast: ' + r.error);
  return { c, r };
};
const activateFrom = (t, c, match, pick) => {
  const row = abilityRows(t.game, t.P(0), locateCardInGame(t.game, c.instanceId)?.card || c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const full = (t, c) => {
  const a = analyzeDefinitionSupport(definitionFor(t.game, c));
  return [...(a.triggers || []).map(x => x.effect), ...(a.activated || []).map(x => x.ability.effect)].every(e => effectRunsByItself(e, def(t, c)))
    && (a.triggers || []).every(x => x.supported) && (a.activated || []).every(x => x.supported) && a.spell.supported;
};
const GY = (t, i, s) => mk(t, i, 'graveyard', s);
const forests = (t, i, n) => Array.from({ length: n }, () => mk(t, i, 'battlefield', SC('Wood', 'Land', '')));
const roles = (t, host) => t.game.players.flatMap(p => p.deck.battlefield).filter(c => c.attachedTo === host.instanceId);

section('Cursed Courtier and Diminisher Witch');
{
  const t = base(); main(t);
  const c = perm(t, 0, sp('Cursed Courtier', 'Creature — Human Noble', 'Lifelink\nWhen this creature enters, create a Cursed Role token attached to it. (Enchanted creature is 1/1.)', { p: '3', t: '3' }));
  fire(t, eventOf(t, 'enters-battlefield', c));
  check('Courtier gets a Cursed Role and is 1/1', roles(t, c).length === 1 && pow(t, c) === 1 && tough(t, c) === 1, `${roles(t, c).length} ${pow(t, c)}/${tough(t, c)}`);
  check('Courtier runs by itself', full(t, c));
}
for (const bargained of [true, false]) {
  const t = base(); main(t);
  const foe = perm(t, 1, BEAR('Big', { p: '4', t: '4' }));
  const w = perm(t, 0, sp('Diminisher Witch', 'Creature — Human Warlock', 'Bargain (You may sacrifice an artifact, enchantment, or token as you cast this spell.)\nWhen this creature enters, if it was bargained, create a Cursed Role token attached to target creature an opponent controls. (If you control another Role on it, put that one into the graveyard. Enchanted creature is 1/1.)', { p: '3', t: '2' }));
  if (bargained) w.bargained = true;
  fire(t, eventOf(t, 'enters-battlefield', w));
  check(`Witch bargained=${bargained}`, roles(t, foe).length === (bargained ? 1 : 0) && pow(t, foe) === (bargained ? 1 : 4), `${roles(t, foe).length} ${pow(t, foe)} ${w.castMode}`);
}

section('Genju of the Falls and Fens');
for (const [name, landName, sub, text, p, tt] of [
  ['Genju of the Falls', 'Island', 'Island', 'Enchant Island\n{2}: Enchanted Island becomes a 3/2 blue Spirit creature with flying until end of turn. It\u2019s still a land.\nWhen enchanted Island is put into a graveyard, you may return this card from your graveyard to your hand.', 3, 2],
  ['Genju of the Fens', 'Swamp', 'Swamp', 'Enchant Swamp\n{2}: Until end of turn, enchanted Swamp becomes a 2/2 black Spirit creature with "{B}: This creature gets +1/+1 until end of turn." It\u2019s still a land.\nWhen enchanted Swamp is put into a graveyard, you may return this card from your graveyard to your hand.', 2, 2]]) {
  const t = base(); main(t);
  const land = perm(t, 0, sp(landName, `Basic Land — ${sub}`, '')), other = perm(t, 0, sp(landName, `Basic Land — ${sub}`, ''));
  const g = perm(t, 0, sp(name, 'Enchantment — Aura', text, { keywords: ['Enchant'] })); attach(t, g, land); mana(t);
  check(`${name}: activates`, activateFrom(t, g, /becomes/).ok);
  check(`${name}: the enchanted land is a ${p}/${tt} creature`, pow(t, land) === p && tough(t, land) === tt, `${pow(t, land)}/${tough(t, land)}`);
  if (name === 'Genju of the Falls') check('it flies', hasKw(t, land, 'flying'));
  else {
    syncAttachments(t.game);
    check('it has the firebreathing ability', activateFrom(t, land, /gets \+1\/\+1/).ok && pow(t, land) === 3 && tough(t, land) === 3, `${pow(t, land)}/${tough(t, land)}`);
  }
  moveCard(t.game, other.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t);
  check('another land dying does nothing', zone(t, g) === 'battlefield' && !seen(/return/i).length);
  die(t, land);
  check(`${name}: returns to hand`, zone(t, g) === 'hand', zone(t, g));
  check(`${name}: runs by itself`, full(t, g));
}

section('Grim Javelineer');
for (const dies of [true, false]) for (const bin of [true, false]) {
  const t = base(); main(t);
  const j = perm(t, 0, sp('Grim Javelineer', 'Creature — Human Warrior', 'Whenever you attack, target attacking creature gets +1/+0 until end of turn. When that creature dies this turn, surveil 1.', { p: '3', t: '2' }));
  const a = perm(t, 0, BEAR('Attacker'));
  const topCard = lib(t, 0)[0];
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  const pick = many(q(/surveil/i, bin ? 'gy' : 'top'), q(/target/i, d => d.options.find(o => o.id === a.instanceId)?.id));
  fire(t, { type: 'attackers-declared', controllerId: pid(t, 0), playerId: pid(t, 0), attackers: t.game.combatState.attackers }, pick);
  check('the attacker gets +1/+0', pow(t, a) === 3, String(pow(t, a)));
  if (dies) die(t, a, pick);
  check(`dies=${dies} bin=${bin}: surveil`, (seen(/surveil/i).length > 0) === dies && (zone(t, topCard) === 'graveyard') === (dies && bin), `${seen(/surveil/i).length} ${zone(t, topCard)}`);
}

section('Builder\u2019s Bane');
{
  const t = base();
  const mine = perm(t, 0, sp('Rock', 'Artifact', '')), a = perm(t, 1, sp('Gear', 'Artifact', '')), b = perm(t, 1, sp('Cog', 'Artifact', '')), safe = perm(t, 1, sp('Idol', 'Artifact', 'Indestructible', { keywords: ['Indestructible'] })), spare = perm(t, 1, sp('Spare', 'Artifact', ''));
  const l0 = life(t, 0), l1 = life(t, 1);
  const want = [mine, a, b, safe].map(x => x.instanceId);
  cast(t, sp('Builder\u2019s Bane'.replace('\u2019', "'"), 'Sorcery', 'Destroy X target artifacts. Builder\'s Bane deals damage to each player equal to the number of artifacts they controlled that were put into a graveyard this way.', { cost: '{X}{X}{R}' }), many(d => (d.kind === 'number' ? 4 : undefined), d => (d.kind === 'choose-many' ? want : undefined)));
  check('the chosen artifacts are destroyed (not the indestructible or the unchosen one)', zone(t, a) === 'graveyard' && zone(t, b) === 'graveyard' && zone(t, mine) === 'graveyard' && zone(t, safe) === 'battlefield' && zone(t, spare) === 'battlefield');
  check('each player takes damage for their own', life(t, 0) === l0 - 1 && life(t, 1) === l1 - 2, `${l0 - life(t, 0)} ${l1 - life(t, 1)}`);
}

section('Hunters\u2019 Feast');
for (const n of [2, 0]) {
  const t = base(); const l0 = life(t, 0), l1 = life(t, 1);
  cast(t, sp("Hunters' Feast", 'Sorcery', 'Any number of target players each gain 6 life.'), d => (d.kind === 'choose-many' ? (n ? d.options.map(o => o.id) : []) : undefined));
  check(`${n} players gain 6`, life(t, 0) - l0 === (n ? 6 : 0) && life(t, 1) - l1 === (n ? 6 : 0), `${life(t, 0) - l0} ${life(t, 1) - l1}`);
}

section('Brilliant Spectrum');
{
  const t = base(); main(t);
  const keep = mk(t, 0, 'hand', sp('Keep', 'Instant', ''));
  const s = mk(t, 0, 'hand', sp('Brilliant Spectrum', 'Sorcery', 'Converge \u2014 Draw X cards, where X is the number of colors of mana spent to cast this spell. Then discard two cards.', { cost: '{3}{U}' }));
  const before = lib(t, 0).length;
  for (const [c, n] of [['U', 2], ['R', 1], ['G', 1]]) t.edit({ kind: 'mana', playerId: pid(t, 0), color: c, delta: n, amount: n });
  const r = t.ctl.dispatch({ type: 'play', instanceId: s.instanceId }, t.as(0));
  check('cast', r.ok, r.error);
  settle(t, d => (d.kind === 'choose-many' ? d.options.filter(o => o.id !== keep.instanceId).slice(0, 2).map(o => o.id) : undefined));
  check('three colours: three drawn, two discarded', before - lib(t, 0).length === 3 && t.P(0).deck.hand.length === 2 && zone(t, keep) === 'hand', `${before - lib(t, 0).length} ${t.P(0).deck.hand.length}`);
  check('the drawn cards were offered', seen(/discard/i)[0]?.options.length === 4, String(seen(/discard/i)[0]?.options.length));
}

section('Repeating Barrage');
{
  const t = base(); const l1 = life(t, 1);
  const text = 'Repeating Barrage deals 3 damage to any target.\nRaid \u2014 {3}{R}{R}: Return this card from your graveyard to your hand. Activate only if you attacked this turn.';
  const { c } = cast(t, sp('Repeating Barrage', 'Sorcery', text), d => d.options?.find(o => o.id === pid(t, 1))?.id);
  check('3 damage', life(t, 1) === l1 - 3, String(l1 - life(t, 1)));
  check('it is in the graveyard', zone(t, c) === 'graveyard');
  main(t); mana(t);
  check('not without attacking', !activateFrom(t, c, /Return/).ok && zone(t, c) === 'graveyard');
  const a = perm(t, 0, BEAR('Charger'));
  queueTriggers(t.game, eventOf(t, 'attacks', a, 0, { defenderId: pid(t, 1) }));
  settle(t); t.game.phase = 'postcombat-main'; mana(t);
  const r = activateFrom(t, c, /Return/);
  check('after attacking it returns', r.ok && zone(t, c) === 'hand', `${r.error} ${zone(t, c)}`);
}

section('Soul Strings');
for (const pay of [false, true]) {
  const t = base();
  const a = GY(t, 0, BEAR('One')), b = GY(t, 0, BEAR('Two'));
  forests(t, 1, 2); mana(t, 1);
  cast(t, sp('Soul Strings', 'Sorcery', 'Return two target creature cards from your graveyard to your hand unless any player pays {X}.', { cost: '{X}{B}' }), many(d => (d.kind === 'number' ? 2 : undefined), d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined), q(/strings/, d => (d.playerId === pid(t, 1) && pay ? 'yes' : 'no'))));
  check(`pay=${pay}`, (zone(t, a) === 'hand') === !pay && (zone(t, b) === 'hand') === !pay && seen(/strings/).some(d => d.playerId === pid(t, 1)), `${zone(t, a)} ${zone(t, b)} ${seen(/strings/).length}`);
}

section('Ageless Sentinels');
{
  const t = base(); main(t);
  const s = perm(t, 0, sp('Ageless Sentinels', 'Creature — Wall', 'Defender\nFlying\nWhen this creature blocks, it becomes a Bird Giant, and it loses defender. (It\u2019s no longer a Wall. This effect lasts indefinitely.)', { p: '4', t: '4', keywords: ['Defender', 'Flying'] }));
  const atk = perm(t, 1, BEAR('Raider'));
  check('a Wall with defender', hasKw(t, s, 'defender'));
  t.game.combatState = { attackers: [{ instanceId: atk.instanceId, defenderId: pid(t, 0) }], blocks: { [pid(t, 0)]: { assignments: [{ blockerId: s.instanceId, attackerId: atk.instanceId }] } } };
  fire(t, eventOf(t, 'blocks', s, 0, { attackerId: atk.instanceId, blockerId: s.instanceId }));
  t.game.turnNumber += 2;
  const line = definitionFor(t.game, now(t, s)).typeLine;
  check('a Bird Giant, no longer a Wall, no defender, later turns too', /Bird/.test(line) && /Giant/.test(line) && !/Wall/.test(line) && !hasKw(t, s, 'defender') && hasKw(t, s, 'flying'), line);
}

section('Cyclone');
{
  const t = base(); const big = perm(t, 1, BEAR('Ox', { p: '5', t: '5' })), small = perm(t, 1, BEAR('Ant', { p: '1', t: '1' }));
  const c = perm(t, 0, sp('Cyclone', 'Enchantment', 'At the beginning of your upkeep, put a wind counter on this enchantment, then sacrifice this enchantment unless you pay {G} for each wind counter on it. If you pay, this enchantment deals damage equal to the number of wind counters on it to each creature and each player.'));
  const up = pay => { t.game.activePlayerId = pid(t, 0); t.game.phase = 'upkeep'; fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }, q(/cyclone/, pay)); };
  const l0 = life(t, 0), l1 = life(t, 1);
  mana(t); up('yes');
  check('first upkeep: 1 counter, 1 damage', now(t, c).counters.wind === 1 && life(t, 0) === l0 - 1 && life(t, 1) === l1 - 1 && zone(t, small) === 'graveyard' && zone(t, big) === 'battlefield', `${now(t, c).counters.wind} ${l0 - life(t, 0)}`);
  mana(t); const g = t.P(0).mana.floating.G; up('yes');
  check('second: two {G} paid, 2 damage', now(t, c).counters.wind === 2 && life(t, 1) === l1 - 3, `${now(t, c).counters.wind} ${l1 - life(t, 1)} ${g} ${t.P(0).mana.floating.G}`);
  up('no');
  check('not paid: sacrificed, no damage', zone(t, c) === 'graveyard' && life(t, 1) === l1 - 3);
}

section('Krovikan Horror');
for (const above of ['creature', 'other', 'below']) {
  const t = base();
  const under = above === 'below' ? GY(t, 0, BEAR('Under')) : null;
  const h = GY(t, 0, sp('Krovikan Horror', 'Creature — Horror Spirit', 'At the beginning of the end step, if this card is in your graveyard with a creature card directly above it, you may return this card to your hand.\n{1}, Sacrifice a creature: This creature deals 1 damage to any target.', { p: '2', t: '2' }));
  if (above === 'creature') GY(t, 0, BEAR('Top'));
  if (above === 'other') { GY(t, 0, sp('Rite', 'Instant', '')); GY(t, 0, BEAR('Higher')); }
  t.game.phase = 'end'; fire(t, { type: 'end-step', playerId: pid(t, 1), controllerId: pid(t, 1) });
  check(`${above}: ${above === 'creature' ? 'returns' : 'stays'}`, zone(t, h) === (above === 'creature' ? 'hand' : 'graveyard'), `${zone(t, h)} ${under ? zone(t, under) : ''}`);
}

section('Pardic Dragon');
for (const yes of ['yes', 'no']) {
  const t = base(); main(t);
  const d = mk(t, 0, 'exile', sp('Pardic Dragon', 'Creature — Dragon', 'Flying\n{R}: This creature gets +1/+0 until end of turn.\nSuspend 2\u2014{R}{R}\nWhenever an opponent casts a spell, if this card is suspended, that player may put a time counter on this card.', { p: '4', t: '4', keywords: ['Flying', 'Suspend'] }));
  d.suspended = true; d.counters = { time: 2 };
  fire(t, { type: 'spell-cast', playerId: pid(t, 1), controllerId: pid(t, 1), sourceId: 'x1', typeLine: 'Instant' }, q(/pardic/, yes));
  check(`opponent casts, ${yes}`, now(t, d).counters.time === (yes === 'yes' ? 3 : 2) && seen(/pardic/)[0]?.playerId === pid(t, 1), `${now(t, d).counters.time} ${seen(/pardic/).length}`);
  fire(t, { type: 'spell-cast', playerId: pid(t, 0), controllerId: pid(t, 0), sourceId: 'x2', typeLine: 'Instant' }, q(/pardic/, 'yes'));
  check('my own spell does nothing', !seen(/pardic/).length);
}

section('Creature Bond');
{
  const t = base(); const host = perm(t, 1, BEAR('Bonded', { p: '2', t: '5' })); const a = perm(t, 0, sp('Creature Bond', 'Enchantment — Aura', 'Enchant creature\nWhen enchanted creature dies, this Aura deals damage equal to that creature\u2019s toughness to the creature\u2019s controller.', { keywords: ['Enchant'] })); attach(t, a, host);
  const l0 = life(t, 0), l1 = life(t, 1);
  die(t, host);
  check('its controller takes its toughness', life(t, 1) === l1 - 5 && life(t, 0) === l0, `${l1 - life(t, 1)} ${l0 - life(t, 0)}`);
}

section('Erica Ortegas');
for (const give of [true, false]) {
  const t = base(); main(t);
  const e = perm(t, 0, sp('Erica Ortegas, Plucky Pilot', 'Legendary Creature — Human Pilot', 'Haste\nWhenever Erica Ortegas becomes tapped, you may put a land card from your hand onto the battlefield. If you do, return a land you control to its owner\u2019s hand at the beginning of the next end step.', { p: '3', t: '3', keywords: ['Haste'] }));
  const old = perm(t, 0, sp('Old Land', 'Land', '')); const fresh = mk(t, 0, 'hand', sp('Fresh Land', 'Land', ''));
  e.tapped = true;
  fire(t, eventOf(t, 'tapped', e), q(/erica/, give ? fresh.instanceId : 'none'));
  check(`land ${give ? 'enters' : 'stays in hand'}`, zone(t, fresh) === (give ? 'battlefield' : 'hand'), zone(t, fresh));
  t.game.phase = 'end'; fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }, q(/bounce/, old.instanceId));
  check(`end step: ${give ? 'the chosen land returns' : 'nothing returns'}`, zone(t, old) === (give ? 'hand' : 'battlefield'), `${zone(t, old)} ${zone(t, fresh)}`);
}

section('T\u2019Pring');
for (const yes of [true, false]) {
  const t = base(); main(t);
  const mine = perm(t, 0, BEAR('Ally', { p: '3', t: '3' })), foe = perm(t, 1, BEAR('Foe', { p: '3', t: '3' }));
  const p = perm(t, 0, sp("T'Pring, Never Parted", 'Legendary Creature — Vulcan Citizen', "Kal-if-fee \u2014 When T'Pring enters, choose another target creature you control and target creature an opponent controls. You may have the chosen creatures fight each other. Whenever a creature that fought this way dies this turn, you draw a card.", { p: '4', t: '4' }));
  const before = lib(t, 0).length;
  fire(t, eventOf(t, 'enters-battlefield', p), many(d => (d.kind === 'confirm' ? yes : undefined), d => (d.options?.some(o => o.id === 'yes' || o.id === true) ? d.options[yes ? 0 : 1].id : undefined), d => d.options?.find(o => o.id === mine.instanceId || o.id === foe.instanceId)?.id));
  check(`fight=${yes}`, (zone(t, mine) === 'graveyard') === yes && (zone(t, foe) === 'graveyard') === yes, `${zone(t, mine)} ${zone(t, foe)} ${asked.map(d => d.kind + ':' + d.prompt).join(' / ')}`);
  check(`fight=${yes}: ${yes ? 'two cards' : 'none'} drawn`, before - lib(t, 0).length === (yes ? 2 : 0), String(before - lib(t, 0).length));
}

section('Hakim');
{
  const t = base(); main(t);
  const text = 'Flying\n{U}{U}: Return target Aura card from your graveyard to the battlefield attached to Hakim. Activate only during your upkeep and only if Hakim isn\u2019t enchanted.\n{U}{U}, {T}: Destroy all Auras attached to Hakim.';
  const h = perm(t, 0, sp('Hakim, Loreweaver', 'Legendary Creature — Human Wizard', text, { p: '2', t: '4', keywords: ['Flying'] }));
  const wings = GY(t, 0, sp('Wings', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.', { keywords: ['Enchant'] }));
  const landAura = GY(t, 0, sp('Roots', 'Enchantment — Aura', 'Enchant land', { keywords: ['Enchant'] }));
  t.game.phase = 'precombat-main'; mana(t);
  check('not outside upkeep', !activateFrom(t, h, /Return/).ok);
  mana(t); t.game.phase = 'upkeep';
  const r = activateFrom(t, h, /Return/, d => d.options?.find(o => o.id === wings.instanceId)?.id);
  check('the Aura comes back attached to Hakim', r.ok && zone(t, wings) === 'battlefield' && now(t, wings).attachedTo === h.instanceId && pow(t, h) === 3, `${r.error} ${zone(t, wings)} ${pow(t, h)}`);
  mana(t); const again = activateFrom(t, h, /Return/);
  check('not while enchanted', !again.ok && zone(t, landAura) === 'graveyard', String(again.error));
  t.game.phase = 'precombat-main'; mana(t); h.enteredTurn = -1; h.controlSinceTurn = -1;
  const x = activateFrom(t, h, /Destroy all/);
  check('the Auras on Hakim are destroyed', x.ok && zone(t, wings) === 'graveyard' && pow(t, h) === 2, `${x.error} ${zone(t, wings)}`);
}

section('Touch of Vitae, Run Wild, Divergent Growth');
{
  const t = base(); const b = perm(t, 0, BEAR('Runner')); b.tapped = true;
  cast(t, sp('Touch of Vitae', 'Instant', 'Until end of turn, target creature gains haste and "{0}: Untap this creature. Activate only once."\nDraw a card at the beginning of the next turn\u2019s upkeep.'), d => d.options?.find(o => o.id === b.instanceId)?.id);
  syncAttachments(t.game);
  const before = lib(t, 0).length;
  check('haste', hasKw(t, b, 'haste'));
  const r = activateFrom(t, b, /Untap/);
  check('untaps once', r.ok && !now(t, b).tapped, String(r.error));
  now(t, b).tapped = true; check('not twice', !activateFrom(t, b, /Untap/).ok && now(t, b).tapped);
  check('no card yet', lib(t, 0).length === before);
  t.game.turnNumber += 1; t.game.phase = 'upkeep'; fire(t, { type: 'upkeep', playerId: pid(t, 1), controllerId: pid(t, 1) });
  check('a card at the next upkeep', before - lib(t, 0).length === 1);
  syncAttachments(t.game);
  check('the ability is gone next turn', !abilityRows(t.game, t.P(0), now(t, b)).some(x => /Untap/.test(x.ability.text)));
}
{
  const t = base(); const b = perm(t, 0, BEAR('Runner'));
  cast(t, sp('Run Wild', 'Instant', 'Until end of turn, target creature gains trample and "{G}: Regenerate this creature."'), d => d.options?.find(o => o.id === b.instanceId)?.id);
  syncAttachments(t.game); mana(t);
  check('trample', hasKw(t, b, 'trample'));
  const r = activateFrom(t, b, /Regenerate/);
  moveCard(t.game, b.instanceId, 'battlefield', {});
  check('can regenerate', r.ok, String(r.error));
}
{
  const t = base(); const land = perm(t, 0, sp('Wastes', 'Land', '')), theirs = perm(t, 1, sp('Wastes', 'Land', ''));
  cast(t, sp('Divergent Growth', 'Instant', 'Until end of turn, lands you control gain "{T}: Add one mana of any color."'));
  syncAttachments(t.game);
  check('my land gets the mana ability, theirs does not', abilityRows(t.game, t.P(0), now(t, land)).some(x => /Add one mana/.test(x.ability.text)) && !abilityRows(t.game, t.P(1), now(t, theirs)).some(x => /Add one mana/.test(x.ability.text)), JSON.stringify(land.grantedText));
}

section('Elephant Resurgence');
{
  const t = base(); GY(t, 0, BEAR('A')); GY(t, 0, BEAR('B')); GY(t, 1, BEAR('C')); GY(t, 1, BEAR('D')); GY(t, 1, BEAR('E'));
  cast(t, sp('Elephant Resurgence', 'Sorcery', 'Each player creates a green Elephant creature token. Those creatures have "This token\u2019s power and toughness are each equal to the number of creature cards in its controller\u2019s graveyard."'));
  const el = i => bf(t, i).find(c => def(t, c) === 'Elephant');
  check('each player has an Elephant sized by their own graveyard', el(0) && el(1) && pow(t, el(0)) === 2 && tough(t, el(1)) === 3, el(0) && `${pow(t, el(0))} ${tough(t, el(1))}`);
}

done();
