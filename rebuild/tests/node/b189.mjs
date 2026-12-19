// Phase 14 batch 29 (agent B): popular by-hand cards (effects-b139B.js). Each wording is played through the real engine.   node tests/node/b189.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { modalSpellSpec } from '../../src/engine/abilities.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b189-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const hand = t => t.P(0).deck.hand.length;


const bf = (t, i) => t.P(i).deck.battlefield;
const cnt = (c, k) => Number(c.counters?.[k] || 0);

section('Captain Marvel: a +1/+1 counter and an indestructible counter on this creature');
{
  const r = comp('Put a +1/+1 counter and an indestructible counter on Captain Marvel.', "Captain Marvel, Earth's Protector");
  check('compiles', r.supported && r.effects.length === 2, JSON.stringify(r.unsupported));
  const t = base(), cm = mk(t, 0, 'battlefield', SC('Captain Marvel, Earth\'s Protector', 'Legendary Creature — Human Kree Hero', '', { p: 4, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: cm.instanceId });
  check('both counters land on her', cnt(cm, '+1/+1') === 1 && cnt(cm, 'indestructible') === 1, JSON.stringify(cm.counters));
  check('another creature\'s name is not accepted', !comp('Put a +1/+1 counter and an indestructible counter on Someone Else.', "Captain Marvel, Earth's Protector").supported);
}

section('Viv Vision: draw a card if her power is 4 or greater');
{
  const r = comp('Draw a card if her power is 4 or greater.', 'Viv Vision, Teen Synthezoid');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(), viv = mk(t, 0, 'battlefield', SC('Viv Vision, Teen Synthezoid', 'Legendary Artifact Creature — Robot Hero', '', { p: 3, t: 4 })), h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: viv.instanceId });
  check('power 3: no card', hand(t) === h0);
  viv.counters = { '+1/+1': 1 }; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: viv.instanceId });
  check('power 4: draws', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`);
  check('"her" in another card stays by hand', !comp('Draw a card if her power is 4 or greater.', 'Some Other Card').supported);
}

section('Dr. Beverly Crusher: "Dr. Crusher" short name');
{
  const r = comp('Put a +1/+1 counter on Dr. Crusher.', 'Dr. Beverly Crusher');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(), c = mk(t, 0, 'battlefield', SC('Dr. Beverly Crusher', 'Legendary Creature — Human Doctor', '', { p: 2, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId });
  check('a +1/+1 counter on her', cnt(c, '+1/+1') === 1);
}

section('Michelangelo: when he dies, return this card to your hand');
{
  const r = comp('Return this card to your hand.', 'Michelangelo, On the Scene');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(), m = mk(t, 0, 'graveyard', SC('Michelangelo, On the Scene', 'Legendary Creature — Mutant Ninja Turtle', '', { p: 0, t: 0 })), h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: m.instanceId });
  check('back in hand, gone from the graveyard', hand(t) === h0 + 1 && !t.P(0).deck.graveyard.some(c => c.instanceId === m.instanceId));
  check('other cards with that wording stay by hand', !comp('Return this card to your hand.', 'Some Other Card').supported);
}

section('Hulk: double the +1/+1 counters on each Gamma creature you control');
{
  const r = comp('Double the number of +1/+1 counters on each Gamma creature you control.', 'Hulk, Strongest There Is');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base();
  const g1 = mk(t, 0, 'battlefield', SC('Hulk', 'Legendary Creature — Gamma Berserker Hero', '', { p: 4, t: 4 })), g2 = mk(t, 0, 'battlefield', SC('She-Hulk', 'Creature — Gamma Human', '', { p: 2, t: 2 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), og = mk(t, 1, 'battlefield', SC('Abomination', 'Creature — Gamma Mutant', '', { p: 2, t: 2 }));
  const bare = mk(t, 0, 'battlefield', SC('Gamma Rookie', 'Creature — Gamma', '', { p: 1, t: 1 }));
  g1.counters = { '+1/+1': 1 }; g2.counters = { '+1/+1': 3 }; bear.counters = { '+1/+1': 2 }; og.counters = { '+1/+1': 2 };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g1.instanceId });
  check('my Gamma creatures double (1 -> 2, 3 -> 6)', cnt(g1, '+1/+1') === 2 && cnt(g2, '+1/+1') === 6, JSON.stringify([g1.counters, g2.counters]));
  check('a non-Gamma and an opponent\'s Gamma are left alone; no counters stays none', cnt(bear, '+1/+1') === 2 && cnt(og, '+1/+1') === 2 && cnt(bare, '+1/+1') === 0);
  check('a made-up type word stays by hand', !comp('Double the number of +1/+1 counters on each Zebra creature you control.', 'X').supported);
}

section('Goblin Plate Mail: amass, then attach this Equipment to the amassed Army');
{
  const r = comp('Amass Goblins 1, then attach this Equipment to the amassed Army.', 'Goblin Plate Mail');
  check('compiles', r.supported && r.effects.length === 2, JSON.stringify(r.unsupported));
  const t = base(), eq = mk(t, 0, 'battlefield', SC('Goblin Plate Mail', 'Artifact — Equipment'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: eq.instanceId });
  const army = bf(t, 0).find(c => /Army/.test(definitionFor(t.game, c)?.typeLine || ''));
  check('a new Army with a +1/+1 counter, and the Equipment is on it', !!army && cnt(army, '+1/+1') === 1 && eq.attachedTo === army.instanceId, JSON.stringify({ a: army?.instanceId, at: eq.attachedTo }));
  // with an Army already there: the counter goes on it and the Equipment attaches to it, not to another creature
  const t2 = base(), eq2 = mk(t2, 0, 'battlefield', SC('Goblin Plate Mail', 'Artifact — Equipment')), a2 = mk(t2, 0, 'battlefield', SC('Old Army', 'Creature — Army', '', { p: 1, t: 1 })), o2 = mk(t2, 0, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: eq2.instanceId });
  check('existing Army grows and gets the Equipment; the bystander does not', cnt(a2, '+1/+1') === 1 && eq2.attachedTo === a2.instanceId && bf(t2, 0).length === 3, JSON.stringify([a2.counters, eq2.attachedTo, a2.instanceId, bf(t2, 0).length]));
}

section('Infernal Genesis: that player mills a card, then makes X Minions (X = its mana value)');
{
  const r = comp("That player mills a card. Then they create X 1/1 black Minion creature tokens, where X is the milled card's mana value.", 'Infernal Genesis');
  check('compiles', r.supported && r.effects.length === 1, JSON.stringify(r.unsupported));
  const mv = (t, i, n) => { const c = mk(t, i, 'library', SC('Milled', n ? 'Creature — Bear' : 'Land')); const d = t.game.cardDefinitions[c.definitionId]; d.manaValue = n; d.cmc = n; const lib = t.P(i).deck.remainingLibrary; lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; };
  const t = base(), n0 = bf(t, 0).length; const c = mv(t, 1, 3);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t.P(1).playerId });
  const toks = bf(t, 1).filter(x => x.token);
  check('the opponent milled a mana value 3 card and got three Minions; I got none', t.P(1).deck.graveyard.some(x => x.instanceId === c.instanceId) && toks.length === 3 && bf(t, 0).length === n0, `${toks.length}`);
  const t2 = base(); mv(t2, 0, 0);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t2.P(0).playerId });
  check('a land (mana value 0): milled, no tokens', bf(t2, 0).filter(x => x.token).length === 0 && t2.P(0).deck.graveyard.length === 1);
  const t3 = base(); t3.P(1).deck.remainingLibrary.length = 0;
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t3.P(1).playerId });
  check('an empty library: nothing happens', bf(t3, 1).filter(x => x.token).length === 0);
}

section('Contested War Zone: that creature\'s controller gains control of this land');
{
  const r = comp("That creature's controller gains control of this land.", 'Contested War Zone');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(), land = mk(t, 0, 'battlefield', SC('Contested War Zone', 'Land')), att = mk(t, 1, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2 }));
  const b = triggerBindings(t.game, { sourceId: land.instanceId, event: { type: 'combat-damage-player', sourceId: att.instanceId, controllerId: t.P(1).playerId, playerId: t.P(0).playerId, amount: 2 } });
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('the attacker\'s controller (not the damaged player) now controls the land', bf(t, 1).some(c => c.instanceId === land.instanceId) && !bf(t, 0).some(c => c.instanceId === land.instanceId));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, sourceId: land.instanceId });
  check('already theirs: stays theirs, no error', bf(t, 1).filter(c => c.instanceId === land.instanceId).length === 1);
}

section('Act of Authority: exile target artifact or enchantment; if you do, its controller gains control of this');
{
  const r = comp('You may exile target artifact or enchantment. If you do, its controller gains control of this enchantment.', 'Act of Authority');
  check('compiles with the yes/no and the target', r.supported && r.requirements.length === 2, JSON.stringify(r.unsupported));
  const [yn, tg] = r.requirements;
  const t = base(), act = mk(t, 0, 'battlefield', SC('Act of Authority', 'Enchantment')), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: act.instanceId, [yn.bind]: false, [tg.bind]: rock.instanceId });
  check('declined: nothing is exiled and I keep it', bf(t, 1).some(c => c.instanceId === rock.instanceId) && bf(t, 0).some(c => c.instanceId === act.instanceId));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: act.instanceId, [yn.bind]: true, [tg.bind]: rock.instanceId });
  check('accepted: their artifact is exiled and they take Act of Authority', !bf(t, 1).some(c => c.instanceId === rock.instanceId) && bf(t, 1).some(c => c.instanceId === act.instanceId) && t.P(1).deck.exile.some(c => c.instanceId === rock.instanceId));
  const t2 = base(), act2 = mk(t2, 0, 'battlefield', SC('Act of Authority', 'Enchantment')), mine = mk(t2, 0, 'battlefield', SC('My Rock', 'Artifact'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: act2.instanceId, [yn.bind]: true, [tg.bind]: mine.instanceId });
  check('exiling my own permanent: I keep it', bf(t2, 0).some(c => c.instanceId === act2.instanceId));
}

section('Djinn of Infinite Deceits: exchange control of two target nonlegendary creatures');
{
  const r = comp('Exchange control of two target nonlegendary creatures.', 'Djinn of Infinite Deceits');
  check('compiles with one two-target pick', r.supported && r.requirements.length === 1 && r.requirements[0].min === 2 && r.requirements[0].max === 2, JSON.stringify(r.unsupported));
  const t = base(), a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Ogre', '', { p: 4, t: 4 })), c = mk(t, 1, 'battlefield', SC('Other', 'Creature — Elf', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  check('the two creatures swap controllers; a third is untouched', bf(t, 1).some(x => x.instanceId === a.instanceId) && bf(t, 0).some(x => x.instanceId === b.instanceId) && bf(t, 1).some(x => x.instanceId === c.instanceId) && a.controllerId === t.P(1).playerId && b.controllerId === t.P(0).playerId);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, c.instanceId] });
  check('two creatures under one player: nothing changes', bf(t, 1).some(x => x.instanceId === a.instanceId) && bf(t, 1).some(x => x.instanceId === c.instanceId));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, a.instanceId] });
  check('the same creature twice: nothing changes', bf(t, 1).some(x => x.instanceId === a.instanceId));
}

section('Break the Spell: draw if a permanent you controlled or a token was destroyed');
{
  const txt = 'Destroy target enchantment. If a permanent you controlled or a token was destroyed this way, draw a card.';
  const r = comp(txt, 'Break the Spell'), bind = r.requirements[0]?.bind;
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
  { const t = base(), e = mk(t, 1, 'battlefield', SC('Their Aura', 'Enchantment')), h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: e.instanceId });
    check('their enchantment: destroyed, no card', !bf(t, 1).some(x => x.instanceId === e.instanceId) && hand(t) === h0); }
  { const t = base(), e = mk(t, 0, 'battlefield', SC('My Aura', 'Enchantment')), h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: e.instanceId });
    check('my enchantment: destroyed, draw', !bf(t, 0).some(x => x.instanceId === e.instanceId) && hand(t) === h0 + 1); }
  { const t = base(), e = mk(t, 1, 'battlefield', SC('Their Token Aura', 'Enchantment')), h0 = hand(t); e.token = true; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: e.instanceId });
    check('their token: destroyed, draw', !bf(t, 1).some(x => x.instanceId === e.instanceId) && hand(t) === h0 + 1); }
  { const t = base(), e = mk(t, 0, 'battlefield', SC('Shielded', 'Enchantment')), h0 = hand(t); e.temporaryEffects = [{ kind: 'indestructible', expires: 'cleanup' }, { kind: 'keyword', keyword: 'Indestructible', enabled: true, expires: 'cleanup' }]; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: e.instanceId });
    check('mine but indestructible: not destroyed, no card', bf(t, 0).some(x => x.instanceId === e.instanceId) && hand(t) === h0); }
}

section('Buzzard-Wasp Colony: if the dead creature had counters, they all go on this creature');
{
  const r = comp('If it had counters on it, put its counters on this creature.', 'Buzzard-Wasp Colony');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(), w = mk(t, 0, 'battlefield', SC('Buzzard-Wasp Colony', 'Creature — Bird Insect', '', { p: 4, t: 4 }));
  const dead = mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const b = triggerBindings(t.game, { sourceId: w.instanceId, event: { type: 'zone-change', from: 'battlefield', to: 'graveyard', sourceId: dead.instanceId, controllerId: t.P(0).playerId, last: { counters: { '+1/+1': 2, flying: 1 } } } });
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('both kinds of counters moved over', cnt(w, '+1/+1') === 2 && cnt(w, 'flying') === 1, JSON.stringify(w.counters));
  const t2 = base(), w2 = mk(t2, 0, 'battlefield', SC('Buzzard-Wasp Colony', 'Creature — Bird Insect', '', { p: 4, t: 4 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: w2.instanceId, eventCounters: {} });
  check('a creature with no counters: nothing', Object.values(w2.counters || {}).every(n => !n));
}

section('Inscription of Insight / Ruin / Abundance: kicked, choose any number instead');
{
  const o = "Kicker {2}{U}{U}\nChoose one. If this spell was kicked, choose any number instead.\n• Return up to two target creatures to their owners' hands.\n• Scry 2, then draw two cards.\n• Target player creates an X/X blue Illusion creature token, where X is the number of cards in their hand.";
  const plain = modalSpellSpec({ name: 'Inscription of Insight', oracleText: castText(o), typeLine: 'Sorcery' }), kicked = modalSpellSpec({ name: 'Inscription of Insight', oracleText: castText(o, { kicked: true }), typeLine: 'Sorcery' });
  check('not kicked: choose exactly one of three modes', plain && plain.count === 1 && !plain.oneOrMore && plain.modes.length === 3, JSON.stringify(plain && { c: plain.count, o: plain.oneOrMore }));
  check('kicked: one or more of the three modes', kicked && kicked.oneOrMore && kicked.modes.length === 3);
  check('every mode compiles', kicked.compiledModes.every(x => x.supported));
  const t = base(), tok = kicked.compiledModes[2], h = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, tok.effects, { sourceId: null, [tok.requirements[0].bind]: t.P(0).playerId });
  const made = t.P(0).deck.battlefield.find(c => c.token);
  check('mode 3 makes an X/X token, X = my hand size', !!made && /Illusion/.test(definitionFor(t.game, made)?.typeLine || '') && Number(definitionFor(t.game, made)?.power) === h, `${h} ${made && JSON.stringify(definitionFor(t.game, made)?.power)}`);
}

section('Djinn of Infinite Deceits: the ability can\'t be activated during combat; Power-up once only');
{
  const t = base();
  const dj = mk(t, 0, 'battlefield', SC('Djinn of Infinite Deceits', 'Creature — Djinn', '{T}: Exchange control of two target nonlegendary creatures. You can\'t activate this ability during combat.', { p: 3, t: 4 }));
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Ogre', '', { p: 4, t: 4 }));
  const ab = parseActivatedAbilities(t.game.cardDefinitions[dj.definitionId])[0];
  const go = phase => { t.game.phase = phase; t.game.activePlayerId = t.P(0).playerId; dj.tapped = false; dj.summoningSick = false; dj.enteredTurn = 0; const r = t.ctl.dispatch({ type: 'activate', instanceId: dj.instanceId, abilityId: ab.id, choices: { [ab.effect ? 'multi0' : 'x']: [a.instanceId, b.instanceId] } }, t.as(0)); return r; };
  const r1 = go('declare-attackers');
  check('refused in the declare attackers step', !r1.ok && /combat/i.test(String(r1.error || '')), JSON.stringify(r1).slice(0, 200));
  const r2 = go('precombat-main');
  check('not refused in the main phase (any refusal is not about combat)', r2.ok || !/combat/i.test(String(r2.error || '')), JSON.stringify(r2).slice(0, 200));
}
{
  const t = base();
  const cm = mk(t, 0, 'battlefield', SC('Power Creature', 'Creature — Human', 'Power-up — {0}: Put a +1/+1 counter on this creature. (Activate each power-up ability only once.)', { p: 2, t: 2 }));
  const ab = parseActivatedAbilities(t.game.cardDefinitions[cm.definitionId])[0];
  const go = () => { t.game.phase = 'precombat-main'; t.game.activePlayerId = t.P(0).playerId; return t.ctl.dispatch({ type: 'activate', instanceId: cm.instanceId, abilityId: ab.id }, t.as(0)); };
  const a1 = go(), a2 = go();
  check('first activation works, the second is refused (once per object)', a1.ok && !a2.ok && /once/i.test(String(a2.error || '')), JSON.stringify([a1, a2]).slice(0, 300));
}

section('Avacyn, Guardian Angel: prevent damage to a target by sources of a chosen color');
{
  const r = comp('Prevent all damage that would be dealt to another target creature this turn by sources of the color of your choice.', 'Avacyn, Guardian Angel');
  check('compiles with a target and a color pick', r.supported && r.requirements.length === 2 && r.requirements[1].kind === 'color', JSON.stringify(r.unsupported));
  const t = base(), av = mk(t, 0, 'battlefield', SC('Avacyn, Guardian Angel', 'Creature — Angel', '', { p: 4, t: 4 })), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 6 }));
  const red = mk(t, 1, 'battlefield', SC('Red Source', 'Creature — Goblin', '', { p: 2, t: 2, colors: ['R'] })), green = mk(t, 1, 'battlefield', SC('Green Source', 'Creature — Elf', '', { p: 2, t: 2, colors: ['G'] })), grey = mk(t, 1, 'battlefield', SC('Grey Source', 'Artifact Creature — Golem', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: av.instanceId, [r.requirements[0].bind]: bear.instanceId, [r.requirements[1].bind]: 'R' });
  const hit = src => applyEffects(t.game, t.P(1).playerId, comp('Test Card deals 1 damage to target creature.').effects.map(e => ({ ...e, bind: 'tg' })), { sourceId: src.instanceId, tg: bear.instanceId });
  hit(red); check('red source: prevented', Number(bear.damageMarked || 0) === 0, String(bear.damageMarked));
  hit(green); check('green source: 1 damage goes through', Number(bear.damageMarked || 0) === 1);
  hit(grey); check('a colorless source is not red: damage goes through', Number(bear.damageMarked || 0) === 2);
  const other = mk(t, 0, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 6 }));
  applyEffects(t.game, t.P(1).playerId, comp('Test Card deals 1 damage to target creature.').effects.map(e => ({ ...e, bind: 'tg' })), { sourceId: red.instanceId, tg: other.instanceId });
  check('another creature is not covered', Number(other.damageMarked || 0) === 1);
  const rp = comp('Prevent all damage that would be dealt to target player or planeswalker this turn by sources of the color of your choice.', 'Avacyn, Guardian Angel');
  check('the player/planeswalker ability compiles', rp.supported && rp.requirements.length === 2, JSON.stringify(rp.unsupported));
  const me = t.P(0), life0 = me.life;
  applyEffects(t.game, me.playerId, rp.effects, { sourceId: av.instanceId, [rp.requirements[0].bind]: me.playerId, [rp.requirements[1].bind]: 'G' });
  applyEffects(t.game, t.P(1).playerId, comp('Test Card deals 3 damage to target player.').effects.map(e => ({ ...e, bind: 'tg' })), { sourceId: green.instanceId, tg: me.playerId });
  check('green damage to me is prevented', me.life === life0, `${life0} -> ${me.life}`);
  applyEffects(t.game, t.P(1).playerId, comp('Test Card deals 3 damage to target player.').effects.map(e => ({ ...e, bind: 'tg' })), { sourceId: red.instanceId, tg: me.playerId });
  check('red damage to me still hits', me.life === life0 - 3, `${life0} -> ${me.life}`);
}

section('Frodo, Determined Hero: attach target Equipment with mana value 2 or 3');
{
  const r = comp('You may attach target Equipment you control with mana value 2 or 3 to Frodo.', 'Frodo, Determined Hero');
  check('compiles (yes/no and a target)', r.supported && r.requirements.length === 2, JSON.stringify(r.unsupported));
  const [yn, tg] = r.requirements;
  const mkEq = (t, mv) => { const e = mk(t, 0, 'battlefield', SC(`Blade ${mv}`, 'Artifact — Equipment')); const d = t.game.cardDefinitions[e.definitionId]; d.manaValue = mv; d.cmc = mv; return e; };
  const t = base(), fr = mk(t, 0, 'battlefield', SC('Frodo, Determined Hero', 'Legendary Creature — Halfling Warrior', '', { p: 1, t: 3 }));
  const e2 = mkEq(t, 2), e3 = mkEq(t, 3), e1 = mkEq(t, 1), e4 = mkEq(t, 4);
  const go = (eq, yes = true) => applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: fr.instanceId, [yn.bind]: yes, [tg.bind]: eq.instanceId });
  go(e2, false); check('declined: not attached', !e2.attachedTo);
  go(e2); check('mana value 2: attached to Frodo', e2.attachedTo === fr.instanceId);
  go(e3); check('mana value 3: attached', e3.attachedTo === fr.instanceId);
  go(e1); check('mana value 1: nothing happens', !e1.attachedTo);
  go(e4); check('mana value 4: nothing happens', !e4.attachedTo);
  check('the target scope the game asks with is "3 or less"', /mana value 3 or less/.test(tg.scope));
}

section('Saw: sacrifice a permanent other than that creature or this Equipment; if you do, draw');
{
  const r = comp('You may sacrifice a permanent other than that creature or this Equipment. If you do, draw a card.', 'Saw');
  check('compiles (yes/no and a pick)', r.supported && r.requirements.length === 2, JSON.stringify(r.unsupported));
  const [yn, pick] = r.requirements;
  const setup = () => { const t = base(); const saw = mk(t, 0, 'battlefield', SC('Saw', 'Artifact — Equipment')), att = mk(t, 0, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2 })), food = mk(t, 0, 'battlefield', SC('Food', 'Artifact — Food')); return { t, saw, att, food }; };
  const go = (x, id, yes = true) => applyEffects(x.t.game, x.t.P(0).playerId, r.effects, { sourceId: x.saw.instanceId, eventCard: x.att.instanceId, [yn.bind]: yes, [pick.bind]: id ? [id] : [] });
  { const x = setup(), h0 = hand(x.t); go(x, x.food.instanceId); check('sacrifice the Food: gone, draw a card', !bf(x.t, 0).some(c => c.instanceId === x.food.instanceId) && hand(x.t) === h0 + 1); }
  { const x = setup(), h0 = hand(x.t); go(x, x.att.instanceId); check('the equipped creature is refused: nothing happens, no draw', bf(x.t, 0).some(c => c.instanceId === x.att.instanceId) && hand(x.t) === h0); }
  { const x = setup(), h0 = hand(x.t); go(x, x.saw.instanceId); check('the Equipment itself is refused', bf(x.t, 0).some(c => c.instanceId === x.saw.instanceId) && hand(x.t) === h0); }
  { const x = setup(), h0 = hand(x.t); go(x, x.food.instanceId, false); check('declined: nothing', bf(x.t, 0).some(c => c.instanceId === x.food.instanceId) && hand(x.t) === h0); }
}

section('Memorial Vault: exile the top X cards, X = one plus the sacrificed artifact\'s mana value');
{
  const r = comp('Exile the top X cards of your library, where X is one plus the mana value of the sacrificed artifact. You may play those cards this turn.', 'Memorial Vault');
  check('compiles', r.supported && r.effects.length === 1, JSON.stringify(r.unsupported));
  const play = (mv) => { const t = base(); const lib0 = t.P(0).deck.remainingLibrary.length, ex0 = t.P(0).deck.exile.length; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, sacrificedManaValue: mv }); return { n: t.P(0).deck.exile.length - ex0, used: lib0 - t.P(0).deck.remainingLibrary.length, perm: t.P(0).deck.exile.filter(c => c.playPermission).length }; };
  const a = play(3), b = play(0);
  check('mana value 3: four cards exiled, all playable this turn', a.n === 4 && a.used === 4 && a.perm === 4, JSON.stringify(a));
  check('a token (mana value 0): one card', b.n === 1 && b.perm === 1, JSON.stringify(b));
}

done();
