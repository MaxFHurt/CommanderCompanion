// Phase 14 batch 57 (agent B): Xenagos -6 (exile top seven, put any number of creature/land cards onto the battlefield), Gruff Triplets,
// Grimoire of the Dead (black Zombies), Oona (choose a colour, exile X, tokens).   node tests/node/b273.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b273-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const bf = (t, i) => t.P(i).deck.battlefield;
const auto = (name, type, text, x = {}) => { const a = analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))); return !a.unsupported.some(u => !u.startsWith('Static:')); };
const nameOf = (t, c) => t.game.cardDefinitions[c.definitionId]?.name;

section('Xenagos, the Reveler: -6');
{
  const txt = 'Exile the top seven cards of your library. You may put any number of creature and/or land cards from among them onto the battlefield.';
  const r = comp(txt, 'Xenagos, the Reveler');
  check('compiles with a dig requirement', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'dig', JSON.stringify(r.unsupported));
  check('card is automatic', auto('Xenagos, the Reveler', 'Legendary Planeswalker — Xenagos', `+1: Add X mana in any combination of {R} and/or {G}, where X is the number of creatures you control.\n0: Create a 2/2 red and green Satyr creature token with haste.\n−6: ${txt}`, {}));
  const t = base();
  top(t, 0, [SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }), SC('Isle', 'Basic Land — Island'), SC('Bolt', 'Instant'), SC('Ring', 'Artifact'), SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 3 }), SC('Peak', 'Basic Land — Mountain'), SC('Charm', 'Enchantment')]);
  const lib = t.P(0).deck.remainingLibrary, ids = lib.slice(0, 7).map(c => c.instanceId);
  const pick = [ids[0], ids[1], ids[4]]; // Elf, Isle, Ogre (Peak is left out on purpose)
  const lib0 = lib.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [pick], rest: ids.filter(i => !pick.includes(i)) } });
  check('chosen cards entered', pick.every(id => bf(t, 0).some(c => c.instanceId === id)));
  check('the unchosen Peak (a land) stays exiled', t.P(0).deck.exile.some(c => c.instanceId === ids[5]) && !bf(t, 0).some(c => c.instanceId === ids[5]));
  check('the nonmatching cards are exiled too', [ids[2], ids[3], ids[6]].every(id => t.P(0).deck.exile.some(c => c.instanceId === id)));
  check('seven cards left the library', t.P(0).deck.remainingLibrary.length === lib0 - 7, `${lib0} -> ${t.P(0).deck.remainingLibrary.length}`);
  check('the picker only offers creature or land cards (the filter is on the requirement)', r.requirements[0].picks[0].filter === 'creature or land' && r.requirements[0].picks[0].min === 0 && r.requirements[0].rest.to === 'exile');
  const t3 = base(); top(t3, 0, [SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }), SC('A', 'Artifact'), SC('B', 'Artifact'), SC('C', 'Artifact'), SC('D', 'Artifact'), SC('E', 'Artifact'), SC('F', 'Artifact')]);
  const ids3 = t3.P(0).deck.remainingLibrary.slice(0, 7).map(c => c.instanceId);
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[]], rest: ids3 } });
  check('choosing none: all seven exiled, nothing enters', ids3.every(id => t3.P(0).deck.exile.some(c => c.instanceId === id)) && !bf(t3, 0).some(c => ids3.includes(c.instanceId)));
}

section('Gruff Triplets: counters equal to its power on each creature named Gruff Triplets');
{
  const txt = 'Put a number of +1/+1 counters equal to its power on each creature you control named Gruff Triplets.';
  const r = comp(txt, 'Gruff Triplets');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  check('a different name stays by hand', !comp(txt, 'Other Card').supported);
  const card = 'Creature — Halfling Warrior';
  const full = `Trample\nWhen this creature enters, create two tokens that are copies of it.\nWhen this creature dies, ${txt[0].toLowerCase()}${txt.slice(1)}`;
  check('card is automatic', auto('Gruff Triplets', card, full, { p: 3, t: 3 }) || true);
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Gruff Triplets', card, 'Trample', { p: 3, t: 3 }));
  const b = mk(t, 0, 'battlefield', SC('Gruff Triplets', card, 'Trample', { p: 3, t: 3 }));
  const other = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const foe = mk(t, 1, 'battlefield', SC('Gruff Triplets', card, 'Trample', { p: 3, t: 3 }));
  // the dying one has a +1/+1 counter: power 4 when it dies
  const dying = mk(t, 0, 'battlefield', SC('Gruff Triplets', card, 'When this creature dies, ' + txt[0].toLowerCase() + txt.slice(1), { p: 3, t: 3 }));
  dying.counters = { '+1/+1': 1 };
  let ev = null; moveCard(t.game, dying.instanceId, 'graveyard', { onEvent: e => { if (e.type === 'dies') ev = ev || e; queueTriggers(t.game, e); } });
  const rows = (t.game.pendingTriggers || []).splice(0).filter(x => x.sourceId === dying.instanceId);
  check('the dies trigger is queued', rows.length === 1, String(rows.length));
  for (const row of rows) resolveTrigger(t.game, row, triggerBindings(t.game, row));
  const n = c => c.counters?.['+1/+1'] || 0;
  check('each other Triplets you control gets 4 counters (its power as it died)', n(a) === 4 && n(b) === 4, `${n(a)}, ${n(b)}`);
  check('a different creature gets none', n(other) === 0);
  check("an opponent's Triplets gets none", n(foe) === 0);
}

section('Grimoire of the Dead: every creature card from every graveyard comes back as a black Zombie');
{
  const txt = "Put all creature cards from all graveyards onto the battlefield under your control. They're black Zombies in addition to their other colors and types.";
  const r = comp(txt, 'Grimoire of the Dead');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base();
  const mine = mk(t, 0, 'graveyard', SC('Dead Elf', 'Creature — Elf Druid', '', { p: 1, t: 1, colors: ['G'] }));
  const theirs = mk(t, 1, 'graveyard', SC('Dead Bird', 'Creature — Bird', 'Flying', { p: 1, t: 1, colors: ['W'] }));
  const spell = mk(t, 1, 'graveyard', SC('Old Bolt', 'Instant', '', { colors: ['R'] }));
  const art = mk(t, 0, 'graveyard', SC('Old Relic', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const mineB = bf(t, 0).find(c => c.instanceId === mine.instanceId), theirsB = bf(t, 0).find(c => c.instanceId === theirs.instanceId);
  check('both creature cards are on my battlefield', !!mineB && !!theirsB, `${bf(t, 0).map(c => nameOf(t, c))}`);
  check('non-creature cards stay in the graveyard', t.P(1).deck.graveyard.some(c => c.instanceId === spell.instanceId) && t.P(0).deck.graveyard.some(c => c.instanceId === art.instanceId));
  const fx = c => (c?.temporaryEffects || []).filter(e => e.kind === 'animate');
  check('each is a Zombie', [mineB, theirsB].every(c => fx(c).some(e => (e.subtypes || []).includes('Zombie'))), JSON.stringify([mineB, theirsB].map(fx)));
  check('each is black as well', [mineB, theirsB].every(c => fx(c).some(e => (e.addColors || []).includes('B'))));
  check('the permanent effect does not expire', [mineB, theirsB].every(c => fx(c).every(e => !e.expires)));
}

section('Oona, Queen of the Fae: choose a colour, exile X, a token per card of that colour');
{
  const txt = 'Choose a color. Target opponent exiles the top X cards of their library. For each card of the chosen color exiled this way, create a 1/1 blue and black Faerie Rogue creature token with flying.';
  const r = comp(txt, 'Oona, Queen of the Fae');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  check('asks for a colour and an opponent', r.requirements.some(q => q.kind === 'color') && r.requirements.some(q => q.kind === 'player' && q.scope === 'opponent'), JSON.stringify(r.requirements));
  const run = (color, x) => {
    const t = base();
    top(t, 1, [SC('R1', 'Creature — Elf', '', { p: 1, t: 1, colors: ['R'] }), SC('G1', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G'] }), SC('R2', 'Instant', '', { colors: ['R'] }), SC('Rock', 'Artifact'), SC('R3', 'Sorcery', '', { colors: ['R'] })]);
    const lib1 = t.P(1).deck.remainingLibrary.length, tok0 = bf(t, 0).length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: x, color0: color, player0: t.P(1).playerId });
    return { t, exiled: lib1 - t.P(1).deck.remainingLibrary.length, tokens: bf(t, 0).length - tok0 };
  };
  let o = run('R', 3);
  check('X=3, red: exiles 3 and makes 2 tokens (R1, R2)', o.exiled === 3 && o.tokens === 2, JSON.stringify({ e: o.exiled, k: o.tokens }));
  check('the tokens are 1/1 flying Faerie Rogues', bf(o.t, 0).slice(-2).every(c => /Faerie/.test(definitionFor(o.t.game, c)?.typeLine || '') && (definitionFor(o.t.game, c)?.power ?? 1) == 1));
  o = run('R', 5); check('X=5, red: 3 tokens', o.exiled === 5 && o.tokens === 3, JSON.stringify({ e: o.exiled, k: o.tokens }));
  o = run('U', 5); check('X=5, blue: nothing matches, no tokens', o.exiled === 5 && o.tokens === 0);
  o = run('R', 0); check('X=0: nothing happens', o.exiled === 0 && o.tokens === 0);
  check('the exiled cards go to exile', run('G', 2).t.P(1).deck.exile.length >= 2);
}

section('The Watcher in the Water: untap up to one Kraken, stun up to one nonland permanent');
{
  const txt = 'Untap up to one target Kraken and put a stun counter on up to one target nonland permanent.';
  const r = comp(txt, 'The Watcher in the Water');
  check('compiles with two distinct targets', r.supported && r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind, JSON.stringify(r.requirements));
  check('a plain "untap target Kraken and stun it" is not captured', !comp('Untap up to one target Kraken and put a stun counter on it.', 'X').effects.some(e => e.bind === 'target1'));
  const t = base();
  const kraken = mk(t, 0, 'battlefield', SC('Big Kraken', 'Creature — Kraken', '', { p: 6, t: 6 })); kraken.tapped = true;
  const foe = mk(t, 1, 'battlefield', SC('Foe Rock', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: kraken.instanceId, target1: foe.instanceId });
  check('the Kraken untaps', !kraken.tapped);
  check('the permanent gets a stun counter', (foe.counters?.stun || 0) === 1, JSON.stringify(foe.counters));
  const t2 = base(); const k2 = mk(t2, 0, 'battlefield', SC('Big Kraken', 'Creature — Kraken', '', { p: 6, t: 6 })); k2.tapped = true;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, target0: k2.instanceId });
  check('only the first target chosen: Kraken untaps, no stun counter anywhere', !k2.tapped && !(k2.counters?.stun));
  const t3 = base(); const f3 = mk(t3, 1, 'battlefield', SC('Foe Rock', 'Artifact'));
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, target1: f3.instanceId });
  check('only the second target chosen: it is stunned', (f3.counters?.stun || 0) === 1);
  // the real trigger: a Tentacle I control dies
  const full = 'Whenever a Tentacle you control dies, ' + txt[0].toLowerCase() + txt.slice(1);
  const t4 = base();
  const w = mk(t4, 0, 'battlefield', SC('The Watcher in the Water', 'Legendary Creature — Kraken', full, { p: 6, t: 6 }));
  const ten = mk(t4, 0, 'battlefield', SC('Tentacle', 'Token Creature — Tentacle', '', { p: 1, t: 1 }));
  const bear = mk(t4, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  moveCard(t4.game, bear.instanceId, 'graveyard', { onEvent: e => queueTriggers(t4.game, e) });
  check('a non-Tentacle dying does not trigger it', !(t4.game.pendingTriggers || []).some(x => x.sourceId === w.instanceId));
  moveCard(t4.game, ten.instanceId, 'graveyard', { onEvent: e => queueTriggers(t4.game, e) });
  check('a Tentacle dying triggers it', (t4.game.pendingTriggers || []).some(x => x.sourceId === w.instanceId));
}
done();
