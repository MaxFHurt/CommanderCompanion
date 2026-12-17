// Phase 14 batch 23 (agent B): popular by-hand cards, in EDHREC order. All code here; effects.js has only hook lines.
//  - Magnetic Theft: "Attach target Equipment to target creature." (any Equipment, any creature)
//  - Ajani Unrelenting: "SELF deals N damage to each creature except for tokens you control." (nontoken creatures, then opponents' tokens)
//  - Furnace Reins: 'Until end of turn, it gains haste and "…"' after a target (the creature the spell already targeted)
//  - Voracious Fell Beast: "Each opponent sacrifices a creature. Create a Food token for each creature sacrificed this way."
//  - Release to Memory: "Exile target opponent's graveyard. For each creature card exiled this way, create a 1/1 … token."
//  - Benefactor's Draught: "Until end of turn, whenever a creature an opponent controls blocks, draw a card." (b128C watcher)
//  - Shredder's Technique: "Destroy target creature or enchantment. If an enchantment was destroyed this way, you lose 2 life."
//  - Sapling of Colfenor: "Reveal the top card. If it's a creature card, you gain life equal to its toughness, lose life equal to its power, then put it into your hand."
//  - Pitiless Carnage: "Sacrifice any number of permanents you control, then draw that many cards."
//  - Irencrag Feat: "You can cast only one more spell this turn."
import { locateCardInGame, definitionFor, moveCard, cardMatchesFilter, conditionHolds } from './effects.js';
import { parseCountB114, countLogB114 } from './effects-b114.js';
import { compileSeqB128C } from './effects-b128C.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const plain = (effects, requirements = []) => ({ effects, requirements, unsupported: [] });
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const SELFREF = (sourceName) => { const n = String(sourceName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), short = String(sourceName || '').split(/[,—]/)[0].trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return `(?:this [a-z]+|${n}${short && short !== n ? `|${short}` : ''})`; };
const lastTargetReq = parts => [...(parts || [])].reverse().flatMap(p => [...(p.requirements || [])].reverse()).find(r => r.kind === 'target');
const isSelfName = (w, sourceName) => { const n = String(sourceName || '').trim(), short = n.split(',')[0].trim(); return !!w && (w === n || (!!short && w === short && short.length >= 4)); };
const reqTotal = parts => (parts || []).reduce((n, p) => n + (p.requirements || []).length, 0);

export const QUICK_B133B = /^(?:attach target equipment to target creature\.?$|.+? deals \d+ damage to each creature except for tokens you control\.?$|sacrifice any number of [a-z]+ you control\.?$|add (?:two|three|four|five|six|seven|eight|nine|ten) \{[WUBRGC]\}\.?$|exile target opponent'?s graveyard\.?$|you can cast only one more spell this turn\.?$|(?:then )?put (?:a|an|one|two|three|\d+) \+1\/\+1 counters? on .+ for each |if .+ entered this turn, (?:it|he|she) phases out\.?$)/i;

/** One sentence. compileFn(text, opts) is compileEffectText. */
export function compileB133B(c, reqCount = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  // Magnetic Theft
  if (/^attach target equipment to target creature$/i.test(t)) {
    const e = `target${reqCount}`, k = `target${reqCount + 1}`;
    return plain([{ kind: 'attach', equipmentBind: e, creatureBind: k }], [{ kind: 'target', bind: e, scope: 'target equipment', label: 'Equipment' }, { kind: 'target', bind: k, scope: 'target creature', label: 'Creature', excludeBind: e }]);
  }
  // Ajani Unrelenting: everything but your own tokens
  if (compileFn && (m = t.match(/^(.+?) deals (\d+) damage to each creature except for tokens you control$/i)) && new RegExp(`^${SELFREF(sourceName)}$`, 'i').test(m[1])) {
    const a = compileFn(`${m[1]} deals ${m[2]} damage to each nontoken creature.`, { sourceName }), b = compileFn(`${m[1]} deals ${m[2]} damage to each token creature your opponents control.`, { sourceName });
    if (!ok(a) || !ok(b) || a.requirements.length || b.requirements.length || a.effects.length !== 1 || b.effects.length !== 1) return null;
    const A = a.effects[0], B = b.effects[0];
    if (A.kind !== 'b122B-damage-each' || A.filter !== 'creature|nontoken' || A.scope !== 'all' || A.players || A.other) return null;
    if (B.kind !== 'b122B-damage-each' || B.filter !== 'creature|token' || B.scope !== 'opponents' || B.players || B.other) return null;
    return plain([A, B]);
  }
  // Pitiless Carnage: any number (the player picks, possibly none); "that many" after it counts what was sacrificed
  if ((m = t.match(/^sacrifice any number of (permanents|creatures|artifacts|enchantments|lands) you control$/i))) {
    const bind = `sacAny${reqCount}`, filter = m[1].toLowerCase().replace(/s$/, '');
    return plain([{ kind: 'b133B-sacrifice-any', bind, filter }], [{ kind: 'card-selection', bind, scope: 'you', filter, amount: 99, upTo: true, label: `Choose any number of ${m[1].toLowerCase()} to sacrifice` }]);
  }
  // Irencrag Feat: "Add seven {R}."
  if ((m = t.match(/^add (two|three|four|five|six|seven|eight|nine|ten) (\{[WUBRGC]\})$/i)) && compileFn) {
    const n = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }[m[1].toLowerCase()];
    const r = compileFn(`Add ${m[2].repeat(n)}.`, { sourceName });
    return ok(r) && !r.requirements.length && r.effects.length === 1 && r.effects[0].kind === 'add-mana' && r.effects[0].amount === n ? plain(r.effects) : null;
  }
  // General Leo Cristophe, Grizzlegom, Brawn, Asmira: "Put a +1/+1 counter on NAME for each …" (the card's own name, or the part of it before the comma)
  if (compileFn && (m = t.match(/^(?:then )?put (a|an|one|two|three|\d+) (\+1\/\+1) counters? on (.+?) for each (.+)$/i)) && isSelfName(m[3], sourceName)) {
    const r = compileFn(`Put ${m[1]} ${m[2]} ${/^(a|an|one)$/i.test(m[1]) ? 'counter' : 'counters'} on this creature for each ${m[4]}.`, { sourceName });
    return ok(r) && !r.requirements.length && r.effects.length && r.effects.filter(e => e.kind === 'counter').every(e => e.bind === 'sourceId') && r.effects.some(e => e.kind === 'counter') ? plain(r.effects) : null;
  }
  // Kaito Shizuki: "If Kaito Shizuki entered this turn, he phases out." (this permanent, at its controller's end step)
  if ((m = t.match(/^if (.+?) entered this turn, (?:it|he|she) phases out$/i)) && (/^this (?:creature|permanent)$/i.test(m[1]) || isSelfName(m[1], sourceName)))
    return plain([{ kind: 'condition', test: 'b133B-entered-this-turn', skip: 1 }, { kind: 'phase-out', single: 'sourceId' }]);
  // "Exile target opponent's graveyard." (it was read as one permanent target and failed as it resolved): the chosen opponent's whole graveyard
  if (/^exile target opponent'?s graveyard$/i.test(t)) {
    const bind = `player${reqCount}`;
    return plain([{ kind: 'b101-exile-graveyard', bind, whole: true }], [{ kind: 'player', bind, scope: 'opponent', label: 'target opponent' }]);
  }
  // Irencrag Feat: the next spell is the last one this turn
  if (/^you can cast only one more spell this turn$/i.test(t)) return plain([{ kind: 'b133B-cast-one-more' }]);
  return null;
}

/** Several sentences that read as one instruction. */
export function compileSeqB133B(clauses, i, parts = [], sourceName = 'This card', compileFn) {
  const a = clean(clauses[i]), b = clean(clauses[i + 1] || '');
  let m;
  // Furnace Reins: 'Until end of turn, it gains haste and "Whenever this creature deals combat damage to a player or battle, create a Treasure token."'
  if (compileFn && (m = a.match(/^until end of turn, (?:it|that creature) gains (.+? and "[^"]+"|"[^"]+")$/i))) {
    const earlier = lastTargetReq(parts);
    if (earlier && /\bcreature\b/i.test(earlier.scope || '')) {
      const r = compileFn(`Until end of turn, target creature gains ${m[1]}.`, { sourceName });
      const q = r.requirements?.[0];
      if (ok(r) && r.requirements.length === 1 && q.kind === 'target' && r.effects.every(e => e.bind === q.bind && /^(?:grant-keyword|grant-text)$/.test(e.kind)) && r.effects.some(e => e.kind === 'grant-text'))
        return { part: plain(r.effects.map(e => ({ ...e, bind: earlier.bind }))), consumed: 1 };
    }
  }
  // Voracious Fell Beast: "Each opponent sacrifices a creature of their choice. Create a Food token for each creature sacrificed this way."
  // Release to Memory: "Exile target opponent's graveyard. For each creature card exiled this way, create a 1/1 colorless Spirit creature token."
  if (compileFn) {
    let first = null, verb = null, rest = null, forWhat = null;
    const front = b.match(/^for each (.+?) (sacrificed|exiled) this way, (.+)$/i), back = b.match(/^(.+?) for each (.+?) (sacrificed|exiled) this way$/i);
    if (front) { forWhat = front[1]; verb = front[2].toLowerCase(); rest = cap(front[3]); } else if (back) { rest = back[1]; forWhat = back[2]; verb = back[3].toLowerCase(); }
    if (verb && /^(?:(?:non)?(?:creature|artifact|land|permanent|token)s?|(?:creature|artifact|land|permanent|nonland) cards?)$/i.test(forWhat) && /^(?:create|draw)\b/i.test(rest)) {
      if (verb === 'sacrificed' && /^each opponent sacrifices an? (creature|artifact|land|permanent)(?: of their choice)?$/i.test(a)) first = compileFn(a, { sourceName });
      else if (verb === 'exiled' && /^exile target opponent'?s graveyard$/i.test(a)) {
        const bind = `player${reqTotal(parts)}`;
        first = plain([{ kind: 'b101-exile-graveyard', bind, whole: true }], [{ kind: 'player', bind, scope: 'opponent', label: 'target opponent' }]);
      }
      if (first && first.supported !== false && !(first.unsupported || []).length && first.effects.length === 1 && (first.effects[0].kind === 'b101-exile-graveyard' || (first.effects[0].kind === 'sacrifice-many' && first.effects[0].scope === 'each-opponent' && Number(first.effects[0].amount) === 1))) {
        // the count reads the same way as "for each … milled this way": from this resolution's events, with the verb swapped
        const r = compileFn(`Mill three cards. ${rest} for each ${forWhat} milled this way.`, { sourceName });
        const bits = ok(r) && !r.requirements.length && r.effects.length === 2 && r.effects[0].kind === 'mill' && /^(?:create-token|draw)$/.test(r.effects[1].kind) && r.effects[1].amount && r.effects[1].amount.kind === 'b114-log' && r.effects[1].amount.verb === 'milled' ? r.effects[1] : null;
        if (bits && !bits.forPlayerBind && !String(bits.scope || '').startsWith('target')) return { part: plain([...first.effects, { ...bits, amount: { ...bits.amount, verb } }], first.requirements), consumed: 2 };
      }
    }
  }
  // Benefactor's Draught: "Until end of turn, whenever a creature an opponent controls blocks, draw a card." (a "this turn" watcher)
  if ((m = a.match(/^until end of turn, whenever (an? creature an opponent controls blocks), (.+)$/i)))
    return compileSeqB128C([`Whenever ${m[1]} this turn, ${m[2]}.`], 0, parts, sourceName, compileFn);
  // Lily Bowen: "Otherwise, remove all but one +1/+1 counter from it, then you gain 1 life for each +1/+1 counter removed this way."
  // ("it" is the creature the sentence before doubled the counters of; the life comes only on the "otherwise" branch)
  if ((m = a.match(/^otherwise,? remove all but one (\+1\/\+1) counter from it, then you gain 1 life for each \+1\/\+1 counter removed this way$/i))) {
    const prev = [...parts].reverse().find(p => p.cond);
    if (prev && prev.effects.some(e => e.kind === 'double-counter' && e.bind === 'sourceId' && e.counter === m[1]) && !prev.effects.some(e => e.kind === 'b133B-save-cond')) {
      prev.effects.unshift({ kind: 'b133B-save-cond', cond: prev.cond });   // the test is asked once, before the first branch changes the creature (a doubled power would flip it)
      return { part: plain([{ kind: 'condition', test: 'b133B-saved-cond', negate: true, skip: 2 }, { kind: 'b133B-remove-all-but', counter: m[1], keep: 1 }, { kind: 'life', scope: 'you', amount: { kind: 'b133B-removed' }, deltaSign: 1 }]), consumed: 1 };
    }
  }
  // Energy Tap: "Tap target untapped creature you control. If you do, add an amount of {C} equal to that creature's mana value."
  if (compileFn && /^tap target untapped creature you control$/i.test(a) && /^if you do, add an amount of \{C\} equal to that creature'?s mana value$/i.test(b)) {
    const r = compileFn(`${a}.`, { sourceName });
    if (ok(r) && r.effects.length === 1 && r.effects[0].kind === 'tap' && r.requirements.length === 1 && r.requirements[0].kind === 'target')
      return { part: plain([r.effects[0], { kind: 'add-mana', amount: { kind: 'b117A-stat', bind: r.effects[0].bind, stat: 'mana value' }, color: 'C', colorBind: null }], r.requirements), consumed: 2 };
  }
  // Shredder's Technique: "Destroy target creature or enchantment. If an enchantment was destroyed this way, you lose 2 life."
  if (compileFn && (m = b.match(/^if an? (enchantment|artifact|creature|land|planeswalker) was destroyed this way, (.+)$/i)) && /^destroy target [a-z ]+$/i.test(a)) {
    const first = compileFn(`${a}.`, { sourceName }), then = compileFn(`${cap(m[2])}.`, { sourceName });
    if (ok(first) && ok(then) && first.effects.length === 1 && first.effects[0].kind === 'destroy' && first.requirements.length === 1 && !then.requirements.length && then.effects.every(e => /^(?:life|draw|create-token)$/.test(e.kind) && !e.bind && !e.forPlayerBind))
      return { part: plain([...first.effects, { kind: 'condition', test: 'b133B-destroyed-type', word: m[1].toLowerCase(), skip: then.effects.length }, ...then.effects], first.requirements), consumed: 2 };
  }
  // Sapling of Colfenor: "Reveal the top card of your library. If it's a creature card, you gain life equal to that card's toughness, lose life equal to its power, then put it into your hand."
  if (/^reveal the top card of your library$/i.test(a) && /^if it'?s an? creature card, you gain life equal to that card'?s toughness, lose life equal to its power(?:, then| and) put it into your hand$/i.test(b))
    return { part: plain([{ kind: 'b110-reveal-top' }, { kind: 'condition', test: 'b110-revealed-type', words: ['creature'], skip: 3 }, { kind: 'life', scope: 'you', amount: { kind: 'b133B-revealed-stat', stat: 'toughness' }, deltaSign: 1 }, { kind: 'life', scope: 'you', amount: { kind: 'b133B-revealed-stat', stat: 'power' }, deltaSign: -1 }, { kind: 'move-zone', bind: 'revealedTop', to: 'hand' }]), consumed: 2 };
  return null;
}

export function amountB133B(game, controllerId, amount, bindings) {
  if (amount.kind === 'b133B-removed') return Math.max(0, Number(bindings.b133BRemoved) || 0);
  if (amount.kind === 'b133B-revealed-stat') {
    const d = bindings.revealedTop && locateCardInGame(game, bindings.revealedTop)?.card;
    const def = d && definitionFor(game, d);
    return Math.max(0, Number(def?.[amount.stat]) || 0);
  }
  return 0;
}

export function conditionHoldsB133B(game, controllerId, effect, bindings) {
  if (effect.test === 'b133B-entered-this-turn') { const src = locateCardInGame(game, bindings.sourceId); return !!src && src.zone === 'battlefield' && src.card.enteredTurn === game.turnNumber; }
  if (effect.test === 'b133B-saved-cond') return !!bindings.b133BCond;
  if (effect.test === 'b133B-destroyed-type') return countLogB114(game, controllerId, parseCountB114(`${effect.word} destroyed this way`), bindings) > 0;
  return false;
}

export function applyB133B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  if (effect.kind === 'b133B-sacrifice-any') {
    const ids = [].concat(bindings[effect.bind] || []).filter(x => typeof x === 'string');
    let n = 0;
    for (const id of [...new Set(ids)]) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player.playerId) !== controllerId || !cardMatchesFilter(game, hit.card, effect.filter || 'permanent')) throw new Error('A sacrifice choice is no longer legal.');
      moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      notes.push(`${playerOf(game, controllerId)?.displayName || 'You'} sacrifices ${definitionFor(game, hit.card)?.name || 'a permanent'}.`);
      n++;
    }
    bindings.thatMany = n;
    return true;
  }
  if (effect.kind === 'b133B-remove-all-but') {
    // Lily Bowen: "remove all but one +1/+1 counter from it" (this permanent); how many came off is kept for "for each counter removed this way"
    const hit = locateCardInGame(game, bindings.sourceId), have = Number(hit?.card?.counters?.[effect.counter] || 0);
    bindings.b133BRemoved = 0;
    if (!hit || hit.zone !== 'battlefield' || have <= effect.keep) { notes.push('No counters are removed.'); return true; }
    notes.push(...applyFx([{ kind: 'remove-counter', bind: 'sourceId', counter: effect.counter, amount: have - effect.keep }]));
    bindings.b133BRemoved = have - effect.keep;
    return true;
  }
  if (effect.kind === 'b133B-save-cond') { bindings.b133BCond = !!conditionHolds(game, controllerId, effect.cond, bindings); return true; }
  if (effect.kind === 'b133B-cast-one-more') {
    const me = playerOf(game, controllerId);
    if (me) me.lockAfterNextCast = { turn: game.turnNumber, source: bindings.sourceName || 'An effect' };
    notes.push('You can cast only one more spell this turn.');
    return true;
  }
  return false;
}
