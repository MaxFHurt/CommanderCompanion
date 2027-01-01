// Phase 14 batch 101, agent A: library searches read by effects-b211A.js. Real casts and activations: the picked card ends
// in the right zone, wrong cards are not offered, "mana value X" limits the choice, the library is shuffled.
//   node tests/node/b405.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { librarySearchSpec } from '../../src/game/library-search.js';
import { compileEffectText } from '../../src/engine/effects.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b405-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
const creature = (name, mv, color = 'G', sub = 'Bear', x = {}) => SC(name, `Creature — ${sub}`, x.text || '', { mv, colors: [color], p: 1, t: 1, ...x });
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(0).playerId, color: c, delta: 20, amount: 20 });
  return t;
}
const nameOf = (t, c) => t.game.cardDefinitions[c.definitionId]?.name;
const names = (t, zone, i = 0) => t.P(i).deck[zone].map(c => nameOf(t, c));
// Resolve everything; each search question is answered by `pick(titles offered, decision)`.
function settle(t, { X = null, pick, yes = true } = {}) {
  const seen = [];
  for (let n = 0; n < 60; n++) {
    t.passAll();
    const d = t.decision();
    if (!d) { if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break; continue; }
    const labels = (d.options || []).map(o => o.label);
    let v;
    if (d.kind === 'number') v = X;
    else if (d.kind === 'confirm') v = yes;
    else if (d.kind === 'choose-many') {
      seen.push(labels);
      const want = pick ? pick(labels, d) : labels.slice(0, 1);
      v = want.map(w => d.options.find(o => o.label === w)?.id).filter(Boolean);
    } else v = d.options[0].id;
    t.answer(v);
  }
  return seen;
}
function cast(t, scry, opts) {
  const card = mk(t, 0, 'hand', scry);
  const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0));
  if (!r.ok) throw new Error(r.error);
  return { card, seen: settle(t, opts) };
}
const lib = (t, ...cards) => cards.map(s => mk(t, 0, 'library', s));
const has = (seen, name) => seen.some(l => l.includes(name));

section('Chord of Calling: "mana value X or less"');
{
  const t = base(); lib(t, creature('Two Drop', 2), creature('Five Drop', 5), SC('Cheap Trick', 'Instant', '', { mv: 1 }));
  const chord = SC('Chord of Calling', 'Instant', 'Convoke\nSearch your library for a creature card with mana value X or less, put it onto the battlefield, then shuffle.', { cost: '{X}{G}{G}{G}', colors: ['G'], keywords: ['Convoke'] });
  const { seen } = cast(t, chord, { X: 3, pick: l => ['Two Drop'].filter(n => l.includes(n)) });
  check('the two drop is offered, the five drop and the instant are not', has(seen, 'Two Drop') && !has(seen, 'Five Drop') && !has(seen, 'Cheap Trick'), JSON.stringify(seen));
  check('it is on the battlefield', names(t, 'battlefield').includes('Two Drop'));
}

section("Green Sun's Zenith: colour, X, shuffles itself back");
{
  const t = base(); lib(t, creature('Green Two', 2), creature('Red Two', 2, 'R'), creature('Green Four', 4));
  const { card, seen } = cast(t, SC("Green Sun's Zenith", 'Sorcery', "Search your library for a green creature card with mana value X or less, put it onto the battlefield, then shuffle. Shuffle Green Sun's Zenith into its owner's library.", { cost: '{X}{G}', colors: ['G'] }), { X: 2, pick: l => ['Green Two'].filter(n => l.includes(n)) });
  check('only the green two drop', has(seen, 'Green Two') && !has(seen, 'Red Two') && !has(seen, 'Green Four'), JSON.stringify(seen));
  check('on the battlefield, and the Zenith is in the library', names(t, 'battlefield').includes('Green Two') && t.P(0).deck.remainingLibrary.some(c => c.instanceId === card.instanceId));
}

section('Finale of Devastation: library and/or graveyard, X of 10 pumps');
{
  const t = base(); lib(t, creature('Lib Bear', 9)); mk(t, 0, 'graveyard', creature('Dead Bear', 3)); mk(t, 0, 'graveyard', creature('Dead Giant', 11));
  const finale = SC('Finale of Devastation', 'Sorcery', 'Search your library and/or graveyard for a creature card with mana value X or less and put it onto the battlefield. If you search your library this way, shuffle. If X is 10 or more, creatures you control get +X/+X and gain haste until end of turn.', { cost: '{X}{G}{G}', colors: ['G'] });
  const { seen } = cast(t, finale, { X: 10, pick: l => ['Dead Bear'].filter(n => l.includes(n)) });
  check('library and graveyard creatures offered, the too big one is not', has(seen, 'Lib Bear') && has(seen, 'Dead Bear') && !has(seen, 'Dead Giant'), JSON.stringify(seen));
  const bear = t.P(0).deck.battlefield.find(c => nameOf(t, c) === 'Dead Bear');
  check('the graveyard card is on the battlefield with the pump', !!bear && (bear.temporaryEffects || []).length >= 1, JSON.stringify(bear?.temporaryEffects));
}
{
  const t = base(); mk(t, 0, 'graveyard', creature('Dead Bear', 3));
  cast(t, SC('Finale of Devastation', 'Sorcery', 'Search your library and/or graveyard for a creature card with mana value X or less and put it onto the battlefield. If you search your library this way, shuffle. If X is 10 or more, creatures you control get +X/+X and gain haste until end of turn.', { cost: '{X}{G}{G}', colors: ['G'] }), { X: 4, pick: () => ['Dead Bear'] });
  const bear = t.P(0).deck.battlefield.find(c => nameOf(t, c) === 'Dead Bear');
  check('X below 10: no pump', !!bear && !(bear.temporaryEffects || []).length, JSON.stringify([bear?.temporaryEffects, names(t,'battlefield'), names(t,'graveyard')]));
}

section('Gamble: search, then discard at random');
{
  const t = base(); lib(t, SC('Wanted', 'Instant'));
  cast(t, SC('Gamble', 'Sorcery', 'Search your library for a card, put that card into your hand, discard a card at random, then shuffle.', { cost: '{R}' }), { pick: () => ['Wanted'] });
  check('the only card in hand was discarded', !t.P(0).deck.hand.length && names(t, 'graveyard').includes('Wanted'), JSON.stringify([names(t, 'hand'), names(t, 'graveyard')]));
}

section('Eldritch Evolution / Neoform / Birthing Pod: sacrificed creature mana value');
{
  const t = base(); mk(t, 0, 'battlefield', creature('Fodder', 2)); lib(t, creature('Four', 4), creature('Five', 5), creature('Three', 3));
  const { card, seen } = cast(t, SC('Eldritch Evolution', 'Sorcery', "As an additional cost to cast this spell, sacrifice a creature.\nSearch your library for a creature card with mana value X or less, where X is 2 plus the sacrificed creature's mana value. Put that card onto the battlefield, then shuffle. Exile Eldritch Evolution.", { cost: '{1}{G}{G}' }), { pick: l => ['Four'].filter(n => l.includes(n)) });
  check('up to 4 offered, 5 not', has(seen, 'Four') && has(seen, 'Three') && !has(seen, 'Five'), JSON.stringify(seen));
  check('found on battlefield, fodder dead, spell exiled', names(t, 'battlefield').includes('Four') && names(t, 'graveyard').includes('Fodder') && t.P(0).deck.exile.some(c => c.instanceId === card.instanceId));
}
{
  const t = base(); mk(t, 0, 'battlefield', creature('Fodder', 2)); lib(t, creature('Three', 3), creature('Two', 2), creature('Four', 4));
  const { seen } = cast(t, SC('Neoform', 'Sorcery', "As an additional cost to cast this spell, sacrifice a creature.\nSearch your library for a creature card with mana value equal to 1 plus the sacrificed creature's mana value, put that card onto the battlefield with an additional +1/+1 counter on it, then shuffle.", { cost: '{G}{U}' }), { pick: l => ['Three'].filter(n => l.includes(n)) });
  check('exactly 3', has(seen, 'Three') && !has(seen, 'Two') && !has(seen, 'Four'), JSON.stringify(seen));
  const got = t.P(0).deck.battlefield.find(c => nameOf(t, c) === 'Three');
  check('with a +1/+1 counter', got?.counters?.['+1/+1'] === 1, JSON.stringify(got?.counters));
}
{
  const t = base(); const pod = mk(t, 0, 'battlefield', SC('Birthing Pod', 'Artifact', "{1}{G}, {T}, Sacrifice a creature: Search your library for a creature card with mana value equal to 1 plus the sacrificed creature's mana value, put that card onto the battlefield, then shuffle. Activate only as a sorcery."));
  mk(t, 0, 'battlefield', creature('Fodder', 1)); lib(t, creature('Two', 2), creature('Three', 3));
  const ab = (await import('../../src/engine/rules.js')).parseActivatedAbilities(t.game.cardDefinitions[pod.definitionId])[0];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: pod.instanceId, abilityId: ab.id }, t.as(0)); if (!r.ok) throw new Error(r.error);
  const seen = settle(t, { pick: l => ['Two'].filter(n => l.includes(n)) });
  check('Pod: 2 offered, 3 not, found', seen.some(l => l.includes('Two')) && !seen.some(l => l.includes('Three')) && names(t, 'battlefield').includes('Two'), JSON.stringify(seen));
}

section('Krosan Verge words: a Forest card and a Plains card');
{
  const t = base(); lib(t, SC('Glade', 'Land — Forest'), SC('Field', 'Land — Plains'), SC('Isle', 'Land — Island'));
  const { seen } = cast(t, SC('Verge Spell', 'Sorcery', 'Search your library for a Forest card and a Plains card, put them onto the battlefield tapped, then shuffle.', { cost: '{G}' }), { pick: l => [l.find(n => n === 'Glade' || n === 'Field')].filter(Boolean) });
  check('two questions, the Island in neither', seen.length === 2 && !has(seen, 'Isle') && !seen[0].includes('Field'), JSON.stringify(seen));
  const got = t.P(0).deck.battlefield.filter(c => ['Glade', 'Field'].includes(nameOf(t, c)));
  check('both lands enter tapped', got.length === 2 && got.every(c => c.tapped), JSON.stringify(names(t, 'battlefield')));
}

section('Conflux: five colours');
{
  const t = base(); for (const c of ['W', 'U', 'B', 'R', 'G']) lib(t, SC(`Card ${c}`, 'Instant', '', { colors: [c] }));
  const { seen } = cast(t, SC('Conflux', 'Sorcery', 'Search your library for a white card, a blue card, a black card, a red card, and a green card. Reveal those cards, put them into your hand, then shuffle.', { cost: '{W}' }), { pick: l => l.filter(n => n.startsWith('Card ')).slice(0, 1) });
  check('each question offers only that colour', seen.length === 5 && seen[0].includes('Card W') && !seen[0].includes('Card U'), JSON.stringify(seen.map(l => l.slice(0, 3))));
  check('five cards in hand', t.P(0).deck.hand.filter(c => nameOf(t, c).startsWith('Card ')).length === 5, JSON.stringify(names(t, 'hand')));
}

section('Final Parting: one to hand, one to graveyard');
{
  const t = base(); lib(t, SC('Alpha', 'Instant'), SC('Beta', 'Instant'));
  cast(t, SC('Final Parting', 'Sorcery', 'Search your library for two cards. Put one into your hand and the other into your graveyard. Then shuffle.', { cost: '{B}' }), { pick: l => [l.includes('Alpha') ? 'Alpha' : 'Beta'] });
  check('Alpha in hand, Beta in graveyard', names(t, 'hand').includes('Alpha') && names(t, 'graveyard').includes('Beta'), JSON.stringify([names(t, 'hand'), names(t, 'graveyard')]));
}

section('Scapeshift: sacrifice lands, find that many');
{
  const t = base(); mk(t, 0, 'battlefield', SC('Old A', 'Land')); mk(t, 0, 'battlefield', SC('Old B', 'Land')); mk(t, 0, 'battlefield', SC('Old C', 'Land'));
  lib(t, SC('New A', 'Land'), SC('New B', 'Land'), SC('New C', 'Land'));
  const { seen } = cast(t, SC('Scapeshift', 'Sorcery', 'Sacrifice any number of lands. Search your library for up to that many land cards, put them onto the battlefield tapped, then shuffle.', { cost: '{G}' }), { pick: l => (l.includes('Old A') ? ['Old A', 'Old B'] : ['New A', 'New B']) });
  const bf = names(t, 'battlefield');
  check('two sacrificed, two found tapped, Old C stays', bf.includes('New A') && bf.includes('New B') && bf.includes('Old C') && !bf.includes('Old A') && t.P(0).deck.battlefield.find(c => nameOf(t, c) === 'New A').tapped, JSON.stringify([bf, seen.length]));
}

section('"instead" when the condition holds (Delirium / power 4)');
for (const big of [false, true]) {
  const t = base(); mk(t, 0, 'battlefield', SC('Sacland', 'Land')); if (big) mk(t, 0, 'battlefield', creature('Ox', 4, 'G', 'Ox', { p: 4, t: 4 }));
  lib(t, SC('B1', 'Basic Land — Forest'), SC('B2', 'Basic Land — Forest'), SC('B3', 'Basic Land — Forest'), SC('Nonbasic', 'Land'));
  const { seen } = cast(t, SC('Entish Restoration', 'Sorcery', 'Sacrifice a land. Search your library for up to two basic land cards, put them onto the battlefield tapped, then shuffle. If you control a creature with power 4 or greater, instead search your library for up to three basic land cards, put them onto the battlefield tapped, then shuffle.', { cost: '{G}' }), { pick: (l, d) => (l.includes('Sacland') ? ['Sacland'] : l.filter(n => /^B\d/.test(n)).slice(0, d.max)) });
  const found = names(t, 'battlefield').filter(n => /^B\d/.test(n)).length;
  check(`power 4 creature ${big}: ${big ? 3 : 2} basics, never the nonbasic`, found === (big ? 3 : 2) && !has(seen, 'Nonbasic'), JSON.stringify([found, seen]));
}

section('Wishclaw Talisman: an opponent gets it');
{
  const t = base(); lib(t, SC('Wanted', 'Instant'));
  const claw = mk(t, 0, 'battlefield', SC('Wishclaw Talisman', 'Artifact', 'This artifact enters with three wish counters on it.\n{1}, {T}, Remove a wish counter from this artifact: Search your library for a card, put it into your hand, then shuffle. An opponent gains control of this artifact. Activate only during your turn.'));
  claw.counters = { wish: 3 };
  const ab = (await import('../../src/engine/rules.js')).parseActivatedAbilities(t.game.cardDefinitions[claw.definitionId])[0];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: claw.instanceId, abilityId: ab.id }, t.as(0)); if (!r.ok) throw new Error(r.error);
  settle(t, { pick: () => ['Wanted'] });
  const theirs = t.P(1).deck.battlefield.find(c => c.instanceId === claw.instanceId);
  check('card in hand, the Talisman is the opponent\u2019s with two counters', names(t, 'hand').includes('Wanted') && !!theirs && theirs.counters.wish === 2, JSON.stringify([names(t, 'hand'), names(t, 'battlefield', 1)]));
}

section('filters: adjectives, flash, named keywords');
{
  const { searchFilter } = await import('../../src/game/library-search.js');
  const fits = (text, d) => searchFilter(librarySearchSpec(text, { clause: true }))(d);
  const S = w => `Search your library for ${w}, reveal it, put it into your hand`;
  const d = (typeLine, x = {}) => ({ typeLine, colors: [], keywords: [], ...x });
  check('blue instant: blue yes, red no', fits(S('a blue instant card'), d('Instant', { colors: ['U'] })) && !fits(S('a blue instant card'), d('Instant', { colors: ['R'] })));
  check('instant or flash: a flash creature yes, a plain creature no', fits(S('an instant card or a card with flash'), d('Creature — Elf', { keywords: ['Flash'] })) && !fits(S('an instant card or a card with flash'), d('Creature — Elf')));
  check('nonlegendary', fits('Search your library for a nonlegendary card, put that card into your graveyard', d('Creature — Elf')) && !fits('Search your library for a nonlegendary card, put that card into your graveyard', d('Legendary Creature — Elf')));
  check('non-Human creature', fits(S('a non-Human creature card'), d('Creature — Elf')) && !fits(S('a non-Human creature card'), d('Creature — Human Wizard')));
  check('colorless creature', fits(S('a colorless creature card'), d('Creature — Eldrazi')) && !fits(S('a colorless creature card'), d('Creature — Elf', { colors: ['G'] })));
  check('Dragon creature: a Dragon enchantment no', fits(S('a Dragon creature card'), d('Creature — Dragon')) && !fits(S('a Dragon creature card'), d('Enchantment — Dragon')));
  check('red or white instant', fits(S('a red or white instant card with mana value 4 or less'), d('Instant', { colors: ['W'], manaValue: 4 })) && !fits(S('a red or white instant card with mana value 4 or less'), d('Instant', { colors: ['U'], manaValue: 1 })));
  check('basic land type', fits(S('a land card with a basic land type'), d('Land — Forest')) && !fits(S('a land card with a basic land type'), d('Land — Desert')));
}

const { parseActivatedAbilities } = await import('../../src/engine/rules.js');
function activate(t, scry, opts, i = 0) {
  const card = mk(t, 0, 'battlefield', scry), ab = parseActivatedAbilities(t.game.cardDefinitions[card.definitionId]).filter(a => !a.manaAbility)[i];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: ab.id }, t.as(0));
  if (!r.ok) return { card, refused: r.error, seen: [] };
  return { card, seen: settle(t, opts) };
}
const only = (...n) => l => n.filter(x => l.includes(x));

section('Natural Order: only a green creature can be sacrificed');
{
  const t = base(); mk(t, 0, 'battlefield', creature('Red Fodder', 1, 'R')); for (const c of t.P(0).deck.battlefield) if (nameOf(t, c) !== 'Red Fodder') t.edit({ kind: 'move', instanceId: c.instanceId, to: 'library' });
  const card = mk(t, 0, 'hand', SC('Natural Order', 'Sorcery', 'As an additional cost to cast this spell, sacrifice a green creature.\nSearch your library for a green creature card, put it onto the battlefield, then shuffle.', { cost: '{G}' }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0));
  if (r.ok) settle(t);
  check('a red creature does not pay it', names(t, 'battlefield').includes('Red Fodder'), JSON.stringify([r.ok, r.error, names(t, 'battlefield')]));
}

section('Citanul Flute / Fiend-style {X} ability');
{
  const t = base(); lib(t, creature('Two', 2), creature('Six', 6));
  const { seen } = activate(t, SC('Citanul Flute', 'Artifact', '{X}, {T}: Search your library for a creature card with mana value X or less, reveal it, put it into your hand, then shuffle.'), { X: 3, pick: only('Two') });
  check('X = 3: two yes, six no, found', has(seen, 'Two') && !has(seen, 'Six') && names(t, 'hand').includes('Two'), JSON.stringify(seen));
}

section('Rocco: the trigger reads the X it was cast with');
{
  const t = base(); lib(t, creature('Two', 2), creature('Four', 4));
  const { seen } = cast(t, SC('Rocco, Cabaretti Caterer', 'Legendary Creature — Elf Druid', 'When Rocco enters, if you cast it, you may search your library for a creature card with mana value X or less, put it onto the battlefield, then shuffle.', { cost: '{X}{G}', p: 3, t: 1 }), { X: 3, pick: only('Two') });
  check('X = 3: two yes, four no, found', has(seen, 'Two') && !has(seen, 'Four') && names(t, 'battlefield').includes('Two'), JSON.stringify([seen, names(t, 'battlefield')]));
}

section('Invasion of Ikoria: X, non-Human, library and/or graveyard');
{
  const t = base(); lib(t, creature('Beast', 2, 'G', 'Beast'), creature('Man', 1, 'G', 'Human Wizard')); mk(t, 0, 'graveyard', creature('Dead Ox', 2, 'G', 'Ox'));
  const { seen } = cast(t, SC('Invasion of Ikoria', 'Battle — Siege', 'When this Siege enters, search your library and/or graveyard for a non-Human creature card with mana value X or less and put it onto the battlefield. If you search your library this way, shuffle.', { cost: '{X}{G}{G}' }), { X: 2, pick: only('Dead Ox') });
  check('Beast and the graveyard Ox offered, the Human not', has(seen, 'Beast') && has(seen, 'Dead Ox') && !has(seen, 'Man'), JSON.stringify(seen));
  check('the Ox is on the battlefield', names(t, 'battlefield').includes('Dead Ox'));
}

section('Sisay: mana value less than her power');
{
  const t = base(); lib(t, creature('Legend Two', 2, 'G', 'Bear'), creature('Legend One', 1));
  for (const c of t.P(0).deck.remainingLibrary) { const d = t.game.cardDefinitions[c.definitionId]; if (d.name.startsWith('Legend ')) d.typeLine = `Legendary ${d.typeLine}`; }
  const { seen } = activate(t, SC('Sisay, Weatherlight Captain', 'Legendary Creature — Human Soldier', '{W}{U}{B}{R}{G}: Search your library for a legendary permanent card with mana value less than Sisay\'s power, put that card onto the battlefield, then shuffle.', { p: 2, t: 2 }), { pick: only('Legend One') });
  check('power 2: only mana value 1', has(seen, 'Legend One') && !has(seen, 'Legend Two') && names(t, 'battlefield').includes('Legend One'), JSON.stringify(seen));
}

section('Increasing Ambition from the hand: one card');
{
  const t = base(); lib(t, SC('Alpha', 'Instant'), SC('Beta', 'Instant'));
  cast(t, SC('Increasing Ambition', 'Sorcery', 'Search your library for a card and put that card into your hand. If this spell was cast from a graveyard, instead search your library for two cards and put those cards into your hand. Then shuffle.', { cost: '{B}' }), { pick: (l, d) => ['Alpha', 'Beta'].filter(n => l.includes(n)).slice(0, d.max) });
  check('one card only', t.P(0).deck.hand.length === 1, JSON.stringify(names(t, 'hand')));
}

section('Kicked Aang\'s Journey and The Five Doctors (the text a kicked cast resolves)');
{
  const aang = compileEffectText('Search your library for a basic land card. If this spell was kicked, instead search your library for a basic land card and a Shrine card. Reveal those cards, put them into your hand, then shuffle.', { sourceName: "Aang's Journey" });
  check('Aang kicked: two searches (land, Shrine)', aang.supported && aang.requirements.length === 2 && /Shrine/.test(aang.requirements[1].text), JSON.stringify(aang.effects));
  const five = compileEffectText('Search your library and/or graveyard for up to five Doctor cards, reveal them, and put them into your hand. If you search your library this way, shuffle. If this spell was kicked, put those cards onto the battlefield instead of putting them into your hand.', { sourceName: 'The Five Doctors' });
  check('Doctors kicked: onto the battlefield', five.supported && /onto the battlefield/.test(five.requirements[0].text), JSON.stringify(five.effects));
}

section('any number of');
{
  const t = base(); lib(t, creature('Wyrm A', 6, 'R', 'Dragon'), creature('Wyrm B', 7, 'R', 'Dragon'), SC('Dragon Charm', 'Enchantment — Dragon'), creature('Bear', 2));
  const { seen } = cast(t, SC('Dragon Call', 'Sorcery', 'Search your library for any number of Dragon creature cards, put them onto the battlefield, then shuffle.', { cost: '{R}' }), { pick: l => l.filter(n => n.startsWith('Wyrm')) });
  check('both Dragons, nothing else offered', has(seen, 'Wyrm A') && !has(seen, 'Bear') && !has(seen, 'Dragon Charm') && names(t, 'battlefield').includes('Wyrm A') && names(t, 'battlefield').includes('Wyrm B'), JSON.stringify(seen));
}

section('Vivien on the Hunt +2 stays by hand (the sacrifice happens after the choice)');
check('by hand', !compileEffectText("You may sacrifice a creature. If you do, search your library for a creature card with mana value equal to 1 plus the sacrificed creature's mana value, put it onto the battlefield, then shuffle.", { sourceName: 'Vivien on the Hunt' }).supported);

section('Magus of the Order stays by hand: the other green creature would not be sacrificed');
{
  const { activatedAbilitySupport } = await import('../../src/engine/abilities.js');
  const d = scryfallToDefinition(SC('Magus of the Order', 'Creature — Human Wizard', '{G}, {T}, Sacrifice this creature and another green creature: Search your library for a green creature card, put it onto the battlefield, then shuffle.'));
  check('by hand', !activatedAbilitySupport(d, parseActivatedAbilities(d)[0]).supported);
}

section('Increasing Ambition from the graveyard: two cards');
{
  const t = base(); lib(t, SC('Alpha', 'Instant'), SC('Beta', 'Instant'));
  const card = mk(t, 0, 'graveyard', SC('Increasing Ambition', 'Sorcery', 'Search your library for a card and put that card into your hand. If this spell was cast from a graveyard, instead search your library for two cards and put those cards into your hand. Then shuffle.\nFlashback {7}{B}', { cost: '{4}{B}', keywords: ['Flashback'] }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0));
  if (r.ok) settle(t, { pick: (l, d) => ['Alpha', 'Beta'].filter(n => l.includes(n)).slice(0, d.max) });
  check('both cards', names(t, 'hand').includes('Alpha') && names(t, 'hand').includes('Beta'), JSON.stringify([r.ok, r.error, names(t, 'hand'), t.game.log.slice(0, 4).map(x => x.text)]));
}

section('Demonic Counsel: delirium turns "a Demon card" into any card');
for (const on of [false, true]) {
  const t = base(); lib(t, creature('Imp', 2, 'B', 'Demon'), SC('Other', 'Instant'));
  if (on) for (const type of ['Instant', 'Sorcery', 'Artifact', 'Land']) mk(t, 0, 'graveyard', SC(`G ${type}`, type));
  const { seen } = cast(t, SC('Demonic Counsel', 'Sorcery', 'Search your library for a Demon card, reveal it, put it into your hand, then shuffle.\nDelirium — If there are four or more card types among cards in your graveyard, instead search your library for any card, put it into your hand, then shuffle.', { cost: '{B}' }), { pick: l => [on ? 'Other' : 'Imp'].filter(n => l.includes(n)) });
  check(`delirium ${on}`, has(seen, 'Imp') && has(seen, 'Other') === on && names(t, 'hand').includes(on ? 'Other' : 'Imp') && seen.length === 1, JSON.stringify([seen.length, names(t, 'hand')]));
}

section('Bilbo: the exile cost and the life condition');
{
  const t = base(); lib(t, creature('Big', 5));
  t.P(0).life = 111;
  const { card } = activate(t, SC('Bilbo, Birthday Celebrant', 'Legendary Creature — Halfling Rogue', '{2}{W}{B}{G}, {T}, Exile Bilbo: Search your library for any number of creature cards, put them onto the battlefield, then shuffle. Activate only if you have 111 or more life.'), { pick: only('Big') });
  check('Bilbo exiled, the creature arrives', t.P(0).deck.exile.some(c => c.instanceId === card.instanceId) && names(t, 'battlefield').includes('Big'), JSON.stringify([names(t, 'exile'), names(t, 'battlefield')]));
}

section('near misses stay by hand');
for (const s of [
  'Search your library for a creature card with mana value X or less, where X is the number of creatures you control, put it onto the battlefield, then shuffle.',
  'Search your library for up to four cards with different names and reveal them.',
  'Search your library for a creature card with mana value equal to the number of verse counters on Yisan, put it onto the battlefield, then shuffle.',   // the counter cost is not paid by the game
  'Search your library for a creature card with total mana value 6 or less, put it onto the battlefield, then shuffle.',
  'Search your library for a card that shares a color with a legendary creature you control, reveal it, put it into your hand, then shuffle.',
  'Search your library for a multicolored card, reveal it, put it into your hand, then shuffle.',
  'Search your library for a creature card, put it onto the battlefield attached to Light-Paws, then shuffle.',
]) check(`by hand: ${s}`, !librarySearchSpec(s) && !compileEffectText(s, { sourceName: 'Test Card' }).supported);

done();
