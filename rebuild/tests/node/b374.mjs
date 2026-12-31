// Card rules batch 90 (agent A): each new wording played through the real game.   node tests/node/b374.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(90);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { compileEffectText, moveCard, definitionFor, applyEffects } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { goadersOf } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { effectRunsByItself, castText } from '../../src/game/ops.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { untapStep } from '../../src/game/flow.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b374-def-${++uid}`;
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
const inLib = (t, i, c) => has(lib(t, i), c);
const card = (name, type, text = '', x = {}) => SC(name, type, text, x);
const LAND = () => card('Test Isle', 'Land');
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const enter = (t, c, pick) => fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: c.definitionId }, pick);
const mana = (t, i = 0) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: pid(t, i), color: c, delta: 30, amount: 30 }); };
const life = (t, i = 0) => t.P(i).life;
/** Cast a card from P0's hand through the real game. */
const cast = (t, s, pick) => {
  const c = mk(t, 0, 'hand', { ...s, mana_cost: s.mana_cost || '{1}' }); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  if (!r.ok) console.log('cast: ' + r.error);
  return { c, r };
};


const pow = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game);
const zone = (t, c) => t.game.players.flatMap(p => [['battlefield', p.deck.battlefield], ['graveyard', p.deck.graveyard], ['exile', p.deck.exile], ['hand', p.deck.hand], ['library', p.deck.remainingLibrary], ['phasedOut', p.deck.phasedOut]]).find(([, a]) => (a || []).some(x => x.instanceId === c.instanceId))?.[0];
const sp = (name, type, text, x = {}) => SC(name, type, text, x);
const GY = (t, i, s) => mk(t, i, 'graveyard', s);
const cre = (name, type = 'Creature — Bear', x = {}) => SC(name, type, x.text || '', { p: '2', t: '2', ...x });
const say = map => d => { for (const [re, v] of Object.entries(map)) if (new RegExp(re).test(d.key)) return typeof v === 'function' ? v(d) : v; return undefined; };
const endTurnOf = (t, i) => { if (t.game.activePlayerId !== pid(t, i)) { advanceTurn(t.game); } advanceTurn(t.game); };
const step = (t, i) => { t.game.activePlayerId = pid(t, i); };

const pick = map => d => { for (const [re, v] of Object.entries(map)) if (new RegExp(re, 'i').test(`${d.key} ${d.title} ${d.prompt}`)) return typeof v === 'function' ? v(d) : v; return undefined; };
const free = x => ({ ...x, color_identity: [] });
const castBy = (t, i, c, p) => { const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i)); if (r.ok) settle(t, p); else console.log('cast: ' + r.error); return r; };
const attack = (t, attackers, defender) => { t.game.combatState = { attackers: attackers.map(c => ({ instanceId: c.instanceId, playerId: c.controllerId, defenderId: defender })), defenders: [defender], blocks: {} }; };
const block = (t, i, blocker, attacker) => { t.game.combatState.blocks = { [pid(t, i)]: { assignments: [{ blockerId: blocker.instanceId, attackerId: attacker.instanceId }] } }; };
const dmg = (t, source, target, amount) => applyEffects(t.game, source.controllerId, [{ kind: 'damage', amount, targetId: target }], { sourceId: source.instanceId, onEvent: e => queueTriggers(t.game, e) });

section('flash static lines are no longer glued to the trigger above them');
{
  const t = base(); main(t);
  const BLUR = 'When this enchantment enters, draw a card.\nYou may cast Hero spells as though they had flash.';
  const b = perm(t, 0, 'Blur of Heroism', 'Enchantment', BLUR);
  const h = hand(t); enter(t, b);
  check('the enters trigger still draws', hand(t) === h + 1, `${h} -> ${hand(t)}`);
  const hero = mk(t, 0, 'hand', card('Cape', 'Creature — Human Hero', '', { p: '2', t: '2', cost: '{1}' })), bear = mk(t, 0, 'hand', BEAR('Plain', { cost: '{1}' }));
  t.game.activePlayerId = pid(t, 1); t.game.phase = 'precombat-main'; mana(t); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const rh = t.ctl.dispatch({ type: 'play', instanceId: hero.instanceId }, t.as(0)); check('a Hero spell has flash', rh.ok, rh.error); if (!rh.ok) { const { staticFlashB192C } = await import('../../src/engine/effects-b192C.js'); const { playCheck } = await import('../../src/game/legal.js'); console.log(staticFlashB192C(t.game, t.P(0), definitionFor(t.game, hero)), JSON.stringify(definitionFor(t.game, hero)).slice(0, 300), JSON.stringify(playCheck(t.game, t.P(0), hero)).slice(0,500)); }
  settle(t); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  check('another creature does not', !t.ctl.dispatch({ type: 'play', instanceId: bear.instanceId }, t.as(0)).ok);
}

section('Honorable Passage and Deflecting Palm');
const PASSAGE = "The next time a source of your choice would deal damage to any target this turn, prevent that damage. If damage from a red source is prevented this way, Honorable Passage deals that much damage to the source's controller.";
for (const colour of ['R', 'G']) {
  const t = base(); main(t);
  const foe = creature(t, 1, 'Ogre', 4, 4, 'Creature — Ogre', { colors: [colour] }), mine = creature(t, 0, 'Squire');
  const l = life(t, 1);
  cast(t, free(sp('Honorable Passage', 'Instant', PASSAGE, { colors: ['W'] })), pick({ source: foe.instanceId, 'target0|any target|choose': d => d.options.find(o => o.id === mine.instanceId)?.id }));
  dmg(t, foe, mine.instanceId, 4);
  check(`${colour}: the damage is prevented`, Number(mine.damageMarked || 0) === 0 && has(bf(t, 0), mine), `${mine.damageMarked}`);
  check(colour === 'R' ? 'a red source takes it back on its controller' : 'a green source does not', life(t, 1) === (colour === 'R' ? l - 4 : l), `${l} -> ${life(t, 1)}`);
}
{
  const t = base(); main(t);
  const PALM = "The next time a source of your choice would deal damage to you this turn, prevent that damage. If damage is prevented this way, Deflecting Palm deals that much damage to that source's controller.";
  const foe = creature(t, 1, 'Ogre', 4, 4, 'Creature — Ogre');
  cast(t, free(sp('Deflecting Palm', 'Instant', PALM, { colors: ['R', 'W'] })), pick({ source: foe.instanceId }));
  const me = life(t), them = life(t, 1);
  t.game.activePlayerId = pid(t, 1); foe.controlSinceTurn = -1;
  t.game.phase = 'declare-attackers';
  attack(t, [foe], pid(t, 0));
  const { resolveCombat } = await import('../../src/engine/combat.js');
  resolveCombat(t.game, { onEvent: e => queueTriggers(t.game, e) });
  check('combat damage is prevented', life(t) === me, `${me} -> ${life(t)}`);
  check('and dealt back to the attacker\'s controller', life(t, 1) === them - 4, `${them} -> ${life(t, 1)}`);
}

section('redirected combat damage');
{
  const DANCER = '{2}{W}: The next time target attacking creature would deal combat damage to this creature this turn, that creature deals that damage to itself instead.';
  const t = base(); t.game.activePlayerId = pid(t, 1); t.game.phase = 'declare-blockers';
  const dancer = perm(t, 0, 'Shield Dancer', 'Creature — Human Rebel', DANCER, { p: '1', t: '3' });
  const foe = creature(t, 1, 'Ogre', 3, 3, 'Creature — Ogre');
  attack(t, [foe], pid(t, 0)); block(t, 0, dancer, foe); mana(t);
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const r = activate(t, dancer, /next time target attacking/, pick({ '.': foe.instanceId }));
  check('activates', r.ok, r.error);
  const { resolveCombat } = await import('../../src/engine/combat.js');
  resolveCombat(t.game, { onEvent: e => queueTriggers(t.game, e) }); settle(t);
  check('the dancer takes nothing', has(bf(t, 0), dancer) && !Number(dancer.damageMarked || 0), `${dancer.damageMarked}`);
  check('the attacker takes its own 3 and the dancer\'s 1', !has(bf(t, 1), foe), `${foe.damage}`);
}
{
  const SOL = '{0}: The next time this creature would deal combat damage to an opponent this turn, it deals that damage to target creature instead.';
  const t = base(); main(t); t.game.phase = 'declare-attackers';
  const g = perm(t, 0, 'Soltari Guerrillas', 'Creature — Soltari Soldier', SOL, { p: '3', t: '2' });
  const foe = creature(t, 1, 'Ogre', 3, 3, 'Creature — Ogre');
  const them = life(t, 1);
  attack(t, [g], pid(t, 1)); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const r = activate(t, g, /next time this creature/, pick({ '.': foe.instanceId }));
  check('activates', r.ok, r.error);
  const { resolveCombat } = await import('../../src/engine/combat.js');
  resolveCombat(t.game, { onEvent: e => queueTriggers(t.game, e) }); settle(t);
  check('the opponent takes nothing', life(t, 1) === them, `${them} -> ${life(t, 1)}`);
  check('the creature takes the 3 instead', !has(bf(t, 1), foe), `${foe.damage}`);
}

section('Sentinel');
{
  const SEN = "{0}: This creature's base toughness becomes equal to 1 plus the power of target creature blocking or blocked by this creature. (This effect lasts indefinitely.)";
  const t = base(); main(t); t.game.phase = 'declare-blockers';
  const s = perm(t, 0, 'Sentinel', 'Artifact Creature — Shapeshifter', SEN, { p: '1', t: '1' });
  const foe = creature(t, 1, 'Ogre', 5, 5, 'Creature — Ogre'), other = creature(t, 1, 'Idle', 7, 7);
  attack(t, [s], pid(t, 1)); block(t, 1, foe, s); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  let offered = null;
  const r = activate(t, s, /base toughness/, d => { offered = d.options?.map(o => o.id); return foe.instanceId; });
  check('activates', r.ok, r.error);
  check('only the creature blocking it is offered', offered === null || (offered.length === 1 && offered[0] === foe.instanceId), JSON.stringify(offered));
  check('toughness is 1 + 5', effectiveToughness(s, definitionFor(t.game, s), t.game) === 6, `${effectiveToughness(s, definitionFor(t.game, s), t.game)}`);
  endTurnOf(t, 0);
  check('and stays after the turn', effectiveToughness(s, definitionFor(t.game, s), t.game) === 6);
}

section('Unstable Shapeshifter');
{
  const US = 'Whenever another creature enters, this creature becomes a copy of that creature, except it has this ability.';
  const t = base(); main(t);
  const s = perm(t, 0, 'Unstable Shapeshifter', 'Creature — Shapeshifter', US, { p: '0', t: '1' });
  const a = creature(t, 1, 'Ogre', 5, 4, 'Creature — Ogre', { text: 'Flying', keywords: ['Flying'] });
  enter(t, a);
  check('becomes a copy of the creature that entered', def(t, s) === 'Ogre' && pow(t, s) === 5 && cardHasKeyword(s, definitionFor(t.game, s), 'flying', t.game), `${def(t, s)} ${pow(t, s)}`);
  const b = creature(t, 0, 'Wolf', 3, 3, 'Creature — Wolf');
  enter(t, b);
  check('and keeps the ability: copies the next one', def(t, s) === 'Wolf' && pow(t, s) === 3, def(t, s));
}

section('Naya Soulbeast');
{
  const NAYA = 'When you cast this spell, each player reveals the top card of their library. This creature enters with X +1/+1 counters on it, where X is the total mana value of all cards revealed this way.\nTrample';
  const t = base(); main(t);
  top(t, 0, [card('Big', 'Sorcery', '', { cmc: 4 })]); top(t, 1, [card('Small', 'Instant', '', { cmc: 2 })]);
  const { c, r } = cast(t, card('Naya Soulbeast', 'Creature — Beast', NAYA, { p: '0', t: '0', keywords: ['Trample'] }));
  check('cast', r.ok, r.error);
  check('it enters with 4 + 2 counters and lives', has(bf(t, 0), c) && c.counters?.['+1/+1'] === 6, `${zone(t, c)} ${JSON.stringify(c.counters)}`);
}

section('Grisly Sigil');
{
  const SIGIL = 'Casualty 1 (As you cast this spell, you may sacrifice a creature with power 1 or greater. When you do, copy this spell and you may choose a new target for the copy.)\nChoose target creature or planeswalker. If it was dealt noncombat damage this turn, Grisly Sigil deals 3 damage to it and you gain 3 life. Otherwise, Grisly Sigil deals 1 damage to it and you gain 1 life.';
  for (const hurt of [false, true]) {
    const t = base(); main(t);
    const foe = creature(t, 1, 'Wall', 1, 9), src = creature(t, 0, 'Pinger');
    if (hurt) dmg(t, src, foe.instanceId, 1);
    const l = life(t);
    cast(t, sp('Grisly Sigil', 'Sorcery', SIGIL), d => /casualty/i.test(`${d.title} ${d.prompt}`) ? 'none' : foe.instanceId);

    check(hurt ? 'after noncombat damage: 3 damage and 3 life' : 'otherwise 1 and 1', Number(foe.damageMarked || 0) === (hurt ? 4 : 1) && life(t) === l + (hurt ? 3 : 1), `${foe.damageMarked} ${l} -> ${life(t)}`);
  }
}

section('Psychic Trance');
{
  const t = base(); main(t);
  const wiz = creature(t, 0, 'Adept', 1, 1, 'Creature — Human Wizard'), bear = creature(t, 0, 'Cub');
  cast(t, sp('Psychic Trance', 'Instant', 'Until end of turn, Wizards you control gain "{T}: Counter target spell."'));
  const rows = c => abilityRows(t.game, t.P(0), c).filter(r => /Counter target spell/.test(r.ability.text));
  check('the Wizard has the ability', rows(wiz).length === 1);
  check('the Bear does not', rows(bear).length === 0);
  const spell = mk(t, 1, 'hand', card('Shock Test', 'Sorcery', 'You gain 5 life.', { cost: '{1}' })); t.game.activePlayerId = pid(t, 1); t.game.phase = 'precombat-main'; mana(t, 1);
  const l = life(t, 1);
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  const played = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(1));
  check('the opponent casts', played.ok, played.error);
  if (t.game.flow.priority?.holderId === pid(t, 1)) t.do(1, { type: 'pass' });
  const r = activate(t, wiz, /Counter target spell/);
  check('the Wizard counters it', r.ok && life(t, 1) === l && zone(t, spell) === 'graveyard', `${r.error} ${life(t, 1)} ${zone(t, spell)}`);
}

section('Stray from History: creature and/or Spacecraft');
{
  const STRAY = "Choose one —\n• Rewrite the Past — Return one or two target creature and/or Spacecraft cards from your graveyard to your hand.\n• Repair the Timeline — Target opponent reveals their hand. You choose a nonland card from it. Exile that card.";
  const t = base(); main(t);
  const a = GY(t, 0, BEAR('Dead Bear')), s = GY(t, 0, card('Ship', 'Artifact — Spacecraft')), x = GY(t, 0, card('Relic', 'Artifact'));
  let ids = null;
  cast(t, sp('Stray from History', 'Sorcery', STRAY), d => { if (/mode/i.test(d.title)) return [0]; if (d.options?.some(o => o.id === a.instanceId)) { ids = d.options.map(o => o.id); return [a.instanceId, s.instanceId]; } return undefined; });
  check('a creature and a Spacecraft are offered, another artifact is not', !!ids && ids.includes(a.instanceId) && ids.includes(s.instanceId) && !ids.includes(x.instanceId), JSON.stringify(ids));
  check('both return', zone(t, a) === 'hand' && zone(t, s) === 'hand', `${zone(t, a)} ${zone(t, s)}`);
}

section('The Lady of Otaria');
{
  const LADY = 'You may tap three untapped Dwarves you control rather than pay this spell\'s mana cost.\nAt the beginning of each end step, if a land you controlled was put into a graveyard from the battlefield this turn, reveal the top four cards of your library. You may put any number of Dwarf cards from among them into your hand. Put the rest on the bottom of your library in a random order.';
  for (const lost of [false, true]) {
    const t = base(); main(t);
    perm(t, 0, 'The Lady of Otaria', 'Legendary Creature — Avatar', LADY, { p: '5', t: '5' });
    const dwarf = top(t, 0, [card('Dwarf One', 'Creature — Dwarf', '', { p: '1', t: '1' }), card('Not A Dwarf', 'Sorcery')]);
    const land = mk(t, 0, 'battlefield', LAND());
    if (lost) die(t, land);
    t.game.phase = 'end-step';
    fire(t, { type: 'end-step', playerId: pid(t, 0) }, d => d.options?.some(o => o.id === dwarf[0].instanceId) ? [dwarf[0].instanceId] : undefined);
    check(lost ? 'a land went to the graveyard: the Dwarf is put into hand' : 'no land lost: nothing happens', zone(t, dwarf[0]) === (lost ? 'hand' : 'library') && zone(t, dwarf[1]) === 'library', zone(t, dwarf[0]));
    if (!lost) check('and nothing is asked', asked.length === 0, asked.map(d => d.title).join());
  }
}

section('Mist of Stagnation');
{
  const MIST = "Permanents don't untap during their controllers' untap steps.\nAt the beginning of each player's upkeep, that player chooses a permanent for each card in their graveyard, then untaps those permanents.";
  const t = base(); main(t);
  perm(t, 0, 'Mist of Stagnation', 'Enchantment', MIST);
  const a = creature(t, 1, 'One'), b = creature(t, 1, 'Two'), c = creature(t, 1, 'Three');
  for (const x of [a, b, c]) x.tapped = true;
  GY(t, 1, BEAR('Gone')); GY(t, 1, BEAR('Gone Too'));
  t.game.activePlayerId = pid(t, 1);
  untapStep(t.game);
  t.game.pendingTriggers = []; t.game.stack = [];   // untapStep's own upkeep step: the trigger is fired by hand below, once
  check('nothing untaps in the untap step', a.tapped && b.tapped && c.tapped);
  t.game.phase = 'upkeep';
  let who = null, many = null;
  fire(t, { type: 'upkeep', playerId: pid(t, 1) }, d => { if (d.kind !== 'choose-many') return undefined; who = d.playerId; many = [d.min, d.max]; return [a.instanceId, c.instanceId]; });
  check('that player chooses two (two cards in their graveyard)', who === pid(t, 1) && many?.[0] === 2 && many?.[1] === 2, `${who} ${many}`);
  check('asked once', asked.filter(d => d.kind === 'choose-many').length === 1, `${asked.length}`);
  check('the chosen ones untap, the third stays tapped', !a.tapped && !c.tapped && b.tapped, `${a.tapped} ${b.tapped} ${c.tapped}`);
}

section('Shape of the Wiitigo');
{
  const SHAPE = 'Enchant creature\nWhen this Aura enters, put six +1/+1 counters on enchanted creature.\nAt the beginning of your upkeep, put a +1/+1 counter on enchanted creature if it attacked or blocked since your last upkeep. Otherwise, remove a +1/+1 counter from it.';
  const t = base(); main(t);
  const host = creature(t, 0, 'Host'), aura = perm(t, 0, 'Shape of the Wiitigo', 'Enchantment — Aura', SHAPE);
  aura.attachedTo = host.instanceId; host.counters = { '+1/+1': 6 };
  const upkeep = turn => { t.game.turnNumber = turn; t.game.activePlayerId = pid(t, 0); t.game.phase = 'upkeep'; fire(t, { type: 'upkeep', playerId: pid(t, 0) }); };
  upkeep(3);
  check('never attacked: a counter is removed', host.counters['+1/+1'] === 5, JSON.stringify(host.counters));
  host.attackedTurn = 3;
  upkeep(5);
  check('attacked after the last upkeep: a counter is added', host.counters['+1/+1'] === 6, JSON.stringify(host.counters));
  upkeep(7);
  check('that attack is too old now: removed', host.counters['+1/+1'] === 5, JSON.stringify(host.counters));
  host.blockedTurn = 8;
  upkeep(9);
  check('blocked on the opponent\'s turn: added', host.counters['+1/+1'] === 6, JSON.stringify(host.counters));
}

section("Eagle's Rescue");
{
  const EAGLE = 'Enchant creature\nEnchanted creature gets +2/+2 and has flying.\n{2}{W/U}{W/U}: Return this card from your graveyard to the battlefield attached to target creature you control with power 1 or less. Activate only as a sorcery.';
  const t = base(); main(t);
  const small = creature(t, 0, 'Small', 1, 1), big = creature(t, 0, 'Big', 3, 3);
  const e = GY(t, 0, card("Eagle's Rescue", 'Enchantment — Aura', EAGLE)); mana(t);
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  let offered = null;
  const r = activate(t, e, /Return this card/, d => { if (d.options?.some(o => o.id === small.instanceId)) { offered = d.options.map(o => o.id); return small.instanceId; } return undefined; });
  check('activates from the graveyard', r.ok, r.error);

  check('only the small creature can be chosen', !offered || !offered.includes(big.instanceId), JSON.stringify(offered));
  check('it returns attached', has(bf(t, 0), e) && e.attachedTo === small.instanceId, `${zone(t, e)} ${e.attachedTo}`);
  check('and gives +2/+2 and flying', pow(t, small) === 3 && cardHasKeyword(small, definitionFor(t.game, small), 'flying', t.game), `${pow(t, small)}`);
}

section('the audit counts these cards, and nothing else changes');
{
  const c = (t) => compileEffectText(t, { sourceName: 'Test Card' }).supported;
  check('a different base-toughness wording stays by hand', !c("This creature's base toughness becomes equal to the power of target creature."));
  check('a land condition alone is not read', !c('If a land you controlled was put into a graveyard from the battlefield this turn, draw a card.'));
}

done();
