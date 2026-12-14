// Phase 14 batch 15 (B): readers for single wordings the long-tail audit still left by hand. All effect kinds are named b125B-….
//   - "Untap all Forests and all green creatures." (Patron of the Orochi), "Untap all Forests." (Llanowar Druid): every player's, not only yours.
//   - "Exchange your graveyard and library." (Morality Shift), "Exchange your hand and graveyard." (Harness Infinity).
//   - "All lands you control phase out." (Taniwha): the ordinary phase-out on the lands you control now.
//   - "This creature gets +X/+0 until end of turn, where X is its toughness." (Armored Armadillo): its stat as it resolves.
//   - "Its controller creates a 1/1 green Snake creature token." (Seed the Land): the controller of the permanent the event is about.
//   - "That spell's controller loses 5 life." (Forsaken Wastes): whoever targeted it.
//   - "Each creature your opponents control blocks this turn if able." (Predatory Rampage): the creatures they control as it resolves.
//   - "Then exile that player's graveyard." after a targeted player instruction (Go Blank).
//   - "Return X cards at random from your graveyard to your hand." (Reap the Past): X as cast.
//   - "You may return a creature card from your graveyard to your hand / a land card … to the battlefield tapped": min 0, the milled cards
//     of an earlier "Mill N cards" are choices too (effects.js plusMill).
//   - "Attach target Equipment you control to this creature." (Kazuul's Toll Collector).
//   - "Remove all gold counters from all creatures." (Aurification).
import { cardMatchesFilter, setTapped, definitionFor, locateCardInGame, moveCard, resolveAmount, applyEffects, numberFromText } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { parseSetB120B } from './effects-b120B.js';

export const QUICK_B125B = /^(?:untap all .+|exchange your (?:graveyard and library|hand and graveyard)|all .+ you control phase out|its controller creates |(?:that creature'?s|that permanent'?s) controller creates |that spell'?s controller loses |each creature your opponents control blocks this turn if able|return x cards at random from your graveyard to your hand|attach target equipment you control to |remove all [a-z]+ counters from all )/i;

const alive = game => (game.players || []).filter(p => !p.eliminated);
const TYPES_OK = /^(?:land|creature|artifact|(?:land|creature|artifact)(?:(?:,| or|, or) (?:land|creature|artifact))+)$/i;

export function compileB125B(c, reqCount = 0, sourceName = 'This card', compile) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // ---- untap all <set> [and all <set>]: every player's permanents (no "you control") ----
  if ((m = t.match(/^untap all (.+)$/i))) {
    const filters = [];
    for (const part of m[1].split(/ and all /i)) {
      const set = parseSetB120B(part);
      if (!set || set.other || set.scope !== 'all') return null;
      filters.push(set.filter);
    }
    return { effects: [{ kind: 'b125B-untap-all', filters }], requirements: [] };
  }
  // ---- exchange graveyard/library, hand/graveyard ----
  if ((m = t.match(/^exchange your (graveyard and library|hand and graveyard)$/i)))
    return { effects: [{ kind: 'b125B-exchange', zones: /^graveyard/i.test(m[1]) ? ['graveyard', 'library'] : ['hand', 'graveyard'] }], requirements: [] };
  // ---- all lands you control phase out ----
  if ((m = t.match(/^all (.+?) you control phase out$/i))) {
    const set = parseSetB120B(`${m[1]} you control`);
    if (!set || set.other || set.scope !== 'you') return null;
    return { effects: [{ kind: 'b125B-phase-out-set', filter: set.filter }], requirements: [] };
  }
  // ---- "its controller creates <token>" / "that spell's controller loses N life": the event's controller / whoever targeted ----
  // (a sentence after a target ("Destroy target permanent. Its controller creates …") is read elsewhere; with a target earlier it stays by hand)
  if (reqCount === 0 && compile && (m = t.match(/^(?:its|that creature'?s|that permanent'?s) controller (creates .+)$/i))) {
    const r = compile(`That player ${m[1]}.`, { sourceName });
    if (r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 1 && r.effects[0].kind === 'create-token' && r.effects[0].forPlayerBind === 'eventPlayer')
      return { effects: [{ ...r.effects[0], forPlayerBind: 'eventController' }], requirements: [] };
    return null;
  }
  if (reqCount === 0 && compile && (m = t.match(/^that spell'?s controller (loses (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) life)$/i))) {
    const r = compile(`That player ${m[1]}.`, { sourceName });
    if (r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 1 && r.effects[0].kind === 'life' && r.effects[0].forPlayerBind === 'eventPlayer')
      return { effects: [r.effects[0]], requirements: [] };
    return null;
  }
  // ---- each creature your opponents control blocks this turn if able ----
  if (/^each creature your opponents control blocks this turn if able$/i.test(t)) return { effects: [{ kind: 'b125B-must-block-opps' }], requirements: [] };
  // ---- Reap the Past ----
  if (/^return x cards at random from your graveyard to your hand$/i.test(t)) return { effects: [{ kind: 'b125B-random-return-x', amount: 'X' }], requirements: [] };
  // ---- Attach target Equipment you control to this creature ----
  if ((m = t.match(/^attach target equipment you control to (this creature|SELF)$/i))) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'attach', equipmentBind: bind, creatureBind: 'sourceId' }], requirements: [{ kind: 'target', bind, scope: 'target equipment you control', label: 'Equipment you control' }] };
  }
  // ---- Remove all gold counters from all creatures ----
  if ((m = t.match(/^remove all ([a-z]+) counters from all (creatures|lands|permanents)$/i)))
    return { effects: [{ kind: 'b125B-remove-counters-all', counter: m[1].toLowerCase(), filter: m[2].toLowerCase().replace(/s$/, '') }], requirements: [] };
  return null;
}

/** Sentences that need the one before them: Go Blank ("Target player discards two cards. Then exile that player's graveyard."),
 *  Armored Armadillo ("This creature gets +X/+0 until end of turn, where X is its toughness."). Returns { part, consumed } or null. */
export function compileSeqB125B(clauses, i, parts = [], sourceName = 'This card') {
  const a = String(clauses[i] || '').trim().replace(/\.$/, '');
  let m;
  if (/^(?:then )?exile that player'?s graveyard$/i.test(a) && parts.length) {
    const prev = parts[parts.length - 1];
    const players = (prev.requirements || []).filter(r => r.kind === 'player' && r.scope === 'player');
    if (players.length === 1 && !(prev.unsupported || []).length && (prev.effects || []).some(e => e.bind === players[0].bind))
      return { part: { effects: [{ kind: 'b125B-exile-graveyard', playerBind: players[0].bind }], requirements: [], unsupported: [] }, consumed: 1 };
  }
  // "you may return a <type> card from your graveyard to your hand | the battlefield tapped" after "Mill N cards" (Teval, Eccentric Farmer, Experimental Overload):
  // the milled cards are choices too (effects.js plusMill). Only a plain mill (or a token made) may come before it: a surveil, manifest dread or
  // discard also puts cards into the graveyard, and the choice (made before the spell resolves) would not offer them: those stay by hand.
  if ((m = a.match(/^(?:then )?you may return an? ([a-z ,]+?) card from your graveyard to (your hand|the battlefield tapped)$/i))) {
    const toHand = /hand/i.test(m[2]), words = m[1].trim();
    const okPrev = parts.every(p => !(p.unsupported || []).length && (p.effects || []).every(e => (e.kind === 'mill' && (e.scope || 'you') === 'you' && typeof e.amount === 'number' && !e.bind) || e.kind === 'create-token' || e.kind === 'set-x' || e.kind === 'b122B-token'));
    if (okPrev && (toHand || TYPES_OK.test(words)) && /^[a-z]+(?:(?:,| or|, or) [a-z]+)*$/i.test(words)) {
      const bind = `graveMultiB125B${parts.reduce((n, p) => n + (p.requirements || []).length, 0)}`;
      return { part: { effects: [{ kind: toHand ? 'graveyard-to-hand-many' : 'graveyard-to-battlefield-many', bind, ...(toHand ? {} : { tapped: true }) }],
        requirements: [{ kind: 'graveyard-multi', bind, filter: words, max: 1, min: 0, label: `a ${words} card in your graveyard (or none)` }], unsupported: [] }, consumed: 1 };
    }
  }
  const self = String(sourceName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if ((m = a.match(new RegExp(`^(?:this creature|SELF${self ? `|${self}` : ''}) gets \\+(X|0)\\/\\+(X|0) until end of turn, where X is its (power|toughness)$`, 'i'))) && !(m[1] === '0' && m[2] === '0'))
    return { part: { effects: [{ kind: 'b125B-self-stat-pump', stat: m[3].toLowerCase(), power: m[1].toUpperCase() === 'X', toughness: m[2].toUpperCase() === 'X' }], requirements: [], unsupported: [] }, consumed: 1 };
  return null;
}

/** "Mill three cards, then you may return a land card from your graveyard to your hand." is two sentences ("… cards. Then you may return …") so the second can see the first. */
export function rewriteB125B(text) {
  return String(text || '').replace(/, then (you may return an? [a-z ,]+? card from your graveyard to (?:your hand|the battlefield tapped)\.)/gi, '. Then $1');
}

export function applyB125B(game, controllerId, effect, bindings, notes, emit = () => {}) {
  switch (effect.kind) {
    case 'b125B-untap-all': {
      let n = 0;
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) if (c.tapped && effect.filters.some(f => cardMatchesFilter(game, c, f)) && setTapped(c, false)) n++;
      notes.push(`${n} permanent${n === 1 ? '' : 's'} untap.`);
      return true;
    }
    case 'b125B-exchange': {
      const p = game.players.find(x => x.playerId === controllerId);
      if (!p) return true;
      const [za, zb] = effect.zones;
      const arr = z => (z === 'hand' ? p.deck.hand : z === 'graveyard' ? p.deck.graveyard : p.deck.remainingLibrary);
      const A = arr(za).map(c => c.instanceId), B = arr(zb).map(c => c.instanceId);
      for (const id of A) moveCard(game, id, zb, { position: 'top', onEvent: emit });
      for (const id of B) moveCard(game, id, za, { position: 'top', onEvent: emit });
      notes.push(`${p.displayName} exchanges their ${za} (${A.length} cards) and ${zb} (${B.length} cards).`);
      return true;
    }
    case 'b125B-phase-out-set': {
      const ids = [];
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) if ((c.controllerId || p.playerId) === controllerId && cardMatchesFilter(game, c, effect.filter)) ids.push(c.instanceId);
      if (ids.length) notes.push(...applyEffects(game, controllerId, [{ kind: 'phase-out', bind: 'b125BIds' }], { ...bindings, b125BIds: ids }));
      else notes.push('Nothing phases out.');
      return true;
    }
    case 'b125B-self-stat-pump': {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
      const d = definitionFor(game, hit.card);
      const v = Math.max(0, Number(effect.stat === 'power' ? effectivePower(hit.card, d, game) : effectiveToughness(hit.card, d, game)) || 0);
      const pw = effect.power ? v : 0, th = effect.toughness ? v : 0;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'pt', power: pw, toughness: th, expires: 'cleanup' }];
      notes.push(`${d?.name || 'It'} gets +${pw}/+${th} until end of turn.`);
      return true;
    }
    case 'b125B-must-block-opps': {
      let n = 0;
      for (const p of alive(game)) if (p.playerId !== controllerId) for (const c of p.deck?.battlefield || []) {
        if (!cardMatchesFilter(game, c, 'creature') || (c.controllerId || p.playerId) === controllerId) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'must-block-any', expires: 'cleanup' }]; n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} must block this turn if able.`);
      return true;
    }
    case 'b125B-exile-graveyard': {
      const p = game.players.find(x => x.playerId === bindings[effect.playerBind]);
      if (!p) { notes.push('No player to exile a graveyard from.'); return true; }
      const ids = (p.deck.graveyard || []).map(c => c.instanceId);
      for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${ids.length} card${ids.length === 1 ? '' : 's'} from ${p.displayName}'s graveyard exiled.`);
      return true;
    }
    case 'b125B-random-return-x': {
      const p = game.players.find(x => x.playerId === controllerId);
      const n = Math.max(0, Math.floor(Number(resolveAmount(game, controllerId, 'X', bindings)) || 0));
      const pool = [...(p?.deck?.graveyard || [])].filter(c => c.instanceId !== bindings.sourceId);
      const picked = [];
      while (picked.length < n && pool.length) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      for (const c of picked) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
      notes.push(picked.length ? `${picked.map(c => definitionFor(game, c)?.name || 'A card').join(', ')} return${picked.length === 1 ? 's' : ''} at random to your hand.` : 'No card in the graveyard to return.');
      return true;
    }
    case 'b125B-remove-counters-all': {
      let n = 0;
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) {
        if (!cardMatchesFilter(game, c, effect.filter) || !Number(c.counters?.[effect.counter] || 0)) continue;
        delete c.counters[effect.counter]; n++;
      }
      notes.push(`${n} permanent${n === 1 ? '' : 's'} lose${n === 1 ? 's' : ''} their ${effect.counter} counters.`);
      return true;
    }
    default: return false;
  }
}
