// Deadpool, Trading Card (owner, 28 Dec 2026): "As Deadpool enters, you may exchange his text box and another creature's." Real cards, played through
// the real game: cast, reanimated, copied, with an opponent's creature, declined, leaving and coming back, as the commander.   node tests/node/b311.mjs
import { readFileSync } from 'node:fs';
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(311);
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { hasTextSwap } from '../../src/engine/text-box.js';
import { defOf } from '../../src/game/helpers.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';

const CARDS = JSON.parse(readFileSync(new URL('../fixtures/deadpool-cards.json', import.meta.url), 'utf8'));
const DP = 'Deadpool, Trading Card', scry = n => CARDS.find(c => c.name === n);
let uid = 0;
function put(t, i, name, zone = 'battlefield') {
  const d = scryfallToDefinition(scry(name)), id = `b311-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const p = t.P(i), c = p.deck.remainingLibrary.shift();
  Object.assign(c, { definitionId: id, zone, controllerId: p.playerId, enteredTurn: 0, controlSinceTurn: 0, counters: {}, temporaryEffects: [] });
  if ((d.cardFaces || []).length > 1) c.activeFaceIndex = 0;
  p.deck[zone].push(c);
  return c;
}
function setup() {
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll();
  t.autoPass = false;
  for (const p of t.game.players) for (const k of p.commanders) t.game.cardDefinitions[k.cardId] = { ...t.game.cardDefinitions[k.cardId], colorIdentity: ['W', 'U', 'B', 'R', 'G'] };   // any card may be cast
  return t;
}
/** Runs on until nobody has to choose; `pick` = the creature for the exchange (null: declined). Returns the questions asked. */
function settle(t, pick, more = {}) {
  const seen = [];
  for (let n = 0; n < 60; n++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    seen.push(d);
    let v = d.key.includes('text-swap') ? (pick ? pick.instanceId : null) : undefined;
    for (const [k, x] of Object.entries(more)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.kind === 'text' ? 'Elf' : d.options?.[0]?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  return seen;
}
const play = (t, card, i = 0) => { const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(i)); if (!r.ok) throw new Error(r.error); };
const mana = (t, i) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(i).playerId, color: c, delta: 9, amount: 9 }); };
const text = (t, c) => defOf(t.game, c).oracleText;
const pt = (t, c) => `${effectivePower(c, defOf(t.game, c), t.game)}/${effectiveToughness(c, defOf(t.game, c), t.game)}`;
const enter = (t, i, pick, more, zone = 'hand') => { const c = put(t, i, DP, zone); t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' }); const seen = settle(t, pick, more); return { c, seen }; };
const upkeep = (t, i) => { for (let n = 0; n < 12; n++) { const k = t.game.players.findIndex(p => p.playerId === t.game.activePlayerId); t.do(k, { type: 'end-turn' }); settle(t, null); t.discardIfNeeded(k); settle(t, null); if (t.game.players.findIndex(p => p.playerId === t.game.activePlayerId) === i) return; } throw new Error('turn never came'); };
const swapQ = seen => seen.find(d => d.key.includes('text-swap'));

section('cast from hand: exchanged with an opponent\'s creature');
{
  const t = setup(), angel = put(t, 1, 'Serra Angel'), mine = put(t, 0, 'Grizzly Bears'), dp = put(t, 0, DP, 'hand');
  mana(t, 0); play(t, dp);
  const seen = settle(t, angel), q = swapQ(seen);
  check('the player is asked as he enters', !!q, JSON.stringify(seen.map(d => d.key)));
  check('any creature can be chosen, his controller\'s and opponents\'', q?.options.length === 2);
  check('it may be declined', q?.allowNone === true && q.cancellable === false);
  check('Deadpool has flying and vigilance', cardHasKeyword(dp, defOf(t.game, dp), 'Flying', t.game) && cardHasKeyword(dp, defOf(t.game, dp), 'Vigilance', t.game));
  check('the Angel lost them', !cardHasKeyword(angel, defOf(t.game, angel), 'Flying', t.game) && !cardHasKeyword(angel, defOf(t.game, angel), 'Vigilance', t.game));
  check('names, types and size stay', defOf(t.game, dp).name === DP && /Mutant/.test(defOf(t.game, dp).typeLine) && pt(t, dp) === `${scry(DP).power}/${scry(DP).toughness}` && defOf(t.game, angel).name === 'Serra Angel' && pt(t, angel) === '4/4');
  const life = [0, 1, 2].map(i => t.P(i).life);
  upkeep(t, 1);
  check('at the Angel\'s controller\'s upkeep they lose 3 life', t.P(1).life === life[1] - 3, `${t.P(1).life} vs ${life[1]}`);
  upkeep(t, 0);
  check('Deadpool\'s controller loses none', t.P(0).life === life[0], `${t.P(0).life}`);
  const ab = parseActivatedAbilities(defOf(t.game, angel));
  check('the Angel has the sacrifice ability', ab.length === 1 && /Sacrifice this creature/.test(ab[0].text), JSON.stringify(ab.map(a => a.text)));
  upkeep(t, 1); mana(t, 1);
  const hands = [0, 1, 2].map(i => t.P(i).deck.hand.length);
  t.do(1, { type: 'activate', instanceId: angel.instanceId, abilityId: ab[0].id }); settle(t, null);
  check('sacrificing it: each OTHER player draws', [0, 1, 2].every(i => t.P(i).deck.hand.length === hands[i] + (i === 1 ? 0 : 1)), JSON.stringify([hands, [0, 1, 2].map(i => t.P(i).deck.hand.length)]));
  check('in the graveyard it is a printed Serra Angel again', angel.zone === 'graveyard' && /Flying/.test(text(t, angel)));
  check('Deadpool keeps the Angel\'s text', cardHasKeyword(dp, defOf(t.game, dp), 'Flying', t.game));
  check('the other creature was untouched', !mine.textBox);
}

section('declined, and no other creature');
{
  const t = setup(), bear = put(t, 0, 'Serra Angel'), { c, seen } = enter(t, 0, null);
  check('declined: asked, nothing changes', !!swapQ(seen) && hasTextSwap(defOf(t.game, c)) && /Flying/.test(text(t, bear)));
  const life = t.P(0).life; upkeep(t, 0);
  check('he keeps his own upkeep loss', t.P(0).life === life - 3);
  const t2 = setup(), r = enter(t2, 0, null);
  check('no other creature: no question, he enters', !swapQ(r.seen) && r.c.zone === 'battlefield' && !(t2.game.pendingTextSwaps || []).length);
}

section('abilities that work as he enters');
{
  const t = setup(), md = put(t, 0, 'Mulldrifter'), n = t.P(0).deck.hand.length, { c } = enter(t, 0, md);
  check('Mulldrifter: "When this creature enters, draw two cards" works for Deadpool', t.P(0).deck.hand.length === n + 2, `${n} -> ${t.P(0).deck.hand.length}`);
  check('and he flies', cardHasKeyword(c, defOf(t.game, c), 'Flying', t.game));
  const t2 = setup(), sw = put(t2, 1, 'Soul Warden'), l = t2.P(1).life;
  enter(t2, 0, sw);
  check('Soul Warden lost its ability before Deadpool entered: no life', t2.P(1).life === l && t2.P(0).life === 40);
  const t3 = setup(), aa = put(t3, 0, 'Adaptive Automaton'), r = enter(t3, 0, aa, { 'enters:type': 'Mutant' });
  check('"As this creature enters, choose a creature type" is asked too', r.c.chosenCreatureType === 'Mutant', JSON.stringify(r.seen.map(d => d.key)));
  const t4 = setup(), tr = put(t4, 0, 'Triskelion'); tr.counters = { '+1/+1': 3 };
  const r4 = enter(t4, 0, tr);
  check('Triskelion: Deadpool enters with three +1/+1 counters, and Triskelion keeps its own', r4.c.counters['+1/+1'] === 3 && tr.counters['+1/+1'] === 3);
}

section('mana, "dies", numbers from the text');
{
  const t = setup(), elf = put(t, 0, 'Llanowar Elves'); enter(t, 0, null);
  const { c } = enter(t, 1, elf);
  upkeep(t, 1);
  check('Deadpool taps for {G}', parseActivatedAbilities(defOf(t.game, c)).some(a => a.manaAbility));
  check('it counts as available mana for his controller only', t.view(1).players[1].mana.fixed.G + 0 >= 1 && !parseActivatedAbilities(defOf(t.game, elf)).some(a => a.manaAbility), JSON.stringify(t.view(1).players[1].mana));
  const t2 = setup(), ss = put(t2, 0, 'Solemn Simulacrum'), r = enter(t2, 0, ss);
  const n = t2.P(0).deck.hand.length;
  t2.edit({ kind: 'move', instanceId: r.c.instanceId, to: 'graveyard' }); settle(t2, null, { optional: true, confirm: true });
  check('Solemn\'s "when this creature dies, draw a card" works as Deadpool dies', t2.P(0).deck.hand.length === n + 1, `${n} -> ${t2.P(0).deck.hand.length}`);
  check('in the graveyard he is Deadpool again', hasTextSwap(defOf(t2.game, r.c)));
  const n2 = t2.P(0).deck.hand.length;
  t2.edit({ kind: 'move', instanceId: ss.instanceId, to: 'graveyard' }); settle(t2, null);
  check('Solemn dying with Deadpool\'s text draws nothing', t2.P(0).deck.hand.length === n2);
  const t3 = setup(), goyf = put(t3, 1, 'Tarmogoyf');
  enter(t3, 0, goyf);
  for (const name of ['Maro', 'Battle Squadron']) {
    const t4 = setup(), x = put(t4, 0, name), r4 = enter(t4, 0, x), n = name === 'Maro' ? t4.P(0).deck.hand.length : 1;
    check(`${name} without its text is 0/0 and dies`, t4.P(0).deck.graveyard.includes(x));
    check(`${name}'s numbers go with its text`, pt(t4, r4.c) === `${n}/${n}`, `${pt(t4, r4.c)} want ${n}`);
  }
  check('Tarmogoyf without its text is 0/1', pt(t3, goyf) === '0/1', pt(t3, goyf));
}

section('leaving, coming back, a second exchange');
{
  const t = setup(), kr = put(t, 0, 'Krenko, Mob Boss'), a = put(t, 1, 'Serra Angel'), { c } = enter(t, 0, kr);
  check('Krenko\'s ability reads "this creature" on Deadpool', !/Krenko/.test(text(t, c)) && parseActivatedAbilities(defOf(t.game, c)).length === 1, text(t, c));
  t.edit({ kind: 'move', instanceId: c.instanceId, to: 'graveyard' }); settle(t, null);
  check('Deadpool left: Krenko keeps Deadpool\'s text', /you lose 3 life/i.test(text(t, kr)));
  t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' });
  const seen = settle(t, kr);
  check('reanimated: asked again', !!swapQ(seen));
  check('taking his own old text back leaves the same text on both', /you lose 3 life/i.test(text(t, c)) && /you lose 3 life/i.test(text(t, kr)));
  const d2 = enter(t, 1, a);
  check('a second Deadpool exchanges with another creature', /Flying/.test(text(t, d2.c)) && /you lose 3 life/i.test(text(t, a)));
  t.edit({ kind: 'move', instanceId: c.instanceId, to: 'hand' }); settle(t, null);
  check('back in hand he is the printed card', hasTextSwap(defOf(t.game, c)) && !c.textBox);
}

section('reanimation spells, mass reanimation, copies');
{
  const t = setup(), a = put(t, 1, 'Slippery Bogle'), dp = put(t, 0, DP, 'graveyard'), re = put(t, 0, 'Reanimate', 'hand');
  mana(t, 0); play(t, re); const seen = settle(t, a, { target: d => d.options.find(o => o.instanceId === dp.instanceId)?.id });
  check('Reanimate: asked, and hexproof doesn\'t stop it (nothing is targeted)', !!swapQ(seen) && cardHasKeyword(dp, defOf(t.game, dp), 'Hexproof', t.game), JSON.stringify(seen.map(d => d.key)));
  const t2 = setup(), dp2 = put(t2, 0, DP, 'graveyard'), g = put(t2, 0, 'Serra Angel', 'graveyard'), ld = put(t2, 0, 'Living Death', 'hand');
  mana(t2, 0); play(t2, ld); const s2 = settle(t2, null);
  check('Living Death: creatures coming in with him can\'t be picked', dp2.zone === 'battlefield' && g.zone === 'battlefield' && !swapQ(s2), JSON.stringify(s2.map(d => d.key)));
  const t3 = setup(), a3 = put(t3, 1, 'Serra Angel'), r = enter(t3, 0, a3), cc = put(t3, 0, 'Cackling Counterpart', 'hand');
  mana(t3, 0); play(t3, cc); const s3 = settle(t3, null, { target: r.c.instanceId, 'text-swap': null });
  check('a copy of an exchanged Deadpool has his printed text, so it asks (then the legend rule)', !!swapQ(s3) && s3.some(d => d.key === 'legend'), JSON.stringify(s3.map(d => d.key)));
}

section('two faces, undo, and what the players see');
{
  const t = setup(), dv = put(t, 1, 'Delver of Secrets // Insectile Aberration'), { c } = enter(t, 0, dv);
  check('a two-faced creature gives the text of the face it shows', /look at the top card/i.test(text(t, c)) && !/Flying/.test(text(t, c)), text(t, c));
  check('and shows Deadpool\'s text itself', /you lose 3 life/i.test(text(t, dv)));
  const v = t.view(1).players[0].battlefield.find(x => x.id === c.instanceId);
  check('the view carries the new text and where it came from', /look at the top card/i.test(v.textBox?.text || '') && /Delver/.test(v.textBox?.from || ''), JSON.stringify(v.textBox));
  check('a saved game keeps it', /look at the top card/i.test(defOf(JSON.parse(JSON.stringify(t.game)), JSON.parse(JSON.stringify(c))).oracleText));
}

section('the support check no longer calls an unread "As … enters" line automatic');
{
  const sup = (name, type, oracleText) => analyzeDefinitionSupport({ name, typeLine: type, oracleText });
  check('Deadpool is automatic, now that the exchange is built', analyzeDefinitionSupport(scryfallToDefinition(scry(DP))).fullyAutomated);
  check('an unread line is reported', !sup('Phylactery Lich', 'Creature — Zombie', 'As this creature enters, put a phylactery counter on an artifact you control.').fullyAutomated);
  check('a read one is not', sup('X', 'Creature — Golem', 'As this creature enters, choose a creature type.').fullyAutomated && sup('Blood Crypt', 'Land — Swamp Mountain', 'As this land enters, you may pay 2 life. If you don\'t, it enters tapped.').fullyAutomated);
}
done();
