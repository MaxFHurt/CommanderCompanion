// Phase 14 batch 67 (agent C): Silent Assassin, Molten Firebird, conditional self-flash (Swift Reckoning, Fated Clash, Scarring Memories).   node tests/node/b304.mjs
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, definitionFor } from '../../src/engine/effects.js';
import { validatePlay, validateBlock } from '../../src/engine/rules.js';
import { settle } from '../../src/game/flow.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { resolveCombat } from '../../src/engine/combat.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { withOverlay } from '../../src/engine/overlay.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b304-def-${++uid}`;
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
const PID = t => t.P(0).playerId;
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;

section('Silent Assassin: destroy target blocking creature at end of combat');
{
  const txt = 'Destroy target blocking creature at end of combat.';
  const r = comp(txt, 'Silent Assassin'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  check('a delayed end-of-combat destroy and one target', r.effects.length === 1 && r.effects[0].kind === 'delay' && r.effects[0].when.event === 'end-combat' && r.requirements.length === 1 && /blocking/.test(r.requirements[0].scope), JSON.stringify(r));
  const t = base();
  const blk = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4 })); blk.blocking = true;
  const idle = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: blk.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('not destroyed at once', bf(t, 1).includes(blk));
  check('a delayed trigger is waiting', (t.game.delayedTriggers || []).length === 1);
  const rows = queueTriggers(t.game, { type: 'end-combat', playerId: PID(t) });
  check('end of combat fires it', rows.length === 1, String(rows.length));
  for (const row of rows) applyEffects(t.game, row.controllerId, row.compiled.effects, { sourceId: null });
  check('the blocker is destroyed', !bf(t, 1).includes(blk) && gy(t, 1).includes(blk));
  check('another creature is untouched', bf(t, 1).includes(idle));
}
{ // it left combat before the end: still destroyed ("at end of combat" destroys the chosen creature whatever it does meanwhile)
  const t = base(); const r = comp('Destroy target attacking creature at end of combat.', 'X');
  check('attacking wording compiles too', r.supported && r.effects[0]?.kind === 'delay', JSON.stringify(r));
}

section('Molten Firebird / Ivory Gargoyle: return at the next end step and skip your next draw step');
{
  const txt = "return it to the battlefield under its owner's control at the beginning of the next end step and you skip your next draw step.";
  const r = comp(txt, 'Molten Firebird'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base();
  const c = mk(t, 0, 'graveyard', SC('Molten Firebird', 'Creature — Phoenix', '', { p: 4, t: 3 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: c.instanceId, eventCard: c.instanceId });
  check('it waits in the graveyard', gy(t, 0).includes(c) && (t.game.delayedTriggers || []).length === 1);
  check('the draw skip is remembered', t.P(0).skipNextDraw === 1 && !t.P(1).skipNextDraw);
  const rows = queueTriggers(t.game, { type: 'end-step', playerId: PID(t) });
  check('the end step returns it', rows.length === 1, String(rows.length));
  for (const row of rows) applyEffects(t.game, row.controllerId, row.compiled.effects, { sourceId: null });
  check('it is back on the battlefield', bf(t, 0).includes(c));
  // the next draw step is skipped, the one after is not
  const t2 = base(); t2.P(0).skipNextDraw = 1; t2.game.turnNumber = 3;
  t2.game.activePlayerId = PID(t2); t2.game.phase = 'upkeep'; t2.P(0).confirmations = { ...(t2.P(0).confirmations || {}), draw: false };
  const h0 = hand(t2); settle(t2.game);
  check('no card is drawn in the skipped draw step', hand(t2) === h0 && !t2.P(0).skipNextDraw, `${h0} -> ${hand(t2)} skip=${t2.P(0).skipNextDraw}`);
  check('the turn moved on to the main phase', t2.game.phase === 'precombat-main', t2.game.phase);
  const t3 = base(); t3.game.turnNumber = 3; t3.game.activePlayerId = PID(t3); t3.game.phase = 'upkeep'; t3.P(0).confirmations = { ...(t3.P(0).confirmations || {}), draw: false };
  const h3 = hand(t3); settle(t3.game);
  check('without the skip the card is drawn', hand(t3) === h3 + 1, `${h3} -> ${hand(t3)}`);
}

section('conditional self-flash: checked when the spell is cast');
{
  const swift = scryfallToDefinition(SC('Swift Reckoning', 'Sorcery', 'Spell mastery — If there are two or more instant and/or sorcery cards in your graveyard, you may cast this spell as though it had flash. (You may cast it any time you could cast an instant.)\nDestroy target tapped creature.'));
  const clash = scryfallToDefinition(SC('Fated Clash', 'Sorcery', 'You may cast this spell as though it had flash if a creature is attacking and a creature is blocking.\nTarget creature you control and target creature an opponent controls each gain indestructible until end of turn. Then destroy all creatures.'));
  const scar = scryfallToDefinition(SC('Scarring Memories', 'Sorcery', 'You may cast this spell as though it had flash if you control an attacking legendary creature.\nTarget opponent sacrifices a creature of their choice, discards a card, and loses 3 life.'));
  const plain = scryfallToDefinition(SC('Plain Sorcery', 'Sorcery', 'Draw a card.'));
  const t = base(); t.game.phase = 'declare-blockers'; t.game.activePlayerId = t.P(1).playerId;   // an opponent's turn
  const can = d => validatePlay({ game: t.game, player: t.P(0), definition: d, instance: null, kind: 'cast' }).reasons.every(r => !/normally requires your own main phase/i.test(r));
  check('no flash without the state: Swift Reckoning', !can(swift));
  check('no flash without the state: Fated Clash', !can(clash));
  check('no flash without the state: Scarring Memories', !can(scar));
  check('a plain sorcery is never instant speed', !can(plain));
  mk(t, 0, 'graveyard', SC('Bolt', 'Instant', ''));
  check('one instant in the graveyard is not enough', !can(swift));
  mk(t, 0, 'graveyard', SC('Divination', 'Sorcery', ''));
  check('two instants/sorceries: Swift Reckoning has flash', can(swift));
  const att = mk(t, 1, 'battlefield', SC('Raider', 'Creature — Human', '', { p: 2, t: 2 })); att.attacking = true;
  check('an attacker alone: Fated Clash still not', !can(clash));
  const blk = mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4 })); blk.blocking = true;
  check('an attacker and a blocker: Fated Clash has flash', can(clash));
  check('an attacking creature of the opponent is not "you control": Scarring Memories not', !can(scar));
  const t2 = base(); t2.game.phase = 'declare-attackers'; t2.game.activePlayerId = PID(t2);
  const can2 = d => validatePlay({ game: t2.game, player: t2.P(0), definition: d, instance: null, kind: 'cast' }).reasons.every(r => !/normally requires your own main phase/i.test(r));
  t2.game.stack = [{ id: 's', kind: 'spell' }];
  const leg = mk(t2, 0, 'battlefield', SC('Hero', 'Legendary Creature — Human', '', { p: 2, t: 2 })); leg.attacking = true;
  check('your attacking legendary creature: Scarring Memories has flash', can2(scar));
  leg.attacking = false;
  check('not attacking any more: no flash', !can2(scar));
  const nl = mk(t2, 0, 'battlefield', SC('Grunt', 'Creature — Human', '', { p: 2, t: 2 })); nl.attacking = true;
  check('a nonlegendary attacker does not count', !can2(scar));
  // the spell text itself reads (without the flash line)
  for (const [nm, d] of [['Swift Reckoning', swift], ['Scarring Memories', scar]]) { const r = comp(d.oracleText, nm); check(`${nm}: text compiles`, r.supported && !r.unsupported.length, JSON.stringify(r)); }
  check('Swift Reckoning: destroys a target tapped creature', JSON.stringify(comp(swift.oracleText, 'Swift Reckoning').effects).includes('destroy'));
}

section('Warden of the First Tree: "If this creature is a Warrior, it becomes a Human Spirit Warrior with trample and lifelink."');
{
  const two = "If this creature is a Warrior, it becomes a Human Spirit Warrior with trample and lifelink.";
  const one = 'This creature becomes a Human Warrior with base power and toughness 3/3.';
  const three = 'If this creature is a Spirit, put five +1/+1 counters on it.';
  const r2 = comp(two, 'Warden of the First Tree'); check('compiles', r2.supported && !r2.unsupported.length, JSON.stringify(r2));
  const t = base();
  const w = mk(t, 0, 'battlefield', SC('Warden of the First Tree', 'Creature — Human Warrior', '', { p: 1, t: 1 }));
  const def = () => withOverlay(w, t.game.cardDefinitions[w.definitionId]);
  const go = (txt, c = w) => { const r = comp(txt, 'Warden of the First Tree'); applyEffects(t.game, PID(t), r.effects, { sourceId: c.instanceId, eventCard: c.instanceId }); };
  go(three);
  check('not a Spirit yet: no counters', !Number(w.counters?.['+1/+1'] || 0));
  go(one);
  check('step 1: a 3/3 Human Warrior', /Human Warrior/.test(def().typeLine) && effectivePower(w, def(), t.game) === 3 && effectiveToughness(w, def(), t.game) === 3, def().typeLine);
  go(two);
  check('step 2: Human Spirit Warrior (types replaced), still 3/3', /Human Spirit Warrior/.test(def().typeLine) && effectivePower(w, def(), t.game) === 3, def().typeLine);
  check('step 2: trample and lifelink', hasKeyword(w, def(), 'trample', t.game) && hasKeyword(w, def(), 'lifelink', t.game));
  go(three);
  check('now a Spirit: five +1/+1 counters', Number(w.counters?.['+1/+1'] || 0) === 5, JSON.stringify(w.counters));
  // not a Warrior: nothing happens
  const b = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  go(two, b);
  const bd = withOverlay(b, t.game.cardDefinitions[b.definitionId]);
  check('a non-Warrior is unchanged', /Bear/.test(bd.typeLine) && !/Spirit/.test(bd.typeLine) && !hasKeyword(b, bd, 'trample', t.game), bd.typeLine);
}

section("I'm a Doctor, Not a . . .");
{
  const txt = 'Put a +1/+1 counter on target creature you control. Untap it. Until end of turn, it gets +1/+1 and becomes a Doctor.';
  const r = comp(txt, "I'm a Doctor, Not a . . ."); check('compiles with one target', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r));
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf Druid', '', { p: 1, t: 1 })); a.tapped = true;
  const o = mk(t, 0, 'battlefield', SC('Other', 'Creature — Elf Druid', '', { p: 1, t: 1 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId });
  const d = c => withOverlay(c, t.game.cardDefinitions[c.definitionId]);
  check('+1/+1 counter and +1/+1 until end of turn = 3/3', effectivePower(a, d(a), t.game) === 3 && effectiveToughness(a, d(a), t.game) === 3, `${effectivePower(a, d(a), t.game)}/${effectiveToughness(a, d(a), t.game)}`);
  check('untapped', !a.tapped);
  check('it is a Doctor and its other creature types are gone', /Doctor/.test(d(a).typeLine) && !/Elf|Druid/.test(d(a).typeLine) && /Creature/.test(d(a).typeLine), d(a).typeLine);
  check('the other creature is untouched', effectivePower(o, d(o), t.game) === 1 && /Elf Druid/.test(d(o).typeLine));
  a.temporaryEffects = (a.temporaryEffects || []).filter(e => e.expires !== 'cleanup');   // end of turn
  check('after end of turn: Elf Druid again with the counter', /Elf Druid/.test(d(a).typeLine) && effectivePower(a, d(a), t.game) === 2, d(a).typeLine);
}

section('Recursive Recruitment: counters on the Cadets only when cast from a graveyard');
{
  const txt = 'Create two 2/2 colorless Wizard Soldier creature tokens named Cadet. If this spell was cast from a graveyard, put a +1/+1 counter on each of them for every three cards in your graveyard.';
  const r = comp(txt, 'Recursive Recruitment'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const fill = (t, n) => { for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', SC(`G${i}`, 'Sorcery', '')); };
  const cadets = t => bf(t, 0).filter(c => c.isToken || /Cadet/.test(t.game.cardDefinitions[c.definitionId]?.name || c.name || ''));
  const cnt = c => Number(c.counters?.['+1/+1'] || 0);
  for (const [zone, g, want] of [['graveyard', 7, 2], ['graveyard', 2, 0], ['hand', 7, 0]]) {
    const t = base(); fill(t, g);     const src = mk(t, 0, 'battlefield', SC('Recursive Recruitment', 'Sorcery', '')); src.castFromZone = zone; t.game.__resolvingFull = { kind: 'spell', card: src, fromZone: zone };
    applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId });
    const cs = cadets(t);
    check(`${zone} with ${g} cards: two Cadets, ${want} counter(s) each`, cs.length === 2 && cs.every(c => cnt(c) === want), `${cs.length} cadets: ${cs.map(cnt)}`);
  }
}

section("Gaea's Liege: target land becomes a Forest until the source leaves");
{
  const r = comp('Target land becomes a Forest until this creature leaves the battlefield.', "Gaea's Liege");
  check('compiles with a land target', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.requirements[0].scope === 'target land', JSON.stringify(r));
  const t = base();
  const liege = mk(t, 0, 'battlefield', SC("Gaea's Liege", 'Creature — Avatar', '', { p: 2, t: 2 }));
  const land = mk(t, 1, 'battlefield', SC('Their Plains', 'Basic Land — Plains'));
  applyEffects(t.game, PID(t), r.effects, { sourceId: liege.instanceId, [r.requirements[0].bind]: land.instanceId });
  const tl = c => definitionFor(t.game, c).typeLine;
  check('the land is a Forest now (no longer a Plains)', /Forest/.test(tl(land)) && !/Plains/.test(tl(land)), tl(land));
  t.game.turnNumber += 1;
  check('it lasts past the end of the turn', /Forest/.test(tl(land)));
  moveCard(t.game, liege.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('when the creature leaves it is a Plains again', /Plains/.test(tl(land)) && !/Forest/.test(tl(land)), tl(land));
}

section("Gaea's Liege: its power and toughness count the Forests defending player controls while it attacks");
{
  const txt = "As long as Gaea's Liege isn't attacking, its power and toughness are each equal to the number of Forests you control. As long as Gaea's Liege is attacking, its power and toughness are each equal to the number of Forests defending player controls.\n{T}: Target land becomes a Forest until this creature leaves the battlefield.";
  const t = base();
  const liege = mk(t, 0, 'battlefield', SC("Gaea's Liege", 'Creature — Avatar', txt, { p: 0, t: 0 }));
  for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC(`F${i}`, 'Basic Land — Forest'));
  mk(t, 1, 'battlefield', SC('G1', 'Basic Land — Forest')); mk(t, 1, 'battlefield', SC('G2', 'Basic Land — Island'));
  const d = c => withOverlay(c, t.game.cardDefinitions[c.definitionId]);
  const pt = () => `${effectivePower(liege, d(liege), t.game)}/${effectiveToughness(liege, d(liege), t.game)}`;
  check('not attacking: my 3 Forests', pt() === '3/3', pt());
  t.game.combatState = { attackers: [{ instanceId: liege.instanceId, playerId: PID(t), defenderId: t.P(1).playerId }], blocks: {} };
  check('attacking: the defending player\'s 1 Forest', pt() === '1/1', pt());
  t.game.combatState = null;
  check('combat over: back to 3/3', pt() === '3/3', pt());
}

section('Agency Coroner: draw a card; two instead if the sacrificed creature was suspected');
{
  const txt = 'Draw a card. If the sacrificed creature was suspected, draw two cards instead.';
  const r = comp(txt, 'Agency Coroner'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  for (const [sus, want] of [[false, 1], [true, 2], [undefined, 1]]) {
    const t = base(); const h0 = hand(t);
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, sacrificedSuspected: sus });
    check(`sacrificed creature ${sus ? 'was' : 'was not'} suspected: draws ${want}`, hand(t) === h0 + want, `${h0} -> ${hand(t)}`);
  }
  // the sacrifice cost records whether the creature was suspected (effects.js "sacrifice" effect path)
  const t = base(); const sus = mk(t, 0, 'battlefield', SC('Suspect', 'Creature — Human', '', { p: 1, t: 1 })); sus.suspected = true;
  const b = { sourceId: null, sacrificeBind: sus.instanceId };
  const sr = comp('Sacrifice target creature you control. Draw a card. If the sacrificed creature was suspected, draw two cards instead.', 'X');
  check('compiles together with a sacrifice effect (or stays by hand, never misread)', !sr.supported || sr.effects.some(e => e.kind === 'b177C-draw-if-suspected'), JSON.stringify(sr).slice(0, 300));
}

section('Crown of Vigor: the enchanted creature and creatures that share a type with it, in a real game');
{
  const CROWN = 'Enchant creature\nEnchanted creature gets +1/+1.\nSacrifice this Aura: Enchanted creature and other creatures that share a creature type with it get +1/+1 until end of turn.';
  const r = comp('Enchanted creature and other creatures that share a creature type with it get +1/+1 until end of turn.', 'Crown of Vigor'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = newGame(['simic', 'simic']); t.keepAll();
  const aura = mk(t, 0, 'battlefield', SC('Crown of Vigor', 'Enchantment — Aura', CROWN, { colors: ['G'] }));
  const elf = mk(t, 0, 'battlefield', SC('Elf Druid', 'Creature — Elf Druid', '', { p: 1, t: 1 }));
  const elf2 = mk(t, 1, 'battlefield', SC('Elf Scout', 'Creature — Elf Scout', '', { p: 1, t: 1 }));
  const druid = mk(t, 0, 'battlefield', SC('Human Druid', 'Creature — Human Druid', '', { p: 1, t: 1 }));
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const shifter = mk(t, 1, 'battlefield', SC('Shifter', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1, keywords: ['Changeling'] }));
  aura.attachedTo = elf.instanceId;
  const pw = c => effectivePower(c, withOverlay(c, t.game.cardDefinitions[c.definitionId]), t.game);
  [elf, elf2, druid, bear, shifter].map(pw);
  const before = [elf, elf2, druid, bear, shifter].map(pw);
  const ab = t.view(0).players[0].battlefield.find(c => c.id === aura.instanceId).abilities.find(a => /Sacrifice/.test(a.cost || a.text || ''));
  check('the ability is offered', !!ab);
  if (ab) {
    t.do(0, { type: 'activate', instanceId: aura.instanceId, abilityId: ab.id }); t.passAll();
    const after = [elf, elf2, druid, bear, shifter].map(pw);
    check('+1 for the enchanted Elf Druid, the other Elf, the Druid (shares Druid) and the changeling; none for the Bear', JSON.stringify(after.map((v, i) => v - before[i])) === JSON.stringify([1, 1, 1, 0, 1]), JSON.stringify(after.map((v, i) => v - before[i])));
    check('the Aura was sacrificed', t.P(0).deck.graveyard.some(c => c.instanceId === aura.instanceId));
  }
}

section('Mirror Sheen: copy an instant or sorcery spell that targets you');
{
  const r = comp('Copy target instant or sorcery spell that targets you. You may choose new targets for the copy.', 'Mirror Sheen');
  check('compiles with a spell target that must target me', r.supported && !r.unsupported.length && r.requirements[0]?.targetsFilter === 'you' && r.effects[0].kind === 'copy-stack' && r.effects[0].retarget, JSON.stringify(r));
  const t = base();
  const mkCard = (who, scry) => { const c = mk(t, who, 'hand', scry); t.P(who).deck.hand.splice(t.P(who).deck.hand.indexOf(c), 1); return c; };
  const cards = [mkCard(1, SC('Bolt', 'Instant', 'Deal 3.')), mkCard(1, SC('Shock', 'Instant', 'Deal 2.')), mkCard(1, SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }))];
  const eb = [{ player0: PID(t) }, { player0: t.P(1).playerId }, { player0: PID(t) }];
  const [atMe, atThem] = cards.map((c, i) => ({ id: `st${++uid}`, kind: 'spell', card: c, controllerId: t.P(1).playerId, label: c.name, effectBindings: eb[i] }));
  const creature = { id: `st${++uid}`, kind: 'spell', card: cards[2], controllerId: t.P(1).playerId, label: 'Bear', effectBindings: eb[2] };
  t.game.stack = [atMe, atThem, creature];
  const ids = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(x => x.id);
  check('only the spell that targets me is offered', ids.length === 1 && ids[0] === atMe.id, JSON.stringify(ids));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: atMe.id });
  check('a copy of it is on the stack', (t.game.stack || []).filter(x => x.kind === 'spell-copy').length === 1);
}

section('Landwalk granted until end of turn (Weatherseed Elf, River Merfolk …) keeps the attacker from being blocked');
{
  const t = base();
  const att = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  const blk = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4 }));
  const can = () => validateBlock({ blocker: blk, definition: t.game.cardDefinitions[blk.definitionId], attackerDefinition: t.game.cardDefinitions[att.definitionId], attacker: att, game: t.game }).legal;
  check('no walk: the Wall can block', can());
  const r = comp('Target creature gains forestwalk until end of turn.', 'Weatherseed Elf');
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: att.instanceId });
  check('forestwalk granted but the defender has no Forest: can block', can());
  mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island'));
  check('the defender controls only an Island: can block', can());
  mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  check('the defender controls a Forest: cannot block', !can());
}

section('Excavator: landwalk of each land type of the sacrificed land');
{
  const r = comp('Target creature gains landwalk of each of the land types of the sacrificed land until end of turn.', 'Excavator');
  check('compiles with a creature target', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r));
  const walks = c => (c.temporaryEffects || []).filter(e => e.kind === 'keyword' && /walk$/.test(e.keyword)).map(e => e.keyword).sort();
  for (const [tl, want] of [['Basic Land — Forest', ['forestwalk']], ['Basic Snow Land — Island', ['islandwalk']], ['Land — Forest Plains', ['forestwalk', 'plainswalk']], ['Land', []]]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId, sacrificedTypeLine: tl });
    check(`sacrificed ${tl}: ${want.join(', ') || 'nothing'}`, JSON.stringify(walks(c)) === JSON.stringify(want), JSON.stringify(walks(c)));
  }
}

section('War Barge: destroy that creature if the Barge leaves the battlefield this turn');
{
  const txt = "Target creature gains islandwalk until end of turn. When this artifact leaves the battlefield this turn, destroy that creature. A creature destroyed this way can't be regenerated.";
  const r = comp(txt, 'War Barge'); check('compiles', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r));
  const go = (nextTurn) => {
    const t = base();
    const barge = mk(t, 0, 'battlefield', SC('War Barge', 'Artifact', txt));
    const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), other = mk(t, 0, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, PID(t), r.effects, { sourceId: barge.instanceId, [r.requirements[0].bind]: bear.instanceId, onEvent: e => queueTriggers(t.game, e) });
    if (nextTurn) t.game.turnNumber += 1;
    moveCard(t.game, barge.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
    return { t, bear, other };
  };
  { const { t, bear, other } = go(false);
    check('the Barge leaves this turn: the creature is destroyed', !bf(t, 0).includes(bear) && gy(t, 0).includes(bear), String(bf(t, 0).length));
    check('another creature is untouched', bf(t, 0).includes(other)); }
  { const { t, bear } = go(true);
    check('the Barge leaves on a later turn: the creature lives', bf(t, 0).includes(bear)); }
  { const t = base(); const barge = mk(t, 0, 'battlefield', SC('War Barge', 'Artifact', txt)); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    moveCard(t.game, barge.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
    applyEffects(t.game, PID(t), r.effects, { sourceId: barge.instanceId, [r.requirements[0].bind]: bear.instanceId, onEvent: e => queueTriggers(t.game, e) });
    check('the Barge already gone when it resolves: nothing waits, the creature lives', bf(t, 0).includes(bear)); }
}

section('Excavator in a real game: sacrifice a basic land as the cost');
{
  const EXC = '{T}, Sacrifice a basic land: Target creature gains landwalk of each of the land types of the sacrificed land until end of turn.';
  const t = newGame(['simic', 'simic']); t.keepAll();
  const exc = mk(t, 0, 'battlefield', SC('Excavator', 'Artifact', EXC, { cmc: 2 })); exc.enteredTurn = 0;
  const forest = mk(t, 0, 'battlefield', SC('Their Forest', 'Basic Land — Forest'));
  const elf = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  const ab = t.view(0).players[0].battlefield.find(c => c.id === exc.instanceId)?.abilities?.[0];
  check('the ability is offered', !!ab);
  if (ab) {
    try {
      t.do(0, { type: 'activate', instanceId: exc.instanceId, abilityId: ab.id });
      for (let i = 0; i < 6 && t.game.flow.op?.decision; i++) { const d = t.game.flow.op.decision; t.answer(d.kind === 'confirm' ? true : (d.options?.find(o => o.id === elf.instanceId) || d.options?.find(o => o.id === forest.instanceId) || d.options?.[0])?.id); }
      t.passAll();
    } catch (e) { console.log('ERR', e.message); }
    const walks = (elf.temporaryEffects || []).filter(e => e.kind === 'keyword' && /walk$/.test(e.keyword)).map(e => e.keyword);
    check('the Elf has forestwalk and the Forest was sacrificed', walks.includes('forestwalk') && t.P(0).deck.graveyard.some(c => c.instanceId === forest.instanceId), JSON.stringify(walks));
  }
}
{ // only a nonbasic land to sacrifice: the cost can't be paid, so the ability is not offered as legal
  const EXC = '{T}, Sacrifice a basic land: Target creature gains landwalk of each of the land types of the sacrificed land until end of turn.';
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const c of t.P(0).deck.battlefield.filter(x => /Land/.test(t.game.cardDefinitions[x.definitionId]?.typeLine || ''))) { c.zone = 'graveyard'; }
  const exc = mk(t, 0, 'battlefield', SC('Excavator', 'Artifact', EXC, { cmc: 2 })); exc.enteredTurn = 0;
  mk(t, 0, 'battlefield', SC('Fancy Land', 'Land'));
  const ab = t.view(0).players[0].battlefield.find(c => c.id === exc.instanceId)?.abilities?.[0];
  check('no basic land: the ability is not legal', !!ab && ab.legal === false, JSON.stringify(ab));
}

section('Phantasmal Mount: if either leaves the battlefield this turn, the other is sacrificed');
{
  const txt = 'Target creature you control with toughness 2 or less gets +1/+1 and gains flying until end of turn. When this creature leaves the battlefield this turn, sacrifice that creature. When the creature leaves the battlefield this turn, sacrifice this creature.';
  const r = comp(txt, 'Phantasmal Mount'); check('compiles', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r));
  const go = (leaver, nextTurn, steal) => {
    const t = base();
    const mount = mk(t, 0, 'battlefield', SC('Phantasmal Mount', 'Creature — Illusion Horse', txt, { p: 1, t: 1 }));
    const elf = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })), bystander = mk(t, 0, 'battlefield', SC('Bystander', 'Creature — Elf', '', { p: 1, t: 1 }));
    applyEffects(t.game, PID(t), r.effects, { sourceId: mount.instanceId, [r.requirements[0].bind]: elf.instanceId, onEvent: e => queueTriggers(t.game, e) });
    if (nextTurn) t.game.turnNumber += 1;
    if (steal) elf.controllerId = t.P(1).playerId;
    moveCard(t.game, (leaver === 'mount' ? mount : elf).instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
    return { t, mount, elf, bystander };
  };
  const here = (t, c) => bf(t, 0).some(x => x.instanceId === c.instanceId);
  { const { t, mount, elf, bystander } = go('mount');
    check('the Mount leaves: the Elf is sacrificed', !here(t, mount) && !here(t, elf) && gy(t, 0).some(x => x.instanceId === elf.instanceId));
    check('the bystander is untouched', here(t, bystander)); }
  { const { t, mount, elf, bystander } = go('elf');
    check('the Elf leaves: the Mount is sacrificed', !here(t, mount) && !here(t, elf) && gy(t, 0).some(x => x.instanceId === mount.instanceId));
    check('the bystander is untouched', here(t, bystander)); }
  { const { t, mount, elf } = go('mount', true);
    check('a later turn: nothing is sacrificed', here(t, elf)); }
  { const { t, mount, elf } = go('elf', true);
    check('a later turn: the Mount stays', here(t, mount)); }
}

section('Kjeldoran Royal Guard: damage from unblocked creatures is dealt to the Guard instead');
{
  const txt = 'All combat damage that would be dealt to you by unblocked creatures this turn is dealt to this creature instead.';
  const r = comp(txt, 'Kjeldoran Royal Guard'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const setup = (activate) => {
    const t = base(); t.game.turnNumber = 5;
    const guard = mk(t, 1, 'battlefield', SC('Kjeldoran Royal Guard', 'Creature — Human Soldier', txt, { p: 2, t: 5 }));
    const blocker = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4 }));
    const a1 = mk(t, 0, 'battlefield', SC('Unblocked', 'Creature — Elf', '', { p: 3, t: 3 })), a2 = mk(t, 0, 'battlefield', SC('Blocked', 'Creature — Elf', '', { p: 2, t: 2 }));
    if (activate) applyEffects(t.game, t.P(1).playerId, r.effects, { sourceId: guard.instanceId });
    t.game.combatState = { attackers: [{ playerId: PID(t), instanceId: a1.instanceId, defenderId: t.P(1).playerId }, { playerId: PID(t), instanceId: a2.instanceId, defenderId: t.P(1).playerId }],
      blocks: { [t.P(1).playerId]: { assignments: [{ blockerId: blocker.instanceId, attackerId: a2.instanceId }] } } };
    return { t, guard, blocker, a1, a2 };
  };
  { const { t, guard, blocker } = setup(true); const life = t.P(1).life;
    resolveCombat(t.game);
    check('the player loses no life', t.P(1).life === life, `${life} -> ${t.P(1).life}`);
    check('the Guard is dealt the 3 damage of the unblocked creature', Number(guard.damageMarked || 0) === 3, String(guard.damageMarked));
    check('the blocked creature hit its blocker as usual', Number(blocker.damageMarked || 0) === 2, String(blocker.damageMarked)); }
  { const { t, guard } = setup(false); const life = t.P(1).life;
    resolveCombat(t.game);
    check('without the ability the player takes 3', t.P(1).life === life - 3 && !guard.damageMarked, `${life} -> ${t.P(1).life}`); }
  { const { t, guard } = setup(true); t.game.turnNumber += 1; const life = t.P(1).life;
    resolveCombat(t.game);
    check('next turn the shield is gone: the player takes 3', t.P(1).life === life - 3 && !guard.damageMarked, `${life} -> ${t.P(1).life}`); }
  { const { t, guard } = setup(true); moveCard(t.game, guard.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); const life = t.P(1).life;
    resolveCombat(t.game);
    check('the Guard has left: the player takes 3', t.P(1).life === life - 3, `${life} -> ${t.P(1).life}`); }
}

section('Circle of Protection: Artifacts: only artifact sources can be chosen, then their next damage to me is prevented once');
{
  const COP = '{2}: The next time an artifact source of your choice would deal damage to you this turn, prevent that damage.';
  const r = comp('The next time an artifact source of your choice would deal damage to you this turn, prevent that damage.', 'Circle of Protection: Artifacts');
  check('compiles with an artifact-only source picker', r.supported && !r.unsupported.length && r.requirements[0]?.types?.[0] === 'artifact', JSON.stringify(r));
  const t = newGame(['simic', 'simic']); t.keepAll();
  const cop = mk(t, 0, 'battlefield', SC('Circle of Protection: Artifacts', 'Enchantment', COP, { colors: ['W'] }));
  const art = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3 })), plain = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { colors: ['G'], p: 2, t: 2 }));
  for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC(`Plains${i}`, 'Basic Land — Plains'));
  const ab = t.view(0).players[0].battlefield.find(c => c.id === cop.instanceId)?.abilities?.[0];
  check('the ability is offered', !!ab);
  if (ab) {
    let offered = null;
    try {
      t.do(0, { type: 'activate', instanceId: cop.instanceId, abilityId: ab.id });
      for (let i = 0; i < 6 && t.game.flow.op?.decision; i++) { const d = t.game.flow.op.decision; if (d.kind === 'choose-one' && (d.options || []).some(o => o.id === art.instanceId)) offered = d.options.map(o => o.id); t.answer(d.kind === 'choose-one' ? (d.options.find(o => o.id === art.instanceId) || d.options[0]).id : true); }
      t.passAll();
    } catch (e) { console.log('ERR', e.message); }
    check('only the artifact is offered as a source', !!offered && offered.includes(art.instanceId) && !offered.includes(plain.instanceId), JSON.stringify(offered));
    const life0 = t.P(0).life;
    const hit = src => applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: 3, bind: 'tgt', sourceName: 'x' }], { sourceId: src.instanceId, tgt: t.P(0).playerId });
    hit(plain); const a1 = t.P(0).life; hit(art); const a2 = t.P(0).life; hit(art); const a3 = t.P(0).life;
    check('the other creature hits, the chosen artifact once does not, then it does', a1 === life0 - 3 && a2 === a1 && a3 === a2 - 3, JSON.stringify([life0, a1, a2, a3]));
  }
}
done();
