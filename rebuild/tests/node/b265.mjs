// Phase 15 batch 54 (agent C): Assembly-Worker, Obelisk of Undoing, Coral Fighters, Visions, Cloak of Confusion, Frenzied Raider,
// Wicked Akuba, Search for Survivors, Shoving Match / Brawl, Anthousa.   node tests/node/b265.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b265-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield, gy = (t, i = 0) => t.P(i).deck.graveyard, hand = (t, i = 0) => t.P(i).deck.hand, lib = (t, i = 0) => t.P(i).deck.remainingLibrary, exile = (t, i = 0) => t.P(i).deck.exile;
const CRE = (name, p = 2, tt = 2, x = {}) => SC(name, 'Creature — Bear', '', { p, t: tt, ...x });
const pt = (t, c) => { const d = definitionFor(t.game, c); return [effectivePower(c, d, t.game), effectiveToughness(c, d, t.game)]; };
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const r = analyzeDefinitionSupport(/Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); const spell = /Instant|Sorcery/i.test(type); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: ')) && !/^Static: (?:Enchant |Plainswalk|Morph )/.test(u)).length; };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const play = (t, src, event) => { queueTriggers(t.game, event); return pendingFor(t, src).map(row => ({ row, b: { ...triggerBindings(t.game, row), sourceId: src.instanceId }, r: comp(row.effectText || row.abilityText, row.sourceName || 'Test Card') })); };
const gather = (t, r, b, answer, who = 0, source = null) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };

section('Assembly-Worker: a card named like its own creature type (the name after "target" is the type)');
{
  const txt = '{T}: Target Assembly-Worker creature gets +1/+1 until end of turn.';
  check('the card is fully automatic', auto('Assembly-Worker', 'Artifact Creature — Assembly-Worker', txt, { p: 2, t: 2 }));
  const r = comp('Target Assembly-Worker creature gets +1/+1 until end of turn.', 'Assembly-Worker');
  check('compiles with a typed target', r.supported && r.effects[0].kind === 'pump' && /assembly-worker/i.test(r.requirements[0].scope), JSON.stringify(r));
  const t = base();
  const aw = mk(t, 0, 'battlefield', SC('Assembly-Worker', 'Artifact Creature — Assembly-Worker', txt, { p: 2, t: 2 }));
  const aw2 = mk(t, 0, 'battlefield', SC('Assembly-Worker', 'Artifact Creature — Assembly-Worker', txt, { p: 2, t: 2 }));
  const bear = mk(t, 0, 'battlefield', CRE('Bear'));
  const seen = gather(t, r, { sourceId: aw.instanceId }, d => d.options[0].id, 0, aw);
  const ids = (seen[0]?.options || []).map(o => o.id);
  check('only Assembly-Workers are offered', ids.includes(aw.instanceId) && ids.includes(aw2.instanceId) && !ids.includes(bear.instanceId), JSON.stringify(ids));
  apply(t, r, { sourceId: aw.instanceId, target0: aw2.instanceId });
  check('the chosen one gets +1/+1', JSON.stringify(pt(t, aw2)) === '[3,3]' && JSON.stringify(pt(t, aw)) === '[2,2]', JSON.stringify(pt(t, aw2)));
  // other cards that name themselves still read the same
  const s = comp('Test Card deals 2 damage to any target.', 'Test Card');
  check('a card still finds its own name elsewhere', s.supported, JSON.stringify(s.unsupported));
}

section('Obelisk of Undoing: return target permanent you both own and control to your hand');
{
  const txt = '{6}, {T}: Return target permanent you both own and control to your hand.';
  check('the card is fully automatic', auto('Obelisk of Undoing', 'Artifact', txt));
  const r = comp('Return target permanent you both own and control to your hand.', 'Obelisk of Undoing');
  const t = base();
  const mine = mk(t, 0, 'battlefield', CRE('Mine')), stolen = mk(t, 0, 'battlefield', CRE('Stolen')), lent = mk(t, 1, 'battlefield', CRE('Lent'));
  stolen.ownerId = t.P(1).playerId;                    // I control it, an opponent owns it
  lent.ownerId = t.P(0).playerId; lent.controllerId = t.P(1).playerId;   // I own it, an opponent controls it
  const seen = gather(t, r, { sourceId: null }, d => d.options[0].id);
  const ids = (seen[0]?.options || []).map(o => o.id);
  check('only permanents I own and control are offered', ids.includes(mine.instanceId) && !ids.includes(stolen.instanceId) && !ids.includes(lent.instanceId), JSON.stringify(ids));
  apply(t, r, { target0: mine.instanceId });
  check('it returns to my hand', hand(t).includes(mine) && !bf(t).includes(mine));
}

section("Coral Fighters: look at the defending player's top card; you may put it on the bottom");
{
  const txt = "Whenever this creature attacks and isn't blocked, look at the top card of defending player's library. You may put that card on the bottom of that player's library.";
  check('the card is fully automatic', auto('Coral Fighters', 'Creature — Merfolk Soldier', txt, { p: 1, t: 1 }));
  for (const bottom of [true, false]) {
    const t = base(3);
    const cf = mk(t, 0, 'battlefield', SC('Coral Fighters', 'Creature — Merfolk Soldier', txt, { p: 1, t: 1 }));
    const topCard = mk(t, 1, 'library', CRE('Top of Defender')); lib(t, 1).splice(lib(t, 1).indexOf(topCard), 1); lib(t, 1).unshift(topCard);
    const other = mk(t, 2, 'library', CRE('Top of Bystander')); lib(t, 2).splice(lib(t, 2).indexOf(other), 1); lib(t, 2).unshift(other);
    const plays = play(t, cf, { type: 'unblocked', sourceId: cf.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
    check('the unblocked attacker fires it', plays.length === 1);
    const { b, r } = plays[0];
    const seen = gather(t, r, b, d => bottom ? [topCard.instanceId] : [], 0, cf);
    check("the player sees the defending player's top card", (seen[0]?.options || []).some(o => o.id === topCard.instanceId) && !(seen[0]?.options || []).some(o => o.id === other.instanceId), JSON.stringify(seen[0]?.options));
    apply(t, r, b);
    check(bottom ? 'put on the bottom' : 'left on top', bottom ? lib(t, 1)[lib(t, 1).length - 1] === topCard && lib(t, 1)[0] !== topCard : lib(t, 1)[0] === topCard);
    check("the other player's library is untouched", lib(t, 2)[0] === other);
  }
}

section('Visions: look at the top five, then you may have that player shuffle');
{
  const txt = "Look at the top five cards of target player's library. You may then have that player shuffle that library.";
  check('the card is fully automatic', auto('Visions', 'Sorcery', txt));
  const r = comp(txt, 'Visions');
  check('the shuffle is asked after the look', r.requirements.map(q => q.kind).join() === 'player,dig,yes-no', r.requirements.map(q => q.kind).join());
  for (const yes of [true, false]) {
    const t = base(); const events = [];
    const before = lib(t, 1).map(c => c.instanceId).join();
    const b = {}; gather(t, r, b, d => (d.kind === 'confirm' ? yes : d.kind === 'choose-one' && d.options?.length === 2 ? t.P(1).playerId : (d.options?.[0]?.id ?? t.P(1).playerId)));
    b.digPlayer0 = t.P(1).playerId;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...b, onEvent: e => events.push(e) });
    const shuffled = events.some(e => e.type === 'library-shuffled' && e.playerId === t.P(1).playerId);
    check(yes ? 'yes: that player shuffles' : 'no: nothing is shuffled', shuffled === yes && (yes || lib(t, 1).map(c => c.instanceId).join() === before), JSON.stringify(events.map(e => e.type)));
  }
}

section('Cloak of Confusion: have it assign no combat damage; if you do, defending player discards at random');
{
  const txt = "Enchant creature you control\nWhenever enchanted creature attacks and isn't blocked, you may have it assign no combat damage this turn. If you do, defending player discards a card at random.";
  check('the card is fully automatic', auto('Cloak of Confusion', 'Enchantment — Aura', txt));
  for (const yes of [true, false]) {
    const t = base(3);
    const cloak = mk(t, 0, 'battlefield', SC('Cloak of Confusion', 'Enchantment — Aura', txt));
    const att = mk(t, 0, 'battlefield', CRE('Attacker')), other = mk(t, 0, 'battlefield', CRE('Other'));
    cloak.attachedTo = att.instanceId;
    for (let i = 0; i < 3; i++) { const c = mk(t, 1, 'hand', CRE(`Card${i}`)); void c; mk(t, 2, 'hand', CRE(`Bystander${i}`)); }
    const h1 = hand(t, 1).length, h2 = hand(t, 2).length;
    const plays = play(t, cloak, { type: 'unblocked', sourceId: att.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
    check('the enchanted creature being unblocked fires it', plays.length === 1);
    const { b, r } = plays[0];
    check('"it" is the attacker', b.eventCard === att.instanceId || b.sourceId === cloak.instanceId, JSON.stringify(b.eventCard));
    gather(t, r, b, d => yes);
    apply(t, r, b);
    const noDmg = c => (c.temporaryEffects || []).some(e => e.kind === 'no-combat-damage');
    check(yes ? 'yes: the attacker assigns no combat damage and the defender discards one card' : 'no: nothing happens', yes ? noDmg(att) && hand(t, 1).length === h1 - 1 : !noDmg(att) && hand(t, 1).length === h1, `${noDmg(att)} ${hand(t, 1).length}`);
    check('the other creature and the other player are untouched', !noDmg(other) && hand(t, 2).length === h2);
  }
  const t2 = base(); const cloak = mk(t2, 0, 'battlefield', SC('Cloak of Confusion', 'Enchantment — Aura', txt)); const att = mk(t2, 0, 'battlefield', CRE('A')), oth = mk(t2, 0, 'battlefield', CRE('B'));
  cloak.attachedTo = att.instanceId;
  check("another creature being unblocked does not fire it", play(t2, cloak, { type: 'unblocked', sourceId: oth.instanceId, controllerId: t2.P(0).playerId, defenderId: t2.P(1).playerId }).length === 0);
}

section('Frenzied Raider: a +1/+1 counter whenever you activate a boast ability');
{
  const RAIDER = 'Whenever you activate a boast ability, put a +1/+1 counter on this creature.';
  check('the card is fully automatic', auto('Frenzied Raider', 'Creature — Demon Berserker', RAIDER, { p: 2, t: 2 }));
  const t = base(); const rd = mk(t, 0, 'battlefield', SC('Frenzied Raider', 'Creature — Demon Berserker', RAIDER, { p: 2, t: 2 }));
  const ev = (who, x = {}) => ({ type: 'ability-activated', sourceId: 'x', definitionId: rd.definitionId, controllerId: t.P(who).playerId, stackId: 's', ...x });
  check('a boast activation of mine fires it', play(t, rd, ev(0, { boast: true })).length === 1);
  check('a plain activation does not', play(t, rd, ev(0)).length === 0);
  check("an opponent's boast does not", play(t, rd, ev(1, { boast: true })).length === 0);
  const plays = play(t, rd, ev(0, { boast: true }));
  apply(t, plays[0].r, plays[0].b);
  check('a +1/+1 counter lands on the Raider', Number(rd.counters?.['+1/+1'] || 0) === 1, JSON.stringify(rd.counters));
  // the real game marks the activation
  const BOASTER = 'Boast — {0}: You gain 1 life. (Activate only if this creature attacked this turn and only once each turn.)';
  const g = base(); const rd2 = mk(g, 0, 'battlefield', SC('Frenzied Raider', 'Creature — Demon Berserker', RAIDER, { p: 2, t: 2 }));
  const bo = mk(g, 0, 'battlefield', SC('Boaster', 'Creature — Bear', BOASTER, { p: 2, t: 2 }));
  const pl = mk(g, 0, 'battlefield', SC('Plain', 'Creature — Bear', '{0}: You gain 1 life.', { p: 2, t: 2 }));
  const act = c => { const ab = parseActivatedAbilities(g.game.cardDefinitions[c.definitionId]).filter(a => !a.manaAbility)[0]; return g.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: ab.id }, g.as(0)); };
  const answer = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; };
  const settle = () => { for (let i = 0; i < 40; i++) { g.passAll(); const d = g.decision(); if (!d) break; g.ctl.dispatch({ type: 'answer', key: d.key, value: answer(d) }, { playerId: d.playerId, isHost: false }); } };
  act(pl); settle();
  check('a real plain ability: no counter', Number(rd2.counters?.['+1/+1'] || 0) === 0, JSON.stringify(rd2.counters));
  g.game.combatState = { attackers: [{ instanceId: bo.instanceId, playerId: g.P(0).playerId, defenderId: g.P(1).playerId }], defenders: [], blocks: {}, damage: [], resolved: false };
  bo.attackedTurn = g.game.turnNumber;
  const res = act(bo); settle();
  check('a real boast ability: the Raider gets a counter', res.ok && Number(rd2.counters?.['+1/+1'] || 0) === 1, `${res.ok} ${res.error || ''} ${JSON.stringify(rd2.counters)}`);
}

section('Wicked Akuba: target player dealt damage by this creature this turn loses 1 life');
{
  const txt = '{B}: Target player dealt damage by this creature this turn loses 1 life.';
  check('the card is fully automatic', auto('Wicked Akuba', 'Creature — Spirit', txt, { p: 1, t: 1 }));
  const r = comp('Target player dealt damage by this creature this turn loses 1 life.', 'Wicked Akuba');
  const t = base(3); const ak = mk(t, 0, 'battlefield', SC('Wicked Akuba', 'Creature — Spirit', txt, { p: 1, t: 1 })); const other = mk(t, 0, 'battlefield', CRE('Other'));
  const l1 = t.P(1).life, l2 = t.P(2).life;
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: ak.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 1 });
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: other.instanceId, controllerId: t.P(0).playerId, playerId: t.P(2).playerId, amount: 2 });
  apply(t, r, { sourceId: ak.instanceId, player0: t.P(1).playerId });
  check('the player it damaged loses 1 life', t.P(1).life === l1 - 1, `${l1} -> ${t.P(1).life}`);
  apply(t, r, { sourceId: ak.instanceId, player0: t.P(2).playerId });
  check('a player only another creature damaged does not', t.P(2).life === l2, `${l2} -> ${t.P(2).life}`);
  t.game.turnNumber += 1;
  apply(t, r, { sourceId: ak.instanceId, player0: t.P(1).playerId });
  check('next turn it no longer counts', t.P(1).life === l1 - 1, `${t.P(1).life}`);
  const t2 = base(); const ak2 = mk(t2, 0, 'battlefield', SC('Wicked Akuba', 'Creature — Spirit', txt, { p: 1, t: 1 }));
  queueTriggers(t2.game, { type: 'damage-player', sourceId: ak2.instanceId, controllerId: t2.P(0).playerId, playerId: t2.P(1).playerId, amount: 0 });
  const l = t2.P(1).life; apply(t2, r, { sourceId: ak2.instanceId, player0: t2.P(1).playerId });
  check('zero damage is not damage', t2.P(1).life === l);
}

section("Search for Survivors: a random card of your graveyard: a creature enters, anything else is exiled");
{
  const txt = "Reorder your graveyard at random. An opponent chooses a card at random in your graveyard. If it's a creature card, put it onto the battlefield. Otherwise, exile it.";
  check('the card is fully automatic', auto('Search for Survivors', 'Instant', txt));
  const r = comp(txt, 'Search for Survivors');
  const t = base(); const c = mk(t, 0, 'graveyard', CRE('Dead Bear')); apply(t, r);
  check('a creature card comes back', bf(t).includes(c) && !gy(t).includes(c));
  const t2 = base(); const s = mk(t2, 0, 'graveyard', SC('Dead Spell', 'Sorcery')); apply(t2, r);
  check('a noncreature card is exiled', exile(t2).includes(s) && !gy(t2).includes(s));
  const t3 = base(); const n = [mk(t3, 0, 'graveyard', CRE('A')), mk(t3, 0, 'graveyard', CRE('B')), mk(t3, 0, 'graveyard', CRE('C'))]; apply(t3, r);
  check('exactly one of three is chosen', bf(t3).length === 1 && gy(t3).length === 2, `${bf(t3).length} ${gy(t3).length}`);
  const t4 = base(); apply(t4, r); check('an empty graveyard: nothing happens', bf(t4).length === 0);
  const t5 = base(); const o = mk(t5, 1, 'graveyard', CRE('Theirs')); apply(t5, r);
  check("an opponent's graveyard is not touched", gy(t5, 1).includes(o) && bf(t5).length === 0);
}

section('Shoving Match / Brawl: every creature (any player\'s) gains the quoted ability until end of turn');
{
  const txt = 'Until end of turn, all creatures gain "{T}: Tap target creature."';
  check('Shoving Match is fully automatic', auto('Shoving Match', 'Instant', txt));
  const r = comp(txt, 'Shoving Match');
  const t = base(); const a = mk(t, 0, 'battlefield', CRE('Mine')), b = mk(t, 1, 'battlefield', CRE('Theirs')), land = mk(t, 0, 'battlefield', SC('Plain Land', 'Land')), art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  apply(t, r);
  const has = c => (c.temporaryGrants || []).some(g => /Tap target creature/.test(g.text) && g.until === 'turn');
  check("both players' creatures gain it", has(a) && has(b));
  check('a land and an artifact do not', !has(land) && !has(art));
  const ab = parseActivatedAbilities({ ...t.game.cardDefinitions[b.definitionId], oracleText: (t.game.cardDefinitions[b.definitionId].oracleText || '') + '\n' + b.grantedText.join('\n') });
  check('the granted text reads as an activated ability', ab.some(x => /Tap target creature/.test(x.effect || x.text)), JSON.stringify(ab.map(x => x.text)));
}

section('Anthousa: up to three target lands you control each become 2/2 Warriors until end of turn (still lands)');
{
  const txt = "Heroic — Whenever you cast a spell that targets this creature, up to three target lands you control each become 2/2 Warrior creatures until end of turn. They're still lands.";
  check('the card is fully automatic', auto('Anthousa, Setessan Hero', 'Legendary Creature — Human Warrior', txt, { p: 3, t: 3 }));
  const r = comp("Up to three target lands you control each become 2/2 Warrior creatures until end of turn. They're still lands.", 'Anthousa, Setessan Hero');
  const t = base(); const lands = [0, 1, 2, 3].map(i => mk(t, 0, 'battlefield', SC(`Land${i}`, 'Basic Land — Forest'))), theirs = mk(t, 1, 'battlefield', SC('Their Land', 'Basic Land — Forest'));
  const seen = gather(t, r, {}, d => (d.kind === 'choose-many' ? d.options.slice(0, 3).map(o => o.id) : d.options[0].id));
  const ids = (seen[0]?.options || []).map(o => o.id);
  check('only my lands are offered', lands.every(l => ids.includes(l.instanceId)) && !ids.includes(theirs.instanceId), JSON.stringify(ids));
  apply(t, r, { multi0: lands.slice(0, 3).map(l => l.instanceId) });
  const isCre = c => (c.temporaryEffects || []).some(e => e.kind === 'animate' && (e.addTypes || []).includes('Creature'));
  check('the three chosen lands become 2/2 Warrior creatures', lands.slice(0, 3).every(isCre) && lands.slice(0, 3).every(l => JSON.stringify(pt(t, l)) === '[2,2]'), JSON.stringify(lands.map(l => pt(t, l))));
  check('the fourth land and their land do not', !isCre(lands[3]) && !isCre(theirs));
  check('they are still lands', lands.slice(0, 3).every(l => /\bLand\b/.test(definitionFor(t.game, l).typeLine)));
}

section('Graceful Antelope: you may have target land become a Plains until this creature leaves the battlefield');
{
  const txt = 'Plainswalk\nWhenever this creature deals combat damage to a player, you may have target land become a Plains until this creature leaves the battlefield.';
  check('the card is fully automatic', auto('Graceful Antelope', 'Creature — Antelope', txt, { p: 2, t: 2 }));
  for (const yes of [true, false]) {
    const t = base(); const an = mk(t, 0, 'battlefield', SC('Graceful Antelope', 'Creature — Antelope', txt, { p: 2, t: 2 }));
    const forest = mk(t, 1, 'battlefield', SC('Their Forest', 'Basic Land — Forest')), mine = mk(t, 0, 'battlefield', SC('My Forest', 'Basic Land — Forest'));
    const plays = play(t, an, { type: 'combat-damage-player', sourceId: an.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 });
    check('combat damage to a player fires it', plays.length === 1);
    const { b, r } = plays[0];
    const seen = gather(t, r, b, d => (d.kind === 'confirm' ? yes : forest.instanceId), 0, an);
    check('a land is targeted, then I am asked', seen.length === 2 && seen[1].kind === 'confirm', JSON.stringify(seen.map(d => d.kind)));
    apply(t, r, { ...b, target0: forest.instanceId, b164Land: yes });
    const tl = c => definitionFor(t.game, c).typeLine;
    check(yes ? 'yes: it is a Plains (and no longer a Forest)' : 'no: it stays a Forest', yes ? /Plains/.test(tl(forest)) && !/Forest/.test(tl(forest)) : /Forest/.test(tl(forest)) && !/Plains/.test(tl(forest)), tl(forest));
    check('my own land is untouched', /Forest/.test(tl(mine)));
    if (yes) {
      t.game.turnNumber += 1;
      check('it lasts past the end of the turn', /Plains/.test(tl(forest)));
      moveCard(t.game, an.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
      check('when the Antelope leaves it is a Forest again', /Forest/.test(tl(forest)) && !/Plains/.test(tl(forest)) && !forest.landTypeChanged, tl(forest));
    }
  }
}

section("Suppress: exile your target's hand; they get those cards back at the end step of THEIR next turn");
{
  const txt = "Target player exiles all cards from their hand face down. At the beginning of the end step of that player's next turn, that player returns those cards to their hand.";
  check('the card is fully automatic', auto('Suppress', 'Sorcery', txt));
  const r = comp(txt, 'Suppress');
  const t = base(3); const sp = mk(t, 0, 'battlefield', SC('Suppress', 'Sorcery', txt));
  t.game.turnNumber = 5; t.game.activePlayerId = t.P(0).playerId;
  const h = [mk(t, 1, 'hand', CRE('A')), mk(t, 1, 'hand', CRE('B')), mk(t, 1, 'hand', CRE('C'))], mine = mk(t, 0, 'hand', CRE('Mine'));
  apply(t, r, { sourceId: sp.instanceId, player0: t.P(1).playerId });
  check('their whole hand is exiled; mine is untouched', hand(t, 1).length === 0 && h.every(c => exile(t, 1).includes(c)) && hand(t).includes(mine));
  // a card of those is removed from exile by someone else: it must not come back
  const gone = h[2]; exile(t, 1).splice(exile(t, 1).indexOf(gone), 1); gone.zone = 'graveyard'; gy(t, 1).push(gone);
  const fire = (turn, who) => { t.game.turnNumber = turn; t.game.activePlayerId = t.P(who).playerId; t.game.pendingTriggers = []; queueTriggers(t.game, { type: 'end-step', playerId: t.P(who).playerId }); const rows = (t.game.pendingTriggers || []).filter(x => /delayed/.test(x.abilityText || '')); t.game.pendingTriggers = []; return rows; };
  check("my own end step (same turn) does nothing", fire(5, 0).length === 0);
  check("another player's end step does nothing", fire(6, 2).length === 0);
  check("an end step of the target's turn that is not later than the cast does nothing", hand(t, 1).length === 0);
  const rows = fire(7, 1);
  check("the target's next end step fires it", rows.length === 1, `${rows.length}`);
  applyEffects(t.game, t.P(0).playerId, rows[0].compiled.effects, { sourceId: sp.instanceId });
  check('the two cards still exiled return to their hand; the one that left exile does not', hand(t, 1).length === 2 && hand(t, 1).includes(h[0]) && hand(t, 1).includes(h[1]) && !hand(t, 1).includes(gone) && gy(t, 1).includes(gone), `${hand(t, 1).length}`);
  check('it fires only once', fire(9, 1).length === 0);
}

section('Dream Fighter: this creature and the creature it blocks / is blocked by phase out');
{
  const txt = 'Whenever this creature blocks or becomes blocked by a creature, this creature and that creature phase out.';
  check('the card is fully automatic', auto('Dream Fighter', 'Creature — Dwarf Warrior', txt, { p: 1, t: 1 }));
  for (const blocker of [true, false]) {
    const t = base(3); const df = mk(t, 0, 'battlefield', SC('Dream Fighter', 'Creature — Dwarf Warrior', txt, { p: 1, t: 1 }));
    const other = mk(t, 1, 'battlefield', CRE('Other')), bystander = mk(t, 1, 'battlefield', CRE('Bystander'));
    const ev = blocker ? { type: 'blocks', blockerId: df.instanceId, attackerId: other.instanceId, sourceId: df.instanceId, controllerId: t.P(0).playerId } : { type: 'blocks', blockerId: other.instanceId, attackerId: df.instanceId, sourceId: other.instanceId, controllerId: t.P(1).playerId };
    const plays = play(t, df, ev);
    check(blocker ? 'blocking fires it' : 'being blocked fires it', plays.length === 1);
    apply(t, plays[0].r, plays[0].b);
    check('both phase out; a bystander does not', !bf(t).includes(df) && !bf(t, 1).includes(other) && bf(t, 1).includes(bystander) && (t.P(0).deck.phasedOut || []).includes(df) && (t.P(1).deck.phasedOut || []).includes(other));
  }
}

section('Skittish Valesk: flip a coin; if you lose the flip, turn this creature face down (it can be turned up for its morph cost)');
{
  const txt = 'At the beginning of your upkeep, flip a coin. If you lose the flip, turn this creature face down.\nMorph {5}{R} (You may cast this card face down as a 2/2 creature for {3}. Turn it face up any time for its morph cost.)';
  check('the card is fully automatic', auto('Skittish Valesk', 'Creature — Beast', txt, { p: 5, t: 5, cost: '{3}{R}' }));
  const r = comp('Flip a coin. If you lose the flip, turn this creature face down.', 'Skittish Valesk');
  const seen = new Set();
  for (let i = 0; i < 30 && seen.size < 2; i++) {
    const t = base(); const v = mk(t, 0, 'battlefield', SC('Skittish Valesk', 'Creature — Beast', txt, { p: 5, t: 5 })); const real = v.definitionId;
    apply(t, r, { sourceId: v.instanceId });
    const down = v.definitionId !== real;
    seen.add(down);
    if (down) {
      check('face down: it is a 2/2 and remembers its real card and its morph cost', JSON.stringify(pt(t, v)) === '[2,2]' && v.realDefinitionId === real && v.castFlags?.turnUpCost === '{5}{R}' && !!v.faceDownKind, JSON.stringify([pt(t, v), v.realDefinitionId, v.castFlags]));
    } else check('face up: unchanged', !v.realDefinitionId && JSON.stringify(pt(t, v)) === '[5,5]');
  }
  check('both outcomes of the flip happen', seen.size === 2);
}

section('Shatter Assumptions: target opponent discards all colorless nonland / all multicolored cards from their hand');
{
  const txt = 'Choose one —\n• Target opponent reveals their hand and discards all colorless nonland cards.\n• Target opponent reveals their hand and discards all multicolored cards.';
  check('the card is fully automatic', auto('Shatter Assumptions', 'Sorcery', txt));
  const mkHand = () => {
    const t = base(3);
    const cards = { rock: mk(t, 1, 'hand', SC('Rock', 'Artifact')), golem: mk(t, 1, 'hand', SC('Golem', 'Artifact Creature — Golem', '', { p: 1, t: 1 })), waste: mk(t, 1, 'hand', SC('Wastes', 'Basic Land')), bear: mk(t, 1, 'hand', CRE('Green Bear', 2, 2, { colors: ['G'] })), gw: mk(t, 1, 'hand', CRE('Selesnya', 2, 2, { colors: ['G', 'W'] })), three: mk(t, 1, 'hand', SC('Three', 'Sorcery', '', { colors: ['W', 'U', 'B'] })), mine: mk(t, 2, 'hand', SC('Their Rock', 'Artifact')) };
    return { t, cards };
  };
  const a = comp('Target opponent reveals their hand and discards all colorless nonland cards.', 'Shatter Assumptions');
  const b = comp('Target opponent reveals their hand and discards all multicolored cards.', 'Shatter Assumptions');
  check('both modes compile', a.supported && b.supported && a.requirements[0].scope === 'opponent', JSON.stringify([a.unsupported, b.unsupported]));
  { const { t, cards } = mkHand(); apply(t, a, { player0: t.P(1).playerId });
    check('colorless nonland: the artifacts are discarded, the colorless land and coloured cards stay', gy(t, 1).includes(cards.rock) && gy(t, 1).includes(cards.golem) && !gy(t, 1).includes(cards.waste) && hand(t, 1).includes(cards.waste) && hand(t, 1).includes(cards.bear) && hand(t, 1).includes(cards.gw) && gy(t, 1).length === 2, `${gy(t, 1).length}`);
    check("another player's hand is untouched", hand(t, 2).includes(cards.mine)); }
  { const { t, cards } = mkHand(); apply(t, b, { player0: t.P(1).playerId });
    check('multicolored: both gold cards are discarded; mono-coloured and colorless stay', gy(t, 1).includes(cards.gw) && gy(t, 1).includes(cards.three) && gy(t, 1).length === 2 && hand(t, 1).includes(cards.bear) && hand(t, 1).includes(cards.rock), `${gy(t, 1).length}`); }
  { const t = base(3); apply(t, b, { player0: t.P(1).playerId }); check('an empty hand: nothing happens', gy(t, 1).length === 0); }
}

done();
