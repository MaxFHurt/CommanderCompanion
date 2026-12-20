// Phase 15 batch 45 (agent B): Gingerbrute (Ginger), Reprocess, Saheeli's emblems, Power Sink, Fateful Handoff, Planar Atlas.   node tests/node/b237.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { costChanges } from '../../src/game/casting.js';
import { effectivePower } from '../../src/engine/combat.js';
import { triggerBindings } from '../../src/game/ops.js';
import { castTriggers } from '../../src/engine/keyword-triggers.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b237-def-${++uid}`;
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
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const nameOf = (t, c) => t.game.cardDefinitions[c.definitionId]?.name;

section('Gingerbrute (Ginger, Queen of Sweets)');
{
  const txt = "If you're the monarch, create a Gingerbrute token.";
  const r = comp(txt, 'Ginger, Queen of Sweets');
  check('compiles', r.supported && r.effects.some(e => e.kind === 'create-token' && e.name === 'Gingerbrute'), JSON.stringify(r.effects));
  const t = base(); run(t, txt, {}, 'Ginger, Queen of Sweets');
  check('not the monarch: no token', !bf(t).some(c => c.token));
  t.P(0).statuses = ['Monarch']; run(t, txt, {}, 'Ginger, Queen of Sweets');
  const g = bf(t).find(c => c.token);
  const d = g && t.game.cardDefinitions[g.definitionId];
  check('monarch: a Gingerbrute token, 1/1 Food Golem artifact creature with haste', g && d.name === 'Gingerbrute' && /Food Golem/.test(d.typeLine) && /Artifact Creature/.test(d.typeLine) && String(d.power) === '1' && String(d.toughness) === '1' && (d.keywords || []).some(k => /haste/i.test(k)), JSON.stringify(d));
  check('…with both token abilities', /\{1\}: This token can't be blocked this turn except by creatures with haste/.test(d?.oracleText || '') && /\{2\}, \{T\}, Sacrifice this token: You gain 3 life/.test(d?.oracleText || ''), d?.oracleText);
  check('another card that makes a Gingerbrute reads', comp('Create a Gingerbrute token.', 'Test Card').supported);
  check('"two Gingerbrute tokens" is left by hand or makes two', (() => { const x = comp('Create two Gingerbrute tokens.'); return !x.supported || x.effects.some(e => e.kind === 'create-token' && e.amount === 2); })());
}

section('Reprocess');
{
  const txt = 'Sacrifice any number of artifacts, creatures, and/or lands. Draw a card for each permanent sacrificed this way.';
  const r = comp(txt, 'Reprocess');
  check('compiles with one card-selection', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'card-selection' && r.requirements[0].upTo, JSON.stringify(r));
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Relic', 'Artifact')), c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), l = mk(t, 0, 'battlefield', SC('Field', 'Land')), e = mk(t, 0, 'battlefield', SC('Charm', 'Enchantment'));
  const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, c.instanceId, l.instanceId] });
  check('three permanents sacrificed, three cards drawn', hand(t) === h0 + 3 && !bf(t).some(x => [a, c, l].includes(x)) && bf(t).includes(e), `${h0} -> ${hand(t)}`);
  const t2 = base(); const h2 = hand(t2); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [] });
  check('choosing none draws nothing', hand(t2) === h2);
  const t3 = base(); const en = mk(t3, 0, 'battlefield', SC('Charm', 'Enchantment'));
  let threw = false; try { applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [en.instanceId] }); } catch { threw = true; }
  check('an enchantment is not a legal sacrifice', threw && bf(t3).some(x => x.instanceId === en.instanceId));
}

section("Saheeli, Filigree Master: artifact tap, emblems");
{
  const r = comp('You get an emblem with "Artifact creatures you control get +1/+1" and "Artifact spells you cast cost {1} less to cast."', 'Saheeli, Filigree Master');
  check('two emblems', r.supported && r.effects.length === 2 && r.effects.every(e => e.kind === 'emblem'), JSON.stringify(r.effects));
  check('a different second line stays by hand', !comp('You get an emblem with "Artifact creatures you control get +1/+1" and "Whenever you cast a spell, draw a card."').supported);
  const t = base();
  const th = mk(t, 0, 'battlefield', SC('Thopter', 'Artifact Creature — Thopter', '', { p: 1, t: 1 })), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const def = x => t.game.cardDefinitions[x.definitionId];
  const p0 = effectivePower(th, def(th), t.game), p1 = effectivePower(bear, def(bear), t.game);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('two emblems gained', (t.P(0).emblems || []).length === 2);
  check('artifact creature gets +1/+1, a plain creature does not', effectivePower(th, def(th), t.game) === p0 + 1 && effectivePower(bear, def(bear), t.game) === p1, `${p0}->${effectivePower(th, def(th), t.game)}, ${p1}->${effectivePower(bear, def(bear), t.game)}`);
  const art = scryfallToDefinition(SC('Sol Ring', 'Artifact', '', { cost: '{1}' })), cre = scryfallToDefinition(SC('Bear', 'Creature — Bear', '', { cost: '{1}{G}', p: 2, t: 2 }));
  check('an artifact spell costs {1} less', costChanges(t.game, t.P(0), art, null).delta === -1, JSON.stringify(costChanges(t.game, t.P(0), art, null)));
  check('a creature spell does not', costChanges(t.game, t.P(0), cre, null).delta === 0);
  check("the opponent's artifact spell does not", costChanges(t.game, t.P(1), art, null).delta === 0);
  // +1: scry 1, then may tap an untapped artifact: if you do, draw
  const tap = comp('Scry 1. You may tap an untapped artifact you control. If you do, draw a card.', 'Saheeli, Filigree Master');
  check('the +1 reads, with an artifact-only pick', tap.supported && tap.requirements.some(q => q.kind === 'card-selection' && q.filter === 'artifact|untapped'), JSON.stringify(tap.requirements));
}

section('Power Sink');
{
  const txt = "Counter target spell unless its controller pays {X}. If that player doesn't, they tap all lands with mana abilities they control and lose all unspent mana.";
  const r = comp(txt, 'Power Sink');
  check('compiles', r.supported && r.effects.map(e => e.kind).join() === 'unless-pays,counter-spell,b155B-power-sink', JSON.stringify(r.effects));
  const mkSpell = t => { const c = mk(t, 1, 'hand', SC('Bolt', 'Instant', 'Deal 3.')); t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(c), 1); return { id: `st${++uid}`, kind: 'spell', card: c, controllerId: t.P(1).playerId, label: 'Bolt' }; };
  const putOnStack = (t, obj) => { t.game.stack = [obj]; };
  const bind = r.requirements.find(q => q.kind === 'stack-target').bind;
  { // not paid: countered, lands tapped, pool emptied
    const t = base();
    const f = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')), tm = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4 })), tr = mk(t, 1, 'battlefield', SC('Cavern', 'Land', '{T}: Add {C}.')), mine = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
    const obj = mkSpell(t); putOnStack(t, obj);
    t.P(1).mana = { floating: { W: 0, U: 0, B: 0, R: 2, G: 0, C: 0 } };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: obj.id, eventPlayer: t.P(1).playerId, unlessPaid: false });
    check('the spell is countered', !(t.game.stack || []).length && t.P(1).deck.graveyard.includes(obj.card));
    check('their lands with mana abilities are tapped, not creatures, not mine', f.tapped && tr.tapped && !tm.tapped && !mine.tapped);
    check('their unspent mana is gone', Object.values(t.P(1).mana.floating).every(v => v === 0), JSON.stringify(t.P(1).mana));
  }
  { // paid: nothing happens
    const t = base(); const f = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')); const obj = mkSpell(t); putOnStack(t, obj);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: obj.id, eventPlayer: t.P(1).playerId, unlessPaid: true });
    check('paid: the spell stays, no land is tapped', (t.game.stack || []).includes(obj) && !f.tapped);
  }
}

section('Power Sink / Mana Leak through the real stack (ops.js asks the spell\'s controller to pay)');
for (const [label, kind, answer] of [['Power Sink, paid', 'ps', 'pay'], ['Power Sink, not paid', 'ps', 'no'], ['Mana Leak, not paid', 'ml', 'no']]) {
  const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
  const settle = (picks = {}, seen = []) => { for (let g = 0; g < 30; g++) { const d = t.decision(); if (!d) break; seen.push(d);
    const key = Object.keys(picks).find(k => d.key.includes(k)); let v = key !== undefined ? picks[key] : undefined; if (typeof v === 'function') v = v(d);
    if (v === undefined) { const open = (d.options || []).filter(o => !o.disabled); v = d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : open[0]?.id; }
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`); } return seen; };
  const bear = t.give(0, 'Grizzly Bears', 'hand'); for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  const sp = t.give(1, 'Island', 'hand'); for (let i = 0; i < 4; i++) t.give(1, 'Island', 'battlefield');
  t.game.cardDefinitions[sp.definitionId] = { ...t.game.cardDefinitions[sp.definitionId], name: kind === 'ps' ? 'Power Sink' : 'Mana Leak', typeLine: 'Instant', manaCost: kind === 'ps' ? '{X}{U}' : '{1}{U}', manaValue: kind === 'ps' ? 1 : 2, cmc: kind === 'ps' ? 1 : 2,
    oracleText: kind === 'ps' ? "Counter target spell unless its controller pays {X}. If that player doesn't, they tap all lands with mana abilities they control and lose all unspent mana." : 'Counter target spell unless its controller pays {3}.' };
  t.ctl.dispatch({ type: 'play', instanceId: bear.instanceId }, t.as(0)); settle();
  t.ctl.dispatch({ type: 'play', instanceId: sp.instanceId }, t.as(1));
  const seen = settle({ x: 2, target: () => t.game.stack[0].id, stack: () => t.game.stack[0].id, 'unless-pays': answer });
  const asked = seen.find(d => d.key.includes('unless-pays'));
  check(`${label}: the countered spell's controller is asked to pay`, asked?.playerId === t.P(0).playerId && (kind === 'ml' ? /\{3\}/ : /\{2\}/).test(asked.title), JSON.stringify(asked && [asked.playerId, asked.title]));
  const alive = t.P(0).deck.battlefield.some(c => t.game.cardDefinitions[c.definitionId]?.name === 'Grizzly Bears');
  check(`${label}: ${answer === 'pay' ? 'the spell resolves' : 'the spell is countered'}`, answer === 'pay' ? alive : !alive);
  if (kind === 'ps' && answer === 'no') check('…and their lands are tapped', t.P(0).deck.battlefield.every(c => c.tapped));
}

section('Fateful Handoff');
{
  const txt = 'Draw cards equal to the mana value of target artifact or creature you control. An opponent gains control of that permanent.';
  const r = comp(txt, 'Fateful Handoff');
  check('compiles with a target and an opponent pick', r.supported && r.requirements.length === 2 && r.requirements[0].kind === 'target' && r.requirements[1].kind === 'player', JSON.stringify(r.requirements));
  const t = base(); const big = mk(t, 0, 'battlefield', SC('Titan', 'Creature — Giant', '', { p: 5, t: 5, cmc: 5 }));
  const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: big.instanceId, [r.requirements[1].bind]: t.P(1).playerId });
  check('draws its mana value (5) and the opponent controls it', hand(t) === h0 + 5 && t.P(1).deck.battlefield.some(c => c.instanceId === big.instanceId), `${h0} -> ${hand(t)}`);
  const t2 = base(); const tok = mk(t2, 0, 'battlefield', SC('Relic', 'Artifact', '', { cmc: 0 })); const h2 = hand(t2);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: tok.instanceId, [r.requirements[1].bind]: t2.P(0).playerId });
  check('choosing yourself as the "opponent" changes nothing', t2.P(0).deck.battlefield.some(c => c.instanceId === tok.instanceId));
}

section('Planar Atlas');
{
  const txt = 'You may look at the top four cards of your library. If you do, reveal up to one land card from among them, then put that card on top of your library and the rest on the bottom in a random order.';
  const r = comp(txt, 'Planar Atlas');
  check('compiles with a yes/no and a dig', r.supported && r.requirements[0].kind === 'yes-no' && r.requirements[1].kind === 'dig' && r.requirements[1].onlyIf, JSON.stringify(r.requirements));
  const mkLib = t => { const lib = t.P(0).deck.remainingLibrary; const cs = ['A', 'B', 'C', 'D'].map((n, i) => mk(t, 0, 'library', SC(n, i === 2 ? 'Basic Land — Forest' : 'Creature — Bear', '', { p: 1, t: 1 }))); for (const c of cs) lib.splice(lib.indexOf(c), 1); lib.unshift(...cs); return cs; };
  { const t = base(); const cs = mkLib(t); const before = t.P(0).deck.remainingLibrary.map(c => c.instanceId);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: false });
    check('declining to look leaves the library alone', t.P(0).deck.remainingLibrary.map(c => c.instanceId).join() === before.join()); }
  { const t = base(); const cs = mkLib(t); const n = t.P(0).deck.remainingLibrary.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: true, [r.requirements[1].bind]: { groups: [[cs[2].instanceId]], rest: [cs[0].instanceId, cs[1].instanceId, cs[3].instanceId] } });
    const lib = t.P(0).deck.remainingLibrary;
    check('the land goes on top, the other three to the bottom', lib[0] === cs[2] && lib.length === n && new Set(lib.slice(-3)).size === 3 && [cs[0], cs[1], cs[3]].every(c => lib.slice(-3).includes(c)), lib.slice(0, 2).map(c => nameOf(t, c)).join() + ' | ' + lib.slice(-3).map(c => nameOf(t, c)).join()); }
}

section('Crackling Spellslinger: the next instant or sorcery has storm');
{
  const txt = 'If you cast it, the next instant or sorcery spell you cast this turn has storm.';
  const r = comp(txt, 'Crackling Spellslinger');
  check('compiles with the cast condition', r.supported && r.effects[0].test === 'source-cast' && r.effects[1].kind === 'b155B-next-storm', JSON.stringify(r.effects));
  const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
  const settle = () => { for (let g = 0; g < 30; g++) { const d = t.decision(); if (!d) break; const open = (d.options || []).filter(o => !o.disabled); const v = d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : open[0]?.id; const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!x.ok) throw new Error(x.error); } };
  for (let i = 0; i < 5; i++) t.give(0, 'Forest', 'battlefield');
  const bear = t.give(0, 'Grizzly Bears', 'hand'), sp = t.give(0, 'Island', 'hand'), sp2 = t.give(0, 'Island', 'hand');
  t.game.cardDefinitions[sp.definitionId] = { ...t.game.cardDefinitions[sp.definitionId], name: 'Cantrip', typeLine: 'Instant', manaCost: '{G}', manaValue: 1, cmc: 1, oracleText: 'Draw a card.' };
  applyEffects(t.game, t.P(0).playerId, r.effects.slice(1), { sourceId: null });
  t.ctl.dispatch({ type: 'play', instanceId: bear.instanceId }, t.as(0)); settle();
  check('a creature spell cast first does not use it up', (t.P(0).temporaryPermissions || []).some(x => x.keyword === 'storm'));
  const h0 = t.P(0).deck.hand.length;
  t.ctl.dispatch({ type: 'play', instanceId: sp.instanceId }, t.as(0)); settle();
  check('the instant is copied once (one spell was cast before it): two draws', t.P(0).deck.hand.length - (h0 - 1) === 2, `${h0} -> ${t.P(0).deck.hand.length}`);
  check('…and the grant is used up', !(t.P(0).temporaryPermissions || []).some(x => x.keyword === 'storm'));
  const h1 = t.P(0).deck.hand.length;
  t.ctl.dispatch({ type: 'play', instanceId: sp2.instanceId }, t.as(0)); settle();
  check('the next instant has no storm: one draw', t.P(0).deck.hand.length - (h1 - 1) === 1, `${h1} -> ${t.P(0).deck.hand.length}`);
}

section('Daxos the Returned: Spirit token counts experience counters');
{
  const r = comp('Create a white and black Spirit enchantment creature token. It has "This creature\'s power and toughness are each equal to the number of experience counters you have."', 'Daxos the Returned');
  check('compiles to one 0/0 token', r.supported && r.effects.length === 1 && r.effects[0].kind === 'create-token' && r.effects[0].power === 0 && r.effects[0].colors.join() === 'W,B', JSON.stringify(r.effects));
  const t = base(); t.P(0).counters = { ...(t.P(0).counters || {}), experience: 3 };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const tok = bf(t).find(c => c.token), d = tok && t.game.cardDefinitions[tok.definitionId];
  check('with 3 experience counters it is 3/3', tok && effectivePower(tok, d, t.game) === 3, tok && String(effectivePower(tok, d, t.game)));
  t.P(0).counters.experience = 5;
  check('it grows with more counters', effectivePower(tok, d, t.game) === 5);
  t.P(1).counters = { ...(t.P(1).counters || {}), experience: 9 };
  check("the opponent's counters do not count", effectivePower(tok, d, t.game) === 5);
}

section('Trepanation Blade');
{
  const txt = 'Defending player reveals cards from the top of their library until they reveal a land card. The creature gets +1/+0 until end of turn for each card revealed this way. That player puts the revealed cards into their graveyard.';
  const r = comp(txt, 'Trepanation Blade');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b155B-trepanation', JSON.stringify(r.effects));
  check('another card with these words stays by hand', !comp(txt, 'Other Blade').supported);
  const t = base();
  const blade = mk(t, 0, 'battlefield', SC('Trepanation Blade', 'Artifact — Equipment')), me = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const lib = t.P(1).deck.remainingLibrary, cs = [['A', 'Creature — Bear'], ['B', 'Instant'], ['Field', 'Basic Land — Forest'], ['D', 'Creature — Bear']].map(([n, ty]) => mk(t, 1, 'library', SC(n, ty, '', { p: 1, t: 1 })));
  for (const c of cs) lib.splice(lib.indexOf(c), 1); lib.unshift(...cs);
  const gy0 = t.P(1).deck.graveyard.length, def = t.game.cardDefinitions[me.definitionId];
  t.game.combatState = { attackers: [{ instanceId: me.instanceId, defenderId: t.P(1).playerId }] };
  const b = triggerBindings(t.game, { sourceId: blade.instanceId, event: { type: 'attacks', sourceId: me.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId } });
  check('the trigger binds the attacker and the defending player', b.eventCard === me.instanceId && b.defendingPlayer === t.P(1).playerId, JSON.stringify([b.eventCard, b.defendingPlayer]));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('three cards (to and including the land) go to their graveyard, the fourth stays', t.P(1).deck.graveyard.length === gy0 + 3 && t.P(1).deck.remainingLibrary[0] === cs[3], `${gy0} -> ${t.P(1).deck.graveyard.length}`);
  check('the attacker gets +3/+0', effectivePower(me, def, t.game) === 5, String(effectivePower(me, def, t.game)));
  check('my own library is untouched', t.P(0).deck.remainingLibrary.length > 0 && !t.P(0).deck.graveyard.length);
}

done();
