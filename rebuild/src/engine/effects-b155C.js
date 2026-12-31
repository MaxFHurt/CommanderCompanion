// Phase 15 batch 45 (agent C): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Restorative Technique: "Target player gains 2 life, then searches their library for a basic land card, puts it onto the battlefield tapped, then shuffles.
//    Put a +1/+1 counter on up to one target creature."   (their-search with playerBind: that player chooses, ops.js)
//  - Maralen of the Mornsong / Mornsong Aria: "that player loses 3 life, searches their library for a card, puts it into their hand, then shuffles."
//    (their-search with toHand: ops.js; the player of the draw step searches)
//  - Weatherlight Compleated: "… Then draw a card if it has seven or more phyresis counters on it. If it doesn't, scry 1." ("If it doesn't" = Otherwise)
//  - Increasing Confusion: "Target player mills X cards. If this spell was cast from a graveyard, that player mills twice that many cards instead."
//  - The Third Doctor: "Create your choice of a Clue token, a Food token, or a Treasure token."
//  - Lightning, Security Sergeant: "exile the top card of your library. You may play that card for as long as you control Lightning."
//    (playPermission.whileSourceId: effects-catalog.js exilePlayPermission)
//  - Michelangelo, Improviser: "you may put a creature card and/or a land card from your hand onto the battlefield."
//  - Vesuvan Drifter: "reveal the top card of your library. If you reveal a creature card this way, this creature becomes a copy of that card until end of
//    turn, except it has flying."   Deceiver of Form: "reveal the top card … If a creature card is revealed this way, you may have creatures you control other
//    than this creature become copies of that card until end of turn. You may put that card on the bottom of your library."
//  - "Max speed — Whenever / At the beginning of …" triggers (Zahur, Embalmed Ascendant, Risen Necroregent …): fire only while the controller's speed is 4 (maxSpeedBlockedB155C, triggers.js collectTriggers)
//  - Imoen, Mystic Trickster: "if you have the initiative, draw a card. Draw another card if you've completed a dungeon."
//  - Dimir Charm: "Look at the top three cards of target player's library. Put one back and the rest into that player's graveyard." (dig: one pick goes back on top, the rest to the graveyard)
//  - Deepfathom Echo: "this creature explores. Then you may have it become a copy of another creature you control until end of turn."
import { definitionFor, locateCardInGame, moveCard, copyableDef } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
/** "this creature", "SELFNAME", the full name, or the short name before the comma ("Lightning"). */
const isSelf = (w, sourceName) => {
  const s = String(w || '').toLowerCase(), n = String(sourceName || '').toLowerCase();
  if (/^(?:this creature|this permanent|selfname)$/.test(s)) return true;
  return !!n && (s === n || s === n.split(',')[0].trim() || s === n.split(' // ')[0].trim());
};
const NUMW = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const TOKENS = {
  clue: { name: 'Clue', typeLine: 'Token Artifact — Clue', oracleText: '{2}, Sacrifice this artifact: Draw a card.' },
  food: { name: 'Food', typeLine: 'Token Artifact — Food', oracleText: '{2}, {T}, Sacrifice this artifact: You gain 3 life.' },
  treasure: { name: 'Treasure', typeLine: 'Token Artifact — Treasure', oracleText: '{T}, Sacrifice this artifact: Add one mana of any color.' }
};

/** Whole-text reader: returns a compiled result or null. */
export function wholeB155C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Restorative Technique
  if ((m = s.match(/^target player gains (\d+) life, then searches their library for a basic land card, puts it onto the battlefield tapped, then shuffles\. put a \+1\/\+1 counter on up to one target creature\.?$/i))) {
    const life = compileFn(`Target player gains ${m[1]} life.`, { sourceName }), ctr = compileFn('Put a +1/+1 counter on up to one target creature.', { sourceName });
    const l = life?.effects?.[0], c = ctr?.effects?.[0];
    if (!ok(life) || life.effects.length !== 1 || l.kind !== 'life' || life.requirements.length !== 1 || life.requirements[0].kind !== 'player' || !ok(ctr) || ctr.effects.length !== 1 || c.kind !== 'counter' || !c.optional || ctr.requirements.length !== 1) return null;
    return done([l, { kind: 'their-search', playerBind: life.requirements[0].bind, filter: 'basic land', tapped: true, optional: true }, c], [...life.requirements, ...ctr.requirements]);
  }
  // --- Maralen of the Mornsong / Mornsong Aria
  if ((m = s.match(/^that player loses (\d+) life, searches their library for a card, puts it into their hand, then shuffles\.?$/i))) {
    const r = compileFn(`That player loses ${m[1]} life.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'life' || r.effects[0].forPlayerBind !== 'eventPlayer' || r.requirements.length) return null;
    return done([r.effects[0], { kind: 'their-search', playerBind: 'eventPlayer', filter: 'any card', toHand: true, optional: true }]);
  }
  // --- Weatherlight Compleated
  if ((m = s.match(/^(put an? ([a-z]+) counter on [^.]+)\. then (draw a card if it has (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more \2 counters on it)\. if it doesn't, (scry \d+)\.?$/i))) {
    const cap = x => x[0].toUpperCase() + x.slice(1);
    const r = compileFn(`${cap(m[1])}. ${cap(m[3])}. Otherwise, ${m[4]}.`, { sourceName });
    const kinds = (r?.effects || []).map(e => e.kind).join();
    if (!ok(r) || kinds !== 'counter,condition,draw,condition,scry' || !r.effects[3].negate || r.effects[1].min !== r.effects[3].min) return null;
    return r;
  }
  // --- Increasing Confusion
  if (/^target player mills x cards\. if this spell was cast from a graveyard, that player mills twice that many cards instead\.?$/i.test(s)) {
    const r = compileFn('Target player mills X cards.', { sourceName });
    const mill = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || mill.kind !== 'mill' || mill.amount !== 'X' || r.requirements.length !== 2) return null;
    // from a graveyard: X cards, then X cards more (twice X in all); otherwise X cards
    return done([mill, { kind: 'condition', test: 'b49-cast-from-graveyard', skip: 1, failNote: ' ' }, { ...mill }], r.requirements);
  }
  // --- The Third Doctor: "Create your choice of a Clue token, a Food token, or a Treasure token."
  if ((m = s.match(/^create your choice of an? (clue|food|treasure) token, an? (clue|food|treasure) token,? or an? (clue|food|treasure) token\.?$/i)) && new Set([m[1], m[2], m[3]].map(x => x.toLowerCase())).size === 3) {
    const keys = [m[1], m[2], m[3]].map(x => x.toLowerCase()), bind = 'tokenKindB155C';
    const alt = {}; for (const k of keys) alt[TOKENS[k].name] = { ...TOKENS[k] };
    return done([{ kind: 'create-token', chooseBind: bind, amount: 1, ...TOKENS[keys[0]], alt }],
      [{ kind: 'choose-text', bind, options: keys.map(k => TOKENS[k].name), label: `Choose one: ${keys.map(k => TOKENS[k].name).join(', ')}` }]);
  }
  // --- Lightning, Security Sergeant (and any "exile the top card … you may play that card for as long as you control <self>")
  if ((m = s.match(/^exile the top card of your library\. you may play (?:that card|it) for as long as you control ([^.]+?)\.?$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b155C-exile-play-while', amount: 1 }]);
  // --- Michelangelo, Improviser
  if (/^(?:you may )?put a creature card and\/or a land card from your hand onto the battlefield\.?$/i.test(s)) {
    const a = compileFn('You may put a creature card from your hand onto the battlefield.', { sourceName }), b = compileFn('You may put a land card from your hand onto the battlefield.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'hand-to-battlefield-any' || a.requirements.length !== 1 || !ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'hand-to-battlefield' || b.requirements.length !== 1) return null;
    return done([a.effects[0], b.effects[0]], [...a.requirements, ...b.requirements]);
  }
  // --- Vesuvan Drifter
  if ((m = s.match(/^(you may )?reveal the top card of your library\. if you reveal a creature card this way, (this creature|selfname|[^,.]+) becomes a copy of that card until end of turn, except it has flying\.?$/i)) && isSelf(m[2], sourceName)) {
    const may = m[1] ? { bind: 'mayRevealB155C' } : null;
    return done([...(may ? [{ kind: 'condition', test: 'chosen', bind: may.bind, skip: 1 }] : []), { kind: 'b155C-reveal-copy', mode: 'self', flying: true }],
      may ? [{ kind: 'yes-no', bind: may.bind, label: 'Reveal the top card of your library?' }] : []);
  }
  // --- Deceiver of Form
  if ((m = s.match(/^reveal the top card of your library\. if a creature card is revealed this way, you may have creatures you control other than ([^.]+?) become copies of that card until end of turn\. you may put that card on the bottom of your library\.?$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b155C-reveal-copy', mode: 'others', copyBind: 'copyB155C', bottomBind: 'bottomB155C' }],
      [{ kind: 'yes-no', bind: 'copyB155C', label: 'If a creature card is revealed: have your other creatures become copies of it until end of turn?' }, { kind: 'yes-no', bind: 'bottomB155C', label: 'Put the revealed card on the bottom of your library?' }]);
  // --- Imoen, Mystic Trickster: "if you have the initiative, draw a card. Draw another card if you've completed a dungeon." (both draws need the initiative)
  if (/^if you have the initiative, draw a card\. draw another card if you'?ve completed a dungeon\.?$/i.test(s)) {
    const A = compileFn('If you have the initiative, draw a card.', { sourceName }), B = compileFn("Draw a card if you've completed a dungeon.", { sourceName });
    if (!ok(A) || A.effects.length !== 2 || A.effects[0].kind !== 'condition' || A.effects[1].kind !== 'draw' || !ok(B) || B.effects.length !== 2 || B.effects[0].kind !== 'condition' || B.effects[1].kind !== 'draw' || A.requirements.length || B.requirements.length) return null;
    return done([{ ...A.effects[0], skip: 3 }, A.effects[1], { ...B.effects[0], iv: false }, B.effects[1]]);
  }
  // --- Dimir Charm: "Look at the top three cards of target player's library. Put one back and the rest into that player's graveyard."
  if ((m = s.match(/^look at the top (two|three|four|five|\d+) cards of (target player's|your) library\. put one (?:of them )?back and the rest into (that player's|your) graveyard\.?$/i)) && (/^target/i.test(m[2]) === /^that/i.test(m[3]))) {
    const r = compileFn(`Look at the top ${m[1]} cards of ${m[2]} library.`, { sourceName });
    const e = r?.effects?.[0], q = (r?.requirements || []).find(x => x.kind === 'dig');
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'dig' || !q || (r.requirements || []).length !== (/^target/i.test(m[2]) ? 2 : 1)) return null;
    const picks = [{ min: 1, max: 1, filter: '', to: 'top' }], rest = { to: 'graveyard' };
    return done([{ ...e, picks, rest }], r.requirements.map(x => x.kind === 'dig' ? { ...x, peek: false, picks, rest, reveal: false } : x));
  }
  // --- Deepfathom Echo
  if ((m = s.match(/^(this creature|selfname|[^,.]+?) explores\. then you may have it become a copy of another creature you control until end of turn\.?$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn('This creature explores.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'explore') return null;
    return done([r.effects[0], { kind: 'b155C-become-copy', bind: 'copyPickB155C' }],
      [...r.requirements, { kind: 'choose-permanent', bind: 'copyPickB155C', scope: 'creature you control', label: 'another creature you control to become a copy of (or none)', optional: true, notSource: true }]);
  }
  return null;
}

/** "becomes a copy of <def> until end of turn" on the battlefield card `card` (the engine's copyDef overlay; phase.js ends it at cleanup). */
export { becomeCopy as becomeCopyB155C };   // b207C: Nascent Metamorph
function becomeCopy(game, card, baseDef, extraKeywords = []) {
  const own = game.cardDefinitions?.[card.definitionId];
  const keywords = [...(baseDef.keywords || [])];
  for (const k of extraKeywords) if (!keywords.some(x => String(x).toLowerCase() === k.toLowerCase())) keywords.push(k);
  const extraText = extraKeywords.filter(k => !/flying/i.test(String(baseDef.oracleText || '').split('\n')[0]) || !/^flying$/i.test(k)).join(', ');
  card.copyDef = { ...baseDef, definitionId: card.definitionId, keywords, oracleText: [extraText, baseDef.oracleText].filter(Boolean).join('\n') };
  card.copyUntilTurn = game.turnNumber;
  return own;
}

export function applyB155C(game, controllerId, effect, bindings, notes, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b155C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const nm = c => definitionFor(game, c)?.name || 'a card';
  if (k === 'b155C-exile-play-while') {
    const top = me?.deck?.remainingLibrary?.[0];
    bindings.__notDone = true;
    if (!top) { notes.push('The library is empty: nothing is exiled.'); return true; }
    const moved = moveCard(game, top.instanceId, 'exile', { onEvent: emit });
    // playable only while the source is still on its controller's battlefield (exilePlayPermission checks whileSourceId)
    moved.card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: false, free: false, whileSourceId: bindings.sourceId || null };
    bindings.lastMoved = [top.instanceId]; bindings.__notDone = false;
    notes.push(`${me.displayName} exiles ${nm(moved.card)} and may play it for as long as they control the source.`);
    return true;
  }
  if (k === 'b155C-reveal-copy') {
    const lib = me?.deck?.remainingLibrary || [];
    const top = lib[0];
    if (!top) { notes.push('The library is empty: nothing is revealed.'); return true; }
    const def = definitionFor(game, top);
    notes.push(`${me.displayName} reveals ${def?.name || 'the top card'}.`);
    if (/\bCreature\b/.test(def?.typeLine || '')) {
      if (effect.mode === 'self') {
        const src = locateCardInGame(game, bindings.sourceId);
        if (src && src.zone === 'battlefield') { becomeCopy(game, src.card, def, effect.flying ? ['Flying'] : []); notes.push(`${nm(src.card)} becomes a copy of ${def.name} until end of turn${effect.flying ? ', except it has flying' : ''}.`); }
        else notes.push('The source is no longer on the battlefield.');
      } else if (bindings[effect.copyBind] === true || bindings[effect.copyBind] === 'yes') {
        let n = 0;
        for (const c of me.deck.battlefield || []) {
          if (c.instanceId === bindings.sourceId || !/\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')) continue;
          becomeCopy(game, c, def); n++;
        }
        notes.push(`${n} other creature${n === 1 ? '' : 's'} become${n === 1 ? 's' : ''} copies of ${def.name} until end of turn.`);
      }
    }
    if (effect.bottomBind && (bindings[effect.bottomBind] === true || bindings[effect.bottomBind] === 'yes')) {
      const i = lib.findIndex(c => c.instanceId === top.instanceId);
      if (i >= 0) { const [c] = lib.splice(i, 1); lib.push(c); notes.push(`${def?.name || 'The card'} goes to the bottom of the library.`); }
    }
    return true;
  }
  if (k === 'b155C-become-copy') {
    const id = [].concat(bindings[effect.bind] || [])[0];
    const src = locateCardInGame(game, bindings.sourceId), t = id ? locateCardInGame(game, id) : null;
    if (!t) { notes.push('No creature was chosen: nothing is copied.'); return true; }
    if (!src || src.zone !== 'battlefield' || t.zone !== 'battlefield' || t.card.instanceId === src.card.instanceId || t.card.controllerId !== controllerId && !(me.deck.battlefield || []).includes(t.card) || !/\bCreature\b/.test(definitionFor(game, t.card)?.typeLine || '')) { notes.push('Nothing is copied.'); return true; }
    becomeCopy(game, src.card, copyableDef(game, t.card));
    notes.push(`${nm(src.card)} becomes a copy of ${nm(t.card)} until end of turn.`);
    return true;
  }
  return false;
}

/** b155C: a trigger written "Max speed — Whenever …" works only at max speed (speed 4). True when `ability` is such a trigger and its controller is below 4. */
export function maxSpeedBlockedB155C(game, row, ability) {
  const oracle = String(row?.definition?.oracleText || '');
  if (!/Max speed\s*[—-]/.test(oracle)) return false;
  const first = String(ability?.text || '').split('\n')[0];
  if (!first || !oracle.split('\n').some(l => /^Max speed\s*[—-]\s*/.test(l) && (l.replace(/^Max speed\s*[—-]\s*/, '').startsWith(first) || first.startsWith(l.replace(/^Max speed\s*[—-]\s*/, ''))))) return false;
  return Number(row?.player?.speed || 0) < 4;
}
