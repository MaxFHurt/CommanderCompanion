// Phase 14 batch 21 (agent A): popular by-hand cards (effects-b131A.js).   node tests/node/b164.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(21);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, interveningIfFails } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b164-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield, hand = (t, i) => t.P(i).deck.hand, gy = (t, i) => t.P(i).deck.graveyard;
const bear = (t, i, p = 2, tt = 2, type = 'Creature — Bear', text = '') => mk(t, i, 'battlefield', SC('Bear', type, text, { p, t: tt }));

section('Tail Swipe: +1/+1 only when cast in a main phase');
{
  const txt = "Choose target creature you control and target creature you don't control. If you cast this spell during your main phase, the creature you control gets +1/+1 until end of turn. Then those creatures fight each other.";
  const r = comp(txt);
  check('supported', r.supported && r.requirements.length === 2, JSON.stringify(r));
  for (const main of [true, false]) {
    const t = base(); const a = bear(t, 0, 2, 3), b = bear(t, 1, 2, 3);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId, target1: b.instanceId, castInMain: main });
    check(`main phase ${main}: ${main ? 'my creature is 3/4 and survives the 2 damage' : 'stays 2/3'}`, effectivePower(a, scryfallToDefinition(SC('Bear', 'Creature', '', { p: 2, t: 2 })), t.game) === (main ? 3 : 2), `${a.temporaryEffects?.length}`);
    check(`  their creature took ${main ? 3 : 2} damage`, Number(b.damageMarked || b.damage || 0) === (main ? 3 : 2) || !bf(t, 1).includes(b), `${b.damageMarked}`);
  }
  check('the +1/+1 goes on the creature I control, not theirs', (() => { const t = base(); const a = bear(t, 0), b = bear(t, 1, 5, 5); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId, target1: b.instanceId, castInMain: true }); return !(b.temporaryEffects || []).some(e => e.kind === 'pt' || e.kind === 'pump' || e.power); })());
}

section('Cloud: "Then if it has power 7 or greater, create two Treasure tokens"');
{
  const txt = 'Draw a card. Then if Cloud has power 7 or greater, create two Treasure tokens.';
  const r = comp(txt, 'Cloud, Ex-SOLDIER');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  for (const [pwr, n] of [[6, 0], [7, 2], [9, 2]]) {
    const t = base(); const c = bear(t, 0, pwr, pwr); const h0 = hand(t, 0).length, tk0 = bf(t, 0).filter(x => x.token).length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId });
    check(`power ${pwr}: drew, ${n} Treasures`, hand(t, 0).length === h0 + 1 && bf(t, 0).filter(x => x.token).length - tk0 === n, `${bf(t, 0).filter(x => x.token).length - tk0}`);
  }
  const t = base(); const c = bear(t, 0, 6, 6); c.counters = { '+1/+1': 1 }; const tk0 = bf(t, 0).filter(x => x.token).length;
  run(t, 'If Cloud has power 7 or greater, create two Treasure tokens.', { sourceId: c.instanceId }, 'Cloud, Ex-SOLDIER');
  check('a +1/+1 counter counts (6 -> 7)', bf(t, 0).filter(x => x.token).length - tk0 === 2);
  const t2 = base(); const g = mk(t2, 0, 'graveyard', SC('Gone', 'Creature — Bear', '', { p: 9, t: 9 })); const k0 = bf(t2, 0).filter(x => x.token).length;
  run(t2, 'If Cloud has power 7 or greater, create two Treasure tokens.', { sourceId: g.instanceId }, 'Cloud, Ex-SOLDIER');
  check('not on the battlefield: no Treasures', bf(t2, 0).filter(x => x.token).length === k0);
  check('toughness wording reads too', comp('If this creature has toughness 5 or greater, draw a card.').supported && comp('If this creature has power 2 or less, draw a card.').supported);
}

section('Arwen: counters on that creature and on Arwen');
{
  const txt = 'Another target creature gains indestructible until end of turn. Put a +1/+1 counter and a lifelink counter on that creature and a +1/+1 counter and a lifelink counter on Arwen.';
  const r = comp(txt, 'Arwen, Mortal Queen');
  check('supported, one target', r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
  const t = base(); const arwen = bear(t, 0), other = bear(t, 0), third = bear(t, 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: arwen.instanceId, target0: other.instanceId });
  const n = (c, k) => Number(c.counters?.[k] || 0);
  check('the target got both counters', n(other, '+1/+1') === 1 && n(other, 'lifelink') === 1, JSON.stringify(other.counters));
  check('Arwen got both counters', n(arwen, '+1/+1') === 1 && n(arwen, 'lifelink') === 1, JSON.stringify(arwen.counters));
  check('nobody else', !third.counters || Object.keys(third.counters).length === 0);
}

section('Felisa: tokens equal to the counters the creature had');
{
  const t = base(); const felisa = mk(t, 0, 'battlefield', SC('Felisa, Fang of Silverquill', 'Legendary Creature — Vampire Wizard', 'Flying\nWhenever a nontoken creature you control dies, if it had counters on it, create X tapped 2/1 white and black Inkling creature tokens with flying, where X is the number of counters it had on it.', { p: 3, t: 3 }));
  const victim = bear(t, 0); victim.counters = { '+1/+1': 2, shield: 1 };
  const tk0 = bf(t, 0).filter(x => x.token).length;
  const ev = [];
  moveCard(t.game, victim.instanceId, 'graveyard', { onEvent: e => { ev.push(e); queueTriggers(t.game, e); } });
  const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === felisa.instanceId);
  check('the dies trigger is queued', rows.length === 1, `${rows.length}`);
  const dieEv = ev.find(e => e.type === 'dies');
  const b = triggerBindings(t.game, rows[0]);
  check('eventCounters hold what it had (3 counters)', Object.values(b.eventCounters || {}).reduce((s, v) => s + v, 0) === 3, JSON.stringify(b.eventCounters));
  resolveTrigger(t.game, rows[0], b);
  const made = bf(t, 0).filter(x => x.token);
  check('three tapped 2/1 flying Inklings', made.length - tk0 === 3 && made.every(x => x.tapped || x.isTapped), JSON.stringify(made.map(x => [x.name, x.tapped])));
  // no counters: nothing
  const t2 = base(); const f2 = mk(t2, 0, 'battlefield', SC('Felisa, Fang of Silverquill', 'Legendary Creature — Vampire Wizard', 'Whenever a nontoken creature you control dies, if it had counters on it, create X tapped 2/1 white and black Inkling creature tokens with flying, where X is the number of counters it had on it.', { p: 3, t: 3 }));
  const plain = bear(t2, 0); moveCard(t2.game, plain.instanceId, 'graveyard', { onEvent: e => queueTriggers(t2.game, e) });
  const rows2 = (t2.game.pendingTriggers || []).filter(r => r.sourceId === f2.instanceId);
  check('a creature without counters: no trigger or no tokens', rows2.length === 0 || (() => { const k = bf(t2, 0).filter(x => x.token).length; resolveTrigger(t2.game, rows2[0], triggerBindings(t2.game, rows2[0])); return bf(t2, 0).filter(x => x.token).length === k; })());
  const t3 = base(); applyEffects(t3.game, t3.P(0).playerId, comp('If it had counters on it, create X tapped 2/1 white and black Inkling creature tokens with flying, where X is the number of counters it had on it.').effects, { sourceId: null, eventCounters: {} });
  check('empty counters: nothing', bf(t3, 0).filter(x => x.token).length === 0);
}

section('Slinn Voda: return all creatures except Merfolk, Krakens, Leviathans, Octopuses and Serpents');
{
  const txt = "Return all creatures to their owners' hands except for Merfolk, Krakens, Leviathans, Octopuses, and Serpents.";
  const r = comp(txt, 'Slinn Voda, the Rising Deep');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base();
  const stay = ['Creature — Merfolk Wizard', 'Creature — Kraken', 'Creature — Leviathan', 'Creature — Octopus', 'Creature — Serpent'].map((ty, k) => mk(t, k % 2, 'battlefield', SC(`Stay${k}`, ty, '', { p: 1, t: 1 })));
  const go = [bear(t, 0), mk(t, 1, 'battlefield', SC('Elf', 'Creature — Elf Druid', '', { p: 1, t: 1 }))];
  const land = mk(t, 0, 'battlefield', SC('Wood', 'Land'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('listed types stay', stay.every(c => bf(t, c.ownerId === t.P(0).playerId ? 0 : 1).includes(c)), '');
  check('the others return to their owners\' hands', go.every(c => !bf(t, 0).includes(c) && !bf(t, 1).includes(c) && (hand(t, 0).includes(c) || hand(t, 1).includes(c))));
  check('lands stay', bf(t, 0).includes(land));
  check('a made-up type is not accepted', !comp("Return all creatures to their owners' hands except for Zorks.").supported);
}

section('Remand: the countered spell goes to its owner\'s hand');
{
  const txt = "Counter target spell. If that spell is countered this way, put it into its owner's hand instead of into that player's graveyard. Draw a card.";
  const r = comp(txt, 'Remand');
  check('supported', r.supported && r.requirements[0]?.kind === 'stack-target', JSON.stringify(r.unsupported));
  const t = base(); const spell = mk(t, 1, 'hand', SC('Bolt', 'Instant', 'Deal 3 damage to any target.'));
  hand(t, 1).splice(hand(t, 1).indexOf(spell), 1); spell.zone = 'stack';
  t.game.stack = [{ id: 'st1', kind: 'spell', card: spell, controllerId: t.P(1).playerId, label: 'Bolt' }];
  const h0 = hand(t, 0).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, stack0: 'st1' });
  check('the spell is back in its owner\'s hand, not the graveyard', hand(t, 1).includes(spell) && !gy(t, 1).includes(spell) && spell.zone === 'hand', `${spell.zone}`);
  check('the stack is empty and Remand drew a card', t.game.stack.length === 0 && hand(t, 0).length === h0 + 1);
  const plain = comp('Counter target spell.');
  const t2 = base(); const s2 = mk(t2, 1, 'hand', SC('Bolt', 'Instant')); hand(t2, 1).splice(hand(t2, 1).indexOf(s2), 1);
  t2.game.stack = [{ id: 'st2', kind: 'spell', card: s2, controllerId: t2.P(1).playerId, label: 'Bolt' }];
  applyEffects(t2.game, t2.P(0).playerId, plain.effects, { sourceId: null, stack0: 'st2' });
  check('a plain counter still goes to the graveyard', gy(t2, 1).includes(s2));
  const ex = comp("Counter target spell. If that spell is countered this way, exile it instead of putting it into its owner's graveyard.");
  check('the exile wording is unchanged', ex.effects[0]?.exile === true && !ex.effects[0].toHand);
}

section('Earthbend X, where X is counted (Toph, Rockalanche, The Boulder, Bumi\'s Feast Lecture, Beifong\'s Bounty Hunters)');
{
  const earth = (t, text, bind = {}, name) => { const land = mk(t, 0, 'battlefield', SC('Wood', 'Land')); const r = run(t, text, { target0: land.instanceId, ...bind }, name); return { land, r }; };
  const n = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);
  const t = base(); for (let k = 0; k < 3; k++) mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  const { land, r } = earth(t, 'Earthbend X, where X is the number of Forests you control.', {}, 'Rockalanche');
  check('Rockalanche: supported, one land target', r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
  check('  the land has three +1/+1 counters, is a hasty creature, and is marked to come back', n(land) === 3 && (game => game.earthbent?.includes(land.instanceId))(t.game), JSON.stringify(land.counters));
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 4, t: 4 })); mk(t2, 0, 'battlefield', SC('Bigger', 'Creature — Ogre', '', { p: 5, t: 5 })); mk(t2, 0, 'battlefield', SC('Small', 'Creature — Ogre', '', { p: 1, t: 1 })); mk(t2, 1, 'battlefield', SC('Theirs', 'Creature — Ogre', '', { p: 6, t: 6 }));
  const b = earth(t2, 'Earthbend X, where X is the number of creatures you control with power 4 or greater.', {}, 'The Boulder, Ready to Rumble');
  check('The Boulder: only my creatures with power 4+ (2)', n(b.land) === 2, JSON.stringify(b.land.counters));
  const t3 = base(); t3.P(0).counters = { ...(t3.P(0).counters || {}), experience: 4 };
  const e = earth(t3, 'Earthbend X, where X is the number of experience counters you have.', {}, 'Toph, Earthbending Master');
  check('Toph, Earthbending Master: four experience counters, four +1/+1 counters', e.r.supported && n(e.land) === 4, JSON.stringify(e.land.counters));
  const t4 = base(); mk(t4, 0, 'battlefield', SC('Food', 'Artifact — Food')); mk(t4, 0, 'battlefield', SC('Food', 'Artifact — Food'));
  const f = earth(t4, 'Create a Food token. Then earthbend X, where X is twice the number of Foods you control.', {}, "Bumi's Feast Lecture");
  check("Bumi's Feast Lecture: three Foods after the new one, so 6 counters", n(f.land) === 6, JSON.stringify(f.land.counters));
  const t5 = base(); const dead = mk(t5, 0, 'graveyard', SC('Brute', 'Creature — Ogre', '', { p: 3, t: 3 }));
  const bf5 = earth(t5, "Earthbend X, where X is that creature's power.", { eventCard: dead.instanceId, eventCounters: { '+1/+1': 2 } }, "Beifong's Bounty Hunters");
  check("Beifong's Bounty Hunters: the dead creature's power (3 + 2 counters), not the land's", n(bf5.land) === 5, JSON.stringify(bf5.land.counters));
  check('an amount the engine cannot count stays by hand', !comp('Earthbend X, where X is the number of stars in the sky.').supported);
}
section('Toph, Greatest Earthbender: earthbend X for the mana spent to cast her (a real cast)');
{
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 6; i++) { const l = t.give(0, 'Forest', 'battlefield'); l.enteredTurn = 0; }
  const land = t.give(0, 'Forest', 'battlefield'); land.enteredTurn = 0;
  const c = t.give(0, 'Forest', 'hand'), nid = `b164-cast-${++uid}`;
  t.game.cardDefinitions[nid] = { ...t.game.cardDefinitions[c.definitionId], definitionId: nid, name: 'Toph, Greatest Earthbender', typeLine: 'Legendary Creature — Human Warrior Ally', manaCost: '{3}{G}', cmc: 4, manaValue: 4, power: '2', toughness: '2', types: ['Creature'], oracleText: 'When Toph enters, earthbend X, where X is the amount of mana spent to cast her.' };
  c.definitionId = nid;
  t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  for (let g = 0; g < 30; g++) { let d = t.decision(); if (!d) { t.passAll(); d = t.decision(); if (!d) break; } t.ctl.dispatch({ type: 'answer', key: d.key, value: d.kind === 'confirm' ? true : (d.options || []).filter(o => !o.disabled)[0]?.id }, { playerId: d.playerId, isHost: false }); }
  t.passAll();
  const mine = t.P(0).deck.battlefield;
  const bent = mine.filter(x => Number(x.counters?.['+1/+1'] || 0) > 0);
  check('a land got counters equal to the mana spent (4)', bent.length === 1 && bent[0].counters['+1/+1'] === 4, JSON.stringify(mine.map(x => x.counters)));
}

section('Muxus: "put all Goblin creature cards with mana value 5 or less from among them onto the battlefield, the rest on the bottom"');
{
  const txt = 'Reveal the top six cards of your library. Put all Goblin creature cards with mana value 5 or less from among them onto the battlefield and the rest on the bottom of your library in a random order.';
  const r = comp(txt, 'Muxus, Goblin Grandee');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const lib = t.P(0).deck.remainingLibrary; const lib0 = lib.length;
  const mkTop = (name, type, cmc) => { const c = mk(t, 0, 'library', { ...SC(name, type, '', { p: 1, t: 1 }), cmc }); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; };
  const spec = [['Goblin Two', 'Creature — Goblin', 2], ['Goblin Five', 'Creature — Goblin Warrior', 5], ['Huge Goblin', 'Creature — Goblin', 6], ['Elf', 'Creature — Elf', 1], ['Goblin Land', 'Land — Goblin', 0], ['Sorc', 'Sorcery', 1]].reverse().map(([n, ty, cmc]) => mkTop(n, ty, cmc));
  const named = n => spec.find(c => t.game.cardDefinitions[c.definitionId]?.name === n);
  const me = t.P(0), b = {};
  gatherRequirements(t.game, { player: me, sourceName: 'Muxus', cancellable: false }, r.requirements, b, (k, mk2) => { const d = mk2(); return (d.options || [])[0]?.id; });
  applyEffects(t.game, me.playerId, r.effects, { sourceId: null, ...b });
  const onBf = n => bf(t, 0).includes(named(n));
  check('Goblin creatures with mana value 5 or less enter (2 and 5)', onBf('Goblin Two') && onBf('Goblin Five'));
  check('the 6-drop, the Elf, the Goblin land and the sorcery do not', !onBf('Huge Goblin') && !onBf('Elf') && !onBf('Goblin Land') && !onBf('Sorc'));
  const tail = me.deck.remainingLibrary.slice(-4).map(c => t.game.cardDefinitions[c.definitionId]?.name).sort();
  check('the four others are on the bottom of the library', JSON.stringify(tail) === JSON.stringify(['Elf', 'Goblin Land', 'Huge Goblin', 'Sorc']), JSON.stringify(tail));
  check('nothing lost', me.deck.remainingLibrary.length === lib0 - 2 + 0 || me.deck.remainingLibrary.length === lib0 - 2, `${lib0} -> ${me.deck.remainingLibrary.length}`);
}

section('Old Rutstein: "If a noncreature, nonland card is milled this way, create a Blood token"');
{
  const txt = 'Mill a card. If a land card is milled this way, create a Treasure token. If a creature card is milled this way, create a 1/1 green Insect creature token. If a noncreature, nonland card is milled this way, create a Blood token.';
  const r = comp(txt, 'Old Rutstein');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const name = c => String(t0 => t0.game.cardDefinitions[c.definitionId]?.name);
  for (const [ty, want] of [['Basic Land — Forest', 'Treasure'], ['Creature — Bear', 'Insect'], ['Artifact', 'Blood'], ['Instant', 'Blood'], ['Enchantment Creature — Spirit', 'Insect']]) {
    const t = base(); const lib = t.P(0).deck.remainingLibrary; const c = mk(t, 0, 'library', SC('Milled', ty)); lib.splice(lib.indexOf(c), 1); lib.unshift(c);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    const made = bf(t, 0).filter(x => x.token).map(x => t.game.cardDefinitions[x.definitionId]?.name);
    check(`${ty}: only the ${want}`, made.length === 1 && made[0] === want, JSON.stringify(made));
  }
}
section('March of the Canonized: devotion to white and black');
{
  const txt = 'if your devotion to white and black is seven or greater, create a 4/3 white and black Vampire Demon creature token with flying.';
  const r = comp(txt, 'March of the Canonized');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const permWith = (t, cost) => { const c = mk(t, 0, 'battlefield', { ...SC('P', 'Artifact'), mana_cost: cost }); return c; };
  for (const [costs, n] of [[['{W}{W}{B}{B}', '{3}{W}{B}', '{2}{G}{G}{G}'], 0], [['{W}{W}{B}{B}', '{3}{W}{B}', '{W/B}{W/B}'], 1], [['{W}{W}{B}{B}', '{3}{W}{B}', '{W/B}'], 1]]) {
    const t = base(); costs.forEach(c => permWith(t, c)); const k0 = bf(t, 0).filter(x => x.token).length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    const symbols = costs.join('').match(/\{[^}]+\}/g).filter(s => /[WB]/.test(s)).length;
    check(`${symbols} white/black symbols (hybrid counts once): ${symbols >= 7 ? 'token' : 'no token'}`, bf(t, 0).filter(x => x.token).length - k0 === (symbols >= 7 ? 1 : 0), `${symbols}`);
  }
  const t = base(); const k0 = bf(t, 0).filter(x => x.token).length; const op = mk(t, 1, 'battlefield', { ...SC('Opp', 'Artifact'), mana_cost: '{W}{W}{W}{W}{W}{W}{W}{W}' });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check("an opponent's permanents do not count", bf(t, 0).filter(x => x.token).length === k0);
  // the trigger itself carries an intervening if: it is dropped when it would go on the stack with devotion short
  const t5 = base(); const tr = compileEffectText(txt, { sourceName: 'March of the Canonized' });
  check('devotion 0: the intervening if fails (no trigger)', interveningIfFails(t5.game, t5.P(0).playerId, tr.effects, { sourceId: null }) === true);
  permWith(t5, '{W}{W}{W}{B}{B}{B}{B}');
  check('devotion 7: the trigger stands', interveningIfFails(t5.game, t5.P(0).playerId, tr.effects, { sourceId: null }) === false);
}

section('The Tarrasque: "it fights target creature defending player controls"');
{
  const r = comp('it fights target creature defending player controls.', 'The Tarrasque');
  check('supported; one target restricted to the defending player\'s creatures', r.supported && r.requirements.length === 1 && /defending player controls/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  check('the fight is between this creature and the target', r.effects.length === 1 && r.effects[0].kind === 'fight' && r.effects[0].sourceBind === 'sourceId' && r.effects[0].targetBind === r.requirements[0].bind);
  const t = base(); const big = bear(t, 0, 6, 6), small = bear(t, 1, 2, 2);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: big.instanceId, [r.requirements[0].bind]: small.instanceId });
  check('the 2/2 died and the 6/6 took 2', !bf(t, 1).includes(small) && Number(big.damageMarked || 0) === 2, `${big.damageMarked}`);
}

section('Standstill / Bounty Board: each of that player\'s (its controller\'s) opponents');
{
  const make3 = () => { const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false; return t; };
  const handN = (t, i) => t.P(i).deck.hand.length;
  const bounty = comp("Each of its controller's opponents draws a card and gains 2 life.", 'Bounty Board');
  check('supported', bounty.supported && bounty.effects.length === 1, JSON.stringify(bounty.unsupported));
  const t = make3(); const board = mk(t, 0, 'battlefield', SC('Bounty Board', 'Artifact', "Whenever a creature with a bounty counter on it dies, each of its controller's opponents draws a card and gains 2 life."));
  const victim = mk(t, 1, 'battlefield', SC('Marked', 'Creature — Bear', '', { p: 2, t: 2 })); victim.counters = { bounty: 1 };
  const before = [0, 1, 2].map(i => [handN(t, i), t.P(i).life]);
  moveCard(t.game, victim.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === board.instanceId);
  check('Bounty Board triggers once', rows.length === 1, `${rows.length}`);
  resolveTrigger(t.game, rows[0], triggerBindings(t.game, rows[0]));
  const after = [0, 1, 2].map(i => [handN(t, i), t.P(i).life]);
  check("the dead creature's controller (player 1) gets nothing", after[1][0] === before[1][0] && after[1][1] === before[1][1], JSON.stringify([before[1], after[1]]));
  check('both other players draw a card and gain 2 life', [0, 2].every(i => after[i][0] === before[i][0] + 1 && after[i][1] === before[i][1] + 2), JSON.stringify([before, after]));
  // Standstill: the caster's opponents draw three; the caster does not
  const t2 = make3(); const ss = mk(t2, 0, 'battlefield', SC('Standstill', 'Enchantment', "When a player casts a spell, sacrifice this enchantment. If you do, each of that player's opponents draws three cards."));
  const sp = mk(t2, 1, 'hand', SC('Bolt', 'Instant'));
  const b2 = [0, 1, 2].map(i => handN(t2, i));
  queueTriggers(t2.game, { type: 'spell-cast', sourceId: sp.instanceId, definitionId: sp.definitionId, controllerId: t2.P(1).playerId, playerId: t2.P(1).playerId, typeLine: 'Instant', fromZone: 'hand' });
  const rows2 = (t2.game.pendingTriggers || []).filter(r => r.sourceId === ss.instanceId);
  check('Standstill triggers on any player\'s spell', rows2.length === 1, `${rows2.length}`);
  resolveTrigger(t2.game, rows2[0], triggerBindings(t2.game, rows2[0]));
  const a2 = [0, 1, 2].map(i => handN(t2, i));
  check('Standstill is sacrificed; the other two players draw three; the caster does not', !t2.P(0).deck.battlefield.includes(ss) && a2[0] === b2[0] + 3 && a2[2] === b2[2] + 3 && a2[1] === b2[1], JSON.stringify([b2, a2]));
  check("an optional 'may draw' stays by hand", !comp("Each of that player's opponents may draw a card.").supported);
}

section('Tersa Lightshatter: a random graveyard card is exiled and may be played this turn');
{
  const txt = 'If there are seven or more cards in your graveyard, exile a card at random from your graveyard. You may play that card this turn.';
  const r = comp(txt, 'Tersa Lightshatter');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  for (const [n, exiled] of [[6, 0], [7, 1], [9, 1]]) {
    const t = base(); const g = Array.from({ length: n }, (_, k) => mk(t, 0, 'graveyard', SC('G' + k, k % 2 ? 'Creature — Bear' : 'Land')));
    const opp = mk(t, 1, 'graveyard', SC('Theirs', 'Instant'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    const ex = t.P(0).deck.exile;
    check(`${n} cards in the graveyard: ${exiled} exiled`, ex.length === exiled && gy(t, 0).length === n - exiled, `${ex.length}/${gy(t, 0).length}`);
    check('  the opponent\'s graveyard is untouched', gy(t, 1).includes(opp));
    if (exiled) check('  the exiled card may be played this turn by me', ex[0].playPermission?.playerId === t.P(0).playerId && ex[0].playPermission?.until === 'turn', JSON.stringify(ex[0].playPermission));
  }
}

done();
