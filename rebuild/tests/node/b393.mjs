// Phase 14 batch 96 (agent C): targets with mana value X (rule 601.2b / 608.2b), the March additional cost, a cost
// reduction that depends on the target, and Nissa, Nils, Svella and Floating Shield. Every check casts or activates
// through the real game.   node tests/node/b393.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { settle } from '../../src/game/flow.js';
import { castText } from '../../src/game/ops.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { protectedFrom, candidatesFor } from '../../src/game/requirements.js';
import { responseOptions } from '../../src/game/legal.js';
import { defOf } from '../../src/game/helpers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

const CARDS = {
  "Disembowel": {"name": "Disembowel", "mana_cost": "{X}{B}", "type_line": "Instant", "oracle_text": "Destroy target creature with mana value X.", "colors": ["B"], "keywords": [], "cmc": 1.0, "layout": "normal"},
  "Repeal": {"name": "Repeal", "mana_cost": "{X}{U}", "type_line": "Instant", "oracle_text": "Return target nonland permanent with mana value X to its owner's hand.\nDraw a card.", "colors": ["U"], "keywords": [], "cmc": 1.0, "layout": "normal"},
  "March of Otherworldly Light": {"name": "March of Otherworldly Light", "mana_cost": "{X}{W}", "type_line": "Instant", "oracle_text": "As an additional cost to cast this spell, you may exile any number of white cards from your hand. This spell costs {2} less to cast for each card exiled this way.\nExile target artifact, creature, or enchantment with mana value X or less.", "colors": ["W"], "keywords": [], "cmc": 1.0, "layout": "normal"},
  "Lullmage's Domination": {"name": "Lullmage's Domination", "mana_cost": "{X}{U}{U}{U}", "type_line": "Sorcery", "oracle_text": "This spell costs {3} less to cast if it targets a creature whose controller has eight or more cards in their graveyard.\nGain control of target creature with mana value X.", "colors": ["U"], "keywords": [], "cmc": 3.0, "layout": "normal"},
  "Stolen by the Fae": {"name": "Stolen by the Fae", "mana_cost": "{X}{U}{U}", "type_line": "Sorcery", "oracle_text": "Return target creature with mana value X to its owner's hand. You create X 1/1 blue Faerie creature tokens with flying.", "colors": ["U"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  "Nissa, Genesis Mage": {"name": "Nissa, Genesis Mage", "mana_cost": "{5}{G}{G}", "type_line": "Legendary Planeswalker \u2014 Nissa", "oracle_text": "+2: Untap up to two target creatures and up to two target lands.\n\u22123: Target creature gets +5/+5 until end of turn.\n\u221210: Look at the top ten cards of your library. You may put any number of creature and/or land cards from among them onto the battlefield. Put the rest on the bottom of your library in a random order.", "colors": ["G"], "keywords": [], "loyalty": "5", "cmc": 7.0, "layout": "normal"},
  "Nils, Discipline Enforcer": {"name": "Nils, Discipline Enforcer", "mana_cost": "{2}{W}", "type_line": "Legendary Creature \u2014 Human Cleric", "oracle_text": "At the beginning of your end step, for each player, put a +1/+1 counter on up to one target creature that player controls.\nEach creature with one or more counters on it can't attack you or planeswalkers you control unless its controller pays {X}, where X is the number of counters on that creature.", "colors": ["W"], "keywords": [], "power": "2", "toughness": "2", "cmc": 3.0, "layout": "normal"},
  "Svella, Ice Shaper": {"name": "Svella, Ice Shaper", "mana_cost": "{1}{R}{G}", "type_line": "Legendary Snow Creature \u2014 Troll Warrior", "oracle_text": "{3}, {T}: Create a colorless snow artifact token named Icy Manalith with \"{T}: Add one mana of any color.\"\n{6}{R}{G}, {T}: Look at the top four cards of your library. You may cast a spell from among them without paying its mana cost. Put the rest on the bottom of your library in a random order.", "colors": ["G", "R"], "keywords": [], "power": "2", "toughness": "4", "cmc": 3.0, "layout": "normal"},
  "Floating Shield": {"name": "Floating Shield", "mana_cost": "{2}{W}", "type_line": "Enchantment \u2014 Aura", "oracle_text": "Enchant creature\nAs this Aura enters, choose a color.\nEnchanted creature has protection from the chosen color. This effect doesn't remove this Aura.\nSacrifice this Aura: Target creature gains protection from the chosen color until end of turn.", "colors": ["W"], "keywords": ["Enchant"], "cmc": 3.0, "layout": "normal"},
};

let uid = 0;
const SC = (name, type, x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', cmc: x.mv || 0, type_line: type, oracle_text: x.text || '', colors: x.colors || [], color_identity: [], keywords: [], ...(/Creature/.test(type) ? { power: '2', toughness: '2' } : {}) });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b393-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
const card = (t, n, zone = 'hand', i = 0) => mk(t, i, zone, CARDS[n]);
const land = (t, i) => mk(t, i, 'battlefield', SC(`Prism${++uid}`, 'Land', { text: '{T}: Add one mana of any color.' }));
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  for (let i = 0; i < 10; i++) land(t, 0);
  return t;
}
const def = (t, c) => defOf(t.game, c);
const bear = (t, i, n, mv = 2, x = {}) => mk(t, i, 'battlefield', SC(n, x.type || 'Creature — Bear', { mv, cost: `{${mv}}`, ...x }));
/** Answer every decision with pick(decision) and pass priority until the stack is empty. */
function flow(t, pick, log = []) {
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { log.push(d); const who = t.game.players.findIndex(p => p.playerId === d.playerId); const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: pick(d) }, t.as(who)); if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`); continue; }
    if (t.game.stack.length && t.game.flow.priority?.holderId) { const r = t.ctl.dispatch({ type: 'pass' }, { playerId: t.game.flow.priority.holderId, isHost: false }); if (!r.ok) throw new Error(r.error); continue; }
    break;
  }
  return log;
}
const first = d => (d.options || [])[0]?.id;
const withX = x => d => (d.kind === 'number' ? x : d.kind === 'choose-many' ? (d.options || []).slice(0, d.max).map(o => o.id) : first(d));
const play = (t, c, i = 0) => t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i));
const activate = (t, c, n) => t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: parseActivatedAbilities(def(t, c))[n].id }, t.as(0));
const tapped = t => t.P(0).deck.battlefield.filter(c => c.tapped && /Prism/.test(def(t, c).name)).length;
const labels = d => (d?.options || []).map(o => o.label);

section('audit: the cards are read');
for (const n of Object.keys(CARDS)) {
  const p = scryfallToDefinition({ color_identity: [], ...CARDS[n] }), r = analyzeDefinitionSupport(/Instant|Sorcery/.test(p.typeLine) ? { ...p, oracleText: castText(p.oracleText) } : p);
  check(`${n}: no unread spell, trigger or ability`, !(r.unsupported || []).some(x => /^(Spell|Trigger|Activated):/.test(x)), JSON.stringify(r.unsupported));
}

section('"with mana value X": only legal targets are offered, for the X chosen');
{
  const t = base(); bear(t, 1, 'One', 1); bear(t, 1, 'Two', 2); bear(t, 1, 'Five', 5);
  check('Disembowel is cast', play(t, card(t, 'Disembowel')).ok);
  const log = flow(t, withX(2));
  check('only the mana value 2 creature is offered', JSON.stringify(labels(log.find(d => d.kind !== 'number'))) === '["Two"]', JSON.stringify(log.map(labels)));
  check('it is destroyed', t.names(1, 'graveyard').includes('Two') && t.names(1, 'battlefield').length === 2);
}
section('rule 608.2b: the target is checked again as the spell resolves');
for (const answered of [false, true]) {
  const t = base(); bear(t, 1, 'Two', 2); land(t, 1);
  const zap = mk(t, 1, 'hand', SC('Zap', 'Instant', { cost: '{1}', mv: 1, text: 'Destroy target creature.' }));
  play(t, card(t, 'Repeal'));
  for (let i = 0; i < 4 && t.decision(); i++) t.answer(withX(2)(t.decision()));
  if (t.game.flow.priority?.holderId === t.P(0).playerId) t.ctl.dispatch({ type: 'pass' }, t.as(0));
  if (answered) check('the opponent destroys the target in response', play(t, zap, 1).ok);
  flow(t, first);
  if (answered) check('no legal target left: Repeal does not resolve, no card is drawn', t.names(0, 'hand').length === 0 && t.names(0, 'graveyard').includes('Repeal') && !t.game.stack.length, t.names(0, 'hand').join());
  else check('left alone: the creature is returned and a card is drawn', t.names(1, 'hand').includes('Two') && t.names(0, 'hand').length === 1);
}
section('an X instant is still offered as a response before X is chosen');
{
  const t = base(); bear(t, 1, 'Two', 2);
  candidatesFor(t.game, { kind: 'target', bind: 'x', scope: 'target creature with mana value x' }, t.P(0));
  const c = card(t, 'Disembowel');
  play(t, mk(t, 0, 'hand', SC('Think', 'Instant', { cost: '{1}', mv: 1, text: 'Draw a card.' })));
  check('Disembowel is among the responses', responseOptions(t.game, t.P(0)).cards.some(x => x.instanceId === c.instanceId));
}
section('March of Otherworldly Light: white cards exiled from hand take {2} off each');
for (const exile of [true, false]) {
  const t = base(); bear(t, 1, 'Five', 5);
  for (const n of ['W1', 'W2']) mk(t, 0, 'hand', SC(n, 'Creature — Bear', { colors: ['W'], mv: 1, cost: '{W}' }));
  mk(t, 0, 'hand', SC('Green', 'Creature — Bear', { colors: ['G'], mv: 1, cost: '{G}' }));
  play(t, card(t, 'March of Otherworldly Light'));
  const log = flow(t, d => (d.kind === 'choose-many' ? (exile ? d.options.map(o => o.id) : []) : withX(5)(d)));
  check('only the white cards are offered', JSON.stringify(labels(log.find(d => d.kind === 'choose-many')).sort()) === '["W1","W2"]');
  check(`X = 5 ${exile ? 'costs {1}{W}' : 'costs {5}{W}'}`, tapped(t) === (exile ? 2 : 6), String(tapped(t)));
  check(exile ? 'both are exiled' : 'none exiled', t.names(0, 'exile').length === (exile ? 2 : 0) && t.names(1, 'battlefield').length === 0);
}
section("Lullmage's Domination: {3} less against a graveyard of eight");
for (const n of [8, 7]) {
  const t = base(); bear(t, 1, 'Two', 2);
  for (let i = 0; i < n; i++) mk(t, 1, 'graveyard', SC(`g${i}`, 'Sorcery'));
  play(t, card(t, "Lullmage's Domination")); flow(t, withX(2));
  check(`${n} cards: ${n >= 8 ? 3 : 5} mana spent, control gained`, tapped(t) === (n >= 8 ? 3 : 5) && t.names(0, 'battlefield').includes('Two'), String(tapped(t)));
}
section('Stolen by the Fae');
{
  const t = base(); bear(t, 1, 'Two', 2); play(t, card(t, 'Stolen by the Fae')); flow(t, withX(2));
  check('returned, and two Faeries', t.names(1, 'hand').includes('Two') && t.names(0, 'battlefield').filter(x => x === 'Faerie').length === 2);
}
section('Nissa, Genesis Mage +2');
{
  const t = base(); const n = card(t, 'Nissa, Genesis Mage', 'battlefield'); n.counters = { loyalty: 5 };
  const a = bear(t, 0, 'A'), b = bear(t, 0, 'B'), c = bear(t, 0, 'C'); a.tapped = b.tapped = c.tapped = true;
  t.P(0).deck.battlefield.filter(x => /Prism/.test(def(t, x).name)).slice(0, 3).forEach(x => { x.tapped = true; });
  check('activated', activate(t, n, 0).ok);
  flow(t, d => d.options.slice(0, d.max).map(o => o.id));
  check('two creatures and two lands untap', [a, b, c].filter(x => x.tapped).length === 1 && tapped(t) === 1 && n.counters.loyalty === 7, `${tapped(t)}`);
}
section('Nils: one counter for each player');
{
  const t = base(); card(t, 'Nils, Discipline Enforcer', 'battlefield'); const mine = bear(t, 0, 'Mine'), theirs = bear(t, 1, 'Theirs');
  t.game.activePlayerId = t.P(0).playerId; queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId }); settle(t.game);
  flow(t, d => (d.options.find(o => o.id === mine.instanceId) || d.options[0]).id);
  check('yours and theirs each get one', mine.counters['+1/+1'] === 1 && theirs.counters['+1/+1'] === 1);
}
section('Svella: the snow Manalith');
{
  const t = base(); const s = card(t, 'Svella, Ice Shaper', 'battlefield'); check('activated', activate(t, s, 0).ok); flow(t, first);
  const m = t.P(0).deck.battlefield.find(c => def(t, c).name === 'Icy Manalith');
  check('a snow artifact token that taps for any colour', !!m && /Snow/.test(def(t, m).typeLine) && parseActivatedAbilities(def(t, m)).some(a => a.manaAbility && a.manaOptions.length === 5), m && def(t, m).typeLine);
}
section('Floating Shield: the chosen colour, on the enchanted creature and after the sacrifice');
{
  const t = base(); const holder = bear(t, 0, 'Holder'), other = bear(t, 0, 'Other');
  play(t, card(t, 'Floating Shield'));
  flow(t, d => (d.options.find(o => o.id === holder.instanceId) || d.options.find(o => o.id === 'R') || d.options[0]).id);
  const aura = t.P(0).deck.battlefield.find(c => def(t, c).name === 'Floating Shield');
  check('the enchanted creature has protection from red only', !!aura && protectedFrom(t.game, holder, { colors: ['R'] }) && !protectedFrom(t.game, holder, { colors: ['G'] }) && !protectedFrom(t.game, other, { colors: ['R'] }));
  check('activated', activate(t, aura, 0).ok);
  flow(t, d => (d.options.find(o => o.id === other.instanceId) || d.options[0]).id);
  check('the target gains it; the sacrificed Aura no longer gives it', protectedFrom(t.game, other, { colors: ['R'] }) && !protectedFrom(t.game, holder, { colors: ['R'] }));
}
section('near-misses stay with the older readers');
for (const s of ['Untap up to two target creatures and up to two target artifacts.', 'For each player, put a -1/-1 counter on up to one target creature that player controls.'])
  check(`not taken: ${s}`, !compileEffectText(s, {}).effects.some(e => String(e.kind).startsWith('b206C-') || e.bind === 'untapC206C'));
done();
