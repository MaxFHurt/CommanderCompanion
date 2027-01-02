// Phase 14 batch 106 (agent B): wordings in effects-b216B.js, played through the real stack.   node tests/node/b421.mjs
import { parseTriggeredAbilities } from '../../src/engine/triggers.js';
import { resolveCombat } from '../../src/engine/combat.js';
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { compileEffectText, applyEffects, moveCard } from '../../src/engine/effects.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { attach } from '../../src/game/attachments.js';
import { defOf } from '../../src/game/helpers.js';
import { castText } from '../../src/game/ops.js';

const CARDS = Object.fromEntries([{"name":"Carom","mana_cost":"{1}{W}","type_line":"Instant","oracle_text":"The next 1 damage that would be dealt to target creature this turn is dealt to another target creature instead.\nDraw a card.","colors":["W"],"keywords":[],"cmc":2,"layout":"normal"},{"name":"Soul of Shandalar","mana_cost":"{4}{R}{R}","type_line":"Creature — Avatar","oracle_text":"First strike\n{3}{R}{R}: This creature deals 3 damage to target player or planeswalker and 3 damage to up to one target creature that player or that planeswalker's controller controls.\n{3}{R}{R}, Exile this card from your graveyard: It deals 3 damage to target player or planeswalker and 3 damage to up to one target creature that player or that planeswalker's controller controls.","colors":["R"],"keywords":["First strike"],"cmc":6,"layout":"normal","power":"6","toughness":"6"},{"name":"Mistform Mask","mana_cost":"{1}{U}","type_line":"Enchantment — Aura","oracle_text":"Enchant creature\n{1}: Enchanted creature becomes the creature type of your choice until end of turn.","colors":["U"],"keywords":["Enchant"],"cmc":2,"layout":"normal"},{"name":"Clay Champion","mana_cost":"{X}{4}","type_line":"Artifact Creature — Construct","oracle_text":"This creature enters with three +1/+1 counters on it for each {G}{G} spent to cast it.\nWhen this creature enters, choose up to two other target creatures you control. For each {W}{W} spent to cast this creature, put a +1/+1 counter on each of them.","colors":[],"keywords":[],"cmc":4,"layout":"normal","power":"2","toughness":"2"},{"name":"Goblin Flectomancer","mana_cost":"{U}{R}{R}","type_line":"Creature — Goblin Wizard","oracle_text":"Sacrifice this creature: You may change the targets of target instant or sorcery spell.","colors":["R","U"],"keywords":[],"cmc":3,"layout":"normal","power":"2","toughness":"2"},{"name":"Goblin Psychopath","mana_cost":"{3}{R}","type_line":"Creature — Goblin Mutant","oracle_text":"Whenever this creature attacks or blocks, flip a coin. If you lose the flip, the next time it would deal combat damage this turn, it deals that damage to you instead.","colors":["R"],"keywords":[],"cmc":4,"layout":"normal","power":"5","toughness":"5"},{"name":"Dismantle","mana_cost":"{2}{R}","type_line":"Sorcery","oracle_text":"Destroy target artifact. If that artifact had counters on it, put that many +1/+1 counters or charge counters on an artifact you control.","colors":["R"],"keywords":[],"cmc":3,"layout":"normal"},{"name":"Lava Burst","mana_cost":"{X}{R}","type_line":"Sorcery","oracle_text":"Lava Burst deals X damage to any target. If Lava Burst would deal damage to a creature, that damage can't be prevented or dealt instead to another permanent or player.","colors":["R"],"keywords":[],"cmc":1,"layout":"normal"},{"name":"Break Out","mana_cost":"{R}{G}","type_line":"Sorcery","oracle_text":"Look at the top six cards of your library. You may reveal a creature card from among them. If that card has mana value 2 or less, you may put it onto the battlefield and it gains haste until end of turn. If you didn't put the revealed card onto the battlefield this way, put it into your hand. Put the rest on the bottom of your library in a random order.","colors":["G","R"],"keywords":[],"cmc":2,"layout":"normal"},{"name":"Oath of Ghouls","mana_cost":"{1}{B}","type_line":"Enchantment","oracle_text":"At the beginning of each player's upkeep, that player chooses target player whose graveyard has fewer creature cards in it than their graveyard does and is their opponent. The first player may return a creature card from their graveyard to their hand.","colors":["B"],"keywords":[],"cmc":2,"layout":"normal"},{"name":"Elkin Lair","mana_cost":"{3}{R}","type_line":"World Enchantment","oracle_text":"At the beginning of each player's upkeep, that player exiles a card at random from their hand. The player may play that card this turn. At the beginning of the next end step, if the player hasn't played the card, they put it into their graveyard.","colors":["R"],"keywords":[],"cmc":4,"layout":"normal"},{"name":"Thijarian Witness","mana_cost":"{1}{G}","type_line":"Creature — Alien Cleric","oracle_text":"Flash\nBear Witness — Whenever another creature dies, if it was attacking or blocking alone, exile it and investigate. (Create a Clue token. It's an artifact with \"{2}, Sacrifice this token: Draw a card.\")","colors":["G"],"keywords":["Investigate","Bear Witness","Flash"],"cmc":2,"layout":"normal","power":"0","toughness":"4"},{"name":"Kianne, Dean of Substance // Imbraham, Dean of Theory","type_line":"Legendary Creature — Elf Druid // Legendary Creature — Bird Wizard","keywords":["Flying"],"cmc":3,"layout":"modal_dfc","card_faces":[{"name":"Kianne, Dean of Substance","mana_cost":"{2}{G}","type_line":"Legendary Creature — Elf Druid","oracle_text":"{T}: Exile the top card of your library. If it's a land card, put it into your hand. Otherwise, put a study counter on it.\n{4}{G}: Create a 0/0 green and blue Fractal creature token. Put a +1/+1 counter on it for each different mana value among nonland cards you own in exile with study counters on them.","colors":["G"],"power":"2","toughness":"2"},{"name":"Imbraham, Dean of Theory","mana_cost":"{2}{U}{U}","type_line":"Legendary Creature — Bird Wizard","oracle_text":"Flying\n{X}{U}{U}, {T}: Exile the top X cards of your library and put a study counter on each of them. Then you may put a card you own in exile with a study counter on it into your hand.","colors":["U"],"power":"3","toughness":"3"}]},{"name":"Wormfang Crab","mana_cost":"{3}{U}","type_line":"Creature — Nightmare Crab","oracle_text":"This creature can't be blocked.\nWhen this creature enters, an opponent chooses a permanent you control other than this creature and exiles it.\nWhen this creature leaves the battlefield, return the exiled card to the battlefield under its owner's control.","colors":["U"],"keywords":[],"cmc":4,"layout":"normal","power":"3","toughness":"6"},{"name":"Grime Gorger","mana_cost":"{2}{B}{G}","type_line":"Creature — Horror","oracle_text":"Menace\nWhenever this creature attacks, exile up to one card of each card type from defending player's graveyard. Put a +1/+1 counter on this creature for each card exiled this way.","colors":["B","G"],"keywords":["Menace"],"cmc":4,"layout":"normal","power":"3","toughness":"3"}].map(x => [x.name, x]));
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b421-def-${++uid}`;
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

const counters = (t, c, k) => Number(now(t, c)?.counters?.[k] || 0);
const ev = (t, e) => { queueTriggers(t.game, e); };
const settle = (t, pick, log) => flow(t, pick, log);
const toEndStep = (t, pick, log = []) => { ev(t, { type: 'end-step', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); flow(t, pick, log); };
const deck = (t, i, name) => mk(t, i, 'library', SC(name, 'Creature — Bear', '', { p: '1', t: '1' }));

const die = (t, c) => moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => ev(t, e) });
const attackers = (t, who, c, defender = pid(t, 1)) => ev(t, { type: 'attackers-declared', controllerId: who, attackers: c.map(x => x.instanceId), defenders: [defender], amount: undefined });
section('audit: the cards are read');
for (const n of Object.keys(CARDS)) {
  const p = scryfallToDefinition({ color_identity: [], ...CARDS[n] }), d = /Instant|Sorcery/.test(p.typeLine) ? { ...p, oracleText: castText(p.oracleText) } : p;
  const r = analyzeDefinitionSupport(d);
  const gaps = r.unsupported.filter(u => !/^Static: /.test(u));   // spell lines are judged by the full audit
  check(n, !gaps.length && r.spell.supported, gaps.join(' | '));
}
const S = (t, i, n, type, text = '', x = {}) => mk(t, i, x.zone || 'battlefield', SC(n, type, text, x));
const art = (t, i, n, x = {}) => S(t, i, n, 'Artifact', '', x);
const opt = id => d => (d.options?.some(o => o.id === id) ? id : undefined);
const ids = d => (d.options || []).map(o => o.id);
const cre = (t, i, n, mv = 2, zone = 'graveyard') => mk(t, i, zone, SC(n, 'Creature — Bear', '', { p: '2', t: '2', mv, cost: `{${mv}}` }));
const topOf = (t, i, specs) => { const out = specs.slice().reverse().map(s => mk(t, i, 'library', s)); return out.reverse(); };
const step = (t, e, pick, log = []) => { ev(t, e); flow(t, pick, log); return log; };

section('Carom');
{
  const t = base(); const a = bear(t, 0, 'Mine', 2, 2), b = bear(t, 1, 'Theirs', 2, 3), c = card(t, 'Carom');
  const h = t.P(0).deck.hand.length; const log = [];
  let n = 0; cast(t, c, d => (d.options?.some(o => o.id === a.instanceId) ? (n++ === 0 ? a.instanceId : b.instanceId) : undefined), log);
  check('the second choice does not offer the first creature', log.filter(d => ids(d).includes(b.instanceId)).at(-1) && !ids(log.filter(d => ids(d).includes(b.instanceId)).at(-1)).includes(a.instanceId));
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', amount: 2, targetId: a.instanceId, sourceName: 'Shock' }], {});
  check('1 damage goes to the other creature, 1 stays', Number(now(t, a).damageMarked || 0) === 1 && Number(now(t, b).damageMarked || 0) === 1, `${now(t, a).damageMarked} ${now(t, b).damageMarked}`);
  check('and a card is drawn', t.P(0).deck.hand.length === h, `${h} ${t.P(0).deck.hand.length}`);
}

section('Soul of Shandalar');
for (const grave of [false, true]) {
  const t = base(); const s = card(t, 'Soul of Shandalar', grave ? 'graveyard' : 'battlefield'); const theirs = bear(t, 1, 'Prey', 2, 5), mine = bear(t, 0, 'Own', 2, 5);
  const life = t.P(1).life; const log = [];
  const err = activate(t, s, grave ? 1 : 0, d => (ids(d).includes(pid(t, 1)) ? pid(t, 1) : opt(theirs.instanceId)(d)), log);
  const second = log.find(d => ids(d).includes(theirs.instanceId));
  check(`${grave ? 'graveyard' : 'battlefield'}: 3 to the player and 3 to their creature; my creature is not offered`, !err && t.P(1).life === life - 3 && Number(now(t, theirs).damageMarked || 0) === 3 && second && !ids(second).includes(mine.instanceId) && (!grave || zone(t, s) === 'exile'), `${err} ${life - t.P(1).life} ${now(t, theirs).damageMarked}`);
}
{
  const t = base(); const s = card(t, 'Soul of Shandalar', 'battlefield'); const walker = S(t, 1, 'Walker', 'Legendary Planeswalker — Test'); walker.counters = { loyalty: 5 };
  const theirs = bear(t, 1, 'Prey', 2, 5), mine = bear(t, 0, 'Own', 2, 5);
  activate(t, s, 0, d => (ids(d).includes(walker.instanceId) && ids(d).includes(pid(t, 1)) ? walker.instanceId : opt(mine.instanceId)(d)));
  check("a planeswalker target: a creature of another player takes nothing", counters(t, walker, 'loyalty') === 2 && !Number(now(t, mine).damageMarked || 0) && !Number(now(t, theirs).damageMarked || 0), `${counters(t, walker, 'loyalty')} ${now(t, mine).damageMarked}`);
}

section('Mistform Mask');
{
  const t = base(); const b = bear(t, 0, 'Host'), other = bear(t, 0, 'Other'); const m = card(t, 'Mistform Mask', 'battlefield'); attach(t.game, m.instanceId, b.instanceId);
  activate(t, m, 0, d => (ids(d).includes('Goblin') ? 'Goblin' : d.kind === 'text' ? 'Goblin' : undefined));
  check('the enchanted creature becomes a Goblin (and stops being a Bear)', /Goblin/.test(def(t, b).typeLine) && !/Bear/.test(def(t, b).typeLine) && /Bear/.test(def(t, other).typeLine), def(t, b).typeLine);
}

section('Clay Champion');
for (const white of [4, 1]) {
  const t = base(); const a = bear(t, 0, 'A'), b = bear(t, 0, 'B'), foe = bear(t, 1, 'Foe');
  const c = card(t, 'Clay Champion', 'battlefield'); c.colorCounts = { W: white };
  const log = []; let n = 0;
  flow(t, d => (ids(d).includes(a.instanceId) || ids(d).includes(b.instanceId) ? (n++ === 0 ? a.instanceId : b.instanceId) : undefined), log);
  const want2 = Math.floor(white / 2);
  check(`{W} x${white}: ${want2} counters on each of the two`, counters(t, a, '+1/+1') === want2 && counters(t, b, '+1/+1') === want2 && !counters(t, foe, '+1/+1') && !counters(t, c, '+1/+1'), `${counters(t, a, '+1/+1')} ${counters(t, b, '+1/+1')} ${log.length}`);
  check('itself and opposing creatures are not offered', log.every(d => !ids(d).includes(c.instanceId) && !ids(d).includes(foe.instanceId)));
}

section('Goblin Flectomancer');
{
  const t = base(); const g = card(t, 'Goblin Flectomancer', 'battlefield'); const a = bear(t, 1, 'A', 2, 2), b = bear(t, 1, 'B', 2, 2);
  const bolt = mk(t, 1, 'hand', SC('Zap', 'Instant', 'Zap deals 5 damage to target creature.', { cost: '{R}' })); land(t, 1);
  const pr = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(1));
  for (let n = 0; n < 6 && t.decision(); n++) { const d = t.decision(); t.answer(ids(d).includes(a.instanceId) ? a.instanceId : d.options[0].id); }
  check('the spell waits on the stack and the Goblin\u2019s controller may respond', pr.ok && t.game.stack.length === 1 && t.game.flow.priority?.holderId === pid(t, 0), `${pr.error} ${t.game.stack.length} ${t.game.flow.priority?.holderId}`);
  const r = t.ctl.dispatch({ type: 'activate', instanceId: g.instanceId, abilityId: parseActivatedAbilities(def(t, g))[0].id }, t.as(0));
  flow(t, d => opt(b.instanceId)(d) ?? (d.kind === 'confirm' ? true : undefined));
  check('the spell is turned to the other creature', r.ok && zone(t, g) === 'graveyard' && zone(t, b) === 'graveyard' && zone(t, a) === 'battlefield', `${r.error} ${zone(t, a)} ${zone(t, b)}`);
}

section('Goblin Psychopath');
for (const won of [false, true]) {
  const t = base(); const g = card(t, 'Goblin Psychopath', 'battlefield'); const life0 = t.P(0).life, life1 = t.P(1).life;
  const real = Math.random; const c = compileEffectText(parseTriggeredAbilities(def(t, g))[0].effect, { sourceName: 'Goblin Psychopath' });
  Math.random = () => (won ? 0.1 : 0.9);
  applyEffects(t.game, pid(t, 0), c.effects, { sourceId: g.instanceId });
  Math.random = real;
  const lost = (now(t, g).temporaryEffects || []).some(e => e.kind === 'b216B-self-damage');
  t.game.combatState = { attackers: [{ instanceId: g.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1), targetId: null }], blocks: {} };
  now(t, g).attacking = pid(t, 1);
  resolveCombat(t.game, { attackerPlayerId: pid(t, 0) });
  const a = life0 - t.P(0).life, b = life1 - t.P(1).life;
  const pw = effectivePower(now(t, g) || g, def(t, g), t.game);
  check(won ? 'won flip: the defender takes the combat damage' : 'lost flip: its controller takes it', lost === !won && (won ? a === 0 && b === pw : a === pw && b === 0), `${a} ${b} lost=${lost}`);
}

section('Dismantle');
for (const had of [3, 0]) {
  const t = base(); const prey = art(t, 1, 'Prey'), keep = art(t, 0, 'Keep'); if (had) prey.counters = { charge: had };
  const s = card(t, 'Dismantle'); const log = [];
  cast(t, s, d => (d.title && ids(d).includes('charge') ? 'charge' : ids(d).includes(prey.instanceId) ? prey.instanceId : opt(keep.instanceId)(d)), log);
  check(had ? 'three counters move to my artifact as charge counters' : 'no counters: nothing is put', zone(t, prey) === 'graveyard' && counters(t, keep, 'charge') === had, `${zone(t, prey)} ${counters(t, keep, 'charge')}`);
}

section('Lava Burst');
for (const creature of [true, false]) {
  const t = base(); const v = bear(t, 1, 'Shielded', 2, 5); v.counters = { shield: 1 };
  const s = card(t, 'Lava Burst'); const life = t.P(1).life;
  cast(t, s, d => (d.kind === 'number' ? 3 : opt(creature ? v.instanceId : pid(t, 1))(d)));
  if (creature) check("damage to a creature can't be prevented (the shield counter does not stop it)", Number(now(t, v).damageMarked || 0) === 3 && t.game.unpreventableTurn !== t.game.turnNumber, String(now(t, v).damageMarked));
  else check('damage to a player is ordinary damage', t.P(1).life === life - 3 && !Number(now(t, v).damageMarked || 0) && t.game.unpreventableTurn === undefined, String(life - t.P(1).life));
}

section('Break Out');
for (const [mv, how] of [[2, 'battlefield'], [2, 'hand'], [5, 'battlefield']]) {
  const t = base(); const [x, bearCard] = topOf(t, 0, [SC('Rock', 'Artifact'), SC('Cub', 'Creature — Bear', '', { p: '2', t: '2', mv, cost: `{${mv}}` })]);
  const s = card(t, 'Break Out'); const log = []; const size = t.P(0).deck.remainingLibrary.length;
  cast(t, s, d => (ids(d).includes('battlefield') ? how : opt(bearCard.instanceId)(d)), log);
  const to = mv <= 2 ? how : 'hand';
  check(`mana value ${mv}, choose ${how}: ${to}`, zone(t, bearCard) === to && zone(t, x) === 'library' && t.P(0).deck.remainingLibrary.length === size - 1 && (to !== 'battlefield' || cardHasKeyword(now(t, bearCard), def(t, bearCard), 'haste', t.game)), `${zone(t, bearCard)} ${size - t.P(0).deck.remainingLibrary.length}`);
}

section('Oath of Ghouls');
for (const mineMore of [true, false]) {
  const t = base(); card(t, 'Oath of Ghouls', 'battlefield'); const a = cre(t, 0, 'Dead A'); cre(t, 0, 'Dead B'); cre(t, 1, 'Dead C'); if (!mineMore) { cre(t, 1, 'Dead D'); cre(t, 1, 'Dead E'); }
  step(t, { type: 'upkeep', playerId: pid(t, 0), activePlayerId: pid(t, 0) }, opt(a.instanceId));
  check(mineMore ? 'an opponent has fewer creature cards: return one' : 'no opponent has fewer: nothing returns', zone(t, a) === (mineMore ? 'hand' : 'graveyard'), zone(t, a));
}

section('Elkin Lair');
for (const play of [false, true]) {
  const t = base(); card(t, 'Elkin Lair', 'battlefield'); const h = S(t, 0, 'Held', 'Artifact', '', { zone: 'hand', cost: '{1}' });
  step(t, { type: 'upkeep', playerId: pid(t, 0), activePlayerId: pid(t, 0) });
  check('the card is exiled at random and may be played', zone(t, h) === 'exile' && !!now(t, h).playPermission, zone(t, h));
  if (play) { const r = t.ctl.dispatch({ type: 'play', instanceId: h.instanceId }, t.as(0)); check('it can be cast from exile', r.ok, r.error); flow(t); }
  toEndStep(t);
  check(play ? 'played: it stays on the battlefield' : 'not played: into the graveyard at the end step', zone(t, h) === (play ? 'battlefield' : 'graveyard'), zone(t, h));
}

section('Thijarian Witness');
for (const how of ['alone', 'two', 'peace', 'blocker', 'after combat']) {
  const t = base(); card(t, 'Thijarian Witness', 'battlefield'); const v = bear(t, 1, 'Victim'), w = bear(t, 1, 'Second'), m = bear(t, 0, 'Mine');
  t.game.phase = how === 'after combat' ? 'postcombat-main' : 'declare-blockers';
  if (how === 'after combat') t.game.combatState = { attackers: [{ instanceId: v.instanceId, defenderId: pid(t, 0) }], blocks: {}, resolved: true };
  if (how === 'alone' || how === 'two') t.game.combatState = { attackers: (how === 'two' ? [v, w] : [v]).map(c => ({ instanceId: c.instanceId, defenderId: pid(t, 0) })), blocks: {} };
  if (how === 'blocker') t.game.combatState = { attackers: [{ instanceId: m.instanceId, defenderId: pid(t, 1) }], blocks: { [pid(t, 1)]: { assignments: [{ blockerId: v.instanceId, attackerId: m.instanceId }] } } };
  const before = t.P(0).deck.battlefield.length;
  die(t, v); flow(t);
  const yes = how === 'alone' || how === 'blocker';
  check(`${how}: ${yes ? 'exiled and a Clue' : 'nothing'}`, zone(t, v) === (yes ? 'exile' : 'graveyard') && t.P(0).deck.battlefield.length === before + (yes ? 1 : 0), `${zone(t, v)} ${t.P(0).deck.battlefield.length - before}`);
}

{
  const t = base(); card(t, 'Thijarian Witness', 'battlefield'); const v = bear(t, 1, 'Attacker', 1, 1), m = bear(t, 0, 'Wall', 3, 3);
  t.game.phase = 'declare-blockers'; t.game.activePlayerId = pid(t, 1); v.attacking = pid(t, 0);
  t.game.combatState = { attackers: [{ instanceId: v.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0), targetId: null }], blocks: { [pid(t, 0)]: { confirmed: true, assignments: [{ attackerId: v.instanceId, blockerId: m.instanceId }] } } };
  const before = t.P(0).deck.battlefield.length;
  resolveCombat(t.game, { attackerPlayerId: pid(t, 1), onEvent: e => ev(t, e) }); flow(t);
  t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 }); flow(t);
  check('a lone attacker killed by combat damage is exiled, with a Clue', zone(t, v) === 'exile' && t.P(0).deck.battlefield.length === before + 1, `${zone(t, v)} ${t.P(0).deck.battlefield.length - before}`);
}

section('Kianne // Imbraham');
{
  const t = base(); const k = card(t, 'Kianne, Dean of Substance // Imbraham, Dean of Theory', 'battlefield');
  const [land1, spell1] = topOf(t, 0, [SC('Top Land', 'Land'), SC('Top Spell', 'Instant', '', { mv: 2 })]);
  activate(t, k, 0); now(t, k).tapped = false;
  activate(t, k, 0); now(t, k).tapped = false;
  check('a land goes to hand, another card is exiled with a study counter', zone(t, land1) === 'hand' && zone(t, spell1) === 'exile' && counters(t, spell1, 'study') === 1, `${zone(t, land1)} ${zone(t, spell1)}`);
  const more = [S(t, 0, 'M2', 'Instant', '', { zone: 'exile', mv: 2 }), S(t, 0, 'M4', 'Sorcery', '', { zone: 'exile', mv: 4 }), S(t, 0, 'Plain', 'Instant', '', { zone: 'exile', mv: 7 })];
  more[0].counters = { study: 1 }; more[1].counters = { study: 1 };
  const n = t.P(0).deck.battlefield.length;
  const err = activate(t, k, 1);
  const tok = t.P(0).deck.battlefield.find(c => /Fractal/.test(def(t, c).typeLine));
  check('the Fractal has one counter for each different mana value (2 and 4)', !err && tok && counters(t, tok, '+1/+1') === 2 && t.P(0).deck.battlefield.length === n + 1, `${err} ${tok && counters(t, tok, '+1/+1')}`);
}
{
  const t = base(); const k = card(t, 'Kianne, Dean of Substance // Imbraham, Dean of Theory', 'battlefield'); k.activeFaceIndex = 1;
  const [x, y, z] = topOf(t, 0, [SC('X1', 'Instant'), SC('X2', 'Instant'), SC('X3', 'Instant')]);
  const err = activate(t, k, 0, d => (d.kind === 'number' ? 2 : opt(y.instanceId)(d)));
  check('Imbraham: exile X with study counters, then take one', !err && zone(t, x) === 'exile' && counters(t, x, 'study') === 1 && zone(t, y) === 'hand' && zone(t, z) === 'library', `${err} ${zone(t, x)} ${zone(t, y)} ${zone(t, z)}`);
}

section('Wormfang Crab');
{
  const t = base(1); const v = bear(t, 0, 'Pet'); const c = card(t, 'Wormfang Crab', 'battlefield'); const log = [];
  flow(t, opt(v.instanceId), log);
  const d = log.find(x => ids(x).includes(v.instanceId));
  check('the opponent chooses, the Crab is not offered, the choice is exiled', d && d.playerId === pid(t, 1) && !ids(d).includes(c.instanceId) && zone(t, v) === 'exile', `${zone(t, v)}`);
  die(t, c); flow(t);
  check('it returns when the Crab leaves', zone(t, v) === 'battlefield', zone(t, v));
}

section('Grime Gorger');
{
  const t = base(); const g = card(t, 'Grime Gorger', 'battlefield');
  const ac = S(t, 1, 'Art Creature', 'Artifact Creature — Golem', '', { zone: 'graveyard' }), cr = cre(t, 1, 'Plain Creature'), ins = S(t, 1, 'Bolt', 'Instant', '', { zone: 'graveyard' }), ins2 = S(t, 1, 'Bolt2', 'Instant', '', { zone: 'graveyard' });
  t.game.combatState = { attackers: [{ instanceId: g.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  ev(t, { type: 'attacks', sourceId: g.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) }); flow(t);
  const gone = [ac, cr, ins, ins2].filter(c => zone(t, c) === 'exile').length;
  check('one card for each type at most (artifact, creature, instant) and that many counters', gone === 3 && counters(t, g, '+1/+1') === 3 && [zone(t, ins), zone(t, ins2)].includes('graveyard'), `${gone} ${counters(t, g, '+1/+1')}`);
}
done();
