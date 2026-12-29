// Phase 14 batch 60 (agent C): Stoneshaker Shaman (that player sacrifices an untapped land), Tymaret (life for each creature card exiled),
// Bess (+X/+X for creatures with base 1/1), Choose Your Weapon (hyphen in a mode name).   node tests/node/b283.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(283);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport, modalSpellSpec } from '../../src/engine/abilities.js';
import { gatherRequirements, candidatesFor } from '../../src/game/requirements.js';
import { attach } from '../../src/game/attachments.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b283-def-${++uid}`;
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
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: ON(t), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield, gy = (t, i = 0) => t.P(i).deck.graveyard, hand = (t, i = 0) => t.P(i).deck.hand;
const ctr = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; };
function settle(t, picks = []) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision();
    if (!d) break;
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : String(d.key).includes(k)));
    let v = hit ? hit[1] : undefined;
    if (typeof v === 'function') v = v(d);
    if (v === undefined) v = auto(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
}
const autoOf = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const spell = /Instant|Sorcery/i.test(type); const r = analyzeDefinitionSupport(spell ? { ...d, oracleText: castText(d.oracleText) } : d); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: '))).length; };
const gather = (t, r, b, answer, who = 0) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source: null }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };

const SHAMAN = "At the beginning of each player's end step, that player sacrifices an untapped land of their choice.";
const TYMARET = "Tymaret's toughness is equal to your devotion to black.\n{1}{B}: Exile up to two target cards from graveyards. You gain 1 life for each creature card exiled this way.";
const BESS = 'Whenever one or more other creatures you control with base power and toughness 1/1 enter, put a +1/+1 counter on Bess.\nWhenever Bess attacks, each other creature you control with base power and toughness 1/1 gets +X/+X until end of turn, where X is the number of +1/+1 counters on Bess.';
const FIGHT = 'Choose one or both —\n• Target Human creature you control gets +1/+1 and gains indestructible until end of turn.\n• Target non-Human creature you control gets +1/+1 and gains indestructible until end of turn.';
const DIVERGENT = 'Return up to X target instant and/or sorcery cards from your graveyard to your hand.\nExile Divergent Equation.';
const WEAPON = "Choose one —\n• Two-Weapon Fighting — Double target creature's power and toughness until end of turn.\n• Archery — This spell deals 5 damage to target creature with flying.";

section('the cards are automatic');
check('Stoneshaker Shaman', autoOf('Stoneshaker Shaman', 'Creature — Human Shaman', SHAMAN, { p: 2, t: 2 }));
check('Fight as One now reads (non-Human target filtered since batch 60)', autoOf('Fight as One', 'Instant', FIGHT));
check('Divergent Equation', autoOf('Divergent Equation', 'Instant', DIVERGENT, { cost: '{X}{X}{U}' }));
check('Choose Your Weapon', autoOf('Choose Your Weapon', 'Instant', WEAPON));
check('Tymaret\'s activated ability compiles', comp('Exile up to two target cards from graveyards. You gain 1 life for each creature card exiled this way.').supported);
check('Bess', autoOf('Bess, Soul Nourisher', 'Legendary Creature — Human Citizen', BESS, { p: 3, t: 3 }));

section('near misses stay by hand');
check('"tapped land" other wording: "a nonbasic land" is read as a nonbasic land sacrifice (batch 65)', JSON.stringify(comp('That player sacrifices a nonbasic land of their choice.').effects).includes('land|non:basic'));
check('"untapped land" for target player (not opponent) stays by hand', !comp('Target player sacrifices an untapped land of their choice.').supported);
check('base 1/1 pump with a different counter word stays by hand', !comp('Each other creature you control with base power and toughness 1/1 gets +X/+X until end of turn, where X is the number of charge counters on this creature.').supported);
check('"non-Human" before a destroy is untouched', comp('Destroy target non-Human creature.').supported);

section('Stoneshaker Shaman: that player sacrifices an untapped land of their choice');
{
  const r = comp('That player sacrifices an untapped land of their choice.');
  const rq = r.requirements.find(q => q.kind === 'card-selection');
  check('supported with an untapped filter', r.supported && rq.filter === 'land|untapped' && r.effects[0].filter === 'land|untapped', JSON.stringify(r));
  const t0 = base();
  mk(t0, 0, 'battlefield', SC('Stoneshaker Shaman', 'Creature — Human Shaman', SHAMAN, { p: 2, t: 2 }));
  const foe0 = t0.P(1).playerId, me0 = t0.P(0).playerId;
  const q = queueTriggers(t0.game, { type: 'end-step', playerId: foe0 });
  check('the opponent\'s end step queues the trigger and "that player" is that opponent', q.length === 1 && triggerBindings(t0.game, q[0]).eventPlayer === foe0);
  const q2 = queueTriggers(t0.game, { type: 'end-step', playerId: me0 });
  check('my own end step queues it too ("that player" is me)', q2.length === 1 && triggerBindings(t0.game, q2[0]).eventPlayer === me0);

  const t = base();
  const sh = mk(t, 0, 'battlefield', SC('Stoneshaker Shaman', 'Creature — Human Shaman', SHAMAN, { p: 2, t: 2 }));
  const foe = t.P(1).playerId, me = t.P(0).playerId;
  const tapped = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp')), free = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp')), free2 = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  tapped.tapped = true;
  const seen = [];
  gatherRequirements(t.game, { player: t.P(0), sourceName: 'Stoneshaker Shaman', cancellable: false, source: sh }, r.requirements, { sourceId: sh.instanceId, eventPlayer: foe }, (k, f) => { const d = f(); seen.push(d); return d.options.slice(0, d.min).map(o => o.id); });
  const opts = (seen[0]?.options || []).map(o => o.id).sort();
  check('the opponent is asked, and only the two untapped lands are offered', opts.length === 2 && opts.includes(free.instanceId) && opts.includes(free2.instanceId) && !opts.includes(tapped.instanceId), JSON.stringify(opts));
  applyEffects(t.game, me, r.effects, { sourceId: sh.instanceId, eventPlayer: foe, [rq.bind]: [free.instanceId] });
  check('the chosen untapped land is sacrificed; the tapped and the other untapped land stay; my permanents stay', gy(t, 1).some(c => c.instanceId === free.instanceId) && bf(t, 1).some(c => c.instanceId === tapped.instanceId) && bf(t, 1).some(c => c.instanceId === free2.instanceId) && bf(t, 0).some(c => c.instanceId === sh.instanceId) && gy(t, 0).length === 0);
  // exactly one untapped land: it is chosen without a question
  const t4 = base(); const sh4 = mk(t4, 0, 'battlefield', SC('Stoneshaker Shaman', 'Creature — Human Shaman', SHAMAN, { p: 2, t: 2 }));
  const a4 = mk(t4, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp')), b4 = mk(t4, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp')); b4.tapped = true;
  const bind4 = { sourceId: sh4.instanceId, eventPlayer: t4.P(1).playerId };
  gatherRequirements(t4.game, { player: t4.P(0), sourceName: 'Stoneshaker Shaman', cancellable: false, source: sh4 }, r.requirements, bind4, (k, f) => []);
  check('one untapped land: chosen without a question', JSON.stringify(bind4[rq.bind]) === JSON.stringify([a4.instanceId]), JSON.stringify(bind4[rq.bind]));
  // no untapped land at all: nothing is asked, nothing is sacrificed
  const t3 = base(); const sh3 = mk(t3, 0, 'battlefield', SC('Stoneshaker Shaman', 'Creature — Human Shaman', SHAMAN, { p: 2, t: 2 }));
  const l3 = mk(t3, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp')); l3.tapped = true;
  const bind3 = { sourceId: sh3.instanceId, eventPlayer: t3.P(1).playerId };
  const seen3 = [];
  gatherRequirements(t3.game, { player: t3.P(0), sourceName: 'Stoneshaker Shaman', cancellable: false, source: sh3 }, r.requirements, bind3, (k, f) => { seen3.push(f()); return []; });
  applyEffects(t3.game, t3.P(0).playerId, r.effects, bind3);
  check('only tapped lands: no question, the tapped land stays', seen3.length === 0 && bf(t3, 1).some(c => c.instanceId === l3.instanceId));
}

section('Tymaret: gain life for each creature card exiled this way');
{
  const r = comp('Exile up to two target cards from graveyards. You gain 1 life for each creature card exiled this way.');
  const rq = r.requirements[0];
  const run2 = (cards, life0 = 20) => {
    const t = base(); t.P(0).life = life0;
    const made = cards.map(([who, type, tok]) => { const c = mk(t, who, 'graveyard', SC('X' + (++uid), type)); if (tok) c.token = true; return c; });
    apply(t, r, { sourceId: null, [rq.bind]: made.map(c => c.instanceId) });
    return { t, made };
  };
  let o = run2([[0, 'Creature — Elf'], [1, 'Creature — Bear']]);
  check('two creature cards (mine and theirs): both exiled, +2 life', o.t.P(0).life === 22 && o.made.every(c => !gy(o.t, 0).includes(c) && !gy(o.t, 1).includes(c)), `${o.t.P(0).life}`);
  o = run2([[1, 'Land'], [1, 'Creature — Bear']]);
  check('a land and a creature card: both exiled, +1 life only', o.t.P(0).life === 21 && o.made.every(c => !gy(o.t, 1).includes(c)), `${o.t.P(0).life}`);
  o = run2([[1, 'Sorcery'], [1, 'Instant']]);
  check('no creature card: no life', o.t.P(0).life === 20, `${o.t.P(0).life}`);
  o = run2([]);
  check('no targets: no life, no error', o.t.P(0).life === 20);
  o = run2([[1, 'Artifact Creature — Golem']]);
  check('an artifact creature card counts as a creature card', o.t.P(0).life === 21);
}

section('Bess: other creatures with base power and toughness 1/1 get +X/+X');
{
  const r = comp('Each other creature you control with base power and toughness 1/1 gets +X/+X until end of turn, where X is the number of +1/+1 counters on this creature.', 'Bess, Soul Nourisher');
  check('supported', r.supported && r.effects.some(e => e.kind === 'pump-each' && e.filter === 'creature|b170c-basept:1/1'), JSON.stringify(r.effects));
  const t = base();
  const bess = mk(t, 0, 'battlefield', SC('Bess, Soul Nourisher', 'Legendary Creature — Human Citizen', BESS, { p: 3, t: 3 }));
  bess.counters = { '+1/+1': 2 };
  const small = mk(t, 0, 'battlefield', SC('Squire', 'Creature — Human', '', { p: 1, t: 1 }));
  const big = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const grown = mk(t, 0, 'battlefield', SC('Squire2', 'Creature — Human', '', { p: 1, t: 1 })); grown.counters = { '+1/+1': 2 };
  const foe = mk(t, 1, 'battlefield', SC('Foe Squire', 'Creature — Human', '', { p: 1, t: 1 }));
  const P = c => effectivePower(c, definitionFor(t.game, c), t.game), T = c => effectiveToughness(c, definitionFor(t.game, c), t.game);
  const before = [P(bess), P(small), P(big), P(grown), P(foe)];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: bess.instanceId });
  check('the printed 1/1 gets +2/+2', P(small) === 3 && T(small) === 3, `${P(small)}/${T(small)}`);
  check('a printed 1/1 that already has counters qualifies too (3/3 -> 5/5)', P(grown) === 5 && T(grown) === 5, `${P(grown)}/${T(grown)}`);
  check('a 2/2 is not changed', P(big) === 2 && T(big) === 2);
  check('Bess herself is not changed ("other")', P(bess) === before[0]);
  check('an opponent\'s 1/1 is not changed', P(foe) === 1 && T(foe) === 1);
  // zero counters: nothing changes
  const t2 = base(); const b2 = mk(t2, 0, 'battlefield', SC('Bess, Soul Nourisher', 'Legendary Creature — Human Citizen', BESS, { p: 3, t: 3 }));
  const s2 = mk(t2, 0, 'battlefield', SC('Squire', 'Creature — Human', '', { p: 1, t: 1 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: b2.instanceId });
  check('no +1/+1 counters on Bess: +0/+0', effectivePower(s2, definitionFor(t2.game, s2), t2.game) === 1);
}

section('Bess: the enters trigger reads the same base 1/1 condition');
{
  const t = base();
  const bess = mk(t, 0, 'battlefield', SC('Bess, Soul Nourisher', 'Legendary Creature — Human Citizen', BESS, { p: 3, t: 3 }));
  const enter = (who, p, tt) => { const c = mk(t, who, 'hand', SC('Dude' + (++uid), 'Creature — Human', '', { p, t: tt })); moveCard(t.game, c.instanceId, 'battlefield', { controllerId: t.P(who).playerId, onEvent: ON(t) }); flowSettle(t.game); settle(t); };
  enter(0, 2, 2);
  check('a 2/2 entering: no counter', ctr(bess) === 0, `${ctr(bess)}`);
  enter(1, 1, 1);
  check('an opponent\'s 1/1 entering: no counter', ctr(bess) === 0, `${ctr(bess)}`);
  enter(0, 1, 1);
  check('my 1/1 entering: one counter', ctr(bess) === 1, `${ctr(bess)}`);
}

section('Fight as One: "target non-<Subtype> creature" stays by hand (the target list cannot exclude a subtype)');
check('non-Human pump now reads', comp('Target non-Human creature you control gets +1/+1 and gains indestructible until end of turn.').supported);
check('the Human mode still reads', comp('Target Human creature you control gets +1/+1 and gains indestructible until end of turn.').supported);

section('Divergent Equation: "instant and/or sorcery cards" from your graveyard');
{
  const r = comp('Return up to X target instant and/or sorcery cards from your graveyard to your hand.');
  const rq = r.requirements.find(q => q.kind === 'graveyard-multi');
  check('supported as "instant or sorcery"', r.supported && rq && rq.filter === 'instant or sorcery' && rq.max === 'X', JSON.stringify(r.requirements));
  const t = base();
  const i1 = mk(t, 0, 'graveyard', SC('Bolt', 'Instant')), s1 = mk(t, 0, 'graveyard', SC('Ritual', 'Sorcery')), c1 = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), fi = mk(t, 1, 'graveyard', SC('Foe Bolt', 'Instant'));
  const seen = [];
  gatherRequirements(t.game, { player: t.P(0), sourceName: 'Divergent Equation', cancellable: false, source: null }, r.requirements.filter(q => q.kind === 'graveyard-multi'), { X: 2 }, (k, f) => { const d = f(); seen.push(d); return d.options.slice(0, d.max).map(o => o.id); });
  const offered = (seen[0]?.options || []).map(o => o.id).sort();
  check('only my instant and sorcery cards are offered (not the creature, not theirs)', offered.length === 2 && offered.includes(i1.instanceId) && offered.includes(s1.instanceId), JSON.stringify(offered));
  apply(t, r, { X: 2, [rq.bind]: [i1.instanceId, s1.instanceId] });
  check('both return to my hand; the creature stays', hand(t).some(c => c.instanceId === i1.instanceId) && hand(t).some(c => c.instanceId === s1.instanceId) && gy(t).some(c => c.instanceId === c1.instanceId) && gy(t, 1).some(c => c.instanceId === fi.instanceId));
}

section('Choose Your Weapon: a hyphen in a mode name');
{
  const t = base();
  const spec = modalSpellSpec(scryfallToDefinition(SC('Choose Your Weapon', 'Instant', WEAPON)));
  check('both modes compile', spec && spec.compiledModes.length === 2 && spec.compiledModes.every(m => m.supported), JSON.stringify(spec?.compiledModes?.map(m => m.supported)));
  const cm = spec.compiledModes[0];
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, cm.effects, { sourceId: null, onEvent: ON(t), [cm.requirements[0].bind]: bear.instanceId });
  check('Two-Weapon Fighting doubles power and toughness', effectivePower(bear, definitionFor(t.game, bear), t.game) === 4 && effectiveToughness(bear, definitionFor(t.game, bear), t.game) === 6);
}

done();
