// Phase 14 batch 59 (agent A): Dusk Legion Sergeant, Splitskin Doll, Ob Nixilis the Adversary, Jenson Carthalion.   node tests/node/b278.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, rarity: 'common', set: 'tst', collector_number: '1', image_uris: {}, legalities: {}, layout: 'normal', object: 'card' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b278-def-${++uid}`;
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
const an = (name, type, text) => analyzeDefinitionSupport({ ...scryfallToDefinition(SC(name, type, text)), definitionId: `an-${++uid}` });
function gather(t, who, text, bindings, answers, name = 'Test Card') {
  const r = comp(text, name), asked = [];
  gatherRequirements(t.game, { player: t.P(who), sourceName: name, cancellable: false }, r.requirements, bindings, (k, mk2) => { const q = mk2(); asked.push(q); return answers(q); });
  return { r, asked };
}
const apply = (t, who, r, bindings) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, ...bindings });

section('Dusk Legion Sergeant: nontoken Vampires you control gain persist');
{
  const t = base();
  const kw = c => hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'persist', t.game);
  const v = mk(t, 0, 'battlefield', SC('Vamp', 'Creature — Vampire', '', { p: 2, t: 2 }));
  const vt = mk(t, 0, 'battlefield', SC('Vamp Token', 'Token Creature — Vampire', '', { p: 2, t: 2 })); vt.token = true;
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const ov = mk(t, 1, 'battlefield', SC('Opp Vamp', 'Creature — Vampire', '', { p: 2, t: 2 }));
  const r = comp('Each nontoken Vampire creature you control gains persist until end of turn.');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  apply(t, 0, r, {});
  check('a nontoken Vampire gains persist', kw(v));
  check('a Vampire token, a Bear and an opposing Vampire do not', !kw(vt) && !kw(bear) && !kw(ov));
  check('whole card is automatic', an('Dusk Legion Sergeant', 'Creature — Vampire Soldier', 'Menace\n{1}{B}, Sacrifice this creature: Each nontoken Vampire creature you control gains persist until end of turn.').supported !== false);
}

section('Splitskin Doll: draw, then discard unless another creature with power 2 or less');
{
  const txt = 'Draw a card. Then discard a card unless you control another creature with power 2 or less.';
  const r = comp(txt);
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const run = (setup) => {
    const t = base(); const doll = mk(t, 0, 'battlefield', SC('Splitskin Doll', 'Creature — Toy', '', { p: 2, t: 1 }));
    setup(t); const h0 = t.P(0).deck.hand.length, g0 = t.P(0).deck.graveyard.length;
    const pick = mk(t, 0, 'hand', SC('Spare', 'Sorcery'));
    const b = { sourceId: doll.instanceId };
    const g = gather(t, 0, txt, b, q => q.options?.[0]?.id ?? pick.instanceId, 'Splitskin Doll');
    apply(t, 0, g.r, b);
    return { hand: t.P(0).deck.hand.length - h0, gy: t.P(0).deck.graveyard.length - g0 };
  };
  const alone = run(() => {});
  check('only the Doll (itself does not count): draws then discards', alone.gy === 1, JSON.stringify(alone));
  const small = run(t => mk(t, 0, 'battlefield', SC('Mouse', 'Creature — Mouse', '', { p: 1, t: 1 })));
  check('another power-1 creature: draws, no discard', small.gy === 0 && small.hand === 2, JSON.stringify(small));
  const big = run(t => mk(t, 0, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 4, t: 4 })));
  check('only a power-4 creature: still discards', big.gy === 1, JSON.stringify(big));
}

section('Ob Nixilis, the Adversary: lose life unless discard, Demon/Devil gain');
{
  const txt = 'Each opponent loses 2 life unless they discard a card. If you control a Demon or Devil, you gain 2 life.';
  const r = comp(txt);
  check('compiles', r.supported && r.requirements.some(q => q.kind === 'b169A-opp-choice'), JSON.stringify(r.unsupported));
  for (const [label, mode, demon] of [['discard', 'discard', false], ['life', 'life', true]]) {
    const t = base(); const foe = t.P(1), me = t.P(0);
    const c = mk(t, 1, 'hand', SC('Spare', 'Sorcery'));
    if (demon) mk(t, 0, 'battlefield', SC('Imp', 'Creature — Demon', '', { p: 1, t: 1 }));
    const l0 = foe.life, m0 = me.life, b = { sourceId: null };
    const g = gather(t, 0, txt, b, q => (q.options.some(o => o.id === 'discard') ? mode : q.options[0].id));
    check(`${label}: the opponent is asked`, g.asked.length >= 1 && g.asked[0].playerId === foe.playerId);
    apply(t, 0, g.r, b);
    if (mode === 'discard') check('discard: card goes, no life lost, no Demon so no gain', foe.deck.graveyard.some(x => x.instanceId === c.instanceId) && foe.life === l0 && me.life === m0, `${l0}->${foe.life}`);
    else check('life: loses 2, keeps the card; the Demon gains 2', foe.life === l0 - 2 && foe.deck.hand.some(x => x.instanceId === c.instanceId) && me.life === m0 + 2, `${l0}->${foe.life}, ${m0}->${me.life}`);
  }
  const t = base(); t.P(1).deck.hand.splice(0); const l0 = t.P(1).life, b = { sourceId: null };
  const g = gather(t, 0, txt, b, q => q.options[0].id); apply(t, 0, g.r, b);
  check('empty hand: not asked, loses the life', g.asked.length === 0 && t.P(1).life === l0 - 2);
}

section('Jenson Carthalion: scry, then a token only if the spell was all colors');
{
  const txt = 'Scry 1. If that spell was all colors, create a 4/4 white Angel creature token with flying and vigilance.';
  const r = comp(txt);
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const [label, colors, n] of [['all five colors', ['W', 'U', 'B', 'R', 'G'], 1], ['four colors', ['W', 'U', 'B', 'R'], 0]]) {
    const t = base(); const spell = mk(t, 0, 'hand', SC('Big Spell', 'Sorcery', '', { colors }));
    t.game.stack = t.game.stack || []; t.game.stack.push({ id: 'st1', kind: 'spell', card: spell, controllerId: t.P(0).playerId });
    const b0 = t.P(0).deck.battlefield.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: spell.instanceId, scry0: { top: [t.P(0).deck.remainingLibrary[0].instanceId], bottom: [] } });
    const angels = t.P(0).deck.battlefield.filter(c => /Angel/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || c.typeLine || '') || c.token).length;
    check(`${label}: ${n ? 'Angel token' : 'no token'}`, t.P(0).deck.battlefield.length - b0 === n, `bf ${b0}->${t.P(0).deck.battlefield.length}`);
  }
}
done();
