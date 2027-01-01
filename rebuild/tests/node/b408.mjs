// Phase 14 batch 102 (agent A): more library searches (effects-b212A.js). Each family is played with real picks and moves.
//   node tests/node/b408.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { librarySearchSpec, searchFilter } from '../../src/game/library-search.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b408-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone === 'exile' ? 'graveyard' : zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const me = t => t.P(0);
const inZone = (t, z, c) => t.P(0).deck[z === 'library' ? 'remainingLibrary' : z].some(x => x.instanceId === c.instanceId);
const nameOf = (t, id) => t.game.cardDefinitions[[...Object.values(t.P(0).deck)].flat().find(c => c.instanceId === id)?.definitionId]?.name;
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
/** Compile, ask (pick(decision) returns ids; by default everything offered, up to max) and apply. */
function play(t, text, { pick, bindings = {}, name } = {}) {
  const r = comp(text, name), asked = [], b = { sourceId: null, ...bindings };
  if (!r.supported) return { r, asked, b };
  gatherRequirements(t.game, { player: me(t), sourceName: 'Test Card', cancellable: false }, r.requirements, b, (key, make) => {
    const d = make(); asked.push(d);
    return pick ? pick(d, asked.length - 1) : d.options.slice(0, d.max || 1).map(o => o.id);
  }, 'resolve');
  applyEffects(t.game, me(t).playerId, r.effects, b);
  return { r, asked, b };
}
const offered = d => (d?.options || []).map(o => o.label).sort();
const named = (n, type = 'Creature — Beast', text = '', x = {}) => SC(n, type, text, /Creature/.test(type) ? { p: 1, t: 1, ...x } : x);

section('a named card from library and/or graveyard (names with commas)');
{
  const txt = 'Search your library and/or graveyard for a card named Liliana, Death Wielder, reveal it, and put it into your hand. If you search your library this way, shuffle.';
  const t = base(); const want = mk(t, 0, 'graveyard', named('Liliana, Death Wielder', 'Legendary Planeswalker — Liliana'));
  mk(t, 0, 'library', named('Liliana, Death Mage', 'Legendary Planeswalker — Liliana'));
  const { r, asked } = play(t, txt);
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  check('only the exact name is offered', offered(asked[0]).join('|') === 'Liliana, Death Wielder', offered(asked[0]));
  check('from the graveyard into the hand', inZone(t, 'hand', want) && !inZone(t, 'graveyard', want));
  const t2 = base(); const w2 = mk(t2, 0, 'library', named('Huatli, Dinosaur Knight', 'Legendary Planeswalker — Huatli'));
  play(t2, 'Search your library and/or graveyard for a card named Huatli, Dinosaur Knight, reveal it, then put it into your hand. If you search your library this way, shuffle.');
  check('"reveal it, then put it into your hand"', inZone(t2, 'hand', w2));
}
section('library, graveyard and hand; put onto the battlefield');
{
  const txt = 'Search your graveyard, hand, and/or library for a card named Scion of Darkness and put it onto the battlefield. If you search your library this way, shuffle.';
  const t = base(); const want = mk(t, 0, 'hand', named('Scion of Darkness'));
  const { r, asked } = play(t, txt);
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  check('offered from the hand', offered(asked[0]).join() === 'Scion of Darkness', offered(asked[0]));
  check('onto the battlefield', inZone(t, 'battlefield', want) && !inZone(t, 'hand', want));
  check('the plain (library only) search does not take a zone wording', librarySearchSpec(txt) === null);
}
section('named A or B; named A and/or named B; several named cards');
{
  const txt = 'Search your library for a card named Festering Newt or Bubbling Cauldron, put it onto the battlefield tapped, then shuffle.';
  const t = base(); const newt = mk(t, 0, 'library', named('Festering Newt')); mk(t, 0, 'library', named('Bubbling Cauldron', 'Artifact')); mk(t, 0, 'library', named('Bubbling Muck', 'Artifact'));
  const { r, asked } = play(t, txt, { pick: d => d.options.filter(o => o.label === 'Festering Newt').map(o => o.id) });
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  check('either name, nothing else', offered(asked[0]).join('|') === 'Bubbling Cauldron|Festering Newt', offered(asked[0]));
  check('battlefield tapped', inZone(t, 'battlefield', newt) && me(t).deck.battlefield.find(c => c.instanceId === newt.instanceId).tapped);
  const t2 = base(); const a = mk(t2, 0, 'library', named('Alpine Watchdog')), b = mk(t2, 0, 'library', named('Igneous Cur'));
  play(t2, 'Search your library for a card named Alpine Watchdog and/or a card named Igneous Cur, reveal them, put them into your hand, then shuffle.');
  check('Alpine Houndmaster: both to hand', inZone(t2, 'hand', a) && inZone(t2, 'hand', b));
  const t3 = base(); const f = mk(t3, 0, 'graveyard', named('Forest', 'Basic Land — Forest')), g = mk(t3, 0, 'library', named('Brambleweft Behemoth')), n = mk(t3, 0, 'library', named('Nissa, Genesis Mage', 'Legendary Planeswalker — Nissa'));
  const e = play(t3, "Search your library and graveyard for a card named Forest, a card named Brambleweft Behemoth, and a card named Nissa, Genesis Mage. Reveal those cards, put them into your hand, then shuffle.");
  check("Nissa's Encouragement: three cards", e.r.supported && inZone(t3, 'hand', g) && inZone(t3, 'hand', n) && (inZone(t3, 'hand', f) || me(t3).deck.hand.length === 3), JSON.stringify(me(t3).deck.hand.length));
  const t4 = base(); const y = mk(t4, 0, 'graveyard', named('Jiang Yanggu', 'Legendary Planeswalker — Yanggu'));
  const j = play(t4, 'Search your library and graveyard for a basic land card and a card named Jiang Yanggu, reveal them, put them into your hand, then shuffle.');
  check('Journey for the Elixir: a basic land and Jiang Yanggu', j.r.supported && inZone(t4, 'hand', y) && me(t4).deck.hand.length === 2, me(t4).deck.hand.length);
  const t5 = base(); const s = mk(t5, 0, 'graveyard', named('Starship Enterprise', 'Legendary Artifact — Spacecraft'));
  mk(t5, 0, 'library', named('Starship Other', 'Artifact'));
  const k = play(t5, 'Search your library and/or graveyard for a basic land card or a card named Starship Enterprise, reveal it, and put it into your hand. If you search your library this way, shuffle.', { pick: d => d.options.filter(o => o.label === 'Starship Enterprise').map(o => o.id) });
  check('Kirk: basic land or the named ship', k.r.supported && inZone(t5, 'hand', s) && offered(k.asked[0]).every(x => x === 'Starship Enterprise' || x === 'Forest' || x === 'Island'), offered(k.asked[0]));
}
section('card filters');
{
  const t = base(); const big = mk(t, 0, 'library', named('Tall', 'Creature — Wall', '', { p: 0, t: 6 })); mk(t, 0, 'library', named('Small', 'Creature — Beast', '', { p: 5, t: 5 }));
  const y = play(t, 'Search your library for a creature card with power or toughness 6 or greater, reveal it, put it into your hand, then shuffle.');
  check('Rootless Yew: power OR toughness 6+', y.r.supported && offered(y.asked[0]).includes('Tall') && !offered(y.asked[0]).includes('Small') && inZone(t, 'hand', big), offered(y.asked[0]));
  const t2 = base(); const h = mk(t2, 0, 'library', named('Hexer', 'Creature — Elf', 'Hexproof', { keywords: ['Hexproof'] })); mk(t2, 0, 'library', named('Granter', 'Creature — Elf', 'Creatures you control have trample.', { keywords: [] }));
  const m = play(t2, 'Search your library for a creature card with deathtouch, hexproof, reach, or trample and reveal it. Shuffle and put that card on top.', { pick: d => [h.instanceId] });
  check('Mwonvuli: a keyword the card has, not one it mentions', m.r.supported && offered(m.asked[0]).includes('Hexer') && !offered(m.asked[0]).includes('Granter'), offered(m.asked[0]));
  check('it ends on top of the shuffled library', me(t2).deck.remainingLibrary[0].instanceId === h.instanceId);
  const t3 = base(); mk(t3, 0, 'library', named('Flashy', 'Instant', 'Draw a card.\nFlashback {2}{U}', { keywords: ['Flashback'] })); mk(t3, 0, 'library', named('Talker', 'Sorcery', 'Target card gains flashback until end of turn.'));
  const p = play(t3, 'Search your library for a card with flashback or disturb, put it into your graveyard, then shuffle.');
  check('Phantom Carriage: into the graveyard', p.r.supported && offered(p.asked[0]).join() === 'Flashy' && me(t3).deck.graveyard.length === 1, offered(p.asked[0]));
  const t4 = base(); mk(t4, 0, 'library', named('Aura A', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.')); mk(t4, 0, 'library', named('Aura B', 'Enchantment — Aura', 'Enchant creature you control')); mk(t4, 0, 'library', named('Aura C', 'Enchantment — Aura', 'Enchant land'));
  const a = play(t4, 'Search your library for an Aura card with enchant creature, reveal it, put it into your hand, then shuffle.');
  check('Tallowisp: "Enchant creature" only', a.r.supported && offered(a.asked[0]).join() === 'Aura A', offered(a.asked[0]));
  const t5 = base(); mk(t5, 0, 'graveyard', named('Vanilla', 'Creature — Beast')); mk(t5, 0, 'library', named('Wordy', 'Creature — Beast', 'Flying'));
  const f = play(t5, 'Search your library and/or graveyard for a creature card with no abilities, reveal it, and put it into your hand. If you search your library this way, shuffle.');
  check('Fang-Druid: no abilities', f.r.supported && offered(f.asked[0]).includes('Vanilla') && !offered(f.asked[0]).includes('Wordy'), offered(f.asked[0]));
  const t6 = base(); mk(t6, 0, 'library', named('Nine', 'Creature — Giant', '', { mv: 9 })); mk(t6, 0, 'library', named('Nine B', 'Sorcery', '', { mv: 9 })); mk(t6, 0, 'library', named('Eight', 'Creature — Giant', '', { mv: 8 }));
  const g = play(t6, 'Search your library for any number of cards that have mana value 9, reveal them, put them into your hand, then shuffle.');
  check('Grozoth: any number of mana value 9', g.r.supported && me(t6).deck.hand.length === 2, offered(g.asked[0]));
  const t7 = base(); const pl = mk(t7, 0, 'library', named('Big Plan', 'Enchantment — Plan'));
  play(t7, 'Search your library for a Plan card, reveal it, put it into your hand, then shuffle.');
  check('a Plan card', inZone(t7, 'hand', pl) && me(t7).deck.hand.length === 1);
  const t8 = base(); mk(t8, 0, 'battlefield', named('Forest', 'Basic Land — Forest')); mk(t8, 0, 'library', named('Island', 'Basic Land — Island'));
  const hv = play(t8, "Search your library for a basic land card that doesn't share a land type with a land you control, put that card onto the battlefield, then shuffle.");
  check('Hiveheart: no Forest while you control one', hv.r.supported && offered(hv.asked[0]).length > 0 && offered(hv.asked[0]).every(x => x === 'Island'), offered(hv.asked[0]));
}
section('any number of cards: exile, or on top');
{
  const t = base(); mk(t, 0, 'library', named('Rock', 'Artifact'));
  const lands = me(t).deck.remainingLibrary.filter(c => /Land/.test(t.game.cardDefinitions[c.definitionId].typeLine)).length;
  const s = play(t, 'Search your library for any number of nonland cards, exile them, then shuffle.', { pick: d => d.options.filter(o => o.label === 'Rock').map(o => o.id) });
  check('Selective Memory: the chosen nonland is exiled', s.r.supported && me(t).deck.exile.length === 1 && !offered(s.asked[0]).includes('Forest'), me(t).deck.exile.length);
  const m = play(t, 'Search your library for any number of land cards, exile them, then shuffle.');
  check('Mana Severance: every chosen land is exiled', m.r.supported && me(t).deck.exile.length === lands + 1, `${me(t).deck.exile.length} ${lands}`);
  const t2 = base(); const a = mk(t2, 0, 'library', named('Wastes', 'Basic Land')), b = mk(t2, 0, 'library', named('Plains', 'Basic Land — Plains'));
  const st = play(t2, 'Search your library for any number of basic land cards, reveal those cards, then shuffle and put them on top.', { pick: d => [a.instanceId, b.instanceId] });
  const top = me(t2).deck.remainingLibrary.slice(0, 2).map(c => c.instanceId);
  check('Scouting Trek: on top in the order chosen', st.r.supported && top[0] === a.instanceId && top[1] === b.instanceId, JSON.stringify(st.r.unsupported));
}
section('the same name as …');
{
  const txt = 'Search your library for up to three cards with the same name as target creature, reveal them, put them into your hand, then shuffle.';
  const t = base(); const bear = mk(t, 1, 'battlefield', named('Bear')); const b1 = mk(t, 0, 'library', named('Bear')), b2 = mk(t, 0, 'library', named('Bear')); mk(t, 0, 'library', named('Bearer'));
  const p = play(t, txt, { pick: d => (d.kind === 'choose-one' || /target/i.test(d.prompt || d.title || '') && d.options.some(o => o.id === bear.instanceId) ? bear.instanceId : d.options.map(o => o.id)) });
  check('Pack Hunt: the targeted creature\'s name, up to three', p.r.supported && inZone(t, 'hand', b1) && inZone(t, 'hand', b2) && me(t).deck.hand.length === 2, `${me(t).deck.hand.length} ${JSON.stringify(p.asked.map(offered))}`);
  const t2 = base(); const src = mk(t2, 0, 'battlefield', named('Matcher', 'Artifact Creature — Golem')); mk(t2, 0, 'battlefield', named('Elf One'));
  mk(t2, 0, 'library', named('Elf One')); mk(t2, 0, 'library', named('Matcher', 'Artifact Creature — Golem'));
  const q = play(t2, 'Search your library for a card with the same name as another creature you control, reveal it, put it into your hand, then shuffle.', { bindings: { sourceId: src.instanceId } });
  check('Pattern Matcher: not its own name', q.r.supported && offered(q.asked[0]).join() === 'Elf One', offered(q.asked[0]));
  const t3 = base(); mk(t3, 0, 'graveyard', named('Bolt', 'Instant')); mk(t3, 0, 'library', named('Bolt', 'Instant')); mk(t3, 0, 'library', named('Shock', 'Instant')); mk(t3, 0, 'graveyard', named('Bear')); mk(t3, 0, 'library', named('Bear'));
  const f = play(t3, 'Search your library for an instant or sorcery card with the same name as a card in your graveyard, reveal it, put it into your hand, then shuffle.');
  check('Frostpyre: instant or sorcery named like a graveyard card', f.r.supported && offered(f.asked[0]).join() === 'Bolt', offered(f.asked[0]));
  // Remembrance: the dies event's own bindings.
  const t4 = base(); const dead = mk(t4, 0, 'battlefield', named('Grunt')); mk(t4, 0, 'library', named('Grunt')); mk(t4, 0, 'library', named('Brute'));
  const bd = triggerBindings(t4.game, { sourceId: null, event: { type: 'dies', sourceId: dead.instanceId, definitionId: dead.definitionId, controllerId: me(t4).playerId } });
  const rm = play(t4, 'Search your library for a card with the same name as that creature, reveal it, put it into your hand, then shuffle.', { bindings: bd });
  check('Remembrance: the creature that died', rm.r.supported && offered(rm.asked[0]).join() === 'Grunt', offered(rm.asked[0]));
  const t5 = base(); const spell = mk(t5, 0, 'graveyard', named('Relic', 'Artifact')); const other = mk(t5, 0, 'library', named('Relic', 'Artifact'));
  const mi = play(t5, 'Search your graveyard, hand, and/or library for a card with the same name as that spell and put it onto the battlefield. If you search your library this way, shuffle.', { bindings: { eventCard: spell.instanceId }, pick: d => [other.instanceId] });
  check('Mishra: the name of the spell cast', mi.r.supported && inZone(t5, 'battlefield', other) && offered(mi.asked[0]).every(x => x === 'Relic'), offered(mi.asked[0]));
  const t6 = base(); mk(t6, 0, 'hand', named('Twin')); const tw = mk(t6, 0, 'library', named('Twin')); mk(t6, 0, 'library', named('Other'));
  const as = play(t6, 'Reveal a creature card in your hand. Search your library for a card with the same name as that card, reveal it, put it into your hand, then shuffle.');
  check('Assembly Hall', as.r.supported && inZone(t6, 'hand', tw) && me(t6).deck.hand.length === 2, JSON.stringify(as.r.unsupported));
  const infernal = 'Reveal a card from your hand. Search your library for a card with the same name as that card, reveal it, put it into your hand, then shuffle. Hellbent — If you have no cards in hand, instead search your library for a card, put it into your hand, then shuffle.';
  const t7 = base(); const any = mk(t7, 0, 'library', named('Anything', 'Sorcery'));
  const it = play(t7, infernal, { pick: d => [any.instanceId] });
  check('Infernal Tutor, hellbent: any card', it.r.supported && inZone(t7, 'hand', any), JSON.stringify(it.r.unsupported));
  const t8 = base(); mk(t8, 0, 'hand', named('Held', 'Sorcery')); mk(t8, 0, 'library', named('Anything', 'Sorcery'));
  const it2 = play(t8, infernal);
  check('Infernal Tutor with a card in hand: only that name (none in the library)', me(t8).deck.hand.length === 1, me(t8).deck.hand.length);
}
section('riders and other values');
{
  const txt = 'Exile the top thirteen cards of your library, then search your library for a card. Put that card into your hand, then shuffle.';
  const t = base(); const lib = me(t).deck.remainingLibrary.length;
  const d = play(t, txt, { pick: dec => [dec.options[0].id] });
  check('Demonic Bargain: 13 exiled, one of the rest to hand', d.r.supported && me(t).deck.exile.length === 13 && me(t).deck.hand.length === 1 && me(t).deck.remainingLibrary.length === lib - 14 && d.asked[0].options.length === lib - 13, `${me(t).deck.exile.length} ${me(t).deck.hand.length} ${JSON.stringify(d.r.unsupported)}`);
  const w = base(); const ench = mk(w, 0, 'library', named('Ench', 'Enchantment')); mk(w, 0, 'hand', named('Chaff', 'Sorcery'));
  const wr = play(w, 'Search your library for an enchantment card and reveal that card. Put it into your hand, then discard a card at random. Then shuffle.');
  check('Wild Research: search, then a random discard', wr.r.supported && me(w).deck.hand.length === 1 && me(w).deck.graveyard.length === 1, JSON.stringify(wr.r.unsupported));
  const z = base(); const drg = mk(z, 0, 'library', named('Drake', 'Creature — Dragon', '', { p: 4, t: 4 }));
  const zr = play(z, 'Search your library for a Dragon permanent card, put that card onto the battlefield, then shuffle. That Dragon gains haste until end of turn. Exile it at the beginning of the next end step.');
  const dragon = me(z).deck.battlefield.find(c => c.instanceId === drg.instanceId);
  check('Zirilan: onto the battlefield with haste and a delayed exile', zr.r.supported && !!dragon && JSON.stringify(dragon.temporaryEffects || []).includes('haste') && (z.game.delayedTriggers || []).length === 1, JSON.stringify([zr.r.unsupported, dragon?.temporaryEffects]));
  applyEffects(z.game, me(z).playerId, z.game.delayedTriggers[0].effects, { sourceId: null });
  check('the delayed trigger exiles it', me(z).deck.exile.some(c => c.instanceId === drg.instanceId));
  const ins = 'Search your library for a creature card with mana value equal to the number of harmony counters on Instrument of the Bards, reveal it, and put it into your hand. If that card is legendary, create a Treasure token. Then shuffle.';
  for (const [legend, n] of [[true, 1], [false, 0]]) {
    const u = base(); const src = mk(u, 0, 'battlefield', named('Instrument of the Bards', 'Legendary Artifact')); src.counters = { harmony: 2 };
    mk(u, 0, 'library', named('Two', `${legend ? 'Legendary ' : ''}Creature — Elf`, '', { mv: 2 })); mk(u, 0, 'library', named('Three', 'Creature — Elf', '', { mv: 3 }));
    const r = play(u, ins, { bindings: { sourceId: src.instanceId }, name: 'Instrument of the Bards', pick: d => d.options.filter(o => o.label === 'Two').map(o => o.id) });
    const treasures = me(u).deck.battlefield.filter(c => u.game.cardDefinitions[c.definitionId]?.name === 'Treasure').length;
    check(`Instrument: mana value 2; ${legend ? 'legendary gives' : 'nonlegendary gives no'} Treasure`, r.r.supported && offered(r.asked[0]).includes('Two') && !offered(r.asked[0]).includes('Three') && treasures === n, `${JSON.stringify(r.r.unsupported)} ${treasures}`);
  }
  const nd = base(); mk(nd, 0, 'library', named('Three', 'Creature — Elf', '', { mv: 3 })); mk(nd, 0, 'library', named('Land Three', 'Land', '', { mv: 3 })); mk(nd, 0, 'library', named('Four', 'Sorcery', '', { mv: 4 }));
  const nr = play(nd, 'Search your library for a nonland card with mana value X, reveal it, put it into your hand, then shuffle.', { bindings: { X: 3 } });
  check('Night Dealings: nonland, mana value exactly X', nr.r.supported && offered(nr.asked[0]).includes('Three') && !offered(nr.asked[0]).includes('Land Three') && !offered(nr.asked[0]).includes('Four'), offered(nr.asked[0]));
  const nt = 'Search your library for up to two basic Forest cards. If you control a Nissa planeswalker, instead search your library for up to three land cards. Reveal those cards, put them into your hand, then shuffle.';
  const n1 = base(); const p1 = play(n1, nt);
  check("Nissa's Triumph without Nissa: two", p1.r.supported && me(n1).deck.hand.length === 2, `${me(n1).deck.hand.length} ${JSON.stringify(p1.r.unsupported)}`);
  const n2 = base(); mk(n2, 0, 'battlefield', named('Nissa Test', 'Legendary Planeswalker — Nissa')); play(n2, nt);
  check("Nissa's Triumph with Nissa: three", me(n2).deck.hand.length === 3, me(n2).deck.hand.length);
  const gd = base(); for (const l of ['A', 'B']) mk(gd, 0, 'battlefield', named(`Land ${l}`, 'Land'));
  const g = play(gd, 'Sacrifice any number of lands you control, then search your library for up to that many land cards, put them onto the battlefield tapped, then shuffle.');
  check('Genesis Device: sacrifice two, find two', g.r.supported && me(gd).deck.graveyard.length === 2 && me(gd).deck.battlefield.length === 2, `${JSON.stringify(g.r.unsupported)} ${me(gd).deck.graveyard.length} ${me(gd).deck.battlefield.length}`);
}
section('Night Dealings through the game: X counters removed, mana value X found');
{
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  for (const c of ['B', 'C']) t.edit({ kind: 'mana', playerId: t.P(0).playerId, color: c, delta: 20, amount: 20 });
  const card = mk(t, 0, 'battlefield', named('Night Dealings', 'Enchantment', '{2}{B}{B}, Remove X theft counters from this enchantment: Search your library for a nonland card with mana value X, reveal it, put it into your hand, then shuffle.'));
  card.counters = { theft: 7 };
  const six = mk(t, 0, 'library', named('Six', 'Creature — Elf', '', { mv: 6 })); mk(t, 0, 'library', named('Seven', 'Creature — Elf', '', { mv: 7 }));
  const ab = parseActivatedAbilities(t.game.cardDefinitions[card.definitionId])[0];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: ab.id }, t.as(0));
  const seen = [];
  for (let n = 0; n < 20 && r.ok; n++) {
    t.passAll(); const d = t.decision();
    if (!d) { if (!(t.game.stack || []).length) break; continue; }
    if (d.kind === 'number') t.answer(6);
    else { seen.push(offered(d)); t.answer(d.options.filter(o => o.label === 'Six').map(o => o.id)); }
  }
  check('six counters removed, the six-drop found', r.ok && me(t).deck.battlefield.find(c => c.instanceId === card.instanceId).counters.theft === 1 && inZone(t, 'hand', six), JSON.stringify([r.error, card.counters, seen]));
  check('only mana value 6 offered', seen.length === 1 && seen[0].includes('Six') && !seen[0].includes('Seven'), JSON.stringify(seen));
}
section('through the game: cast, trigger, resolve');
{
  const setup = () => {
    const t = newGame(['simic', 'simic']); t.keepAll();
    for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
    t.autoPass = false;
    for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(0).playerId, color: c, delta: 20, amount: 20 });
    return t;
  };
  const settle = (t, pick) => {
    const seen = [];
    for (let n = 0; n < 40; n++) {
      t.passAll(); const d = t.decision();
      if (!d) { if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break; continue; }
      if (d.kind === 'confirm') t.answer(true);
      else if (d.kind === 'choose-many') { seen.push(offered(d)); t.answer((pick ? pick(d) : d.options.slice(0, 1)).map(o => o.id)); }
      else t.answer((d.options.find(o => o.label === 'Goat' || o.label === 'Bear') || d.options[0]).id);
    }
    return seen;
  };
  const cast = (t, scry, pick) => {
    const card = mk(t, 0, 'hand', scry), r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0));
    if (!r.ok) return { err: r.error, seen: [] };
    return { card, seen: settle(t, pick) };
  };
  {
    const t = setup(); mk(t, 0, 'battlefield', named('Bear')); const b1 = mk(t, 0, 'library', named('Bear')), b2 = mk(t, 0, 'library', named('Bear'));
    const r = cast(t, SC('Pack Hunt', 'Sorcery', 'Search your library for up to three cards with the same name as target creature, reveal them, put them into your hand, then shuffle.', { cost: '{G}' }), d => d.options);
    check('Pack Hunt cast: both Bears to hand', inZone(t, 'hand', b1) && inZone(t, 'hand', b2), JSON.stringify([r.err, r.seen]));
  }
  {
    const t = setup(); mk(t, 1, 'battlefield', named('Goat')); mk(t, 0, 'battlefield', named('Fodder')); const g = mk(t, 0, 'library', named('Goat'));
    const r = cast(t, SC('Mask of the Mimic', 'Instant', 'As an additional cost to cast this spell, sacrifice a creature.\nSearch your library for a card with the same name as target nontoken creature, put that card onto the battlefield, then shuffle.', { cost: '{U}' }));
    check('Mask of the Mimic cast: the second Goat arrives', !r.err && inZone(t, 'battlefield', g), JSON.stringify([r.err, r.seen]));
  }
  {
    const t = setup(); mk(t, 0, 'battlefield', named('Mishra, Artificer Prodigy', 'Legendary Creature — Human Artificer', 'Whenever you cast an artifact spell, you may search your graveyard, hand, and/or library for a card with the same name as that spell and put it onto the battlefield. If you search your library this way, shuffle.'));
    const copy = mk(t, 0, 'library', named('Bauble', 'Artifact'));
    const r = cast(t, SC('Bauble', 'Artifact', '', { cost: '{C}' }));
    check('Mishra: casting an artifact finds another of that name', inZone(t, 'battlefield', copy), JSON.stringify([r.err, r.seen, me(t).deck.battlefield.length]));
  }
  {
    const t = setup(); const dead = mk(t, 0, 'battlefield', named('Grunt', 'Creature — Human', '', { p: 1, t: 1 })); const g2 = mk(t, 0, 'library', named('Grunt', 'Creature — Human', '', { p: 1, t: 1 }));
    mk(t, 0, 'battlefield', named('Remembrance', 'Enchantment', 'Whenever a nontoken creature you control dies, you may search your library for a card with the same name as that creature, reveal it, put it into your hand, then shuffle.'));
    const r = cast(t, SC('Kill', 'Instant', 'Destroy target creature.', { cost: '{B}' }));
    check('Remembrance: dies → the same name to hand', inZone(t, 'graveyard', dead) && inZone(t, 'hand', g2), JSON.stringify([r.err, r.seen]));
  }
  {
    const t = setup(); const any = mk(t, 0, 'library', named('Anything', 'Sorcery'));
    const r = cast(t, SC('Infernal Tutor', 'Sorcery', 'Reveal a card from your hand. Search your library for a card with the same name as that card, reveal it, put it into your hand, then shuffle.\nHellbent — If you have no cards in hand, instead search your library for a card, put it into your hand, then shuffle.', { cost: '{B}' }), d => d.options.filter(o => o.label === 'Anything'));
    check('Infernal Tutor cast with an empty hand', inZone(t, 'hand', any), JSON.stringify([r.err, r.seen.length]));
  }
}
section('near misses stay by hand');
for (const s of [
  'Search your library and/or graveyard for a card named Liliana, reveal it, and put it into your hand if you control a Swamp.',
  'Search your library for a creature card with power or toughness 6 or less, reveal it, put it into your hand, then shuffle.',
  'Search your library for a card with the same name as target creature you control, reveal it, put it into your hand, then shuffle.',
  'Search your library for a card, exile it, then shuffle.'
]) check(`by hand: ${s}`, !librarySearchSpec(s, { clause: true })?.b212A, JSON.stringify(librarySearchSpec(s, { clause: true })));
section('cards left by hand for another line');
for (const [n, text] of [['Shaun & Rebecca, Agents', 'When Shaun & Rebecca enters, search your graveyard, hand, and library for a card named The Animus and put it onto the battlefield, then shuffle.\n{T}: Add {C}. When you do, mill two cards.'], ['Renowned Weaponsmith', '{T}: Add {C}{C}. Spend this mana only to cast artifact spells or activate abilities of artifacts.']]) {
  const rep = analyzeDefinitionSupport(scryfallToDefinition(SC(n, 'Legendary Creature — Human', text, { p: 1, t: 1 })));
  check(`${n} stays by hand`, rep.unsupported.length > 0);
}
done();
