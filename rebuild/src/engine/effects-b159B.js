// Phase 15 batch 49 (agent B): by-hand cards from the popularity list. All code here; shared files have only hook lines.
//  - Othelm, Sigardian Outcast: "Choose target creature card in your graveyard that was put there from the battlefield this turn. Return it to the battlefield tapped."
//  - Outpace Oblivion: "It deals 2 damage to each player who doesn't have max speed." (speed 4 is max)
//  - Brood of Cockroaches: "You lose 1 life and return this card to your hand." (the delayed end-step part; the card must still be in the graveyard)
//  - Ruhan of the Fomori / Raving Dead: "Choose an opponent at random. SELF attacks that player this combat if able." (must-attack with that player)
//  - Skyship Plunderer: "For each kind of counter on target permanent or player, give that permanent or player another counter of that kind."
//  - Smoldering Stagecoach: "The next instant spell and the next sorcery spell you cast this turn each have cascade." (typed next-spell grants)
//  - Võx, Child of the Collective: "The next artifact creature spell and the next Spacecraft spell you cast this turn have undaunted."
//  - U.S.S. Defiant: "SELF and up to one target creature you control phase out."
//  - Arni Brokenbrow: "You may have SELF's base power become 1 plus the greatest power among other creatures you control until end of turn."
//  - Tempt with Glory: "Tempting offer — Put a +1/+1 counter on each creature you control. Each opponent may … on each creature they control. For each opponent who does, …" (b156C's each-opponent yes/no question)
//  - Rakdos the Defiler: "sacrifice half the non-Demon permanents you control, rounded up" / "that player sacrifices half the non-Demon permanents they control of their choice, rounded up"
//  - Weird Harvest: "Each player may search their library for up to X creature cards, reveal those cards, put them into their hand, then shuffle." (each player is asked on their own device)
//  - Dimir Strandcatcher: "Surveil X, where X is the number of opponents being attacked." and "If three or more cards were put into your graveyard from anywhere other than the battlefield this turn, draw a card."
import { definitionFor, locateCardInGame, moveCard, resolveAmount, cardMatchesFilter, applyEffects } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { manySearchFits, manySearchMax } from './effects-b110.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (n, sourceName) => {
  const a = String(n || '').toLowerCase(), b = String(sourceName || '').toLowerCase();
  return !!a && (a === b || (b.includes(',') && a === b.split(',')[0].trim()) || /^(?:this (?:creature|permanent|card|vehicle|artifact|enchantment)|test card|selfname)$/.test(a));
};
const typeLineOf = (game, c) => String(definitionFor(game, c)?.typeLine || '');

/** Whole-text reader: returns a compiled result or null. */
export function wholeB159B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Othelm: a required target in your graveyard that arrived from the battlefield this turn (b152A pick)
  if ((m = s.match(/^choose target (creature|artifact|enchantment|land|permanent) card in your graveyard that was put there from the battlefield this turn\. return it to the battlefield( tapped)?\.?$/i))) {
    return done([{ kind: 'b152A-return-chosen', bind: 'b159Bgy', to: 'battlefield', tapped: !!m[2] }],
      [{ kind: 'b101-gy-cards', b152A: true, bind: 'b159Bgy', max: 1, mine: true, fromBfTurn: true, required: true, types: m[1].toLowerCase(), label: `a ${m[1].toLowerCase()} card put into your graveyard from the battlefield this turn` }]);
  }

  // --- Outpace Oblivion
  if ((m = s.match(/^(?:it|this (?:enchantment|permanent|artifact)|selfname|test card) deals (\d+) damage to each player who doesn't have max speed\.?$/i)) && true)
    return done([{ kind: 'b159B-damage-no-max-speed', amount: Number(m[1]) }]);

  // --- Brood of Cockroaches: the delayed trigger, and the inside of it
  if ((m = s.match(/^(?:at the beginning of the next end step, )?you lose (\d+) life and return this card to your hand\.?$/i))) {
    const l = compileFn(`You lose ${m[1]} life.`, { sourceName });
    if (!ok(l) || l.effects.length !== 1 || l.effects[0].kind !== 'life' || l.effects[0].deltaSign !== -1) return null;
    const inner = [l.effects[0], { kind: 'b159B-return-self-from-graveyard', bind: 'sourceId' }];
    if (!/^at the beginning/i.test(s)) return done(inner);
    const d = compileFn('At the beginning of the next end step, you lose 1 life.', { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'delay') return null;
    return done([{ ...d.effects[0], effects: inner }]);
  }

  // --- Ruhan of the Fomori / Raving Dead
  if ((m = s.match(/^choose an opponent at random\. (.+?) attacks that player this combat if able\.?$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b159B-attack-random-opponent' }]);

  // --- Skyship Plunderer
  if (/^for each kind of counter on target permanent or player, give that permanent or player another counter of that kind\.?$/i.test(s))
    return done([{ kind: 'b159B-another-of-each-kind', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target permanent or player', label: 'target permanent or player' }]);

  // --- Smoldering Stagecoach / Võx: typed "next spell" grants (each spell type used up by its own spell)
  if (/^the next instant spell and the next sorcery spell you cast this turn each have cascade\.?$/i.test(s))
    return done([{ kind: 'b159B-next-spell-grant', keyword: 'cascade', types: 'Instant' }, { kind: 'b159B-next-spell-grant', keyword: 'cascade', types: 'Sorcery' }]);
  if (/^the next artifact creature spell and the next spacecraft spell you cast this turn have undaunted\.?$/i.test(s))
    return done([{ kind: 'b159B-next-spell-grant', keyword: 'undaunted', allTypes: ['Artifact', 'Creature'] }, { kind: 'b159B-next-spell-grant', keyword: 'undaunted', types: 'Spacecraft' }]);

  // --- U.S.S. Defiant: itself and up to one other creature
  if ((m = s.match(/^(.+?) and up to one target creature you control phase out\.?$/i)) && isSelf(m[1], sourceName) || (m = s.match(/^it and up to one target creature you control phase out\.?$/i))) {
    const r = compileFn('Up to one target creature you control phases out.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'phase-out' || !e.single || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'phase-out', single: 'sourceId' }, ...r.effects], r.requirements);
  }

  // --- Arni Brokenbrow: base power = 1 + greatest power among your other creatures
  if ((m = s.match(/^you may have (.+?)'s base power become 1 plus the greatest power among other creatures you control until end of turn\.?$/i)) && isSelf(m[1], sourceName)) {
    const g = compileFn('You gain life equal to 1 plus the greatest power among other creatures you control.', { sourceName });
    const q = compileFn('You may draw a card.', { sourceName });
    if (!ok(g) || g.effects[0]?.kind !== 'set-x' || !ok(q) || q.effects[0]?.kind !== 'condition') return null;
    return done([{ ...q.effects[0], skip: 2 }, g.effects[0], { kind: 'animate', bind: 'sourceId', power: 'X', toughness: null, addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }],
      [{ kind: 'yes-no', bind: q.effects[0].bind, label: `Have ${sourceName.split(',')[0]}'s base power become 1 plus the greatest power among your other creatures?` }]);
  }

  // --- Dimir Strandcatcher
  if (/^surveil x, where x is the number of opponents being attacked\.?$/i.test(s)) {
    const r = compileFn('Surveil X, where X is the number of creatures you control.', { sourceName });
    if (!ok(r) || r.effects[0]?.kind !== 'set-x' || r.effects[1]?.kind !== 'surveil' || r.requirements.length !== 1 || !r.requirements[0].xExpr) return null;
    const amount = { kind: 'b159B-opponents-attacked' };
    return done([{ ...r.effects[0], amount }, r.effects[1]], [{ ...r.requirements[0], xExpr: amount }]);
  }
  if ((m = s.match(/^if (two|three|four|five|\d+) or more cards were put into your graveyard from anywhere other than the battlefield this turn, (draw a card)\.?$/i))) {
    const n = { two: 2, three: 3, four: 4, five: 5 }[m[1].toLowerCase()] || Number(m[1]);
    const d = compileFn('Draw a card.', { sourceName });
    if (!ok(d) || d.effects.length !== 1) return null;
    return done([{ kind: 'condition', test: 'b159B-gy-not-from-battlefield', n, iv: true, skip: 1 }, d.effects[0]]);
  }

  // --- Tempt with Glory
  if (/^(?:tempting offer [—-] )?put a \+1\/\+1 counter on each creature you control\. each opponent may put a \+1\/\+1 counter on each creature they control\. for each opponent who does, put a \+1\/\+1 counter on each creature you control\.?$/i.test(s))
    return done([{ kind: 'counter-each', scope: 'you', filter: 'creature', counter: '+1/+1', amount: 1 }, { kind: 'b159B-tempt-counters', bind: 'temptB159B' }],
      [{ kind: 'b156C-each-opponent-yes-no', bind: 'temptB159B', label: 'Put a +1/+1 counter on each creature you control? (The caster then gets another one on each of theirs.)' }]);

  // --- Weird Harvest: the single-player search reading gives the filter (spec) and the X question; every player searches their own library
  if ((m = s.match(/^each player may search their library for up to x ([a-z]+) cards, reveal those cards, put them into their hand, then shuffle\.?$/i))) {
    const r = compileFn(`Search your library for up to X ${m[1]} cards, reveal those cards, put them into your hand, then shuffle.`, { sourceName });
    const e = r?.effects?.[0], q = (r?.requirements || []).find(x => x.kind === 'b110-search-many');
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'b110-search-many' || !q || q.spec?.dest !== 'hand' || q.spec?.oppChooses || q.spec?.basic || q.spec?.notNamed || q.spec?.distinct || q.spec?.tapped) return null;
    return done([{ kind: 'b159B-each-search', bind: 'eachSearchB159B', spec: q.spec }], r.requirements.map(x => x === q ? { kind: 'b159B-each-search', bind: 'eachSearchB159B', spec: q.spec } : x));
  }

  // --- Rakdos the Defiler: half the non-<Type> permanents, rounded up (the player picks which)
  if ((m = s.match(/^(?:sacrifice half the non-([a-z]+) permanents you control|(that player) sacrifices half the non-([a-z]+) permanents they control of their choice), rounded up\.?$/i))) {
    const word = m[1] || m[3], type = word[0].toUpperCase() + word.slice(1).toLowerCase();
    if (!CREATURE_TYPES.includes(type)) return null;
    const filter = `permanent|nonsub:${type}`, theirs = !!m[2];
    const xExpr = { kind: 'b159B-half-count', filter, ...(theirs ? { whoBind: 'eventPlayer' } : {}) };
    return done([{ kind: 'b159B-sacrifice-chosen', bind: 'halfB159B', filter, ...(theirs ? { playerBind: 'eventPlayer' } : {}) }],
      [{ kind: 'card-selection', bind: 'halfB159B', scope: 'you', ...(theirs ? { playerBind: 'eventPlayer' } : {}), filter, amount: 'X', xExpr, label: `half the non-${type} permanents ${theirs ? 'they control' : 'you control'}, rounded up (to sacrifice)` }]);
  }
  return null;
}

// ---- amounts ----
export function amountB159B(game, controllerId, amount, bindings = {}) {
  if (amount.kind === 'b159B-opponents-attacked') {
    // "the number of opponents being attacked": the distinct players (not you) the attackers of this attack declaration head at
    const ids = new Set();
    for (const a of bindings.eventAttacksB149C || []) if (a?.defenderId && a.defenderId !== controllerId) ids.add(a.defenderId);
    return [...ids].filter(id => (game.players || []).some(p => p.playerId === id && !p.eliminated)).length;
  }
  if (amount.kind === 'b159B-half-count') {
    // half (rounded up) of the battlefield cards a player controls that fit the filter
    const pid = amount.whoBind ? bindings[amount.whoBind] : controllerId;
    const p = (game.players || []).find(x => x.playerId === pid);
    const n = p ? (p.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, amount.filter)).length : 0;
    return Math.ceil(n / 2);
  }
  return 0;
}

// ---- conditions ----
export function conditionHoldsB159B(game, controllerId, effect) {
  if (effect.test === 'b159B-gy-not-from-battlefield') {
    const T = game.b114Tally?.turn === Number(game.turnNumber || 0) ? game.b114Tally : {};
    const n = (T.toGraveyard || []).filter(r => r.ownerId === controllerId && !r.token && r.from !== 'battlefield').length;
    return n >= Number(effect.n || 0);
  }
  return undefined;
}

/** "The next artifact creature spell …" grants carry every type they need: used by transactions.js (who uses the grant up) and casting.js (undaunted). */
export function grantFitsB159B(perm, typeLine) {
  const tl = String(typeLine || '');
  if (perm?.allTypes && !perm.allTypes.every(t => new RegExp(`\\b${t}\\b`, 'i').test(tl))) return false;
  return !perm?.types || new RegExp(`\\b(?:${perm.types})\\b`, 'i').test(tl);
}

/** "if you control a planeswalker, Cleric, Druid, …": a permanent of any of the listed card types / creature types (Mentor's Guidance). */
export function controlsB159B(game, player, list) {
  const words = String(list || '').split(/,\s*(?:or\s+)?|\s+or\s+/i).map(w => w.trim()).filter(Boolean);
  const types = words.map(w => (/^planeswalker$/i.test(w) ? 'Planeswalker' : (w[0].toUpperCase() + w.slice(1).toLowerCase())));
  if (!types.length || !types.every(t => t === 'Planeswalker' || CREATURE_TYPES.includes(t))) return false;
  return (player?.deck?.battlefield || []).some(c => { const tl = typeLineOf(game, c); return types.some(t => new RegExp(`\\b${t}\\b`).test(tl)); });
}

/** Opponents' count for an undaunted grant on this spell (casting.js). */
export function undauntedGrantsB159B(player, def, opponents) {
  const n = (player?.temporaryPermissions || []).filter(x => x?.kind === 'next-spell-keyword' && x.keyword === 'undaunted' && grantFitsB159B(x, def?.typeLine)).length;
  return n ? opponents : 0;
}

// ---- questions asked before resolving (effects-catalog.js passes unknown requirement kinds here) ----
export function gatherB159B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b159B-each-search') return false;
  const me = ctx?.player, order = game.players || [], at = Math.max(0, order.findIndex(p => p.playerId === me?.playerId));
  const out = {};
  for (let i = 0; i < order.length; i++) {
    const q = order[(at + i) % order.length];
    if (!q || q.eliminated) continue;
    const lib = q.deck?.remainingLibrary || [];
    const rows = lib.filter(c => manySearchFits(req.spec, util.defOf(game, c)));
    const cap = Math.min(manySearchMax(game, q.playerId, req.spec, bindings), rows.length);
    if (lib.length && ask(`${key}:${q.playerId}:may`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'confirm', title: `${ctx.sourceName} — ${q.displayName}`, prompt: `${ctx.sourceName}: search your library?`, yesLabel: 'Search', noLabel: 'Don\u2019t' }))) {
      const ids = cap > 0 ? [].concat(ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', private: true, title: `${ctx.sourceName} — search your library`,
        prompt: `Choose up to ${cap} ${req.spec.label}${cap === 1 ? '' : 's'} (you may choose fewer or none).`, options: rows.map(c => util.cardOption(game, c, q, util.defOf(game, c)?.typeLine || '')), min: 0, max: cap, searchable: true }))) : [];
      out[q.playerId] = { searched: true, ids };
    } else out[q.playerId] = { searched: false, ids: [] };
  }
  bindings[req.bind] = out;
  return true;
}

// ---- effects ----
export function applyB159B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b159B-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const nameOf = c => definitionFor(game, c)?.name || 'A card';

  if (k === 'b159B-damage-no-max-speed') {
    const hit = [];
    for (const p of game.players || []) if (!p.eliminated && Number(p.speed || 0) < 4) hit.push(p);
    for (const p of hit) {
      bindings.__b159Bp = p.playerId;
      applyFx([{ kind: 'damage', amount: effect.amount, bind: '__b159Bp', sourceName: effect.sourceName }]);
    }
    notes.push(hit.length ? `${hit.map(p => p.displayName).join(', ')} ${hit.length === 1 ? "doesn't" : "don't"} have max speed.` : 'Every player has max speed.');
    return true;
  }

  if (k === 'b159B-return-self-from-graveyard') {
    const id = effect.targetId || bindings.sourceId;
    const hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard, so it is not returned.'); bindings.__notDone = true; return true; }
    moveCard(game, id, 'hand', { controllerId: hit.card.ownerId || controllerId, onEvent: emit });
    bindings.lastMoved = [id];
    bindings.__notDone = false;
    notes.push(`${nameOf(hit.card)} returns to its owner's hand.`);
    return true;
  }

  if (k === 'b159B-attack-random-opponent') {
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    const opps = (game.players || []).filter(p => p.playerId !== controllerId && !p.eliminated);
    if (!src || src.zone !== 'battlefield' || !opps.length) { notes.push('There is no opponent to choose.'); return true; }
    const pick = opps[Math.floor(Math.random() * opps.length)];
    src.card.temporaryEffects = [...(src.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'must-attack', playerId: pick.playerId, expires: 'cleanup' }];
    bindings.chosenOpponentB159B = pick.playerId;
    notes.push(`${pick.displayName} is chosen at random: ${nameOf(src.card)} attacks that player this combat if able.`);
    return true;
  }

  if (k === 'b159B-another-of-each-kind') {
    const id = bindings[effect.bind];
    const pl = id ? (game.players || []).find(p => p.playerId === id) : null;
    if (pl) {
      const kinds = [];
      if (Number(pl.poison || 0) > 0) kinds.push('poison');
      for (const [name, n] of Object.entries(pl.counters || {})) if (typeof n === 'number' && n > 0 && !/ThisTurn$|^damageDealt$|^failedDraws$/.test(name) && !kinds.includes(name)) kinds.push(name);   // the same bookkeeping keys proliferate skips
      for (const name of kinds) {
        if (name === 'poison') pl.poison = Number(pl.poison || 0) + 1;
        else { pl.counters = pl.counters || {}; pl.counters[name] = Number(pl.counters[name] || 0) + 1; }
      }
      notes.push(kinds.length ? `${pl.displayName} gets another ${kinds.join(', ')} counter.` : `${pl.displayName} has no counters.`);
      return true;
    }
    const hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer there.'); return true; }
    const kinds = Object.entries(hit.card.counters || {}).filter(([, n]) => Number(n) > 0).map(([name]) => name);   // the kinds are fixed first
    for (const name of kinds) applyFx([{ kind: 'counter', bind: effect.bind, counter: name, amount: 1 }]);
    notes.push(kinds.length ? `${nameOf(hit.card)} gets another ${kinds.join(', ')} counter.` : `${nameOf(hit.card)} has no counters.`);
    return true;
  }

  if (k === 'b159B-tempt-counters') {
    // each opponent (in turn order) answered yes/no; every yes puts counters on their creatures and earns the caster another round
    const answers = bindings[effect.bind] || {};
    let n = 0;
    for (const p of game.players || []) {
      if (p.playerId === controllerId || p.eliminated || answers[p.playerId] !== 'yes') continue;
      applyEffects(game, p.playerId, [{ kind: 'counter-each', scope: 'you', filter: 'creature', counter: '+1/+1', amount: 1 }], { sourceId: bindings.sourceId || null, onEvent: bindings.onEvent });
      notes.push(`${p.displayName} accepts.`);
      n++;
    }
    for (let i = 0; i < n; i++) applyFx([{ kind: 'counter-each', scope: 'you', filter: 'creature', counter: '+1/+1', amount: 1 }]);
    if (!n) notes.push('No opponent accepted.');
    return true;
  }

  if (k === 'b159B-sacrifice-chosen') {
    // the permanents the player chose (before resolving); anything that is no longer theirs or no longer fits the filter is left alone
    const pid = effect.playerBind ? bindings[effect.playerBind] : controllerId;
    const p = (game.players || []).find(x => x.playerId === pid);
    const ids = [].concat(bindings[effect.bind] || []).filter(Boolean);
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!p || !hit || hit.zone !== 'battlefield' || hit.player?.playerId !== p.playerId || !cardMatchesFilter(game, hit.card, effect.filter)) continue;
      moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      notes.push(`${p.displayName} sacrifices ${nameOf(hit.card)}.`);
      n++;
    }
    if (!n) notes.push('Nothing is sacrificed.');
    return true;
  }

  if (k === 'b159B-each-search') {
    const answers = bindings[effect.bind] || {};
    const order = game.players || [], at = Math.max(0, order.findIndex(p => p.playerId === controllerId));
    for (let i = 0; i < order.length; i++) {
      const q = order[(at + i) % order.length], a = answers[q?.playerId];
      if (!q || q.eliminated || !a?.searched) continue;
      const lib = q.deck.remainingLibrary || [];
      const ids = (a.ids || []).filter(id => lib.some(c => c.instanceId === id));
      if (ids.length) {
        notes.push(`${q.displayName} reveals ${ids.map(id => nameOf(lib.find(c => c.instanceId === id))).join(', ')}.`);
        for (const id of ids) moveCard(game, id, 'hand', { controllerId: q.playerId, onEvent: emit });
      } else notes.push(`${q.displayName} finds no cards.`);
      for (let j = lib.length - 1; j > 0; j--) { const r = Math.floor(Math.random() * (j + 1)); [lib[j], lib[r]] = [lib[r], lib[j]]; }
      emit({ type: 'library-searched', playerId: q.playerId, controllerId: q.playerId });
    }
    return true;
  }

  if (k === 'b159B-next-spell-grant') {
    if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'next-spell-keyword', keyword: effect.keyword, types: effect.types || null, allTypes: effect.allTypes || null, expires: 'cleanup' }];
    notes.push(`The next ${effect.allTypes ? effect.allTypes.join(' ').toLowerCase() : String(effect.types).toLowerCase()} spell you cast this turn has ${effect.keyword}.`);
    return true;
  }
  return false;
}
