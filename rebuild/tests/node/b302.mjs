// Phase 14 batch 67 (agent A): Grim Captain's Call, Put Away, Dathon and Picard (Shaka), Brawl, Inspired Idea, Whiteout, Obscura Ascendancy.   node tests/node/b302.mjs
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
const hasKw = (t, c) => cardHasKeyword(c, definitionFor(t.game, c), 'flying', t.game);
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const play = (t, src, event) => { queueTriggers(t.game, event); return pendingFor(t, src).map(row => ({ row, b: { ...triggerBindings(t.game, row), sourceId: src.instanceId }, r: comp(row.effectText || row.abilityText, row.sourceName || 'Test Card') })); };
const gather = (t, r, b, answer, who = 0, source = null) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b265-def-${++uid}`;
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
import { settle } from '../../src/game/flow.js';
import { cardMatchesFilter } from '../../src/engine/effects.js';
const CARD = (name, type, x = {}) => SC(name, type, '', { p: 2, t: 2, ...x });

section('Grim Captain\'s Call: four separate picks, one per creature type');
{
  const txt = 'Return a Pirate card from your graveyard to your hand, then do the same for Vampire, Dinosaur, and Merfolk.';
  check('Grim Captain\'s Call is fully automatic', auto('Grim Captain\'s Call', 'Sorcery', txt));
  const r = comp(txt, "Grim Captain's Call");
  check('four returns and four picks', r.supported && r.effects.length === 4 && r.requirements.length === 4 && new Set(r.requirements.map(q => q.bind)).size === 4, JSON.stringify(r));
  const t = base();
  const pir = mk(t, 0, 'graveyard', CARD('Pir', 'Creature — Human Pirate')), vam = mk(t, 0, 'graveyard', CARD('Vam', 'Creature — Vampire')), dino = mk(t, 0, 'graveyard', CARD('Dino', 'Creature — Dinosaur'));
  const other = mk(t, 0, 'graveyard', CARD('Bear', 'Creature — Bear')), theirs = mk(t, 1, 'graveyard', CARD('TheirMerfolk', 'Creature — Merfolk'));
  const h0 = hand(t).length;
  const seen = gather(t, r, {}, d => d.options[0]?.id);
  const offered = seen.map(d => (d.options || []).map(o => o.id));
  check('the Pirate pick offers only Pirates', offered[0]?.length === 1 && offered[0][0] === pir.instanceId, JSON.stringify(offered));
  check('no Merfolk of mine: nothing is asked for Merfolk (only 3 questions)', seen.length === 3, `${seen.length} questions`);
  apply(t, r, { graveMultiB177A0: [pir.instanceId], graveMultiB177A1: [vam.instanceId], graveMultiB177A2: [dino.instanceId], graveMultiB177A3: [] });
  check('the three picked cards return to my hand', hand(t).length === h0 + 3 && [pir, vam, dino].every(c => hand(t).includes(c)));
  check('the Bear and their Merfolk stay', gy(t).includes(other) && gy(t, 1).includes(theirs));
  const t2 = base(); const pv = mk(t2, 0, 'graveyard', CARD('PirVam', 'Creature — Vampire Pirate')); const h2 = hand(t2).length;
  const seen2 = gather(t2, r, {}, d => d.options[0]?.id);
  apply(t2, r, { graveMultiB177A0: [pv.instanceId], graveMultiB177A1: [pv.instanceId], graveMultiB177A2: [], graveMultiB177A3: [] });
  check('one card that is both returns once', hand(t2).length === h2 + 1, `${h2} -> ${hand(t2).length}`);
  const t3 = base(); const h3 = hand(t3).length; apply(t3, r, {});
  check('an empty graveyard: nothing happens', hand(t3).length === h3);
}

section('Put Away: counter target spell, then you may shuffle up to one target card from your graveyard into your library');
{
  const txt = 'Counter target spell. You may shuffle up to one target card from your graveyard into your library.';
  check('Put Away is fully automatic', auto('Put Away', 'Instant', txt));
  const r = comp(txt, 'Put Away');
  check('counter first, then the shuffle, with its own optional pick', r.supported && r.effects[0].kind === 'counter-spell' && r.effects[1].kind === 'b171C-shuffle-in' && r.requirements[1].max === 1 && !(r.requirements[1].min > 0), JSON.stringify(r.requirements));
  const t = base(); const c1 = mk(t, 0, 'graveyard', CARD('Old', 'Creature — Bear')); const l0 = lib(t).length;
  apply(t, { effects: r.effects.slice(1) }, { graveMulti0: [c1.instanceId] });   // the counter itself needs a spell on the stack
  check('the chosen card is shuffled into my library', !gy(t).includes(c1) && lib(t).length === l0 + 1);
  const t2 = base(); const c2 = mk(t2, 0, 'graveyard', CARD('Old2', 'Creature — Bear')); const l2 = lib(t2).length;
  apply(t2, { effects: r.effects.slice(1) }, { graveMulti0: [] });
  check('choosing none leaves the graveyard alone', gy(t2).includes(c2) && lib(t2).length === l2);
}

section('Dathon and Picard at El-Adrel (Shaka): each opponent sacrifices a nontoken artifact or enchantment of their choice');
{
  const txt = 'Each opponent sacrifices a nontoken artifact or enchantment of their choice.';
  check('the whole card (comma in both mode names) is fully automatic', auto('Dathon and Picard at El-Adrel', 'Instant', 'Choose one \u2014\n\u2022 Temba, His Arms Wide \u2014 Target creature gets +3/+3 and gains trample until end of turn.\n\u2022 Shaka, When the Walls Fell \u2014 Each opponent sacrifices a nontoken artifact or enchantment of their choice.'));
  const r = comp(txt, 'Dathon and Picard at El-Adrel');
  check('reads with the nontoken filter on the pick and the sacrifice', r.supported && r.effects.length === 1 && /nontoken/.test(r.effects[0].filter) && /nontoken/.test(r.requirements[0].filter), JSON.stringify(r));
  const t = base(3);
  const art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), tok = mk(t, 1, 'battlefield', SC('Treasure', 'Token Artifact — Treasure')), ench = mk(t, 1, 'battlefield', SC('Aura', 'Enchantment')), cre = mk(t, 1, 'battlefield', CARD('Guy', 'Creature — Elf'));
  tok.token = true; const mine = mk(t, 0, 'battlefield', SC('Mine', 'Artifact'));
  const ids = [art, tok, ench, cre].map(c => cardMatchesFilter(t.game, c, r.requirements[0].filter));
  check('the filter takes a nontoken artifact and an enchantment, not a token or a creature', ids[0] && !ids[1] && ids[2] && !ids[3], JSON.stringify(ids));
  const seen = gather(t, r, {}, d => d.options[0]?.id);
  const offered = (seen[0]?.options || []).map(o => o.id);
  check('their choices exclude the token and the creature', offered.includes(art.instanceId) && offered.includes(ench.instanceId) && !offered.includes(tok.instanceId) && !offered.includes(cre.instanceId), JSON.stringify(offered));
  apply(t, r, { cards0: [ench.instanceId] });
  check('the chosen enchantment is sacrificed; the rest and my own artifact stay', !bf(t, 1).includes(ench) && bf(t, 1).includes(art) && bf(t, 1).includes(tok) && bf(t, 0).includes(mine));
}

section('Brawl: until end of turn, every creature gains "{T}: This creature deals damage equal to its power to target creature."');
{
  const txt = 'Until end of turn, all creatures gain "{T}: This creature deals damage equal to its power to target creature."';
  check('Brawl is fully automatic', auto('Brawl', 'Sorcery', txt));
  const r = comp(txt, 'Brawl');
  const t = base(); const a = mk(t, 0, 'battlefield', CARD('Mine', 'Creature — Bear', { p: 3, t: 3 })), b = mk(t, 1, 'battlefield', CARD('Theirs', 'Creature — Bear', { p: 1, t: 4 })), land = mk(t, 0, 'battlefield', SC('Plain Land', 'Land'));
  apply(t, r);
  const has = c => (c.temporaryGrants || []).some(g => /deals damage equal to its power to target creature/.test(g.text) && g.until === 'turn');
  check("both players' creatures gain it, a land does not", has(a) && has(b) && !has(land));
  const ab = parseActivatedAbilities({ ...t.game.cardDefinitions[a.definitionId], oracleText: (t.game.cardDefinitions[a.definitionId].oracleText || '') + '\n' + a.grantedText.join('\n') });
  check('the granted text reads as an activated ability with a target', ab.some(x => /power to target creature/.test(x.effect || x.text) && x.needsTarget !== false), JSON.stringify(ab.map(x => [x.text, x.needsTarget])));
  const eff = comp(ab.find(x => /power to target creature/.test(x.effect || ''))?.effect || '', 'Mine');
  apply(t, eff, { sourceId: a.instanceId, target0: b.instanceId });
  check('using it on their creature deals damage equal to MY creature\'s power (3)', (b.damage || 0) === 3 || (b.damageMarked || 0) === 3, JSON.stringify({ d: b.damage, m: b.damageMarked }));
}

section('Inspired Idea: draw three, then the maximum hand size is 4 for the rest of the game');
{
  const txt = 'Draw three cards. Your maximum hand size is reduced by three for the rest of the game.';
  check('Inspired Idea is fully automatic', auto('Inspired Idea', 'Sorcery', txt, { cost: '{3}{U}' }));
  const r = comp(txt, 'Inspired Idea');
  const t = base(); const h0 = hand(t).length; apply(t, r);
  check('draws three and records the reduction', hand(t).length === h0 + 3 && t.P(0).maxHandReduceB177A === 3, `${hand(t).length} ${t.P(0).maxHandReduceB177A}`);
  check('the opponent is not reduced', !t.P(1).maxHandReduceB177A);
  const cleanup = (reduce, n) => { const tt = base(); const pp = tt.P(0); pp.deck.hand.splice(0, pp.deck.hand.length); for (let i = 0; i < n; i++) mk(tt, 0, 'hand', CARD('H' + i, 'Creature — Bear')); tt.game.activePlayerId = pp.playerId; tt.game.phase = 'cleanup'; if (reduce) pp.maxHandReduceB177A = reduce; settle(tt.game); return tt.game.flow.discard; };
  check('nine cards at cleanup, no reduction: discard 2 (the old rule still holds)', cleanup(0, 9)?.need === 2, JSON.stringify(cleanup(0, 9)));
  check('six cards at cleanup with the reduction of 3: discard 2', cleanup(3, 6)?.need === 2, JSON.stringify(cleanup(3, 6)));
  check('four cards at cleanup with the reduction of 3: no discard', !cleanup(3, 4), JSON.stringify(cleanup(3, 4)));
  check('six cards at cleanup without the reduction: no discard', !cleanup(0, 6), JSON.stringify(cleanup(0, 6)));
}

section('Whiteout: all creatures lose flying; the graveyard ability is its own ability');
{
  const txt = 'All creatures lose flying until end of turn.\nSacrifice a snow land: Return this card from your graveyard to your hand.';
  check('Whiteout is fully automatic', auto('Whiteout', 'Snow Instant', txt, { cost: '{1}{G}' }));
  const r = comp('All creatures lose flying until end of turn. Sacrifice a snow land: Return this card from your graveyard to your hand.', 'Whiteout');
  check('compiles to the single loses-flying effect', r.supported && r.effects.length === 1 && r.effects[0].keyword === 'flying' && r.effects[0].enabled === false, JSON.stringify(r));
  const t = base(); const fl = mk(t, 1, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: 1, t: 1, keywords: ['Flying'] }));
  apply(t, r);
  check('a flier loses flying', !hasKw(t, fl));
}

section('Metamorphose: put target permanent an opponent controls on top of its owner\'s library; that opponent may put a permanent card from hand onto the battlefield');
{
  const txt = "Put target permanent an opponent controls on top of its owner's library. That opponent may put an artifact, creature, enchantment, or land card from their hand onto the battlefield.";
  check('Metamorphose is fully automatic', auto('Metamorphose', 'Instant', txt, { cost: '{3}{W}' }));
  const r = comp(txt, 'Metamorphose');
  const t = base(3);
  const tgt = mk(t, 1, 'battlefield', CARD('Their Guy', 'Creature — Elf')), other = mk(t, 2, 'battlefield', CARD('Third Guy', 'Creature — Elf'));
  const cre = mk(t, 1, 'hand', CARD('Hand Creature', 'Creature — Bear')), land = mk(t, 1, 'hand', SC('Hand Land', 'Land')), inst = mk(t, 1, 'hand', SC('Hand Instant', 'Instant')), cre2 = mk(t, 2, 'hand', CARD('Third Hand Creature', 'Creature — Bear'));
  const seen = [];
  gatherRequirements(t.game, { player: t.P(0), sourceName: 'Metamorphose', cancellable: false, source: null }, r.requirements, {}, (k, f) => { const d = f(); seen.push(d); return d.options?.[0]?.id; });
  const q = seen.find(d => d.playerId !== t.P(0).playerId);
  const target0 = seen[0]?.options?.[0]?.id;
  check('the target is picked first, then only the target\'s controller is asked', seen.length === 2 && q?.playerId === t.P(1).playerId, JSON.stringify(seen.map(d => [d.kind, d.playerId])));
  const opts = (q?.options || []).map(o => o.id);
  check('their hand creature and land are offered; the instant (and the third player\'s card) are not', opts.includes(cre.instanceId) && opts.includes(land.instanceId) && !opts.includes(inst.instanceId) && !opts.includes(cre2.instanceId), JSON.stringify(opts));
  apply(t, r, { target0: tgt.instanceId, oppPutB177A: { [t.P(1).playerId]: cre.instanceId } });
  check('the permanent is on top of its owner\'s library', lib(t, 1)[0] === tgt && !bf(t, 1).includes(tgt), '');
  check('the chosen creature is on the battlefield; the third player is untouched', bf(t, 1).includes(cre) && hand(t, 2).includes(cre2) && bf(t, 2).includes(other));
  const t2 = base(3); const tg2 = mk(t2, 1, 'battlefield', CARD('G', 'Creature — Elf')), h2 = mk(t2, 1, 'hand', CARD('H', 'Creature — Bear'));
  apply(t2, r, { target0: tg2.instanceId, oppPutB177A: {} });
  check('answering none: nothing enters', hand(t2, 1).includes(h2) && !bf(t2, 1).includes(h2));
  const t3 = base(3); const tg3 = mk(t3, 1, 'battlefield', CARD('G', 'Creature — Elf')), hs = mk(t3, 1, 'hand', SC('Spell', 'Sorcery'));
  apply(t3, r, { target0: tg3.instanceId, oppPutB177A: { [t3.P(1).playerId]: hs.instanceId } });
  check('a card of a wrong type cannot be put in', !bf(t3, 1).includes(hs));
}

section('Phantasmal Form: up to two target creatures each become 3/3 flying blue Illusions until end of turn; draw a card');
{
  const txt = 'Until end of turn, up to two target creatures each have base power and toughness 3/3, gain flying, and become blue Illusions in addition to their other colors and types.\nDraw a card.';
  check('Phantasmal Form is fully automatic', auto('Phantasmal Form', 'Instant', txt, { cost: '{1}{U}' }));
  const r = comp(txt.replace('\n', ' '), 'Phantasmal Form');
  check('compiles to one group effect and a draw', r.supported && r.effects.length === 2 && r.requirements.length === 1 && r.requirements[0].max === 2, JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'battlefield', CARD('A', 'Creature — Bear', { p: 5, t: 1, colors: ['G'] })), b = mk(t, 1, 'battlefield', CARD('B', 'Creature — Elf', { p: 1, t: 1 })), c3 = mk(t, 0, 'battlefield', CARD('C', 'Creature — Bear', { p: 4, t: 4 }));
  const h0 = hand(t).length;
  apply(t, r, { multi0: [a.instanceId, b.instanceId] });
  check('both chosen creatures are 3/3', JSON.stringify(pt(t, a)) === '[3,3]' && JSON.stringify(pt(t, b)) === '[3,3]', JSON.stringify([pt(t, a), pt(t, b)]));
  check('the third creature is unchanged', JSON.stringify(pt(t, c3)) === '[4,4]');
  check('both have flying; the third does not', hasKw(t, a) && hasKw(t, b) && !hasKw(t, c3));
  const da = definitionFor(t.game, a);
  check('A is now also a blue Illusion and keeps its green and its Bear type', /Illusion/.test(da.typeLine) && /Bear/.test(da.typeLine) && (da.colors || []).includes('U') && (da.colors || []).includes('G'), JSON.stringify([da.typeLine, da.colors]));
  check('it draws a card', hand(t).length === h0 + 1);
  check('the effects end at cleanup', (a.temporaryEffects || []).every(e => e.expires === 'cleanup'), JSON.stringify(a.temporaryEffects));
  const t2 = base(); const only = mk(t2, 0, 'battlefield', CARD('Solo', 'Creature — Bear', { p: 1, t: 1 }));
  apply(t2, r, { multi0: [only.instanceId] });
  check('one target works too', JSON.stringify(pt(t2, only)) === '[3,3]');
}

section("Tsabo's Assassin: destroy target creature if it shares a color with the most common color among all permanents (or a tie for most common)");
{
  const txt = "Destroy target creature if it shares a color with the most common color among all permanents or a color tied for most common. A creature destroyed this way can't be regenerated.";
  check("Tsabo's Assassin is fully automatic", auto("Tsabo's Assassin", 'Creature — Phyrexian Zombie Assassin', '{T}: ' + txt, { p: 2, t: 2, colors: ['B'] }));
  const r = comp(txt, "Tsabo's Assassin");
  const setup = (tcol, others) => { const t = base(); const tg = mk(t, 1, 'battlefield', CARD('Target', 'Creature — Elf', { colors: tcol })); for (const o of others) mk(t, o.p || 0, 'battlefield', SC('Extra', o.type || 'Artifact', '', { colors: o.c })); apply(t, r, { target0: tg.instanceId }); return bf(t, 1).includes(tg); };
  check('a red target while red is the most common color: destroyed', setup(['R'], [{ c: ['R'] }, { c: ['G'] }]) === false);
  check('a green target while red is more common: survives', setup(['G'], [{ c: ['R'] }, { c: ['R'] }]) === true);
  check('a green target tied with red for the most: destroyed', setup(['G'], [{ c: ['R'] }, { c: ['G'] }, { c: ['R'] }]) === false);
  check('a colorless target: survives', setup([], [{ c: ['R'] }]) === true);
  check('a multicolored target sharing one of the tied colors: destroyed', setup(['W', 'U'], [{ c: ['U'] }, { c: ['R'] }, { c: ['U', 'R'] }]) === false);
  check('opponent permanents count too (their two red outvote my one green)', setup(['G'], [{ c: ['G'] }, { c: ['R'], p: 1 }, { c: ['R'], p: 1 }, { c: ['R'], p: 1 }]) === true);
}

section('Magnanimous Magistrate: remove that many reprieve counters to return the creature that died');
{
  const TX = 'This creature enters with five reprieve counters on it.\nWhenever another nontoken creature you control dies, if its mana value was 1 or greater, you may remove that many reprieve counters from this creature. If you do, return that card to the battlefield under its owner\'s control.';
  check('the card is fully automatic', auto('Magnanimous Magistrate', 'Creature — Human Advisor', TX, { p: 3, t: 3 }));
  const kill = (t, c, who = 0) => { const ev = []; moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => { ev.push(e); queueTriggers(t.game, e); } }); return ev; };
  const mkMM = (t, n = 5) => { const m = mk(t, 0, 'battlefield', SC('Magnanimous Magistrate', 'Creature — Human Advisor', TX, { p: 3, t: 3 })); m.counters = { reprieve: n }; return m; };
  const mkCre = (t, cmc, who = 0, tok = false) => { const c = mk(t, who, 'battlefield', { ...CARD('Dead Guy', 'Creature — Elf'), cmc }); if (tok) c.token = true; return c; };
  const resolve = (t, mm, answer) => { const rows = (t.game.pendingTriggers || []).filter(x => x.sourceId === mm.instanceId); t.game.pendingTriggers = []; const out = rows.map(row => ({ row, b: { ...triggerBindings(t.game, row), sourceId: mm.instanceId }, r: comp(row.effectText || row.abilityText, 'Magnanimous Magistrate') })); for (const x of out) apply(t, x.r, { ...x.b, reprieveB177A: answer }); return out; };
  { const t = base(); const mm = mkMM(t); const d = mkCre(t, 3); kill(t, d); const out = resolve(t, mm, true);
    check('the trigger fires and reads', out.length === 1 && out[0].r.supported, JSON.stringify(out.map(x => [x.row.effectText, x.r.unsupported])));
    check('a mana value 3 creature: three counters leave, it returns', mm.counters.reprieve === 2 && bf(t).includes(d) && !gy(t).includes(d), JSON.stringify(mm.counters)); }
  { const t = base(); const mm = mkMM(t); const d = mkCre(t, 3); kill(t, d); resolve(t, mm, false);
    check('answering no: nothing happens', mm.counters.reprieve === 5 && gy(t).includes(d)); }
  { const t = base(); const mm = mkMM(t, 2); const d = mkCre(t, 3); kill(t, d); resolve(t, mm, true);
    check('only two counters left for a mana value 3 creature: it stays dead', mm.counters.reprieve === 2 && gy(t).includes(d)); }
  { const t = base(); const mm = mkMM(t); const d = mkCre(t, 0); kill(t, d); const out = resolve(t, mm, true);
    check('a mana value 0 creature does not trigger / return', mm.counters.reprieve === 5 && gy(t).includes(d), `${out.length}`); }
  { const t = base(); const mm = mkMM(t); const d = mkCre(t, 2, 0, true); kill(t, d); const out = resolve(t, mm, true);
    check('a token does not trigger it', out.length === 0 && mm.counters.reprieve === 5); }
  { const t = base(); const mm = mkMM(t); const d = mkCre(t, 2, 1); kill(t, d); const out = resolve(t, mm, true);
    check("an opponent's creature does not trigger it", out.length === 0 && mm.counters.reprieve === 5); }
}

section("Alexander, Ship's Fool: each player reveals the top card and draws it; X damage (greatest mana value revealed) to a random opponent");
{
  const NM = "Alexander, Ship's Fool", txt = 'Each player reveals the top card of their library, then draws a card. Alexander deals X damage to a random opponent, where X is the greatest mana value among cards revealed this way.';
  check('the card is fully automatic', auto(NM, 'Legendary Creature — Klingon Human', 'Vigilance, haste\n{T}: ' + txt, { p: 3, t: 3 }));
  const r = comp(txt, NM);
  check('compiles to one effect', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b177A-reveal-draw-damage', JSON.stringify(r));
  const topCard = (t, i, name, cmc) => { const c = mk(t, i, 'library', { ...SC(name, 'Creature — Bear', '', { p: 1, t: 1 }), cmc }); const l = lib(t, i); l.splice(l.indexOf(c), 1); l.unshift(c); return c; };
  { const t = base(); const a = topCard(t, 0, 'MyTop', 2), b = topCard(t, 1, 'TheirTop', 5); const l0 = t.P(0).life, l1 = t.P(1).life;
    apply(t, r);
    check('both players drew their revealed card', hand(t, 0).includes(a) && hand(t, 1).includes(b));
    check('the only opponent takes 5 (the greatest of 2 and 5); I take nothing', t.P(1).life === l1 - 5 && t.P(0).life === l0, `${t.P(0).life} ${t.P(1).life}`); }
  { const t = base(); topCard(t, 0, 'L0', 0); topCard(t, 1, 'L1', 0); const l1 = t.P(1).life; apply(t, r);
    check('all mana value 0: no damage', t.P(1).life === l1); }
  { const t = base(3); topCard(t, 0, 'A', 1); topCard(t, 1, 'B', 4); topCard(t, 2, 'C', 3); const l0 = t.P(0).life, l1 = t.P(1).life, l2 = t.P(2).life; apply(t, r);
    const hit = [l1 - t.P(1).life, l2 - t.P(2).life];
    check('three players: exactly one opponent takes 4 (the greatest), the other nothing, me nothing', hit.filter(x => x === 4).length === 1 && hit.filter(x => x === 0).length === 1 && t.P(0).life === l0, JSON.stringify(hit)); }
}

section('Obscura Ascendancy: a spell with mana value 1 + soul counters adds a counter and makes a Spirit');
{
  const TX = 'Whenever you cast a spell, if its mana value is equal to 1 plus the number of soul counters on this enchantment, put a soul counter on this enchantment, then create a 2/2 white Spirit creature token with flying.\nAs long as there are five or more soul counters on this enchantment, Spirits you control get +3/+3.';
  const t = base(); const oa = mk(t, 0, 'battlefield', SC('Obscura Ascendancy', 'Enchantment', TX));
  const cast = mv => play(t, oa, { type: 'spell-cast', controllerId: t.P(0).playerId, playerId: t.P(0).playerId, sourceId: 'sp' + mv, stackId: 's' + mv, manaValue: mv, typeLine: 'Instant' });
  const spirits = () => bf(t).filter(c => c.token && /Spirit/.test(definitionFor(t.game, c)?.typeLine || '')).length;
  let rows = cast(1);
  check('the trigger fires and reads', rows.length === 1 && rows[0].r.supported, JSON.stringify(rows.map(x => x.r)));
  check('the trigger binds the cast spell\'s mana value', rows[0]?.b.eventManaValue === 1, JSON.stringify(rows[0]?.b));
  applyEffects(t.game, t.P(0).playerId, rows[0].r.effects, { ...rows[0].b, onEvent: e => queueTriggers(t.game, e) });
  check('mana value 1 with no counters: one soul counter and one Spirit', oa.counters?.soul === 1 && spirits() === 1, JSON.stringify({ c: oa.counters, s: spirits() }));
  rows = cast(3); applyEffects(t.game, t.P(0).playerId, rows[0].r.effects, { ...rows[0].b, onEvent: e => queueTriggers(t.game, e) });
  check('mana value 3 with one counter: nothing', oa.counters?.soul === 1 && spirits() === 1, JSON.stringify({ c: oa.counters, s: spirits() }));
  rows = cast(2); applyEffects(t.game, t.P(0).playerId, rows[0].r.effects, { ...rows[0].b, onEvent: e => queueTriggers(t.game, e) });
  check('mana value 2 with one counter: second counter and Spirit', oa.counters?.soul === 2 && spirits() === 2, JSON.stringify({ c: oa.counters, s: spirits() }));
  const t2 = base(); const oa2 = mk(t2, 0, 'battlefield', SC('Obscura Ascendancy', 'Enchantment', TX));
  queueTriggers(t2.game, { type: 'spell-cast', controllerId: t2.P(1).playerId, playerId: t2.P(1).playerId, sourceId: 'sp', stackId: 's', manaValue: 1, typeLine: 'Instant' });
  check("an opponent's spell does not trigger it", pendingFor(t2, oa2).length === 0);
  check('the card is fully automatic', auto('Obscura Ascendancy', 'Enchantment', TX));
  // the static: Spirits you control get +3/+3 once there are five or more soul counters
  const t3 = base(); const oa3 = mk(t3, 0, 'battlefield', SC('Obscura Ascendancy', 'Enchantment', TX));
  const sp = mk(t3, 0, 'battlefield', SC('Spirit Token', 'Token Creature — Spirit', '', { p: 2, t: 2 })), bear = mk(t3, 0, 'battlefield', CARD('Bear', 'Creature — Bear')), theirSp = mk(t3, 1, 'battlefield', SC('Their Spirit', 'Creature — Spirit', '', { p: 2, t: 2 }));
  oa3.counters = { soul: 4 };
  check('four soul counters: no bonus', JSON.stringify(pt(t3, sp)) === '[2,2]', JSON.stringify(pt(t3, sp)));
  oa3.counters = { soul: 5 };
  check('five soul counters: my Spirit is 5/5', JSON.stringify(pt(t3, sp)) === '[5,5]', JSON.stringify(pt(t3, sp)));
  check('a non-Spirit of mine and their Spirit stay 2/2', JSON.stringify(pt(t3, bear)) === '[2,2]' && JSON.stringify(pt(t3, theirSp)) === '[2,2]');
}
done();
