// Phase 14 batch 29 (agent B): popular by-hand cards (effects-b139B.js). Each wording is played through the real engine.   node tests/node/b189.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { triggerBindings } from '../../src/game/ops.js';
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

done();
