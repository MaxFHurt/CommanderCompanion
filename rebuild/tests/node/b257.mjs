// Phase 15 batch 52 (agent A): readers in effects-b162A.js. Each wording is played through the real engine and its outcome checked, with a negative case where it matters.   node tests/node/b257.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(52);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers, collectTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { castText } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b257-def-${++uid}`;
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
const go = (t, text, bindings = {}, name, who = 0) => { const r = comp(text, name); applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings }); return r; };
const def = (t, c) => withOverlay(c, t.game.cardDefinitions[c.definitionId]);
const pw = (t, c) => effectivePower(c, def(t, c), t.game), tf = (t, c) => effectiveToughness(c, def(t, c), t.game);
const bear = (t, i, name = 'Bear', x = {}) => mk(t, i, 'battlefield', SC(name, x.type || 'Creature — Bear', '', { p: 2, t: 2, ...x }));
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const auto = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x)));
const spellOk = a => !!(a.spell?.supported && a.spell.compiled?.supported && !(a.spell.compiled.unsupported || []).length);
const trigOk = a => (a.triggers || []).length > 0 && a.triggers.every(x => x.supported);
const why = a => JSON.stringify([a.spell?.reasons, a.unsupported, (a.triggers || []).map(x => x.unsupported), (a.statics || []).filter(x => !x.supported).map(x => x.text)]);

section('Sigardian Savior: "if you cast it, return up to two target creature cards with mana value 2 or less …"');
{
  const txt = 'If you cast it, return up to two target creature cards with mana value 2 or less from your graveyard to the battlefield.';
  const r = comp(txt);
  check('compiles with a mana-value-limited graveyard pick (max two, optional)', r.supported && r.requirements[0]?.kind === 'graveyard-multi' && r.requirements[0].max === 2 && r.requirements[0].min === 0, JSON.stringify(r));
  const fits = (ty, mv) => cardFitsWords({ typeLine: ty, manaValue: mv, cmc: mv, name: 'x' }, r.requirements[0].filter + ' ');
  check('the pick filter takes a 2-drop creature, not a 3-drop creature, not a 1-drop land', fits('Creature — Elf', 2) && !fits('Creature — Elf', 3) && !fits('Land', 1), r.requirements[0].filter);
  const run = cast => {
    const t = base(), sv = mk(t, 0, 'battlefield', SC('Sigardian Savior', 'Creature — Angel', '', { p: 4, t: 4 }));
    if (cast) sv.wasCast = true;
    const a = mk(t, 0, 'graveyard', SC('Two Drop', 'Creature — Elf', '', { p: 1, t: 1, mv: 2, cost: '{1}{G}' })), b = mk(t, 0, 'graveyard', SC('One Drop', 'Creature — Elf', '', { p: 1, t: 1, mv: 1, cost: '{G}' }));
    go(t, txt, { sourceId: sv.instanceId, graveMulti0: [a.instanceId, b.instanceId] }, 'Sigardian Savior');
    return [inZone(t, 0, 'battlefield', a), inZone(t, 0, 'battlefield', b)];
  };
  check('cast: both return', run(true).every(Boolean));
  check('not cast (reanimated): nothing returns', run(false).every(x => !x));
  const t2 = base(); const one = mk(t2, 0, 'graveyard', SC('Solo', 'Creature — Elf', '', { p: 1, t: 1, cost: '{G}' }));
  const hand = comp('Return up to two target creature cards with mana value 2 or less from your graveyard to your hand.');
  check('"to your hand" form reads too', hand.supported && hand.effects[0].kind === 'graveyard-to-hand-many', JSON.stringify(hand.effects));
  go(t2, 'Return up to two target creature cards with mana value 2 or less from your graveyard to your hand.', { graveMulti0: [one.instanceId] });
  check('"to your hand" form moves the card', inZone(t2, 0, 'hand', one));
  const a = auto('Sigardian Savior', 'Creature — Angel', 'Flying\nWhen this creature enters, if you cast it, return up to two target creature cards with mana value 2 or less from your graveyard to the battlefield.', { p: 4, t: 4 });
  check('the whole card is automatic', a.fullyAutomated, why(a));
}

section("Pulse of the Forge: returns to hand if the player (or the planeswalker's controller) has more life");
{
  const txt = 'Pulse of the Forge deals 4 damage to target player or planeswalker. Then if that player or that planeswalker\'s controller has more life than you, return Pulse of the Forge to its owner\'s hand.';
  const r = comp(txt, 'Pulse of the Forge');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const run = (myLife, theirLife, pwOf) => {
    const t = base(); t.P(0).life = myLife; t.P(1).life = theirLife;
    const spell = mk(t, 0, 'hand', SC('Pulse of the Forge', 'Instant', txt));
    let target = t.P(1).playerId;
    if (pwOf !== undefined) { const w = mk(t, pwOf, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test')); w.counters = { loyalty: 5 }; target = w.instanceId; }
    t.game.resolvingSpellId = spell.instanceId; t.game.spellToHand = null;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: spell.instanceId, target0: target });
    const out = { toHand: t.game.spellToHand === spell.instanceId, life: t.P(1).life };
    t.game.resolvingSpellId = null; return out;
  };
  check('opponent ends with more life than you: returns to hand', run(20, 40).toHand);
  check('opponent ends with less life than you: stays in the graveyard', !run(40, 30).toHand);
  check('exactly equal life after the damage: stays', !run(20, 24).toHand);
  check('the damage is dealt', run(20, 40).life === 36);
  check("an opponent's planeswalker with a richer controller: returns", run(20, 40, 1).toHand);
  check("an opponent's planeswalker with a poorer controller: stays", !run(40, 30, 1).toHand);
  const t = base(); t.P(0).life = 20; t.P(1).life = 5;
  const w = mk(t, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test')); w.counters = { loyalty: 3 };
  const spell = mk(t, 0, 'hand', SC('Pulse of the Forge', 'Instant', txt));
  t.game.resolvingSpellId = spell.instanceId; t.game.spellToHand = null;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: spell.instanceId, target0: t.P(1).playerId });
  check('player target is read before the damage (life 5 → 1 stays below 20)', t.game.spellToHand !== spell.instanceId);
  t.game.resolvingSpellId = null;
}

section('Bortuk Bonerattle: reanimate if its mana value is at most the number of basic land types, else to hand');
{
  const txt = 'If you cast it, choose target creature card in your graveyard. Return that card to the battlefield if its mana value is less than or equal to the number of basic land types among lands you control. Otherwise, put it into your hand.';
  const r = comp(txt, 'Bortuk Bonerattle');
  check('compiles with a graveyard target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-target', JSON.stringify(r));
  const run = (mv, cast = true, lands = ['Forest', 'Island']) => {
    const t = base(), b = mk(t, 0, 'battlefield', SC('Bortuk Bonerattle', 'Legendary Creature — Troll Shaman', '', { p: 4, t: 4 }));
    if (cast) b.wasCast = true;
    for (const l of lands) mk(t, 0, 'battlefield', SC(l, `Basic Land — ${l}`));
    const c = mk(t, 0, 'graveyard', SC('Dead', 'Creature — Elf', '', { p: 1, t: 1, mv }));
    go(t, txt, { sourceId: b.instanceId, grave0: c.instanceId }, 'Bortuk Bonerattle');
    return inZone(t, 0, 'battlefield', c) ? 'bf' : inZone(t, 0, 'hand', c) ? 'hand' : inZone(t, 0, 'graveyard', c) ? 'gy' : '?';
  };
  check('mana value 2 with two basic land types: battlefield', run(2) === 'bf', run(2));
  check('mana value 3 with two basic land types: hand', run(3) === 'hand', run(3));
  check('mana value 0 with no lands: battlefield (0 ≤ 0)', run(0, true, []) === 'bf');
  check('mana value 1 with no lands: hand', run(1, true, []) === 'hand');
  check('two Forests count as one basic land type', run(2, true, ['Forest', 'Forest']) === 'hand');
  check('not cast: nothing happens', run(1, false) === 'gy');
  const a = auto('Bortuk Bonerattle', 'Legendary Creature — Troll Shaman', 'Domain — When Bortuk Bonerattle enters, if you cast it, choose target creature card in your graveyard. Return that card to the battlefield if its mana value is less than or equal to the number of basic land types among lands you control. Otherwise, put it into your hand.', { p: 4, t: 4 });
  check('the whole card is automatic', a.fullyAutomated, why(a));
}

section("Sheoldred's Restoration: kicked you gain life, otherwise you lose that much");
{
  const o = "Kicker {2}{W}\nReturn target creature card from your graveyard to the battlefield. If this spell was kicked, you gain life equal to that card's mana value. Otherwise, you lose that much life.\nExile Sheoldred's Restoration.";
  for (const kicked of [false, true]) {
    const txt = castText(o, { kicked }).split('\n').filter(l => !/^Kicker/.test(l)).join(' ');
    const r = comp(txt, "Sheoldred's Restoration");
    check(`${kicked ? 'kicked' : 'unkicked'}: reads in full`, r.supported && !r.unsupported.length && r.effects.some(e => e.kind === 'life' && e.deltaSign === (kicked ? 1 : -1)), `${txt} => ${JSON.stringify(r.effects)}`);
    const t = base(); t.P(0).life = 20;
    const c = mk(t, 0, 'graveyard', SC('Big', 'Creature — Elf', '', { p: 3, t: 3, mv: 3 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, grave0: c.instanceId });
    check(`${kicked ? 'kicked: gain 3' : 'unkicked: lose 3'}`, t.P(0).life === (kicked ? 23 : 17) && inZone(t, 0, 'battlefield', c), `life ${t.P(0).life}`);
  }
}

section("Urza's Guilt: each player draws two, discards three, then loses 4 life");
{
  const txt = 'Each player draws two cards, then discards three cards, then loses 4 life.';
  const r = comp(txt, "Urza's Guilt");
  check('compiles with each-player life loss (not just you)', r.supported && r.effects.some(e => e.kind === 'life' && e.scope === 'each-player' && e.deltaSign === -1), JSON.stringify(r.effects));
  const t = base();
  const keep = [0, 1].map(i => mk(t, i, 'hand', SC(`Held${i}`, 'Sorcery')));
  const drawn = [0, 1].map(i => t.P(i).deck.remainingLibrary.slice(0, 2).map(c => c.instanceId));
  const l0 = t.P(0).life, l1 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, discardCards0: { [t.P(0).playerId]: [keep[0].instanceId, ...drawn[0]], [t.P(1).playerId]: [keep[1].instanceId, ...drawn[1]] } });
  check('both players have an empty hand (2 drawn + 1 held, 3 discarded)', t.P(0).deck.hand.length === 0 && t.P(1).deck.hand.length === 0 && t.P(0).deck.graveyard.length === 3 && t.P(1).deck.graveyard.length === 3, `${t.P(0).deck.hand.length}/${t.P(1).deck.hand.length}`);
  check('both players lose 4 life', t.P(0).life === l0 - 4 && t.P(1).life === l1 - 4, `${l0}->${t.P(0).life}, ${l1}->${t.P(1).life}`);
}

section('Hunted Nightmare: the opponent chooses the creature that gets the counter');
{
  const r = comp('Target opponent puts a deathtouch counter on a creature they control.');
  check('compiles: choose the opponent, then that opponent picks one of their creatures', r.supported && r.requirements[0].kind === 'player' && r.requirements[1].kind === 'card-selection' && r.requirements[1].playerBind === r.requirements[0].bind && r.requirements[1].filter === 'creature', JSON.stringify(r.requirements));
  const t = base(), mine = bear(t, 0, 'Mine'), a = bear(t, 1, 'A'), b = bear(t, 1, 'B');
  go(t, 'Target opponent puts a deathtouch counter on a creature they control.', { player0: t.P(1).playerId, cards1: [b.instanceId] });
  check('the chosen creature gets a deathtouch counter and has deathtouch', b.counters?.deathtouch === 1 && hasKeyword(b, def(t, b), 'deathtouch', t.game), JSON.stringify(b.counters));
  check('the other creatures are untouched', !a.counters?.deathtouch && !mine.counters?.deathtouch);
  const r2 = comp('Target opponent puts a +1/+1 counter on a creature they control.');
  check('also reads with a +1/+1 counter', r2.supported && r2.effects[0].counter === '+1/+1');
  const r3 = comp('Target opponent puts a +1/+1 counter on a creature you control.');
  check('"a creature you control" stays by hand', !r3.supported);
}

section('Spikeshell Harrier: bounce, then reduce the speed of an opponent who is ahead');
{
  const txt = "Return target creature or Vehicle an opponent controls to its owner's hand. If that opponent's speed is greater than each other player's speed, reduce that opponent's speed by 1. This effect can't reduce their speed below 1.";
  const r = comp(txt, 'Spikeshell Harrier');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const run = (mine, theirs) => {
    const t = base(); t.P(0).speed = mine; t.P(1).speed = theirs;
    const v = bear(t, 1, 'Vehicle target');
    go(t, txt, { target0: v.instanceId }, 'Spikeshell Harrier');
    return { sp: t.P(1).speed, my: t.P(0).speed, home: inZone(t, 1, 'hand', v) };
  };
  check('opponent at speed 3 vs your 1: bounced and reduced to 2', (x => x.home && x.sp === 2 && x.my === 1)(run(1, 3)));
  check('equal speeds: bounced, not reduced', (x => x.home && x.sp === 2)(run(2, 2)));
  check('you are ahead: bounced, not reduced', (x => x.home && x.sp === 1)(run(3, 1)));
  check('speed 1 against no speed: bounced, stays at 1', (x => x.home && x.sp === 1)(run(0, 1)));
  check('speed 4 vs 4: not reduced', (x => x.sp === 4)(run(4, 4)));
}

section('Celestial Regulator: tap it; with a counter on a creature you control it also stays tapped');
{
  const txt = "Choose target creature you don't control and tap it. If you control a creature with a counter on it, the chosen creature doesn't untap during its controller's next untap step.";
  const r = comp(txt, 'Celestial Regulator');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const run = counter => {
    const t = base(), me = bear(t, 0, 'Mine'); if (counter) me.counters = { '+1/+1': 1 };
    const v = bear(t, 1, 'Victim');
    go(t, txt, { sourceId: me.instanceId, target0: v.instanceId }, 'Celestial Regulator');
    return { tapped: !!v.tapped, stays: (v.temporaryEffects || []).some(e => e.kind === 'skip-next-untap') };
  };
  check('with a counter: tapped and stays tapped', (x => x.tapped && x.stays)(run(true)));
  check('without one: tapped only', (x => x.tapped && !x.stays)(run(false)));
}

section("Mordenkainen's Polymorph: a Dragon with base power and toughness 4/4 and flying until end of turn");
{
  const txt = 'Until end of turn, target creature becomes a Dragon with base power and toughness 4/4 and gains flying.';
  const r = comp(txt, "Mordenkainen's Polymorph");
  check('compiles', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r));
  const t = base(), e = bear(t, 0, 'Elf', { type: 'Creature — Elf Druid', p: 1, t: 1 });
  go(t, txt, { target0: e.instanceId }, "Mordenkainen's Polymorph");
  const o = def(t, e);
  check('4/4 flying Dragon, other creature types lost', pw(t, e) === 4 && tf(t, e) === 4 && hasKeyword(e, def(t, e), 'flying', t.game) && /Dragon/.test(o.typeLine) && !/Elf|Druid/.test(o.typeLine), o.typeLine);
  const r2 = comp('Until end of turn, target creature becomes a Dragon with base power and toughness 4/4 and gains frobnicate.');
  check('an unknown keyword stays by hand', !r2.supported);
}

section('Elvish Branchbender: a Forest becomes an X/X Treefolk creature, X = number of Elves you control');
{
  const txt = 'Until end of turn, target Forest becomes an X/X Treefolk creature in addition to its other types, where X is the number of Elves you control.';
  const r = comp(txt, 'Elvish Branchbender');
  check('compiles with a Forest target', r.supported && r.requirements[0]?.scope === 'target forest', JSON.stringify(r));
  const t = base(), eb = bear(t, 0, 'Elvish Branchbender', { type: 'Creature — Elf Druid' }); bear(t, 0, 'Other Elf', { type: 'Creature — Elf Warrior' }); bear(t, 0, 'Bear');
  bear(t, 1, 'Their Elf', { type: 'Creature — Elf' });
  const f = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  go(t, txt, { sourceId: eb.instanceId, target0: f.instanceId }, 'Elvish Branchbender');
  const o = def(t, f);
  check('2/2: X counts only the Elves you control (two), not theirs', pw(t, f) === 2 && tf(t, f) === 2 && /Creature/.test(o.typeLine) && /Treefolk/.test(o.typeLine) && /Land/.test(o.typeLine) && /Forest/.test(o.typeLine), `${pw(t, f)}/${tf(t, f)} ${o.typeLine}`);
}

section("Nissa's Judgment: Support 2, then every creature you control with a +1/+1 counter deals damage equal to its power");
{
  const txt = 'Support 2. Choose up to one target creature an opponent controls. Each creature you control with a +1/+1 counter on it deals damage equal to its power to that creature.';
  const r = comp(txt, "Nissa's Judgment");
  check('compiles', r.supported && !r.unsupported.length && r.requirements.length === 2, JSON.stringify(r));
  const setup = () => {
    const t = base(), a = bear(t, 0, 'A'), b = bear(t, 0, 'B'), plain = bear(t, 0, 'Plain', { p: 5, t: 5 }), victim = bear(t, 1, 'Victim', { p: 1, t: 9 });
    b.counters = { '+1/+1': 2 };   // already has counters: deals 4 (2/2 base + 2)
    return { t, a, b, plain, victim };
  };
  const { t, a, b, plain, victim } = setup();
  go(t, txt, { multi0: [a.instanceId], target0: victim.instanceId }, "Nissa's Judgment");
  check('A got its counter (3/3) and B deals 4, A deals 3: 7 damage in all; the plain 5/5 deals none', a.counters['+1/+1'] === 1 && Number(victim.damageMarked || 0) === 7, `damage ${victim.damageMarked}`);
  check('your own creatures are not damaged', !a.damageMarked && !b.damageMarked && !plain.damageMarked);
  const s2 = setup();
  go(s2.t, txt, { multi0: [s2.a.instanceId], target0: null }, "Nissa's Judgment");
  check('no target chosen: counter placed, no damage', s2.a.counters['+1/+1'] === 1 && !s2.victim.damageMarked);
  const old = comp('Each creature you control with a +1/+1 counter on it deals damage equal to its power to target creature you don\'t control.');
  check('(note) the old single-source reading of the same sentence is unchanged by this batch', old.effects.some(e => e.kind === 'set-x') || !old.supported, JSON.stringify(old.effects));
}

section('Worf, Intelligence Contractor: each opponent loses their pick (mana value 3 or less) until end of turn');
{
  const txt = 'For each opponent, gain control of up to one target creature that player controls with mana value 3 or less until end of turn. Untap those creatures. Until end of turn, they become Warriors in addition to their other types and gain haste.';
  const r = comp(txt, 'Worf, Intelligence Contractor');
  check('compiles with one pick per opponent limited to mana value 3 or less', r.supported && r.requirements[0]?.kind === 'per-opponent-up-to-one' && r.requirements[0].filter === 'creature|mv<=3', JSON.stringify(r));
  const t = base(), v = bear(t, 1, 'Victim', { type: 'Creature — Elf', mv: 2 }); v.tapped = true;
  go(t, txt, { perOpponentB162A: { [t.P(1).playerId]: v.instanceId } }, 'Worf, Intelligence Contractor');
  const o = def(t, v);
  check('you control it, it is untapped, a Warrior as well as an Elf, with haste', (v.controllerId === t.P(0).playerId) && !v.tapped && /Warrior/.test(o.typeLine) && /Elf/.test(o.typeLine) && hasKeyword(v, o, 'haste', t.game), `${v.controllerId} ${o.typeLine}`);
  const t2 = base(), mine = bear(t2, 0, 'Mine');
  go(t2, txt, { perOpponentB162A: { [t2.P(1).playerId]: 'none' } }, 'Worf, Intelligence Contractor');
  check('picking nothing does nothing', mine.controllerId === undefined || mine.controllerId === t2.P(0).playerId);
  const t3 = base(), own = bear(t3, 0, 'Own'); own.tapped = true;
  go(t3, txt, { perOpponentB162A: { [t3.P(1).playerId]: own.instanceId } }, 'Worf, Intelligence Contractor');
  check('one of your own creatures is never touched', own.tapped === true);
}

section('Laccolith Rig: the enchanted creature deals damage equal to its power, then assigns no combat damage');
{
  const txt = 'You may have it deal damage equal to its power to target creature. If you do, the first creature assigns no combat damage this turn.';
  const r = comp(txt, 'Laccolith Rig');
  check('compiles with a yes/no and a target creature', r.supported && !r.unsupported.length && r.requirements.length === 2 && r.requirements[0].kind === 'yes-no', JSON.stringify(r));
  check('another card with these words is not read', !comp(txt, 'Something Else').supported);
  const run = yes => {
    const t = base(), host = bear(t, 0, 'Host', { p: 3, t: 3 }), blk = bear(t, 1, 'Blocker', { p: 1, t: 5 }), aura = mk(t, 0, 'battlefield', SC('Laccolith Rig', 'Enchantment — Aura'));
    aura.attachedTo = host.instanceId;
    go(t, txt, { sourceId: aura.instanceId, eventCard: blk.instanceId, mayDoHave: yes, target0: blk.instanceId }, 'Laccolith Rig');
    return { dmg: Number(blk.damageMarked || 0), none: (host.temporaryEffects || []).some(e => e.kind === 'no-combat-damage'), blkNone: (blk.temporaryEffects || []).some(e => e.kind === 'no-combat-damage') };
  };
  check('yes: the ENCHANTED creature (power 3), not the blocker, deals the damage and then deals no combat damage', (x => x.dmg === 3 && x.none && !x.blkNone)(run(true)), JSON.stringify(run(true)));
  check('no: nothing happens', (x => x.dmg === 0 && !x.none)(run(false)));
  const t = base(), host = bear(t, 0, 'Host'), aura = mk(t, 0, 'battlefield', SC('Laccolith Rig', 'Enchantment — Aura', 'Enchant creature\nWhenever enchanted creature becomes blocked, you may have it deal damage equal to its power to target creature. If you do, the first creature assigns no combat damage this turn.'));
  aura.attachedTo = host.instanceId;
  const fired = collectTriggers(t.game, { type: 'blocks', sourceId: 'blocker-x', attackerId: host.instanceId, blockerId: 'blocker-x', controllerId: t.P(1).playerId }).some(x => x.sourceId === aura.instanceId);
  check('the Aura triggers when the enchanted creature becomes blocked', fired);
  const a = auto('Laccolith Rig', 'Enchantment — Aura', 'Enchant creature\nWhenever enchanted creature becomes blocked, you may have it deal damage equal to its power to target creature. If you do, the first creature assigns no combat damage this turn.', { cost: '{R}' });
  check('the trigger is automatic', trigOk(a), why(a));
}

section('Sundering Stroke: 7 damage divided, or 7 to each target if seven red mana was spent');
{
  const txt = 'Sundering Stroke deals 7 damage divided as you choose among one, two, or three targets. If at least seven red mana was spent to cast this spell, instead Sundering Stroke deals 7 damage to each of those permanents and/or players.';
  const r = comp(txt, 'Sundering Stroke');
  check('compiles with a multi-target and a division', r.supported && !r.unsupported.length && r.requirements.map(q => q.kind).join() === 'multi-target,distribute', JSON.stringify(r));
  const run = red => {
    const t = base(), a = bear(t, 1, 'A', { p: 1, t: 20 }), b = bear(t, 1, 'B', { p: 1, t: 20 }), sp = mk(t, 0, 'hand', SC('Sundering Stroke', 'Sorcery', txt));
    sp.colorCounts = { R: red };
    t.game.resolvingSpellId = sp.instanceId;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sp.instanceId, multi0: [a.instanceId, b.instanceId, t.P(1).playerId], divide1: { [a.instanceId]: 2, [b.instanceId]: 2, [t.P(1).playerId]: 3 } });
    t.game.resolvingSpellId = null;
    return [Number(a.damageMarked || 0), Number(b.damageMarked || 0), 40 - t.P(1).life];
  };
  check('seven red mana: 7 to each of the three', run(7).join() === '7,7,7', run(7).join());
  check('six red mana: the division as chosen', run(6).join() === '2,2,3', run(6).join());
  const a = auto('Sundering Stroke', 'Sorcery', txt, { cost: '{6}{R}' });
  check('the spell is automatic', spellOk(a), why(a));
}

section('Maelstrom Muse: the next instant or sorcery costs {X} less, X = its power as the ability resolves');
{
  const txt = "The next instant or sorcery spell you cast this turn costs {X} less to cast, where X is this creature's power as this ability resolves.";
  const r = comp(txt, 'Maelstrom Muse');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(), mu = bear(t, 0, 'Maelstrom Muse', { p: 3, t: 3 });
  mu.temporaryEffects = [{ kind: 'pt', power: 2, toughness: 0, expires: 'cleanup' }];   // pumped before it resolves: 5 power
  go(t, txt, { sourceId: mu.instanceId }, 'Maelstrom Muse');
  const perms = (t.P(0).temporaryPermissions || []).filter(x => x?.kind === 'b135C-next-less');
  check('the discount is its power now (5)', perms.length === 1 && perms[0].amount === 5, JSON.stringify(t.P(0).temporaryPermissions));
  const a = auto('Maelstrom Muse', 'Creature — Djinn Wizard', "Flying\nWhenever this creature attacks, the next instant or sorcery spell you cast this turn costs {X} less to cast, where X is this creature's power as this ability resolves.", { p: 3, t: 3 });
  check('the whole card is automatic', a.fullyAutomated, why(a));
}

done();
