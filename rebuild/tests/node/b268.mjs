// Phase 15 batch 55 (agent C): Assembly-Worker, Obelisk of Undoing, Coral Fighters, Visions, Cloak of Confusion, Frenzied Raider,
// Wicked Akuba, Search for Survivors, Shoving Match / Brawl, Anthousa.   node tests/node/b268.mjs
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
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b268-def-${++uid}`;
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

section('Mogis: 2 damage to that opponent unless they sacrifice a creature of their choice');
{
  const TXT = 'Indestructible\nAs long as your devotion to black and red is less than seven, Mogis isn\'t a creature.\nAt the beginning of each opponent\'s upkeep, Mogis deals 2 damage to that player unless they sacrifice a creature of their choice.';
  check('Mogis ability reads', comp('Mogis deals 2 damage to that player unless they sacrifice a creature of their choice.', 'Mogis, God of Slaughter').supported);
  check('a different card name stays by hand', !comp('Mogis deals 2 damage to that player unless they sacrifice a creature of their choice.', 'Other Card').supported);
  const run1 = (answerFn, withCreature = true) => {
    const t = base();
    const mog = mk(t, 0, 'battlefield', SC('Mogis, God of Slaughter', 'Legendary Enchantment Creature — God', TXT, { p: 7, t: 5 }));
    const bear = withCreature ? mk(t, 1, 'battlefield', CRE('Bear')) : null;
    const life0 = t.P(1).life;
    const plays = play(t, mog, { type: 'upkeep', playerId: t.P(1).playerId, controllerId: t.P(1).playerId });
    check('Mogis triggers on the opponent upkeep', plays.length === 1, String(plays.length));
    const { b, r } = plays[0];
    check('compiled by the new reader', r.supported && r.effects[0]?.kind === 'b101-unless-do', JSON.stringify(r.effects));
    const seen = gather(t, r, b, d => answerFn(d, bear));
    applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
    return { t, bear, seen, loss: life0 - t.P(1).life };
  };
  let o = run1((d, bear) => bear.instanceId);
  check('sacrifice: no damage and the creature is gone', o.loss === 0 && !bf(o.t, 1).some(c => c === o.bear) && gy(o.t, 1).some(c => c === o.bear), `loss ${o.loss}`);
  check('the decision is asked of the opponent', o.seen[0]?.playerId === o.t.P(1).playerId);
  check('prompt says damage', /damage/.test(o.seen[0]?.prompt || ''), o.seen[0]?.prompt);
  o = run1(() => 'no');
  check('declining: takes 2 and keeps the creature', o.loss === 2 && bf(o.t, 1).some(c => c === o.bear), `loss ${o.loss}`);
  o = run1(() => 'no', false);
  check('no creature: takes 2', o.loss === 2, `loss ${o.loss}`);
  // own upkeep does not trigger
  const t = base(); const mog = mk(t, 0, 'battlefield', SC('Mogis, God of Slaughter', 'Legendary Enchantment Creature — God', TXT, { p: 7, t: 5 }));
  check('own upkeep: no trigger', play(t, mog, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId }).length === 0);
}


section('Nykthos Paragon: whenever you gain life, +1/+1 counters equal to the life on each creature you control (once each turn)');
{
  const TXT = 'Whenever you gain life, you may put that many +1/+1 counters on each creature you control. Do this only once each turn.';
  check('card is automatic', auto('Nykthos Paragon', 'Creature — Human Cleric', TXT, { p: 3, t: 3 }));
  const t = base();
  const np = mk(t, 0, 'battlefield', SC('Nykthos Paragon', 'Creature — Human Cleric', TXT, { p: 3, t: 3 }));
  const a = mk(t, 0, 'battlefield', CRE('A')), foe = mk(t, 1, 'battlefield', CRE('Foe'));
  const plays = play(t, np, { type: 'life-gained', playerId: t.P(0).playerId, controllerId: t.P(0).playerId, amount: 3 });
  check('triggers on own life gain', plays.length === 1, String(plays.length));
  const { b, r } = plays[0];
  check('amount is the life gained', b.eventAmount === 3, JSON.stringify(b));
  const seen = gather(t, r, b, () => true);
  check('asks (you may)', seen.length === 1 && seen[0].kind === 'confirm', JSON.stringify(seen[0]).slice(0, 200));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('each of my creatures got 3 counters', (a.counters?.['+1/+1'] || 0) === 3 && (np.counters?.['+1/+1'] || 0) === 3, JSON.stringify([a.counters, np.counters]));
  check('opponent creature untouched', !(foe.counters?.['+1/+1']), JSON.stringify(foe.counters));
  const again = play(t, np, { type: 'life-gained', playerId: t.P(0).playerId, controllerId: t.P(0).playerId, amount: 2 });
  check('only once each turn', again.length === 0, String(again.length));
  { const t3 = base(); const np3 = mk(t3, 0, 'battlefield', SC('Nykthos Paragon', 'Creature — Human Cleric', TXT, { p: 3, t: 3 }));
    const p3 = play(t3, np3, { type: 'life-gained', playerId: t3.P(0).playerId, controllerId: t3.P(0).playerId, amount: 4 })[0];
    gather(t3, p3.r, p3.b, () => false); applyEffects(t3.game, t3.P(0).playerId, p3.r.effects, { ...p3.b });
    check('declining: no counters', !(np3.counters?.['+1/+1'])); }
  const t2 = base(); const np2 = mk(t2, 0, 'battlefield', SC('Nykthos Paragon', 'Creature — Human Cleric', TXT, { p: 3, t: 3 }));
  check('opponent gaining life does not trigger', play(t2, np2, { type: 'life-gained', playerId: t2.P(1).playerId, controllerId: t2.P(1).playerId, amount: 3 }).length === 0);
}


section("Puppeteer Clique / Ashen Powder: put target creature card from an opponent's graveyard onto the battlefield under your control");
{
  const CL = "When this creature enters, put target creature card from an opponent's graveyard onto the battlefield under your control. It gains haste. At the beginning of your next end step, exile it.";
  check('Clique reads', auto('Puppeteer Clique', 'Creature — Faerie Wizard', CL, { p: 3, t: 2 }));
  check('Ashen Powder reads', comp("Put target creature card from an opponent's graveyard onto the battlefield under your control.", 'Ashen Powder').supported);
  check('tapped variant stays by hand', !comp("Put target creature card from an opponent's graveyard onto the battlefield tapped under your control.", 'x').supported);
  check('unknown rider stays by hand', !comp("Put target creature card from an opponent's graveyard onto the battlefield under your control. Exile that player's graveyard.", 'x').supported);
  const t = base();
  const clique = mk(t, 0, 'battlefield', SC('Puppeteer Clique', 'Creature — Faerie Wizard', CL, { p: 3, t: 2 }));
  const mine = mk(t, 0, 'graveyard', CRE('MyDead')), theirs = mk(t, 1, 'graveyard', CRE('TheirDead'));
  const r = comp("Put target creature card from an opponent's graveyard onto the battlefield under your control. It gains haste. At the beginning of your next end step, exile it.", 'Puppeteer Clique');
  const b = { sourceId: clique.instanceId, controllerId: t.P(0).playerId };
  const seen = gather(t, r, b, d => (d.options || []).find(o => o.id === theirs.instanceId) ? theirs.instanceId : d.options?.[0]?.id, 0, clique);
  const ids = (seen[0]?.options || []).map(o => o.id);
  check("only the opponent's graveyard card is offered", ids.includes(theirs.instanceId) && !ids.includes(mine.instanceId), JSON.stringify(ids));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, onEvent: e => queueTriggers(t.game, e) });
  const now = bf(t, 0).find(c => c.instanceId === theirs.instanceId);
  check('it entered under my control', !!now && now.controllerId === t.P(0).playerId, JSON.stringify(now && now.controllerId));
  check('the creature is gone from their graveyard and mine is untouched', !gy(t, 1).some(c => c === theirs) && gy(t, 0).some(c => c === mine));
  check('it gained haste', !!now && cardHasKeyword(now, definitionFor(t.game, now), 'Haste', t.game));
  check('the exile is mine (my end step)', (t.game.delayedTriggers || []).every(d => d.controllerId === t.P(0).playerId || d.ownerId === t.P(0).playerId), JSON.stringify(t.game.delayedTriggers).slice(0, 300));
  check('an end-step exile is pending', (t.game.delayedTriggers || []).some(d => d.when?.event === 'end-step'), JSON.stringify(t.game.delayedTriggers).slice(0, 300));
}

done();
