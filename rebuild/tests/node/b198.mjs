// (harness copied from b114): conditions (effects-b114.js), "this way" counts, "that many" after an earlier instruction,
// "instead" riders with a pronoun and "remove those counters". Each check plays the wording through the real engine with the
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, cardMatchesFilter } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b198-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;
const tokens = (t, i) => bf(t, i).filter(c => c.token);

section('compile: wordings are supported');
for (const s of [
  'You may sacrifice a token or a land. If you do, you gain 3 life.',
  'Create a tapped and attacking 1/1 red Devil creature token with "When this token dies, it deals 1 damage to any target."',
  "If you don't control a Devil token, create a tapped and attacking 1/1 red Devil creature token with \"When this token dies, it deals 1 damage to any target.\"",
  'This creature gets +2/+1 until end of turn. If you control three or more artifacts, it also gains first strike until end of turn.',
  'You lose 4 life unless there are four or more card types among cards in your graveyard.',
  'Sacrifice this creature unless you sacrifice two lands.',
  "Target creature gets +2/+2 until end of turn. If it's an enchantment creature or legendary creature, instead put a +1/+1 counter on it and it gets +1/+1 until end of turn.",
  'Gain control of all artifacts and creatures target opponent controls.',
  'Choose target creature you control and target creature an opponent controls. Each of those creatures deals damage equal to its toughness to the other.',
  "Test Card deals 3 damage to each creature without flying and each player. Creatures dealt damage this way can't be regenerated this turn.",
  'Create a Lord of the Pit token.',
  "If defending player controls no black permanents, it doesn't untap during your next untap step.",
]) check(`supported: ${s.slice(0, 70)}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
check('same-type sacrifice pair stays by hand', !comp('You may sacrifice a land or a land. If you do, you gain 3 life.').supported);
check('"sacrifice this creature unless you sacrifice two creatures" stays by hand', !comp('Sacrifice this creature unless you sacrifice two creatures.').supported);
check('a plain Flamebreak-like rider with no damage stays by hand', !comp("Draw a card. Creatures dealt damage this way can't be regenerated this turn.").supported);

section('West Wind Avatar: sacrifice a token or a land');
{
  const txt = 'You may sacrifice a token or a land. If you do, you gain 3 life.';
  const r = comp(txt), cs = r.requirements.find(q => q.kind === 'card-selection'), yn = r.requirements.find(q => q.kind === 'yes-no');
  const t = base(); const land = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Create a 1/1 white Soldier creature token.'); run(t, 'Create a Treasure token.');
  const tok = tokens(t, 0)[0], treas = tokens(t, 0).find(c => /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || t.game.cardDefinitions[c.definitionId]?.name || '') ) || tokens(t, 0)[1];
  check('filter accepts a land', cardMatchesFilter(t.game, land, cs.filter));
  check('filter accepts a creature token', cardMatchesFilter(t.game, tok, cs.filter));
  check('filter accepts a Treasure token', !!treas && cardMatchesFilter(t.game, treas, cs.filter));
  check('filter refuses a nontoken creature', !cardMatchesFilter(t.game, bear, cs.filter));
  const life0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [yn.bind]: true, [cs.bind]: [tok.instanceId] });
  check('chose yes: the token is sacrificed and 3 life gained', !bf(t, 0).includes(tok) && t.P(0).life === life0 + 3, `${life0} -> ${t.P(0).life}`);
  const t2 = base(); const l2 = mk(t2, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')); const life2 = t2.P(0).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [yn.bind]: false, [cs.bind]: [l2.instanceId] });
  check('chose no: nothing sacrificed, no life', bf(t2, 0).includes(l2) && t2.P(0).life === life2);
  const t3 = base();
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [yn.bind]: true, [cs.bind]: [] });
  check('nothing to sacrifice: no life (If you do)', t3.P(0).life === life2);
}

section('Pugnacious Pugilist / Maestros Diabolist: the Devil token');
{
  const r = comp('Create a tapped and attacking 1/1 red Devil creature token with "When this token dies, it deals 1 damage to any target."');
  const t = base(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  const dv = tokens(t, 0)[0];
  check('one tapped Devil token with the quoted ability', tokens(t, 0).length === 1 && dv.tapped === true && /deals 1 damage to any target/.test(t.game.cardDefinitions[dv.definitionId]?.oracleText || ''), JSON.stringify(dv && { tapped: dv.tapped, d: t.game.cardDefinitions[dv.definitionId] }).slice(0, 300));
  t.game.pendingTriggers = [];
  moveCard(t.game, dv.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  const dies = (t.game.pendingTriggers || []).filter(x => x.sourceId === dv.instanceId);
  check('when the token dies it triggers (deals 1 damage)', dies.length === 1, JSON.stringify(t.game.pendingTriggers).slice(0, 300));
  const g = comp("If you don't control a Devil token, create a tapped and attacking 1/1 red Devil creature token with \"When this token dies, it deals 1 damage to any target.\"");
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, g.effects, { sourceId: null });
  check('no Devil: creates one', tokens(t2, 0).length === 1);
  applyEffects(t2.game, t2.P(0).playerId, g.effects, { sourceId: null });
  check('a Devil token already: creates no second one', tokens(t2, 0).length === 1, `${tokens(t2, 0).length}`);
}

section('Toolcraft Exemplar');
{
  const txt = 'If you control an artifact, this creature gets +2/+1 until end of turn. If you control three or more artifacts, it also gains first strike until end of turn.';
  const r = comp(txt);
  for (const n of [0, 1, 3]) {
    const t = base(); const ex = mk(t, 0, 'battlefield', SC('Exemplar', 'Creature — Dwarf Artificer', '', { p: 1, t: 1 }));
    for (let i = 0; i < n; i++) mk(t, 0, 'battlefield', SC(`Rock${i}`, 'Artifact'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: ex.instanceId });
    const d = t.game.cardDefinitions[ex.definitionId];
    const p = effectivePower(ex, d, t.game), fs = hasKeyword(ex, d, 'first strike', t.game);
    check(`${n} artifacts: power ${n ? 3 : 1}, first strike ${n >= 3}`, p === (n ? 3 : 1) && fs === (n >= 3), `${p} ${fs}`);
  }
}

section('Mindwrack Demon: delirium');
{
  const r = comp('You lose 4 life unless there are four or more card types among cards in your graveyard.');
  const t = base(); mk(t, 0, 'graveyard', SC('A', 'Creature — Bear')); mk(t, 0, 'graveyard', SC('B', 'Land')); mk(t, 0, 'graveyard', SC('C', 'Instant'));
  const l0 = t.P(0).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('three card types: lose 4', t.P(0).life === l0 - 4, `${l0} -> ${t.P(0).life}`);
  mk(t, 0, 'graveyard', SC('D', 'Artifact Creature — Golem')); const l1 = t.P(0).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('four card types: no life lost', t.P(0).life === l1, `${l1} -> ${t.P(0).life}`);
}

section('Cosmic Larva family: sacrifice unless you sacrifice two lands');
{
  const r = comp('Sacrifice this creature unless you sacrifice two lands.'), yn = r.requirements[0].bind, cs = r.requirements[1].bind;
  const setup = () => { const t = base(); const src = mk(t, 0, 'battlefield', SC('Larva', 'Creature — Beast', '', { p: 2, t: 2 })); const ls = [1, 2, 3].map(i => mk(t, 0, 'battlefield', SC(`F${i}`, 'Basic Land — Forest'))); return { t, src, ls }; };
  { const { t, src, ls } = setup(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn]: true, [cs]: [ls[0].instanceId, ls[1].instanceId] });
    check('two lands paid: the creature stays, two lands go', bf(t, 0).includes(src) && !bf(t, 0).includes(ls[0]) && !bf(t, 0).includes(ls[1]) && bf(t, 0).includes(ls[2])); }
  { const { t, src, ls } = setup(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn]: false, [cs]: [ls[0].instanceId, ls[1].instanceId] });
    check('declined: the creature is sacrificed, lands stay', !bf(t, 0).includes(src) && ls.every(l => bf(t, 0).includes(l))); }
  { const { t, src, ls } = setup(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn]: true, [cs]: [ls[0].instanceId] });
    check('only one land chosen: not enough, the creature is sacrificed and the land stays', !bf(t, 0).includes(src) && bf(t, 0).includes(ls[0])); }
  { const { t, src, ls } = setup(); const creature = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn]: true, [cs]: [ls[0].instanceId, creature.instanceId] });
    check('a non-land chosen does not count: the creature is sacrificed', !bf(t, 0).includes(src) && bf(t, 0).includes(creature)); }
  const sw = comp('Sacrifice it unless you sacrifice two Swamps.'), pf = comp('Sacrifice this creature unless you sacrifice three Forests.'), hc = comp('Sacrifice this enchantment unless you sacrifice four creatures.');
  check('Mold Demon / Primeval Force / Hecatomb read', sw.supported && pf.supported && hc.supported, JSON.stringify([sw.unsupported, pf.unsupported, hc.unsupported]));
  { const t = base(); const src = mk(t, 0, 'battlefield', SC('Mold Demon', 'Creature — Elemental', '', { p: 6, t: 6 })); const sws = [1, 2].map(i => mk(t, 0, 'battlefield', SC(`S${i}`, 'Basic Land — Swamp'))); const fo = mk(t, 0, 'battlefield', SC('F', 'Basic Land — Forest'));
    applyEffects(t.game, t.P(0).playerId, sw.effects, { sourceId: src.instanceId, [sw.requirements[0].bind]: true, [sw.requirements[1].bind]: [sws[0].instanceId, fo.instanceId] });
    check('a Forest is not a Swamp: Mold Demon is sacrificed', !bf(t, 0).includes(src) && bf(t, 0).includes(fo)); }
}

section("Regent's Authority");
{
  const txt = "Target creature gets +2/+2 until end of turn. If it's an enchantment creature or legendary creature, instead put a +1/+1 counter on it and it gets +1/+1 until end of turn.";
  const r = comp(txt), bind = r.requirements[0].bind;
  const trial = (type, ) => { const t = base(); const c = mk(t, 0, 'battlefield', SC('X', type, '', { p: 2, t: 2 })); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: c.instanceId }); const d = t.game.cardDefinitions[c.definitionId]; return { p: effectivePower(c, d, t.game), ctr: Number(c.counters?.['+1/+1'] || 0) }; };
  const a = trial('Creature — Bear'), b = trial('Legendary Creature — Elf'), c = trial('Enchantment Creature — Spirit');
  check('plain creature: +2/+2, no counter', a.p === 4 && a.ctr === 0, JSON.stringify(a));
  check('legendary creature: a counter and +1/+1 (power 4, not 6)', b.p === 4 && b.ctr === 1, JSON.stringify(b));
  check('enchantment creature: a counter and +1/+1', c.p === 4 && c.ctr === 1, JSON.stringify(c));
}

section('Tezzeret, Master of Metal: gain control of artifacts and creatures');
{
  const r = comp('Gain control of all artifacts and creatures target opponent controls.');
  const t = base(); const art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), cr = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), land = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')), ac = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 1, t: 1 })), mine = mk(t, 0, 'battlefield', SC('Mine', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const ctl = c => t.game.players.find(p => (p.deck.battlefield || []).includes(c))?.playerId;
  check('artifacts and creatures change hands', ctl(art) === t.P(0).playerId && ctl(cr) === t.P(0).playerId && ctl(ac) === t.P(0).playerId, [art, cr, ac].map(ctl).join());
  check('the land stays with its owner', ctl(land) === t.P(1).playerId);
}

section('Grim Contest: damage equal to toughness both ways');
{
  const r = comp('Choose target creature you control and target creature an opponent controls. Each of those creatures deals damage equal to its toughness to the other.');
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 5 })), b = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 6, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId, [r.requirements[1].bind]: b.instanceId });
  check('the 0/5 deals 5 (kills the 4 toughness), the 6/4 deals 4 to the wall (survives)', !bf(t, 1).includes(b) && bf(t, 0).includes(a) && Number(a.damageMarked || 0) === 4, `${a.damageMarked} ${bf(t, 1).includes(b)}`);
}

section('Flamebreak: creatures dealt damage cannot regenerate');
{
  const r = comp("Flamebreak deals 3 damage to each creature without flying and each player. Creatures dealt damage this way can't be regenerated this turn.", 'Flamebreak');
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Golem', 'Creature — Golem', '', { p: 1, t: 2 })), f = mk(t, 1, 'battlefield', SC('Bird', 'Creature — Bird', '', { p: 1, t: 2, keywords: ['Flying'] }));
  for (const c of [g, f]) c.temporaryEffects = [{ kind: 'regen-shield', expires: 'cleanup' }];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('the Golem was dealt damage: regeneration shield useless, it dies', !bf(t, 0).includes(g));
  check('the flyer was not dealt damage: still there with its shield', bf(t, 1).includes(f) && (f.temporaryEffects || []).some(e => e.kind === 'regen-shield'));
  check('each player took 3', t.P(0).life === 37 && t.P(1).life === 37, `${t.P(0).life} ${t.P(1).life}`);
}

section('Thomil, the Destroyer: Lord of the Pit token');
{
  const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Create a Lord of the Pit token.');
  const lord = tokens(t, 0)[0], d = lord && t.game.cardDefinitions[lord.definitionId];
  check('a 7/7 flying trample Demon token', lord && effectivePower(lord, d, t.game) === 7 && hasKeyword(lord, d, 'flying', t.game) && hasKeyword(lord, d, 'trample', t.game) && /Demon/.test(d.typeLine));
  t.game.activePlayerId = t.P(0).playerId; t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId });
  const rows = (t.game.pendingTriggers || []).filter(x => x.sourceId === lord.instanceId);
  check('it triggers at your upkeep (sacrifice another creature)', rows.length === 1, JSON.stringify(t.game.pendingTriggers).slice(0, 300));
}

section('Spectral Bears: defending player with no black permanents');
{
  const r = comp("If defending player controls no black nontoken permanents, it doesn't untap during your next untap step.");
  const mkT = (blackToken, blackCard) => { const t = base(); const src = mk(t, 0, 'battlefield', SC('Bears', 'Creature — Bear Spirit', '', { p: 3, t: 4 })); src.tapped = true;
    if (blackToken) mk(t, 1, 'battlefield', Object.assign(SC('Zombie', 'Creature — Zombie', '', { colors: ['B'], p: 1, t: 1 }))).token = true;
    if (blackCard) mk(t, 1, 'battlefield', SC('Rat', 'Creature — Rat', '', { colors: ['B'], p: 1, t: 1 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, defendingPlayer: t.P(1).playerId }); return src; };
  const flagged = c => JSON.stringify(c).match(/skip|noUntap|untap/i) && /untap/i.test(JSON.stringify(c.temporaryEffects || c));
  const base0 = mkT(false, false), withB = mkT(false, true), withTok = mkT(true, false);
  check('no black permanents: it will not untap', flagged(base0), JSON.stringify(base0.temporaryEffects || {}));
  check('a black nontoken permanent: it untaps normally', !flagged(withB), JSON.stringify(withB.temporaryEffects || {}));
  check('only a black TOKEN: still will not untap', flagged(withTok));
}

section('Sudden Disappearance: exile then return at the next end step');
{
  const r = comp("Exile all nonland permanents target player controls. Return the exiled cards to the battlefield under their owner's control at the beginning of the next end step.");
  check('supported', r.supported && r.effects.length === 2 && r.effects[1].kind === 'delay', JSON.stringify(r.unsupported));
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), b = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), l = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')), mine = mk(t, 0, 'battlefield', SC('Mine', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('the target player\'s nonland permanents are exiled; their land and my artifact stay', !bf(t, 1).includes(a) && !bf(t, 1).includes(b) && bf(t, 1).includes(l) && bf(t, 0).includes(mine));
  const ids = (t.game.delayedTriggers || []).flatMap(d => d.effects.flatMap(e => e.ids || []));
  check('the delayed return remembers exactly those two cards', ids.length === 2 && ids.includes(a.instanceId) && ids.includes(b.instanceId), JSON.stringify(ids));
}

section('Lightning Coils: remove all counters, that many tokens, exiled at end step');
{
  const r = comp('If this artifact has five or more charge counters on it, remove all of them from it and create that many 3/1 red Elemental creature tokens with haste. Exile them at the beginning of the next end step.');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  for (const n of [4, 5, 7]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Coils', 'Artifact')); src.counters = { charge: n };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
    const toks = tokens(t, 0);
    check(`${n} counters: ${n >= 5 ? n + ' tokens, counters gone' : 'nothing happens'}`, n >= 5 ? toks.length === n && !(Number(src.counters?.charge) > 0) : toks.length === 0 && src.counters.charge === n, `${toks.length} ${JSON.stringify(src.counters)}`);
    if (n >= 5) { const ids = (t.game.delayedTriggers || []).flatMap(d => d.effects.flatMap(e => e.ids || [])); check('the delayed exile covers exactly the new tokens', ids.length === n && toks.every(c => ids.includes(c.instanceId)), JSON.stringify(ids.length)); }
  }
}

done();
