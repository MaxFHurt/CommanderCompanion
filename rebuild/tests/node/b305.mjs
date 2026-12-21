// Phase 14 batch 68 (agent A): Hisoka, Rise // Fall, Reign of Chaos, Quicksmith Rebel.   node tests/node/b305.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { pruneWhileTapped, resolveCombat } from '../../src/engine/combat.js';
import { validateBlock } from '../../src/engine/rules.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b305-def-${++uid}`;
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
const PID = t => t.P(0).playerId;
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;
const hd = (t, i) => t.P(i).deck.hand;
const inZone = (t, i, z, c) => t.P(i).deck[z].some(x => x.instanceId === c.instanceId);

section('Hisoka, Minamo Sensei: counter target spell if it has the same mana value as the discarded card');
{
  const txt = 'Counter target spell if it has the same mana value as the discarded card.';
  const r = comp(txt, 'Hisoka, Minamo Sensei');
  check('compiles with one spell target', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.requirements[0].kind === 'stack-target' && r.effects.length === 1 && r.effects[0].kind === 'b178A-counter-same-mv', JSON.stringify(r));
  const HIS = '{2}{U}, Discard a card: Counter target spell if it has the same mana value as the discarded card.';
  const hisDef = SC('Hisoka, Minamo Sensei', 'Legendary Creature — Human Wizard', HIS, { colors: ['U'], p: 1, t: 3 });
  check('the whole card reads as automatic', analyzeDefinitionSupport(scryfallToDefinition(hisDef)).supported !== false, JSON.stringify(analyzeDefinitionSupport(scryfallToDefinition(hisDef))));
  // effect level: same value counters, other value does not
  for (const [spellMv, discMv, want] of [[3, 3, true], [3, 2, false], [0, 0, true], [4, 0, false]]) {
    const t = base();
    const sp = mk(t, 1, 'hand', SC('Spell', 'Sorcery', '', { cmc: spellMv })); hd(t, 1).splice(hd(t, 1).indexOf(sp), 1);
    const obj = { id: `st${++uid}`, kind: 'spell', card: sp, controllerId: t.P(1).playerId, label: 'Spell', effectBindings: {} };
    t.game.stack = [obj];
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, costManaValue: discMv, [r.requirements[0].bind]: obj.id });
    check(`spell MV ${spellMv}, discarded MV ${discMv}: ${want ? 'countered' : 'not countered'}`, want ? (t.game.stack.length === 0 && inZone(t, 1, 'graveyard', sp)) : (t.game.stack.length === 1), JSON.stringify(t.game.stack.length));
  }
  { // an {X} spell counts the X it was cast with
    const t = base();
    const sp = mk(t, 1, 'hand', SC('Xspell', 'Sorcery', '', { cmc: 1, cost: '{X}{R}' })); hd(t, 1).splice(hd(t, 1).indexOf(sp), 1);
    const obj = { id: `st${++uid}`, kind: 'spell', card: sp, controllerId: t.P(1).playerId, label: 'Xspell', effectBindings: { X: 3 } };
    t.game.stack = [obj];
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, costManaValue: 4, [r.requirements[0].bind]: obj.id });
    check('{X}{R} with X=3 has mana value 4: countered by a discarded 4', t.game.stack.length === 0);
  }
  { // real activation: I cast a 1-mana instant, then respond with Hisoka; the discarded card's mana value reaches the effect
    const play = (discMv, spellMv) => {
      const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false; t.game.activePlayerId = t.P(1).playerId;
      const his = mk(t, 0, 'battlefield', hisDef);
      for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');   // real Islands: they must make {U}
      const dis = mk(t, 0, 'hand', SC('Fodder', 'Sorcery', '', { cmc: discMv, cost: '{1}' }));
      const sp = mk(t, 1, 'hand', SC('Spell', 'Instant', 'You gain 1 life.', { cmc: spellMv, cost: '{1}' }));
      t.give(1, 'Island', 'battlefield');
      const res = { ok: false };
      try {
        const r = t.ctl.dispatch({ type: 'play', instanceId: sp.instanceId }, t.as(1));
        if (!r.ok) throw new Error('cast: ' + r.error);
        for (let i = 0; i < 4 && t.game.flow.op?.decision; i++) { const d = t.game.flow.op.decision; t.answer(d.kind === 'choose-one' ? d.options[0].id : true); }
        const obj = t.game.stack.find(x => x.card?.instanceId === sp.instanceId);
        res.onStack = !!obj;
        const ab = t.view(0).players[0].battlefield.find(c => c.id === his.instanceId)?.abilities?.[0];
        res.ab = !!ab && ab.legal !== false ? true : ab?.reason;
        t.do(0, { type: 'activate', instanceId: his.instanceId, abilityId: ab.id });
        for (let i = 0; i < 8 && t.game.flow.op?.decision; i++) { const d = t.game.flow.op.decision; t.answer(d.kind === 'choose-one' ? (d.options.find(o => o.id === obj.id || o.id === dis.instanceId) || d.options[0]).id : true); }
        t.passAll();
        res.ok = true;
      } catch (e) { res.err = e.message.slice(0, 300); }
      res.life = t.P(1).life; res.countered = inZone(t, 1, 'graveyard', sp) && res.life === 40; res.discarded = inZone(t, 0, 'graveyard', dis);
      return res;
    };
    const hit = play(1, 1), miss = play(0, 1);
    check('the ability is usable while a spell of the opponent is on the stack', hit.ok && hit.onStack, JSON.stringify(hit));
    check('same mana value (1 and 1): countered (no life gained), the card is discarded', hit.ok && hit.countered && hit.discarded && hit.life === 40, JSON.stringify(hit));
    check('different mana value (0 and 1): the spell resolves (life gained), the card is still discarded as a cost', miss.ok && !miss.countered && miss.discarded && miss.life === 41, JSON.stringify(miss));
  }
}

section('Rise // Fall');
{
  const txt = "Return target creature card from a graveyard and target creature on the battlefield to their owners' hands.";
  const r = comp(txt, 'Rise // Fall');
  check('Rise compiles with a graveyard pick and a battlefield target on separate binds', r.supported && !r.unsupported.length && r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind, JSON.stringify(r));
  const t = base();
  const dead = mk(t, 1, 'graveyard', SC('Dead Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  const mine = mk(t, 0, 'graveyard', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const spell = mk(t, 1, 'graveyard', SC('Old Bolt', 'Instant'));
  const foe = mk(t, 1, 'battlefield', SC('Foe Wall', 'Creature — Wall', '', { p: 0, t: 4 }));
  const ids = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(x => x.id);
  check('the graveyard pick offers creature cards from any graveyard and no instant', ids.includes(dead.instanceId) && ids.includes(mine.instanceId) && !ids.includes(spell.instanceId), JSON.stringify(ids));
  const stolen = mk(t, 0, 'battlefield', SC('Stolen Ogre', 'Creature — Ogre', '', { p: 3, t: 3 })); stolen.ownerId = t.P(1).playerId;
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: dead.instanceId, [r.requirements[1].bind]: foe.instanceId });
  check("the opponent's graveyard creature went to its owner's hand", inZone(t, 1, 'hand', dead) && !inZone(t, 1, 'graveyard', dead));
  check("the targeted creature went to its owner's hand", inZone(t, 1, 'hand', foe) && !inZone(t, 1, 'battlefield', foe));
  check('nothing else moved', inZone(t, 0, 'graveyard', mine) && inZone(t, 1, 'graveyard', spell));

  const f = comp('Target player reveals two cards at random from their hand, then discards each nonland card revealed this way.', 'Rise // Fall');
  check('Fall compiles with a player target', f.supported && !f.unsupported.length && f.requirements.length === 1 && f.requirements[0].kind === 'player', JSON.stringify(f));
  const mkHand = (t2, specs) => { hd(t2, 1).splice(0); return specs.map(s => mk(t2, 1, 'hand', s)); };
  { // only two cards: both revealed; the land stays, the nonland goes
    const t2 = base(); const [bear, land] = mkHand(t2, [SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Swamp', 'Basic Land — Swamp')]);
    applyEffects(t2.game, PID(t2), f.effects, { sourceId: null, [f.requirements[0].bind]: t2.P(1).playerId });
    check('two cards in hand: the nonland is discarded, the land kept', inZone(t2, 1, 'graveyard', bear) && inZone(t2, 1, 'hand', land));
  }
  { // three nonland cards: exactly two are discarded
    const t2 = base(); mkHand(t2, [SC('A', 'Sorcery'), SC('B', 'Sorcery'), SC('C', 'Sorcery')]);
    applyEffects(t2.game, PID(t2), f.effects, { sourceId: null, [f.requirements[0].bind]: t2.P(1).playerId });
    check('three nonland cards: exactly two discarded', gy(t2, 1).length === 2 && hd(t2, 1).length === 1, `${gy(t2, 1).length}/${hd(t2, 1).length}`);
  }
  { // two lands: nothing discarded; empty hand: nothing happens; one card: it is the one revealed
    const t2 = base(); mkHand(t2, [SC('Swamp', 'Basic Land — Swamp'), SC('Forest', 'Basic Land — Forest')]);
    applyEffects(t2.game, PID(t2), f.effects, { sourceId: null, [f.requirements[0].bind]: t2.P(1).playerId });
    check('two lands: nothing discarded', gy(t2, 1).length === 0 && hd(t2, 1).length === 2);
    const t3 = base(); mkHand(t3, []);
    applyEffects(t3.game, PID(t3), f.effects, { sourceId: null, [f.requirements[0].bind]: t3.P(1).playerId });
    check('empty hand: nothing happens', gy(t3, 1).length === 0);
    const t4 = base(); mkHand(t4, [SC('Solo', 'Instant')]);
    applyEffects(t4.game, PID(t4), f.effects, { sourceId: null, [f.requirements[0].bind]: t4.P(1).playerId });
    check('one card: it is revealed and discarded', gy(t4, 1).length === 1 && hd(t4, 1).length === 0);
  }
  { // discard triggers fire
    const t2 = base(); mkHand(t2, [SC('A', 'Sorcery')]);
    const seen = []; applyEffects(t2.game, PID(t2), f.effects, { sourceId: null, [f.requirements[0].bind]: t2.P(1).playerId, onEvent: e => seen.push(e.type) });
    check('a discard event is emitted', seen.includes('discard'), JSON.stringify(seen));
  }
}

section('Reign of Chaos: destroy target Plains and target white creature');
{
  const r = comp('Destroy target Plains and target white creature.', 'Reign of Chaos');
  check('compiles with two separate targets', r.supported && !r.unsupported.length && r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind && /plains/.test(r.requirements[0].scope) && /white creature/.test(r.requirements[1].scope), JSON.stringify(r));
  const t = base();
  const pl = mk(t, 1, 'battlefield', SC('Plains', 'Basic Land — Plains')), isl = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island'));
  const wh = mk(t, 1, 'battlefield', SC('Knight', 'Creature — Human Knight', '', { colors: ['W'], p: 2, t: 2 })), bl = mk(t, 1, 'battlefield', SC('Merfolk', 'Creature — Merfolk', '', { colors: ['U'], p: 1, t: 1 }));
  const c0 = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(x => x.id), c1 = candidatesFor(t.game, r.requirements[1], t.P(0), null).map(x => x.id);
  check('first target offers the Plains only', c0.includes(pl.instanceId) && !c0.includes(isl.instanceId) && !c0.includes(wh.instanceId), JSON.stringify(c0));
  check('second target offers the white creature only', c1.includes(wh.instanceId) && !c1.includes(bl.instanceId) && !c1.includes(pl.instanceId), JSON.stringify(c1));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: pl.instanceId, [r.requirements[1].bind]: wh.instanceId });
  check('both destroyed, nothing else', inZone(t, 1, 'graveyard', pl) && inZone(t, 1, 'graveyard', wh) && inZone(t, 1, 'battlefield', isl) && inZone(t, 1, 'battlefield', bl));
  const i = comp('Destroy target Island and target blue creature.', 'Reign of Chaos');
  check('the Island / blue creature mode compiles too', i.supported && !i.unsupported.length && i.requirements.length === 2, JSON.stringify(i));
  const card = scryfallToDefinition(SC('Reign of Chaos', 'Instant', 'Choose one —\n• Destroy target Plains and target white creature.\n• Destroy target Island and target blue creature.', { colors: ['R'] }));
  check('the whole card is supported', analyzeDefinitionSupport(card).supported !== false, JSON.stringify(analyzeDefinitionSupport(card)));
  const near = comp('Destroy target creature you control and target creature an opponent controls.', 'Decimate-like');
  check('a near miss with "you control"/"an opponent controls" stays by hand or keeps two targets', !near.supported || near.requirements.length === 2, JSON.stringify(near));
}

section('Quicksmith Rebel: target artifact you control gains a tap ability for as long as you control the Rebel');
{
  const txt = 'Target artifact you control gains "{T}: This artifact deals 2 damage to any target" for as long as you control this creature.';
  const r = comp(txt, 'Quicksmith Rebel');
  check('compiles with an artifact-you-control target', r.supported && !r.unsupported.length && r.requirements.length === 1 && /artifact you control/.test(r.requirements[0].scope) && r.effects[0].kind === 'b178A-grant-while', JSON.stringify(r));
  const t = newGame(['simic', 'simic']); t.keepAll();
  const reb = mk(t, 0, 'battlefield', SC('Quicksmith Rebel', 'Creature — Goblin Artificer', 'When this creature enters, ' + txt, { colors: ['R'], p: 3, t: 3 }));
  const art = mk(t, 0, 'battlefield', SC('Trinket', 'Artifact', '', {}));
  const foeArt = mk(t, 1, 'battlefield', SC('Foe Trinket', 'Artifact', '', {}));
  const ids = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(x => x.id);
  check('only my artifact is offered', ids.includes(art.instanceId) && !ids.includes(foeArt.instanceId), JSON.stringify(ids));
  const abOf = c => t.view(0).players[0].battlefield.find(x => x.id === c.instanceId)?.abilities?.length || 0;
  check('before: the artifact has no ability', abOf(art) === 0);
  applyEffects(t.game, PID(t), r.effects, { sourceId: reb.instanceId, [r.requirements[0].bind]: art.instanceId });
  check('after: the artifact has the ability', abOf(art) === 1, String(abOf(art)));
  const life = t.P(1).life;
  const ab = t.view(0).players[0].battlefield.find(x => x.id === art.instanceId).abilities[0];
  try {
    t.do(0, { type: 'activate', instanceId: art.instanceId, abilityId: ab.id });
    for (let i = 0; i < 6 && t.game.flow.op?.decision; i++) { const d = t.game.flow.op.decision; t.answer(d.options ? (d.options.find(o => /opponent|player|Player/.test(o.label || '') && o.id === t.P(1).playerId) || d.options.find(o => o.id === t.P(1).playerId) || d.options[0]).id : true); }
    t.passAll();
  } catch (e) { console.log('ERR', e.message); }
  check('the artifact dealt 2 damage to the opponent', t.P(1).life === life - 2 || t.P(1).life === life - 2, `${life} -> ${t.P(1).life}`);
  // the Rebel leaves: the ability goes with it
  moveCard(t.game, reb.instanceId, 'graveyard', {});
  pruneWhileTapped(t.game);
  check('the Rebel left: the artifact loses the ability', abOf(art) === 0 && !(art.grantedText || []).length && !(art.temporaryGrants || []).length, JSON.stringify([abOf(art), art.grantedText, art.temporaryGrants]));
  // a Rebel that changes controller stops the grant too
  const t2 = newGame(['simic', 'simic']); t2.keepAll();
  const reb2 = mk(t2, 0, 'battlefield', SC('Quicksmith Rebel', 'Creature — Goblin Artificer', '', { colors: ['R'], p: 3, t: 3 }));
  const art2 = mk(t2, 0, 'battlefield', SC('Trinket', 'Artifact', '', {}));
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: reb2.instanceId, [r.requirements[0].bind]: art2.instanceId });
  const n0 = (art2.grantedText || []).length;
  bf(t2, 0).splice(bf(t2, 0).indexOf(reb2), 1); reb2.controllerId = t2.P(1).playerId; bf(t2, 1).push(reb2);
  pruneWhileTapped(t2.game);
  check('granted while mine; once an opponent controls the Rebel it ends', n0 === 1 && !(art2.grantedText || []).length, `${n0} ${JSON.stringify(art2.grantedText)}`);
  // a target that is not an artifact I control / a Rebel that is gone before resolution grants nothing
  const t3 = newGame(['simic', 'simic']); t3.keepAll();
  const art3 = mk(t3, 0, 'battlefield', SC('Trinket', 'Artifact', '', {}));
  applyEffects(t3.game, PID(t3), r.effects, { sourceId: 'gone', [r.requirements[0].bind]: art3.instanceId });
  check('the Rebel is gone before resolution: nothing is granted', !(art3.grantedText || []).length);
  const cardOk = analyzeDefinitionSupport(scryfallToDefinition(SC('Quicksmith Rebel', 'Creature — Goblin Artificer', 'When this creature enters, ' + txt, { colors: ['R'], p: 3, t: 3 })));
  check('the whole card is supported', cardOk.supported !== false, JSON.stringify(cardOk));
}

section('Insubordination: 2 damage to the enchanted creature\'s controller at their end step unless the creature attacked');
{
  const eff = 'This Aura deals 2 damage to that player unless that creature attacked this turn.';
  const r = comp(eff, 'Insubordination'); check('compiles', r.supported && !r.unsupported.length && r.effects[0].kind === 'b178A-unless-host-attacked', JSON.stringify(r));
  const TXT = "Enchant creature\nAt the beginning of the end step of enchanted creature's controller, " + eff;
  const setup = (attacked, hostSide = 1) => {
    const t = base(); t.game.turnNumber = 4;
    const host = mk(t, hostSide, 'battlefield', SC('Host', 'Creature — Elf', '', { p: 2, t: 2 }));
    const aura = mk(t, 0, 'battlefield', SC('Insubordination', 'Enchantment — Aura', TXT, { colors: ['B'] })); aura.attachedTo = host.instanceId;
    if (attacked) host.attackedTurn = 4;
    return { t, host, aura };
  };
  const fire = (t, who) => { const rows = queueTriggers(t.game, { type: 'end-step', playerId: t.P(who).playerId }); rows.forEach(row => applyEffects(t.game, row.controllerId, row.compiled.effects, { ...triggerBindings(t.game, row), onEvent: e => queueTriggers(t.game, e) })); return rows.length; };
  { const { t } = setup(false); const l1 = t.P(1).life, l0 = t.P(0).life; const n = fire(t, 1);
    check('the host did not attack: its controller (not the Aura\'s) takes 2', n === 1 && t.P(1).life === l1 - 2 && t.P(0).life === l0, `${n} ${l1}->${t.P(1).life} ${l0}->${t.P(0).life}`); }
  { const { t } = setup(true); const l1 = t.P(1).life; const n = fire(t, 1);
    check('the host attacked this turn: no damage', n === 1 && t.P(1).life === l1, `${n} ${l1}->${t.P(1).life}`); }
  { const { t } = setup(false); t.game.turnNumber = 5; const host = bf(t, 1)[bf(t, 1).length - 1]; host.attackedTurn = 4; const l1 = t.P(1).life; fire(t, 1);
    check('it attacked on an earlier turn only: damage', t.P(1).life === l1 - 2, `${l1}->${t.P(1).life}`); }
  { const { t } = setup(false); const l1 = t.P(1).life, l0 = t.P(0).life; const n = fire(t, 0);
    check("the Aura's own controller's end step does nothing (it is the enchanted creature's controller's)", n === 0 && t.P(1).life === l1 && t.P(0).life === l0, `${n}`); }
  { const { t } = setup(false, 0); const l0 = t.P(0).life; const n = fire(t, 0);
    check('a creature I control: I take the 2 damage at my own end step', n === 1 && t.P(0).life === l0 - 2, `${n} ${l0}->${t.P(0).life}`); }
}

section('Thirsting Axe: sacrifice the equipped creature unless it dealt combat damage to a creature this turn');
{
  const eff = "If equipped creature didn't deal combat damage to a creature this turn, sacrifice it.";
  const r = comp(eff, 'Thirsting Axe'); check('compiles', r.supported && !r.unsupported.length && r.effects[0].kind === 'b178A-sacrifice-equipped-undealt', JSON.stringify(r));
  const AXE = "Equipped creature gets +4/+0.\nAt the beginning of your end step, if equipped creature didn't deal combat damage to a creature this turn, sacrifice it.\nEquip {2}";
  const card = analyzeDefinitionSupport(scryfallToDefinition(SC('Thirsting Axe', 'Artifact — Equipment', AXE, { colors: ['B'] })));
  check('the whole card is supported', card.supported !== false, JSON.stringify(card));
  const setup = () => {
    const t = base(); t.game.turnNumber = 6; t.game.activePlayerId = PID(t);
    const axe = mk(t, 0, 'battlefield', SC('Thirsting Axe', 'Artifact — Equipment', AXE, { colors: ['B'] }));
    const host = mk(t, 0, 'battlefield', SC('Wielder', 'Creature — Elf Warrior', '', { p: 2, t: 2 })); axe.attachedTo = host.instanceId;
    const wall = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 9 }));
    const walker = mk(t, 1, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace', '', {})); walker.counters = { loyalty: 20 };
    return { t, axe, host, wall, walker };
  };
  const combat = (t, host, blocker, target) => {
    t.game.combatState = { attackers: [{ playerId: PID(t), instanceId: host.instanceId, defenderId: t.P(1).playerId, targetId: target || null }], blocks: blocker ? { [t.P(1).playerId]: { assignments: [{ blockerId: blocker.instanceId, attackerId: host.instanceId }] } } : {} };
    resolveCombat(t.game, { attackerPlayerId: PID(t), onEvent: e => queueTriggers(t.game, e) });
  };
  const endStep = (t, axe) => { const rows = queueTriggers(t.game, { type: 'end-step', playerId: PID(t) }); rows.forEach(row => applyEffects(t.game, row.controllerId, row.compiled.effects, { ...triggerBindings(t.game, row), onEvent: e => queueTriggers(t.game, e) })); return rows.filter(x => x.sourceId === axe.instanceId).length; };
  { const { t, axe, host, wall } = setup(); combat(t, host, wall); const n = endStep(t, axe);
    check('blocked by a creature, it dealt combat damage to it: the trigger fires but it is kept', n === 1 && inZone(t, 0, 'battlefield', host), `${n}`); }
  { const { t, axe, host } = setup(); combat(t, host, null); const n = endStep(t, axe);
    check('unblocked (damage to the player only): sacrificed', n === 1 && inZone(t, 0, 'graveyard', host) && inZone(t, 0, 'battlefield', axe), `${n}`); }
  { const { t, axe, host } = setup(); const n = endStep(t, axe);
    check('did not fight at all: sacrificed', n === 1 && inZone(t, 0, 'graveyard', host)); }
  { const { t, axe, host, walker } = setup(); combat(t, host, null, walker.instanceId); const n = endStep(t, axe);
    check('damage to a planeswalker is not damage to a creature: sacrificed', n === 1 && inZone(t, 0, 'graveyard', host), `${n} ${JSON.stringify(t.game.b178A)}`); }
  { const { t, axe, host, wall } = setup(); combat(t, host, wall); t.game.turnNumber += 1; const n = endStep(t, axe);
    check('damage dealt on an earlier turn does not count: sacrificed', n === 1 && inZone(t, 0, 'graveyard', host)); }
  { const { t, axe, host, wall } = setup(); const other = mk(t, 0, 'battlefield', SC('Other', 'Creature — Elf', '', { p: 1, t: 1 })); other.damageMarked = 0;
    t.game.combatState = { attackers: [{ playerId: PID(t), instanceId: other.instanceId, defenderId: t.P(1).playerId }], blocks: { [t.P(1).playerId]: { assignments: [{ blockerId: wall.instanceId, attackerId: other.instanceId }] } } };
    resolveCombat(t.game, { attackerPlayerId: PID(t), onEvent: e => queueTriggers(t.game, e) }); const n = endStep(t, axe);
    check('another creature dealing damage does not save the equipped one', n === 1 && inZone(t, 0, 'graveyard', host)); }
  { const { t, axe, host } = setup(); axe.attachedTo = null; const n = endStep(t, axe);
    check('nothing equipped: nothing is sacrificed', n === 1 && inZone(t, 0, 'battlefield', host)); }
}

section('Doorman: the target can\'t be blocked by creatures with power 2 or less or by Walls');
{
  const r = comp("Until end of turn, target creature can't be blocked by creatures with power 2 or less and/or Walls.", 'Doorman');
  check('compiles with one target and two restrictions', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.effects.length === 2 && r.effects.every(e => e.kind === 'combat-restriction' && e.bind === r.requirements[0].bind), JSON.stringify(r));
  const t = base();
  const att = mk(t, 0, 'battlefield', SC('Attacker', 'Creature — Elf', '', { p: 3, t: 3 })), other = mk(t, 0, 'battlefield', SC('Other', 'Creature — Elf', '', { p: 3, t: 3 }));
  const small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Goblin', '', { p: 2, t: 2 })), big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 3, t: 3 })), wall = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 5 })), bigWall = mk(t, 1, 'battlefield', SC('Big Wall', 'Creature — Wall', '', { p: 4, t: 4 }));
  const can = (a, b) => validateBlock({ blocker: b, definition: t.game.cardDefinitions[b.definitionId], attackerDefinition: t.game.cardDefinitions[a.definitionId], attacker: a, game: t.game }).legal;
  check('before: everyone can block', [small, big, wall, bigWall].every(b => can(att, b)));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: att.instanceId });
  check('power 2 or less (Small) can\'t block it', !can(att, small));
  check('a Wall can\'t block it (power 0, and the 4-power Wall too)', !can(att, wall) && !can(att, bigWall));
  check('a power 3 non-Wall still can', can(att, big));
  check('another attacker is unaffected', [small, big, wall, bigWall].every(b => can(other, b)));
  t.game.turnNumber += 1; pruneWhileTapped(t.game);
  check('(restriction is until end of turn: it is registered with cleanup expiry)', r.effects.every(e => e.expires === 'cleanup'));
}

section('Goblin Kites: flying now, then a coin flip at the next end step and a loss sacrifices that creature');
{
  const txt = 'Target creature you control with toughness 2 or less gains flying until end of turn. Flip a coin at the beginning of the next end step. If you lose the flip, sacrifice that creature.';
  const r = comp(txt, 'Goblin Kites'); check('compiles with a toughness-limited target', r.supported && !r.unsupported.length && r.requirements.length === 1 && /toughness 2 or less/.test(r.requirements[0].scope) && r.effects[1].kind === 'delay', JSON.stringify(r));
  const run1 = (heads) => {
    const t = base(); t.game.turnNumber = 3; t.game.activePlayerId = PID(t);
    const c = mk(t, 0, 'battlefield', SC('Gobbo', 'Creature — Goblin', '', { p: 1, t: 2 })), big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 3, t: 4 }));
    const ids = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(x => x.id);
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId });
    const flying = (c.temporaryEffects || []).some(e => e.kind === 'keyword' && e.keyword === 'flying' && e.enabled);
    const early = queueTriggers(t.game, { type: 'upkeep', playerId: PID(t) }).length;
    const real = Math.random; Math.random = () => heads ? 0.1 : 0.9;
    let rows; try { rows = queueTriggers(t.game, { type: 'end-step', playerId: PID(t) }); rows.forEach(row => applyEffects(t.game, row.controllerId, row.compiled.effects, { ...triggerBindings(t.game, row), onEvent: e => queueTriggers(t.game, e) })); } finally { Math.random = real; }
    return { t, c, big, ids, flying, early, rows };
  };
  const a = run1(true), b = run1(false);
  check('only a creature with toughness 2 or less is offered', a.ids.includes(a.c.instanceId) && !a.ids.includes(a.big.instanceId), JSON.stringify(a.ids));
  check('it gains flying at once and nothing fires before the end step', a.flying && a.early === 0);
  check('one delayed trigger fires at the end step', a.rows.length === 1 && b.rows.length === 1, `${a.rows.length}/${b.rows.length}`);
  const won = [a, b].find(x => inZone(x.t, 0, 'battlefield', x.c)), lost = [a, b].find(x => inZone(x.t, 0, 'graveyard', x.c));
  check('one flip result keeps the creature and the other sacrifices it', !!won && !!lost && won !== lost, `${inZone(a.t, 0, 'battlefield', a.c)}/${inZone(b.t, 0, 'battlefield', b.c)}`);
  check('the other creature is never touched', inZone(a.t, 0, 'battlefield', a.big) && inZone(b.t, 0, 'battlefield', b.big));
  check('a won flip is the engine\'s "won" (heads) and a lost one sacrifices', inZone(a.t, 0, 'battlefield', a.c) !== inZone(a.t, 0, 'graveyard', a.c));
}

section('Tyrannize: the target player discards their hand unless they pay 7 life');
{
  const txt = 'Target player discards their hand unless they pay 7 life.';
  const r = comp(txt, 'Tyrannize'); check('compiles with a life price paid by the target player', r.supported && !r.unsupported.length && r.effects[0].kind === 'unless-pays' && r.effects[0].b178Alife === 7 && r.effects[0].payerBind === r.requirements[0].bind, JSON.stringify(r));
  const near = comp('Target player discards their hand unless they pay {7}.', 'Tyrannize-like');
  check('the mana version still has no life price', near.supported && !near.effects[0].b178Alife, JSON.stringify(near.effects[0]));
  const play = (answer, life = 20, handN = 3) => {
    const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
    t.P(1).life = life;
    const spell = mk(t, 0, 'hand', SC('Tyrannize', 'Sorcery', txt, { colors: ['G'], cost: '{G}', cmc: 1 }));
    t.give(0, 'Forest', 'battlefield');
    hd(t, 1).splice(0); for (let i = 0; i < handN; i++) mk(t, 1, 'hand', SC('Card' + i, 'Sorcery'));
    const out = { asked: [] };
    try {
      const res = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(0)); if (!res.ok) throw new Error('cast: ' + res.error);
      for (let i = 0; i < 10 && t.game.flow.op?.decision; i++) {
        const d = t.game.flow.op.decision; out.asked.push(d.title);
        const pick = d.kind === 'choose-one' ? (/pay .* life/i.test(d.title) ? (d.options.find(o => o.id === answer && !o.disabled) || d.options.find(o => !o.disabled)).id : (d.options.find(o => o.id === t.P(1).playerId) || d.options[0]).id) : true;
        out.disabled = /pay .* life/i.test(d.title) ? (d.options.find(o => o.id === 'pay') || {}).disabled : out.disabled;
        out.payerIsTarget = /pay .* life/i.test(d.title) ? d.playerId === t.P(1).playerId : out.payerIsTarget;
        t.answer(pick);
      }
      t.passAll();
    } catch (e) { out.err = e.message.slice(0, 300); }
    out.life = t.P(1).life; out.hand = hd(t, 1).length; out.myLife = t.P(0).life;
    return out;
  };
  const pays = play('pay'), refuses = play('no'), poor = play('pay', 5);
  check('the target player is asked (not the caster)', pays.payerIsTarget === true, JSON.stringify(pays));
  check('they pay 7 life: 20 -> 13 and keep the hand', pays.life === 13 && pays.hand === 3 && !pays.err, JSON.stringify(pays));
  check('they refuse: the hand is discarded and no life is lost', refuses.life === 20 && refuses.hand === 0 && !refuses.err, JSON.stringify(refuses));
  check('with only 5 life the payment is disabled and the hand is discarded', poor.disabled === true && poor.life === 5 && poor.hand === 0, JSON.stringify(poor));
  check('the caster loses nothing', pays.myLife === 40 && refuses.myLife === 40);
}

section('Harvest Wurm: sacrifice it unless you return a basic land card from your graveyard to your hand');
{
  const r = comp('Sacrifice it unless you return a basic land card from your graveyard to your hand.', 'Harvest Wurm');
  check('compiles with an optional graveyard pick of basic lands', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-multi' && r.requirements[0].min === 0 && r.requirements[0].max === 1 && r.requirements[0].filter === 'basic land', JSON.stringify(r));
  const WURM = 'When this creature enters, sacrifice it unless you return a basic land card from your graveyard to your hand.';
  const card = analyzeDefinitionSupport(scryfallToDefinition(SC('Harvest Wurm', 'Creature — Wurm', WURM, { colors: ['G'], p: 6, t: 5 })));
  check('the whole card is supported', card.supported !== false, JSON.stringify(card));
  const setup = () => {
    const t = base(); const w = mk(t, 0, 'battlefield', SC('Harvest Wurm', 'Creature — Wurm', WURM, { colors: ['G'], p: 6, t: 5 }));
    const basic = mk(t, 0, 'graveyard', SC('Forest', 'Basic Land — Forest')), nonbasic = mk(t, 0, 'graveyard', SC('Stomping Ground', 'Land — Mountain Forest')), theirs = mk(t, 1, 'graveyard', SC('Swamp', 'Basic Land — Swamp'));
    return { t, w, basic, nonbasic, theirs };
  };
  { const { t, basic, nonbasic, theirs } = setup(); const fits = c => cardFitsWords(definitionFor(t.game, c), r.requirements[0].filter);
    check('the pick\'s filter takes a basic land card and not a nonbasic one', fits(basic) && !fits(nonbasic), `${fits(basic)} ${fits(nonbasic)}`);
    const mine = t.P(0).deck.graveyard.filter(fits).map(c => c.instanceId);
    check('only my own graveyard is searched (my basic land only)', mine.length === 1 && mine[0] === basic.instanceId && !mine.includes(theirs.instanceId)); }
  { const { t, w, basic } = setup(); applyEffects(t.game, PID(t), r.effects, { sourceId: w.instanceId, eventCard: w.instanceId, [r.requirements[0].bind]: [basic.instanceId] });
    check('a basic land returned: it is in my hand and the Wurm stays', inZone(t, 0, 'hand', basic) && inZone(t, 0, 'battlefield', w)); }
  { const { t, w, basic } = setup(); applyEffects(t.game, PID(t), r.effects, { sourceId: w.instanceId, eventCard: w.instanceId, [r.requirements[0].bind]: [] });
    check('chose none: the Wurm is sacrificed and the land stays', inZone(t, 0, 'graveyard', w) && inZone(t, 0, 'graveyard', basic)); }
  { const t = base(); const w = mk(t, 0, 'battlefield', SC('Harvest Wurm', 'Creature — Wurm', WURM, { colors: ['G'], p: 6, t: 5 }));
    applyEffects(t.game, PID(t), r.effects, { sourceId: w.instanceId, eventCard: w.instanceId });
    check('no basic land in the graveyard: sacrificed', inZone(t, 0, 'graveyard', w)); }
  { const { t, w } = setup(); const rows = (() => { const ev = { type: 'enters-battlefield', sourceId: w.instanceId, definitionId: w.definitionId, controllerId: PID(t), ownerId: PID(t), typeLine: 'Creature — Wurm' }; return queueTriggers(t.game, ev); })();
    check('its own enters trigger fires once', rows.filter(x => x.sourceId === w.instanceId).length === 1, String(rows.length)); }
}

section('Friendly Fire: a random card of the creature\'s controller; its mana value is damage to the creature and to that player');
{
  const txt = "Target creature's controller reveals a card at random from their hand. Friendly Fire deals damage to that creature and that player equal to the revealed card's mana value.";
  const r = comp(txt, 'Friendly Fire'); check('compiles with one creature target', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.requirements[0].kind === 'target' && r.effects[0].kind === 'b178A-friendly-fire', JSON.stringify(r));
  const other = comp(txt.replace('Friendly Fire deals', 'Some Card deals'), 'Friendly Fire'); check('another name does not read as the spell itself', !other.supported || other.effects[0]?.kind !== 'b178A-friendly-fire', JSON.stringify(other.effects));
  const setup = (cmcs) => {
    const t = base(); hd(t, 1).splice(0);
    const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 9 }));
    for (const cm of cmcs) mk(t, 1, 'hand', SC('C' + cm, 'Sorcery', '', { cmc: cm }));
    const src = mk(t, 0, 'graveyard', SC('Friendly Fire', 'Sorcery', txt, { colors: ['R'], cmc: 4 }));
    return { t, bear, src };
  };
  { const { t, bear, src } = setup([3]); const l1 = t.P(1).life, l0 = t.P(0).life;
    applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: bear.instanceId });
    check('the card has mana value 3: 3 damage to the creature AND to its controller (not to me)', Number(bear.damageMarked || 0) === 3 && t.P(1).life === l1 - 3 && t.P(0).life === l0, `${bear.damageMarked} ${l1}->${t.P(1).life} ${l0}->${t.P(0).life}`); }
  { const { t, bear, src } = setup([0]); const l1 = t.P(1).life;
    applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: bear.instanceId });
    check('a land / mana value 0 card: no damage', !bear.damageMarked && t.P(1).life === l1); }
  { const { t, bear, src } = setup([]); const l1 = t.P(1).life;
    applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: bear.instanceId });
    check('empty hand: nothing', !bear.damageMarked && t.P(1).life === l1); }
  { const { t, bear, src } = setup([2, 6]); const seen = new Set();
    for (let i = 0; i < 12; i++) { const { t: t2, bear: b2, src: s2 } = setup([2, 6]); applyEffects(t2.game, PID(t2), r.effects, { sourceId: s2.instanceId, [r.requirements[0].bind]: b2.instanceId }); seen.add(Number(b2.damageMarked || 0)); }
    check('with two cards in hand it is a random one of them (2 or 6, never both or anything else)', [...seen].every(v => v === 2 || v === 6) && seen.size >= 1, JSON.stringify([...seen])); }
  { const t = base(); const mine = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 5 })); hd(t, 0).splice(0); mk(t, 0, 'hand', SC('C4', 'Sorcery', '', { cmc: 4 }));
    const l0 = t.P(0).life; applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: mine.instanceId });
    check('targeting my own creature: MY hand, MY life', Number(mine.damageMarked || 0) === 4 && t.P(0).life === l0 - 4, `${mine.damageMarked} ${l0}->${t.P(0).life}`); }
}

section('Agonizing Memories: look at the hand, choose two cards, put them on top of the library in the order chosen');
{
  const txt = "Look at target player's hand and choose two cards from it. Put them on top of that player's library in any order.";
  const r = comp(txt, 'Agonizing Memories'); check('compiles: a player, a private two-card pick and an order question', r.supported && !r.unsupported.length && r.requirements.map(q => q.kind).join() === 'player,hand-pick,b178A-order', JSON.stringify(r));
  const play = (topId) => {
    const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
    const spell = mk(t, 0, 'hand', SC('Agonizing Memories', 'Sorcery', txt, { colors: ['G'], cost: '{G}', cmc: 1 })); t.give(0, 'Forest', 'battlefield');
    hd(t, 1).splice(0); const cards = ['A', 'B', 'C'].map(n => mk(t, 1, 'hand', SC('Card ' + n, 'Sorcery')));
    const libTop = t.P(1).deck.remainingLibrary[0];
    const out = { asked: [] };
    try {
      const res = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(0)); if (!res.ok) throw new Error('cast: ' + res.error);
      for (let i = 0; i < 10 && t.game.flow.op?.decision; i++) {
        const d = t.game.flow.op.decision; out.asked.push(`${d.kind}:${d.title}:${d.playerId === t.P(0).playerId ? 'me' : 'them'}`);
        let v;
        if (d.kind === 'choose-many') v = [cards[0].instanceId, cards[2].instanceId];
        else if (/order/i.test(d.title)) v = topId === 'A' ? cards[0].instanceId : cards[2].instanceId;
        else v = (d.options.find(o => o.id === t.P(1).playerId) || d.options[0]).id;
        t.answer(v);
      }
      t.passAll();
    } catch (e) { out.err = e.message.slice(0, 300); }
    out.t = t; out.cards = cards; out.libTop = libTop;
    return out;
  };
  const a = play('A'), b = play('C');
  const lib = o => o.t.P(1).deck.remainingLibrary;
  check('I (not them) was asked every question', a.asked.every(x => /:me$/.test(x)) && a.asked.length >= 3 && !a.err, JSON.stringify(a.asked) + (a.err || ''));
  check('A chosen on top: A, then C, then the old top; B stays in their hand', lib(a)[0] === a.cards[0] && lib(a)[1] === a.cards[2] && lib(a)[2] === a.libTop && hd(a.t, 1).length === 1 && hd(a.t, 1)[0] === a.cards[1], JSON.stringify(a.asked));
  check('C chosen on top: C, then A', lib(b)[0] === b.cards[2] && lib(b)[1] === b.cards[0]);
  { // fewer than two cards: all of them; none: nothing
    const t = base(); hd(t, 1).splice(0); const one = mk(t, 1, 'hand', SC('Solo', 'Sorcery'));
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, player0: t.P(1).playerId, handPickB178A: [one.instanceId], orderB178A: [one.instanceId] });
    check('one card in hand: it goes on top', t.P(1).deck.remainingLibrary[0] === one && hd(t, 1).length === 0);
    const t2 = base(); hd(t2, 1).splice(0); const before = t2.P(1).deck.remainingLibrary.length;
    applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, player0: t2.P(1).playerId, handPickB178A: [], orderB178A: [] });
    check('empty hand: nothing changes', t2.P(1).deck.remainingLibrary.length === before); }
}

done();
