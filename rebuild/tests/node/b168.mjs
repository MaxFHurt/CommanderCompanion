// Phase 14 batch 22 (agent B): Pain Distributor, Campfire, Staff of Eden, Varchild, Rakdos the Showstopper, Sab-Sunen, Blinkmoth Urn.
// Each wording is played through the real engine, with a case where it must not apply.   node tests/node/b168.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(168);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b168-def-${++uid}`;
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
const treasures = (t, i) => t.P(i).deck.battlefield.filter(c => /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || c.typeLine || '') || c.name === 'Treasure' || c.tokenName === 'Treasure').length;
const bf = (t, i) => t.P(i).deck.battlefield.length;

section('compile');
for (const s of [
  'Put all commanders you own from the command zone and from your graveyard into your hand. Then shuffle your graveyard into your library.',
  "Draw a card for each permanent you control but don't own.", 'Gain control of all Survivors.',
  'Flip a coin for each creature that isn\'t a Demon, Devil, or Imp. Destroy each creature whose coin comes up tails.',
  'Put a +1/+1 counter on this creature. Then if it has an odd number of counters on it, draw two cards.',
  'If this artifact is untapped, that player adds {C} for each artifact they control.', 'They create a Treasure token.',
]) check(`supported: ${s.slice(0, 60)}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
check('"they create" after another instruction stays by hand (Vraska: who is "they"?)', !comp('Destroy target permanent. They create a Treasure token.').supported);
check('"Gain control of all Elves" (plural not a plain -s) stays by hand', !comp('Gain control of all Elves.').supported);
check('"Gain control of all Wizards": a real type reads', comp('Gain control of all Wizards.').supported);
check('"Gain control of all creatures" is not this reading', !comp('Gain control of all creatures.').effects.some(e => e.kind === 'b132B-control-all'));
for (const n of ['Pain Distributor', 'Campfire', "Staff of Eden, Vault's Key", 'Varchild, Betrayer of Kjeldor', 'Rakdos, the Showstopper', 'Blinkmoth Urn']) {
  const defs = { 'Pain Distributor': ['Creature — Devil Citizen', 'Menace\nWhenever a player casts their first spell each turn, they create a Treasure token.'],
    Campfire: ['Artifact', '{1}, {T}: You gain 2 life.\n{2}, {T}, Exile this artifact: Put all commanders you own from the command zone and from your graveyard into your hand. Then shuffle your graveyard into your library.'],
    "Staff of Eden, Vault's Key": ['Legendary Artifact', "When Staff of Eden enters, put target legendary permanent card not named Staff of Eden, Vault's Key from a graveyard onto the battlefield under your control.\n{T}: Draw a card for each permanent you control but don't own."],
    'Varchild, Betrayer of Kjeldor': ['Legendary Creature — Human Knight', 'When Varchild leaves the battlefield, gain control of all Survivors.'],
    'Rakdos, the Showstopper': ['Legendary Creature — Demon', "When Rakdos enters, flip a coin for each creature that isn't a Demon, Devil, or Imp. Destroy each creature whose coin comes up tails."],
    'Blinkmoth Urn': ['Artifact', "At the beginning of each player's first main phase, if this artifact is untapped, that player adds {C} for each artifact they control."] }[n];
  const d = scryfallToDefinition({ ...SC(n, defs[0], defs[1]), name: n });
  const r = analyzeDefinitionSupport(d);
  check(`${n}: every ability reads`, (r.triggers || []).every(x => x.supported) && (r.activated || []).every(x => x.supported), JSON.stringify([...(r.triggers || []), ...(r.activated || [])].filter(x => !x.supported).map(x => x.unsupported)));
}

section('Pain Distributor: the player who cast gets the Treasure');
{
  const t = base(), opp = t.P(1).playerId;
  const b = triggerBindings(t.game, { sourceId: 'src', event: { type: 'spell-cast', controllerId: opp, playerId: opp } });
  check('the trigger binds the caster as the event player', b.eventPlayer === opp, b.eventPlayer);
  const b0 = bf(t, 0), b1 = bf(t, 1);
  run(t, 'They create a Treasure token.', { eventPlayer: opp });
  check('the opponent (caster) got the Treasure, the controller did not', bf(t, 1) === b1 + 1 && bf(t, 0) === b0, `${b0}/${b1} -> ${bf(t, 0)}/${bf(t, 1)}`);
}

section('Campfire');
{
  const t = base();
  const p = t.P(0), cmd = mk(t, 0, 'hand', SC('Boss', 'Legendary Creature — Elf', '', { p: 2, t: 2 }));
  p.deck.hand.splice(p.deck.hand.indexOf(cmd), 1); cmd.zone = 'command'; p.deck.commandZone = [cmd];
  p.commanders = [{ cardId: cmd.definitionId, id: 'c1' }];
  const other = mk(t, 0, 'graveyard', SC('Other', 'Creature', '', { p: 1, t: 1 }));
  const h0 = p.deck.hand.length;
  run(t, 'Put all commanders you own from the command zone and from your graveyard into your hand. Then shuffle your graveyard into your library.');
  check('commander from the command zone is in hand', p.deck.hand.some(c => c.instanceId === cmd.instanceId) && !p.deck.commandZone.length, `hand ${h0} -> ${p.deck.hand.length}`);
  check('the other graveyard card was shuffled into the library, not the hand', !p.deck.hand.some(c => c.instanceId === other.instanceId) && !p.deck.graveyard.length && p.deck.remainingLibrary.some(c => c.instanceId === other.instanceId));
  // a commander in the graveyard comes too
  const t2 = base(), p2 = t2.P(0), c2 = mk(t2, 0, 'graveyard', SC('Boss2', 'Legendary Creature — Elf', '', { p: 2, t: 2 }));
  p2.commanders = [{ cardId: c2.definitionId, id: 'c2' }];
  run(t2, 'Put all commanders you own from the command zone and from your graveyard into your hand.');
  check('commander in the graveyard returns to hand', p2.deck.hand.some(c => c.instanceId === c2.instanceId));
  // another player's commander in my graveyard is not "owned" by me
  const t3 = base(), c3 = mk(t3, 0, 'graveyard', SC('Foe Boss', 'Legendary Creature — Elf', '', { p: 2, t: 2 }));
  t3.P(1).commanders = [{ cardId: c3.definitionId, id: 'c3' }];
  run(t3, 'Put all commanders you own from the command zone and from your graveyard into your hand.');
  check('a commander of another player stays', !t3.P(0).deck.hand.some(c => c.instanceId === c3.instanceId));
}

section('Staff of Eden');
{
  const t = base(), me = t.P(0);
  mk(t, 0, 'battlefield', SC('Mine', 'Creature', '', { p: 1, t: 1 }));
  const stolen = mk(t, 0, 'battlefield', SC('Stolen', 'Creature', '', { p: 1, t: 1 })); stolen.ownerId = t.P(1).playerId;
  const stolen2 = mk(t, 0, 'battlefield', SC('Stolen2', 'Artifact', '')); stolen2.ownerId = t.P(1).playerId;
  const theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature', '', { p: 1, t: 1 })); theirs.ownerId = t.P(1).playerId;
  const h0 = me.deck.hand.length;
  run(t, "Draw a card for each permanent you control but don't own.");
  check('draws 2: only the permanents I control and do not own', me.deck.hand.length === h0 + 2, `${h0} -> ${me.deck.hand.length}`);
  const t2 = base(), h2 = t2.P(0).deck.hand.length; mk(t2, 0, 'battlefield', SC('Mine', 'Creature', '', { p: 1, t: 1 }));
  run(t2, "Draw a card for each permanent you control but don't own.");
  check('owning everything draws nothing', t2.P(0).deck.hand.length === h2);
  const name = "Staff of Eden, Vault's Key", txt = "put target legendary permanent card not named Staff of Eden, Vault's Key from a graveyard onto the battlefield under your control.";
  const t3 = base(), g = mk(t3, 1, 'graveyard', SC('Legend', 'Legendary Creature — Elf', '', { p: 2, t: 2 }));
  const r = comp(txt, name);
  check('compiles with one graveyard target', r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: g.instanceId });
  check('the legend comes back under my control', t3.P(0).deck.battlefield.some(c => c.instanceId === g.instanceId), 'bf0=' + bf(t3, 0));
  const t4 = base(), g4 = mk(t4, 1, 'graveyard', SC(name, 'Legendary Artifact', ''));
  g4.definitionId; t4.game.cardDefinitions[g4.definitionId].name = name;
  applyEffects(t4.game, t4.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: g4.instanceId });
  check('a card with that name does nothing', !t4.P(0).deck.battlefield.some(c => c.instanceId === g4.instanceId));
}

section('Varchild: gain control of all Survivors');
{
  const t = base();
  const s1 = mk(t, 1, 'battlefield', SC('Survivor', 'Token Creature — Survivor', '', { p: 1, t: 1 })), s2 = mk(t, 0, 'battlefield', SC('Survivor', 'Token Creature — Survivor', '', { p: 1, t: 1 }));
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Gain control of all Survivors.');
  const ctl = c => c.controllerId || t.game.players.find(p => p.deck.battlefield.includes(c))?.playerId;
  check('the opponent\'s Survivor is mine now', ctl(s1) === t.P(0).playerId, ctl(s1));
  check('a Bear is not', ctl(bear) === t.P(1).playerId, ctl(bear));
  check('my own stays mine', ctl(s2) === t.P(0).playerId);
}

section('Rakdos, the Showstopper: a coin for each creature that is not a Demon, Devil or Imp');
{
  const txt = "Flip a coin for each creature that isn't a Demon, Devil, or Imp. Destroy each creature whose coin comes up tails.";
  let heads = 0, tails = 0, safeDied = 0;
  for (let k = 0; k < 40; k++) {
    const t = base();
    const bears = [0, 1, 2, 3, 4].map(i => mk(t, i % 2, 'battlefield', SC('Bear' + i, 'Creature — Bear', '', { p: 2, t: 2 })));
    const imp = mk(t, 0, 'battlefield', SC('Imp1', 'Creature — Imp', '', { p: 1, t: 1 })), devil = mk(t, 1, 'battlefield', SC('Dev', 'Creature — Devil', '', { p: 1, t: 1 }));
    const land = mk(t, 0, 'battlefield', SC('Rock', 'Artifact', ''));
    run(t, txt);
    const alive = bears.filter(b => t.game.players.some(p => p.deck.battlefield.includes(b))).length;
    heads += alive; tails += 5 - alive;
    if (![imp, devil, land].every(c => t.game.players.some(p => p.deck.battlefield.includes(c)))) safeDied++;
  }
  check('about half of 200 coin flips are tails, each destroying its creature', tails > 60 && tails < 140 && heads + tails === 200, `heads ${heads} tails ${tails}`);
  check('Demons/Devils/Imps and non-creatures are never destroyed', safeDied === 0, String(safeDied));
}

section('Sab-Sunen: odd number of counters');
{
  const txt = 'Put a +1/+1 counter on this creature. Then if it has an odd number of counters on it, draw two cards.';
  for (const [start, draws] of [[0, 2], [1, 0], [2, 2], [3, 0]]) {
    const t = base(), s = mk(t, 0, 'battlefield', SC('Sab', 'Legendary Creature — God', '', { p: 4, t: 4 })); s.counters = start ? { '+1/+1': start } : {};
    const h = t.P(0).deck.hand.length; run(t, txt, { sourceId: s.instanceId }, 'Sab-Sunen, Luxa Embodied');
    check(`${start} counters + 1: ${draws ? 'odd, draws two' : 'even, no draw'}`, t.P(0).deck.hand.length === h + draws, `${h} -> ${t.P(0).deck.hand.length}`);
  }
  const t = base(), s = mk(t, 0, 'battlefield', SC('Sab', 'Legendary Creature — God', '', { p: 4, t: 4 })); s.counters = { '+1/+1': 1, charge: 1 };
  const h = t.P(0).deck.hand.length; run(t, 'If it has an even number of counters on it, draw a card.', { sourceId: s.instanceId });
  check('counters of every kind are counted (1 + 1 = even)', t.P(0).deck.hand.length === h + 1);
}

section('Blinkmoth Urn: the mana goes to the player whose main phase it is');
{
  const txt = 'If this artifact is untapped, that player adds {C} for each artifact they control.';
  const mana = (t, i) => Object.values(t.P(i).mana.available || {}).reduce((s, n) => s + Number(n || 0), 0);
  const t = base(); const urn = mk(t, 0, 'battlefield', SC('Urn', 'Artifact', '')); mk(t, 1, 'battlefield', SC('Rock1', 'Artifact', '')); mk(t, 1, 'battlefield', SC('Rock2', 'Artifact', ''));
  const m0 = mana(t, 0), m1 = mana(t, 1);
  run(t, txt, { sourceId: urn.instanceId, eventPlayer: t.P(1).playerId });
  check('the opponent adds {C} for each artifact THEY control (2), I add none', mana(t, 1) === m1 + 2 && mana(t, 0) === m0, `${m1} -> ${mana(t, 1)}, me ${m0} -> ${mana(t, 0)}`);
  urn.tapped = true; const before = mana(t, 1);
  run(t, txt, { sourceId: urn.instanceId, eventPlayer: t.P(1).playerId });
  check('tapped Urn: no mana', mana(t, 1) === before);
}

section('Najeela: "you may have its controller create a Warrior token that\'s tapped and attacking"');
{
  const t = base(), opp = t.P(1).playerId;
  const w = mk(t, 1, 'battlefield', SC('Foe Warrior', 'Creature — Human Warrior', '', { p: 1, t: 1 }));
  const b = triggerBindings(t.game, { sourceId: 'najeela', event: { type: 'attacks', sourceId: w.instanceId, controllerId: opp } });
  check('"its controller" is the attacker\'s controller', b.eventController === opp, b.eventController);
  const b0 = bf(t, 0), b1 = bf(t, 1);
  run(t, "you may have its controller create a 1/1 white Warrior creature token that's tapped and attacking.", { eventController: opp, eventCard: w.instanceId });
  check('the attacker\'s controller got the token, the Najeela player did not', bf(t, 1) === b1 + 1 && bf(t, 0) === b0, `${b0}/${b1} -> ${bf(t, 0)}/${bf(t, 1)}`);
  check('no other reading: a "have its controller" with a non-token stays by hand', !comp('You may have its controller draw a card.').supported || comp('You may have its controller draw a card.').effects.every(e => e.kind !== 'create-token'));
  const r = comp('Untap all attacking creatures. They gain trample, lifelink, and haste until end of turn. After this phase, there is an additional combat phase.');
  check('Najeela\'s activated ability reads', r.supported && r.effects.filter(e => e.kind === 'grant-keyword-each').length === 3, JSON.stringify(r.unsupported));
  check('"They gain" after something other than the attackers\' untap stays by hand', !comp('Untap all creatures. They gain haste until end of turn.').supported || !comp('Untap all creatures. They gain haste until end of turn.').effects.some(e => e.kind === 'grant-keyword-each' && e.filter === 'creature|attacking'));
  const a = mk(t, 0, 'battlefield', SC('Atk', 'Creature — Elf', '', { p: 1, t: 1 })), d = mk(t, 0, 'battlefield', SC('Def', 'Creature — Elf', '', { p: 1, t: 1 }));
  a.tapped = true; d.tapped = true; t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: opp }] };
  applyEffects(t.game, t.P(0).playerId, r.effects.filter(e => e.kind !== 'extra-combat'), { sourceId: null });
  const kw = (c, k) => (c.temporaryEffects || []).some(e => e.kind === 'keyword' && String(e.keyword).toLowerCase() === k);
  check('attacker is untapped and gains haste, a non-attacker stays tapped and gets nothing', !a.tapped && kw(a, 'haste') && kw(a, 'lifelink') && d.tapped && !kw(d, 'haste'), JSON.stringify([a.tapped, d.tapped, a.temporaryEffects]));
}

section('Tori D\'Avenant: other red attacking creatures gain trample; untap each other white attacking creature');
{
  const t = base(), opp = t.P(1).playerId;
  const tori = mk(t, 0, 'battlefield', SC('Tori', 'Legendary Creature — Human Knight', '', { p: 3, t: 3, colors: ['R', 'W'] }));
  const redA = mk(t, 0, 'battlefield', SC('RedA', 'Creature — Goblin', '', { p: 1, t: 1, colors: ['R'] })), redN = mk(t, 0, 'battlefield', SC('RedN', 'Creature — Goblin', '', { p: 1, t: 1, colors: ['R'] }));
  const whiteA = mk(t, 0, 'battlefield', SC('WhiteA', 'Creature — Human', '', { p: 1, t: 1, colors: ['W'] })), whiteN = mk(t, 0, 'battlefield', SC('WhiteN', 'Creature — Human', '', { p: 1, t: 1, colors: ['W'] })), greenA = mk(t, 0, 'battlefield', SC('GreenA', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G'] }));
  const foeRed = mk(t, 1, 'battlefield', SC('FoeRed', 'Creature — Goblin', '', { p: 1, t: 1, colors: ['R'] }));
  for (const c of [tori, redA, redN, whiteA, whiteN, greenA, foeRed]) c.tapped = true;
  t.game.combatState = { attackers: [tori, redA, whiteA, greenA, foeRed].map(c => ({ instanceId: c.instanceId, defenderId: c === foeRed ? t.P(0).playerId : opp })) };
  run(t, "Other red attacking creatures you control gain trample until end of turn.", { sourceId: tori.instanceId });
  run(t, 'Untap each other white attacking creature you control.', { sourceId: tori.instanceId });
  const kw = (c, k) => (c.temporaryEffects || []).some(e => e.kind === 'keyword' && String(e.keyword).toLowerCase() === k);
  check('attacking red creature gains trample; Tori, non-attacking red, green, and the opponent\'s red do not', kw(redA, 'trample') && !kw(tori, 'trample') && !kw(redN, 'trample') && !kw(greenA, 'trample') && !kw(foeRed, 'trample'), JSON.stringify([redA, tori, redN, greenA, foeRed].map(c => !!kw(c, 'trample'))));
  check('attacking white creature untaps; Tori, non-attacking white, green stay tapped', !whiteA.tapped && tori.tapped && whiteN.tapped && greenA.tapped, JSON.stringify([whiteA.tapped, tori.tapped, whiteN.tapped, greenA.tapped]));
}
section('Grindstone: repeat while the two milled cards share a color');
{
  const txt = 'Target player mills two cards. If two cards that share a color were milled this way, repeat this process.';
  const r = comp(txt);
  check('reads, with one player target', r.supported && r.requirements.length === 1 && r.effects.length === 1, JSON.stringify(r.unsupported));
  const stack = (t, i, specs) => { const lib = t.P(i).deck.remainingLibrary; const cards = specs.map(([n, col]) => mk(t, i, 'library', SC(n, 'Creature', '', { colors: col }))); for (const c of cards) lib.splice(lib.indexOf(c), 1); lib.unshift(...cards); return cards; };
  const t = base(); stack(t, 1, [['R1', ['R']], ['R2', ['R', 'G']], ['G1', ['G']], ['U1', ['U']], ['W1', ['W']], ['B1', ['B']]]);
  const g0 = t.P(1).deck.graveyard.length, l0 = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('R/R share, G/U do not: two rounds, four cards milled', t.P(1).deck.graveyard.length === g0 + 4 && t.P(1).deck.remainingLibrary.length === l0 - 4, `${t.P(1).deck.graveyard.length - g0} milled`);
  const t2 = base(); stack(t2, 1, [['A', []], ['B', []], ['C', ['R']], ['D', ['R']]]);
  const g2 = t2.P(1).deck.graveyard.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(1).playerId });
  check('two colorless cards share no color: one round only', t2.P(1).deck.graveyard.length === g2 + 2);
  const t3 = base(), lib = t3.P(1).deck.remainingLibrary; const n = lib.length; for (const c of lib) t3.game.cardDefinitions[c.definitionId] && (t3.game.cardDefinitions[c.definitionId].colors = ['R']);
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t3.P(1).playerId });
  check('every card red: mills the whole library and stops', t3.P(1).deck.remainingLibrary.length === 0 && t3.P(1).deck.graveyard.length >= n);
}
section("Curse of Fool's Wisdom: they lose 2 life and you gain 2 life");
{
  const t = base(), opp = t.P(1).playerId, l0 = t.P(0).life, l1 = t.P(1).life;
  run(t, 'They lose 2 life and you gain 2 life.', { eventPlayer: opp });
  check('the enchanted (drawing) player loses 2, the Curse\'s controller gains 2', t.P(1).life === l1 - 2 && t.P(0).life === l0 + 2, `${t.P(0).life}/${t.P(1).life}`);
}

section('Cavalier of Flame: X damage to each opponent and each planeswalker they control');
{
  const txt = 'It deals X damage to each opponent and each planeswalker they control, where X is the number of land cards in your graveyard.';
  const t = base(); for (let i = 0; i < 3; i++) mk(t, 0, 'graveyard', SC('Plains' + i, 'Basic Land — Plains'));
  mk(t, 0, 'graveyard', SC('Bear', 'Creature', '', { p: 1, t: 1 }));
  const pw = mk(t, 1, 'battlefield', SC('Their Walker', 'Legendary Planeswalker — X')); pw.counters = { loyalty: 5 };
  const myPw = mk(t, 0, 'battlefield', SC('My Walker', 'Legendary Planeswalker — X')); myPw.counters = { loyalty: 5 };
  const bear = mk(t, 1, 'battlefield', SC('Their Bear', 'Creature — Bear', '', { p: 2, t: 5 }));
  const l0 = t.P(0).life, l1 = t.P(1).life;
  run(t, txt, { sourceId: null }, 'Cavalier of Flame');
  check('opponent takes 3 (lands in MY graveyard), I take none', t.P(1).life === l1 - 3 && t.P(0).life === l0, `${t.P(0).life}/${t.P(1).life}`);
  check('their planeswalker loses 3 loyalty, mine and their creature are untouched', pw.counters.loyalty === 2 && myPw.counters.loyalty === 5 && !bear.damageMarked, JSON.stringify([pw.counters, myPw.counters, bear.damageMarked]));
}

section('Balan: attach all Equipment you control to it');
{
  const t = base(), balan = mk(t, 0, 'battlefield', SC('Balan, Wandering Knight', 'Legendary Creature — Cat Knight', '', { p: 3, t: 3 }));
  const e1 = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment')), e2 = mk(t, 0, 'battlefield', SC('Axe', 'Artifact — Equipment')), foe = mk(t, 1, 'battlefield', SC('Foe Blade', 'Artifact — Equipment'));
  const other = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); e2.attachedTo = other.instanceId; other.attachments = [e2.instanceId];
  run(t, 'Attach all Equipment you control to Balan.', { sourceId: balan.instanceId }, 'Balan, Wandering Knight');
  check('both of my Equipment are on Balan, the opponent\'s is not', e1.attachedTo === balan.instanceId && e2.attachedTo === balan.instanceId && !foe.attachedTo, JSON.stringify([e1.attachedTo, e2.attachedTo, foe.attachedTo]));
  check('the old host lost its attachment', !(other.attachments || []).includes(e2.instanceId));
}

section('Well of Ideas: draw two additional cards');
{
  const t = base(), h = t.P(0).deck.hand.length;
  run(t, 'Draw two additional cards.');
  check('draws two', t.P(0).deck.hand.length === h + 2);
  check('"draw a card for each additional" and similar stay out', !comp('Draw an additional card for each creature you control.').effects.some(e => e.kind === 'draw' && e.amount === 1));
}

section('Host of the Hereafter: its counters move to up to one target creature you control');
{
  const t = base(), host = mk(t, 0, 'battlefield', SC('Host', 'Creature — Zombie', '', { p: 2, t: 2 })), dest = mk(t, 0, 'battlefield', SC('Dest', 'Creature — Bear', '', { p: 2, t: 2 }));
  host.counters = { '+1/+1': 2, shield: 1 };
  const evs = []; moveCard(t.game, host.instanceId, 'graveyard', { onEvent: e => evs.push(e) });
  const ev = evs.find(e => e.type === 'dies' || e.type === 'leaves-battlefield') || evs[0];
  const b = triggerBindings(t.game, { sourceId: host.instanceId, event: ev });
  check('the trigger knows the counters it had', b.eventCounters && b.eventCounters['+1/+1'] === 2, JSON.stringify(b.eventCounters));
  const r = comp('If it had counters on it, put its counters on up to one target creature you control.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: host.instanceId, eventCounters: b.eventCounters, [r.requirements[0].bind]: dest.instanceId });
  check('both kinds moved to the chosen creature', dest.counters['+1/+1'] === 2 && dest.counters.shield === 1, JSON.stringify(dest.counters));
  const d2 = mk(t, 0, 'battlefield', SC('Dest2', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: host.instanceId, eventCounters: {}, [r.requirements[0].bind]: d2.instanceId });
  check('no counters when it died: nothing moves', !Object.keys(d2.counters || {}).length);
}

section('Greatsword of Tyr: a counter on the attacker, tap a defending creature');
{
  const t = base(), opp = t.P(1).playerId, atk = mk(t, 0, 'battlefield', SC('Atk', 'Creature — Elf', '', { p: 1, t: 1 })), blk = mk(t, 1, 'battlefield', SC('Def', 'Creature — Elf', '', { p: 1, t: 1 }));
  const b = triggerBindings(t.game, { sourceId: 'sword', event: { type: 'attacks', sourceId: atk.instanceId, controllerId: t.P(0).playerId, defenderId: opp } });
  check('"it" is the attacking creature', b.eventCard === atk.instanceId, b.eventCard);
  const r = comp('Put a +1/+1 counter on it and tap up to one target creature defending player controls.');
  check('reads with one optional target', r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'sword', eventCard: b.eventCard, defendingPlayer: opp, [r.requirements[0].bind]: blk.instanceId });
  check('the attacker got the counter, the defender is tapped', atk.counters['+1/+1'] === 1 && blk.tapped === true, JSON.stringify([atk.counters, blk.tapped]));
}
done();
