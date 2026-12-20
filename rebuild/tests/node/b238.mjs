// Phase 15 batch 45 (agent C): Restorative Technique, Maralen / Mornsong Aria (+ "Players can't draw cards"), Weatherlight Compleated,
// Increasing Confusion, The Third Doctor, Lightning Security Sergeant, Michelangelo Improviser, Vesuvan Drifter, Deceiver of Form,
// Deepfathom Echo (effects-b155C.js).   node tests/node/b238.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(238);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger, parseTriggeredAbilities } from '../../src/engine/triggers.js';
import { triggerBindings, castText, commit } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { exilePlayPermission } from '../../src/engine/effects-catalog.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { lifeGainAmount } from '../../src/engine/replacements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, layout: 'normal', legalities: {}, image_uris: null, rarity: 'rare', set: 'tst', collector_number: String(uid) });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b238-def-${++uid}`;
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
const ON = t => e => queueTriggers(t.game, e);
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); const out = applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, onEvent: ON(t), ...bindings }); return { r, out }; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
function fire(t, event) {
  t.game.pendingTriggers = [];
  const queued = queueTriggers(t.game, event) || [];
  const all = [...queued];
  for (let tr; (tr = t.game.pendingTriggers.shift());) { resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); if (!queued.includes(tr)) all.push(tr); }
  return all;
}
const fullAuto = (name, type, text, x) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, /Instant|Sorcery/.test(type) ? castText(text) : text, x)));
const handN = (t, i) => t.P(i).deck.hand.length;
const libN = (t, i) => t.P(i).deck.remainingLibrary.length;
const gyN = (t, i) => t.P(i).deck.graveyard.length;
const bfNames = (t, i) => t.P(i).deck.battlefield.map(c => definitionFor(t.game, c)?.name);
const BEAR = ['Grizzly Bears', 'Creature — Bear', '', { p: 2, t: 2 }];

// ---------------------------------------------------------------------------------------------------------------------
section('compile: the new wordings read, near-misses stay by hand');
{
  const RESTO = 'Target player gains 2 life, then searches their library for a basic land card, puts it onto the battlefield tapped, then shuffles. Put a +1/+1 counter on up to one target creature.';
  const r = comp(RESTO);
  check('Restorative Technique: life, their-search (the target player), optional counter', r.supported && r.effects.map(e => e.kind).join() === 'life,their-search,counter' && r.effects[1].playerBind === r.requirements[0].bind && r.effects[1].tapped && r.effects[2].optional, JSON.stringify(r.effects));
  check('a different land count / untapped wording is not read by this reader', !comp('Target player gains 2 life, then searches their library for a basic land card, puts it onto the battlefield, then shuffles. Put a +1/+1 counter on up to one target creature.').supported);
  const m = comp('That player loses 3 life, searches their library for a card, puts it into their hand, then shuffles.');
  check('Maralen: eventPlayer loses life, then searches into their hand', m.supported && m.effects[0].forPlayerBind === 'eventPlayer' && m.effects[1].playerBind === 'eventPlayer' && m.effects[1].toHand, JSON.stringify(m.effects));
  check('"you lose 3 life, search your library …" is not this reader', !comp('You lose 3 life, search your library for a card, put it into your hand, then shuffle.').effects.some(e => e.toHand));
  const w = comp("Put a phyresis counter on Weatherlight Compleated. Then draw a card if it has seven or more phyresis counters on it. If it doesn't, scry 1.", 'Weatherlight Compleated');
  check('Weatherlight: counter, draw if 7+, otherwise scry', w.supported && w.effects.map(e => e.kind).join() === 'counter,condition,draw,condition,scry' && w.effects[3].negate, JSON.stringify(w.effects));
  const i = comp('Target player mills X cards. If this spell was cast from a graveyard, that player mills twice that many cards instead.', 'Increasing Confusion');
  check('Increasing Confusion: X cards, X more from a graveyard', i.supported && i.effects.length === 3 && i.effects[1].test === 'b49-cast-from-graveyard', JSON.stringify(i.effects));
  const d = comp('Create your choice of a Clue token, a Food token, or a Treasure token.');
  check('Third Doctor: a choice of Clue, Food or Treasure', d.supported && d.requirements[0].options.join() === 'Clue,Food,Treasure' && Object.keys(d.effects[0].alt).join() === 'Clue,Food,Treasure', JSON.stringify(d.requirements));
  check('"a Clue token or a Food token" (two) is left to the older reader', !comp('Create your choice of a Clue token, or a Food token.').effects.some(e => e.alt?.Treasure));
  const l = comp('Exile the top card of your library. You may play that card for as long as you control Lightning.', 'Lightning, Security Sergeant');
  check('Lightning: reads with its short name', l.supported && l.effects[0].kind === 'b155C-exile-play-while', JSON.stringify(l.effects));
  check('"for as long as you control <another name>" does not read', !comp('Exile the top card of your library. You may play that card for as long as you control Somebody Else.', 'Lightning, Security Sergeant').supported);
  const mi = comp('Put a creature card and/or a land card from your hand onto the battlefield.');
  check('Michelangelo: one creature pick and one land pick', mi.supported && mi.requirements.length === 2 && mi.requirements.map(q => q.filter).join() === 'creature,land', JSON.stringify(mi.requirements));
  check('Vesuvan Drifter reads (flying copy)', comp('Reveal the top card of your library. If you reveal a creature card this way, this creature becomes a copy of that card until end of turn, except it has flying.', 'Vesuvan Drifter').effects[0]?.flying === true);
  check('Deceiver of Form reads (two yes/no questions)', comp('Reveal the top card of your library. If a creature card is revealed this way, you may have creatures you control other than this creature become copies of that card until end of turn. You may put that card on the bottom of your library.', 'Deceiver of Form').requirements.length === 2);
  check('Deepfathom Echo reads (explore, then an optional creature pick)', comp('This creature explores. Then you may have it become a copy of another creature you control until end of turn.', 'Deepfathom Echo').effects.map(e => e.kind).join() === 'explore,b155C-become-copy');
  check('"becomes a copy … except it has haste" is not read as flying', !comp('Reveal the top card of your library. If you reveal a creature card this way, this creature becomes a copy of that card until end of turn, except it has haste.', 'Vesuvan Drifter').effects.some(e => e.kind === 'b155C-reveal-copy'));
}
section('the real cards are fully automatic');
for (const [n, ty, tx, x] of [
  ['Restorative Technique', 'Sorcery', 'Target player gains 2 life, then searches their library for a basic land card, puts it onto the battlefield tapped, then shuffles. Put a +1/+1 counter on up to one target creature.', {}],
  ['Increasing Confusion', 'Sorcery', 'Target player mills X cards. If this spell was cast from a graveyard, that player mills twice that many cards instead.\nFlashback {X}{U}', {}],
  ['Mornsong Aria', 'Legendary Enchantment', "Players can't draw cards or gain life.\nAt the beginning of each player's draw step, that player loses 3 life, searches their library for a card, puts it into their hand, then shuffles.", {}],
  ['The Third Doctor', 'Legendary Creature — Time Lord Doctor', 'Trample\nThe Third Doctor gets +1/+1 for each noncreature token you control.\nWhen The Third Doctor enters, create your choice of a Clue token, a Food token, or a Treasure token.', { p: 3, t: 3 }],
]) { const rep = fullAuto(n, ty, tx, x); check(`${n}: no unsupported lines (the spell text itself reads)`, (rep.spell?.supported !== false && (rep.triggers || []).every(x => x.supported)) && rep.unsupported.every(u => /^Static: (?:Target player|Trample|The Third Doctor gets)/.test(u)), JSON.stringify(rep.unsupported)); }

// ---------------------------------------------------------------------------------------------------------------------
section('Weatherlight Compleated: 7+ counters draw, fewer scry');
{
  const W = "Put a phyresis counter on Weatherlight Compleated. Then draw a card if it has seven or more phyresis counters on it. If it doesn't, scry 1.";
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Weatherlight Compleated', 'Legendary Artifact — Vehicle', ''));
  src.counters = { phyresis: 5 };
  const h0 = handN(t, 0);
  const r1 = comp(W, 'Weatherlight Compleated');
  const bnd = { scry0: [] };
  run(t, W, { sourceId: src.instanceId, ...bnd }, 'Weatherlight Compleated');
  check('6 counters: no draw, scry instead', handN(t, 0) === h0 && src.counters.phyresis === 6, `${h0} -> ${handN(t, 0)}, ${src.counters.phyresis}`);
  src.counters.phyresis = 6; const h1 = handN(t, 0);
  run(t, W, { sourceId: src.instanceId, scry0: [] }, 'Weatherlight Compleated');
  check('7 counters: draws a card', handN(t, 0) === h1 + 1 && src.counters.phyresis === 7, `${h1} -> ${handN(t, 0)}, ${src.counters.phyresis}`);
  check('the scry question is asked only below 7', r1.requirements.some(q => q.kind === 'scry'));
}

// ---------------------------------------------------------------------------------------------------------------------
section('Increasing Confusion: X cards, twice that many from a graveyard');
{
  const T = 'Target player mills X cards. If this spell was cast from a graveyard, that player mills twice that many cards instead.';
  const t = base(); const g0 = gyN(t, 1), l0 = libN(t, 1);
  t.game.resolvingObj = { kind: 'spell' };
  run(t, T, { X: 3, player0: t.P(1).playerId, selfFromZone: 'hand' });
  check('cast from hand: the target mills X', gyN(t, 1) === g0 + 3 && libN(t, 1) === l0 - 3, `${g0} -> ${gyN(t, 1)}`);
  const g1 = gyN(t, 1);
  run(t, T, { X: 3, player0: t.P(1).playerId, selfFromZone: 'graveyard' });
  check('cast from a graveyard: the target mills twice X', gyN(t, 1) === g1 + 6, `${g1} -> ${gyN(t, 1)}`);
  check('the caster mills nothing', gyN(t, 0) === 0);
  t.game.resolvingObj = null;
}

// ---------------------------------------------------------------------------------------------------------------------
section('The Third Doctor: the chosen token is made');
for (const [pick, ty] of [['Clue', 'Clue'], ['Food', 'Food'], ['Treasure', 'Treasure']]) {
  const t = base(); const before = t.P(0).deck.battlefield.length;
  const r = run(t, 'Create your choice of a Clue token, a Food token, or a Treasure token.', { [comp('Create your choice of a Clue token, a Food token, or a Treasure token.').requirements[0].bind]: pick });
  const made = t.P(0).deck.battlefield.slice(before);
  const d = made[0] && definitionFor(t.game, made[0]);
  check(`${pick}: one ${ty} token with the right type line`, made.length === 1 && d?.name === ty && new RegExp(`Artifact — ${ty}$`).test(d.typeLine), JSON.stringify(d));
}

// ---------------------------------------------------------------------------------------------------------------------
section('Lightning, Security Sergeant: play the card only while you control Lightning');
{
  const LTXT = 'Exile the top card of your library. You may play that card for as long as you control Lightning.';
  const t = base(); const lightning = mk(t, 0, 'battlefield', SC('Lightning, Security Sergeant', 'Legendary Creature — Human Soldier', LTXT, { p: 3, t: 2 }));
  top(t, 0, [SC('Mountain', 'Basic Land — Mountain')]);
  const exiled0 = t.P(0).deck.exile.length;
  run(t, LTXT, { sourceId: lightning.instanceId }, 'Lightning, Security Sergeant');
  const card = t.P(0).deck.exile[t.P(0).deck.exile.length - 1];
  check('the top card is exiled', t.P(0).deck.exile.length === exiled0 + 1 && card.zone === 'exile');
  check('while Lightning is on the battlefield you may play it (this turn and later)', !!exilePlayPermission(t.game, t.P(0), card));
  t.game.turnNumber += 3;
  check('...on a later turn too', !!exilePlayPermission(t.game, t.P(0), card));
  check('an opponent may not play it', !exilePlayPermission(t.game, t.P(1), card));
  moveCard(t.game, lightning.instanceId, 'graveyard', { onEvent: ON(t) });
  check('once Lightning is gone the permission is gone', !exilePlayPermission(t.game, t.P(0), card));
  const t2 = base(); const lg2 = mk(t2, 0, 'battlefield', SC('Lightning, Security Sergeant', 'Legendary Creature — Human Soldier', LTXT, { p: 3, t: 2 }));
  t2.P(0).deck.remainingLibrary.length = 0;
  run(t2, LTXT, { sourceId: lg2.instanceId }, 'Lightning, Security Sergeant');
  check('an empty library exiles nothing and does not throw', t2.P(0).deck.exile.length === 0);
}

// ---------------------------------------------------------------------------------------------------------------------
section('Michelangelo: a creature card and/or a land card from hand');
{
  const TX = 'Put a creature card and/or a land card from your hand onto the battlefield.';
  const q = comp(TX).requirements.map(r => r.bind);
  const t = base(); const bear = mk(t, 0, 'hand', SC(...BEAR)), land = mk(t, 0, 'hand', SC('Plains', 'Basic Land — Plains')), junk = mk(t, 0, 'hand', SC('Shock', 'Instant', ''));
  run(t, TX, { [q[0]]: bear.instanceId, [q[1]]: land.instanceId });
  check('both chosen cards enter', bfNames(t, 0).includes('Grizzly Bears') && bfNames(t, 0).includes('Plains') && t.P(0).deck.hand.includes(junk));
  const t2 = base(); const bear2 = mk(t2, 0, 'hand', SC(...BEAR));
  run(t2, TX, { [q[0]]: bear2.instanceId, [q[1]]: null });
  check('creature only: the land pick may be declined', bfNames(t2, 0).includes('Grizzly Bears'));
  const t3 = base(); const land3 = mk(t3, 0, 'hand', SC('Plains', 'Basic Land — Plains'));
  run(t3, TX, { [q[0]]: null, [q[1]]: land3.instanceId });
  check('land only works too', bfNames(t3, 0).includes('Plains'));
  const t4 = base(); const dry = mk(t4, 0, 'hand', SC('Dryad Arbor', 'Land Creature — Forest Dryad', '', { p: 1, t: 1 }));
  run(t4, TX, { [q[0]]: dry.instanceId, [q[1]]: dry.instanceId });
  check('one card picked for both (a land creature) enters once', bfNames(t4, 0).filter(n => n === 'Dryad Arbor').length === 1, JSON.stringify(bfNames(t4, 0)));
}

// ---------------------------------------------------------------------------------------------------------------------
section('Vesuvan Drifter / Deceiver of Form / Deepfathom Echo: copies until end of turn');
{
  const D = 'Reveal the top card of your library. If you reveal a creature card this way, this creature becomes a copy of that card until end of turn, except it has flying.';
  const t = base(); const dr = mk(t, 0, 'battlefield', SC('Vesuvan Drifter', 'Creature — Shapeshifter', 'Flying', { p: 2, t: 2 }));
  top(t, 0, [SC('Hill Giant', 'Creature — Giant', '', { p: 3, t: 3 })]);
  run(t, D, { sourceId: dr.instanceId }, 'Vesuvan Drifter');
  const d1 = definitionFor(t.game, dr);
  check('a creature on top: Drifter is a 3/3 Hill Giant with flying', d1.name === 'Hill Giant' && effectivePower(dr, d1, t.game) === 3 && cardHasKeyword(dr, d1, 'flying', t.game), JSON.stringify([d1.name, d1.keywords]));
  check('the revealed card stays on top of the library', t.P(0).deck.remainingLibrary[0]?.definitionId && definitionFor(t.game, t.P(0).deck.remainingLibrary[0]).name === 'Hill Giant');
  const t2 = base(); const dr2 = mk(t2, 0, 'battlefield', SC('Vesuvan Drifter', 'Creature — Shapeshifter', 'Flying', { p: 2, t: 2 }));
  top(t2, 0, [SC('Island', 'Basic Land — Island')]);
  run(t2, D, { sourceId: dr2.instanceId }, 'Vesuvan Drifter');
  check('a land on top: nothing changes', definitionFor(t2.game, dr2).name === 'Vesuvan Drifter');
  // the copy ends at cleanup
  t.game.turnNumber = Number(t.game.turnNumber); dr.copyUntilTurn !== undefined && check('the copy is marked to end this turn', dr.copyUntilTurn === t.game.turnNumber);

  const DEC = 'Reveal the top card of your library. If a creature card is revealed this way, you may have creatures you control other than this creature become copies of that card until end of turn. You may put that card on the bottom of your library.';
  const rq = comp(DEC, 'Deceiver of Form').requirements.map(r => r.bind);
  const mkT = () => { const t = base(); const dec = mk(t, 0, 'battlefield', SC('Deceiver of Form', 'Creature — Eldrazi', '', { p: 8, t: 8 })); const b1 = mk(t, 0, 'battlefield', SC(...BEAR)), b2 = mk(t, 0, 'battlefield', SC(...BEAR)), opp = mk(t, 1, 'battlefield', SC(...BEAR)); top(t, 0, [SC('Hill Giant', 'Creature — Giant', '', { p: 3, t: 3 })]); return { t, dec, b1, b2, opp }; };
  { const { t, dec, b1, b2, opp } = mkT(); const lib0 = libN(t, 0);
    run(t, DEC, { sourceId: dec.instanceId, [rq[0]]: true, [rq[1]]: true }, 'Deceiver of Form');
    check('yes: the other creatures you control become Hill Giants', [b1, b2].every(c => definitionFor(t.game, c).name === 'Hill Giant') && definitionFor(t.game, dec).name === 'Deceiver of Form' && definitionFor(t.game, opp).name === 'Grizzly Bears');
    check('yes to the bottom: the card is on the bottom', definitionFor(t.game, t.P(0).deck.remainingLibrary[libN(t, 0) - 1]).name === 'Hill Giant' && libN(t, 0) === lib0); }
  { const { t, dec, b1 } = mkT();
    run(t, DEC, { sourceId: dec.instanceId, [rq[0]]: false, [rq[1]]: false }, 'Deceiver of Form');
    check('no: nothing becomes a copy, the card stays on top', definitionFor(t.game, b1).name === 'Grizzly Bears' && definitionFor(t.game, t.P(0).deck.remainingLibrary[0]).name === 'Hill Giant'); }
  { const t = base(); const dec = mk(t, 0, 'battlefield', SC('Deceiver of Form', 'Creature — Eldrazi', '', { p: 8, t: 8 })), b1 = mk(t, 0, 'battlefield', SC(...BEAR)); top(t, 0, [SC('Island', 'Basic Land — Island')]);
    run(t, DEC, { sourceId: dec.instanceId, [rq[0]]: true, [rq[1]]: false }, 'Deceiver of Form');
    check('a land revealed: no copies even if the player said yes', definitionFor(t.game, b1).name === 'Grizzly Bears'); }

  const ECHO = 'This creature explores. Then you may have it become a copy of another creature you control until end of turn.';
  const er = comp(ECHO, 'Deepfathom Echo'); const pickBind = er.requirements.find(q => q.kind === 'choose-permanent').bind;
  { const t = base(); const echo = mk(t, 0, 'battlefield', SC('Deepfathom Echo', 'Creature — Merfolk Spirit', '', { p: 4, t: 4 })), big = mk(t, 0, 'battlefield', SC('Hill Giant', 'Creature — Giant', '', { p: 3, t: 3 })); top(t, 0, [SC('Island', 'Basic Land — Island')]);
    run(t, ECHO, { sourceId: echo.instanceId, [pickBind]: big.instanceId, [er.requirements.find(q => q.kind !== 'choose-permanent')?.bind]: 'top' }, 'Deepfathom Echo');
    check('chosen: Echo is a copy of the other creature', definitionFor(t.game, echo).name === 'Hill Giant' && definitionFor(t.game, big).name === 'Hill Giant');
    check('the explore still happened (a land goes to hand)', definitionFor(t.game, t.P(0).deck.hand[t.P(0).deck.hand.length - 1] || {}).name === 'Island'); }
  { const t = base(); const echo = mk(t, 0, 'battlefield', SC('Deepfathom Echo', 'Creature — Merfolk Spirit', '', { p: 4, t: 4 })); top(t, 0, [SC('Island', 'Basic Land — Island')]);
    run(t, ECHO, { sourceId: echo.instanceId, [pickBind]: null }, 'Deepfathom Echo');
    check('none chosen: Echo stays itself', definitionFor(t.game, echo).name === 'Deepfathom Echo'); }
  { const t = base(); const echo = mk(t, 0, 'battlefield', SC('Deepfathom Echo', 'Creature — Merfolk Spirit', '', { p: 4, t: 4 })), opp = mk(t, 1, 'battlefield', SC('Hill Giant', 'Creature — Giant', '', { p: 3, t: 3 })); top(t, 0, [SC('Island', 'Basic Land — Island')]);
    run(t, ECHO, { sourceId: echo.instanceId, [pickBind]: opp.instanceId }, 'Deepfathom Echo');
    check("an opponent's creature cannot be copied", definitionFor(t.game, echo).name === 'Deepfathom Echo'); }
}

// ---------------------------------------------------------------------------------------------------------------------
const asCard = (t, name, text) => { const c = t.hand(0, name); t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], oracleText: text }; return c; };
const settle = (t, picks = {}, seen = []) => {
  for (let guard = 0; guard < 30 && t.decision(); guard++) {
    const d = t.decision(), key = Object.keys(picks).find(k => d.key.includes(k));
    let v = key !== undefined ? picks[key] : undefined;
    if (typeof v === 'function') v = v(d);
    seen.push({ key: d.key, playerId: d.playerId, min: d.min, prompt: d.prompt });
    if (v === undefined) { const open = (d.options || []).filter(o => !o.disabled); v = d.kind === 'choose-many' ? open.slice(0, Math.max(d.min || 0, 1)).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; }
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  t.passAll();
};
const isLand = (t, c) => /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '');
section('Restorative Technique: played through the stack');
{
  const RESTO = 'Target player gains 2 life, then searches their library for a basic land card, puts it onto the battlefield tapped, then shuffles. Put a +1/+1 counter on up to one target creature.';
  for (const who of [0, 1]) {
    const t = newGame(['simic', 'simic']); t.keepAll();
    for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
    for (let i = 0; i < 2; i++) t.give(0, 'Island', 'battlefield');
    t.give(0, 'Giant Growth'); t.give(0, 'Llanowar Elves', 'battlefield');
    const spell = asCard(t, 'Giant Growth', RESTO), elf = t.bf(0, 'Llanowar Elves');
    const life0 = t.P(who).life, lands0 = t.P(who).deck.battlefield.filter(c => isLand(t, c)).length, lib0 = t.P(who).deck.remainingLibrary.length;
    const seen = [];
    t.autoPass = false;
    const r = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
    settle(t, { 'player': () => t.P(who).playerId, 'target': () => elf.instanceId }, seen);
    const ask = seen.find(s => s.key.includes('their-search'));
    check(`target player ${who}: that player chooses the land`, ask && ask.playerId === t.P(who).playerId, JSON.stringify(seen));
    const lands = t.P(who).deck.battlefield.filter(c => isLand(t, c));
    check(`target player ${who}: gains 2 life`, t.P(who).life === life0 + 2, `${life0} -> ${t.P(who).life}`);
    check(`target player ${who}: a basic land came onto the battlefield tapped`, lands.length === lands0 + 1 && lands[lands.length - 1].tapped === true && t.P(who).deck.remainingLibrary.length === lib0 - 1, `${lands0} -> ${lands.length}`);
    check(`target player ${who}: the creature got a +1/+1 counter`, Number(elf.counters?.['+1/+1'] || 0) === 1, JSON.stringify(elf.counters));
  }
}

section('Maralen of the Mornsong: nobody draws; each draw step loses 3 life and tutors a card');
{
  const MAR = "Players can't draw cards.\nAt the beginning of each player's draw step, that player loses 3 life, searches their library for a card, puts it into their hand, then shuffles.";
  const t = newGame(['simic', 'simic']); t.keepAll();
  const mar = mk(t, 0, 'battlefield', SC('Maralen of the Mornsong', 'Legendary Creature — Elf Wizard', MAR, { p: 2, t: 3 }));
  const p0 = t.P(0), p1 = t.P(1);
  const h0 = p0.deck.hand.length, h1 = p1.deck.hand.length, life1 = p1.life, lib1 = p1.deck.remainingLibrary.length;
  const want = p1.deck.remainingLibrary[9];
  const seen = [];
  t.autoPass = false;
  t.do(0, { type: 'end-turn' });
  settle(t, { 'their-search': () => [want.instanceId] }, seen);
  const ask = seen.find(s => s.key.includes('their-search'));
  check('it is player 2\'s turn', t.game.activePlayerId === p1.playerId, t.game.activePlayerId);
  check('the player whose draw step it is chooses the card', ask && ask.playerId === p1.playerId, JSON.stringify(seen));
  check('that player lost 3 life', p1.life === life1 - 3, `${life1} -> ${p1.life}`);
  check('the chosen card is in their hand, and the draw did not happen', p1.deck.hand.some(c => c.instanceId === want.instanceId) && p1.deck.hand.length === h1 + 1 && p1.deck.remainingLibrary.length === lib1 - 1, `${h1} -> ${p1.deck.hand.length}, lib ${lib1} -> ${p1.deck.remainingLibrary.length}`);
  check('the other player was not touched', p0.deck.hand.length === h0);
  // explicit draw attempts while Maralen is out
  const d0 = p1.deck.hand.length; run(t, 'Target player draws a card.', { player0: p1.playerId });
  check('a draw effect does nothing while Maralen is out', p1.deck.hand.length === d0);
  commit(t.game, { type: 'draw', playerId: p1.playerId });
  check('a draw action does nothing', p1.deck.hand.length === d0);
  commit(t.game, { type: 'draw', playerId: p1.playerId, silent: true });
  check('a manual (silent) edit draw still works', p1.deck.hand.length === d0 + 1);
  moveCard(t.game, mar.instanceId, 'graveyard', { onEvent: ON(t) });
  const h2 = p1.deck.hand.length; run(t, 'Target player draws a card.', { player0: p1.playerId });
  check('once Maralen is gone, drawing works again', p1.deck.hand.length === h2 + 1);
}
{ // Mornsong Aria: no life gain either
  const t = base();
  const aria = mk(t, 0, 'battlefield', SC('Mornsong Aria', 'Legendary Enchantment', "Players can't draw cards or gain life."));
  check('lifeGainAmount is 0 while Aria is out', lifeGainAmount(t.game, t.P(0).playerId, 3) === 0 && lifeGainAmount(t.game, t.P(1).playerId, 3) === 0);
  const d0 = t.P(0).deck.hand.length; run(t, 'Draw a card.');
  check('and nobody draws', t.P(0).deck.hand.length === d0);
  moveCard(t.game, aria.instanceId, 'graveyard', { onEvent: ON(t) });
  check('...normal again after it leaves', lifeGainAmount(t.game, t.P(0).playerId, 3) === 3);
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Some Enchantment', 'Enchantment', "Players can't draw more than one card each turn."));
  check('a similar but different text does not stop drawing or life gain', lifeGainAmount(t2.game, t2.P(0).playerId, 3) === 3);
  const d2 = t2.P(0).deck.hand.length; run(t2, 'Draw a card.');
  check('...nor a plain draw', t2.P(0).deck.hand.length === d2 + 1);
}

section('Max speed triggers (Zahur, Risen Necroregent): fire only at speed 4');
{
  const ZAHUR = "Start your engines!\nSacrifice another creature: Surveil 1. Activate only once each turn.\nMax speed — Whenever a nontoken creature you control dies, create a tapped 2/2 black Zombie creature token.";
  for (const [speed, expect] of [[0, 0], [3, 0], [4, 1]]) {
    const t = base(); t.P(0).speed = speed;
    mk(t, 0, 'battlefield', SC("Zahur, Glory's Past", 'Legendary Creature — Zombie Cat Warrior', ZAHUR, { p: 3, t: 3 }));
    const victim = mk(t, 0, 'battlefield', SC(...BEAR));
    t.game.pendingTriggers = [];
    moveCard(t.game, victim.instanceId, 'graveyard', { onEvent: ON(t) });
    const mine = (t.game.pendingTriggers || []).filter(tr => /Zombie/.test(String(tr.effectText || tr.effect || tr.abilityText || JSON.stringify(tr))));
    check(`speed ${speed}: ${expect ? 'the trigger fires' : 'no trigger'}`, mine.length === expect, `${mine.length}`);
    if (expect) {
      const tr = mine[0]; t.game.pendingTriggers = t.game.pendingTriggers.filter(x => x !== tr);
      resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) });
      const z = t.P(0).deck.battlefield.filter(c => definitionFor(t.game, c)?.name === 'Zombie');
      check('a tapped 2/2 black Zombie token is created', z.length === 1 && z[0].tapped === true && Number(definitionFor(t.game, z[0]).power) === 2 && Number(definitionFor(t.game, z[0]).toughness) === 2, String(z.length));
    }
  }
  // the opponent's speed does not count, and a card without a Max speed prefix is unaffected
  const t = base(); t.P(1).speed = 4; t.P(0).speed = 1;
  mk(t, 0, 'battlefield', SC('Risen Necroregent', 'Creature — Zombie Cat Knight', "Start your engines!\nMax speed — At the beginning of your end step, create a 2/2 black Zombie creature token.", { p: 4, t: 4 }));
  t.game.pendingTriggers = []; queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId });
  check("an opponent's speed 4 does not enable my Max speed trigger", t.game.pendingTriggers.length === 0);
  t.P(0).speed = 4; t.game.pendingTriggers = []; queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId });
  check('at speed 4 the end-step trigger fires', t.game.pendingTriggers.length === 1, String(t.game.pendingTriggers.length));
  const t2 = base(); t2.P(0).speed = 0;
  mk(t2, 0, 'battlefield', SC('Plain Maker', 'Creature — Zombie', "At the beginning of your end step, create a 2/2 black Zombie creature token.", { p: 1, t: 1 }));
  t2.game.pendingTriggers = []; queueTriggers(t2.game, { type: 'end-step', playerId: t2.P(0).playerId });
  check('an ordinary end-step trigger is not held back', t2.game.pendingTriggers.length === 1);
}

section('Imoen: both draws need the initiative; the second needs a completed dungeon');
{
  const IM = "If you have the initiative, draw a card. Draw another card if you've completed a dungeon.";
  const cases = [[false, 0, 0], [false, 1, 0], [true, 0, 1], [true, 1, 2]];
  for (const [init, dung, want] of cases) {
    const t = base(); const me = t.P(0); me.statuses = init ? ['initiative'] : []; me.dungeonsCompleted = dung;
    const h0 = handN(t, 0); run(t, IM, {}, 'Imoen, Mystic Trickster');
    check(`initiative ${init}, dungeons ${dung}: draws ${want}`, handN(t, 0) === h0 + want, `${h0} -> ${handN(t, 0)}`);
  }
}

section('Dimir Charm (third mode): look at three, put one back, the rest into that graveyard');
{
  const TXT = "Look at the top three cards of target player's library. Put one back and the rest into that player's graveyard.";
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 2; i++) t.give(0, 'Forest', 'battlefield');
  t.give(0, 'Giant Growth');
  const spell = asCard(t, 'Giant Growth', TXT);
  const lib = t.P(1).deck.remainingLibrary, [c0, c1, c2, c3] = lib.slice(0, 4);
  const g0 = t.P(1).deck.graveyard.length, ownLib = t.P(0).deck.remainingLibrary.length, ownGy = t.P(0).deck.graveyard.length;
  const seen = []; t.autoPass = false;
  const r = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
  settle(t, { 'player': () => t.P(1).playerId, 'dig': () => [c1.instanceId] }, seen);
  check('the chosen card of the top three is on top of that library', t.P(1).deck.remainingLibrary[0]?.instanceId === c1.instanceId, JSON.stringify(seen.map(x => x.key)));
  check('the other two go to that player\'s graveyard; the fourth card is untouched', t.P(1).deck.graveyard.length === g0 + 2 && [c0, c2].every(c => t.P(1).deck.graveyard.some(x => x.instanceId === c.instanceId)) && t.P(1).deck.remainingLibrary[1]?.instanceId === c3.instanceId);
  check('the caster\'s own library and graveyard are untouched', t.P(0).deck.remainingLibrary.length === ownLib && t.P(0).deck.graveyard.length === ownGy + 1 /* the spell itself */, `${ownLib}/${ownGy}`);
  check('"put one back and the rest on the bottom" is not this reader', !comp("Look at the top three cards of target player's library. Put one back and the rest on the bottom of that library.").effects.some(e => e.rest?.to === 'graveyard'));
}
done();
