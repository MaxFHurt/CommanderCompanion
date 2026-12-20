// Phase 15 batch 47 (agent C): Gravestorm, "choose one or both", choose-both conditions (Soul Transfer), Bookwurm / Screaming Swarm,
// Face Yourself, Storm of Memories, Veilstone Amulet.   node tests/node/b244.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(47);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, checkCondition } from '../../src/engine/effects.js';
import { modalSpellSpec } from '../../src/engine/abilities.js';
import { castTriggers } from '../../src/engine/keyword-triggers.js';
import { queueSpecialTrigger } from '../../src/game/ops.js';
import { cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b244-def-${++uid}`;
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
const creature = (t, i, name, type = 'Creature — Bear', p = 2, th = 2, x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p, t: th, ...x }));
const onBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const inGy = (t, i, c) => t.P(i).deck.graveyard.some(x => x.instanceId === c.instanceId);
const def = (name, type, text) => scryfallToDefinition(SC(name, type, text));

section('Gravestorm: the count is every permanent put into a graveyard this turn');
{
  const t = base(); t.game.turnNumber = 5;
  const a = creature(t, 0, 'A'), b = creature(t, 1, 'B'), c = creature(t, 1, 'C');
  check('nothing died: no count yet', !t.game.gravestormB157C || t.game.gravestormB157C.turn !== 5);
  moveCard(t.game, a.instanceId, 'graveyard'); moveCard(t.game, b.instanceId, 'graveyard');
  moveCard(t.game, c.instanceId, 'exile');
  check('two permanents to a graveyard, one to exile: count 2', t.game.gravestormB157C?.n === 2 && t.game.gravestormB157C.turn === 5, JSON.stringify(t.game.gravestormB157C));
  const tok = creature(t, 0, 'Tok', 'Token Creature — Bear'); tok.token = true;
  moveCard(t.game, tok.instanceId, 'graveyard');
  check('a token counts too', t.game.gravestormB157C.n === 3);
  const spell = scryfallToDefinition(SC('Follow the Bodies', 'Sorcery', 'Gravestorm (When you cast this spell, copy it for each permanent put into a graveyard from the battlefield this turn.)\nInvestigate.'));
  const card = mk(t, 0, 'hand', SC('Follow the Bodies', 'Sorcery', spell.oracleText));
  const trs = castTriggers(t.game, t.P(0), card, t.game.cardDefinitions[card.definitionId]);
  check('the spell has a gravestorm cast trigger', trs.length === 1 && trs[0].special === 'storm' && trs[0].gravestorm === true, JSON.stringify(trs));
  queueSpecialTrigger(t.game, t.P(0), card, t.game.cardDefinitions[card.definitionId], trs[0], 'stack-1');
  const pt = t.game.pendingTriggers.at(-1);
  check('storm count = 3', pt.special === 'storm' && pt.stormCount === 3, JSON.stringify(pt.stormCount));
  t.game.turnNumber = 6;
  queueSpecialTrigger(t.game, t.P(0), card, t.game.cardDefinitions[card.definitionId], trs[0], 'stack-2');
  check('next turn the count starts again (0 copies)', t.game.pendingTriggers.at(-1).stormCount === 0);
  const plain = mk(t, 0, 'hand', SC('Plain Storm', 'Sorcery', 'Storm (When you cast this spell, copy it for each spell cast before it this turn.)\nDraw a card.'));
  check('ordinary Storm is unchanged', castTriggers(t.game, t.P(0), plain, t.game.cardDefinitions[plain.definitionId]).every(x => !x.gravestorm));
}

section('Choose one or both / choose both if you control an artifact and an enchantment');
{
  const fm = modalSpellSpec(def('Fortuitous Find', 'Sorcery', 'Choose one or both —\n• Return target artifact card from your graveyard to your hand.\n• Return target creature card from your graveyard to your hand.'));
  check('one or both: one or more of two modes, both compile', fm && fm.oneOrMore && fm.modes.length === 2 && fm.compiledModes.every(x => x.supported), JSON.stringify(fm && { o: fm.oneOrMore, m: fm.modes.length }));
  const st = modalSpellSpec(def('Soul Transfer', 'Sorcery', 'Choose one. If you control an artifact and an enchantment as you cast this spell, you may choose both instead.\n• Exile target creature or planeswalker.\n• Return target creature or planeswalker card from your graveyard to your hand.'));
  check('Soul Transfer: choose one, with a choose-both condition', st && !st.oneOrMore && st.count === 1 && st.modes.length === 2 && st.bothCond === 'you control an artifact and an enchantment' && !st.commanderBoth, JSON.stringify(st && { c: st.count, b: st.bothCond, cb: st.commanderBoth }));
  const t = base();
  check('no artifact or enchantment: cannot choose both', checkCondition(t.game, t.P(0).playerId, st.bothCond, {}) === false);
  mk(t, 0, 'battlefield', SC('Relic', 'Artifact'));
  check('only an artifact: cannot choose both', checkCondition(t.game, t.P(0).playerId, st.bothCond, {}) === false);
  mk(t, 0, 'battlefield', SC('Charm', 'Enchantment'));
  check('an artifact and an enchantment: may choose both', checkCondition(t.game, t.P(0).playerId, st.bothCond, {}) === true);
  const jw = modalSpellSpec(def("Jeska's Will", 'Instant', "Choose one. If you control a commander as you cast this spell, you may choose both instead.\n• Add {R} for each card in target opponent's hand.\n• Exile the top three cards of your library. You may play them this turn."));
  check("a commander condition keeps its old reading", jw && jw.commanderBoth === true && !jw.bothCond);
  const plain = modalSpellSpec(def('Plain Charm', 'Instant', 'Choose one —\n• Draw a card.\n• Gain 2 life.'));
  check('an ordinary "choose one" has no both condition', plain && !plain.oneOrMore && !plain.bothCond && !plain.commanderBoth);
}

section('Bookwurm / Screaming Swarm: from the graveyard into the library, second / third from the top');
{
  const r = comp('Put this card from your graveyard into your library third from the top.', 'Bookwurm');
  check('Bookwurm compiles', r.supported && r.effects[0]?.kind === 'b157C-self-nth' && r.effects[0].position === 2, JSON.stringify(r.effects));
  const t = base(); for (let i = 0; i < 5; i++) mk(t, 0, 'library', SC(`Lib${i}`, 'Land'));
  const w = mk(t, 0, 'graveyard', SC('Bookwurm', 'Creature — Wurm', '', { p: 6, t: 7 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: w.instanceId });
  const lib = t.P(0).deck.remainingLibrary;
  check('it is third from the top', lib.indexOf(lib.find(c => c.instanceId === w.instanceId)) === 2 && !inGy(t, 0, w), String(lib.findIndex(c => c.instanceId === w.instanceId)));
  const t2 = base(); const w2 = creature(t2, 0, 'Bookwurm', 'Creature — Wurm', 6, 7); const n = t2.P(0).deck.remainingLibrary.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: w2.instanceId });
  check('not in the graveyard (on the battlefield): nothing happens', onBf(t2, 0, w2) && t2.P(0).deck.remainingLibrary.length === n);
  const r2 = comp('Put this card from your graveyard into your library second from the top.', 'Screaming Swarm');
  const t3 = base(); const s = mk(t3, 0, 'graveyard', SC('Screaming Swarm', 'Creature — Bird'));
  applyEffects(t3.game, t3.P(0).playerId, r2.effects, { sourceId: s.instanceId });
  check('Screaming Swarm: second from the top', t3.P(0).deck.remainingLibrary.findIndex(c => c.instanceId === s.instanceId) === 1);
  check('"on the bottom" still stays by hand', !comp('Put this card from your graveyard on the bottom of your library.').supported || comp('Put this card from your graveyard on the bottom of your library.').effects.every(e => e.kind !== 'b157C-self-nth'));
}

section('Veilstone Amulet: your creatures have hexproof this turn');
{
  const r = comp("Creatures you control can't be the targets of spells or abilities your opponents control this turn.", 'Veilstone Amulet');
  check('compiles to hexproof for your creatures until end of turn', r.supported && r.effects.length === 1 && r.effects[0].keyword === 'hexproof' && r.effects[0].scope === 'you', JSON.stringify(r.effects));
  const t = base(), mine = creature(t, 0, 'Mine'), theirs = creature(t, 1, 'Theirs');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const hp = c => cardHasKeyword(c, t.game.cardDefinitions[c.definitionId], 'hexproof', t.game);
  check('my creature has hexproof; theirs does not', hp(mine) && !hp(theirs));
}

section('Face Yourself: haste copies of each creature, sacrificed at the end step unless you control a planeswalker');
{
  const txt = 'For each creature target player controls, create a token that\'s a copy of that creature, except it has haste and "At the beginning of the end step, if you don\'t control a planeswalker, sacrifice this token."';
  const r = comp(txt, 'Face Yourself');
  check('compiles with a player target', r.supported && r.effects[0]?.kind === 'b157C-face-yourself' && r.requirements[0]?.kind === 'player', JSON.stringify(r));
  const make = (withPw) => {
    const t = base(); const a = creature(t, 1, 'Ogre', 'Creature — Ogre', 3, 3), b = creature(t, 1, 'Elf', 'Creature — Elf', 1, 1); const mine = creature(t, 0, 'Mine');
    if (withPw) mk(t, 0, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace'));
    const before = t.P(0).deck.battlefield.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
    return { t, a, b, mine, before };
  };
  const { t, before } = make(false);
  const toks = t.P(0).deck.battlefield.filter(c => c.token);
  check('one token per creature they control (2), under my control', toks.length === 2 && t.P(0).deck.battlefield.length === before + 2 && t.P(1).deck.battlefield.length === 2, `${toks.length}`);
  check('the tokens have haste', toks.every(c => cardHasKeyword(c, t.game.cardDefinitions[c.definitionId], 'haste', t.game)));
  check('their own creatures are untouched', t.P(1).deck.battlefield.filter(c => c.token).length === 0);
  const dt = (t.game.delayedTriggers || []).at(-1);
  check('one delayed end-step check naming exactly those tokens', dt && dt.when.event === 'end-step' && toks.every(c => JSON.stringify(dt.effects).includes(c.instanceId)), JSON.stringify(dt?.effects));
  applyEffects(t.game, t.P(0).playerId, dt.effects, { sourceId: null });
  check('end step with no planeswalker: tokens sacrificed, my other creature stays', t.P(0).deck.battlefield.filter(c => c.token).length === 0 && t.P(0).deck.battlefield.length === before);
  const w = make(true);
  const dt2 = (w.t.game.delayedTriggers || []).at(-1);
  applyEffects(w.t.game, w.t.P(0).playerId, dt2.effects, { sourceId: null });
  check('end step while I control a planeswalker: the tokens stay', w.t.P(0).deck.battlefield.filter(c => c.token).length === 2);
}

section('Storm of Memories: exile an instant or sorcery with mana value 3 or less from the graveyard at random, then may cast it free');
{
  const txt = 'Exile an instant or sorcery card with mana value 3 or less from your graveyard at random. You may cast it without paying its mana cost. If that spell would be put into a graveyard, exile it instead.';
  const r = comp(txt, 'Storm of Memories');
  check('compiles', r.supported && r.effects[0]?.kind === 'b157C-gy-exile-random' && r.effects[1]?.kind === 'b114-permit', JSON.stringify(r.effects));
  const t = base();
  const small = mk(t, 0, 'graveyard', SC('Bolt', 'Instant', '', { cmc: 1 })), big = mk(t, 0, 'graveyard', SC('Big Spell', 'Sorcery', '', { cmc: 6 })), cr = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { cmc: 2, p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const ex = t.P(0).deck.exile.map(c => c.instanceId);
  check('only the small instant is exiled (not the big sorcery, not the creature)', ex.includes(small.instanceId) && !ex.includes(big.instanceId) && !ex.includes(cr.instanceId) && inGy(t, 0, big) && inGy(t, 0, cr));
  check('it may be cast free now', (t.game.flow?.freeCastQueue || []).some(x => x.instanceId === small.instanceId) || t.game.flow?.freeCast?.instanceId === small.instanceId, JSON.stringify(t.game.flow?.freeCastQueue));
  check('it is marked to be exiled instead of going to the graveyard', small.exileInsteadOfGraveyard === true);
  const t2 = base(); const only = mk(t2, 0, 'graveyard', SC('Expensive', 'Sorcery', '', { cmc: 5 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('no card with mana value 3 or less: nothing exiled, nothing to cast', inGy(t2, 0, only) && !(t2.game.flow?.freeCastQueue || []).length && !t2.game.flow?.freeCast);
}

done();
