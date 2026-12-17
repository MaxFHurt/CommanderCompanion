// Phase 14 batch 19 (agent B): popular by-hand cards, in EDHREC order.
//   - Arcane Lighthouse: "... creatures your opponents control lose hexproof and shroud and can't have hexproof or shroud" (read as the
//     older "lose hexproof and shroud": creatures that enter later this turn are not covered).
//   - Blood Money: "For each nontoken creature destroyed this way, you create a tapped Treasure token." (rewritten to the counted form).
//   - Taunt from the Rampart: "Goad all creatures your opponents control. Until your next turn, those creatures can't block."
//   - Stitch Together: "Return target creature card from your graveyard to your hand. Threshold - Return that card from your graveyard to
//     the battlefield instead if there are seven or more cards in your graveyard."
//   - Twenty-Toed Toad: "you win the game if there are twenty or more counters on it or you have twenty or more cards in hand."
import { compileEffectText, locateCardInGame, cardMatchesFilter, applyEffects, parseCondition, definitionFor, moveCard, makeTokenB116B } from './effects.js';

const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20 };
const nw = s => (/^\d+$/.test(s) ? Number(s) : NUMW[String(s).toLowerCase()] ?? null);

/** Whole-text reader, called first in compileEffectText. Returns a compiled result, or null. */
export function wholeB129B(text) {
  let s = String(text || '');
  if (!/can'?t block|Threshold|you win the game|it'?s not a token|no counters|spell mastery|reveal the top X|put target creature card from a graveyard|put that card|up to one target player puts|^if an opponent controls/i.test(s)) return null;
  const strip = s.replace(/\s*\([^()]*\)/g, '').trim();
  let m;
  // Taunt from the Rampart
  if (/^goad all creatures your opponents control\.\s*until your next turn, those creatures can'?t block\.?$/i.test(strip))
    return { effects: [{ kind: 'goad-each', scope: 'opponents' }, { kind: 'b129B-cant-block-next' }], requirements: [], unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
  // Stitch Together
  if ((m = strip.match(/^(return target creature card from your graveyard to your hand\.)\s*(?:threshold\s*[—-]\s*)?return that card from your graveyard to the battlefield instead if there are (\w+) or more cards in your graveyard\.?$/i)) && nw(m[2])) {
    const a = compileEffectText(m[1], { sourceName: 'x' }), b = compileEffectText('Return target creature card from your graveyard to the battlefield.', { sourceName: 'x' });
    if (a.supported && b.supported && a.effects.length === 1 && b.effects.length === 1 && a.requirements.length === 1 && b.requirements.length === 1 && a.effects[0].bind === b.effects[0].bind) {
      const test = { test: 'graveyard-count', min: nw(m[2]) };
      return { effects: [{ kind: 'condition', ...test, negate: true, skip: 1 }, a.effects[0], { kind: 'condition', ...test, skip: 1 }, b.effects[0]], requirements: a.requirements, unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
    }
    return null;
  }
  // Animist's Awakening: the lands the dig put onto the battlefield are untapped if spell mastery holds
  if ((m = strip.match(/^(reveal the top X cards of your library\. put all land cards from among them onto the battlefield tapped and the rest on the bottom of your library in a random order\.)\s*(?:spell mastery\s*[—-]\s*)?if (there are two or more instant and\/or sorcery cards in your graveyard), untap those lands\.?$/i))) {
    const dig = compileEffectText(m[1], { sourceName: 'x' }), cond = parseCondition(m[2]);
    if (dig.supported && cond && dig.effects.length === 1 && dig.effects[0].kind === 'dig')
      return { effects: [dig.effects[0], { kind: 'condition', ...cond, skip: 1 }, { kind: 'b129B-untap-dug' }], requirements: dig.requirements, unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
    return null;
  }
  // Portal to Phyrexia: the returned creature is also a Phyrexian
  if ((m = strip.match(/^(put target creature card from a graveyard onto the battlefield under your control\.)\s*it'?s a (Phyrexian) in addition to its other types\.?$/i))) {
    const ret = compileEffectText(m[1], { sourceName: 'x' });
    if (ret.supported && ret.effects.length === 1 && ret.effects[0].kind === 'return-from-graveyard' && ret.effects[0].to === 'battlefield')
      return { effects: [ret.effects[0], { kind: 'animate', bind: '__lastMade', power: null, toughness: null, addTypes: [], subtypes: ['Phyrexian'], keywords: [], colors: null, expires: null, typeOnly: true, subtypeOnly: true }], requirements: ret.requirements, unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
    return null;
  }
  // Vaultborn Tyrant (dies trigger; "it" is the creature that died, a token leaves nothing to copy)
  if (/^if it'?s not a token, create a token that'?s a copy of it, except it'?s an artifact in addition to its other types\.?$/i.test(strip))
    return { effects: [{ kind: 'b129B-copy-dead', addType: 'Artifact' }], requirements: [], unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
  // Unstoppable Slasher (last-known counters of the creature that died)
  if (/^if it had no counters on it, return it to the battlefield tapped under its owner'?s control with two stun counters on it\.?$/i.test(strip))
    return { effects: [{ kind: 'b129B-return-self-stun' }], requirements: [], unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
  // It That Betrays, Tergrid: the card an opponent sacrificed or discarded, now in a graveyard
  if (/^(?:you may )?put that card (?:from a graveyard )?onto the battlefield under your control\.?$/i.test(strip))
    return { effects: [{ kind: 'b129B-take-event-card' }], requirements: [], unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
  // Endurance
  if (/^up to one target player puts all the cards from their graveyard on the bottom of their library in a random order\.?$/i.test(strip))
    return { effects: [{ kind: 'b129B-gy-bottom', playerBind: 'player0' }], requirements: [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }], unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
  // Defense of the Heart: "If <condition>, sacrifice this enchantment, search ..." (the condition covers both halves)
  if ((m = strip.match(/^if (an opponent controls .+?), sacrifice (this \w+), (search your library .+)$/i))) {
    const cond = parseCondition(m[1]), rest = compileEffectText(m[3].charAt(0).toUpperCase() + m[3].slice(1), { sourceName: 'x' });
    if (cond && rest.supported && !rest.unsupported.length) {
      const body = [{ kind: 'sacrifice', bind: 'sourceId' }, ...rest.effects];
      return { effects: [{ kind: 'condition', ...cond, skip: body.length }, ...body], requirements: rest.requirements, unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
    }
    return null;
  }
  if ((m = strip.match(/^you win the game if there are (\w+) or more counters on it or you have (\w+) or more cards in hand\.?$/i)) && nw(m[1]) && nw(m[2]))
    return { effects: [{ kind: 'b129B-win-if', counters: nw(m[1]), hand: nw(m[2]) }], requirements: [], unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
  return null;
}

/** Text-to-text rewrite used by compileEffectText before anything else (returns the new text, or null). */
export function rewriteB129B(text) {
  const s = String(text || '');
  if (!/hexproof|this way/i.test(s)) return null;
  let t = s.replace(/(lose hexproof and shroud) and can'?t have hexproof or shroud/i, '$1');
  t = t.replace(/(^|[.!]\s+)For each ((?:non\w+ )?[a-z]+) (destroyed|exiled|sacrificed) this way, (?:you )?create (?:a|an|one) (tapped )?(Treasure|Food|Clue|Blood) token\./g,
    (_, pre, what, verb, tapped, tok) => `${pre}Create a number of ${tapped ? 'tapped ' : ''}${tok} tokens equal to the number of ${what}${/s$/.test(what) ? '' : 's'} ${verb} this way.`);
  return t !== s ? t : null;
}

export function parseConditionB129B(t) {
  // Thickest in the Thicket, Triumph of Ferocity, Summon: Fenrir: some creature with the greatest power is mine (the b114 test counts ties)
  if (/^you control the creature with the greatest power or tied for the greatest power\.?$/i.test(String(t || '').trim())) return { test: 'b114-greatest-power', each: false, iv: true };
  const m = String(t || '').trim().replace(/\.$/, '').match(/^an opponent controls (\w+) or more (creatures|artifacts|enchantments|lands|planeswalkers)$/i);
  const n = m && nw(m[1]);
  return n ? { test: 'b129B-opp-n', n, filter: m[2].toLowerCase().replace(/s$/, '') } : null;
}
export function conditionHoldsB129B(game, controllerId, effect) {
  if (effect.test !== 'b129B-opp-n') return undefined;
  return (game.players || []).some(p => !p.eliminated && p.playerId !== controllerId && (p.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, effect.filter)).length >= effect.n);
}

export function applyB129B(game, controllerId, effect, bindings, notes, emit) {
  switch (effect.kind) {
    case 'b129B-cant-block-next': {
      let n = 0;
      for (const p of game.players || []) {
        if (p.eliminated || p.playerId === controllerId) continue;
        for (const c of p.deck?.battlefield || []) {
          if (!cardMatchesFilter(game, c, 'creature') || (c.controllerId || p.playerId) === controllerId) continue;
          c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-block', expires: `turn-start:${controllerId}` }]; n++;
        }
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} can't block until your next turn.`);
      return true;
    }
    case 'b129B-copy-dead': {
      const hit = locateCardInGame(game, bindings.eventCard || bindings.sourceId);
      if (!hit || hit.card.token) { notes.push('There is no card to copy.'); bindings.__notDone = true; return true; }
      const d = definitionFor(game, hit.card), controller = (game.players || []).find(p => p.playerId === controllerId);
      const tl = effect.addType && !new RegExp(`\\b${effect.addType}\\b`).test(String(d?.typeLine || '').split('—')[0]) ? String(d?.typeLine || '').replace(/^((?:Legendary |Basic |Snow )*)/, `$1${effect.addType} `) : d?.typeLine;
      const token = makeTokenB116B(game, controller, { name: d?.name || 'Copy', typeLine: `Token ${String(tl || '').replace(/^Token /, '')}`, oracleText: d?.oracleText || '', power: d?.power, toughness: d?.toughness, keywords: d?.keywords || [], colors: d?.colors || [] }, 0);
      controller.deck.battlefield.push(token);
      bindings.lastCreated = [...(bindings.lastCreated || []), token.instanceId];
      emit({ type: 'token-created', sourceId: token.instanceId, definitionId: token.definitionId, controllerId });
      emit({ type: 'enters-battlefield', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, typeLine: definitionFor(game, token)?.typeLine || '', token: true });
      notes.push(`${controller.displayName} creates a token copy of ${d?.name || 'it'}.`);
      bindings.__notDone = false;
      return true;
    }
    case 'b129B-return-self-stun': {
      const id = bindings.eventCard || bindings.sourceId, last = bindings.eventLast;
      if (!last) { notes.push('The creature\u2019s last-known counters are not available.'); return true; }
      if (Object.values(last.counters || {}).some(v => Number(v) > 0)) { notes.push('It had counters on it, so it does not return.'); return true; }
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard, so it does not return.'); return true; }
      const moved = moveCard(game, hit.card.instanceId, 'battlefield', { controllerId: hit.card.ownerId, onEvent: emit });
      moved.card.tapped = true;
      moved.card.counters = { ...(moved.card.counters || {}), stun: Number(moved.card.counters?.stun || 0) + 2 };
      notes.push(`${definitionFor(game, moved.card)?.name || 'It'} returns to the battlefield tapped with two stun counters.`);
      return true;
    }
    case 'b129B-take-event-card': {
      const id = bindings.eventCard;
      const hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'graveyard') { notes.push('That card is not in a graveyard.'); bindings.__notDone = true; return true; }
      moveCard(game, hit.card.instanceId, 'battlefield', { controllerId, onEvent: emit });
      notes.push(`${definitionFor(game, hit.card)?.name || 'The card'} enters the battlefield under your control.`);
      bindings.__notDone = false;
      return true;
    }
    case 'b129B-gy-bottom': {
      const pid = bindings[effect.playerBind] || null;
      const p = (game.players || []).find(q => q.playerId === pid);
      if (!p) { notes.push('No player was chosen.'); return true; }
      const ids = (p.deck?.graveyard || []).map(c => c.instanceId);
      for (let j = ids.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [ids[j], ids[k]] = [ids[k], ids[j]]; }
      for (const id of ids) moveCard(game, id, 'library', { position: 'bottom', onEvent: emit });
      notes.push(`${p.displayName} puts ${ids.length} card${ids.length === 1 ? '' : 's'} from their graveyard on the bottom of their library.`);
      return true;
    }
    case 'b129B-untap-dug': {
      let n = 0;
      for (const id of bindings.digMoved || []) { const hit = locateCardInGame(game, id); if (hit?.zone === 'battlefield' && hit.card.tapped) { hit.card.tapped = false; n++; } }
      notes.push(`${n} land${n === 1 ? '' : 's'} untapped.`);
      return true;
    }
    case 'b129B-win-if': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const hit = locateCardInGame(game, bindings.sourceId);
      const counters = hit?.zone === 'battlefield' ? Object.values(hit.card.counters || {}).reduce((a, v) => a + Math.max(0, Number(v) || 0), 0) : 0;
      if (counters >= effect.counters || (me?.deck?.hand || []).length >= effect.hand) return applyEffects(game, controllerId, [{ kind: 'game-result', win: true }], bindings), notes.push('You win the game.'), true;
      notes.push('The condition is not met.');
      return true;
    }
  }
  return false;
}
