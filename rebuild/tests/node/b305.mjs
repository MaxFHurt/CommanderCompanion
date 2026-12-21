// Phase 14 batch 68 (agent A): Hisoka, Rise // Fall, Reign of Chaos, Quicksmith Rebel.   node tests/node/b305.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { pruneWhileTapped } from '../../src/engine/combat.js';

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
    check('the ability is usable while the opponent's spell is on the stack', hit.ok && hit.onStack, JSON.stringify(hit));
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

done();
