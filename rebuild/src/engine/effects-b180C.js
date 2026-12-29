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
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { canTarget } from '../game/requirements.js';
import { effectivePower, effectiveToughness, lifeFixed } from './combat.js';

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
  return false;
}
