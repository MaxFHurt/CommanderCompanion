// Card rules batch 70 (agent C, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - The Theorist, Jace Beleren / Riptide Gearhulk / Windgrace's Judgment: "for each opponent, … up to one target … that player controls"
//    (the existing per-opponent picks; each pick is checked again on resolution: still that player's, still fits, still targetable).
//  - Fertilid: "Target player searches their library for a basic land card, puts it onto the battlefield tapped, then shuffles."
//  - Mob Rule: "Gain control of all creatures with power N or greater/less until end of turn. Untap those creatures. They gain haste …"
//  - Nuclear Fallout: "Each creature gets twice -X/-X until end of turn."
//  - God-Eternal Bontu: "sacrifice any number of other permanents, then draw that many cards." and "you may put her into her owner's library …"
//  - Lich-Knights' Conquest: sacrifice any number of artifacts, enchantments, and/or tokens; return that many creature cards.
//  - Rakdos, Patron of Chaos: "target opponent may sacrifice two nonland, nontoken permanents … If they don't, you draw two cards."
//  - Fandaniel: "each opponent may sacrifice a nontoken creature … Each opponent who doesn't loses 2 life for each instant and sorcery card …"
//  - Bane of Bala Ged: "defending player exiles two permanents they control."
//  - Tree of Redemption: "Exchange your life total with this creature's toughness."
import { definitionFor, locateCardInGame, moveCard, compileEffectText, makeTokenB116B } from './effects.js';
import { canTarget } from '../game/requirements.js';
import { effectivePower, effectiveToughness, lifeFixed } from './combat.js';
import { shuffleLibrary } from './deck.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));

/** Whole-text reader: returns a compiled result or null. */
export function wholeB180C(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const perOpp = (op, filter, label) => done([{ kind: 'b180C-per-opp', bind: 'perOppB180C', op, filter }], [{ kind: 'per-opponent-up-to-one', bind: 'perOppB180C', filter, label }]);

  if (/^for each opponent, return up to one target artifact or creature that player controls to its owner's hand$/i.test(s))
    return perOpp('bounce', 'artifact or creature', 'Up to one artifact or creature for each opponent');
  if (/^for each opponent, put up to one target nonland permanent that player controls into its owner's library third from the top$/i.test(s))
    return perOpp('third', 'permanent|non:land', 'Up to one nonland permanent for each opponent');
  if (/^for any number of opponents, destroy target nonland permanent that player controls$/i.test(s))
    return perOpp('destroy', 'permanent|non:land', 'Up to one nonland permanent for each opponent');

  if (/^target player searches their library for a basic land card, puts it onto the battlefield tapped, then shuffles$/i.test(s))
    return done([{ kind: 'their-search', playerBind: 'player0', filter: 'basic land', tapped: true, optional: true }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }]);

  if ((m = s.match(/^gain control of all creatures with power (\d+) or (greater|less) until end of turn(?:\. untap those creatures\. they gain haste until end of turn)?$/i)))
    return done([{ kind: 'b180C-mob', n: Number(m[1]), more: /greater/i.test(m[2]), untapHaste: /untap those creatures/i.test(s) }]);

  if ((m = s.match(/^each creature gets twice -x\/-x until end of turn(?:\. (each player gets x rad counters))?$/i))) {
    const x = c('Each creature gets -X/-X until end of turn.');
    if (!ok(x) || x.effects.length !== 1 || x.effects[0].kind !== 'pump-each' || x.requirements.length) return null;
    let tail = { effects: [], requirements: [] };
    if (m[1]) { tail = c(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`); if (!ok(tail) || tail.effects.length !== 1 || tail.effects[0].kind !== 'player-counter') return null; }
    // "twice -X/-X" is two -X/-X applications
    return done([x.effects[0], x.effects[0], ...tail.effects], m[1] ? tail.requirements : [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }]);
  }

  if (/^sacrifice any number of other permanents, then draw that many cards$/i.test(s))
    return done([{ kind: 'b180C-sac-draw', bind: 'sacB180C' }], [{ kind: 'card-selection', bind: 'sacB180C', filter: 'permanent', amount: 999, upTo: true, notSource: true, label: 'sacrifice any number of other permanents' }]);

  if (/^sacrifice any number of artifacts, enchantments, and\/or tokens\. return that many creature cards from your graveyard to the battlefield$/i.test(s))
    return done([{ kind: 'b180C-conquest', bind: 'lichB180C' }], [{ kind: 'b180C-conquest', bind: 'lichB180C' }]);

  if (/^target opponent may sacrifice two nonland, nontoken permanents of their choice\. if they don't, you draw two cards$/i.test(s))
    return done([{ kind: 'b180C-rakdos', bind: 'maySacB180C', playerBind: 'player0', n: 2, draw: 2 }],
      [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }, { kind: 'b180C-may-sac', bind: 'maySacB180C', playerBind: 'player0', n: 2 }]);

  if (/^each opponent may sacrifice a nontoken creature of their choice\. each opponent who doesn't loses 2 life for each instant and sorcery card in your graveyard$/i.test(s))
    return done([{ kind: 'b180C-each-may-sac', bind: 'eachSacB180C', per: 2 }], [{ kind: 'b180C-each-may-sac', bind: 'eachSacB180C' }]);

  if (/^defending player exiles two permanents they control$/i.test(s))
    return done([{ kind: 'exile-many', bind: 'baneB180C' }], [{ kind: 'card-selection', bind: 'baneB180C', playerBind: 'defendingPlayer', filter: 'permanent', amount: 2, label: 'exile' }]);

  // God-Eternal Bontu's second line, worded with "her": the same as "put it into its owner's library third from the top" (read elsewhere)
  if ((m = s.match(/^(you may )?put (?:her|him) into (?:her|his) owner's library third from the top$/i)))
    return c(`${m[1] ? 'You may put' : 'Put'} it into its owner's library third from the top.`);

  if (/^exchange your life total with this creature's toughness$/i.test(s))
    return done([{ kind: 'b180C-exchange-toughness' }]);
  if (/^each player chooses a color\. then exile each permanent unless it's colorless or it's only the color its controller chose$/i.test(s))
    return done([{ kind: 'b180C-obliterate', bind: 'colorsB180C' }], [{ kind: 'b180C-each-color', bind: 'colorsB180C' }]);

  if (/^for each player, you choose from among the permanents that player controls an artifact, a creature, an enchantment, and a planeswalker\. then each player sacrifices all other nonland permanents they control$/i.test(s))
    return done([{ kind: 'b180C-arrogance', bind: 'keepB180C' }], [{ kind: 'b180C-arrogance', bind: 'keepB180C' }]);

  if (/^separate all permanents target player controls into two piles\. that player sacrifices all permanents in the pile of their choice$/i.test(s))
    return done([{ kind: 'b180C-piles', bind: 'pilesB180C', playerBind: 'player0' }],
      [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }, { kind: 'b180C-piles', bind: 'pilesB180C', playerBind: 'player0' }]);

  if (/^exile the top seven cards of that player's library, then put a creature card from among them onto the battlefield under your control$/i.test(s))
    return done([{ kind: 'b180C-void', bind: 'voidB180C', n: 7 }], [{ kind: 'b180C-void', bind: 'voidB180C', n: 7 }]);

  if ((m = s.match(/^create your choice of a (blood) token, a (clue) token, or a (food) token$/i)))
    return done([{ kind: 'b180C-token-choice', bind: 'tokenB180C' }], [{ kind: 'choose-text', bind: 'tokenB180C', options: [m[1], m[2], m[3]].map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()), label: 'Which token?' }]);

  if (/^target opponent chooses a permanent they control and returns it to its owner's hand\. then they shuffle each nonland permanent they control into its owner's library$/i.test(s))
    return done([{ kind: 'b180C-pilgrim', bind: 'pickB180C', playerBind: 'player0' }],
      [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }, { kind: 'b180C-their-permanent', bind: 'pickB180C', playerBind: 'player0' }]);

  if (/^for each attacking creature, its owner puts it on their choice of the top or bottom of their library$/i.test(s))
    return done([{ kind: 'b180C-spouts', bind: 'spoutsB180C' }], [{ kind: 'b180C-spouts', bind: 'spoutsB180C' }]);

  if (/^exile up to one target creature card from a graveyard\. if you exiled a card this way, create a token that's a copy of that card, except it's a 5\/5 black demon$/i.test(s))
    return done([{ kind: 'b180C-scourge', bind: 'grave0', power: 5, toughness: 5, color: 'B', subtype: 'Demon' }],
      [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target creature card from a graveyard', label: 'up to one creature card in a graveyard', optional: true }]);

  if ((m = s.match(/^create a token that's a copy of (target creature you control), except it's an? ([a-z]+) in addition to its other creature types$/i))) {
    const type = CREATURE_TYPES.find(t => t.toLowerCase() === m[2].toLowerCase());
    const r = c(`Create a token that's a copy of ${m[1]}.`);
    if (!type || !ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'copy-token' || r.requirements.length !== 1) return null;
    return done([{ ...r.effects[0], except: { b180Csubtype: type } }], r.requirements);
  }

  if (/^you draw x cards and you lose x life, where x is the mana value of a commander you own on the battlefield or in the command zone$/i.test(s))
    return done([{ kind: 'b180C-study', bind: 'studyB180C' }], [{ kind: 'b180C-commander', bind: 'studyB180C' }]);

  if (/^look at the top card of your library\. if it's a card of the chosen type, you may reveal it and put it into your hand\. if you don't put the card into your hand, you may put it into your graveyard$/i.test(s))
    return done([{ kind: 'b180C-stone', bind: 'stoneB180C' }], [{ kind: 'b180C-stone', bind: 'stoneB180C' }]);
  if (/^return it to your hand unless target opponent pays 3 life$/i.test(s))
    return done([{ kind: 'b180C-athreos', bind: 'paidB180C', playerBind: 'player0', n: 3 }],
      [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }, { kind: 'b180C-pay-life', bind: 'paidB180C', playerBind: 'player0', n: 3 }]);

  // "Whenever a creature dies, if it had a -1/-1 counter on it, …": the condition is checked as it triggers, on the counters it died with
  if (/^if it had a -1\/-1 counter on it, put a -1\/-1 counter on target creature$/i.test(s)) {
    const r = c('Put a -1/-1 counter on target creature.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'condition', test: 'b113-ref-counters', counter: '-1/-1', min: 1, none: false, bind: 'eventCard', skip: 1, iv: true }, r.effects[0]], r.requirements);
  }

  // Forth Eorlingas!: the last sentence, after whatever the spell does first
  if ((m = s.match(/^(?:(.+?)\. )?whenever one or more creatures you control deal combat damage to one or more players this turn, you become the monarch$/i))) {
    const r = c('Whenever a creature you control deals combat damage to a player this turn, you become the monarch.');
    const w = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || w.kind !== 'b128C-watch' || r.requirements.length || w.effects.length !== 1 || w.effects[0].kind !== 'designation' || w.effects[0].status !== 'Monarch') return null;
    const first = m[1] ? c(`${m[1]}.`) : null;
    if (m[1] && !ok(first)) return null;
    return done([...(first?.effects || []), { ...w, effects: [{ kind: 'b180C-crown' }] }], first?.requirements || []);
  }

  if (/^choose a player\. they put two \+1\/\+1 counters on a creature they control\. choose a second player to draw a card\. then choose a third player to create two treasure tokens$/i.test(s))
    return done([{ kind: 'b180C-gluntch', bind: 'gluntchB180C' }], [{ kind: 'b180C-gluntch', bind: 'gluntchB180C' }]);

  if (/^each opponent chooses money, friends, or secrets\. for each player who chose money, you and that player each create a treasure token\. for each player who chose friends, you and that player each create a 1\/1 green and white citizen creature token\. for each player who chose secrets, you and that player each draw a card$/i.test(s))
    return done([{ kind: 'b180C-ceremony', bind: 'ceremonyB180C' }], [{ kind: 'b180C-ceremony', bind: 'ceremonyB180C' }]);

  if (/^(?:as an additional cost to cast this spell, sacrifice a creature\. )?add x mana in any combination of \{b\} and\/or \{r\}, where x is the sacrificed creature's mana value$/i.test(s))
    return done([{ kind: 'b180C-burnt', bind: 'blackB180C' }], [{ kind: 'b180C-burnt', bind: 'blackB180C' }]);
  return null;
}

const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const controllerOfHit = h => h.card.controllerId || h.player?.playerId;
const turnOrderFrom = (game, id) => { const ps = game.players || [], at = Math.max(0, ps.findIndex(p => p.playerId === id)); return ps.map((_, i) => ps[(at + i) % ps.length]); };
const opponentsInOrder = (game, id) => turnOrderFrom(game, id).filter(p => p.playerId !== id && !p.eliminated);
const creatureCardsOf = (game, p) => (p.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature'));
const conquestCanSac = (game, c) => { const d = definitionFor(game, c); return !!c.token || isType(d, 'Artifact') || isType(d, 'Enchantment'); };

/** Applies a b180C-* effect. Returns true if handled. */
export function applyB180C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b180C-')) return false;
  const me = playerOf(game, controllerId);
  const sacrifice = id => { const h = onField(game, id); if (!h) return false; const n = nameOf(game, h.card); moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emitFx }); notes.push(`${n} is sacrificed.`); return true; };
  const runIds = (kind, ids) => { if (ids.length) run([{ kind, bind: '__idsB180C' }], { __idsB180C: ids }); };

  if (k === 'b180C-per-opp') {
    const raw = bindings[effect.bind], picks = raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw) : [];
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId), srcDef = src ? definitionFor(game, src.card) : null;
    const legal = [];
    for (const [pid, id] of picks) {
      const h = onField(game, id);
      if (!h || controllerOfHit(h) !== pid) continue;
      const d = definitionFor(game, h.card);
      if (effect.filter === 'artifact or creature' && !(isType(d, 'Artifact') || isType(d, 'Creature'))) continue;
      if (effect.filter === 'permanent|non:land' && isType(d, 'Land')) continue;
      if (!canTarget(game, h.card, me, srcDef)) { notes.push(`${d?.name || 'That permanent'} can't be targeted.`); continue; }
      legal.push(id);
    }
    if (!legal.length) { notes.push('No targets.'); return true; }
    if (effect.op === 'destroy') { runIds('destroy-many', legal); return true; }
    for (const id of legal) {
      const h = onField(game, id), n = nameOf(game, h.card);
      if (effect.op === 'bounce') { moveCard(game, id, 'hand', { onEvent: emitFx }); notes.push(`${n} is returned to its owner's hand.`); }
      else { moveCard(game, id, 'library', { position: 2, onEvent: emitFx }); notes.push(`${n} is put into its owner's library third from the top.`); }
    }
    return true;
  }

  if (k === 'b180C-mob') {
    // which creatures: counted once, before any of them changes hands
    const ids = [];
    for (const p of game.players || []) for (const c of p.deck.battlefield || []) {
      const d = definitionFor(game, c);
      if (!isType(d, 'Creature')) continue;
      const pw = Number(effectivePower(c, d, game));
      if (effect.more ? pw >= effect.n : pw <= effect.n) ids.push(c.instanceId);
    }
    for (const id of ids) {
      run([{ kind: 'gain-control', bind: '__mobB180C', untilEndOfTurn: true, ...(effect.untapHaste ? { untap: true, haste: true } : {}) }], { __mobB180C: id });
    }
    if (!ids.length) notes.push('No creature matches.');
    return true;
  }

  if (k === 'b180C-sac-draw') {
    let n = 0;
    for (const id of [].concat(bindings[effect.bind] || [])) { if (id !== bindings.sourceId && sacrifice(id)) n++; }
    if (n) run([{ kind: 'draw', scope: 'you', amount: n }]);
    else notes.push('Nothing was sacrificed.');
    return true;
  }

  if (k === 'b180C-conquest') {
    const pick = bindings[effect.bind] || { sac: [], back: [] };
    let n = 0;
    for (const id of pick.sac) { const h = onField(game, id); if (h && controllerOfHit(h) === controllerId && conquestCanSac(game, h.card) && sacrifice(id)) n++; }
    let back = 0;
    for (const id of pick.back) {
      if (back >= n) break;
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'graveyard' || h.player?.playerId !== controllerId) continue;
      run([{ kind: 'return-from-graveyard', bind: '__backB180C', to: 'battlefield' }], { __backB180C: id }); back++;
    }
    return true;
  }

  if (k === 'b180C-rakdos') {
    const opp = playerOf(game, bindings[effect.playerBind]);
    const chosen = [].concat(bindings[effect.bind] || []).filter(id => { const h = onField(game, id); return h && controllerOfHit(h) === opp?.playerId && !h.card.token && !isType(definitionFor(game, h.card), 'Land'); });
    if (!opp) { notes.push('No target opponent.'); return true; }
    if (chosen.length === effect.n) { for (const id of chosen) sacrifice(id); }
    else { notes.push(`${opp.displayName} doesn't sacrifice.`); run([{ kind: 'draw', scope: 'you', amount: effect.draw }]); }
    return true;
  }

  if (k === 'b180C-each-may-sac') {
    const picks = bindings[effect.bind] || {};
    const count = (me.deck.graveyard || []).filter(c => { const d = definitionFor(game, c); return isType(d, 'Instant') || isType(d, 'Sorcery'); }).length;
    const didnt = [];
    const doing = [];
    for (const p of opponentsInOrder(game, controllerId)) {
      const h = onField(game, picks[p.playerId]);
      if (h && controllerOfHit(h) === p.playerId && !h.card.token && isType(definitionFor(game, h.card), 'Creature')) doing.push(picks[p.playerId]);
      else didnt.push(p);
    }
    // all sacrifices happen together, then the others lose life (the count is of your graveyard as the ability resolves)
    for (const id of doing) sacrifice(id);
    for (const p of didnt) if (count) run([{ kind: 'life', scope: 'you', amount: effect.per * count, deltaSign: -1, forPlayerBind: '__loseB180C' }], { __loseB180C: p.playerId });
    return true;
  }

  if (k === 'b180C-exchange-toughness') {
    const h = onField(game, bindings.sourceId);
    if (!h || !me) { notes.push('It is no longer on the battlefield, so nothing is exchanged.'); return true; }
    const d = definitionFor(game, h.card), tough = Number(effectiveToughness(h.card, d, game)), life = Number(me.life || 0);
    if (tough === life) return true;
    if (lifeFixed(game, me)) { notes.push(`${me.displayName}'s life total can't change, so nothing is exchanged.`); return true; }
    run([{ kind: 'life', scope: 'you', amount: Math.abs(tough - life), deltaSign: tough > life ? 1 : -1 }]);
    if (Number(me.life || 0) === life) { notes.push('The life total did not change, so nothing is exchanged.'); return true; }
    // its toughness becomes your old life total (a set value: counters and other bonuses still apply on top)
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, toughness: life, expires: null }];
    notes.push(`${d?.name || 'It'} now has base toughness ${life}.`);
    return true;
  }
  const perms = () => (game.players || []).flatMap(p => p.deck.battlefield || []);

  if (k === 'b180C-obliterate') {
    const chosen = bindings[effect.bind] || {};
    const ids = perms().filter(c => { const col = definitionFor(game, c)?.colors || []; return col.length && !(col.length === 1 && col[0] === chosen[c.controllerId || c.ownerId]); }).map(c => c.instanceId);
    runIds('exile-many', ids);
    return true;
  }

  if (k === 'b180C-arrogance') {
    const keep = new Set(bindings[effect.bind] || []);
    const ids = perms().filter(c => !keep.has(c.instanceId) && !isType(definitionFor(game, c), 'Land')).map(c => c.instanceId);
    for (const id of ids) sacrifice(id);
    return true;
  }

  if (k === 'b180C-piles') {
    const pick = bindings[effect.bind];
    const target = bindings[effect.playerBind];
    for (const id of pick?.ids || []) { const h = onField(game, id); if (h && controllerOfHit(h) === target) sacrifice(id); }
    return true;
  }

  if (k === 'b180C-void') {
    const p = playerOf(game, bindings.eventPlayer);
    if (!p) return true;
    const top = (p.deck.remainingLibrary || []).slice(0, effect.n).map(c => c.instanceId);
    for (const id of top) moveCard(game, id, 'exile', { onEvent: emitFx });
    notes.push(`${top.length} card${top.length === 1 ? ' is' : 's are'} exiled from ${p.displayName}'s library.`);
    const id = bindings[effect.bind], h = id && top.includes(id) && locateCardInGame(game, id);
    if (h && h.zone === 'exile' && isType(definitionFor(game, h.card), 'Creature')) {
      const n = nameOf(game, h.card);
      moveCard(game, id, 'battlefield', { controllerId, onEvent: emitFx });
      notes.push(`${n} enters the battlefield under ${me.displayName}'s control.`);
    }
    return true;
  }

  if (k === 'b180C-token-choice') {
    const word = bindings[effect.bind];
    if (!['Blood', 'Clue', 'Food'].includes(word)) return true;
    run(compileEffectText(`Create a ${word} token.`).effects);
    return true;
  }

  if (k === 'b180C-pilgrim') {
    const opp = playerOf(game, bindings[effect.playerBind]);
    if (!opp) return true;
    const first = onField(game, bindings[effect.bind]);
    if (first && controllerOfHit(first) === opp.playerId) { const n = nameOf(game, first.card); moveCard(game, first.card.instanceId, 'hand', { onEvent: emitFx }); notes.push(`${n} is returned to its owner's hand.`); }
    const rest = perms().filter(c => (c.controllerId || c.ownerId) === opp.playerId && !isType(definitionFor(game, c), 'Land'));
    const owners = new Set([opp.playerId]);
    for (const c of rest) { if (!onField(game, c.instanceId)) continue; owners.add(c.ownerId); moveCard(game, c.instanceId, 'library', { onEvent: emitFx }); }
    for (const id of owners) { const q = playerOf(game, id); if (!q) continue; shuffleLibrary(q.deck); emitFx({ type: 'library-shuffled', playerId: q.playerId, controllerId: q.playerId }); }
    notes.push(`${opp.displayName} shuffles ${rest.length} nonland permanent${rest.length === 1 ? '' : 's'} into libraries.`);
    return true;
  }

  if (k === 'b180C-spouts') {
    const plan = bindings[effect.bind] || { top: [], bottom: [] };
    for (const id of plan.bottom) if (onField(game, id)) moveCard(game, id, 'library', { position: 'bottom', onEvent: emitFx });
    // `top` is listed from the top card down: put them on in reverse so the first one ends up on top
    for (const id of [...plan.top].reverse()) if (onField(game, id)) moveCard(game, id, 'library', { position: 'top', onEvent: emitFx });
    const n = plan.top.length + plan.bottom.length;
    notes.push(n ? `${n} attacking creature${n === 1 ? ' is' : 's are'} put into libraries.` : 'No creature is attacking.');
    return true;
  }

  if (k === 'b180C-scourge') {
    const id = bindings[effect.bind], h = id && locateCardInGame(game, id);
    if (!h || h.zone !== 'graveyard' || !isType(definitionFor(game, h.card), 'Creature')) { notes.push('No creature card is exiled.'); return true; }
    const d = definitionFor(game, h.card);
    moveCard(game, id, 'exile', { onEvent: emitFx });
    if (locateCardInGame(game, id)?.zone !== 'exile') return true;
    // a copy, except: a 5/5, black, and a Demon (the new creature type replaces the printed ones; card types and supertypes stay)
    const head = String(headOf(d)).trim();
    const oracle = String(d?.oracleText || '').split('\n').filter(l => !/power and toughness are each equal|^Devoid\b/i.test(l)).join('\n');
    const token = makeTokenB116B(game, me, { name: d?.name || 'Demon', typeLine: `Token ${head} — ${effect.subtype}`, oracleText: oracle, power: String(effect.power), toughness: String(effect.toughness), colors: [effect.color], keywords: [...(d?.keywords || [])] }, 0);
    me.deck.battlefield.push(token);
    bindings.lastCreated = [token.instanceId];
    emitFx({ type: 'token-created', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, ownerId: controllerId, typeLine: definitionFor(game, token)?.typeLine || '' });
    emitFx({ type: 'enters-battlefield', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, ownerId: controllerId, typeLine: definitionFor(game, token)?.typeLine || '', token: true });
    notes.push(`${me.displayName} creates a ${effect.power}/${effect.toughness} ${effect.subtype} copy of ${d?.name || 'that card'}.`);
    return true;
  }

  if (k === 'b180C-study') {
    const x = Number(bindings[effect.bind]?.x || 0);
    if (!x) { notes.push('X is 0.'); return true; }
    run([{ kind: 'draw', scope: 'you', amount: x }, { kind: 'life', scope: 'you', amount: x, deltaSign: -1 }]);
    return true;
  }

  if (k === 'b180C-stone') {
    const pick = bindings[effect.bind];
    if (!pick?.id || me.deck.remainingLibrary?.[0]?.instanceId !== pick.id) return true;
    const n = nameOf(game, me.deck.remainingLibrary[0]);
    if (pick.to === 'hand') { moveCard(game, pick.id, 'hand', { onEvent: emitFx }); notes.push(`${me.displayName} reveals ${n} and puts it into their hand.`); }
    else if (pick.to === 'graveyard') { moveCard(game, pick.id, 'graveyard', { onEvent: emitFx }); notes.push(`${me.displayName} puts ${n} into their graveyard.`); }
    return true;
  }
  if (k === 'b180C-athreos') {
    const payer = bindings[effect.bind] ? playerOf(game, bindings[effect.playerBind]) : null;
    if (payer) run([{ kind: 'life', scope: 'you', amount: effect.n, deltaSign: -1 }], null, payer.playerId);
    if (bindings[effect.bind]) { notes.push('The life was paid, so it stays in the graveyard.'); return true; }
    const h = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
    if (!h || h.zone !== 'graveyard') { notes.push('It is no longer in the graveyard.'); return true; }
    const n = nameOf(game, h.card);
    moveCard(game, h.card.instanceId, 'hand', { onEvent: emitFx }); notes.push(`${n} returns to its owner's hand.`);
    return true;
  }

  if (k === 'b180C-crown') {
    if (!(me.statuses || []).some(x => x.toLowerCase() === 'monarch')) run([{ kind: 'designation', status: 'Monarch' }]);
    return true;
  }

  const asPlayer = (id, fx) => { if (id === controllerId) run(fx); else run(fx, null, id); };
  const treasure = (id, amount) => asPlayer(id, compileEffectText('Create a Treasure token.').effects.map(e => ({ ...e, amount })));

  if (k === 'b180C-gluntch') {
    const g = bindings[effect.bind] || {};
    const first = playerOf(game, g.first);
    const h = onField(game, g.creature);
    if (first && h && controllerOfHit(h) === first.playerId) run([{ kind: 'counter', bind: '__gluntchB180C', counter: '+1/+1', amount: 2 }], { __gluntchB180C: g.creature }, first.playerId);
    if (g.second) asPlayer(g.second, [{ kind: 'draw', scope: 'you', amount: 1 }]);
    if (g.third) treasure(g.third, 2);
    return true;
  }

  if (k === 'b180C-ceremony') {
    const picks = bindings[effect.bind] || {};
    const citizen = { kind: 'create-token', amount: 1, power: 1, toughness: 1, name: 'Citizen', typeLine: 'Token Creature \u2014 Citizen', colors: ['G', 'W'], keywords: [] };
    for (const p of opponentsInOrder(game, controllerId)) {
      for (const id of [controllerId, p.playerId]) {
        if (picks[p.playerId] === 'money') treasure(id, 1);
        else if (picks[p.playerId] === 'friends') asPlayer(id, [{ ...citizen }]);
        else if (picks[p.playerId] === 'secrets') asPlayer(id, [{ kind: 'draw', scope: 'you', amount: 1 }]);
      }
    }
    return true;
  }

  if (k === 'b180C-burnt') {
    const x = Math.max(0, Number(bindings.sacrificedManaValue || 0)), black = Math.max(0, Math.min(x, Number(bindings[effect.bind] || 0)));
    if (black) run([{ kind: 'add-mana', amount: black, color: 'B', colorBind: null }]);
    if (x - black) run([{ kind: 'add-mana', amount: x - black, color: 'R', colorBind: null }]);
    if (!x) notes.push('No mana is added.');
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves. */
export function gatherB180C(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b180C-')) return false;
  const me = ctx?.player, name = ctx?.sourceName || 'Effect';
  const opt = c => util.cardOption(game, c, playerOf(game, c.controllerId || c.ownerId) || me);

  if (k === 'b180C-conquest') {
    const sacRows = (me.deck.battlefield || []).filter(c => conquestCanSac(game, c)).map(opt);
    const sac = sacRows.length ? ask(`${key}:sac`, () => ({ ...base, cancellable: false, kind: 'choose-many', title: `${name} — sacrifice`, prompt: 'Sacrifice any number of artifacts, enchantments, and/or tokens.', options: sacRows, min: 0, max: sacRows.length })) : [];
    // the sacrificed creature cards are in your graveyard by the time you return, so they can be chosen too
    const dying = (me.deck.battlefield || []).filter(c => sac.includes(c.instanceId) && !c.token && c.ownerId === me.playerId && isType(definitionFor(game, c), 'Creature'));
    const rows = [...creatureCardsOf(game, me).map(c => util.cardOption(game, c, me, 'Your graveyard')), ...dying.map(c => util.cardOption(game, c, me, 'You sacrifice this'))];
    const need = Math.min(sac.length, rows.length);
    const back = !need ? [] : need === rows.length ? rows.map(r => r.id)
      : ask(`${key}:back`, () => ({ ...base, cancellable: false, kind: 'choose-many', title: `${name} — return`, prompt: `Return ${need} creature card${need === 1 ? '' : 's'} from your graveyard to the battlefield.`, options: rows, min: need, max: need }));
    bindings[req.bind] = { sac, back };
    return true;
  }

  if (k === 'b180C-may-sac') {
    const opp = playerOf(game, bindings[req.playerBind]);
    const rows = (opp?.deck.battlefield || []).filter(c => !c.token && !isType(definitionFor(game, c), 'Land')).map(opt);
    bindings[req.bind] = [];
    if (rows.length < req.n) return true;
    const who = { ...base, playerId: opp.playerId, cancellable: false };
    const yes = ask(`${key}:may`, () => ({ ...who, kind: 'confirm', title: `${name} — ${opp.displayName}`, prompt: `${opp.displayName}: sacrifice ${req.n} nonland, nontoken permanents? If you don't, ${me.displayName} draws.`, yesLabel: 'Sacrifice', noLabel: 'No' }));
    if (yes) bindings[req.bind] = ask(`${key}:which`, () => ({ ...who, kind: 'choose-many', title: `${name} — ${opp.displayName}`, prompt: `Choose ${req.n} permanents to sacrifice.`, options: rows, min: req.n, max: req.n }));
    return true;
  }

  if (k === 'b180C-each-may-sac') {
    const out = {};
    for (const p of opponentsInOrder(game, me.playerId)) {
      const rows = (p.deck.battlefield || []).filter(c => !c.token && isType(definitionFor(game, c), 'Creature')).map(opt);
      if (!rows.length) continue;
      out[p.playerId] = ask(`${key}:${p.playerId}`, () => ({ ...base, playerId: p.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${p.displayName}`, prompt: `${p.displayName}: you may sacrifice a nontoken creature. If you don't, you lose life.`, options: rows, allowNone: true, noneLabel: 'Don\u2019t sacrifice' }));
    }
    bindings[req.bind] = out;
    return true;
  }

  const mine = () => ({ ...base, cancellable: false });
  const live = () => turnOrderFrom(game, me.playerId).filter(p => !p.eliminated);

  if (k === 'b180C-each-color') {
    const out = {}, names = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
    for (const p of turnOrderFrom(game, game.activePlayerId).filter(x => !x.eliminated))
      out[p.playerId] = ask(`${key}:${p.playerId}`, () => ({ ...mine(), playerId: p.playerId, kind: 'choose-one', title: `${name} — ${p.displayName}`, prompt: `${p.displayName}: choose a color.`, options: Object.entries(names).map(([id, label]) => ({ id, label, mana: id })) }));
    bindings[req.bind] = out;
    return true;
  }

  if (k === 'b180C-arrogance') {
    const keep = [];
    for (const p of live()) for (const [type, word] of [['Artifact', 'an artifact'], ['Creature', 'a creature'], ['Enchantment', 'an enchantment'], ['Planeswalker', 'a planeswalker']]) {
      const rows = (p.deck.battlefield || []).filter(c => isType(definitionFor(game, c), type)).map(opt);
      if (!rows.length) continue;
      keep.push(rows.length === 1 ? rows[0].id : ask(`${key}:${p.playerId}:${type}`, () => ({ ...mine(), kind: 'choose-one', title: `${name} — ${p.displayName}`, prompt: `Choose ${word} ${p.displayName} keeps.`, options: rows })));
    }
    bindings[req.bind] = keep;
    return true;
  }

  if (k === 'b180C-piles') {
    const p = playerOf(game, bindings[req.playerBind]);
    const rows = (p?.deck.battlefield || []).map(opt);
    if (!rows.length) { bindings[req.bind] = { ids: [] }; return true; }
    const one = ask(`${key}:split`, () => ({ ...mine(), kind: 'choose-many', title: `${name} — two piles`, prompt: `Choose ${p.displayName}'s permanents for the first pile. The rest form the second.`, options: rows, min: 0, max: rows.length }));
    const two = rows.map(r => r.id).filter(id => !one.includes(id));
    const list = ids => ids.map(id => rows.find(r => r.id === id)?.label).join(', ') || 'nothing';
    const which = ask(`${key}:pile`, () => ({ ...mine(), playerId: p.playerId, kind: 'choose-one', title: `${name} — ${p.displayName}`, prompt: `${p.displayName}: sacrifice all permanents in one pile.`, options: [{ id: 'one', label: `First pile: ${list(one)}` }, { id: 'two', label: `Second pile: ${list(two)}` }] }));
    bindings[req.bind] = { ids: which === 'one' ? one : two };
    return true;
  }

  if (k === 'b180C-void') {
    const p = playerOf(game, bindings.eventPlayer);
    const rows = (p?.deck.remainingLibrary || []).slice(0, req.n).filter(c => isType(definitionFor(game, c), 'Creature')).map(c => util.cardOption(game, c, p, 'Exiled from their library'));
    bindings[req.bind] = !rows.length ? null : ask(key, () => ({ ...mine(), private: true, kind: 'choose-one', title: `${name} — put a creature onto the battlefield`, prompt: `The top ${req.n} cards of ${p.displayName}'s library are exiled. Choose a creature card among them.`, options: rows }));
    return true;
  }

  if (k === 'b180C-their-permanent') {
    const p = playerOf(game, bindings[req.playerBind]);
    const rows = (p?.deck.battlefield || []).map(opt);
    bindings[req.bind] = !rows.length ? null : ask(key, () => ({ ...mine(), playerId: p.playerId, kind: 'choose-one', title: `${name} — ${p.displayName}`, prompt: `${p.displayName}: choose a permanent to return to its owner's hand. Your other nonland permanents are shuffled away.`, options: rows }));
    return true;
  }

  if (k === 'b180C-spouts') {
    const attackers = (game.combatState?.attackers || []).map(a => onField(game, a.instanceId)).filter(Boolean).map(h => h.card);
    const plan = { top: [], bottom: [] };
    for (const p of turnOrderFrom(game, game.activePlayerId).filter(x => !x.eliminated)) {
      const theirs = attackers.filter(c => c.ownerId === p.playerId), tops = [];
      for (const c of theirs) {
        const where = ask(`${key}:${c.instanceId}`, () => ({ ...mine(), playerId: p.playerId, kind: 'choose-one', title: `${name} — ${p.displayName}`, definitionId: c.definitionId, prompt: `Put ${nameOf(game, c)} on the top or bottom of your library?`, options: [{ id: 'top', label: 'Top' }, { id: 'bottom', label: 'Bottom' }] }));
        if (where === 'top') tops.push(c); else plan.bottom.push(c.instanceId);
      }
      // several on top: the owner orders them (first chosen ends up on top)
      let left = tops.map(c => util.cardOption(game, c, p));
      while (left.length > 1) {
        const at = tops.length - left.length;
        const id = ask(`${key}:order:${p.playerId}:${at}`, () => ({ ...mine(), playerId: p.playerId, kind: 'choose-one', title: `${name} — ${p.displayName}`, prompt: at ? 'Which card goes next, under those?' : 'Which card goes on the very top?', options: left }));
        plan.top.push(id); left = left.filter(r => r.id !== id);
      }
      plan.top.push(...left.map(r => r.id));
    }
    bindings[req.bind] = plan;
    return true;
  }

  if (k === 'b180C-commander') {
    const ids = new Set((me.commanders || []).map(x => x.cardId));
    const all = [...(game.players || []).flatMap(p => p.deck.battlefield || []), ...(me.deck.commandZone || [])].filter(c => c.ownerId === me.playerId && ids.has(c.realDefinitionId || c.definitionId));
    const rows = all.map(c => { const d = definitionFor(game, c); return { ...util.cardOption(game, c, me), x: Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)) }; }).map(r => ({ ...r, sub: `mana value ${r.x}` }));
    let pick = rows[0];
    if (new Set(rows.map(r => r.x)).size > 1) { const id = ask(key, () => ({ ...mine(), kind: 'choose-one', title: `${name} — choose a commander`, prompt: 'X is the mana value of which commander?', options: rows })); pick = rows.find(r => r.id === id); }
    bindings[req.bind] = { x: pick?.x || 0 };
    return true;
  }

  if (k === 'b180C-pay-life') {
    const p = playerOf(game, bindings[req.playerBind]);
    bindings[req.bind] = false;
    if (!p || Number(p.life || 0) < req.n || lifeFixed(game, p)) return true;
    const yes = ask(key, () => ({ ...mine(), playerId: p.playerId, kind: 'confirm', title: `${name} — ${p.displayName}`, prompt: `${p.displayName}: pay ${req.n} life? If you don't, the creature returns to ${me.displayName}'s hand.`, yesLabel: `Pay ${req.n} life`, noLabel: 'No' }));
    if (yes) bindings[req.bind] = true;
    return true;
  }

  if (k === 'b180C-gluntch') {
    const out = {};
    const pick = (id, prompt, rows) => rows.length === 0 ? null : rows.length === 1 ? rows[0].id : ask(`${key}:${id}`, () => ({ ...mine(), kind: 'choose-one', title: `${name}`, prompt, options: rows }));
    const players = except => live().filter(p => !except.includes(p.playerId)).map(p => ({ id: p.playerId, label: p.displayName, playerId: p.playerId }));
    out.first = pick('first', 'Choose a player to put two +1/+1 counters on a creature they control.', players([]));
    const f = playerOf(game, out.first), creatures = (f?.deck.battlefield || []).filter(c => isType(definitionFor(game, c), 'Creature')).map(opt);
    out.creature = !creatures.length ? null : creatures.length === 1 ? creatures[0].id
      : ask(`${key}:creature`, () => ({ ...mine(), playerId: f.playerId, kind: 'choose-one', title: `${name} — ${f.displayName}`, prompt: `${f.displayName}: choose a creature of yours to get two +1/+1 counters.`, options: creatures }));
    out.second = pick('second', 'Choose a second player to draw a card.', players([out.first]));
    out.third = out.second ? pick('third', 'Choose a third player to create two Treasure tokens.', players([out.first, out.second])) : null;
    bindings[req.bind] = out;
    return true;
  }

  if (k === 'b180C-ceremony') {
    const out = {};
    for (const p of opponentsInOrder(game, me.playerId))
      out[p.playerId] = ask(`${key}:${p.playerId}`, () => ({ ...mine(), playerId: p.playerId, kind: 'choose-one', title: `${name} — ${p.displayName}`, prompt: `${p.displayName}: choose money, friends, or secrets. You and ${me.displayName} both get it.`, options: [{ id: 'money', label: 'Money (a Treasure each)' }, { id: 'friends', label: 'Friends (a 1/1 Citizen each)' }, { id: 'secrets', label: 'Secrets (a card each)' }] }));
    bindings[req.bind] = out;
    return true;
  }

  if (k === 'b180C-burnt') {
    const x = Math.max(0, Number(bindings.sacrificedManaValue || 0));
    bindings[req.bind] = x ? ask(key, () => ({ ...mine(), kind: 'number', title: `${name} — ${x} mana`, prompt: `How much of the ${x} mana is black? The rest is red.`, min: 0, max: x })) : 0;
    return true;
  }

  if (k === 'b180C-stone') {
    const c = (me.deck.remainingLibrary || [])[0];
    if (!c) { bindings[req.bind] = null; return true; }
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId), type = src?.card?.chosenCreatureType;
    const d = definitionFor(game, c), subs = String(d?.typeLine || '').split('\u2014').slice(1).join(' ');
    const fits = !!type && /\b(?:Creature|Kindred|Tribal)\b/.test(headOf(d)) && (new RegExp(`(?:^|\\s)${type}(?:\\s|$)`, 'i').test(subs) || /\bChangeling\b/.test(d?.oracleText || ''));
    const to = ask(key, () => ({ ...mine(), private: true, kind: 'choose-one', title: `${name} — ${d?.name || 'Top card'}`, definitionId: c.definitionId, prompt: `The top card of your library is ${d?.name || 'a card'}${fits ? ` (${type})` : ''}.`,
      options: [...(fits ? [{ id: 'hand', label: 'Reveal it and put it into your hand' }] : []), { id: 'graveyard', label: 'Put it into your graveyard' }, { id: 'top', label: 'Leave it on top' }] }));
    bindings[req.bind] = { id: c.instanceId, to };
    return true;
  }
  return false;
}
