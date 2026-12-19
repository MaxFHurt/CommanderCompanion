// Phase 14 batch 34 (agent B): popular by-hand cards (effects-b144B.js). Each wording is played through the real engine, with a negative case where it matters.
//   node tests/node/b204.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, cardMatchesFilter } from '../../src/engine/effects.js';
import { collectTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { castOptions } from '../../src/game/casting.js';
import { castLockB144B } from '../../src/engine/effects-b144B.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b204-def-${++uid}`;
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
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const inZone = (t, i, zone, c) => (t.P(i).deck[zone] || []).some(x => x.instanceId === c.instanceId);
const dmg = c => Number(c.damageMarked || 0);

section('Defiler of Souls: a monocolored creature of their choice');
{
  const txt = 'that player sacrifices a monocolored creature of their choice.';
  const r = comp(txt, 'Defiler of Souls');
  check('compiles', r.supported && r.effects.length === 1 && r.requirements.length === 1, JSON.stringify(r));
  const t = base();
  const mono = mk(t, 1, 'battlefield', SC('Red Bear', 'Creature — Bear', '', { colors: ['R'], p: 2, t: 2 }));
  const multi = mk(t, 1, 'battlefield', SC('Gold Bear', 'Creature — Bear', '', { colors: ['R', 'G'], p: 2, t: 2 }));
  const none = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 2, t: 2 }));
  check('filter: mono yes, multicolored no, colorless no', cardMatchesFilter(t.game, mono, 'creature|b144B-mono') && !cardMatchesFilter(t.game, multi, 'creature|b144B-mono') && !cardMatchesFilter(t.game, none, 'creature|b144B-mono'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t.P(1).playerId, [r.requirements[0].bind]: [mono.instanceId] });
  check('the monocolored creature is sacrificed (that player\'s), the others stay', inZone(t, 1, 'graveyard', mono) && inZone(t, 1, 'battlefield', multi) && inZone(t, 1, 'battlefield', none));
  const t2 = base();
  const m2 = mk(t2, 1, 'battlefield', SC('Gold Bear', 'Creature — Bear', '', { colors: ['R', 'G'], p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t2.P(1).playerId, [r.requirements[0].bind]: [] });
  check('only a multicolored creature: nothing is sacrificed', inZone(t2, 1, 'battlefield', m2));
}

section('Firespout: damage by the colours spent');
{
  const txt = 'Firespout deals 3 damage to each creature without flying if {R} was spent to cast this spell and 3 damage to each creature with flying if {G} was spent to cast this spell.';
  const r = comp(txt, 'Firespout');
  check('compiles', r.supported && r.effects.length === 4, JSON.stringify(r.effects));
  const play = spent => {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Firespout', 'Sorcery')); src.colorsSpent = spent;
    const ground = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 5 }));
    const bird = mk(t, 1, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: 2, t: 5, keywords: ['Flying'] }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
    return [dmg(ground), dmg(bird)];
  };
  check('{R} only: the ground creature takes 3, the flier none', play(['R']).join() === '3,0', play(['R']).join());
  check('{G} only: the flier takes 3, the ground creature none', play(['G']).join() === '0,3', play(['G']).join());
  check('{R}{G}: both', play(['R', 'G']).join() === '3,3');
}

section('Moonhold: lands and creature spells by the colours spent');
{
  const txt = "Target player can't play lands this turn if {R} was spent to cast this spell and can't cast creature spells this turn if {W} was spent to cast this spell.";
  const r = comp(txt, 'Moonhold');
  check('compiles', r.supported && r.effects.length === 4 && r.requirements.length === 1, JSON.stringify(r));
  const play = spent => {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Moonhold', 'Instant')); src.colorsSpent = spent;
    const bear = mk(t, 1, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    const bolt = mk(t, 1, 'hand', SC('Bolt', 'Instant')); def(t, bear).manaCost = '{G}';
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
    return { noLand: t.P(1).noLandPlayTurn === t.game.turnNumber, bear: castLockB144B(t.game, t.P(1), def(t, bear)), bolt: castLockB144B(t.game, t.P(1), def(t, bolt)), mine: castLockB144B(t.game, t.P(0), def(t, bear)), t, card: bear };
  };
  const a = play(["R"]); check('{R}: no lands, creature spells still allowed', a.noLand && !a.bear);
  const b = play(['W']); check('{W}: no creature spells, lands still allowed', !b.noLand && !!b.bear && !b.bolt && !b.mine, JSON.stringify([b.noLand, b.bear, b.bolt]));
  const c = play(['R', 'W']); check('{R}{W}: both', c.noLand && !!c.bear);
  b.t.game.activePlayerId = b.t.P(1).playerId; b.t.game.phase = 'precombat-main';
  const m = castOptions(b.t.game, b.t.P(1), b.card, def(b.t, b.card)).find(x => x.id === 'normal');
  check('castOptions: the creature spell is not legal while locked', !!m && !m.legal && /stops you casting/.test((m.reasons || []).join(' ')), JSON.stringify(m?.reasons));
  b.t.game.turnNumber += 1;
  check('the lock ends with the turn', !castLockB144B(b.t.game, b.t.P(1), def(b.t, b.card)));
}

section("Sphinx's Decree: instants and sorceries during their next turn");
{
  const r = comp("Each opponent can't cast instant or sorcery spells during that player's next turn.", "Sphinx's Decree");
  check('compiles', r.supported && r.effects.length === 1);
  const t = base(); const g = t.game; const me = t.P(0), foe = t.P(1);
  g.activePlayerId = me.playerId;
  const bolt = mk(t, 1, 'hand', SC('Bolt', 'Instant')), bear = mk(t, 1, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(g, me.playerId, r.effects, { sourceId: null });
  check('this turn (mine): the opponent is not locked yet', !castLockB144B(g, foe, def(t, bolt)));
  g.turnNumber += 1; g.activePlayerId = foe.playerId;
  check('their next turn: instants are locked', !!castLockB144B(g, foe, def(t, bolt)));
  check('their next turn: creature spells are fine', !castLockB144B(g, foe, def(t, bear)));
  check('it never locks me', !castLockB144B(g, me, def(t, bolt)));
  g.turnNumber += 1; g.activePlayerId = me.playerId;
  check('on my turn again: not locked (only their turn)', !castLockB144B(g, foe, def(t, bolt)));
  g.turnNumber += 1; g.activePlayerId = foe.playerId;
  check('their turn after that: not locked any more', !castLockB144B(g, foe, def(t, bolt)));
}

section('Hubris: the creature and every Aura on it');
{
  const r = comp("Return target creature and all Auras attached to it to their owners' hands.", 'Hubris');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base();
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const a1 = mk(t, 1, 'battlefield', SC('Aura One', 'Enchantment — Aura')), a2 = mk(t, 0, 'battlefield', SC('Aura Two', 'Enchantment — Aura'));
  const eq = mk(t, 1, 'battlefield', SC('Sword', 'Artifact — Equipment')), other = mk(t, 1, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 2, t: 2 }));
  const a3 = mk(t, 1, 'battlefield', SC('Aura Three', 'Enchantment — Aura'));
  a1.attachedTo = bear.instanceId; a2.attachedTo = bear.instanceId; eq.attachedTo = bear.instanceId; a3.attachedTo = other.instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: bear.instanceId });
  check('the creature is back in its owner\'s hand', inZone(t, 1, 'hand', bear));
  check('both Auras (either controller) are back in their owners\' hands', inZone(t, 1, 'hand', a1) && inZone(t, 0, 'hand', a2));
  check('the Equipment stays, and an Aura on another creature stays', inZone(t, 1, 'battlefield', eq) && inZone(t, 1, 'battlefield', a3));
}

section('Bind the Monster: tap it, it deals damage to you equal to its power');
{
  const r = comp('Tap enchanted creature. It deals damage to you equal to its power.', 'Bind the Monster');
  check('compiles', r.supported && r.effects.length === 2, JSON.stringify(r));
  const t = base();
  const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 4, t: 4 }));
  const aura = mk(t, 0, 'battlefield', SC('Bind the Monster', 'Enchantment — Aura')); aura.attachedTo = big.instanceId;
  const life0 = t.P(0).life, foe0 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: aura.instanceId });
  check('the creature is tapped', !!big.tapped);
  check('its controller\'s opponent (the Aura\'s controller) takes 4, the creature\'s controller takes none', t.P(0).life === life0 - 4 && t.P(1).life === foe0, `${life0} -> ${t.P(0).life}; ${foe0} -> ${t.P(1).life}`);
  const t2 = base(); const z = mk(t2, 1, 'battlefield', SC('Zero', 'Creature — Wall', '', { p: 0, t: 4 })); const a2 = mk(t2, 0, 'battlefield', SC('Bind the Monster', 'Enchantment — Aura')); a2.attachedTo = z.instanceId;
  const l2 = t2.P(0).life; applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: a2.instanceId });
  check('0 power: no damage', t2.P(0).life === l2);
}

section('Cerebral Eruption: the revealed card\'s mana value');
{
  const txt = "Target opponent reveals the top card of their library. Cerebral Eruption deals damage equal to the revealed card's mana value to that player and each creature that player controls. If a land card is revealed this way, return Cerebral Eruption to its owner's hand.";
  const r = comp(txt, 'Cerebral Eruption');
  check('compiles', r.supported && r.effects.length === 1 && r.requirements.length === 1, JSON.stringify(r));
  const play = (type, cmc) => {
    const t = base(); const spell = mk(t, 0, 'battlefield', SC('Cerebral Eruption', 'Sorcery'));
    const top = mk(t, 1, 'library', SC('Top', type, '', { cmc })); const lib = t.P(1).deck.remainingLibrary; lib.splice(lib.indexOf(top), 1); lib.unshift(top);
    const theirs = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 9 })), mine = mk(t, 0, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 2, t: 9 }));
    const life = t.P(1).life; t.game.resolvingSpellId = spell.instanceId;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: spell.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
    return { life: life - t.P(1).life, theirs: dmg(theirs), mine: dmg(mine), toHand: t.game.spellToHand === spell.instanceId };
  };
  const a = play('Creature — Bear', 3);
  check('mana value 3: the player and their creatures take 3, mine none, the spell stays gone', a.life === 3 && a.theirs === 3 && a.mine === 0 && !a.toHand, JSON.stringify(a));
  const b = play('Basic Land — Forest', 0);
  check('a land: no damage and the spell returns to hand', b.life === 0 && b.theirs === 0 && b.toHand, JSON.stringify(b));
}

section('Blow Your House Down: Walls among the targets are destroyed');
{
  const r = comp("Up to three target creatures can't block this turn. Destroy any of them that are Walls.", 'Blow Your House Down');
  check('compiles', r.supported && r.effects.length === 2, JSON.stringify(r));
  const t = base();
  const wall = mk(t, 1, 'battlefield', SC('Brick Wall', 'Creature — Wall', '', { p: 0, t: 4 })), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), wall2 = mk(t, 1, 'battlefield', SC('Other Wall', 'Creature — Wall', '', { p: 0, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [wall.instanceId, bear.instanceId] });
  check('the targeted Wall is destroyed', inZone(t, 1, 'graveyard', wall));
  check('the targeted non-Wall lives (and can\'t block); an untargeted Wall lives', inZone(t, 1, 'battlefield', bear) && inZone(t, 1, 'battlefield', wall2) && (bear.temporaryEffects || []).length > 0);
}

section("Imaginary Threats: they attack if able, and don't untap");
{
  const r = comp("Creatures target opponent controls attack this turn if able. During that player's next untap step, creatures they control don't untap.", 'Imaginary Threats');
  check('compiles', r.supported && r.effects.length === 2 && r.requirements.length === 1, JSON.stringify(r));
  const t = base();
  const theirs = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), mine = mk(t, 0, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('their creature must attack, mine does not', (theirs.temporaryEffects || []).some(e => e.restriction === 'must-attack') && !(mine.temporaryEffects || []).some(e => e.restriction === 'must-attack'));
  check('their next untap step skips creatures only (mine: nothing)', (t.P(1).skipNextUntap || []).includes('creature') && !(t.P(0).skipNextUntap || []).length);
}

section("Roving Keep: pump, trample and 'attack as though it didn't have defender'");
{
  const r = comp("This creature gets +2/+0 and gains trample until end of turn. It can attack this turn as though it didn't have defender.", 'Roving Keep');
  check('compiles', r.supported && r.effects.length === 3, JSON.stringify(r));
  const t = base();
  const keep = mk(t, 0, 'battlefield', SC('Roving Keep', 'Artifact Creature — Wall', 'Defender', { p: 3, t: 6, keywords: ['Defender'] }));
  check('before: defender', hasKeyword(keep, def(t, keep), 'defender'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: keep.instanceId });
  check('after: 5 power, trample, no defender', effectivePower(keep, def(t, keep), t.game) === 5 && hasKeyword(keep, def(t, keep), 'trample') && !hasKeyword(keep, def(t, keep), 'defender'));
}

section('Gastal Blockbuster: sacrifice a creature or Vehicle, then destroy an artifact');
{
  const r = comp('You may sacrifice a creature or Vehicle. When you do, destroy target artifact an opponent controls.', 'Gastal Blockbuster');
  check('compiles', r.supported && r.requirements.length === 3, JSON.stringify(r));
  const [yn, sel, tg] = r.requirements.map(q => q.bind);
  const play = (answer, pick) => {
    const t = base();
    const veh = mk(t, 0, 'battlefield', SC('Cart', 'Artifact — Vehicle', '', { p: 3, t: 3 })), relic = mk(t, 1, 'battlefield', SC('Relic', 'Artifact'));
    const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [yn]: answer, [sel]: pick === 'veh' ? [veh.instanceId] : [bear.instanceId], [tg]: relic.instanceId });
    return { veh: inZone(t, 0, 'graveyard', veh), bear: inZone(t, 0, 'graveyard', bear), relic: inZone(t, 1, 'graveyard', relic) };
  };
  const a = play(true, 'veh'); check('sacrificing a Vehicle destroys the artifact', a.veh && a.relic, JSON.stringify(a));
  const b = play(true, 'bear'); check('sacrificing a creature works too', b.bear && b.relic, JSON.stringify(b));
  const c = play(false, 'veh'); check('declining: nothing is sacrificed and the artifact stays', !c.veh && !c.bear && !c.relic, JSON.stringify(c));
}

section('Falcon, Winged Wonder: the Redwing token');
{
  const r = comp('Create Redwing, a legendary 1/1 blue Bird Scout creature token with flying and "Whenever Redwing attacks, surveil 1."', 'Falcon, Winged Wonder');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].name === 'Redwing', JSON.stringify(r));
  const t = base(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const tok = t.P(0).deck.battlefield.find(c => c.token && /Redwing/.test(def(t, c)?.name || ''));
  check('a legendary 1/1 blue flying Bird Scout named Redwing', !!tok && /Legendary/.test(def(t, tok).typeLine) && /Bird Scout/.test(def(t, tok).typeLine) && hasKeyword(tok, def(t, tok), 'flying') && (def(t, tok).colors || []).join() === 'U');
  const trg = tok ? collectTriggers(t.game, { type: 'attacks', sourceId: tok.instanceId, controllerId: t.P(0).playerId }) : [];
  check('it surveils 1 when it attacks', trg.some(x => x.sourceId === tok.instanceId && /surveil/i.test(JSON.stringify(x.compiled?.effects || x.effects || []))), JSON.stringify(trg.map(x => x.sourceName)));
}

section('Slab Hammer: the equipped creature that attacked gets +2/+2');
{
  const t = base();
  const hammer = mk(t, 0, 'battlefield', SC('Slab Hammer', 'Artifact — Equipment', 'Whenever equipped creature attacks, you may return a land you control to its owner\'s hand. If you do, the creature gets +2/+2 until end of turn.\nEquip {2}'));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); hammer.attachedTo = bear.instanceId;
  const trg = collectTriggers(t.game, { type: 'attacks', sourceId: bear.instanceId, controllerId: t.P(0).playerId }).find(x => x.sourceId === hammer.instanceId);
  check('the trigger fires and is automatic', !!trg && trg.compiled?.supported !== false && !(trg.compiled?.unsupported || []).length, JSON.stringify(trg?.compiled));
  const eff = trg?.compiled?.effects || [], rq = trg?.compiled?.requirements || [];
  const land = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  const bnd = triggerBindings(t.game, { sourceId: hammer.instanceId, event: { type: 'attacks', sourceId: bear.instanceId, controllerId: t.P(0).playerId } });
  check('"the creature" is the attacker (eventCard)', bnd.eventCard === bear.instanceId, JSON.stringify(bnd));
  const yn = rq.find(q => q.kind === 'yes-no')?.bind, pick = rq.find(q => q.kind === 'choose-permanent')?.bind;
  applyEffects(t.game, t.P(0).playerId, eff, { ...bnd, sourceId: hammer.instanceId, [yn]: true, [pick]: land.instanceId });
  check('yes: the land returns and the attacker gets +2/+2', inZone(t, 0, 'hand', land) && effectivePower(bear, def(t, bear), t.game) === 4);
  const bear2 = mk(t, 0, 'battlefield', SC('Bear Two', 'Creature — Bear', '', { p: 2, t: 2 })), land2 = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  applyEffects(t.game, t.P(0).playerId, eff, { ...bnd, eventCard: bear2.instanceId, sourceId: hammer.instanceId, [yn]: false, [pick]: land2.instanceId });
  check('no: nothing happens', inZone(t, 0, 'battlefield', land2) && effectivePower(bear2, def(t, bear2), t.game) === 2);
  const other = comp("You may return a land you control to its owner's hand. If you do, the creature gets +2/+2 until end of turn.", 'Some Other Card');
  check('another card with the same words is left by hand ("the creature" could be anything)', !other.supported);
}

section('The Fall of Kroog: land, player damage and their creatures');
{
  const txt = 'Choose target opponent. Destroy target land that player controls. The Fall of Kroog deals 3 damage to that player and 1 damage to each creature they control.';
  const r = comp(txt, 'The Fall of Kroog');
  check('compiles', r.supported && r.requirements.length === 2, JSON.stringify(r));
  const t = base();
  const land = mk(t, 1, 'battlefield', SC('Their Forest', 'Basic Land — Forest')), mine = mk(t, 0, 'battlefield', SC('My Wolf', 'Creature — Wolf', '', { p: 2, t: 5 })), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 5 }));
  const life = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId, [r.requirements[1].bind]: land.instanceId });
  check('their land is destroyed', inZone(t, 1, 'graveyard', land));
  check('3 to that player, 1 to each of their creatures, mine untouched', t.P(1).life === life - 3 && dmg(bear) === 1 && dmg(mine) === 0, `${life} -> ${t.P(1).life}; ${dmg(bear)} ${dmg(mine)}`);
}

section('Ashen-Skin Zubera: one discard for each Zubera that died this turn');
{
  const r = comp('Target opponent discards a card for each Zubera that died this turn.', 'Ashen-Skin Zubera');
  check('compiles', r.supported && r.requirements.length === 2, JSON.stringify(r));
  const play = n => {
    const t = base();
    for (let i = 0; i < n; i++) t.game.turnTally = { ...(t.game.turnTally || {}), turn: t.game.turnNumber, died: [...(t.game.turnTally?.turn === t.game.turnNumber ? t.game.turnTally.died : []), { typeLine: 'Creature — Zubera Spirit', controllerId: t.P(0).playerId, ownerId: t.P(0).playerId, token: false }] };
    t.game.turnTally.died.push({ typeLine: 'Creature — Bear', controllerId: t.P(0).playerId, ownerId: t.P(0).playerId, token: false });
    const hand = [1, 2, 3, 4].map(i => mk(t, 1, 'hand', SC('Card ' + i, 'Sorcery')));
    const h0 = t.P(1).deck.hand.length;
    const pr = r.requirements.find(q => q.kind === 'player').bind, dc = r.requirements.find(q => q.kind === 'discard-cards').bind;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [pr]: t.P(1).playerId, [dc]: hand.slice(0, n).map(c => c.instanceId) });
    return h0 - t.P(1).deck.hand.length;
  };
  check('two Zubera (and a Bear) died: discards two', play(2) === 2, String(play(2)));
  check('one Zubera: discards one', play(1) === 1);
}

section('Riding the Dilu Horse: +2/+2 and horsemanship, with no end');
{
  const r = comp('Target creature gets +2/+2 and gains horsemanship.', 'Riding the Dilu Horse');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: bear.instanceId });
  check('4 power and horsemanship', effectivePower(bear, def(t, bear), t.game) === 4 && hasKeyword(bear, def(t, bear), 'horsemanship'));
  bear.temporaryEffects = (bear.temporaryEffects || []).filter(e => e?.expires !== 'cleanup');   // what the cleanup step removes (phase.js)
  check('it survives the cleanup step', effectivePower(bear, def(t, bear), t.game) === 4 && hasKeyword(bear, def(t, bear), 'horsemanship'));
  check('"until end of turn" wording is untouched (still the usual reader)', comp('Target creature gets +2/+2 and gains horsemanship until end of turn.').effects.every(e => e.expires === 'cleanup'));
}

section('Aggravate: 1 damage to each creature of a player, and those that were dealt damage must attack');
{
  const r = comp('Aggravate deals 1 damage to each creature target player controls. Each creature dealt damage this way attacks this turn if able.', 'Aggravate');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base();
  const a = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 3 })), b = mk(t, 1, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 2, t: 3 })), mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const must = c => (c.temporaryEffects || []).some(e => e.restriction === 'must-attack');
  check('each of their creatures is dealt 1 and must attack', dmg(a) === 1 && dmg(b) === 1 && must(a) && must(b));
  check('mine is untouched', dmg(mine) === 0 && !must(mine));
  const t2 = base(); const dead = mk(t2, 1, 'battlefield', SC('Chick', 'Creature — Bird', '', { p: 1, t: 1 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(1).playerId });
  check('a creature that dies from it is gone (no restriction left over)', inZone(t2, 1, 'graveyard', dead));
}

done();
