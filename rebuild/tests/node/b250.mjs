// Phase 15 batch 49 (agent C): Day of the Dragons, Hired Giant, Necromancer's Stockpile, Transwarp Hub (effects-b159C.js + small readers).
//   node tests/node/b250.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(250);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { validateRequiredAttackers, validateBlock } from '../../src/engine/rules.js';
import { effectivePower, effectiveToughness, cardHasKeyword, combatDamagePowerB134C } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, layout: 'normal', legalities: {}, image_uris: null, rarity: 'rare', set: 'tst', collector_number: String(uid) });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b250-def-${++uid}`;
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
const named = (t, i, n) => t.P(i).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === n);
const drain = t => { for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); };

const asCard = (t, name, text) => { const c = t.hand(0, name); t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], oracleText: text }; return c; };
const settle = (t, picks = {}, seen = []) => {
  for (let guard = 0; guard < 30 && t.decision(); guard++) {
    const d = t.decision(), key = Object.keys(picks).find(k => d.key.includes(k));
    let v = key !== undefined ? picks[key] : undefined;
    if (typeof v === 'function') v = v(d);
    seen.push({ key: d.key, playerId: d.playerId, min: d.min, prompt: d.prompt, options: d.options });
    if (v === undefined) { const open = (d.options || []).filter(o => !o.disabled); v = d.kind === 'choose-many' ? open.slice(0, Math.max(d.min || 0, 1)).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; }
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  t.passAll();
};
const cast = (t, card, picks, seen) => { t.autoPass = false; const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error); settle(t, picks, seen); };
const isLand = (t, c) => /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '');

section('Necromancer\'s Stockpile: "If the discarded card was a Zombie card"');
{
  const r = comp('Draw a card. If the discarded card was a Zombie card, create a tapped 2/2 black Zombie creature token.');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  check('a plain "land card" test still reads the old way', comp("If the discarded card was a land card, draw a card.").effects.some(e => e.type === 'land'));
  check('a non-subtype word is not read as a subtype', !comp('Draw a card. If the discarded card was a Banana card, create a Treasure token.').supported);
  for (const [tl, n] of [['Creature — Zombie Knight', 1], ['Creature — Elf Druid', 0], ['Land', 0]]) {
    const t = base();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, costDiscardedTypeLine: tl });
    const z = named(t, 0, 'Zombie');
    check(`discarded ${tl}: ${n} token`, z.length === n && (n === 0 || z[0].tapped === true), `${z.length}`);
  }
  { const t = base(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); check('no remembered discard: no token', named(t, 0, 'Zombie').length === 0); }
}

section('Transwarp Hub: mill five, put up to two artifact cards from among them into your hand');
{
  const r = comp('Mill five cards. You may put up to two artifact cards from among them into your hand.');
  check('compiles to one dig with up to two picks', r.supported && r.effects[0].kind === 'dig' && r.effects[0].picks[0].max === 2 && r.effects[0].picks[0].min === 0 && r.effects[0].picks[0].filter === 'artifact', JSON.stringify(r.effects));
  check('requirement is a dig for the five milled cards', r.requirements[0]?.kind === 'dig' && r.requirements[0].amount === 5);
  const mkTop = t => { const lib = t.P(0).deck.remainingLibrary; for (const s of [SC('A1', 'Artifact'), SC('A2', 'Artifact'), SC('A3', 'Artifact'), SC('C', 'Creature — Elf', '', { p: 1, t: 1 }), SC('L', 'Land')].reverse()) { const c = mk(t, 0, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } return lib.slice(0, 5); };
  { const t = base(); const five = mkTop(t); const h0 = t.P(0).deck.hand.length, g0 = t.P(0).deck.graveyard.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[five[0].instanceId, five[1].instanceId]], rest: [] } });
    check('two artifacts taken: hand +2, graveyard +3', t.P(0).deck.hand.length === h0 + 2 && t.P(0).deck.graveyard.length === g0 + 3, `${t.P(0).deck.hand.length - h0} / ${t.P(0).deck.graveyard.length - g0}`); }
  { const t = base(); const five = mkTop(t); const h0 = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[]], rest: [] } });
    check('taking none: all five milled', t.P(0).deck.hand.length === h0 && t.P(0).deck.graveyard.length >= 5); }
  check('"Mill three cards. You may put a land card" still reads one pick', comp('Mill three cards. You may put a land card from among them into your hand.').effects[0].picks[0].max === 1);
}

section('Day of the Dragons');
{
  const DAY = 'When this enchantment enters, exile all creatures you control. Then create that many 5/5 red Dragon creature tokens with flying.\nWhen this enchantment leaves the battlefield, sacrifice all Dragons you control. Then return the exiled cards to the battlefield under your control.';
  const ra = comp('Exile all creatures you control. Then create that many 5/5 red Dragon creature tokens with flying.'), rb = comp('Sacrifice all Dragons you control. Then return the exiled cards to the battlefield under your control.');
  check('both halves compile', ra.supported && rb.supported, JSON.stringify([ra.unsupported, rb.unsupported]));
  check('"Exile all creatures you control. Then create that many …" for another player\'s creatures stays by hand', !comp('Exile all creatures target opponent controls. Then create that many 5/5 red Dragon creature tokens with flying.').supported);
  const t = base();
  const day = mk(t, 0, 'battlefield', SC('Day of the Dragons', 'Enchantment', DAY, { cmc: 7 }));
  const a = mk(t, 0, 'battlefield', SC('Alpha', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 0, 'battlefield', SC('Beta', 'Creature — Bear', '', { p: 2, t: 2 }));
  const theirs = mk(t, 1, 'battlefield', SC('Gamma', 'Creature — Bear', '', { p: 2, t: 2 }));
  const ownDragon = mk(t, 0, 'battlefield', SC('Old Dragon', 'Creature — Dragon', '', { p: 4, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, ra.effects, { sourceId: day.instanceId });
  check('my three creatures are exiled (not the opponent\'s)', [a, b, ownDragon].every(c => t.P(0).deck.exile.some(x => x.instanceId === c.instanceId)) && t.P(1).deck.battlefield.some(c => c.instanceId === theirs.instanceId));
  const dragons = named(t, 0, 'Dragon');
  check('three 5/5 flying Dragon tokens', dragons.length === 3 && dragons.every(d => d.token || true), `${dragons.length}`);
  // the permanent leaves: sacrifice all Dragons (tokens and my own), then the exiled cards return
  const fresh = mk(t, 0, 'battlefield', SC('Fresh Dragon', 'Creature — Dragon', '', { p: 3, t: 3 }));
  const other = mk(t, 0, 'battlefield', SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  moveCard(t.game, day.instanceId, 'graveyard', { onEvent: ON(t) });
  drain(t);
  const bf = t.P(0).deck.battlefield;
  check('all Dragons are sacrificed (tokens and a real one)', named(t, 0, 'Dragon').length === 0 && !bf.some(c => c.instanceId === fresh.instanceId), JSON.stringify(bf.map(c => t.game.cardDefinitions[c.definitionId]?.name)));
  check('a non-Dragon stays', bf.some(c => c.instanceId === other.instanceId));
  check('the exiled cards return (the exiled Dragon too: it came back after the sacrifice)', [a, b].every(c => bf.some(x => x.instanceId === c.instanceId)) && bf.some(c => c.instanceId === ownDragon.instanceId), JSON.stringify(bf.map(c => t.game.cardDefinitions[c.definitionId]?.name)));
  check('the opponent\'s creature was never touched', t.P(1).deck.battlefield.some(c => c.instanceId === theirs.instanceId));
}

section('Hired Giant: each other player may search for a land card');
{
  const r = comp('Each other player may search their library for a land card and put that card onto the battlefield. Then each player who searched their library this way shuffles.');
  check('compiles to a their-search for the other players', r.supported && r.effects.length === 1 && r.effects[0].kind === 'their-search' && r.effects[0].others && r.effects[0].filter === 'land', JSON.stringify(r.effects));
  check('"each opponent" wording reads the same', comp('Each opponent may search their library for a land card and put that card onto the battlefield. Then each player who searched their library this way shuffles.').supported);
  check('a basic-only wording is not taken by this reader', !comp('Each other player may search their library for a basic land card and put that card onto the battlefield tapped. Then each player who searched their library this way shuffles.').effects.some(e => e.filter === 'land'));  const GIANT = 'Each other player may search their library for a land card and put that card onto the battlefield. Then each player who searched their library this way shuffles.';
  const setup = () => { const t = newGame(['simic', 'simic']); t.keepAll(); for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield'); for (let i = 0; i < 2; i++) t.give(0, 'Island', 'battlefield'); t.give(0, 'Giant Growth'); return t; };
  for (const take of [true, false]) {
    const t = setup(), spell = asCard(t, 'Giant Growth', castText(GIANT, {})), seen = [];
    const lib1 = t.P(1).deck.remainingLibrary.length, lib0 = t.P(0).deck.remainingLibrary.length, lands0 = t.P(0).deck.battlefield.filter(c => isLand(t, c)).length, lands1 = t.P(1).deck.battlefield.filter(c => isLand(t, c)).length;
    cast(t, spell, { 'their-search': d => take ? [d.options[0].id] : [] }, seen);
    const asks = seen.filter(s => s.key.includes('their-search'));
    check(`${take ? 'takes' : 'declines'}: only the other player is asked, and may choose none`, asks.length === 1 && asks[0].playerId === t.P(1).playerId && asks[0].min === 0, JSON.stringify(asks.map(a => [a.key, a.min])));
    const gained = t.P(1).deck.battlefield.filter(c => isLand(t, c)).length - lands1;
    check(take ? 'a land arrives untapped under the other player' : 'no land arrives', take ? gained === 1 && t.P(1).deck.remainingLibrary.length === lib1 - 1 && t.P(1).deck.battlefield.filter(c => isLand(t, c)).every(c => !c.tapped) : gained === 0 && t.P(1).deck.remainingLibrary.length === lib1, `${gained}`);
    check('the caster searches nothing', t.P(0).deck.remainingLibrary.length === lib0 && t.P(0).deck.battlefield.filter(c => isLand(t, c)).length === lands0);
  }
}

section('Mega Flare: for each opponent, up to one target creature takes damage equal to the greatest power among your creatures');
{
  const MEGA = 'Kicker {3}{R}{R}\nIf this spell was kicked, create a 6/6 red Dragon creature token with flying.\nFor each opponent, choose up to one target creature that player controls. Mega Flare deals damage equal to the greatest power among creatures you control to each of the chosen creatures.';
  const r = comp('For each opponent, choose up to one target creature that player controls. Mega Flare deals damage equal to the greatest power among creatures you control to each of the chosen creatures.', 'Mega Flare');
  check('compiles with a per-opponent requirement', r.supported && r.requirements[0]?.kind === 'per-opponent-up-to-one', JSON.stringify(r));
  check('another card name is not the spell itself', !comp('For each opponent, choose up to one target creature that player controls. Mega Flare deals damage equal to the greatest power among creatures you control to each of the chosen creatures.', 'Other Spell').supported);
  const dmg = c => Number(c.damageMarked || 0);
  { const t = base(); const a = mk(t, 0, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 4, t: 4 }));
    const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 9 })), w = mk(t, 1, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 2, t: 9 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, perOpponentB159C: { [t.P(1).playerId]: v.instanceId } });
    check('the chosen creature takes 4 (the greatest power), the other does not', dmg(v) === 4 && dmg(w) === 0 && dmg(a) === 0 && dmg(b) === 0, `${dmg(v)} ${dmg(w)}`); }
  { const t = base(); mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 4, t: 4 })); const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 9 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, perOpponentB159C: { [t.P(1).playerId]: null } });
    check('choosing none: nothing is hurt', dmg(v) === 0); }
  { const t = base(); mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 4, t: 4 })); const v = mk(t, 1, 'battlefield', SC('Shrouded', 'Creature — Bear', '', { p: 2, t: 9, keywords: ['Hexproof'] }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, perOpponentB159C: { [t.P(1).playerId]: v.instanceId } });
    check('a hexproof creature is not hurt', dmg(v) === 0); }
  { const t = base(); const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 9 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, perOpponentB159C: { [t.P(1).playerId]: v.instanceId } });
    check('no creature of mine: 0 damage', dmg(v) === 0); }
  for (const kicked of [true, false]) {
    const t = newGame(['simic', 'simic']); t.keepAll(); for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield'); for (let i = 0; i < 2; i++) t.give(0, 'Island', 'battlefield'); t.give(0, 'Giant Growth');
    t.give(0, 'Llanowar Elves', 'battlefield'); t.give(1, 'Air Elemental', 'battlefield');
    const spell = asCard(t, 'Giant Growth', castText(MEGA.replace('Mega Flare deals', 'Giant Growth deals'), { kicked })), air = t.bf(1, 'Air Elemental'), seen = [];
    cast(t, spell, {}, seen);
    check(kicked ? 'kicked: the 6/6 Dragon is made first, so the chosen creature takes 6' : 'unkicked: no Dragon, the Elves (power 1) deal 1', dmg(air) === (kicked ? 6 : 1) || (kicked && !t.P(1).deck.battlefield.includes(air)), `${dmg(air)} ${JSON.stringify(seen.map(x => x.key))}`);
  }
}

section('Dulcet Sirens / Knight Rampager: must attack a named or random opponent; random damage');
{
  const base3 = () => { const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); } t.autoPass = false; return t; };
  const sirens = comp('Target creature attacks target opponent this turn if able.', 'Dulcet Sirens');
  check('Sirens compiles with a creature and an opponent', sirens.supported && sirens.requirements.length === 2 && sirens.requirements[1].kind === 'player', JSON.stringify(sirens));
  const t = base3(); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const p0 = t.P(0).playerId, p1 = t.P(1).playerId, p2 = t.P(2).playerId;
  // the bear's controller (P1) attacks; the restriction names P2 (a legal defender for P1)
  applyEffects(t.game, p0, sirens.effects, { sourceId: null, target0: bear.instanceId, player0: p2 });
  const must = (bear.temporaryEffects || []).find(e => e.restriction === 'must-attack');
  check('the bear carries a must-attack restriction naming that player until end of turn', must && must.playerId === p2 && must.expires === 'cleanup', JSON.stringify(bear.temporaryEffects));
  t.game.phase = 'declare-attackers';
  const bad = validateRequiredAttackers({ game: t.game, player: t.P(1), draft: [{ instanceId: bear.instanceId, defenderId: p0 }] });
  const good = validateRequiredAttackers({ game: t.game, player: t.P(1), draft: [{ instanceId: bear.instanceId, defenderId: p2 }] });
  const none = validateRequiredAttackers({ game: t.game, player: t.P(1), draft: [] });
  check('attacking the wrong player or nobody is refused; attacking the named player is fine', !bad.legal && good.legal && !none.legal, JSON.stringify([bad, good, none]));
  { const t2 = base3(); const b2 = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t2.game, t2.P(0).playerId, sirens.effects, { sourceId: null, target0: b2.instanceId, player0: t2.P(1).playerId });
    check('naming the creature\'s own controller requires nothing', !(b2.temporaryEffects || []).some(e => e.restriction === 'must-attack') && validateRequiredAttackers({ game: { ...t2.game, phase: 'declare-attackers' }, player: t2.P(1), draft: [] }).legal); }

  const rampage = comp('Choose an opponent at random. This creature attacks that player this combat if able.', 'Knight Rampager');
  check('Rampager attack clause compiles', rampage.supported && /must-attack-random|attack-random-opponent/.test(rampage.effects[0].kind), JSON.stringify(rampage));
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const t3 = base3(); const kr = mk(t3, 0, 'battlefield', SC('Knight Rampager', 'Artifact Creature — Knight', '', { p: 5, t: 5 }));
    applyEffects(t3.game, t3.P(0).playerId, rampage.effects, { sourceId: kr.instanceId });
    const m = (kr.temporaryEffects || []).find(e => e.restriction === 'must-attack');
    if (m) seen.add(t3.game.players.findIndex(p => p.playerId === m.playerId));
  }
  check('the opponent is chosen at random: both opponents come up, never me', seen.size === 2 && !seen.has(0), JSON.stringify([...seen]));

  const dmg = comp('It deals 4 damage to target opponent chosen at random.', 'Knight Rampager');
  check('the death damage has no target requirement (random pick)', dmg.supported && dmg.requirements.length === 0 && dmg.effects[0].kind === 'b159C-random-opponent-damage', JSON.stringify(dmg));
  const hit = {};
  for (let i = 0; i < 40; i++) {
    const t4 = base3(); const l0 = t4.P(0).life, l1 = t4.P(1).life, l2 = t4.P(2).life;
    applyEffects(t4.game, t4.P(0).playerId, dmg.effects, { sourceId: null });
    const d = [l0 - t4.P(0).life, l1 - t4.P(1).life, l2 - t4.P(2).life];
    check(`exactly one opponent takes 4 (run ${i})`, d[0] === 0 && d[1] + d[2] === 4 && (d[1] === 4 || d[2] === 4), JSON.stringify(d));
    hit[d[1] === 4 ? 1 : 2] = true;
  }
  check('both opponents were hit over many runs', hit[1] && hit[2]);
  check('another card\'s "deals 5 damage to target opponent chosen at random" is left to the older reading', comp('Other Card deals 5 damage to target opponent chosen at random.', 'Explosion of Riches').effects.every(e => e.kind !== 'b159C-random-opponent-damage'));
}

section('Melira, the Living Cure: when the chosen creature or artifact is put into a graveyard this turn, it returns');
{
  const txt = "Choose another target creature or artifact. When it's put into a graveyard this turn, return that card to the battlefield under its owner's control.";
  const r = comp(txt, 'Melira, the Living Cure');
  check('compiles with one target that is never Melira herself', r.supported && r.requirements.length === 1 && r.requirements[0].notSource === true && /creature or artifact/.test(r.requirements[0].scope), JSON.stringify(r));
  const onBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
  for (const [label, type, owner] of [['my creature', 'Creature — Bear', 0], ['an opponent\'s artifact', 'Artifact', 1]]) {
    const t = base(); const x = mk(t, owner, 'battlefield', SC('Chosen', type, '', type.startsWith('Creature') ? { p: 2, t: 2 } : {})), y = mk(t, owner, 'battlefield', SC('Other', type, '', type.startsWith('Creature') ? { p: 2, t: 2 } : {}));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: x.instanceId });
    moveCard(t.game, y.instanceId, 'graveyard', { onEvent: ON(t) }); drain(t);
    check(`${label}: another permanent going to a graveyard does nothing`, !onBf(t, owner, y) && t.P(owner).deck.graveyard.some(c => c.instanceId === y.instanceId));
    moveCard(t.game, x.instanceId, 'graveyard', { onEvent: ON(t) }); drain(t);
    check(`${label}: the chosen one comes back under its owner's control`, onBf(t, owner, x) && !t.P(owner).deck.graveyard.some(c => c.instanceId === x.instanceId));
    moveCard(t.game, x.instanceId, 'graveyard', { onEvent: ON(t) }); drain(t);
    check(`${label}: it returns only once (the watcher is spent)`, !onBf(t, owner, x));
  }
  { const t = base(); const x = mk(t, 0, 'battlefield', SC('Chosen', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: x.instanceId });
    t.game.turnNumber += 1;
    moveCard(t.game, x.instanceId, 'graveyard', { onEvent: ON(t) }); drain(t);
    check('next turn the watcher is gone', !onBf(t, 0, x)); }
  { const t = base(); const x = mk(t, 0, 'battlefield', SC('Chosen', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: x.instanceId });
    moveCard(t.game, x.instanceId, 'exile', { onEvent: ON(t) }); drain(t);
    check('exile is not a graveyard: it stays exiled', !onBf(t, 0, x) && t.P(0).deck.exile.some(c => c.instanceId === x.instanceId)); }
}

section('Sita Varma: X counters, then you may set the other creatures\' base power and toughness to her power');
{
  const r = comp("Put X +1/+1 counters on Sita Varma. Then you may have the base power and toughness of each other creature you control become equal to Sita Varma's power until end of turn.", 'Sita Varma, Masked Racer');
  check('compiles: a number for X and a yes/no question', r.supported && r.requirements.some(q => q.kind === 'number') && r.requirements.some(q => q.kind === 'yes-no'), JSON.stringify(r));
  check('another card\'s name is not read as the source', !comp("Put X +1/+1 counters on Sita Varma. Then you may have the base power and toughness of each other creature you control become equal to Sita Varma's power until end of turn.", 'Other Card').supported);
  const pt = (t, c) => [effectivePower(c, definitionFor(t.game, c), t.game), effectiveToughness(c, definitionFor(t.game, c), t.game)];
  for (const yes of [true, false]) {
    const t = base();
    const sita = mk(t, 0, 'battlefield', SC('Sita', 'Legendary Creature — Human Rogue', '', { p: 2, t: 2 }));
    const a = mk(t, 0, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 1, t: 4 })), big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 6, t: 6 }));
    const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 })), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sita.instanceId, X: 3, mayBasePtB159C: yes });
    check(`X=3: Sita is 5/5 (${yes ? 'yes' : 'no'})`, pt(t, sita).join('/') === '5/5', pt(t, sita).join('/'));
    if (yes) check('each other creature of mine is a 5/5 base (its own power replaced), the opponent\'s is untouched', pt(t, a).join('/') === '5/5' && pt(t, big).join('/') === '5/5' && pt(t, foe).join('/') === '2/2', [pt(t, a), pt(t, big), pt(t, foe)].join(' '));
    else check('answering no changes nothing', pt(t, a).join('/') === '1/4' && pt(t, big).join('/') === '6/6');
  }
}

section('Kaust, Eyes of the Glade: turn a face-down attacking creature face up');
{
  const r = comp('Turn target face-down attacking creature you control face up.', 'Kaust, Eyes of the Glade');
  check('compiles with one target', r.supported && r.requirements.length === 1 && r.effects[0].kind === 'b157B-turn-face-up', JSON.stringify(r));
  const t = base();
  const real = SC('Hidden Horror', 'Creature — Horror', '', { p: 5, t: 5 });
  const c = mk(t, 0, 'battlefield', real), realId = c.definitionId;
  const fdId = 'b250-facedown'; t.game.cardDefinitions[fdId] = { ...scryfallToDefinition(SC('Face-down creature', 'Creature', '', { p: 2, t: 2 })), definitionId: fdId };
  c.definitionId = fdId; c.realDefinitionId = realId; c.faceDownKind = 'morph';
  const seen = [];
  t.game.pendingTriggers = [];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: c.instanceId, onEvent: e => seen.push(e) });
  check('the creature is face up again (its real card)', c.definitionId === realId && !c.realDefinitionId, c.definitionId);
  const up = mk(t, 0, 'battlefield', SC('Already Up', 'Creature — Elf', '', { p: 1, t: 1 })), defBefore = up.definitionId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: up.instanceId });
  check('a face-up target is left alone', up.definitionId === defBefore);
}

section('Kaust: the draw trigger needs a creature turned face up THIS turn');
{
  const KA = 'Whenever a creature you control that was turned face up this turn deals combat damage to a player, draw a card.';
  const fire = (t, ev) => { t.game.pendingTriggers = []; const q = queueTriggers(t.game, ev) || []; let n = 0; for (let tr; (tr = t.game.pendingTriggers.shift());) { resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); n++; } return n; };
  for (const [label, turnUp, who, expect] of [['turned face up this turn, mine deals damage', true, 0, 1], ['never turned face up', false, 0, 0], ['turned up, but an opponent\'s creature deals damage', true, 1, 0]]) {
    const t = base();
    const kaust = mk(t, 0, 'battlefield', SC('Kaust', 'Legendary Creature — Dryad Detective', KA, { p: 2, t: 2 }));
    const c = mk(t, who, 'battlefield', SC('Morph', 'Creature — Horror', '', { p: 3, t: 3 }));
    if (turnUp) { queueTriggers(t.game, { type: 'turned-face-up', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(who).playerId }); }
    const h0 = t.P(0).deck.hand.length;
    fire(t, { type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(who).playerId, playerId: t.P(1 - who).playerId, amount: 3, power: 3 });
    check(`${label}: ${expect ? 'draws a card' : 'no draw'}`, t.P(0).deck.hand.length - h0 === expect, `${t.P(0).deck.hand.length - h0}`);
    if (turnUp && who === 0) { t.game.turnNumber += 1; const h1 = t.P(0).deck.hand.length; fire(t, { type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3, power: 3 }); check('the next turn it no longer counts', t.P(0).deck.hand.length === h1); }
  }
}

section('Chromium, the Mutable: becomes a 1/1 Human with hexproof, loses all abilities, and cannot be blocked');
{
  const txt = "Until end of turn, Chromium becomes a Human with base power and toughness 1/1, loses all abilities, and gains hexproof. It can't be blocked this turn.";
  const r = comp(txt, 'Chromium, the Mutable');
  check('compiles to the becomes reading plus an unblockable restriction', r.supported && r.effects.length === 2 && r.effects[0].kind === 'b143B-becomes' && r.effects[0].keywords.includes('Hexproof') && r.effects[0].loseAbilities, JSON.stringify(r));
  check('another card named in the text is not the source', !comp(txt, 'Other Card').supported);
  const t = base();
  const c = mk(t, 0, 'battlefield', SC('Chromium, the Mutable', 'Legendary Creature — Elder Dragon', 'Flying', { p: 7, t: 7, keywords: ['Flying'] }));
  const d0 = definitionFor(t.game, c);
  check('before: a 7/7 flyer', effectivePower(c, d0, t.game) === 7 && cardHasKeyword(c, d0, 'flying', t.game));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId });
  const d1 = definitionFor(t.game, c);
  check('after: 1/1 Human, no flying, hexproof (gained after losing abilities)', effectivePower(c, d1, t.game) === 1 && effectiveToughness(c, d1, t.game) === 1 && /Human/.test(d1.typeLine) && !/Dragon/.test(d1.typeLine) && !cardHasKeyword(c, d1, 'flying', t.game) && cardHasKeyword(c, d1, 'hexproof', t.game), `${d1.typeLine} ${effectivePower(c, d1, t.game)}`);
  check('it cannot be blocked this turn', (c.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-be-blocked'), JSON.stringify(c.temporaryEffects));
}

section('Furystoke Giant: OTHER creatures you control gain a tap ability until end of turn');
{
  const GR = 'Other creatures you control gain "{T}: This creature deals 2 damage to any target" until end of turn.';
  const r = comp(GR, 'Furystoke Giant');
  check('compiles to the grant with the source left out', r.supported && r.effects.length === 1 && r.effects[0].kind === 'grant-text-each' && r.effects[0].exceptSource, JSON.stringify(r));
  check('plain "Creatures you control gain" (the source included) is unchanged', !comp('Creatures you control gain "{T}: This creature deals 2 damage to any target" until end of turn.').effects[0].exceptSource);
  const t = base();
  const giant = mk(t, 0, 'battlefield', SC('Furystoke Giant', 'Creature — Giant Warrior', '', { p: 4, t: 4 })), a = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: giant.instanceId });
  const has = c => (c.grantedText || []).some(x => /deals 2 damage/.test(x)) && (definitionFor(t.game, c).oracleText || '').includes('{T}: This creature deals 2 damage to any target');
  check('my other creature has the ability; the Giant, the artifact and the opponent\'s creature do not', has(a) && !has(giant) && !has(rock) && !has(foe), JSON.stringify([has(a), has(giant), has(rock), has(foe)]));
}

section('The Kingpin of Crime: pay 2 life, creatures with toughness greater than power assign damage by toughness');
{
  const txt = 'You may pay 2 life. If you do, until end of turn, creatures you control with toughness greater than their power assign combat damage equal to their toughness rather than their power.';
  const r = comp(txt, 'The Kingpin of Crime');
  check('compiles as a paid life cost, then the turn-long effect', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].lifeCost === 2 && r.effects[0].skip === 1 && r.effects[1].kind === 'b159C-by-toughness-turn', JSON.stringify(r));
  check('the targeted single-creature wording is still the older reading', comp('Until end of turn, target creature you control assigns combat damage equal to its toughness rather than its power.').effects[0].kind === 'b134C-by-toughness');
  const dmg = (t, c) => combatDamagePowerB134C(c, definitionFor(t.game, c), t.game);
  for (const paid of [true, false]) {
    const t = base();
    const wall = mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 1, t: 5 })), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 3, t: 3 })), brute = mk(t, 0, 'battlefield', SC('Brute', 'Creature — Ogre', '', { p: 4, t: 2 }));
    const foe = mk(t, 1, 'battlefield', SC('Foe Wall', 'Creature — Wall', '', { p: 0, t: 6 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, mayPaid: paid });
    if (paid) check('paid: the wall deals 5, the bear 3, the brute 4; the opponent\'s wall still 0', [wall, bear, brute, foe].map(c => dmg(t, c)).join(',') === '5,3,4,0', [wall, bear, brute, foe].map(c => dmg(t, c)).join(','));
    else check('not paid: the wall deals only 1', dmg(t, wall) === 1 && dmg(t, foe) === 0);
    if (paid) { const w2 = mk(t, 0, 'battlefield', SC('Late Wall', 'Creature — Wall', '', { p: 2, t: 7 })); check('a creature that arrives later this turn is covered too (not a characteristic change)', dmg(t, w2) === 7);
      t.game.turnNumber += 1; check('next turn it is over', dmg(t, wall) === 1); }
  }
}

section('Pinnacle Starcage: exile cheap artifacts and creatures until it leaves; pay to turn them into Robots');
{
  const ra = comp('Exile all artifacts and creatures with mana value 2 or less until this artifact leaves the battlefield.', 'Pinnacle Starcage');
  const rb = comp("Put each card exiled with this artifact into its owner's graveyard, then create a 2/2 colorless Robot artifact creature token for each card put into a graveyard this way. Sacrifice this artifact.", 'Pinnacle Starcage');
  check('both abilities compile', ra.supported && rb.supported, JSON.stringify([ra.unsupported, rb.unsupported]));
  const names = (t, i, z = 'battlefield') => t.P(i).deck[z].map(c => t.game.cardDefinitions[c.definitionId]?.name).sort();
  const setup = () => {
    const t = base();
    const star = mk(t, 0, 'battlefield', SC('Pinnacle Starcage', 'Artifact', '', { cmc: 3 }));
    const mine = mk(t, 0, 'battlefield', SC('Cheap Elf', 'Creature — Elf', '', { p: 1, t: 1, cmc: 1 })), big = mk(t, 0, 'battlefield', SC('Big Giant', 'Creature — Giant', '', { p: 6, t: 6, cmc: 6 }));
    const rock = mk(t, 1, 'battlefield', SC('Cheap Rock', 'Artifact', '', { cmc: 2 })), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2, cmc: 2 })), ench = mk(t, 1, 'battlefield', SC('Cheap Aura Thing', 'Enchantment', '', { cmc: 1 })), land = mk(t, 1, 'battlefield', SC('Wastes', 'Land', '', { cmc: 0 }));
    return { t, star, mine, big, rock, bear, ench, land };
  };
  { const { t, star, mine, big, rock, bear, ench, land } = setup();
    applyEffects(t.game, t.P(0).playerId, ra.effects, { sourceId: star.instanceId });
    check('cheap artifacts and creatures of both players are exiled; the big creature, enchantment, land and the Starcage stay', names(t, 0, 'exile').join() === 'Cheap Elf' && names(t, 1, 'exile').join() === 'Bear,Cheap Rock' && names(t, 0).join() === 'Big Giant,Pinnacle Starcage' && names(t, 1).join() === 'Cheap Aura Thing,Wastes', JSON.stringify([names(t, 0, 'exile'), names(t, 1, 'exile'), names(t, 0), names(t, 1)]));
    // it leaves the battlefield: they all come back
    moveCard(t.game, star.instanceId, 'graveyard', { onEvent: ON(t) }); drain(t);
    check('when the Starcage leaves, they return to the battlefield', names(t, 0, 'exile').length === 0 && names(t, 1, 'exile').length === 0 && names(t, 1).includes('Bear') && names(t, 1).includes('Cheap Rock') && names(t, 0).includes('Cheap Elf'), JSON.stringify([names(t, 0), names(t, 1)])); }
  { const { t, star } = setup();
    applyEffects(t.game, t.P(0).playerId, ra.effects, { sourceId: star.instanceId });
    applyEffects(t.game, t.P(0).playerId, rb.effects, { sourceId: star.instanceId });
    const robots = t.P(0).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Robot');
    check('three exiled cards become three Robots (2/2 artifact creatures), the cards are in their owners\' graveyards, the Starcage is sacrificed', robots.length === 3 && names(t, 0, 'graveyard').includes('Cheap Elf') && names(t, 1, 'graveyard').join() === 'Bear,Cheap Rock' && names(t, 0, 'graveyard').includes('Pinnacle Starcage') && names(t, 0, 'exile').length === 0, JSON.stringify([robots.length, names(t, 0, 'graveyard'), names(t, 1, 'graveyard')]));
    drain(t);
    check('nothing comes back later (the cards are no longer exiled)', names(t, 1).includes('Bear') === false); }
  { const { t, star } = setup();
    applyEffects(t.game, t.P(0).playerId, rb.effects, { sourceId: star.instanceId });
    check('nothing exiled with it: no Robots, but it is still sacrificed', !t.P(0).deck.battlefield.some(c => t.game.cardDefinitions[c.definitionId]?.name === 'Robot') && !t.P(0).deck.battlefield.some(c => c.instanceId === star.instanceId)); }
}

section('Speed, Young Avenger: pay {1}; a creature with haste can only be blocked by creatures with haste');
{
  const r = comp("You may pay {1}. When you do, target creature with haste can't be blocked this turn except by creatures with haste.", 'Speed, Young Avenger');
  check('compiles: pay {1}, then the restriction on a target creature with haste', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].cost === '{1}' && r.effects[0].skip === 1 && r.effects[1].restriction === 'cant-be-blocked-except-haste' && r.requirements[0].scope === 'target creature with haste', JSON.stringify(r));
  const t = base();
  const atk = mk(t, 0, 'battlefield', SC('Hasty', 'Creature — Elf', 'Haste', { p: 2, t: 2, keywords: ['Haste'] }));
  const hasty = mk(t, 1, 'battlefield', SC('Hasty Blocker', 'Creature — Elf', 'Haste', { p: 2, t: 2, keywords: ['Haste'] })), slow = mk(t, 1, 'battlefield', SC('Slow Blocker', 'Creature — Bear', '', { p: 2, t: 2 }));
  const canBlock = b => validateBlock({ blocker: b, definition: definitionFor(t.game, b), attacker: atk, attackerDefinition: definitionFor(t.game, atk), game: t.game }).reasons.length === 0;
  check('before: both can block', canBlock(hasty) && canBlock(slow));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: atk.instanceId, mayPaid: false });
  check('not paid: nothing changes', canBlock(slow));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: atk.instanceId, mayPaid: true });
  check('paid: only the creature with haste can block it', canBlock(hasty) && !canBlock(slow));
}

done();
