// Phase 14 batch 20 (agent A): wordings of the most popular by-hand cards.
//   - "If it's the second/third time, …" (Belladonna Took, Omnath, Vito, Victor, Saint Traft and Rem Karolus, Ashling): read as
//     "If this is the second/third time this ability has resolved this turn, …" (effects-b114.js counts those).
//   - "Prevent all damage that black and/or red sources would deal to creatures you control this turn." (Surge of Salvation)
//   - "Each opponent exiles cards from the top of their library until that player has exiled cards with total mana value 20 or greater." (Tasha's Hideous Laughter)
//   - "For each creature target player controls, create a token that's a copy of that creature." (Clone Legion)
//   - "They lose 1 life and you put a -1/-1 counter on up to one target creature they control." (Persistent Constrictor)
//   - "You may draw a card. If you do, discard a card unless this creature entered this turn." (Moon-Circuit Hacker)
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const alive = game => (game.players || []).filter(p => !p.eliminated);
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const CW = '(?:white|blue|black|red|green)';

/** Text rewrite done before anything else reads the text. */
export function rewriteB130A(text) {
  const s = String(text || '');
  // "Fathomless descent — All creatures get -X/-X …" (Terror Tide): the ability word is only a label here (the effect is unconditional)
  if (/^Fathomless descent — All creatures get -X\/-X until end of turn, where X is the number of permanent cards in your graveyard\.?$/i.test(s)) return s.replace(/^Fathomless descent — /i, '');
  // "Scry X, where X is …, then draw three cards." (Ugin's Insight): the ", then" cuts the where-clause off the scry; two sentences read it right
  { const m = s.match(/^Scry X, where X is ([^,.]+), then (draw (?:a|one|two|three|\d+) cards?)\.?$/i); if (m) return `Scry X, where X is ${m[1]}. ${m[2][0].toUpperCase()}${m[2].slice(1)}.`; }
  if (!/\bit'?s the (?:second|third|fourth|fifth) time\b/i.test(s) || !/\bthis is the first time this ability has resolved this turn\b/i.test(s) && !/\bthis is the (?:second|third|fourth|fifth) time this ability has resolved this turn\b/i.test(s)) return null;
  return s.replace(/\b(If) it'?s the (second|third|fourth|fifth) time,/g, '$1 this is the $2 time this ability has resolved this turn,');
}

export const QUICK_B130A = new RegExp(`^(?:prevent all damage that ${CW}(?: and/or ${CW})? sources would deal to creatures you control this turn|(?:each opponent|target opponent) exiles cards from the top of their library until that player has exiled cards with total mana value \\d+ or greater|for each creature target player controls, create a token that's a copy of that creature|target creature you control deals X damage to any other target and X damage to itself, where X is its power|it gets \\+X\\/\\+X until end of turn, where X is the difference between its power and toughness|[^.,]+? deals damage to that player equal to the number of creatures that player controls that didn't attack this turn|they lose (?:\\d+) life and you put an? -1/-1 counter on up to one target creature they control)\\.?$`, 'i');

export function compileB130A(c, reqCount = 0, sourceName = 'This card', compileText = null) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // ---- Surge of Salvation ----
  if ((m = t.match(new RegExp(`^prevent all damage that (${CW})(?: and/or (${CW}))? sources would deal to creatures you control this turn$`, 'i'))))
    return { effects: [{ kind: 'b130A-shield', colors: [m[1], m[2]].filter(Boolean).map(x => COLOR[x.toLowerCase()]) }], requirements: [] };
  // ---- Tasha's Hideous Laughter ----
  if ((m = t.match(/^(each opponent|target opponent) exiles cards from the top of their library until that player has exiled cards with total mana value (\d+) or greater$/i))) {
    if (/^each/i.test(m[1])) return { effects: [{ kind: 'b130A-exile-total', scope: 'opponents', total: Number(m[2]) }], requirements: [] };
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b130A-exile-total', scope: 'bound', total: Number(m[2]), whoBind: bind }], requirements: [{ kind: 'player', bind, scope: 'opponent', label: 'Target opponent' }] };
  }
  // ---- Clone Legion ----
  if (/^for each creature target player controls, create a token that's a copy of that creature$/i.test(t)) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b130A-copy-each', whoBind: bind }], requirements: [{ kind: 'player', bind, scope: 'player', label: 'Target player' }] };
  }
  // ---- Persistent Constrictor: "they" is the opponent whose upkeep it is ----
  if (compileText && (m = t.match(/^they lose (\d+) life and you put an? (-1\/-1) counter on up to one target creature they control$/i))) {
    const a = compileText(`That player loses ${m[1]} life.`, { sourceName }), b = compileText(`Put a ${m[2]} counter on up to one target creature that player controls.`, { sourceName });
    if (!a.supported || !b.supported || a.unsupported.length || b.unsupported.length || a.requirements.length || b.requirements.length !== 1) return null;
    const bind = `target${reqCount}`, old = b.requirements[0].bind;
    return { effects: [...a.effects, ...JSON.parse(JSON.stringify(b.effects).split(old).join(bind))], requirements: [{ ...b.requirements[0], bind }] };
  }
  // ---- Self-Destruct ----
  if (compileText && /^target creature you control deals X damage to any other target and X damage to itself, where X is its power$/i.test(t)) {
    const a = compileText('Target creature you control deals damage equal to its power to any other target.', { sourceName });
    if (!a.supported || a.unsupported.length || a.effects.length !== 1 || a.effects[0].kind !== 'damage-from-selected-creature' || a.requirements.length !== 2) return null;
    const e = a.effects[0], bind0 = `target${reqCount}`, bind1 = `target${reqCount + 1}`;
    const rq = a.requirements.map((r, k) => ({ ...r, bind: k ? bind1 : bind0, ...(r.excludeBind ? { excludeBind: bind0 } : {}) }));
    return { effects: [{ ...e, sourceBind: bind0, targetBind: bind1 }, { kind: 'damage-from-selected-creature', sourceBind: bind0, targetBind: bind0, amount: { kind: 'source-power' } }], requirements: rq };
  }
  // ---- Doran, Besieged by Time ----
  if (/^it gets \+X\/\+X until end of turn, where X is the difference between its power and toughness$/i.test(t))
    return { effects: [{ kind: 'set-x', amount: { kind: 'b130A-pt-diff', bind: 'eventCard' } }, { kind: 'pump', bind: 'eventCard', power: '+X', toughness: '+X', expires: 'cleanup' }], requirements: [] };
  // ---- Kratos, God of War ----
  if (/^(?:this creature|SELFNAME|[^,.]+) deals damage to that player equal to the number of creatures that player controls that didn't attack this turn$/i.test(t))
    return { effects: [{ kind: 'damage', amount: { kind: 'b130A-idle-creatures', bind: 'eventPlayer' }, bind: 'eventPlayer', sourceName }], requirements: [] };
  return null;
}

/** Sentences that need the clause after them. Returns { part, consumed } or null. */
export function compileSeqB130A(clauses, i, parts, sourceName = 'This card', compileText = null) {
  const clean = k => String(clauses[i + k] || '').replace(/\([^()]*\)/g, '').trim().replace(/\.$/, '');
  const c0 = clean(0), c1 = clean(1);
  let m;
  // ---- Moon-Circuit Hacker: "you may draw a card. If you do, discard a card unless this creature entered this turn" ----
  if (compileText && /^(?:you may )?draw a card$/i.test(c0) && /^If you do, discard a card unless (?:this creature|this permanent|SELFNAME) entered this turn$/i.test(c1)) {
    const r = compileText('You may draw a card. If you do, discard a card.', { sourceName });
    const fx = r.effects || [];
    if (!r.supported || r.unsupported.length || fx.length !== 3 || fx[0].kind !== 'condition' || fx[0].test !== 'chosen' || fx[0].skip !== 2 || fx[1].kind !== 'draw' || fx[2].kind !== 'discard') return null;
    return { part: { effects: [{ ...fx[0], skip: 3 }, fx[1], { kind: 'condition', test: 'b130A-not-entered', skip: 1 }, fx[2]], requirements: r.requirements, unsupported: [] }, consumed: 2 };
  }
  // ---- Oblation: "The owner of target nonland permanent shuffles it into their library, then draws two cards." (a ", then" would be cut before the single-clause readers) ----
  if ((m = c0.match(/^the owner of target (nonland )?permanent shuffles it into their library, then draws? (a|one|two|three|\d+) cards?$/i))) {
    const n = { a: 1, one: 1, two: 2, three: 3 }[m[2].toLowerCase()] ?? Number(m[2]);
    const bind = `target${parts.reduce((k, p) => k + (p.requirements || []).length, 0)}`;
    return { part: { effects: [{ kind: 'b130A-shuffle-draw', bind, amount: n }], requirements: [{ kind: 'target', bind, scope: `target ${m[1] ? 'nonland ' : ''}permanent`, label: `target ${m[1] ? 'nonland ' : ''}permanent` }], unsupported: [] }, consumed: 1 };
  }
  return null;
}

/** Conditions made here (parseCondition in effects.js calls this last). */
export function parseConditionB130A(text) {
  const t = String(text || '').trim().replace(/\.$/, '');
  // Abzan Beastmaster: "you control the creature with the greatest toughness or tied for the greatest toughness"
  if (/^you control the creature with the greatest toughness or tied for the greatest toughness$/i.test(t)) return { test: 'b130A-greatest-toughness' };
  return null;
}

export function conditionHoldsB130A(game, controllerId, effect, bindings = {}) {
  if (effect.test === 'b130A-greatest-toughness') {
    const all = alive(game).flatMap(p => (p.deck?.battlefield || []).filter(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''))).map(c => ({ c, p })));
    if (!all.length) return false;
    const tf = x => Number(effectiveToughness(x.c, definitionFor(game, x.c), game) || 0), top = Math.max(...all.map(tf));
    return all.some(x => tf(x) === top && x.p.playerId === controllerId);
  }
  if (effect.test !== 'b130A-not-entered') return undefined;
  const src = locateCardInGame(game, bindings.sourceId);
  return !(src && src.zone === 'battlefield' && src.card.enteredTurn === game.turnNumber);
}

export function amountB130A(game, controllerId, amount, bindings) {
  if (amount.kind === 'b130A-pt-diff') {   // "the difference between its power and toughness"
    const h = locateCardInGame(game, bindings[amount.bind]);
    if (!h) return 0;
    const d = definitionFor(game, h.card);
    return Math.abs(Number(effectivePower(h.card, d, game) || 0) - Number(effectiveToughness(h.card, d, game) || 0));
  }
  if (amount.kind === 'b130A-idle-creatures') {   // creatures that player controls that didn't attack this turn
    const p = alive(game).find(x => x.playerId === bindings[amount.bind]);
    return (p?.deck?.battlefield || []).filter(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '')) && c.attackedTurn !== game.turnNumber).length;
  }
  return 0;
}

export function applyB130A(game, controllerId, effect, bindings, notes, emit, run, runAs) {
  if (effect.kind === 'b130A-shield') {
    game.damagePrevention = game.damagePrevention || [];
    game.damagePrevention.push({ anyTarget: true, amount: 99999, expires: 'cleanup', b115B: { toCreaturesOf: controllerId }, b127A: { fromColors: effect.colors } });
    notes.push('Damage from those colors to your creatures is prevented this turn.');
    return true;
  }
  if (effect.kind === 'b130A-exile-total') {
    const who = effect.scope === 'opponents' ? alive(game).filter(p => p.playerId !== controllerId) : alive(game).filter(p => p.playerId === bindings[effect.whoBind]);
    for (const p of who) {
      const lib = p.deck?.remainingLibrary || [];
      const take = []; let sum = 0;
      for (const c of lib) { if (sum >= effect.total) break; take.push(c.instanceId); const d = definitionFor(game, c); sum += Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)); }
      for (const id of take) moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${p.displayName} exiles ${take.length} card${take.length === 1 ? '' : 's'} (total mana value ${sum}).`);
    }
    return true;
  }
  if (effect.kind === 'b130A-shuffle-draw') {
    const h = locateCardInGame(game, bindings[effect.bind]);
    if (!h || h.zone !== 'battlefield') { notes.push('That permanent is no longer on the battlefield.'); return true; }
    const ownerId = h.card.ownerId || h.player?.playerId || controllerId;
    run([{ kind: 'to-library', bind: effect.bind, position: 'shuffle', soft: true }]);
    runAs(ownerId, [{ kind: 'draw', scope: 'you', amount: effect.amount }], { ...bindings });
    return true;
  }
  if (effect.kind === 'b130A-copy-each') {
    const p = alive(game).find(x => x.playerId === bindings[effect.whoBind]);
    if (!p) { notes.push('That player is gone.'); return true; }
    const ids = (p.deck?.battlefield || []).filter(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''))).map(c => c.instanceId);
    for (const id of ids) run([{ kind: 'copy-token', targetId: id }]);
    return true;
  }
  return false;
}
