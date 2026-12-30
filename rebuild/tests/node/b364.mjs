// Card rules batch 86 (agent C): each new wording played through the engine.   node tests/node/b364.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(86);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { activationReduction } from '../../src/engine/rules.js';
import { expirePlayPermissions, exilePlayPermission } from '../../src/engine/effects-catalog.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b364-def-${++uid}`;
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
const run = (t, text, bindings = {}, name, who = 0) => { const r = comp(text, name); applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; }).reverse(); };
const zoneOf = (t, c) => t.game.players.flatMap(p => [['battlefield', p.deck.battlefield], ['graveyard', p.deck.graveyard], ['exile', p.deck.exile], ['hand', p.deck.hand], ['library', p.deck.remainingLibrary]]).find(([, a]) => (a || []).some(x => x.instanceId === c.instanceId))?.[0];
const creature = (name, p = 2, tough = 2, x = {}) => SC(name, x.type || 'Creature — Bear', x.text || '', { p, t: tough, ...x });

section('Veteran Ice Climber: up to one target player');
{
  const txt = "up to one target player mills cards equal to this creature's power.";
  const r = comp(txt, 'Veteran Ice Climber');
  check('compiles, target optional', r.supported && r.requirements[0].optional === true);
  const t = base(); const src = mk(t, 0, 'battlefield', creature('Climber', 3, 3));
  const n1 = t.P(1).deck.graveyard.length, n0 = t.P(0).deck.graveyard.length;
  run(t, txt, { sourceId: src.instanceId, target0: t.P(1).playerId });
  check('the chosen player mills 3', t.P(1).deck.graveyard.length === n1 + 3);
  run(t, txt, { sourceId: src.instanceId, target0: null });
  check('no player chosen: nobody mills (not you)', t.P(0).deck.graveyard.length === n0 && t.P(1).deck.graveyard.length === n1 + 3);
  check('players are offered', candidatesFor(t.game, r.requirements[0], t.P(0), src).length === 2);
}

section('Restoration Specialist');
{
  const txt = 'Return up to one target artifact card and up to one target enchantment card from your graveyard to your hand.';
  const r = comp(txt);
  const t = base(); const a = mk(t, 0, 'graveyard', SC('Relic', 'Artifact')), e = mk(t, 0, 'graveyard', SC('Aura', 'Enchantment')), x = mk(t, 0, 'graveyard', creature('Bear'));
  const ids = q => candidatesFor(t.game, q, t.P(0), null).map(o => o.id);
  check('offers only the artifact, then only the enchantment', ids(r.requirements[0]).join() === a.instanceId && ids(r.requirements[1]).join() === e.instanceId);
  run(t, txt, { grave0: a.instanceId, grave1: e.instanceId });
  check('both return', zoneOf(t, a) === 'hand' && zoneOf(t, e) === 'hand' && zoneOf(t, x) === 'graveyard');
  const t2 = base(); const e2 = mk(t2, 0, 'graveyard', SC('Aura', 'Enchantment'));
  run(t2, txt, { grave0: null, grave1: e2.instanceId });
  check('one declined: the other still returns', zoneOf(t2, e2) === 'hand');
}

section('Illicit Masquerade');
{
  const text = 'Flash\nWhen this enchantment enters, put an impostor counter on each creature you control.\nWhenever a creature you control with an impostor counter on it dies, exile it. Return up to one other target creature card from your graveyard to the battlefield.';
  const t = base(); mk(t, 0, 'battlefield', SC('Illicit Masquerade', 'Enchantment', text));
  const dier = mk(t, 0, 'battlefield', creature('Dier')), plain = mk(t, 0, 'battlefield', creature('Plain')), other = mk(t, 0, 'graveyard', creature('Old Bear'));
  dier.counters = { impostor: 1 };
  const events = [];
  moveCard(t.game, plain.instanceId, 'graveyard', { onEvent: e => events.push(e) });
  check('no counter: no trigger', !events.flatMap(e => collectTriggers(t.game, e)).some(x => /impostor/.test(x.abilityText || '')));
  events.length = 0;
  moveCard(t.game, dier.instanceId, 'graveyard', { onEvent: e => events.push(e) });
  check('with the counter: triggers', events.flatMap(e => collectTriggers(t.game, e)).some(x => /impostor/.test(x.abilityText || '')));
  const txt = 'exile it. Return up to one other target creature card from your graveyard to the battlefield.';
  const r = comp(txt);
  run(t, txt, { eventCard: dier.instanceId, grave0: other.instanceId });
  check('the dier is exiled, the other returns', zoneOf(t, dier) === 'exile' && zoneOf(t, other) === 'battlefield' && r.requirements[0].optional);
}

section('Deadeye Tracker');
{
  const txt = "Exile two target cards from an opponent's graveyard. This creature explores.";
  const r = comp(txt);
  check('compiles with two graveyard targets', r.supported && r.requirements.filter(q => q.kind === 'graveyard-target').length === 2);
  const t = base(); const src = mk(t, 0, 'battlefield', creature('Tracker', 1, 1)); const a = mk(t, 1, 'graveyard', creature('A')), b = mk(t, 1, 'graveyard', creature('B')); mk(t, 0, 'graveyard', creature('Mine'));
  check('own graveyard not offered', candidatesFor(t.game, r.requirements.find(q => q.bind === 'grave0'), t.P(0), src).length === 2);
  top(t, 0, [SC('L', 'Basic Land — Forest')]); const h = t.P(0).deck.hand.length;
  run(t, txt, { sourceId: src.instanceId, grave0: a.instanceId, grave1: b.instanceId });
  check('both exiled, and it explores (land to hand)', zoneOf(t, a) === 'exile' && zoneOf(t, b) === 'exile' && t.P(0).deck.hand.length === h + 1);
}

section('Laboratory Drudge');
{
  const txt = "draw a card if you've cast a spell from a graveyard or activated an ability of a card in a graveyard this turn.";
  const t = base(); const h = () => t.P(0).deck.hand.length; const h0 = h();
  run(t, txt); check('neither: no draw', h() === h0);
  t.P(0).counters.castThisTurn = [{ fromZone: 'hand' }]; run(t, txt); check('cast from hand only: no draw', h() === h0);
  t.P(0).counters.castThisTurn = [{ fromZone: 'graveyard' }]; run(t, txt); check('cast from graveyard: draws', h() === h0 + 1);
  t.P(0).counters.castThisTurn = []; t.P(0).gyAbilityTurnB196C = t.game.turnNumber; run(t, txt); check('graveyard ability: draws', h() === h0 + 2);
  t.P(0).gyAbilityTurnB196C = t.game.turnNumber - 1; run(t, txt); check('last turn does not count', h() === h0 + 2);
}

section('Triumph of Saint Katherine');
{
  const txt = 'exile it and the top six cards of your library in a face-down pile. If you do, shuffle that pile and put it back on top of your library.';
  const t = base(); const src = mk(t, 0, 'graveyard', creature('Katherine', 5, 5));
  const first = top(t, 0, ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(n => SC(n, 'Instant')));
  const want = new Set([src.instanceId, ...first.slice(0, 6).map(c => c.instanceId)]);
  run(t, txt, { sourceId: src.instanceId });
  const lib = t.P(0).deck.remainingLibrary;
  check('the seven are the top seven, the eighth below', lib.slice(0, 7).every(c => want.has(c.instanceId)) && lib[7].instanceId === first[6].instanceId);
  const n = lib.length; const t2 = base(); const gone = mk(t2, 0, 'exile', creature('Katherine', 5, 5)); const before = t2.P(0).deck.exile.length;
  run(t2, txt, { sourceId: gone.instanceId });
  check('not in the graveyard any more: nothing happens', t2.P(0).deck.exile.length === before && n > 0);
}

section('Part in Friendship');
{
  const txt = 'reveal cards from the top of your library until you reveal a creature card. If its mana value is less than or equal to the number of lands you control, put it onto the battlefield. Otherwise, put it into your hand. Put the rest on the bottom of your library in a random order. This ability triggers only once each turn.';
  const t = base(); mk(t, 0, 'battlefield', SC('L1', 'Land')); mk(t, 0, 'battlefield', SC('L2', 'Land'));
  const [s, c] = top(t, 0, [SC('S', 'Instant'), creature('Cheap', 2, 2, { mv: 2 })]);
  run(t, txt);
  check('mana value 2 with 2 lands: onto the battlefield', zoneOf(t, c) === 'battlefield' && t.P(0).deck.remainingLibrary.at(-1).instanceId === s.instanceId);
  const [c2] = top(t, 0, [creature('Big', 6, 6, { mv: 6 })]); run(t, txt);
  check('mana value 6: into the hand', zoneOf(t, c2) === 'hand');
}

section("Ms. Marvel");
{
  const txt = 'draw a card. Until end of turn, Ms. Marvel gains "Ms. Marvel\'s base power is equal to the number of cards in your hand."';
  const t = base(); const src = mk(t, 0, 'battlefield', creature('Ms. Marvel, Kamala Khan', 1, 4)); const def = t.game.cardDefinitions[src.definitionId];
  run(t, txt, { sourceId: src.instanceId }, 'Ms. Marvel, Kamala Khan');
  check('drew, power = cards in hand (1), toughness kept', t.P(0).deck.hand.length === 1 && effectivePower(src, def, t.game) === 1 && effectiveToughness(src, def, t.game) === 4);
  for (let i = 0; i < 3; i++) mk(t, 0, 'hand', SC('X', 'Instant'));
  src.counters = { '+1/+1': 1 };
  check('follows the hand, counters on top', effectivePower(src, def, t.game) === 5);
}

section('Aven Mimeomancer');
{
  const txt = 'you may put a feather counter on target creature. If you do, that creature has base power and toughness 3/1 and has flying for as long as it has a feather counter on it.';
  const t = base(); const c = mk(t, 1, 'battlefield', creature('Wall', 0, 5)); const def = t.game.cardDefinitions[c.definitionId];
  run(t, txt, { target0: c.instanceId });
  check('3/1 flying', effectivePower(c, def, t.game) === 3 && effectiveToughness(c, def, t.game) === 1 && cardHasKeyword(c, def, 'Flying', t.game));
  c.counters = {};
  check('counter gone: back to 0/5, no flying', effectivePower(c, def, t.game) === 0 && effectiveToughness(c, def, t.game) === 5 && !cardHasKeyword(c, def, 'Flying', t.game));
}

section('Llanowar Greenwidow');
{
  const txt = 'Return this card from your graveyard to the battlefield tapped. It gains "If this permanent would leave the battlefield, exile it instead of putting it anywhere else." This ability costs {1} less to activate for each basic land type among lands you control.';
  const t = base(); const g = mk(t, 0, 'graveyard', creature('Greenwidow', 4, 3));
  mk(t, 0, 'battlefield', SC('F', 'Basic Land — Forest')); mk(t, 0, 'battlefield', SC('Dual', 'Land — Forest Island'));
  check('costs 2 less with Forest and Island', activationReduction(t.game, t.P(0), { effect: txt }) === 2);
  run(t, txt, { sourceId: g.instanceId });
  const on = t.P(0).deck.battlefield.find(x => x.instanceId === g.instanceId);
  check('returns tapped', on && on.tapped);
  moveCard(t.game, g.instanceId, 'graveyard', {});
  check('leaving exiles it', zoneOf(t, g) === 'exile');
}

section('Suspend Aggression');
{
  const txt = 'Exile target nonland permanent and the top card of your library. For each of those cards, its owner may play it until the end of their next turn.';
  const t = base(); const theirs = mk(t, 1, 'battlefield', creature('Theirs')); const [mine] = top(t, 0, [SC('Mine', 'Instant')]);
  run(t, txt, { target0: theirs.instanceId });
  check('both exiled', zoneOf(t, theirs) === 'exile' && zoneOf(t, mine) === 'exile');
  const card = (p, c) => p.deck.exile.find(x => x.instanceId === c.instanceId);
  check('each owner may play their own card', !!exilePlayPermission(t.game, t.P(1), card(t.P(1), theirs)) && !!exilePlayPermission(t.game, t.P(0), card(t.P(0), mine)) && !exilePlayPermission(t.game, t.P(0), card(t.P(1), theirs)));
  expirePlayPermissions(t.game);
  check('still there at the end of this turn', !!card(t.P(0), mine).playPermission);
  t.game.turnNumber += 2; t.game.activePlayerId = t.P(0).playerId; expirePlayPermissions(t.game);
  check('over after its owner\'s next turn', !card(t.P(0), mine).playPermission && !!card(t.P(1), theirs).playPermission);
}

section('Start the TARDIS / Too Evil / Quanar');
{
  check('"You may planeswalk" reads as nothing', comp('You may planeswalk.').supported);
  const too = 'Teamwork 4 (reminder)\nChoose target creature card in your graveyard with mana value 4 or less. If this spell was cast using teamwork, instead choose target creature card in your graveyard. Return the chosen card to the battlefield.';
  const plain = comp(castText(too)), team = comp(castText(too, { teamwork: true }));
  check('without teamwork: mana value 4 or less', plain.supported && /mana value 4 or less/.test(plain.requirements[0].scope), JSON.stringify(plain.requirements));
  check('with teamwork: any creature card', team.supported && !/mana value/.test(team.requirements[0].scope), JSON.stringify(team.requirements));
  const q = comp('copy target instant or sorcery spell. You may choose new targets for that copy.');
  check('Quanar copies with new targets', q.supported && q.effects[0].kind === 'copy-stack' && q.effects[0].retarget === true && q.requirements[0].spellFilter === 'instant|sorcery');
}

section('Homer, the Hermit');
{
  const txt = 'any number of target players each mill X cards, where X is twice the number of Crabs, Lobsters, Nautiluses, Starfish, and/or Trilobites you control.';
  const t = base(); mk(t, 0, 'battlefield', creature('Homer', 2, 4, { type: 'Legendary Creature — Crab Druid' })); mk(t, 0, 'battlefield', creature('Shifter', 1, 1, { type: 'Creature — Shapeshifter', text: 'Changeling' })); mk(t, 0, 'battlefield', creature('Bear'));
  const a = t.P(0).deck.graveyard.length, b = t.P(1).deck.graveyard.length;
  run(t, txt, { multi0: [t.P(1).playerId] });
  check('the chosen player mills 4, you none', t.P(1).deck.graveyard.length === b + 4 && t.P(0).deck.graveyard.length === a);
  run(t, txt, { multi0: [] }); check('no player chosen: nothing', t.P(1).deck.graveyard.length === b + 4);
}

section('Omnivorous Flytrap');
{
  const txt = 'if there are four or more card types among cards in your graveyard, distribute two +1/+1 counters among one or two target creatures. Then if there are six or more card types among cards in your graveyard, double the number of +1/+1 counters on those creatures.';
  const types = ['Creature — Bear', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Land'];
  const play = n => { const t = base(); types.slice(0, n).forEach((ty, i) => mk(t, 0, 'graveyard', SC('G' + i, ty)));
    const c = mk(t, 0, 'battlefield', creature('C')); run(t, txt, { multi0: [c.instanceId], divide1: { [c.instanceId]: 2 } }); return Number(c.counters?.['+1/+1'] || 0); };
  check('three types: nothing', play(3) === 0, String(play(3)));
  check('four types: two counters', play(4) === 2, String(play(4)));
  check('six types: doubled to four', play(6) === 4, String(play(6)));
}

section('whole cards are automatic');
for (const [name, type, text] of [
  ['Veteran Ice Climber', 'Creature — Human Scout', "Vigilance\nThis creature can't be blocked.\nWhenever this creature attacks, up to one target player mills cards equal to this creature's power."],
  ['Restoration Specialist', 'Creature — Dwarf Artificer', '{W}, Sacrifice this creature: Return up to one target artifact card and up to one target enchantment card from your graveyard to your hand.'],
]) { const rep = analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text)));
  check(`${name}: triggers and abilities read`, rep.triggers.every(x => x.supported) && rep.activated.every(a => a.supported), JSON.stringify(rep.unsupported)); }

done();
