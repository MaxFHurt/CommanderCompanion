// Phase 15 batch 51 (agent B): by-hand cards from the popularity list. All code here; shared files have only hook lines.
//  - Lt. Arex, Ever-Adapting: "Draw three cards. You may put up to three land cards from your hand onto the battlefield tapped." (three optional picks; the drawn cards count)
//  - Master of Winds: "you may have this creature's base power and toughness become 4/1 or 1/4 until end of turn." (may, then which of the two)
//  - Exuberant Wolfbear: "you may have the base power and toughness of target Human you control become equal to this creature's power and toughness until end of turn."
//  - Glint Raker: "you may reveal that many cards from the top of your library. Put an artifact card revealed this way into your hand and the rest into your graveyard." (that many = the damage)
//  - Artificer's Hex: "if enchanted Equipment is attached to a creature, destroy that creature."
//  - Season of the Witch: "destroy all untapped creatures that didn't attack this turn, except for creatures that couldn't attack."
//  - Old-Growth Dryads: "each opponent may search their library for a basic land card, put it onto the battlefield tapped, then shuffle." (their-search, ops.js asks each opponent)
//  - Nick Fury, Spymaster: "draw a card. Then you may put a creature card with mana value 3 or less from your hand onto the battlefield. It enters tapped and attacking and gains indestructible until end of turn."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { validateAttack } from './rules.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const escRx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
const isCreature = d => /\bCreature\b/.test(String(d?.typeLine || '').split('—')[0]);
const GRANTS = new Set(['indestructible', 'haste', 'deathtouch', 'lifelink', 'vigilance', 'trample', 'first strike', 'double strike', 'menace']);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB161B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const nm = String(sourceName || '').trim();
  const short = nm.split(',')[0].trim();
  const SELF = `(?:this (?:creature|permanent|card|enchantment|artifact|aura)|test card${nm ? `|${escRx(nm.toLowerCase())}` : ''}${short && short !== nm ? `|${escRx(short.toLowerCase())}` : ''})`;
  const sl = s.toLowerCase();
  const rx = src => new RegExp(src, 'i');

  // --- Lt. Arex: up to three land cards from hand, tapped; the cards drawn by the same instruction can be picked.
  if ((m = s.match(/^(?:(draw (?:a|one|two|three) cards?)\. )?(?:you may )?put up to three land cards from your hand onto the battlefield tapped\.?$/i))) {
    let draw = [], n = 0;
    if (m[1]) {
      const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
      if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'draw' || typeof r.effects[0].amount !== 'number' || (r.effects[0].scope || 'you') !== 'you' || r.requirements.length) return null;
      draw = [r.effects[0]]; n = r.effects[0].amount;
    }
    const effects = [...draw], requirements = [];
    for (let i = 0; i < 3; i++) {
      const bind = `handCard${i}`;
      requirements.push({ kind: 'hand-card', bind, filter: 'land', ...(n ? { plusDraw: n } : {}), label: 'a land card to put onto the battlefield tapped' });
      effects.push({ kind: 'hand-to-battlefield-any', bind, tapped: true, optionalTarget: true });
    }
    return done(effects, requirements);
  }

  // --- Master of Winds: you may; then 4/1 or 1/4 (a yes/no: yes = the first).
  if ((m = s.match(rx(`^(you may )?have ${SELF}'s base power and toughness become (\\d+)/(\\d+) or (\\d+)/(\\d+) until end of turn\\.?$`))) && m[1]) {
    const [a, b] = [[Number(m[2]), Number(m[3])], [Number(m[4]), Number(m[5])]];
    return done([
      { kind: 'condition', test: 'chosen', bind: 'mayB161B', skip: 1 },
      { kind: 'b161B-base-pick', bind: 'sourceId', a, b, yn: 'firstB161B' },
    ], [
      { kind: 'yes-no', bind: 'mayB161B', label: `Change this creature's base power and toughness until end of turn?` },
      { kind: 'yes-no', bind: 'firstB161B', label: `Make it ${a[0]}/${a[1]}? (No: ${b[0]}/${b[1]})`, onlyIf: { test: 'chosen', bind: 'mayB161B' } },
    ]);
  }

  // --- Exuberant Wolfbear: the target's base power and toughness become this creature's current power and toughness.
  if ((m = s.match(rx(`^(you may )?have the base power and toughness of (target [A-Za-z]+ you control) become equal to ${SELF}'s power and toughness until end of turn\\.?$`))) && m[1]) {
    const r = compileFn(`${m[2][0].toUpperCase()}${m[2].slice(1)} gets +1/+1 until end of turn.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.requirements[0].bind !== r.effects[0].bind) return null;
    return done([
      { kind: 'condition', test: 'chosen', bind: 'mayB161B', skip: 1 },
      { kind: 'b161B-base-equal', bind: r.effects[0].bind },
    ], [{ kind: 'yes-no', bind: 'mayB161B', label: `Have the base power and toughness of ${m[2]} become equal to this creature's power and toughness?` }, r.requirements[0]]);
  }

  // --- Glint Raker: "that many" is the combat damage (the trigger's amount).
  if ((m = s.match(/^(you may )?reveal that many cards from the top of your library\. put an artifact card revealed this way into your hand and the rest into your graveyard\.?$/i))) {
    const r = compileFn('Reveal the top four cards of your library. Put an artifact card revealed this way into your hand and the rest into your graveyard.', { sourceName });
    const d = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || d.kind !== 'dig' || q.kind !== 'dig' || d.amount !== 4 || d.playerBind || d.picks?.length !== 1 || d.picks[0].filter !== 'artifact' || d.picks[0].to !== 'hand' || d.rest?.to !== 'graveyard') return null;
    const amountExpr = { kind: 'binding', bind: 'eventAmount' };
    const dig = { ...d, amount: 'X', amountExpr }, req = { ...q, amount: 'X', amountExpr, label: 'the top cards' };
    if (!m[1]) return done([dig], [req]);
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayB161B', skip: 1 }, dig],
      [{ kind: 'yes-no', bind: 'mayB161B', label: 'Reveal that many cards from the top of your library?' }, { ...req, onlyIf: { test: 'chosen', bind: 'mayB161B' } }]);
  }

  // --- Flameblade Angel: "that source's controller" is the controller of the damage source (the event's controller, not the damaged player).
  if ((m = s.match(rx(`^(you may )?have ${SELF} deal (\\d+|one|two|three) damage to that source's controller\\.?$`))) && m[1]) {
    const n = /^\d+$/.test(m[2]) ? Number(m[2]) : NUM[m[2].toLowerCase()];
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayB161B', skip: 1 }, { kind: 'damage', amount: n, bind: 'eventController', sourceName: nm || 'This creature' }],
      [{ kind: 'yes-no', bind: 'mayB161B', label: `Deal ${n} damage to that source's controller?` }]);
  }

  // --- Idris, Soul of the TARDIS: you choose another artifact you control (no target); it comes back when this leaves (untilLeavesExile, triggers.js).
  if (rx(`^exile another artifact you control until ${SELF} leaves the battlefield\\.?$`).test(sl))
    return done([{ kind: 'b161B-exile-chosen-until', bind: 'b161Bidris', type: 'artifact' }],
      [{ kind: 'card-selection', bind: 'b161Bidris', scope: 'you', filter: 'artifact', amount: 1, notSource: true, label: 'Choose another artifact you control to exile' }]);

  // --- Ultimate Nullification: every creature and every graveyard, then the spell goes to the bottom of its owner's library.
  if ((m = s.match(rx(`^exile all creatures and graveyards\\. put (?:${SELF.slice(3, -1)}|this spell) on the bottom of its owner'?s library\\.?$`)))) {
    const a = compileFn('Exile all creatures.', { sourceName }), b = compileFn('Exile all graveyards.', { sourceName }), c = compileFn("Put this spell on the bottom of its owner's library.", { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'zone-each' || a.effects[0].scope !== 'all' || a.effects[0].filter !== 'creature' || a.effects[0].to !== 'exile' || a.requirements.length) return null;
    if (!ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'exile-graveyards' || b.effects[0].scope !== 'all' || b.requirements.length) return null;
    if (!ok(c) || c.effects.length !== 1 || c.effects[0].kind !== 'self-library-nth' || c.requirements.length) return null;
    return done([a.effects[0], b.effects[0], c.effects[0]]);
  }

  // --- Undercity Plague: one target player loses life, discards, then sacrifices (each chosen by that player); then Cipher.
  if ((m = s.match(/^target player loses (\d+|one) life, discards a card, then sacrifices a permanent of their choice\.?( cipher)?$/i))) {
    const a = compileFn(`Target player loses ${m[1]} life and discards a card.`, { sourceName }), b = compileFn('Target player sacrifices a permanent of their choice.', { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'life' || a.effects[1].kind !== 'discard' || a.requirements.length !== 2 || a.requirements[0].kind !== 'player' || a.requirements[0].scope !== 'player') return null;
    if (!ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'sacrifice-many' || b.effects[0].filter !== 'permanent' || b.effects[0].playerBind !== a.requirements[0].bind || b.requirements.length !== 2 || b.requirements[1].kind !== 'card-selection' || b.requirements[1].bind === a.requirements[1].bind) return null;
    let tail = { effects: [], requirements: [] };
    if (m[2]) {
      tail = compileFn('Cipher (Then you may exile this spell card encoded on a creature you control. Whenever that creature deals combat damage to a player, its controller may cast a copy of the encoded card without paying its mana cost.)', { sourceName });
      if (!ok(tail) || tail.effects.length !== 1 || tail.effects[0].kind !== 'b112-cipher') return null;
    }
    return done([...a.effects, ...b.effects, ...tail.effects], [...a.requirements, b.requirements[1], ...tail.requirements]);
  }

  // --- Artificer's Hex
  if (/^if enchanted equipment is attached to a creature, destroy that creature\.?$/i.test(s))
    return done([{ kind: 'b161B-hex-destroy' }]);

  // --- Season of the Witch
  if (/^destroy all untapped creatures that didn't attack this turn, except for creatures that couldn't attack\.?$/i.test(s))
    return done([{ kind: 'b161B-no-attack-destroy' }]);

  // --- Old-Growth Dryads: every opponent (the other players) may search; one who declines neither searches nor shuffles.
  if ((m = s.match(/^each opponent may search their library for a basic land card, put it onto the battlefield( tapped)?, then shuffle\.?$/i)))
    return done([{ kind: 'their-search', each: true, others: true, filter: 'basic land', tapped: !!m[1], optional: true, b159Cdecline: true }]);

  // --- Verdant Succession: the dead creature's controller (as it died) may search for a card with its name; that player shuffles.
  if (/^that creature's controller may search their library for a card with the same name as that creature, put it onto the battlefield, then shuffle\.?$/i.test(s))
    return done([{ kind: 'their-search', playerBind: 'eventController', sameNameDef: 'eventDefinitionIdB161B', filter: 'any card', tapped: false, optional: true, b159Cdecline: true }]);

  // --- Nick Fury, Spymaster: the card drawn first may be picked; it enters tapped and attacking with the keyword until end of turn.
  if ((m = s.match(/^draw a card\. then you may put a creature card with mana value (\d+) or less from your hand onto the battlefield\. it enters tapped and attacking and gains ([a-z ]+?) until end of turn\.?$/i)) && GRANTS.has(m[2].toLowerCase()))
    return done([{ kind: 'draw', scope: 'you', amount: 1 }, { kind: 'b153C-hand-attack-gain', bind: 'handCard0', keyword: m[2].toLowerCase() }],
      [{ kind: 'hand-card', bind: 'handCard0', filter: '', fitsWords: `creature with mana value ${m[1]} or less`, plusDraw: 1, label: `creature card with mana value ${m[1]} or less to put onto the battlefield tapped and attacking` }]);
  return null;
}

/** Effects of this module. Returns true when handled. */
export function applyB161B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const nameOf = id => definitionFor(game, locateCardInGame(game, id)?.card)?.name || 'A card';
  switch (effect.kind) {
    case 'b161B-base-pick': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
      const [p, t] = bindings[effect.yn] === true ? effect.a : effect.b;
      applyFx([{ kind: 'animate', bind: effect.bind, power: String(p), toughness: String(t), addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }]);
      return true;
    }
    case 'b161B-base-equal': {
      const src = locateCardInGame(game, bindings.sourceId), tgt = locateCardInGame(game, bindings[effect.bind]);
      if (!src || src.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield: its power and toughness are not copied.'); return true; }
      if (!tgt || tgt.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      const p = Math.max(0, Number(effectivePower(src.card, definitionFor(game, src.card), game) || 0)), t = Number(effectiveToughness(src.card, definitionFor(game, src.card), game) || 0);
      applyFx([{ kind: 'animate', bind: effect.bind, power: String(p), toughness: String(t), addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }]);
      return true;
    }
    case 'b161B-exile-chosen-until': {
      const id = [].concat(bindings[effect.bind] || [])[0], src = locateCardInGame(game, bindings.sourceId), hit = id ? locateCardInGame(game, id) : null;
      if (!hit) { notes.push('Nothing was chosen to exile.'); return true; }
      if (!src || src.zone !== 'battlefield') { notes.push('This permanent already left the battlefield, so nothing is exiled.'); return true; }
      const d = definitionFor(game, hit.card);
      if (hit.zone !== 'battlefield' || id === bindings.sourceId || (hit.card.controllerId || hit.player?.playerId) !== controllerId || !new RegExp(`\\b${effect.type}\\b`, 'i').test(String(d?.typeLine || '').split('—')[0])) { notes.push('That is not another artifact you control.'); return true; }
      moveCard(game, id, 'exile', { onEvent: emit });
      src.card.untilLeavesExile = [...(src.card.untilLeavesExile || []), id];
      notes.push(`${d?.name || 'The artifact'} is exiled until this leaves the battlefield.`);
      return true;
    }
    case 'b161B-hex-destroy': {
      const aura = locateCardInGame(game, bindings.sourceId);
      const eqId = aura?.card?.attachedTo, eq = eqId ? locateCardInGame(game, eqId) : null;
      const crId = eq?.zone === 'battlefield' ? eq.card.attachedTo : null, cr = crId ? locateCardInGame(game, crId) : null;
      if (!cr || cr.zone !== 'battlefield' || !isCreature(definitionFor(game, cr.card))) { notes.push('The enchanted Equipment is not attached to a creature.'); return true; }
      bindings.__b161Bhex = crId;
      applyFx([{ kind: 'destroy', bind: '__b161Bhex' }]);
      return true;
    }
    case 'b161B-no-attack-destroy': {
      // Untapped creatures that did not attack; a creature that could not have attacked (summoning sick, defender, "can't attack", not its controller's turn) is spared.
      const turn = game.turnNumber, active = game.activePlayerId, g = { ...game, phase: 'declare-attackers' };
      const hit = [];
      for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
        const d = definitionFor(game, c);
        if (!isCreature(d) || c.tapped || c.attackedTurn === turn) continue;
        const who = c.controllerId || p.playerId;
        if (who !== active) continue;
        const foes = (game.players || []).filter(o => !o.eliminated && o.playerId !== who);
        const able = foes.some(o => validateAttack({ game: g, attackerId: who, defenderId: o.playerId, instance: c, definition: d }).legal);
        if (able) hit.push(c.instanceId);
      }
      if (!hit.length) { notes.push('No creature qualifies.'); return true; }
      for (const id of hit) { bindings.__b161Bs = id; applyFx([{ kind: 'destroy', bind: '__b161Bs' }]); }
      return true;
    }
    default: return false;
  }
}
