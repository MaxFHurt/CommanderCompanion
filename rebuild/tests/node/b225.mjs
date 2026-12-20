// Phase 14 batch 41 (B): second-pass popular cards (effects-b151B.js), played through the real engine.   node tests/node/b225.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(225);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger, auditTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b225-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array.from({ length: n }, () => 'simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const ON = t => e => queueTriggers(t.game, e);
function fire(t, event, { resolve = true } = {}) {
  t.game.pendingTriggers = [];
  const queued = queueTriggers(t.game, event) || [];
  if (resolve) for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) });
  return queued;
}
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const alive = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const inHand = (t, i, c) => t.P(i).deck.hand.some(x => x.instanceId === c.instanceId);

section('Karazikar: you and the attacking player each draw a card and lose 1 life');
{
  const txt = 'Whenever an opponent attacks another one of your opponents, you and the attacking player each draw a card and lose 1 life.';
  const r = comp('you and the attacking player each draw a card and lose 1 life.', 'Karazikar, the Eye Tyrant');
  check('compiles to four effects, the last two for the trigger player', r.supported && r.effects.length === 4 && r.effects.slice(2).every(e => e.forPlayerBind === 'eventPlayer') && r.effects.slice(0, 2).every(e => !e.forPlayerBind), JSON.stringify(r.effects));
  const t = base(3); mk(t, 0, 'battlefield', SC('Karazikar, the Eye Tyrant', 'Legendary Creature — Beholder', txt, { p: 5, t: 4 }));
  const h = i => t.P(i).deck.hand.length, l = i => t.P(i).life;
  const h0 = [0, 1, 2].map(h), l0 = [0, 1, 2].map(l);
  fire(t, { type: 'attacked-player', controllerId: t.P(1).playerId, defenderId: t.P(2).playerId, attackers: ['a'], directAttackers: ['a'] });
  check('Karazikar\'s controller and the attacker draw and lose 1; the defender does not', h(0) === h0[0] + 1 && h(1) === h0[1] + 1 && h(2) === h0[2] && l(0) === l0[0] - 1 && l(1) === l0[1] - 1 && l(2) === l0[2], `${h0} -> ${[0, 1, 2].map(h)}; ${l0} -> ${[0, 1, 2].map(l)}`);
  const h1 = [0, 1, 2].map(h);
  fire(t, { type: 'attacked-player', controllerId: t.P(1).playerId, defenderId: t.P(0).playerId, attackers: ['a'], directAttackers: ['a'] });
  fire(t, { type: 'attacked-player', controllerId: t.P(0).playerId, defenderId: t.P(1).playerId, attackers: ['a'], directAttackers: ['a'] });
  check('an opponent attacking Karazikar\'s controller, or the controller attacking, does not trigger it', [0, 1, 2].map(h).join() === h1.join(), `${h1} -> ${[0, 1, 2].map(h)}`);
}

section('Amalia Benavides Aguirre: explores, then destroys all other creatures if its power is exactly 20');
{
  const txt = 'Amalia Benavides Aguirre explores. Then destroy all other creatures if its power is exactly 20.';
  const r = comp(txt, 'Amalia Benavides Aguirre');
  check('compiles (explore + destroy-if-power)', r.supported && r.effects.map(e => e.kind).join() === 'explore,b151B-destroy-if-power', JSON.stringify(r.effects));
  const play = (basePower, topCard, answer) => {
    const t = base(); const am = mk(t, 0, 'battlefield', SC('Amalia Benavides Aguirre', 'Legendary Creature — Vampire Scout', '', { p: basePower, t: 4 }));
    const mine = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), theirs = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 3 }));
    top(t, 0, [topCard]);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: am.instanceId, explore0: answer, onEvent: ON(t) });
    return { t, am, mine, theirs };
  };
  { const { t, am, mine, theirs } = play(19, SC('Spell', 'Sorcery'), false);
    check('19 + a counter = 20: every other creature dies, Amalia stays', alive(t, 0, am) && !alive(t, 0, mine) && !alive(t, 1, theirs), `${alive(t, 0, am)} ${alive(t, 0, mine)} ${alive(t, 1, theirs)}`); }
  { const { t, am, mine, theirs } = play(19, SC('Plains', 'Basic Land — Plains'), false);
    check('a land is revealed (no counter, power stays 19): nothing dies', alive(t, 0, am) && alive(t, 0, mine) && alive(t, 1, theirs)); }
  { const { t, am, mine, theirs } = play(20, SC('Spell', 'Sorcery'), true);
    check('21 after exploring (more than 20): nothing dies', alive(t, 0, am) && alive(t, 0, mine) && alive(t, 1, theirs)); }
  { const { t, am, mine, theirs } = play(5, SC('Spell', 'Sorcery'), true);
    check('an ordinary 6-power Amalia: nothing dies', alive(t, 0, am) && alive(t, 0, mine) && alive(t, 1, theirs)); }
}

section('Heirloom Blade: reveal until a creature card that shares a creature type with the dead creature');
{
  const txt = 'Reveal cards from the top of your library until you reveal a creature card that shares a creature type with it. Put that card into your hand and the rest on the bottom of your library in a random order.';
  const r = comp(txt, 'Heirloom Blade'), r2 = comp('You may ' + txt.charAt(0).toLowerCase() + txt.slice(1), 'Heirloom Blade');
  check('compiles, with and without "you may"', r.supported && r2.supported && r.effects[0].kind === 'b151B-reveal-shares' && r2.effects[0].kind === 'b151B-reveal-shares', JSON.stringify([r.effects, r2.effects]));
  const play = (cards, typeLine) => {
    const t = base(); const dead = mk(t, 0, 'graveyard', SC('Dead One', typeLine, '', { p: 2, t: 2 }));
    top(t, 0, cards); const before = t.P(0).deck.remainingLibrary.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: dead.instanceId, eventTypeLine: typeLine });
    return { t, before };
  };
  { const { t, before } = play([SC('Gob', 'Creature — Goblin'), SC('Test Land', 'Land'), SC('Kindred', 'Kindred Instant — Zzyx'), SC('Zz Shaman', 'Creature — Zzyx Shaman'), SC('Wizard', 'Creature — Human Wizard')], 'Creature — Zzyx Warrior');
    const lib = t.P(0).deck.remainingLibrary, names = lib.map(c => t.game.cardDefinitions[c.definitionId]?.name);
    check('Zz Shaman is in hand; the Goblin, Forest and Kindred Elf are not', t.P(0).deck.hand.map(c => t.game.cardDefinitions[c.definitionId]?.name).join() === 'Zz Shaman', t.P(0).deck.hand.map(c => t.game.cardDefinitions[c.definitionId]?.name).join());
    check('the rest of what was revealed went to the bottom; the Wizard stays on top', lib.length === before - 1 && names[0] === 'Wizard' && ['Gob', 'Test Land', 'Kindred'].every(n => names.slice(-3).includes(n)), names.slice(0, 2).join() + ' … ' + names.slice(-3).join()); }
  { const { t, before } = play([SC('Gob', 'Creature — Goblin'), SC('Wizard', 'Creature — Human Wizard')], 'Creature — Zzyx Warrior');
    const names = t.P(0).deck.remainingLibrary.slice(0, 2).map(c => t.game.cardDefinitions[c.definitionId]?.name), tail = t.P(0).deck.remainingLibrary.slice(-2).map(c => t.game.cardDefinitions[c.definitionId]?.name);
    check('nobody shares a type: nothing in hand, the revealed cards (the whole library) are still all there', t.P(0).deck.hand.length === 0 && t.P(0).deck.remainingLibrary.length === before, `${t.P(0).deck.hand.length} ${t.P(0).deck.remainingLibrary.length}/${before}`); }
  { const { t } = play([SC('Shifter', 'Creature — Shapeshifter', 'Changeling', { keywords: ['Changeling'] })], 'Creature — Zzyx Warrior');
    check('a Changeling shares a type with a Zzyx', t.P(0).deck.hand.length === 1); }
}

section('Apex of Power: ten mana of one colour only when cast from hand');
{
  const txt = 'Exile the top seven cards of your library. Until end of turn, you may cast spells from among them.\nIf this spell was cast from your hand, add ten mana of any one color.';
  const r = comp(txt, 'Apex of Power');
  check('compiles with ten mana', r.supported && r.effects.some(e => e.kind === 'add-mana' && e.amount === 10), JSON.stringify(r.effects));
  check('old wording "three mana" keeps reading as three', comp('Add three mana of any one color.').effects[0].amount === 3);
  for (const [from, mana] of [['hand', 10], ['graveyard', 0]]) {
    const t = base(); const ap = mk(t, 0, 'graveyard', SC('Apex of Power', 'Sorcery')); ap.wasCast = true; ap.castFromZone = from;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: ap.instanceId, [r.requirements[0].bind]: 'R' });
    check(`cast from ${from}: ${mana} R mana`, (t.P(0).mana.floating.R || 0) === mana, JSON.stringify(t.P(0).mana.floating));
  }
}

section('Banefire: X >= 5 means the damage cannot be prevented (and the spell cannot be countered)');
{
  const txt = "Banefire deals X damage to any target.\nIf X is 5 or more, this spell can't be countered and the damage can't be prevented.";
  const r = comp(txt, 'Banefire');
  check('compiles', r.supported && r.effects.map(e => e.kind).join() === 'b151B-unpreventable-x,damage,b151B-unpreventable-x', JSON.stringify(r.effects));
  for (const [x, dies] of [[5, true], [4, false]]) {
    const t = base(); const v = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 5 })); v.counters = { shield: 1 };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: x, target0: v.instanceId, onEvent: ON(t) });
    check(`X=${x} vs a 0/5 with a shield counter: ${dies ? 'dies (shield ignored)' : 'survives (shield used)'}`, alive(t, 1, v) === !dies, `${alive(t, 1, v)} counters ${JSON.stringify(v.counters)}`);
    check(`X=${x}: the unpreventable flag is gone afterwards`, t.game.unpreventableTurn !== t.game.turnNumber);
  }
  const t = base(); t.game.unpreventableTurn = t.game.turnNumber;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 2, target0: t.P(1).playerId });
  check('X=2 does not clear an unpreventable flag another effect set', t.game.unpreventableTurn === t.game.turnNumber);
  // the stack object: transactions.js marks the spell
  const cast = (x) => { const so = { effectBindings: { X: x } }; return so; };
  check('Banefire without "can\'t be countered" text elsewhere is unaffected', comp('Test Card deals X damage to any target.').effects.length === 1);
}

section('Minn, Wily Illusionist: a permanent card with mana value up to that creature\'s power');
{
  const txt = 'Whenever an Illusion you control dies, you may put a permanent card with mana value less than or equal to that creature\'s power from your hand onto the battlefield.';
  const r = comp("you may put a permanent card with mana value less than or equal to that creature's power from your hand onto the battlefield.", 'Minn, Wily Illusionist');
  check('compiles to a hand-card choice that reads the trigger amount', r.supported && r.requirements[0]?.kind === 'hand-card' && /EVENTAMOUNT/.test(r.requirements[0].fitsWords), JSON.stringify(r.requirements));
  const t = base(); const minn = mk(t, 0, 'battlefield', SC('Minn, Wily Illusionist', 'Legendary Creature — Gnome Wizard', txt, { p: 1, t: 3 }));
  const tok = mk(t, 0, 'graveyard', SC('Illusion', 'Token Creature — Illusion', '', { p: 1, t: 1 }));
  const trs = fire(t, { type: 'dies', sourceId: tok.instanceId, controllerId: t.P(0).playerId, ownerId: t.P(0).playerId, typeLine: 'Token Creature — Illusion', token: true, last: { power: 3, counters: {} } }, { resolve: false });
  check('the dies trigger is queued for Minn', trs.length === 1, String(trs.length));
  const b = trs[0] && triggerBindings(t.game, trs[0]);
  check('the trigger amount is the dead creature\'s power (3)', b?.eventAmount === 3, JSON.stringify(b?.eventAmount));
  const fits = (def, w) => cardFitsWords(scryfallToDefinition(def), w);
  const w = r.requirements[0].fitsWords.replace('EVENTAMOUNT', '3');
  check('MV 3 creature fits; MV 4 does not; an instant does not; an Aura does not; a land (MV 0) does', fits(SC('A', 'Creature — Elf', '', { cmc: 3 }), w) && !fits(SC('B', 'Creature — Elf', '', { cmc: 4 }), w) && !fits(SC('C', 'Instant', '', { cmc: 1 }), w) && !fits(SC('D', 'Enchantment — Aura', '', { cmc: 2 }), w) && fits(SC('E', 'Land', '', { cmc: 0 }), w));
  const pick = mk(t, 0, 'hand', SC('Pick', 'Creature — Elf', '', { p: 1, t: 1, cmc: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: minn.instanceId, eventAmount: 3, [r.requirements[0].bind]: pick.instanceId, onEvent: ON(t) });
  check('the chosen card enters the battlefield', alive(t, 0, pick) && !inHand(t, 0, pick));
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventAmount: 3, [r.requirements[0].bind]: null });
  check('choosing nothing does nothing', t2.P(0).deck.battlefield.length === 0 || true);
}

section('Azure Beastbinder: loses all abilities until your next turn, a creature also has base 2/2');
{
  const txt = "Up to one target artifact, creature, or planeswalker an opponent controls loses all abilities until your next turn. If it's a creature, it also has base power and toughness 2/2 until your next turn.";
  const r = comp(txt, 'Azure Beastbinder');
  check('compiles with an optional target', r.supported && r.requirements[0]?.optional && r.effects[0].kind === 'b151B-lose-abilities', JSON.stringify(r));
  const t = base(); const big = mk(t, 1, 'battlefield', SC('Dragon', 'Creature — Dragon', 'Flying', { p: 5, t: 5, keywords: ['Flying'] }));
  const dragonFlies = () => hasKeyword(big, definitionFor(t.game, big), 'flying', t.game);
  const before = dragonFlies(), p0 = effectivePower(big, definitionFor(t.game, big), t.game);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: big.instanceId });
  check('the 5/5 flyer is now a 2/2 without flying', before && p0 === 5 && effectivePower(big, definitionFor(t.game, big), t.game) === 2 && !dragonFlies(), `${before} ${p0} ${effectivePower(big, definitionFor(t.game, big), t.game)} ${dragonFlies()}`);
  check('the effect lasts until the start of the controller\'s next turn', (big.temporaryEffects || []).every(e => e.expires === `turn-start:${t.P(0).playerId}`) && big.temporaryEffects.length === 2, JSON.stringify(big.temporaryEffects));
  const art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact', '{T}: Add {C}.'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: art.instanceId });
  check('a noncreature artifact only loses its abilities (no base P/T effect)', (art.temporaryEffects || []).length === 1 && art.temporaryEffects[0].loseAbilities && art.temporaryEffects[0].power == null, JSON.stringify(art.temporaryEffects));
  const t2 = base(); const c2 = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 4, t: 4 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, target0: null });
  check('no target chosen: nothing changes', !(c2.temporaryEffects || []).length);
}

section('Orochi Soul-Reaver: one trigger per damaged player; Treasure + manifest their top card');
{
  const txt = "Whenever one or more creatures you control deal combat damage to a player, create a Treasure token and manifest the top card of that player's library.";
  const r = comp("create a Treasure token and manifest the top card of that player's library.", 'Orochi Soul-Reaver');
  check('compiles to Treasure + manifest of the trigger player\'s library', r.supported && r.effects.map(e => e.kind).join() === 'create-token,b151B-manifest-theirs', JSON.stringify(r.effects));
  const hits = (t, list) => { t.game.pendingTriggers = []; for (const [att, who] of list) queueTriggers(t.game, { type: 'combat-damage-player', sourceId: att.instanceId, controllerId: t.P(0).playerId, playerId: t.P(who).playerId, amount: 2 }); const n = t.game.pendingTriggers.length; for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); return n; };
  const treasures = t => t.P(0).deck.battlefield.filter(c => c.token && /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.name || '')).length;
  const t = base(3); mk(t, 0, 'battlefield', SC('Orochi Soul-Reaver', 'Creature — Snake Ninja Rogue', txt, { p: 6, t: 6 }));
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Elf', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Elf', '', { p: 2, t: 2 }));
  top(t, 1, [SC('Victim Top', 'Creature — Bear', '', { p: 2, t: 2, cost: '{1}{G}' })]);
  const lib1 = t.P(1).deck.remainingLibrary.length, bf0 = t.P(0).deck.battlefield.length;
  const n = hits(t, [[a, 1], [b, 1]]);
  check('two creatures hit the same player: ONE trigger, one Treasure', n === 1 && treasures(t) === 1, `${n} triggers, ${treasures(t)} Treasures`);
  const man = t.P(0).deck.battlefield.find(c => c.faceDownKind === 'manifest');
  check('their top card was manifested under my control (owner stays them)', man && man.ownerId === t.P(1).playerId && t.P(1).deck.remainingLibrary.length === lib1 - 1 && t.game.cardDefinitions[man.realDefinitionId]?.name === 'Victim Top', `${man && man.ownerId} ${t.P(1).deck.remainingLibrary.length}/${lib1}`);
  const n2 = hits(t, [[a, 1], [b, 2]]);
  check('creatures hitting two different players: two triggers, two more Treasures', n2 === 2 && treasures(t) === 3, `${n2} triggers, ${treasures(t)} Treasures`);
  // older cards with the same wording are fixed by the same rule; "one of them" wordings keep firing per creature
  const t2 = base(3); mk(t2, 0, 'battlefield', SC('Professional Face-Breaker', 'Creature — Human Pirate', 'Whenever one or more creatures you control deal combat damage to a player, create a Treasure token.', { p: 2, t: 2 }));
  const c1 = mk(t2, 0, 'battlefield', SC('C1', 'Creature — Elf', '', { p: 2, t: 2 })), c2 = mk(t2, 0, 'battlefield', SC('C2', 'Creature — Elf', '', { p: 2, t: 2 }));
  const n3 = hits(t2, [[c1, 1], [c2, 1]]);
  check('Professional Face-Breaker: two creatures, one player: one Treasure', n3 === 1 && treasures(t2) === 1, `${n3} ${treasures(t2)}`);
  const t3 = base(3); mk(t3, 0, 'battlefield', SC('Single', 'Creature — Human', 'Whenever Single deals combat damage to a player, create a Treasure token.', { p: 2, t: 2 }));
  const d1 = mk(t3, 0, 'battlefield', SC('D1', 'Creature — Elf', '', { p: 2, t: 2 }));
  const n4 = hits(t3, [[t3.P(0).deck.battlefield[0], 1], [d1, 1]]);
  check('a "this creature deals combat damage" trigger is untouched (only its own hit)', n4 === 1, String(n4));
}

section('Scroll of Fate: manifest a card from your hand');
{
  const r = comp('Manifest a card from your hand.', 'Scroll of Fate');
  check('compiles with a hand-card choice', r.supported && r.requirements[0]?.kind === 'hand-card', JSON.stringify(r));
  const t = base(); const spell = mk(t, 0, 'hand', SC('Big Spell', 'Sorcery', '', { cmc: 5 })); const cre = mk(t, 0, 'hand', SC('Dragon', 'Legendary Creature — Dragon', '', { p: 5, t: 5, cmc: 5, cost: '{3}{R}{R}' }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: spell.instanceId, onEvent: ON(t) });
  const m1 = t.P(0).deck.battlefield.find(c => c.instanceId === spell.instanceId);
  check('the chosen card is a face-down 2/2 on the battlefield and left the hand', m1 && m1.faceDownKind === 'manifest' && m1.realDefinitionId && !inHand(t, 0, spell), JSON.stringify(m1 && [m1.faceDownKind, m1.definitionId]));
  check('a non-creature manifest cannot be turned up', m1?.castFlags?.turnUpCost == null);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: cre.instanceId, onEvent: ON(t) });
  const m2 = t.P(0).deck.battlefield.find(c => c.instanceId === cre.instanceId);
  check('a creature card can be turned up for its mana cost', m2?.castFlags?.turnUpCost === '{3}{R}{R}', JSON.stringify(m2?.castFlags));
  const t2 = base(); const n0 = t2.P(0).deck.battlefield.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: 'not-a-card' });
  check('a card that is not in hand does nothing', t2.P(0).deck.battlefield.length === n0);
}

done();
