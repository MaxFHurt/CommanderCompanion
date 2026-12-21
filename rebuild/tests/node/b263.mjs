// Phase 15 batch 54 (agent A): Shrine of Limitless Power, Hour of Glory, Blinding Beam (effects-b164A.js).   node tests/node/b263.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(263);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { castText } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b263-def-${++uid}`;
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

section('Shrine of Limitless Power: one discard per charge counter, counted before the sacrifice');
{
  const SHRINE = 'At the beginning of your upkeep and whenever you cast a black spell, put a charge counter on this artifact.\n{4}, {T}, Sacrifice this artifact: Target player discards a card for each charge counter on this artifact.';
  const r = comp('Target player discards a card for each charge counter on this artifact.', 'Shrine of Limitless Power');
  check('reads', r.supported && !r.unsupported.length && r.effects.length === 1 && r.effects[0].kind === 'discard', JSON.stringify(r));
  check('a different counter stays by hand', !comp('Target player discards a card for each age counter on this artifact.').supported);
  const play = n => {
    const t = base(); t.autoPass = true;
    const sh = mk(t, 0, 'battlefield', SC('Shrine of Limitless Power', 'Artifact', SHRINE, { cmc: 3 })); sh.counters = { charge: n };
    for (let i = 0; i < 4; i++) mk(t, 0, 'battlefield', SC('Land' + i, 'Land'));
    for (let i = 0; i < 5; i++) mk(t, 1, 'hand', SC('Victim' + i, 'Sorcery'));
    t.P(1).deck.hand.splice(0, t.P(1).deck.hand.length - 5);
    const ab = t.view(0).players[0].battlefield.find(c => c.id === sh.instanceId).abilities.find(a => /Sacrifice/.test(a.cost || a.text || ''));
    const res = t.do(0, { type: 'activate', instanceId: sh.instanceId, abilityId: ab.id });
    t.passAll();
    let guard = 0;
    while (t.game.flow.op?.decision && guard++ < 8) {
      const d = t.game.flow.op.decision, opts = (d.options || []).map(o => o.id);
      let v;
      if (d.kind === 'choose-many') v = opts.slice(0, d.max ?? d.min ?? 1);
      else if (d.kind === 'number') v = 0;
      else if (/player/i.test(d.kind) || /Target player/i.test(d.title || '')) v = t.P(1).playerId;
      else v = opts[0];
      try { t.answer(v); } catch (e) { break; }
      t.passAll();
    }
    return { t, sh, res };
  };
  const a = play(3);
  check('3 counters: the opponent discards 3 of 5', a.t.P(1).deck.hand.length === 2 && a.t.P(1).deck.graveyard.length >= 3, `${a.t.P(1).deck.hand.length} in hand, ${a.t.P(1).deck.graveyard.length} in graveyard; ${JSON.stringify(a.res?.ok)} ${JSON.stringify(a.t.game.flow.op?.decision && a.t.game.flow.op.decision.kind)}`);
  check('the Shrine was sacrificed', !a.t.P(0).deck.battlefield.some(c => c.instanceId === a.sh.instanceId));
  const b = play(1);
  check('1 counter: the opponent discards 1', b.t.P(1).deck.hand.length === 4, String(b.t.P(1).deck.hand.length));
}

section('Hour of Glory: exile; a God also takes the same-named cards out of its controller\'s hand');
{
  const HOUR = 'Exile target creature. If that creature was a God, its controller reveals their hand and exiles all cards from it with the same name as that creature.';
  const r = comp(HOUR, 'Hour of Glory');
  check('reads', r.supported && !r.unsupported.length && r.effects.length === 1 && r.effects[0].kind === 'b164A-hour-of-glory' && r.requirements.length === 1, JSON.stringify(r));
  check('a different condition stays by hand', !comp('Exile target creature. If that creature was a Zombie, its controller reveals their hand and exiles all cards from it with the same name as that creature.').supported);
  const go = (type, name, copies) => {
    const t = base(), r2 = comp(HOUR, 'Hour of Glory');
    const v = mk(t, 1, 'battlefield', SC(name, type, '', { p: 4, t: 4 }));
    const same = []; for (let i = 0; i < copies; i++) same.push(mk(t, 1, 'hand', SC(name, type, '', { p: 4, t: 4 })));
    const other = mk(t, 1, 'hand', SC('Other Card', 'Creature — Bear', '', { p: 2, t: 2 }));
    const mine = mk(t, 0, 'hand', SC(name, type, '', { p: 4, t: 4 }));
    applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: v.instanceId });
    return { t, v, same, other, mine };
  };
  const a = go('Legendary Creature — God', 'Test God', 2);
  const inEx = (t, i, c) => (t.P(i).deck.exile || []).some(x => x.instanceId === c.instanceId);
  check('God: it is exiled', inEx(a.t, 1, a.v));
  check('God: both same-named cards leave its controller\'s hand, other cards stay', a.same.every(c => inEx(a.t, 1, c)) && a.t.P(1).deck.hand.some(c => c.instanceId === a.other.instanceId));
  check('God: the caster\'s own same-named card stays in hand', a.t.P(0).deck.hand.some(c => c.instanceId === a.mine.instanceId));
  const b = go('Creature — Bear', 'Test Bear', 2);
  check('non-God: exiled, the same-named cards stay in hand', inEx(b.t, 1, b.v) && b.same.every(c => b.t.P(1).deck.hand.some(h => h.instanceId === c.instanceId)));
  const c = go('Creature — God Bear', 'Odd God', 1);
  check('a God among other types counts as a God', c.same.every(x => inEx(c.t, 1, x)));
}

section('Blinding Beam: creatures don\'t untap during target player\'s next untap step');
{
  const r = comp("Creatures don't untap during target player's next untap step.", 'Blinding Beam');
  check('reads', r.supported && !r.unsupported.length && r.effects.length === 1 && r.requirements[0]?.kind === 'player', JSON.stringify(r));
  const BEAM = "Choose one —\n• Tap two target creatures.\n• Creatures don't untap during target player's next untap step.\nEntwine {1}";
  const rep = analyzeDefinitionSupport((d => ({ ...d, oracleText: castText(d.oracleText) }))(scryfallToDefinition(SC('Blinding Beam', 'Instant', BEAM))));
  check('the whole card no longer needs guided resolution', !(rep.unsupported || []).some(u => /guided/i.test(u)), JSON.stringify(rep.unsupported));
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 })), land = mk(t, 1, 'battlefield', SC('Theirs Land', 'Land'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const skips = x => (x.temporaryEffects || []).filter(y => y.kind === 'skip-next-untap').length;
  check('the target player\'s creature is held, not my creature, not their land', skips(theirs) === 1 && skips(mine) === 0 && skips(land) === 0, `${skips(theirs)} ${skips(mine)} ${skips(land)}`);
}

done();
