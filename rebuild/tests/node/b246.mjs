// Phase 15 batch 48 (agent B): wordings from effects-b158B.js, played through the real engine.   node tests/node/b246.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, cardMatchesFilter } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes, modeCost } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b246-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const bf = (t, i) => t.P(i).deck.battlefield;
const fire = (t, ev, src, srcRow) => {   // queue the trigger rows for an event, resolve those of `src` with the real bindings
  const rows = queueTriggers(t.game, ev);
  const mine = rows.filter(r => !src || r.sourceId === src.instanceId);
  for (const row of mine) applyEffects(t.game, row.controllerId, row.compiled.effects, triggerBindings(t.game, row));
  return mine.length;
};

section('Archfiend\'s Vessel: exile it and make a Demon only when it came from your graveyard');
{
  const TXT = "Lifelink\nWhen this creature enters, if it entered from your graveyard or you cast it from your graveyard, exile it. If you do, create a 5/5 black Demon creature token with flying.";
  const def = scryfallToDefinition(SC("Archfiend's Vessel", 'Creature — Human Cleric', TXT, { p: 1, t: 1, colors: ['B'] }));
  check("Archfiend's Vessel is fully automatic", analyzeDefinitionSupport(def).fullyAutomated, JSON.stringify(analyzeDefinitionSupport(def).unsupported));
  for (const [label, from, expectDemon] of [['from the graveyard', 'graveyard', true], ['cast from the graveyard', 'cast-gy', true], ['from the hand', 'hand', false]]) {
    const t = base(); const v = mk(t, 0, 'battlefield', SC("Archfiend's Vessel", 'Creature — Human Cleric', TXT, { p: 1, t: 1, colors: ['B'] }));
    v.enteredFrom = from === 'cast-gy' ? 'stack' : from; if (from === 'cast-gy') v.castFromZone = 'graveyard';
    const n = fire(t, { type: 'enters-battlefield', sourceId: v.instanceId, controllerId: t.P(0).playerId, typeLine: 'Creature — Human Cleric' }, v);
    const demons = bf(t, 0).filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Demon');
    check(`Vessel entering ${label}: ${expectDemon ? 'exiled and a 5/5 Demon' : 'stays, no Demon'}`, expectDemon ? (!bf(t, 0).includes(v) && t.P(0).deck.exile.includes(v) && demons.length === 1) : (bf(t, 0).includes(v) && demons.length === 0), `fired ${n} demons ${demons.length}`);
  }
  { // owned by an opponent (it came from THEIR graveyard): "your graveyard" is false
    const t = base(); const v = mk(t, 0, 'battlefield', SC("Archfiend's Vessel", 'Creature — Human Cleric', TXT, { p: 1, t: 1, colors: ['B'] }));
    v.enteredFrom = 'graveyard'; v.ownerId = t.P(1).playerId;
    fire(t, { type: 'enters-battlefield', sourceId: v.instanceId, controllerId: t.P(0).playerId, typeLine: 'Creature — Human Cleric' }, v);
    check('a Vessel that came out of an opponent\'s graveyard is not exiled', bf(t, 0).includes(v) && !bf(t, 0).some(c => t.game.cardDefinitions[c.definitionId]?.name === 'Demon'));
  }
  { // it left the battlefield before the trigger resolved: "If you do" holds back the Demon
    const t = base(); const v = mk(t, 0, 'battlefield', SC("Archfiend's Vessel", 'Creature — Human Cleric', TXT, { p: 1, t: 1, colors: ['B'] }));
    v.enteredFrom = 'graveyard';
    const rows = queueTriggers(t.game, { type: 'enters-battlefield', sourceId: v.instanceId, controllerId: t.P(0).playerId, typeLine: 'Creature — Human Cleric' }).filter(r => r.sourceId === v.instanceId);
    moveCard(t.game, v.instanceId, 'graveyard', {});
    for (const row of rows) applyEffects(t.game, row.controllerId, row.compiled.effects, triggerBindings(t.game, row));
    check('Vessel gone before resolution: no Demon', !bf(t, 0).some(c => t.game.cardDefinitions[c.definitionId]?.name === 'Demon'));
  }
}

section('Prized Amalgam: back from the graveyard at the next end step when a creature enters from your graveyard');
{
  const TXT = 'Whenever a creature enters, if it entered from your graveyard or you cast it from your graveyard, return this card from your graveyard to the battlefield tapped at the beginning of the next end step.';
  const def = scryfallToDefinition(SC('Prized Amalgam', 'Creature — Zombie', TXT, { p: 3, t: 3, colors: ['U', 'B'] }));
  check('Prized Amalgam is fully automatic', analyzeDefinitionSupport(def).fullyAutomated, JSON.stringify(analyzeDefinitionSupport(def).unsupported));
  for (const [label, from, own, expect] of [['from my graveyard', 'graveyard', true, true], ['from my hand', 'hand', true, false], ['from an opponent\'s graveyard', 'graveyard', false, false]]) {
    const t = base(); const am = mk(t, 0, 'graveyard', SC('Prized Amalgam', 'Creature — Zombie', TXT, { p: 3, t: 3, colors: ['U', 'B'] }));
    const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    bear.enteredFrom = from; if (!own) bear.ownerId = t.P(1).playerId;
    const rows = queueTriggers(t.game, { type: 'enters-battlefield', sourceId: bear.instanceId, controllerId: t.P(0).playerId, typeLine: 'Creature — Bear' }).filter(r => r.sourceId === am.instanceId);
    for (const row of rows) applyEffects(t.game, row.controllerId, row.compiled.effects, triggerBindings(t.game, row));
    const queued = (t.game.delayedTriggers || []).length;
    check(`${label}: ${expect ? 'a delayed return is set' : 'nothing is set'}`, expect ? queued === 1 && t.P(0).deck.graveyard.includes(am) : queued === 0, `${rows.length} rows, ${queued} delayed`);
    if (expect) {
      const due = queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId });
      for (const row of due) applyEffects(t.game, row.controllerId, row.compiled.effects, triggerBindings(t.game, row));
      check('at the end step it returns to the battlefield tapped', bf(t, 0).includes(am) && !!am.tapped, `${due.length} due; in gy ${t.P(0).deck.graveyard.includes(am)} tapped ${am.tapped}`);
    }
  }
}

section('Silvan Reveler: loot, and a land discarded this way comes back tapped');
{
  const TXT = 'When this creature enters, draw a card, then discard a card. If you discard a land card this way, put it from your graveyard onto the battlefield tapped.';
  const def = scryfallToDefinition(SC('Silvan Reveler', 'Creature — Elf Citizen', TXT + '\nLandfall — Whenever a land you control enters, you may pay {1}{G}{U}. If you do, return this card from your graveyard to your hand.', { p: 3, t: 3, colors: ['G', 'U'] }));
  const r = comp('Draw a card, then discard a card. If you discard a land card this way, put it from your graveyard onto the battlefield tapped.', 'Silvan Reveler');
  check('compiles with the discard question kept', r.supported && r.requirements.some(q => q.kind === 'discard-cards'), JSON.stringify(r));
  for (const [label, discType, expectBf] of [['a land', 'Land', true], ['a nonland card', 'Creature — Bear', false]]) {
    const t = base(); top(t, 0, [SC('Drawn', 'Land')]);
    const keep = mk(t, 0, 'hand', SC('Keeper', 'Instant')), pick = mk(t, 0, 'hand', SC('Pick', discType, '', { p: discType.startsWith('Creature') ? 2 : null, t: discType.startsWith('Creature') ? 2 : null }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements.find(q => q.kind === 'discard-cards').bind]: [pick.instanceId] });
    const onBf = bf(t, 0).includes(pick);
    check(`discarding ${label}: ${expectBf ? 'it enters tapped' : 'it stays in the graveyard'}`, onBf === expectBf && (!expectBf || pick.tapped === true) && (expectBf || t.P(0).deck.graveyard.includes(pick)), `bf ${onBf} tapped ${pick.tapped}`);
  }
  { // discarding a land that was drawn: the one just discarded, not an older card in the graveyard
    const t = base(); top(t, 0, [SC('Drawn', 'Land')]); const oldLand = mk(t, 0, 'graveyard', SC('Old Land', 'Land'));
    const pick = mk(t, 0, 'hand', SC('Pick', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements.find(q => q.kind === 'discard-cards').bind]: [pick.instanceId] });
    check('an older land in the graveyard is not put onto the battlefield', !bf(t, 0).includes(oldLand) && t.P(0).deck.graveyard.includes(oldLand));
  }
}

section('Flockchaser Phantom: the next spell you cast this turn has convoke');
{
  const r = comp('The next spell you cast this turn has convoke.');
  check('compiles to the next-spell grant', r.supported && r.effects.length === 1 && r.effects[0].kind === 'next-spell-keyword' && r.effects[0].keyword === 'convoke', JSON.stringify(r));
  const t = base();
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2, colors: ['G'] }));
  const spell = mk(t, 0, 'hand', SC('Big Spell', 'Sorcery', '', { mc: '{4}{G}', cmc: 5, colors: ['G'] }));
  const sdef = t.game.cardDefinitions[spell.definitionId];
  const mode = { cost: '{4}{G}' };
  const before = modeCost(t.game, t.P(0), spell, sdef, mode).convoke.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const after = modeCost(t.game, t.P(0), spell, sdef, mode).convoke;
  check('without the grant a plain spell has no convoke sources; with it the untapped creature can pay', before === 0 && after.some(x => x.instanceId === bear.instanceId), `${before} / ${after.length}`);
}

section('General Tazri: Allies get +X/+X, X = the colors among them');
{
  const r = comp('Ally creatures you control get +X/+X until end of turn, where X is the number of colors among those creatures.', 'General Tazri');
  check('compiles', r.supported && r.effects.length === 2, JSON.stringify(r));
  const t = base();
  const a1 = mk(t, 0, 'battlefield', SC('Ally One', 'Creature — Human Ally', '', { p: 2, t: 2, colors: ['W'] }));
  const a2 = mk(t, 0, 'battlefield', SC('Ally Two', 'Creature — Elf Ally', '', { p: 1, t: 1, colors: ['W', 'U'] }));
  const a3 = mk(t, 0, 'battlefield', SC('Ally Three', 'Creature — Human Ally', '', { p: 1, t: 1, colors: ['B'] }));
  const bear = mk(t, 0, 'battlefield', SC('Red Bear', 'Creature — Bear', '', { p: 2, t: 2, colors: ['R'] }));
  const theirs = mk(t, 1, 'battlefield', SC('Their Ally', 'Creature — Human Ally', '', { p: 2, t: 2, colors: ['G'] }));
  const pw = c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: a1.instanceId });
  check('three colors among my Allies: each Ally gets +3/+3, the Bear and their Ally do not (the Bear\'s red is not counted)', pw(a1) === 5 && pw(a2) === 4 && pw(a3) === 4 && pw(bear) === 2 && pw(theirs) === 2, [a1, a2, a3, bear, theirs].map(pw).join(','));
}

section('Drizzt Do\'Urden: counters equal to how much more power the dead creature had');
{
  const TXT = 'Double strike\nWhenever a creature dies, if it had power greater than Drizzt\'s power, put a number of +1/+1 counters on Drizzt equal to the difference.';
  const def = scryfallToDefinition(SC("Drizzt Do'Urden", 'Legendary Creature — Elf Ranger', TXT, { p: 4, t: 4, colors: ['G', 'W'] }));
  check('Drizzt is fully automatic (its other abilities)', analyzeDefinitionSupport(def).triggers.every(x => x.supported), JSON.stringify(analyzeDefinitionSupport(def).unsupported));
  for (const [label, pwr, expectCounters] of [['6 power', 6, 2], ['4 power (equal)', 4, 0], ['2 power', 2, 0], ['9 power with a +1/+1 counter', 8, 5]]) {
    const t = base(); const dr = mk(t, 0, 'battlefield', SC("Drizzt Do'Urden", 'Legendary Creature — Elf Ranger', TXT, { p: 4, t: 4, colors: ['G', 'W'] }));
    const foe = mk(t, 1, 'battlefield', SC('Big Foe', 'Creature — Giant', '', { p: pwr, t: 9 }));
    if (label.includes('counter')) foe.counters = { '+1/+1': 1 };
    const power0 = effectivePower(foe, t.game.cardDefinitions[foe.definitionId], t.game);
    moveCard(t.game, foe.instanceId, 'graveyard', { onEvent: e => { const rows = queueTriggers(t.game, e).filter(x => x.sourceId === dr.instanceId); for (const row of rows) applyEffects(t.game, row.controllerId, row.compiled.effects, triggerBindings(t.game, row)); } });
    check(`a creature with ${label} dies: Drizzt gets ${expectCounters} counters`, Number((dr.counters || {})['+1/+1'] || 0) === (label.includes('counter') ? 5 : expectCounters), `power ${power0}, counters ${JSON.stringify(dr.counters)}`);
  }
}

section('Happily Ever After: five colors, six card types, life at least the starting life');
{
  const TXT = 'At the beginning of your upkeep, if there are five colors among permanents you control, there are six or more card types among permanents you control and/or cards in your graveyard, and your life total is greater than or equal to your starting life total, you win the game.';
  const r = comp(TXT.replace(/^At the beginning of your upkeep, /, ''), 'Happily Ever After');
  check('compiles to a condition and a win', r.supported && r.effects[0].test === 'b158B-happily' && r.effects[1].kind === 'game-result' && r.effects[1].win === true, JSON.stringify(r));
  const setup = (colors, types, life) => {
    const t = base(); t.P(0).life = life;
    const cols = ['W', 'U', 'B', 'R', 'G'].slice(0, colors);
    mk(t, 0, 'battlefield', SC('Rainbow', 'Creature — Dragon', '', { p: 1, t: 1, colors: cols }));
    const extra = ['Artifact', 'Enchantment', 'Land', 'Planeswalker', 'Battle'].slice(0, Math.max(0, types - 1));
    extra.forEach((ty, k) => mk(t, 0, k % 2 ? 'graveyard' : 'battlefield', SC(`T${k}`, ty)));
    return t;
  };
  for (const [label, c, ty, life, expect] of [['all met', 5, 6, 40, true], ['four colors', 4, 6, 40, false], ['five card types', 5, 5, 40, false], ['life below start', 5, 6, 39, false]]) {
    const t = setup(c, ty, life);
    const cond = conditionHolds(t.game, t.P(0).playerId, r.effects[0], {});
    check(`${label}: ${expect ? 'the condition holds' : 'it does not'}`, cond === expect, String(cond));
  }
  { const t = setup(5, 6, 40); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    check('when it holds, the opponent has lost (won the game)', /won the game/.test(String(t.P(1).counters?.lostGame || '')) && !t.P(0).counters?.lostGame, JSON.stringify(t.P(1).counters)); }
  { const t = setup(4, 6, 40); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    check('when it does not hold, nobody wins', !t.P(1).counters?.lostGame); }
  { // the starting life follows the table rules
    const t = setup(5, 6, 30); t.game.rulesConfig = { ...(t.game.rulesConfig || {}), startingLife: 30 };
    check('with 30 starting life, 30 life is enough', conditionHolds(t.game, t.P(0).playerId, r.effects[0], {}) === true); }
}

section('Extract Power: exile each player\'s top card face down, play them free');
{
  const r = comp("Look at the top card of each player's library, then exile those cards face down. You may play them without paying their mana costs for as long as they remain exiled.");
  check('compiles', r.supported && r.effects[0].kind === 'b158B-each-exile-top' && r.effects[1].kind === 'b114-permit' && r.effects[1].free && r.effects[1].until === 'forever', JSON.stringify(r));
  const t = base(); top(t, 0, [SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 })]); top(t, 1, [SC('Theirs', 'Sorcery')]);
  const l0 = t.P(0).deck.remainingLibrary.length, l1 = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const ex = [...t.P(0).deck.exile, ...t.P(1).deck.exile];
  check('one card from each library is exiled', t.P(0).deck.remainingLibrary.length === l0 - 1 && t.P(1).deck.remainingLibrary.length === l1 - 1 && ex.length === 2, `${ex.length}`);
  check('both can be played by me for free', ex.length === 2 && ex.every(c => c.playPermission?.playerId === t.P(0).playerId && c.playPermission.free && c.playPermission.until === 'forever'), JSON.stringify(ex.map(c => c.playPermission)));
}

section('Magmatic Channeler / Party Thrasher: exile two, choose one, play it');
{
  const r = comp('Exile the top two cards of your library, then choose one of them. You may play that card this turn.');
  check('read as exile + choose + play permission', r.supported && r.effects.length === 1 && r.effects[0].kind === 'impulse' && r.effects[0].amount === 2 && r.effects[0].until === 'turn' && r.requirements[0]?.chooseOnly, JSON.stringify(r));
  const r2 = comp('Exile the top two cards of your library, then choose one of them. Until the end of your next turn, you may play that card.');
  check('Party Thrasher\'s duration is kept', r2.supported && r2.effects[0].until === 'next-turn', JSON.stringify(r2.effects));
  check('"then choose one of them" with no play permission stays by hand', !comp('Exile the top two cards of your library, then choose one of them.').supported);
  const t = base(); top(t, 0, [SC('A', 'Land'), SC('B', 'Sorcery')]);
  const a = t.P(0).deck.remainingLibrary[0], b = t.P(0).deck.remainingLibrary[1];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: { groups: [[b.instanceId]] } });
  check('both exiled, only the chosen one may be played', t.P(0).deck.exile.includes(a) && t.P(0).deck.exile.includes(b) && !!b.playPermission && !a.playPermission, JSON.stringify([a.playPermission, b.playPermission]));
}

section('Aberrant Mind Sorcerer: choose an instant or sorcery in the graveyard, roll a d20');
{
  const TXT = 'Psionic Spells — When this creature enters, choose target instant or sorcery card in your graveyard, then roll a d20.\n1—9 | You may put that card on top of your library.\n10—20 | Return that card to your hand.';
  const def = scryfallToDefinition(SC('Aberrant Mind Sorcerer', 'Creature — Human Elf Shaman Sorcerer', TXT, { p: 3, t: 5, colors: ['U'] }));
  check('Aberrant Mind Sorcerer is fully automatic', analyzeDefinitionSupport(def).fullyAutomated, JSON.stringify(analyzeDefinitionSupport(def).unsupported));
  const r = comp('Choose target instant or sorcery card in your graveyard, then roll a d20.¦1-9¦You may put that card on top of your library.¦10-20¦Return that card to your hand.');
  const gt = r.requirements.find(q => q.kind === 'graveyard-target'), yn = r.requirements.find(q => q.kind === 'yes-no');
  check('asks for the graveyard card and the may', !!gt && !!yn, JSON.stringify(r.requirements));
  const rnd = Math.random;
  for (const [label, roll, yes, where] of [['low roll, yes', 0.2, true, 'library-top'], ['low roll, no', 0.2, false, 'graveyard'], ['high roll', 0.7, false, 'hand'], ['high roll (answer yes is irrelevant)', 0.7, true, 'hand']]) {
    const t = base(); top(t, 0, [SC('Top', 'Land')]); const spell = mk(t, 0, 'graveyard', SC('Bolt', 'Instant')); const bear = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    Math.random = () => roll;
    try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [gt.bind]: spell.instanceId, [yn.bind]: yes }); } finally { Math.random = rnd; }
    const got = t.P(0).deck.hand.includes(spell) ? 'hand' : t.P(0).deck.remainingLibrary[0] === spell ? 'library-top' : t.P(0).deck.graveyard.includes(spell) ? 'graveyard' : '?';
    check(`${label}: the card ends up ${where}, the Bear stays`, got === where && t.P(0).deck.graveyard.includes(bear), got);
  }
}

section('King Solomon\'s Frogs: each opponent loses up to one permanent with mana value 3 or more and draws');
{
  const TXT = "Flash\nWhen King Solomon's Frogs enters, if you cast it, for each opponent, exile up to one target permanent that player controls with mana value 3 or greater. For each permanent exiled this way, its controller draws a card.\n{3}, {T}, Exile King Solomon's Frogs: You become the monarch.";
  const def = scryfallToDefinition(SC("King Solomon's Frogs", 'Legendary Artifact', TXT));
  check("King Solomon's Frogs is fully automatic", analyzeDefinitionSupport(def).fullyAutomated, JSON.stringify(analyzeDefinitionSupport(def).unsupported));
  const r = comp('If you cast it, for each opponent, exile up to one target permanent that player controls with mana value 3 or greater. For each permanent exiled this way, its controller draws a card.', "King Solomon's Frogs");
  const rq = r.requirements[0];
  check('one picker per opponent with a mana value filter', r.supported && rq.kind === 'per-opponent-up-to-one' && /mv>=3/.test(rq.filter), JSON.stringify(rq));
  for (const [label, cast, pickBig, expectExiled] of [['cast, a 4-mana permanent', true, true, true], ['not cast', false, true, false]]) {
    const t = base(); const k = mk(t, 0, 'battlefield', SC("King Solomon's Frogs", 'Legendary Artifact', TXT)); k.wasCast = cast;
    const big = mk(t, 1, 'battlefield', SC('Big Rock', 'Artifact', '', { cmc: 4 }));
    const h0 = t.P(1).deck.hand.length, mine0 = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: k.instanceId, [rq.bind]: { [t.P(1).playerId]: big.instanceId } });
    const gone = !bf(t, 1).includes(big);
    check(`${label}: ${expectExiled ? 'exiled, its controller draws, I do not' : 'nothing happens'}`, gone === expectExiled && t.P(1).deck.hand.length === h0 + (expectExiled ? 1 : 0) && t.P(0).deck.hand.length === mine0, `gone ${gone} hand ${h0}->${t.P(1).deck.hand.length}`);
  }
  { const t = base(); const k = mk(t, 0, 'battlefield', SC("King Solomon's Frogs", 'Legendary Artifact', TXT)); k.wasCast = true;
    const big = mk(t, 1, 'battlefield', SC('Big Rock', 'Artifact', '', { cmc: 4 })), h0 = t.P(1).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: k.instanceId, [rq.bind]: { [t.P(1).playerId]: null } });
    check('choosing none: nothing is exiled and nobody draws', bf(t, 1).includes(big) && t.P(1).deck.hand.length === h0 && t.P(0).deck.hand.length === 0); }
}

section('Malevolent Witchkite: sacrifice any number of artifacts, enchantments and/or tokens, then draw that many');
{
  const TXT = 'Flying\nWhen this creature enters, sacrifice any number of artifacts, enchantments, and/or tokens, then draw that many cards.';
  const def = scryfallToDefinition(SC('Malevolent Witchkite', 'Creature — Dragon Warlock', TXT, { p: 5, t: 5, colors: ['B'] }));
  check('Malevolent Witchkite is fully automatic', analyzeDefinitionSupport(def).fullyAutomated, JSON.stringify(analyzeDefinitionSupport(def).unsupported));
  const r = comp('Sacrifice any number of artifacts, enchantments, and/or tokens, then draw that many cards.');
  const rq = r.requirements[0];
  check('asks for any number (up to all) of the matching permanents', r.supported && rq.kind === 'card-selection' && rq.upTo === true && rq.amount >= 30 && rq.filter === 'artifact or enchantment or token', JSON.stringify(rq));
  const t = base(); top(t, 0, [SC('D1', 'Land'), SC('D2', 'Land'), SC('D3', 'Land'), SC('D4', 'Land')]);
  const art = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), ench = mk(t, 0, 'battlefield', SC('Aura', 'Enchantment')), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const tok = mk(t, 0, 'battlefield', SC('Goblin', 'Token Creature — Goblin', '', { p: 1, t: 1 })); tok.token = true;
  const theirs = mk(t, 1, 'battlefield', SC('Their Rock', 'Artifact'));
  const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [rq.bind]: [art.instanceId, tok.instanceId, bear.instanceId, theirs.instanceId] });
  check('the artifact and the token are sacrificed; the plain creature (not a legal pick) and the opponent\'s artifact are not', !bf(t, 0).includes(art) && !bf(t, 0).includes(tok) && bf(t, 0).includes(bear) && bf(t, 0).includes(ench) && bf(t, 1).includes(theirs), '');
  check('and you draw exactly that many (2)', t.P(0).deck.hand.length === h0 + 2, `${h0} -> ${t.P(0).deck.hand.length}`);
  const t2 = base(); const h2 = t2.P(0).deck.hand.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [rq.bind]: [] });
  check('sacrificing none draws none', t2.P(0).deck.hand.length === h2);
}

section('Superior Foes of Spider-Man: you may exile the top card and play it until you exile another with this creature');
{
  const TXT = 'Trample\nWhenever you cast a spell with mana value 4 or greater, you may exile the top card of your library. If you do, you may play that card until you exile another card with this creature.';
  const def = scryfallToDefinition(SC('Superior Foes of Spider-Man', 'Creature — Human Rogue Villain', TXT, { p: 3, t: 3, colors: ['R'] }));
  check('Superior Foes is fully automatic', analyzeDefinitionSupport(def).fullyAutomated, JSON.stringify(analyzeDefinitionSupport(def).unsupported));
  const r = comp('You may exile the top card of your library. If you do, you may play that card until you exile another card with this creature.', 'Superior Foes of Spider-Man');
  const yn = r.requirements.find(q => q.kind === 'yes-no');
  check('asks whether to exile', r.supported && !!yn, JSON.stringify(r));
  const t = base(); top(t, 0, [SC('First', 'Land'), SC('Second', 'Sorcery'), SC('Third', 'Land')]);
  const src = mk(t, 0, 'battlefield', SC('Superior Foes of Spider-Man', 'Creature — Human Rogue Villain', TXT, { p: 3, t: 3, colors: ['R'] }));
  const lib = t.P(0).deck.remainingLibrary, first = lib[0], second = lib[1];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn.bind]: false });
  check('answering no exiles nothing', lib[0] === first && !t.P(0).deck.exile.includes(first));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn.bind]: true });
  check('answering yes exiles the top card and it can be played', t.P(0).deck.exile.includes(first) && first.playPermission?.playerId === t.P(0).playerId, JSON.stringify(first.playPermission));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn.bind]: true });
  check('a second exile ends the first card\'s permission and gives it to the new card', !first.playPermission && !!second.playPermission, JSON.stringify([first.playPermission, second.playPermission]));
}

section('Galuf\'s Final Act: +1/+0 and a death trigger that puts counters equal to its power on up to one target creature');
{
  const TXT = 'Until end of turn, target creature gets +1/+0 and gains "When this creature dies, put a number of +1/+1 counters equal to its power on up to one target creature."';
  const r = comp(TXT, "Galuf's Final Act");
  check('the whole spell compiles', r.supported && r.effects.some(e => e.kind === 'grant-text'), JSON.stringify(r.unsupported));
  const tq = r.requirements.find(q => q.kind === 'target');
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Doomed', 'Creature — Bear', '', { p: 3, t: 3 })), b = mk(t, 0, 'battlefield', SC('Friend', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [tq.bind]: a.instanceId });
  const pw = c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  check('the target is 4/3 until end of turn', pw(a) === 4, String(pw(a)));
  let rows = [];
  moveCard(t.game, a.instanceId, 'graveyard', { onEvent: e => { rows.push(...queueTriggers(t.game, e).filter(x => x.sourceId === a.instanceId)); } });
  check('its death fires the granted trigger once', rows.length === 1, String(rows.length));
  if (rows.length) {
    const bnd = triggerBindings(t.game, rows[0]);
    const req = rows[0].compiled.requirements.find(q => q.kind === 'target');
    check('the trigger\'s target is optional ("up to one")', !!req?.optional, JSON.stringify(rows[0].compiled.requirements));
    applyEffects(t.game, rows[0].controllerId, rows[0].compiled.effects, { ...bnd, [req.bind]: b.instanceId });
    check('Friend gets 4 counters (the power it had when it died, with the +1/+0)', Number((b.counters || {})['+1/+1'] || 0) === 4, JSON.stringify(b.counters));
    const none = applyEffects(t.game, rows[0].controllerId, rows[0].compiled.effects, { ...bnd, [req.bind]: null });
    check('with no target chosen nothing happens', Number((b.counters || {})['+1/+1'] || 0) === 4);
  }
}

section('Tempted by the Oriq: gain control of up to one cheap creature or planeswalker from each opponent');
{
  const r = comp('For each opponent, gain control of up to one target creature or planeswalker that player controls with mana value 3 or less.');
  const rq = r.requirements[0];
  check('one picker per opponent, limited to mana value 3 or less', r.supported && rq.kind === 'per-opponent-up-to-one' && rq.filter === 'creature or planeswalker|mv<=3', JSON.stringify(rq));
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const cheap = mk(t, 1, 'battlefield', SC('Cheap', 'Creature — Bear', '', { p: 2, t: 2, cmc: 2 })), cheap2 = mk(t, 2, 'battlefield', SC('Cheap Two', 'Creature — Bear', '', { p: 1, t: 1, cmc: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [rq.bind]: { [t.P(1).playerId]: cheap.instanceId, [t.P(2).playerId]: cheap2.instanceId } });
  check('both picked permanents are now mine, permanently', bf(t, 0).includes(cheap) && bf(t, 0).includes(cheap2) && !bf(t, 1).includes(cheap) && !bf(t, 2).includes(cheap2), `${bf(t, 0).length}`);
  const t2 = newGame(['simic', 'simic', 'simic']); t2.keepAll(); t2.autoPass = false;
  const c3 = mk(t2, 1, 'battlefield', SC('Cheap', 'Creature — Bear', '', { p: 2, t: 2, cmc: 2 })), keep = mk(t2, 2, 'battlefield', SC('Keeper', 'Creature — Bear', '', { p: 2, t: 2, cmc: 2 })), pricey = mk(t2, 2, 'battlefield', SC('Pricey', 'Creature — Giant', '', { p: 5, t: 5, cmc: 4 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [rq.bind]: { [t2.P(1).playerId]: c3.instanceId, [t2.P(2).playerId]: null } });
  check('an opponent with no pick loses nothing', bf(t2, 0).includes(c3) && bf(t2, 2).includes(keep) && bf(t2, 2).includes(pricey) && !bf(t2, 0).includes(keep));
  check('a mana value 4 creature is not a legal pick, a 2 is', !cardMatchesFilter(t2.game, pricey, rq.filter) && cardMatchesFilter(t2.game, keep, rq.filter));
}

done();
