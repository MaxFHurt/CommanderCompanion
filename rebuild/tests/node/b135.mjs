// Phase 14 batch 11 (agent B): new wordings played through the real game.   node tests/node/b135.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(35);
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { collectTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { compileEffectText, applyEffects } from '../../src/engine/effects.js';

const asText = (t, card, text, extra = {}) => { t.game.cardDefinitions[card.definitionId] = { ...t.game.cardDefinitions[card.definitionId], oracleText: text, ...extra }; return card; };
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const power = (t, c) => effectivePower(c, withOverlay(c, def(t, c)), t.game);
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; };
function settle(t, picks = []) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision();
    if (!d) break;
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : d.key.includes(k)));
    let v = hit ? hit[1] : undefined;
    if (typeof v === 'function') v = v(d);
    if (v === undefined) v = auto(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
}
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
let uid = 0;
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b135-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
function setup() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
function onField(t, name, i = 0) { const g = t.give(i, name, 'battlefield'); const c = t.P(i).deck.battlefield.find(x => x.instanceId === g.instanceId) || g; c.enteredTurn = 0; c.controlSinceTurn = 0; return c; }
function cycle(t, text, picks = []) {
  t.give(0, 'Divination'); const c = asText(t, t.hand(0, 'Divination'), text);
  const row = t.view(0).players[0].hand.find(x => x.id === c.instanceId).abilities.find(a => /Cycling/.test(a.text));
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.id }, t.as(0)); settle(t, picks);
  return r;
}

function cast(t, name, text, picks = [], extra = {}) {
  t.give(0, name); const c = asText(t, t.hand(0, name), text, extra);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (!r.ok) throw new Error(`${name}: ${r.error}`);
  const seen = []; settle(t, picks.map(([k, v]) => [k, d => { seen.push(d); return typeof v === 'function' ? v(d) : v; }])); return seen;
}
section('"When you cycle this card": the spell side no longer needs the line, the trigger does the work');
for (const s of ['Target creature gets +4/+4 until end of turn.\nWhen you cycle this card, you may have target creature get +1/+1 until end of turn.', 'Create three 2/2 black Zombie creature tokens.\nWhen you cycle this card, create a 2/2 black Zombie creature token.'])
  check('spell text compiles', compileEffectText(s, { sourceName: 'X' }).supported);
check('a payment line is still not read', !compileEffectText('Counter target spell.\nCycling {1}\nWhen you cycle this card, you may counter target spell unless its controller pays {1}.', { sourceName: 'X' }).supported);
check('a normal spell line next to it is kept', compileEffectText('You gain 6 life.\nWhen you cycle this card, you may gain 2 life.', { sourceName: 'X' }).effects.length === 1);
{
  const t = setup(); const bear = onField(t, 'Grizzly Bears'); const p0 = power(t, bear);
  cycle(t, 'Target creature gets +4/+4 until end of turn.\nCycling {1}\nWhen you cycle this card, you may have target creature get +3/+3 until end of turn.', [[d => d.targeting, d => d.options.find(o => o.id === bear.instanceId)?.id ?? d.options[0]?.id]]);
  check('Primal Boost style: only the small bonus on cycling', power(t, bear) === p0 + 3, `${p0} -> ${power(t, bear)}`);
}
{
  const t = setup(); const n0 = t.P(0).deck.battlefield.length;
  cycle(t, 'Create three 2/2 black Zombie creature tokens.\nCycling {1}\nWhen you cycle this card, create a 2/2 black Zombie creature token.');
  check('Stir the Sands style: one Zombie, not three', t.P(0).deck.battlefield.filter(c => /Zombie/.test(def(t, c)?.name || '')).length === 1, String(t.P(0).deck.battlefield.length - n0));
}
{
  const t = setup(); const a = onField(t, 'Grizzly Bears', 0), b = onField(t, 'Grizzly Bears', 1);
  cycle(t, 'Destroy all creatures.\nCycling {1}\nWhen you cycle this card, all creatures get -2/-2 until end of turn.');
  const alive = c => t.game.players.some(p => p.deck.battlefield.includes(c));
  check('Decree of Pain style: only -2/-2, not Wrath (2/2 bears die to -2/-2 too)', !alive(a) && !alive(b));
}
{
  const t = setup(); const a = onField(t, 'Grizzly Bears', 0), b = onField(t, 'Grizzly Bears', 1);
  cycle(t, 'Destroy all creatures.\nCycling {1}\nWhen you cycle this card, all creatures get -1/-1 until end of turn.');
  const alive = c => t.game.players.some(p => p.deck.battlefield.includes(c));
  check('only the cycle effect: -1/-1 leaves 2/2s alive', alive(a) && alive(b));
}

section('Eye Spy: look at the top card of target player\'s library, you may put it into their graveyard');
{
  const EYE = "Look at the top card of target player's library. You may put that card into their graveyard.";
  check('compiles', compileEffectText(EYE, { sourceName: 'Eye Spy' }).supported);
  check('"their" for your own library stays by hand', !compileEffectText('Look at the top card of your library. You may put that card into their graveyard.', { sourceName: 'X' }).supported);
  for (const take of [true, false]) {
    const t = setup(); const lib = t.P(1).deck.remainingLibrary, top = lib[0].instanceId, n = lib.length, gy0 = t.P(1).deck.graveyard.length, gy00 = t.P(0).deck.graveyard.length;
    const seen = cast(t, 'Opt', EYE, [[d => d.targeting || /player/i.test(d.key), d => d.options.find(o => o.id === t.P(1).playerId)?.id ?? d.options[0]?.id], ['dig', d => d.kind === 'choose-many' ? (take ? [top] : []) : undefined]]);
    const inGy = t.P(1).deck.graveyard.some(c => c.instanceId === top);
    check(`${take ? 'taken: card in THEIR graveyard' : 'declined: card stays on top'}`, take ? inGy && lib.length === n - 1 && t.P(1).deck.graveyard.length === gy0 + 1 : !inGy && lib[0].instanceId === top, JSON.stringify(seen.map(d => d.key)));
    check('  nothing into my own graveyard but the spell', t.P(0).deck.graveyard.every(c => !t.P(1).deck.graveyard.includes(c)) && t.P(0).deck.graveyard.length <= gy00 + 1);
  }
}
section('Zombie Apocalypse: return all <type> creature cards from your graveyard, then destroy all Humans');
{
  const t = setup();
  const z = mk(t, 0, 'graveyard', SC('Zed', 'Creature — Zombie', '', { p: 2, t: 2 })), h = mk(t, 0, 'graveyard', SC('Hu', 'Creature — Human Wizard', '', { p: 1, t: 1 })), o = mk(t, 1, 'graveyard', SC('OppZed', 'Creature — Zombie', '', { p: 1, t: 1 }));
  const zh = mk(t, 0, 'graveyard', SC('ZedHu', 'Creature — Zombie Human', '', { p: 1, t: 1 })), zl = mk(t, 0, 'graveyard', SC('Zarn', 'Land — Zombie', ''));
  const bearHuman = mk(t, 1, 'battlefield', SC('Villager', 'Creature — Human Peasant', '', { p: 1, t: 1 })), bearOther = mk(t, 1, 'battlefield', SC('Wolfie', 'Creature — Wolf', '', { p: 1, t: 1 }));
  run(t, 'Return all Zombie creature cards from your graveyard to the battlefield tapped, then destroy all Humans.');
  const where = c => t.game.players.flatMap(p => ['battlefield', 'graveyard', 'hand'].filter(z2 => (p.deck[z2] || []).some(x => x.instanceId === c.instanceId)).map(z2 => `${p.playerId === t.P(0).playerId ? 'me' : 'opp'}:${z2}`))[0];
  check('my Zombie came back (tapped)', where(z) === 'me:battlefield' && t.P(0).deck.battlefield.find(x => x.instanceId === z.instanceId).tapped);
  check('a non-Zombie stayed in the graveyard', where(h) === 'me:graveyard');
  check('the opponent\'s graveyard Zombie was not touched', where(o) === 'opp:graveyard');
  check('a Zombie Human came back and was then destroyed', where(zh) === 'me:graveyard');
  check('a land-Zombie is not a "creature card"', where(zl) === 'me:graveyard');
  check('a Human on the battlefield is destroyed, a Wolf is not', where(bearHuman) === 'opp:graveyard' && where(bearOther) === 'opp:battlefield', `${where(bearHuman)} ${where(bearOther)}`);
}
{
  const t = setup(); const l = mk(t, 0, 'graveyard', SC('Legend', 'Legendary Creature — Elf', '', { p: 1, t: 1 })), n = mk(t, 0, 'graveyard', SC('Plain', 'Creature — Elf', '', { p: 1, t: 1 })), a = mk(t, 0, 'graveyard', SC('Ring', 'Legendary Artifact', ''));
  run(t, 'Return all legendary creature cards from your graveyard to your hand.');
  const inHand = c => t.P(0).deck.hand.some(x => x.instanceId === c.instanceId);
  check('legendary creature to hand; plain creature and legendary artifact stay', inHand(l) && !inHand(n) && !inHand(a));
}
section('Push the Limit: "Sacrifice them at the beginning of the next end step" names the cards that came back');
{
  const t = setup(); const v = mk(t, 0, 'graveyard', SC('Cart', 'Artifact — Vehicle', '', { p: 3, t: 3 })), m = mk(t, 0, 'graveyard', SC('Horse', 'Creature — Mount', '', { p: 2, t: 2 })), a = mk(t, 0, 'graveyard', SC('Ring', 'Artifact', ''));
  const r = run(t, 'Return all Mount and Vehicle cards from your graveyard to the battlefield. Sacrifice them at the beginning of the next end step.');
  const ids = (t.game.delayedTriggers || []).flatMap(d => d.effects.flatMap(e => e.ids || []));
  check('compiled', r.supported);
  check('the delayed sacrifice holds the Vehicle and the Mount, not the Ring', ids.includes(v.instanceId) && ids.includes(m.instanceId) && !ids.includes(a.instanceId), JSON.stringify(ids));
}
section('Engulf the Shore / Scourge of Fleets: bounce creatures with toughness <= the Islands you control');
{
  const mkSet = () => { const t = setup(); const isl = [];   // setup() gives me 4 Islands
    const mine = mk(t, 0, 'battlefield', SC('MyBig', 'Creature — Ox', '', { p: 1, t: 6 })), mineSmall = mk(t, 0, 'battlefield', SC('MySmall', 'Creature — Ox', '', { p: 1, t: 2 }));
    const opp3 = mk(t, 1, 'battlefield', SC('Opp3', 'Creature — Ox', '', { p: 1, t: 4 })), opp4 = mk(t, 1, 'battlefield', SC('Opp4', 'Creature — Ox', '', { p: 1, t: 5 })), oppLand = mk(t, 1, 'battlefield', SC('OppIsle', 'Basic Land — Island'));
    return { t, isl, mine, mineSmall, opp3, opp4, oppLand }; };
  const zoneOf = (t, c) => ['battlefield', 'hand', 'graveyard'].find(z => t.game.players.some(p => (p.deck[z] || []).some(x => x.instanceId === c.instanceId)));
  { const { t, mine, mineSmall, opp3, opp4, oppLand } = mkSet();
    run(t, "Return to their owners' hands all creatures with toughness less than or equal to the number of Islands you control.");
    check('Engulf: toughness <= 4 bounce (mine too), 5 and 6 stay, lands stay', zoneOf(t, mineSmall) === 'hand' && zoneOf(t, opp3) === 'hand' && zoneOf(t, opp4) === 'battlefield' && zoneOf(t, mine) === 'battlefield' && zoneOf(t, oppLand) === 'battlefield'); }
  { const { t, mine, mineSmall, opp3, opp4 } = mkSet();
    run(t, "return each creature your opponents control with toughness X or less to its owner's hand, where X is the number of Islands you control");
    check('Scourge: only the opponents\' creatures with toughness <= 4', zoneOf(t, opp3) === 'hand' && zoneOf(t, opp4) === 'battlefield' && zoneOf(t, mineSmall) === 'battlefield' && zoneOf(t, mine) === 'battlefield'); }
}
section('Kemba / Shagrat: "attach up to one target Equipment … to that creature / it"');
{
  const t = setup();
  const kemba = mk(t, 0, 'battlefield', SC('Kemba, Kha Enduring', 'Legendary Creature — Cat Cleric', 'Whenever Kemba or another Cat you control enters, attach up to one target Equipment you control to that creature.', { p: 2, t: 2 }));
  const cat = mk(t, 0, 'battlefield', SC('Kitty', 'Creature — Cat', '', { p: 1, t: 1 })), sword = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment', ''));
  const trig = collectTriggers(t.game, { type: 'enters-battlefield', sourceId: cat.instanceId, controllerId: t.P(0).playerId, typeLine: 'Creature — Cat' }).find(x => x.sourceId === kemba.instanceId);
  check('the trigger fires for another Cat', !!trig && trig.compiled.supported);
  const b = { ...triggerBindings(t.game, trig), target0: sword.instanceId };
  check('"that creature" is the Cat that entered, not Kemba', b.eventCard === cat.instanceId);
  applyEffects(t.game, t.P(0).playerId, trig.compiled.effects, b);
  check('the Equipment is attached to the Cat', sword.attachedTo === cat.instanceId && (cat.attachments || []).includes(sword.instanceId), String(sword.attachedTo));
  const kitty2 = mk(t, 0, 'battlefield', SC('Kitty2', 'Creature — Cat', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, trig.compiled.effects, { ...b, target0: undefined, eventCard: kitty2.instanceId });
  check('no Equipment chosen: nothing moves, no error', sword.attachedTo === cat.instanceId);
  const dog = mk(t, 0, 'battlefield', SC('Rex', 'Creature — Dog', '', { p: 1, t: 1 }));
  check('a non-Cat entering does not trigger', !collectTriggers(t.game, { type: 'enters-battlefield', sourceId: dog.instanceId, controllerId: t.P(0).playerId, typeLine: 'Creature — Dog' }).some(x => x.sourceId === kemba.instanceId));
}
{
  const t = setup();
  const sh = mk(t, 0, 'battlefield', SC('Shagrat, Loot Bearer', 'Legendary Creature — Orc Soldier', 'Whenever Shagrat attacks, attach up to one target Equipment to it.', { p: 2, t: 2 })), other = mk(t, 0, 'battlefield', SC('Other', 'Creature — Orc', '', { p: 1, t: 1 }));
  const foeSword = mk(t, 1, 'battlefield', SC('FoeSword', 'Artifact — Equipment', ''));
  const trig = collectTriggers(t.game, { type: 'attacks', sourceId: sh.instanceId, controllerId: t.P(0).playerId }).find(x => x.sourceId === sh.instanceId);
  check('Shagrat attack trigger fires', !!trig && trig.compiled.supported);
  const b = { ...triggerBindings(t.game, trig), target0: foeSword.instanceId };
  applyEffects(t.game, t.P(0).playerId, trig.compiled.effects, b);
  check('an opponent\'s Equipment goes onto Shagrat (control unchanged)', foeSword.attachedTo === sh.instanceId && foeSword.controllerId !== t.P(0).playerId, `${foeSword.attachedTo} ${foeSword.controllerId}`);
  const rq = comp('attach up to one target Equipment you control to target attacking creature.').requirements;
  check('Raubahn wording: the Equipment must be yours, the creature attacking', rq[0].scope === 'target equipment you control' && /attacking/.test(rq[1].scope) && rq.every(r => r.optional));
}
section('Dirge of Dread: "All creatures gain fear until end of turn."');
{
  const t = setup(); const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Ox', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Ox', '', { p: 1, t: 1 }));
  run(t, 'All creatures gain fear until end of turn.');
  check('both players\' creatures have fear', cardHasKeyword(a, def(t, a), 'Fear', t.game) && cardHasKeyword(b, def(t, b), 'Fear', t.game));
  check('"All creatures gain" a keyword the engine cannot grant stays by hand', !comp('All creatures gain protection from the chosen color until end of turn.').supported);
}
section('Bloodthirsty Blade: attach this Equipment to target creature an opponent controls');
{
  const t = setup(); const blade = mk(t, 0, 'battlefield', SC('Blade', 'Artifact — Equipment', '')), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Ox', '', { p: 1, t: 1 }));
  const r = comp('Attach this Equipment to target creature an opponent controls.');
  check('target is limited to an opponent\'s creature', r.supported && /opponent controls/.test(r.requirements[0].scope));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: blade.instanceId, target0: foe.instanceId });
  check('attached to the opponent\'s creature, still my Equipment', blade.attachedTo === foe.instanceId && blade.controllerId === t.P(0).playerId);
}
done();
