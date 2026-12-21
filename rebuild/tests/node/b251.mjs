// Phase 15 batch 50 (agent A): Warcry Phoenix, The Neutrinos, Rebuild the City, Don & Raph, The Archimandrite, Portcullis, Captain Burnham, Not Forgotten, Vhati il-Dal.
//   node tests/node/b251.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(251);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { affinityGrantB160A } from '../../src/engine/effects-b160A.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { validateRequiredAttackers, validateBlock } from '../../src/engine/rules.js';
import { effectivePower, effectiveToughness, cardHasKeyword, combatDamagePowerB134C } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, layout: 'normal', legalities: {}, image_uris: null, rarity: 'rare', set: 'tst', collector_number: String(uid) });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b251-def-${++uid}`;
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
const ON = t => e => queueTriggers(t.game, e);
const named = (t, i, n) => t.P(i).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === n);
const drain = t => { for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); };

const asCard = (t, name, text) => { const c = t.hand(0, name); t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], oracleText: text }; return c; };
const pid = (t, i) => t.P(i).playerId;
const cdef = (t, c) => t.game.cardDefinitions[c.definitionId];
const inZone = (t, i, z, c) => (t.P(i).deck[z] || []).some(x => x.instanceId === c.instanceId);
const startCombat = (t, atkCards) => {
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: atkCards.map(c => ({ playerId: pid(t, 0), instanceId: c.instanceId, defenderId: pid(t, 1), targetId: null, blocksConfirmed: false })), defenders: [pid(t, 1)], blocks: {} };
};

section('Warcry Phoenix: pay {2}{R}, return tapped and attacking');
{
  const r = comp('you may pay {2}{R}. If you do, return this card from your graveyard to the battlefield tapped and attacking.', 'Warcry Phoenix');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const paid of [true, false]) {
    const t = base();
    const ph = mk(t, 0, 'graveyard', SC('Warcry Phoenix', 'Creature — Phoenix', '', { p: 3, t: 2 }));
    const a1 = mk(t, 0, 'battlefield', SC('A1', 'Creature — Elf', '', { p: 1, t: 1 }));
    startCombat(t, [a1]);
    applyEffects(t.game, pid(t, 0), r.effects, { sourceId: ph.instanceId, mayPaid: paid });
    const onBf = inZone(t, 0, 'battlefield', ph), att = (t.game.combatState.attackers || []).some(a => a.instanceId === ph.instanceId);
    check(paid ? 'paid: returns tapped' : 'not paid: stays in graveyard', paid ? onBf && t.P(0).deck.battlefield.find(c => c.instanceId === ph.instanceId).tapped === true : !onBf && inZone(t, 0, 'graveyard', ph));
    check(paid ? 'paid: is attacking the same player' : 'not paid: not attacking', paid ? att && t.game.combatState.attackers.find(a => a.instanceId === ph.instanceId).defenderId === pid(t, 1) : !att);
  }
  { const t = base(); const ph = mk(t, 0, 'battlefield', SC('Warcry Phoenix', 'Creature — Phoenix', '', { p: 3, t: 2 }));
    applyEffects(t.game, pid(t, 0), r.effects, { sourceId: ph.instanceId, mayPaid: true });
    check('already on the battlefield: nothing happens', inZone(t, 0, 'battlefield', ph) && !(t.game.combatState?.attackers || []).length); }
}

section('The Neutrinos: exile up to one creature you own, return it tapped and attacking');
{
  const r = comp('exile up to one target creature you own, then return it to the battlefield under your control tapped and attacking.', 'The Neutrinos');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  check('target is optional and "you own"', r.requirements.length === 1 && r.requirements[0].optional === true && /you own/.test(r.requirements[0].scope));
  const t = base();
  const neu = mk(t, 0, 'battlefield', SC('The Neutrinos', 'Creature — Rodent', '', { p: 2, t: 2 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  bear.counters = { '+1/+1': 2 };
  startCombat(t, [neu]);
  const bind = r.effects[0].bind;
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: neu.instanceId, [bind]: bear.instanceId });
  const back = t.P(0).deck.battlefield.find(c => c.instanceId === bear.instanceId);
  check('returned tapped, counters gone (new object)', back && back.tapped === true && !Object.values(back.counters || {}).some(v => v > 0), JSON.stringify(back?.counters));
  check('attacking the defender of the trigger', t.game.combatState.attackers.some(a => a.instanceId === bear.instanceId && a.defenderId === pid(t, 1)));
  // none chosen
  const t2 = base(); const n2 = mk(t2, 0, 'battlefield', SC('The Neutrinos', 'Creature — Rodent', '', { p: 2, t: 2 })); startCombat(t2, [n2]);
  applyEffects(t2.game, pid(t2, 0), r.effects, { sourceId: n2.instanceId });
  check('no target: nothing changes', t2.game.combatState.attackers.length === 1);
  // an opponent's creature is not yours
  const t3 = base(); const n3 = mk(t3, 0, 'battlefield', SC('The Neutrinos', 'Creature — Rodent', '', { p: 2, t: 2 })); const theirs = mk(t3, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 })); startCombat(t3, [n3]);
  applyEffects(t3.game, pid(t3, 0), r.effects, { sourceId: n3.instanceId, [bind]: theirs.instanceId });
  check('not owned by you: left alone', inZone(t3, 1, 'battlefield', theirs) && t3.game.combatState.attackers.length === 1);
}

section('Rebuild the City: three 3/3 vigilance menace creature copies of a land');
{
  const r = comp("Choose target land. Create three tokens that are copies of it, except they're 3/3 creatures in addition to their other types and they have vigilance and menace.", 'Rebuild the City');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  check('plain "copies of it" without a chosen land stays unread', !comp("Create three tokens that are copies of it, except they're 3/3 creatures in addition to their other types and they have vigilance and menace.").supported);
  const t = base();
  const land = mk(t, 1, 'battlefield', SC('Hallowed Fountain', 'Land — Plains Island', '{T}: Add {W} or {U}.'));
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, [r.effects[0].bind]: land.instanceId });
  const toks = t.P(0).deck.battlefield.filter(c => c.token);
  check('three tokens for you', toks.length === 3, `${toks.length}`);
  const d = cdef(t, toks[0]);
  check('Land Creature type kept', /Land/.test(d.typeLine) && /Creature/.test(d.typeLine), d.typeLine);
  check('3/3', effectivePower(toks[0], d, t.game) === 3 && effectiveToughness(toks[0], d, t.game) === 3);
  check('vigilance and menace', cardHasKeyword(toks[0], d, 'vigilance', t.game) && cardHasKeyword(toks[0], d, 'menace', t.game), JSON.stringify(d.keywords));
}

section('Don & Raph: the next noncreature spell has affinity for artifacts');
{
  const r = comp('the next noncreature spell you cast this turn has affinity for artifacts.', 'Don & Raph, Hard Science');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base();
  for (let k = 0; k < 3; k++) mk(t, 0, 'battlefield', SC(`Art${k}`, 'Artifact'));
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null });
  const me = t.P(0);
  const g = (me.temporaryPermissions || []).filter(x => x.kind === 'next-spell-keyword' && x.keyword === 'affinity-artifacts');
  check('a grant is stored', g.length === 1 && g[0].noncreature === true);
  const sorc = SC('Big Spell', 'Sorcery', '', { cmc: 5 }), crea = SC('Big Guy', 'Creature — Giant', '', { cmc: 5, p: 5, t: 5 });
  check('affinity counts your artifacts for a sorcery', affinityGrantB160A(t.game, me, scryfallToDefinition(sorc)) === 3);
  check('a creature spell gets nothing', affinityGrantB160A(t.game, me, scryfallToDefinition(crea)) === 0);
  check('the opponent gets nothing', affinityGrantB160A(t.game, t.P(1), scryfallToDefinition(sorc)) === 0);
}

section('The Archimandrite: vigilance and +X/+0 for the life gained');
{
  const r = comp('each Advisor, Artificer, and Monk you control gains vigilance and gets +X/+0 until end of turn, where X is the amount of life you gained.', 'The Archimandrite');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base();
  const mon = mk(t, 0, 'battlefield', SC('Monkey Monk', 'Creature — Human Monk', '', { p: 2, t: 2 }));
  const art = mk(t, 0, 'battlefield', SC('Tinker', 'Creature — Artificer', '', { p: 1, t: 1 }));
  const elf = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  const their = mk(t, 1, 'battlefield', SC('Their Monk', 'Creature — Monk', '', { p: 1, t: 1 }));
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, eventAmount: 4 });
  check('Monk +4/+0 and vigilance', effectivePower(mon, cdef(t, mon), t.game) === 6 && cardHasKeyword(mon, cdef(t, mon), 'vigilance', t.game));
  check('Artificer +4/+0', effectivePower(art, cdef(t, art), t.game) === 5);
  check('an Elf is untouched', effectivePower(elf, cdef(t, elf), t.game) === 1 && !cardHasKeyword(elf, cdef(t, elf), 'vigilance', t.game));
  check("their Monk is untouched", effectivePower(their, cdef(t, their), t.game) === 1);
}

section('Portcullis: exile a creature entering when two or more others are out, until it leaves');
{
  const r = comp("if there are two or more other creatures on the battlefield, exile that creature. Return that card to the battlefield under its owner's control when this artifact leaves the battlefield.", 'Portcullis');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const others of [1, 2]) {
    const t = base();
    const por = mk(t, 0, 'battlefield', SC('Portcullis', 'Artifact', '', { cmc: 4 }));
    for (let k = 0; k < others; k++) mk(t, 1, 'battlefield', SC(`Other${k}`, 'Creature — Bear', '', { p: 1, t: 1 }));
    const ent = mk(t, 1, 'battlefield', SC('Entering', 'Creature — Elf', '', { p: 1, t: 1 }));
    applyEffects(t.game, pid(t, 0), r.effects, { sourceId: por.instanceId, thatCard: ent.instanceId, eventCard: ent.instanceId });
    const exiled = (t.P(1).deck.exile || []).some(c => c.instanceId === ent.instanceId) || !inZone(t, 1, 'battlefield', ent);
    check(`${others} other creature(s): ${others >= 2 ? 'exiled' : 'stays'}`, others >= 2 ? exiled : inZone(t, 1, 'battlefield', ent));
    if (others >= 2) {
      moveCard(t.game, por.instanceId, 'graveyard', { onEvent: ON(t) });
      check('returns when the artifact leaves', inZone(t, 1, 'battlefield', ent) && !t.P(1).deck.exile?.some(c => c.instanceId === ent.instanceId));
    }
  }
}

section('Captain Burnham: short name, second resolution grows');
{
  const r = comp('Captain Burnham deals 1 damage to each opponent. If this is the second time this ability has resolved this turn, put a +1/+1 counter on Captain Burnham.', 'Captain Michael Burnham');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  check('another card with that wording is not read by this', !comp('Captain Burnham deals 1 damage to each opponent. If this is the second time this ability has resolved this turn, put a +1/+1 counter on Captain Burnham.', 'Someone Else').supported);
}

section('Not Forgotten: top or bottom of its owner\'s library, then a Spirit');
{
  const r = comp('Put target card from a graveyard on your choice of the top or bottom of its owner\'s library. Create a 1/1 white Spirit creature token with flying.', 'Not Forgotten');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  check('asks for a card and a top/bottom answer', r.requirements.some(q => q.kind === 'graveyard-target') && r.requirements.some(q => q.kind === 'yes-no'));
  for (const top of [true, false]) {
    const t = base();
    const gy = mk(t, 1, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    const yn = r.requirements.find(q => q.kind === 'yes-no').bind, gb = r.requirements.find(q => q.kind === 'graveyard-target').bind;
    applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, [gb]: gy.instanceId, [yn]: top });
    const lib = t.P(1).deck.remainingLibrary;
    check(top ? 'top of its OWNER\'s library' : 'bottom of its owner\'s library', top ? lib[0]?.instanceId === gy.instanceId : lib[lib.length - 1]?.instanceId === gy.instanceId);
    check('a Spirit token is made either way', named(t, 0, 'Spirit').length === 1);
  }
}

section('Vhati il-Dal: base power 1 or base toughness 1');
{
  const r = comp('Until end of turn, target creature has base power 1 or base toughness 1.', 'Vhati il-Dal');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const tb = r.requirements.find(q => q.kind === 'target').bind, yn = r.requirements.find(q => q.kind === 'yes-no').bind;
  for (const pow of [true, false]) {
    const t = base();
    const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 6 }));
    applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, [tb]: big.instanceId, [yn]: pow });
    const od = withOverlay(big, cdef(t, big)), p = effectivePower(big, od, t.game), tt = effectiveToughness(big, od, t.game);
    check(pow ? 'power 1, toughness stays 6' : 'toughness 1, power stays 5', pow ? p === 1 && tt === 6 : p === 5 && tt === 1, `${p}/${tt}`);
  }
}

section('Trigger: The Archimandrite (life gained)');
{
  const t = base();
  const arch = mk(t, 0, 'battlefield', SC('The Archimandrite', 'Legendary Creature — Human Advisor', 'Whenever you gain life, each Advisor, Artificer, and Monk you control gains vigilance and gets +X/+0 until end of turn, where X is the amount of life you gained.', { p: 3, t: 3 }));
  const before = effectivePower(arch, cdef(t, arch), t.game);
  queueTriggers(t.game, { type: 'life-gained', playerId: pid(t, 0), controllerId: pid(t, 0), amount: 3 });
  const n = t.game.pendingTriggers.length;
  drain(t);
  check('a life-gain trigger is queued and resolves', n >= 1);
  check('the Advisor got +3/+0 from the real event', effectivePower(arch, cdef(t, arch), t.game) === before + 3, `${before} -> ${effectivePower(arch, cdef(t, arch), t.game)}`);
}


done();
