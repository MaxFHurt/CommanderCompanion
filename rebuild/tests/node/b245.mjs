// Phase 15 batch 48 (agent A): Howl of the Horde, Night Nurse, Gideon Champion of Justice, Garruk Veiled Butcher, Archmage's Newt,
// Meticulous Excavation, Ancestral Communion (effects-b158A.js).   node tests/node/b245.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(245);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, exiledWith } from '../../src/engine/effects.js';
import { queueTriggers, collectTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { specialRows } from '../../src/game/legal.js';
import { castModes } from '../../src/game/casting.js';
import { gatherB158A } from '../../src/engine/effects-b158A.js';
import { castTriggers } from '../../src/engine/keyword-triggers.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b245-def-${++uid}`;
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
const G = t => t.game;
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const ev = t => e => queueTriggers(G(t), e);
const run = (t, text, bindings = {}, name = 'Test Card', who = 0) => { const r = comp(text, name); applyEffects(G(t), t.P(who).playerId, r.effects, { sourceId: null, onEvent: ev(t), ...bindings }); return r; };
const pend = t => (G(t).pendingTriggers || []).filter(x => x.compiled?.effects?.length);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const inZone = (t, i, zone, c) => (t.P(i).deck[zone] || []).some(x => x.instanceId === c.instanceId);

section('Howl of the Horde: copy the next instant or sorcery; raid adds a second copy');
const HOWL = 'When you next cast an instant or sorcery spell this turn, copy that spell. You may choose new targets for the copy. Raid — If you attacked this turn, when you next cast an instant or sorcery spell this turn, copy that spell an additional time. You may choose new targets for the copy.';
{
  const r = comp(HOWL, 'Howl of the Horde');
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  for (const attacked of [false, true]) {
    const t = base();
    if (attacked) queueTriggers(G(t), { type: 'attacks', sourceId: 'a1', controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
    run(t, HOWL, {}, 'Howl of the Horde');
    check(`${attacked ? 'attacked' : 'did not attack'}: ${attacked ? 'two' : 'one'} delayed copy`, (G(t).delayedTriggers || []).length === (attacked ? 2 : 1), String((G(t).delayedTriggers || []).length));
    queueTriggers(G(t), { type: 'spell-cast', sourceId: 'c1', controllerId: t.P(1).playerId, typeLine: 'Instant', definitionId: 'x' });
    check('an opponent\'s spell: nothing yet', pend(t).length === 0 && (G(t).delayedTriggers || []).length === (attacked ? 2 : 1));
    queueTriggers(G(t), { type: 'spell-cast', sourceId: 'c2', controllerId: t.P(0).playerId, typeLine: 'Creature — Bear', definitionId: 'x' });
    check('my creature spell: nothing yet', pend(t).length === 0);
    queueTriggers(G(t), { type: 'spell-cast', sourceId: 'c3', controllerId: t.P(0).playerId, typeLine: 'Sorcery', definitionId: 'x' });
    check(`my sorcery: ${attacked ? 'two copy triggers' : 'one copy trigger'}`, pend(t).length === (attacked ? 2 : 1), String(pend(t).length));
    queueTriggers(G(t), { type: 'spell-cast', sourceId: 'c4', controllerId: t.P(0).playerId, typeLine: 'Instant', definitionId: 'x' });
    check('only the NEXT spell: a later instant adds none', pend(t).length === (attacked ? 2 : 1), String(pend(t).length));
  }
}

section('Night Nurse: a permanent card put into your graveyard from anywhere this turn');
{
  const TXT = 'Choose target permanent card in your graveyard that was put there from anywhere this turn. Return it to your hand.';
  const r = comp(TXT, 'Night Nurse, Healer of Heroes');
  check('supported, one graveyard question', r.supported && r.requirements.length === 1 && r.requirements[0].anyArrival === true, JSON.stringify(r.requirements));
  const t = base();
  const fresh = mk(t, 0, 'battlefield', SC('Fresh Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const old = mk(t, 0, 'graveyard', SC('Old Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  moveCard(G(t), fresh.instanceId, 'graveyard', { onEvent: ev(t), moveReason: 'destroy' });
  const q = r.requirements[0], seen = [];
  // the question's options: gather through the engine's own gatherer is exercised by the game tests; here check the filter rows
  const arrived = G(t).b114Tally?.toGraveyard || [];
  check('the tally knows the fresh card and not the old one', arrived.some(x => x.id === fresh.instanceId) && !arrived.some(x => x.id === old.instanceId));
  run(t, TXT, { b158Agy: [fresh.instanceId] }, 'Night Nurse, Healer of Heroes');
  check('the chosen card returns to hand', inZone(t, 0, 'hand', fresh) && !inZone(t, 0, 'graveyard', fresh) && inZone(t, 0, 'graveyard', old));
}

section('Gideon, Champion of Justice (0): a creature with P/T = loyalty, indestructible, damage prevented');
{
  const TXT = "Until end of turn, Gideon becomes a Human Soldier creature with power and toughness each equal to the number of loyalty counters on him and gains indestructible. He's still a planeswalker. Prevent all damage that would be dealt to him this turn.";
  const r = comp(TXT, 'Gideon, Champion of Justice');
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Gideon, Champion of Justice', 'Legendary Planeswalker — Gideon', ''));
  g.counters = { loyalty: 4 };
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: g.instanceId, onEvent: ev(t) });
  const d = withOverlay(g, G(t).cardDefinitions[g.definitionId]);
  check('power and toughness are the loyalty (4/4)', effectivePower(g, d, G(t)) === 4 && effectiveToughness(g, d, G(t)) === 4, `${effectivePower(g, d, G(t))}/${effectiveToughness(g, d, G(t))}`);
  check('indestructible', cardHasKeyword(g, d, 'indestructible', G(t)) || (g.temporaryEffects || []).some(e => e.keyword === 'indestructible') || /indestructible/i.test(JSON.stringify(g)), JSON.stringify(g.temporaryEffects || g.grantedKeywords));
  check('a creature (and still a planeswalker)', (g.temporaryEffects || []).some(e => e.kind === 'animate' && (e.addTypes || []).includes('Creature')) && /Planeswalker/.test(d.typeLine) && /Creature/.test(d.typeLine), d.typeLine);
  check('has no duration beyond the turn (expires at cleanup)', (g.temporaryEffects || []).some(e => e.kind === 'animate' && e.expires === 'cleanup'));
  const t2 = base(); const g2 = mk(t2, 0, 'battlefield', SC('Gideon, Champion of Justice', 'Legendary Planeswalker — Gideon', '')); g2.counters = { loyalty: 7 };
  applyEffects(G(t2), t2.P(0).playerId, r.effects, { sourceId: g2.instanceId, onEvent: ev(t2) });
  check('with 7 loyalty: 7/7', effectivePower(g2, withOverlay(g2, G(t2).cardDefinitions[g2.definitionId]), G(t2)) === 7);
}

section('Garruk, Veiled Butcher (-3): draw for each opponent who did not discard two nonland cards');
{
  const TXT = "Each opponent discards two cards. For each opponent who didn't discard two nonland cards this way, you draw a card.";
  const r = comp(TXT, 'Garruk, Veiled Butcher');
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const cases = [
    ['two nonland cards: no draw', [['Instant'], ['Creature — Bear']], 0],
    ['a land and a nonland: draw', [['Land'], ['Instant']], 1],
    ['two lands: draw', [['Land'], ['Land']], 1],
    ['only one card in hand (nonland): draw', [['Instant']], 1],
    ['an empty hand: draw', [], 1],
  ];
  for (const [label, cards, want] of cases) {
    const t = base(); const h = cards.map(([tl], i) => mk(t, 1, 'hand', SC(`C${i}`, tl)));
    const draws = t.P(0).deck.hand.length; const lib0 = t.P(0).deck.remainingLibrary.length;
    applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), discardCards0: { [t.P(1).playerId]: h.map(c => c.instanceId) } });
    check(`${label}`, hand(t, 0) === draws + want && t.P(1).deck.hand.length === 0, `drew ${hand(t, 0) - draws}, opp hand ${t.P(1).deck.hand.length}`);
  }
}

section("Archmage's Newt: flashback for the card's mana cost, {0} when saddled");
{
  const TXT = 'target instant or sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to its mana cost. That card gains flashback {0} until end of turn instead if this creature is saddled.';
  const r = comp(TXT, "Archmage's Newt");
  check('supported, one graveyard question', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-target', JSON.stringify(r.requirements));
  for (const saddled of [false, true]) {
    const t = base(); const newt = mk(t, 0, 'battlefield', SC("Archmage's Newt", 'Creature — Salamander Mount', '', { p: 1, t: 1 }));
    if (saddled) newt.saddledTurn = G(t).turnNumber;
    const bolt = mk(t, 0, 'graveyard', SC('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.', { mc: '{R}' }));
    check('before: no flashback', !castModes(G(t), t.P(0), bolt, G(t).cardDefinitions[bolt.definitionId]).some(m => m.id === 'flashback'));
    applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: newt.instanceId, grave0: bolt.instanceId, onEvent: ev(t) });
    const fm = castModes(G(t), t.P(0), bolt, G(t).cardDefinitions[bolt.definitionId]).find(m => m.id === 'flashback');
    check(saddled ? 'saddled: flashback {0}' : 'not saddled: flashback for its mana cost {R}', !!fm && fm.cost === (saddled ? '{0}' : '{R}'), JSON.stringify(fm));
  }
  const t = base(); const newt = mk(t, 0, 'battlefield', SC("Archmage's Newt", 'Creature — Salamander Mount', '', { p: 1, t: 1 })); newt.saddledTurn = G(t).turnNumber - 1;
  const bolt = mk(t, 0, 'graveyard', SC('Test Bolt', 'Instant', '', { mc: '{R}' }));
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: newt.instanceId, grave0: bolt.instanceId, onEvent: ev(t) });
  check('saddled on an earlier turn does not count', castModes(G(t), t.P(0), bolt, G(t).cardDefinitions[bolt.definitionId]).find(m => m.id === 'flashback')?.cost === '{R}');
}

section('Meticulous Excavation: if it has unearth, exile it, then return that card to hand');
{
  const TXT = "Return target permanent you control to its owner's hand. If it has unearth, instead exile it, then return that card to its owner's hand.";
  const r = comp(TXT, 'Meticulous Excavation');
  check('supported, one target', r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
  for (const unearth of [false, true]) {
    const t = base();
    const c = mk(t, 0, 'battlefield', SC(unearth ? 'Unearther' : 'Plain Bear', 'Creature — Bear', unearth ? 'Unearth {1}{B}' : '', { p: 2, t: 2 }));
    const seen = []; const rec = e => { seen.push(`${e.type}:${e.from || ''}>${e.to || ''}`); ev(t)(e); };
    applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: rec, [r.requirements[0].bind]: c.instanceId });
    check(`${unearth ? 'unearth' : 'plain'}: ends in hand`, inZone(t, 0, 'hand', c) && !inZone(t, 0, 'battlefield', c), JSON.stringify(seen));
    check(unearth ? 'it went through exile' : 'it did not go through exile', seen.some(s => /exile/.test(s)) === unearth, JSON.stringify(seen));
  }
}

section('Ancestral Communion: copy the spell when cast while you control your commander');
{
  const t = base(); const p = t.P(0);
  const text = 'When you cast this spell while you control your commander, copy this spell. You may choose a new target for the copy.\nReturn target permanent card from your graveyard to your hand.';
  const spell = mk(t, 0, 'hand', SC('Ancestral Communion', 'Sorcery', text));
  const def = G(t).cardDefinitions[spell.definitionId];
  const none = castTriggers(G(t), p, spell, def);
  check('no commander on the battlefield: no copy', !none.some(x => x.special === 'storm'));
  const cmd = mk(t, 0, 'battlefield', SC('Cmdr', 'Legendary Creature — Bear', '', { p: 2, t: 2 }));
  p.commanders = [{ cardId: cmd.definitionId, castCount: 0 }];
  const withC = castTriggers(G(t), p, spell, def);
  check('commander on the battlefield: one copy', withC.filter(x => x.special === 'storm' && x.stormCount === 1).length === 1, JSON.stringify(withC));
  const r = comp('copy this spell. You may choose a new target for the copy.', 'Ancestral Communion');
  check('the trigger wording reads (so the card is automatic)', r.supported && r.effects[0].kind === 'b158A-copy-this-spell');
}

section('Thief of Existence: played through the game; the granted leave trigger stays with the creature');
{
  const TXT = 'exile up to one target noncreature, nonland permanent an opponent controls with mana value 4 or less. If you do, Thief of Existence gains "When this creature leaves the battlefield, target opponent draws a card."';
  const r = comp(TXT, 'Thief of Existence');
  check('supported', r.supported && !r.unsupported.length && r.effects[1]?.kind === 'b158A-stack-grant', JSON.stringify(r.unsupported));
  const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open.length ? open[0].id : undefined; };
  const settle = t => { for (let g = 0; g < 40; g++) { t.passAll(); const d = t.decision(); if (!d) break; const rr = t.ctl.dispatch({ type: 'answer', key: d.key, value: auto(d) }, { playerId: d.playerId, isHost: false }); if (!rr.ok) throw new Error(rr.error); } };
  for (const withTarget of [true, false]) {
    const t = newGame(['simic', 'simic']); t.keepAll();
    for (let i = 0; i < 4; i++) { t.give(0, 'Forest', 'battlefield'); t.give(0, 'Island', 'battlefield'); }
    for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
    t.autoPass = false;
    if (withTarget) t.give(1, 'Arcane Signet', 'battlefield');
    t.give(0, 'Grizzly Bears'); const c = t.hand(0, 'Grizzly Bears');
    t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], name: 'Thief of Existence', oracleText: `When you cast this spell, ${TXT}` };
    const pr = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); check('cast', pr.ok, JSON.stringify(pr));
    settle(t);
    const onBf = t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId);
    check(withTarget ? 'it entered with the granted ability' : 'no target: it entered without it', !!onBf && (withTarget ? (onBf.grantedText || []).length === 1 : !(onBf.grantedText || []).length), JSON.stringify(onBf?.grantedText));
    check(withTarget ? 'the Signet is exiled' : 'nothing exiled', t.P(1).deck.exile.length === (withTarget ? 1 : 0));
    if (withTarget) {
      const trg = collectTriggers(t.game, { type: 'leaves-battlefield', sourceId: c.instanceId, controllerId: t.P(0).playerId, to: 'graveyard', typeLine: 'Creature — Bear' });
      check('the leave trigger is live on the permanent', trg.some(x => x.sourceId === c.instanceId && /draws a card/i.test(x.effectText || x.abilityText || '')), JSON.stringify(trg.map(x => x.abilityText)));
    }
  }
}

section("Jeleva: each player exiles the top X cards (X = mana spent), linked to Jeleva");
{
  const TXT = 'each player exiles the top X cards of their library, where X is the amount of mana spent to cast Jeleva.';
  const r = comp(TXT, "Jeleva, Nephalia's Scourge");
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const j = mk(t, 0, 'battlefield', SC("Jeleva, Nephalia's Scourge", 'Legendary Creature — Vampire Wizard', '', { p: 4, t: 5 })); j.manaSpentCount = 4;
  for (let i = 0; i < 6; i++) { mk(t, 0, 'library', SC(`A${i}`, 'Instant')); mk(t, 1, 'library', SC(`B${i}`, 'Land')); }
  const l0 = t.P(0).deck.remainingLibrary.length, l1 = t.P(1).deck.remainingLibrary.length;
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: j.instanceId, onEvent: ev(t) });
  check('each player exiled 4 cards', t.P(0).deck.remainingLibrary.length === l0 - 4 && t.P(1).deck.remainingLibrary.length === l1 - 4 && t.P(0).deck.exile.length === 4 && t.P(1).deck.exile.length === 4);
  check('all 8 are exiled with Jeleva', exiledWith(G(t), j.instanceId).length === 8, String(exiledWith(G(t), j.instanceId).length));
  const a = comp('you may cast an instant or sorcery spell from among cards exiled with Jeleva without paying its mana cost.', "Jeleva, Nephalia's Scourge");
  check('the attack trigger reads: a free cast of an instant or sorcery among them', a.supported && a.effects[0].kind === 'play-exiled' && a.requirements[0].filter === 'instant or sorcery', JSON.stringify(a.requirements));
  const t2 = base(); const j2 = mk(t2, 0, 'battlefield', SC("Jeleva, Nephalia's Scourge", 'Legendary Creature — Vampire Wizard', '', { p: 4, t: 5 })); j2.manaSpentCount = 3;
  const keep = [0, 1].map(i => mk(t2, 0, 'library', SC(`C${i}`, 'Land'))); t2.P(0).deck.remainingLibrary = keep;
  applyEffects(G(t2), t2.P(0).playerId, r.effects, { sourceId: j2.instanceId, onEvent: ev(t2) });
  check('a short library: exiles what is there (2), no error', t2.P(0).deck.exile.length === 2 && exiledWith(G(t2), j2.instanceId).length === 2 + t2.P(1).deck.exile.length);
}

section("Delif's Cone: when the chosen creature attacks and isn't blocked this turn, may gain life equal to its power; then it deals no combat damage");
{
  const TXT = "This turn, when target creature you control attacks and isn't blocked, you may gain life equal to its power. If you do, it assigns no combat damage this turn.";
  const r = comp(TXT, "Delif's Cone");
  check('supported, one target', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r.unsupported));
  const unblocked = (t, c, who = 0) => queueTriggers(G(t), { type: 'unblocked', sourceId: c.instanceId, controllerId: t.P(who).playerId, defenderId: t.P(1).playerId });
  for (const answer of [true, false]) {
    const t = base(); const mine = mk(t, 0, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 3 })), other = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
    applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), target0: mine.instanceId });
    unblocked(t, other);
    check('another creature unblocked: nothing', pend(t).length === 0);
    unblocked(t, mine);
    check('the chosen creature unblocked: one trigger asking yes/no', pend(t).length === 1 && pend(t)[0].compiled.requirements[0]?.kind === 'yes-no', String(pend(t).length));
    const row = G(t).pendingTriggers.splice(0).find(x => x.compiled?.effects?.length);
    const life = t.P(0).life;
    resolveTrigger(G(t), row, { ...triggerBindings(G(t), row), mayDo0: answer });
    const silent = (mine.temporaryEffects || []).some(e => e.kind === 'no-combat-damage');
    check(answer ? 'yes: gains 3 life and deals no combat damage' : 'no: no life, still deals damage', answer ? t.P(0).life === life + 3 && silent : t.P(0).life === life && !silent, `${life} -> ${t.P(0).life}, silent ${silent}`);
    check('the other creature is untouched', !(other.temporaryEffects || []).some(e => e.kind === 'no-combat-damage'));
  }
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 3 }));
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), target0: mine.instanceId });
  G(t).turnNumber += 1;
  queueTriggers(G(t), { type: 'unblocked', sourceId: mine.instanceId, controllerId: t.P(0).playerId });
  check('next turn it no longer watches', pend(t).length === 0 && !(G(t).delayedTriggers || []).length);
}

section('Ghost Ark: each artifact creature card in your graveyard gains unearth {3} until end of turn');
{
  const TXT = 'each artifact creature card in your graveyard gains unearth {3} until end of turn.';
  const r = comp(TXT, 'Ghost Ark');
  check('supported', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base();
  const golem = mk(t, 0, 'graveyard', SC('Dead Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3 }));
  const bear = mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const relic = mk(t, 0, 'graveyard', SC('Dead Relic', 'Artifact', ''));
  const theirs = mk(t, 1, 'graveyard', SC('Their Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3 }));
  for (let i = 0; i < 3; i++) t.give(0, 'Forest', 'battlefield');
  G(t).phase = 'precombat-main'; G(t).activePlayerId = t.P(0).playerId; G(t).stack = [];
  const rows = c => specialRows(G(t), t.P(0), c).filter(x => x.ability.id === 'special:unearth');
  check('before: nobody can unearth', !rows(golem).length && !rows(bear).length);
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t) });
  check('the artifact creature card can unearth for {3}', rows(golem).length === 1 && /\{3\}/.test(rows(golem)[0].ability.cost), JSON.stringify(rows(golem).map(x => x.ability)));
  check('a plain creature card, an artifact card and an opponent\'s card cannot', !rows(bear).length && !rows(relic).length && !specialRows(G(t), t.P(1), theirs).some(x => x.ability.id === 'special:unearth'));
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t) });
  check('granted once, even if the ability resolves twice', (golem.grantedText || []).length === 1);
  advanceTurn(G(t));
  check('at end of turn it is gone', !rows(golem).length && !(golem.grantedText || []).length, JSON.stringify(golem.grantedText));
}

section('Amy Pond: choose a suspended card you own and remove that many time counters from it');
{
  const TXT = 'choose a suspended card you own and remove that many time counters from it.';
  const r = comp(TXT, 'Amy Pond');
  check('supported, one question', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.requirements[0].kind === 'b158A-suspended-pick', JSON.stringify(r.requirements));
  const susp = (t, i, name, n) => { const c = mk(t, i, 'exile', SC(name, 'Sorcery', '')); c.suspended = true; c.counters = { time: n }; c.ownerId = t.P(i).playerId; return c; };
  const t = base(); const a = susp(t, 0, 'Rift Bolt', 3), b = susp(t, 0, 'Ancestral Vision', 4), foe = susp(t, 1, 'Their Spell', 2);
  const plain = mk(t, 0, 'exile', SC('Plain Exiled', 'Sorcery', '')); plain.counters = { time: 2 };
  let asked = null;
  gatherB158A(G(t), { player: t.P(0), sourceName: 'Amy Pond' }, r.requirements[0], {}, (k, f) => { asked = f(); return asked.options[0].id; }, 'k', 'Amy Pond', {}, { cardOption: (g, c) => ({ id: c.instanceId, label: 'x' }) });
  check('only my suspended cards with time counters are offered', asked && asked.options.length === 2 && asked.options.every(o => [a.instanceId, b.instanceId].includes(o.id)), JSON.stringify(asked?.options));
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), b158Asus: a.instanceId, eventAmount: 2 });
  check('2 damage: 3 time counters become 1; the other card is untouched', a.counters.time === 1 && b.counters.time === 4 && foe.counters.time === 2);
  G(t).flow = G(t).flow || {};
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), b158Asus: a.instanceId, eventAmount: 5 });
  check('more damage than counters: the last counter goes and the card is cast free', a.counters.time === undefined && a.suspendCast === true && G(t).flow.freeCast?.instanceId === a.instanceId, JSON.stringify([a.counters, G(t).flow.freeCast]));
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), b158Asus: foe.instanceId, eventAmount: 1 });
  check("an opponent's suspended card is not mine to choose", foe.counters.time === 2);
  const t2 = base(); let asked2 = 'none';
  gatherB158A(G(t2), { player: t2.P(0), sourceName: 'Amy Pond' }, r.requirements[0], {}, () => { asked2 = 'asked'; return 'x'; }, 'k', 'Amy Pond', {}, { cardOption: () => ({}) });
  check('no suspended card: nothing to ask', asked2 === 'none');
}

section("Lockjaw: a +1/+1 counter, then it and up to one other creature can't be blocked");
{
  const TXT = "if you've cast a noncreature spell this turn, put a +1/+1 counter on Lockjaw. When you do, Lockjaw and up to one other target creature you control can't be blocked this turn.";
  const r = comp(TXT, 'Lockjaw, Slobbering Teleporter');
  check('supported, one optional target', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.requirements[0].optional === true, JSON.stringify(r.requirements));
  const unblockable = c => (c.temporaryEffects || []).some(e => e.kind === 'combat-restriction' || /cant-be-blocked|unblock/i.test(JSON.stringify(e)));
  for (const cast of ['Instant', 'Creature — Bear', null]) {
    const t = base(); const lj = mk(t, 0, 'battlefield', SC('Lockjaw, Slobbering Teleporter', 'Legendary Creature — Inhuman Dog Hero', '', { p: 2, t: 2 })), pal = mk(t, 0, 'battlefield', SC('Pal', 'Creature — Elf', '', { p: 1, t: 1 }));
    if (cast) t.P(0).counters = { ...(t.P(0).counters || {}), castThisTurn: [{ typeLine: cast, colors: [] }] };
    applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: lj.instanceId, onEvent: ev(t), target0: pal.instanceId });
    const fired = cast === 'Instant';
    check(`${cast || 'no spell'}: ${fired ? 'counter, and both can\'t be blocked' : 'nothing happens'}`, fired ? Number(lj.counters?.['+1/+1'] || 0) === 1 && unblockable(lj) && unblockable(pal) : !Number(lj.counters?.['+1/+1'] || 0) && !unblockable(lj) && !unblockable(pal), JSON.stringify([lj.counters, lj.temporaryEffects, pal.temporaryEffects]));
  }
  const t = base(); const lj = mk(t, 0, 'battlefield', SC('Lockjaw, Slobbering Teleporter', 'Legendary Creature — Inhuman Dog Hero', '', { p: 2, t: 2 }));
  t.P(0).counters = { ...(t.P(0).counters || {}), castThisTurn: [{ typeLine: 'Sorcery', colors: [] }] };
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: lj.instanceId, onEvent: ev(t) });
  check('no other creature chosen: Lockjaw alone', Number(lj.counters?.['+1/+1'] || 0) === 1 && unblockable(lj));
}

section('Nightshade Assassin: reveal X black cards from your hand; the target creature gets -X/-X');
{
  const TXT = 'you may reveal X black cards in your hand. If you do, target creature gets -X/-X until end of turn.';
  const r = comp(TXT, 'Nightshade Assassin');
  check('supported: a target and a reveal question', r.supported && !r.unsupported.length && r.requirements.some(q => q.kind === 'target') && r.requirements.some(q => q.kind === 'b158A-reveal-pick'), JSON.stringify(r.requirements));
  const mkTarget = t => mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 4, t: 4 }));
  for (const n of [0, 2]) {
    const t = base(); const v = mkTarget(t);
    const hand = [mk(t, 0, 'hand', SC('B1', 'Creature — Zombie', '', { colors: ['B'], p: 1, t: 1 })), mk(t, 0, 'hand', SC('B2', 'Instant', '', { colors: ['B'] })), mk(t, 0, 'hand', SC('G1', 'Instant', '', { colors: ['G'] }))];
    let asked = null;
    const req = r.requirements.find(q => q.kind === 'b158A-reveal-pick'), bindings = { sourceId: null };
    gatherB158A(G(t), { player: t.P(0), sourceName: 'Nightshade Assassin' }, req, bindings, (k, f) => { asked = f(); return asked.options.slice(0, n).map(o => o.id); }, 'k', 'Nightshade Assassin', {}, { defOf: (g, c) => G(t).cardDefinitions[c.definitionId], cardOption: (g, c) => ({ id: c.instanceId, label: 'x' }) });
    check(`only black cards are offered (${n} chosen)`, asked && asked.options.length === 2 && !asked.options.some(o => o.id === hand[2].instanceId), JSON.stringify(asked?.options));
    applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), target0: v.instanceId, b158Arev: bindings.b158Arev });
    const pw = effectivePower(v, withOverlay(v, G(t).cardDefinitions[v.definitionId]), G(t)), tg = effectiveToughness(v, withOverlay(v, G(t).cardDefinitions[v.definitionId]), G(t));
    check(n ? 'X = 2: the 4/4 becomes 2/2' : 'none revealed: nothing happens (4/4)', n ? pw === 2 && tg === 2 : pw === 4 && tg === 4, `${pw}/${tg}`);
  }
}

section('Practical Research: draw four, then discard two cards unless you discard an instant or sorcery card');
{
  const TXT = 'Draw four cards. Then discard two cards unless you discard an instant or sorcery card.';
  const r = comp(TXT, 'Practical Research');
  const req = r.requirements.find(q => q.kind === 'b158A-discard-unless');
  check('supported: a draw and one question', r.supported && !r.unsupported.length && !!req && r.effects[0].kind === 'draw', JSON.stringify(r.effects));
  const util = { defOf: (g, c) => G(t0).cardDefinitions[c.definitionId], cardOption: (g, c, p, sub) => ({ id: c.instanceId, label: 'c', sub }) };
  var t0 = null;
  const setup = (withIS) => {
    const t = base(); t0 = t;
    const cards = [mk(t, 0, 'library', SC('L1', 'Land')), mk(t, 0, 'library', SC('C1', 'Creature — Bear', '', { p: 1, t: 1 })), mk(t, 0, 'library', SC(withIS ? 'I1' : 'A1', withIS ? 'Instant' : 'Artifact')), mk(t, 0, 'library', SC('C2', 'Creature — Elf', '', { p: 1, t: 1 }))];
    const lib = t.P(0).deck.remainingLibrary; for (const c of cards) lib.splice(lib.indexOf(c), 1); lib.unshift(...cards);
    t.P(0).deck.hand.splice(0);
    return { t, cards };
  };
  const play = (withIS, answers) => {
    const { t, cards } = setup(withIS); const b = { sourceId: null }; const asked = [];
    gatherB158A(G(t), { player: t.P(0) }, req, b, (k, f) => { const d = f(); asked.push(d); return answers(d, cards); }, 'k', 'Practical Research', {}, util);
    applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), ...b });
    return { t, cards, asked, b };
  };
  {
    const { t, cards, asked } = play(true, (d, cs) => d.kind === 'choose-one' ? cs[2].instanceId : []);
    check('an instant is among the cards: the question offers it', asked[0].kind === 'choose-one' && asked[0].options.some(o => o.id === cards[2].instanceId) && asked[0].options[0].id === '__many');
    check('discarding only the instant: 4 drawn, 1 discarded', hand(t) === 3 && t.P(0).deck.graveyard.some(c => c.instanceId === cards[2].instanceId) && t.P(0).deck.graveyard.length === 1, `${hand(t)} in hand, ${t.P(0).deck.graveyard.length} in graveyard`);
  }
  {
    const { t, cards, asked } = play(true, (d, cs) => d.kind === 'choose-one' ? '__many' : [cs[0].instanceId, cs[1].instanceId]);
    check('declining the instant: two chosen cards are discarded, the instant stays', asked.length === 2 && hand(t) === 2 && t.P(0).deck.graveyard.length === 2 && t.P(0).deck.hand.some(c => c.instanceId === cards[2].instanceId), `${hand(t)} in hand`);
  }
  {
    const { t, asked } = play(false, (d, cs) => [cs[0].instanceId, cs[3].instanceId]);
    check('no instant or sorcery anywhere: only the two-card question, two discarded', asked.length === 1 && asked[0].kind === 'choose-many' && hand(t) === 2 && t.P(0).deck.graveyard.length === 2);
  }
}

section('Thought-Stalker Warlock: lost life: you pick a nonland card from their hand; otherwise they pick their own discard');
{
  const TXT = 'Choose target opponent. If they lost life this turn, they reveal their hand, you choose a nonland card from it, and they discard that card. Otherwise, they discard a card.';
  const r = comp(TXT, 'Thought-Stalker Warlock');
  const req = r.requirements.find(q => q.kind === 'b158A-warlock-pick');
  check('supported: a target opponent and one question', r.supported && !r.unsupported.length && !!req && r.requirements.some(q => q.kind === 'player'), JSON.stringify(r.requirements));
  for (const lost of [true, false]) {
    const t = base(); const opp = t.P(1);
    opp.deck.hand.splice(0);
    const land = mk(t, 1, 'hand', SC('Their Land', 'Land')), spell = mk(t, 1, 'hand', SC('Their Spell', 'Sorcery')), bear = mk(t, 1, 'hand', SC('Their Bear', 'Creature — Bear', '', { p: 1, t: 1 }));
    if (lost) queueTriggers(G(t), { type: 'life-lost', playerId: opp.playerId, amount: 2, controllerId: opp.playerId });
    const b = { sourceId: null, player0: opp.playerId }; let asked = null;
    const util = { defOf: (g, c) => G(t).cardDefinitions[c.definitionId], cardOption: (g, c) => ({ id: c.instanceId, label: 'x' }), playerById: (g, id) => G(t).players.find(p => p.playerId === id) };
    gatherB158A(G(t), { player: t.P(0), sourceName: 'Thought-Stalker Warlock' }, req, b, (k, f) => { asked = f(); return [asked.options.find(o => !o.disabled && o.id !== land.instanceId).id]; }, 'k', 'T', { playerId: t.P(0).playerId }, util);
    if (lost) check('lost life: the caster is asked, and the land is not selectable', asked.playerId === t.P(0).playerId && asked.options.length === 3 && asked.options.find(o => o.id === land.instanceId).disabled === true);
    else check('no life lost: the opponent is asked, any card', asked.playerId === opp.playerId && asked.options.length === 3 && !asked.options.some(o => o.disabled));
    applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), ...b });
    check('exactly one card is discarded', opp.deck.hand.length === 2 && opp.deck.graveyard.length === 1, `${opp.deck.hand.length} in hand`);
    check(lost ? 'the land stays in their hand' : 'the pick was theirs to make', lost ? opp.deck.hand.some(c => c.instanceId === land.instanceId) : opp.deck.graveyard.length === 1);
  }
  const t = base(); t.P(1).deck.hand.splice(0); const only = mk(t, 1, 'hand', SC('Their Only', 'Instant')); let n = 0;
  gatherB158A(G(t), { player: t.P(0) }, req, { player0: t.P(1).playerId }, () => { n++; return []; }, 'k', 'T', {}, { defOf: (g, c) => G(t).cardDefinitions[c.definitionId], cardOption: () => ({}), playerById: (g, id) => G(t).players.find(p => p.playerId === id) });
  check('one card in hand and no life lost: no question', n === 0);
  const t2 = base(); t2.P(1).deck.hand.splice(0); mk(t2, 1, 'hand', SC('Only Land', 'Land'));
  queueTriggers(G(t2), { type: 'life-lost', playerId: t2.P(1).playerId, amount: 1, controllerId: t2.P(1).playerId });
  const b2 = { player0: t2.P(1).playerId }; let n2 = 0;
  gatherB158A(G(t2), { player: t2.P(0) }, req, b2, () => { n2++; return []; }, 'k', 'T', {}, { defOf: (g, c) => G(t2).cardDefinitions[c.definitionId], cardOption: () => ({}), playerById: (g, id) => G(t2).players.find(p => p.playerId === id) });
  check('lost life but only a land in hand: nothing to choose, nothing discarded', n2 === 0 && !b2.b158Awl.length);
}

done();
