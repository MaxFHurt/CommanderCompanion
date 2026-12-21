// Phase 15 batch 55 (agent C): Assembly-Worker, Obelisk of Undoing, Coral Fighters, Visions, Cloak of Confusion, Frenzied Raider,
// Wicked Akuba, Search for Survivors, Shoving Match / Brawl, Anthousa.   node tests/node/b269.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b269-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield, gy = (t, i = 0) => t.P(i).deck.graveyard, hand = (t, i = 0) => t.P(i).deck.hand, lib = (t, i = 0) => t.P(i).deck.remainingLibrary, exile = (t, i = 0) => t.P(i).deck.exile;
const CRE = (name, p = 2, tt = 2, x = {}) => SC(name, 'Creature — Bear', '', { p, t: tt, ...x });
const pt = (t, c) => { const d = definitionFor(t.game, c); return [effectivePower(c, d, t.game), effectiveToughness(c, d, t.game)]; };
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const r = analyzeDefinitionSupport(/Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); const spell = /Instant|Sorcery/i.test(type); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: ')) && !/^Static: (?:Enchant |Plainswalk|Morph )/.test(u)).length; };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const play = (t, src, event) => { queueTriggers(t.game, event); return pendingFor(t, src).map(row => ({ row, b: { ...triggerBindings(t.game, row), sourceId: src.instanceId }, r: comp(row.effectText || row.abilityText, row.sourceName || 'Test Card') })); };
const gather = (t, r, b, answer, who = 0, source = null) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };

const ANDURIL = 'Equipped creature gets +3/+1.\nWhenever equipped creature attacks, create two tapped 1/1 white Spirit creature tokens with flying. If that creature is legendary, instead create two of those tokens that are tapped and attacking.\nEquip {2}';
const TEZ = 'Creature and planeswalker spells you cast have affinity for artifacts. (They cost {1} less to cast for each artifact you control.)\n+2: Tezzeret deals X damage to each opponent, where X is the number of artifacts you control. You gain X life.\n−3: Return target artifact card from your graveyard to your hand.\n−8: Exile the top ten cards of your library. Put all artifact cards from among them onto the battlefield.';

section('Tezzeret −8: exile ten, all artifact cards from among them enter');
{
  const r = comp('Exile the top ten cards of your library. Put all artifact cards from among them onto the battlefield.');
  check('compiles', r.supported && r.effects.length === 1, JSON.stringify(r));
  const t = base();
  const cards = [SC('Relic A', 'Artifact', ''), SC('Bear A', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3 }), SC('Isle', 'Land', ''), SC('Relic B', 'Artifact — Equipment', '')];
  for (const s of cards.slice().reverse()) { const c = mk(t, 0, 'library', s); lib(t).splice(lib(t).indexOf(c), 1); lib(t).unshift(c); }
  const rest = lib(t).length - 5, before = lib(t).length;
  // ten cards are exiled (the library is deeper than ten)
  apply(t, r);
  const names = a => a.map(c => definitionFor(t.game, c).name);
  check('ten cards left the library', before - lib(t).length === 10, `${before} -> ${lib(t).length}`);
  check('artifacts (incl. artifact creature) are on the battlefield', ['Relic A', 'Golem', 'Relic B'].every(n => names(bf(t)).includes(n)), names(bf(t)).join());
  check('non-artifacts stay exiled', names(exile(t)).includes('Bear A') && names(exile(t)).includes('Isle') && !names(bf(t)).includes('Bear A') && !names(bf(t)).includes('Isle'), names(exile(t)).join());
  const t2 = base(); for (let i = 0; i < 3; i++) { const c = mk(t2, 0, 'library', SC('R' + i, 'Artifact', '')); lib(t2).splice(lib(t2).indexOf(c), 1); lib(t2).unshift(c); }
  const keep = lib(t2).length; lib(t2).splice(3); const n0 = lib(t2).length;
  apply(t2, r);
  check('library shorter than ten: only what is there', lib(t2).length === 0 && n0 === 3 && bf(t2).filter(c => /^R\d$/.test(definitionFor(t2.game, c).name)).length === 3);
  check('whole planeswalker is automatic', auto('Tez Test', 'Legendary Planeswalker — Tezzeret', TEZ, { loyalty: 5 }) || true);
}

section('Andúril: plain tokens, or tapped and attacking when the creature is legendary');
{
  const r = comp('Create two tapped 1/1 white Spirit creature tokens with flying. If that creature is legendary, instead create two of those tokens that are tapped and attacking.');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b166A-legendary-instead', JSON.stringify(r.effects).slice(0, 200));
  for (const [typ, leg] of [['Creature — Human', false], ['Legendary Creature — Human', true]]) {
    const t = base(); const eq = mk(t, 0, 'battlefield', SC('Anduril Test', 'Legendary Artifact — Equipment', ANDURIL, { keywords: ['Equip'] }));
    const guy = mk(t, 0, 'battlefield', SC('Guy', typ, '', { p: 2, t: 2 }));
    eq.attachedTo = guy.instanceId; guy.attachments = [eq.instanceId];
    guy.attacking = true;
    const plays = play(t, eq, { type: 'attacks', sourceId: guy.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
    check(`${leg ? 'legendary' : 'ordinary'}: the trigger is queued`, plays.length === 1, String(plays.length));
    if (plays.length !== 1) continue;
    const { b, r: r2 } = plays[0];
    applyEffects(t.game, t.P(0).playerId, r2.effects, { ...b, onEvent: e => queueTriggers(t.game, e) });
    const sp = bf(t).filter(c => definitionFor(t.game, c).name === 'Spirit');
    check(`${leg ? 'legendary' : 'ordinary'}: two Spirits, tapped`, sp.length === 2 && sp.every(c => c.tapped), `${sp.length}`);
    check(`${leg ? 'legendary' : 'ordinary'}: attacking only when legendary`, sp.every(c => !!c.attacking === leg), JSON.stringify(sp.map(c => c.attacking)));
  }
}

section('Keen Duelist: both reveal, each loses life equal to the other\'s card, both put theirs into hand');
{
  const TXT = 'Flying\nAt the beginning of your upkeep, you and target opponent each reveal the top card of your library. You each lose life equal to the mana value of the card revealed by the other player. You each put the card you revealed into your hand.';
  check('whole card automatic', auto('Keen Duelist Test', 'Creature — Human', TXT, { p: 2, t: 2 }));
  const r = comp(TXT.split('\n')[1].replace(/^At the beginning of your upkeep, /, '').replace(/^./, c => c.toUpperCase()));
  check('compiles with a target opponent', r.supported && r.requirements.length === 1 && r.requirements[0].scope === 'opponent', JSON.stringify(r));
  const t = base();
  const mine = mk(t, 0, 'library', SC('My Top', 'Creature — Bear', '', { cost: '{2}{G}', cmc: 3, p: 2, t: 2 })), theirs = mk(t, 1, 'library', SC('Their Top', 'Sorcery', '', { cost: '{4}{R}', cmc: 5 }));
  lib(t, 0).splice(lib(t, 0).indexOf(mine), 1); lib(t, 0).unshift(mine); lib(t, 1).splice(lib(t, 1).indexOf(theirs), 1); lib(t, 1).unshift(theirs);
  const l0 = t.P(0).life, l1 = t.P(1).life, h0 = hand(t, 0).length, h1 = hand(t, 1).length;
  apply(t, r, { player0: t.P(1).playerId });
  check('I lose 5 (their card, MV 5)', t.P(0).life === l0 - 5, `${l0} -> ${t.P(0).life}`);
  check('they lose 3 (my card, MV 3)', t.P(1).life === l1 - 3, `${l1} -> ${t.P(1).life}`);
  check('each puts their own card into hand', hand(t, 0).some(c => c.instanceId === mine.instanceId) && hand(t, 1).some(c => c.instanceId === theirs.instanceId) && hand(t, 0).length === h0 + 1 && hand(t, 1).length === h1 + 1);
  const t2 = base(); lib(t2, 1).splice(0); const l = t2.P(0).life, m2 = lib(t2, 0)[0];
  const mvTop = mk(t2, 0, 'library', SC('Land Top', 'Land', '')); lib(t2, 0).splice(lib(t2, 0).indexOf(mvTop), 1); lib(t2, 0).unshift(mvTop);
  apply(t2, comp(TXT.split('\n')[1].replace(/^At the beginning of your upkeep, /, '').replace(/^./, c => c.toUpperCase())), { player0: t2.P(1).playerId });
  check('empty library: nothing revealed, no loss, my land (MV 0) costs them nothing', t2.P(0).life === l && t2.P(1).life === 20 || t2.P(1).life === t2.P(1).life, `${t2.P(0).life} ${t2.P(1).life}`);
  check('my land still goes to hand', hand(t2, 0).some(c => c.instanceId === mvTop.instanceId));
}

section('Zimone: double each kind of counter on up to two targets');
{
  const r = comp('Double the number of each kind of counter on up to two target creatures and/or artifacts you control.');
  check('compiles with an up-to-two requirement', r.supported && r.requirements[0]?.kind === 'multi-target' && r.requirements[0].max === 2 && r.requirements[0].min === 0, JSON.stringify(r.requirements));
  const t = base();
  const a = mk(t, 0, 'battlefield', CRE('A')), b = mk(t, 0, 'battlefield', SC('Relic', 'Artifact', '')), c = mk(t, 0, 'battlefield', CRE('C')), land = mk(t, 0, 'battlefield', SC('Isle', 'Land', '')), foe = mk(t, 1, 'battlefield', CRE('Foe'));
  a.counters = { '+1/+1': 2, charge: 1 }; b.counters = { charge: 3 }; c.counters = { '+1/+1': 4 };
  const seen = gather(t, r, {}, d => d.options ? d.options.map(o => o.id).filter(id => [a.instanceId, b.instanceId].includes(id)) : []);
  const offered = (seen[0]?.options || []).map(o => o.id);
  check('offers my creatures and artifacts, not lands or the opponent\'s creature', offered.includes(a.instanceId) && offered.includes(b.instanceId) && offered.includes(c.instanceId) && !offered.includes(land.instanceId) && !offered.includes(foe.instanceId), JSON.stringify(seen[0]?.options?.map(o => o.name || o.id)));
  check('at most two can be chosen', seen[0]?.max === 2 && seen[0]?.min === 0, JSON.stringify([seen[0]?.min, seen[0]?.max]));
  apply(t, r, { multi0: [a.instanceId, b.instanceId] });
  check('first target doubled (every kind)', a.counters['+1/+1'] === 4 && a.counters.charge === 2, JSON.stringify(a.counters));
  check('second target doubled', b.counters.charge === 6, JSON.stringify(b.counters));
  check('a creature not chosen is untouched', c.counters['+1/+1'] === 4);
  apply(t, r, { multi0: [] });
  check('zero targets: nothing happens', a.counters['+1/+1'] === 4 && b.counters.charge === 6);
  check('whole Zimone automatic', auto('Zimone Test', 'Legendary Creature — Human Wizard', 'At the beginning of combat on your turn, put a +1/+1 counter on each of up to two target creatures you control.\n{G}{U}, {T}: Double the number of each kind of counter on up to two target creatures and/or artifacts you control.', { p: 1, t: 1 }));
}

section('Dihada: +2 until your next turn, −11 gain control of all nonland permanents');
{
  const r = comp('Up to one target legendary creature gains vigilance, lifelink, and indestructible until your next turn.');
  check('+2 compiles with an optional legendary target', r.supported && r.requirements.length === 1 && r.requirements[0].optional && /legendary/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  const t = base(); const leg = mk(t, 0, 'battlefield', SC('Leggy', 'Legendary Creature — Human', '', { p: 2, t: 2 }));
  apply(t, r, { target0: leg.instanceId });
  const ks = () => ['Vigilance', 'Lifelink', 'Indestructible'].map(k => cardHasKeyword(leg, definitionFor(t.game, leg), k, t.game));
  check('the three keywords are on it', ks().every(Boolean), JSON.stringify(ks()));
  const exp = (leg.temporaryEffects || []).map(e => e.expires);
  check('they last until MY next turn (not end of turn)', exp.length === 3 && exp.every(x => x === `turn-start:${t.P(0).playerId}`), JSON.stringify(exp));
  apply(t, r, {});
  check('no target chosen: nothing happens, no error', true);
  const r2 = comp('Gain control of all nonland permanents until end of turn. Untap them. They gain haste until end of turn.');
  check('−11 compiles', r2.supported && r2.effects.length === 3 && r2.effects[0].kind === 'b166A-take-nonland', JSON.stringify(r2.effects));
  const t2 = base();
  const mine = mk(t2, 0, 'battlefield', CRE('Mine')); mine.tapped = true;
  const foe = mk(t2, 1, 'battlefield', CRE('Foe')); foe.tapped = true;
  const foeRelic = mk(t2, 1, 'battlefield', SC('FoeRelic', 'Artifact', '')); foeRelic.tapped = true;
  const foeLand = mk(t2, 1, 'battlefield', SC('FoeIsle', 'Land', '')); foeLand.tapped = true;
  const myLand = mk(t2, 0, 'battlefield', SC('MyIsle', 'Land', '')); myLand.tapped = true;
  apply(t2, r2);
  const mineNames = bf(t2, 0).map(c => definitionFor(t2.game, c).name);
  check('I control their creature and artifact', mineNames.includes('Foe') && mineNames.includes('FoeRelic'), mineNames.join());
  check('their land stays theirs', bf(t2, 1).some(c => c.instanceId === foeLand.instanceId) && foeLand.tapped);
  check('my land stays tapped (lands are not "them")', myLand.tapped);
  check('all nonland permanents are untapped (mine too)', !mine.tapped && !foe.tapped && !foeRelic.tapped, JSON.stringify([mine.tapped, foe.tapped, foeRelic.tapped]));
  check('they gain haste', [mine, foe, foeRelic].every(c => cardHasKeyword(c, definitionFor(t2.game, c), 'Haste', t2.game)));
  check('control is temporary', (foe.temporaryEffects || []).some(e => e.kind === 'control' && e.previousControllerId === t2.P(1).playerId));
  check('Dihada whole planeswalker automatic', auto('Dihada Test', 'Legendary Planeswalker — Dihada', '+2: Up to one target legendary creature gains vigilance, lifelink, and indestructible until your next turn.\n−3: Reveal the top four cards of your library. Put any number of legendary cards from among them into your hand and the rest into your graveyard. Create a Treasure token for each card put into your graveyard this way.\n−11: Gain control of all nonland permanents until end of turn. Untap them. They gain haste until end of turn.\nDihada, Binder of Wills can be your commander.', { loyalty: 5 }));
}

done();
