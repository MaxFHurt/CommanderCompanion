// Phase 14 batch 22 (agent B): popular by-hand cards, in EDHREC order. All code here; effects.js has only hook lines.
//  - Pain Distributor: "(Whenever a player casts their first spell each turn,) they create a Treasure token." (the trigger's player)
//  - Campfire: "Put all commanders you own from the command zone and from your graveyard into your hand."
//  - Staff of Eden: "Draw a card for each permanent you control but don't own." and "put target legendary permanent card not named
//    SELF from a graveyard onto the battlefield under your control" (the name rider is checked when it resolves)
//  - Varchild: "Gain control of all Survivors." (every creature of that subtype, whoever has it, for good)
//  - Rakdos, the Showstopper: "Flip a coin for each creature that isn't a Demon, Devil, or Imp. Destroy each creature whose coin comes up tails."
//  - Sab-Sunen: "Then if it has an odd/even number of counters on it, …" (all counters on the source, of any kind)
//  - Blinkmoth Urn: "(If this artifact is untapped,) that player adds {C} for each artifact they control."
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const plain = (effects, requirements = []) => ({ effects, requirements, unsupported: [] });
const KNOWN = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const subtypesOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split(/—|-/).slice(1).join(' ').toLowerCase().split(/\s+/).filter(Boolean);
const isCreature = (game, c) => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''));
/** "Survivors" -> "survivor" when that is a real creature type (Elves, Wolves, Mice ... are not guessed: they stay by hand). */
const singular = w => { const s = String(w).toLowerCase(); return s.endsWith('s') && KNOWN.has(s.slice(0, -1)) ? s.slice(0, -1) : null; };

export const QUICK_B132B = /^(?:put all commanders you own from the command zone (?:and from your graveyard )?into your hand\.?$|draw a card for each permanent you control but don'?t own\.?$|put target legendary permanent card not named |gain control of all [A-Za-z]+s\.?$|(?:if this (?:artifact|creature|permanent) is untapped, )?that player adds \{[WUBRGC]\} for each |flip a coin for each creature that isn'?t |(?:you may )?have its controller create |(?:(?:all |each )?other )?(?:white|blue|black|red|green) attacking creatures? you control |untap each other (?:white|blue|black|red|green) attacking creature you control|they lose \d+ life and you gain \d+ life|(?:it|this creature) deals (?:x|\d+) damage to each opponent and each planeswalker they control|attach all equipment you control to |draw (?:a|one|two|three|\d+) additional cards?\.?$|if it had counters on it, put its counters on up to one target creature you control|put (?:a|one|two|\d+) \+1\/\+1 counters? on it and tap up to one target creature defending player controls)/i;

/** One sentence. compileFn(text, opts) is compileEffectText. */
export function compileB132B(c, reqCount = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  // Campfire
  if ((m = t.match(/^put all commanders you own from the command zone( and from your graveyard)? into your hand$/i)))
    return plain([{ kind: 'b132B-commanders-hand', graveyard: !!m[1] }]);
  // Staff of Eden, Vault's Key
  if (/^draw a card for each permanent you control but don'?t own$/i.test(t))
    return plain([{ kind: 'draw', scope: 'you', amount: { kind: 'b132B-unowned' } }]);
  if (compileFn && (m = t.match(/^put target legendary permanent card not named (.+?) from a graveyard onto the battlefield under your control$/i)) && m[1] === sourceName) {
    const r = compileFn('Put target legendary permanent card from a graveyard onto the battlefield under your control.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1) return null;
    const bind = `grave${reqCount}`;
    // "not named X": a card with that name is not a legal target, so nothing happens for it
    return plain([{ kind: 'condition', test: 'b132B-bound-not-named', bind, name: sourceName, skip: 1 }, { ...r.effects[0], bind }], r.requirements.map(q => ({ ...q, bind })));
  }
  // Varchild
  if ((m = t.match(/^gain control of all ([A-Za-z]+)s$/i)) && singular(`${m[1]}s`)) return plain([{ kind: 'b132B-control-all', type: singular(`${m[1]}s`) }]);
  // Blinkmoth Urn: the mana goes to the trigger's player
  if (compileFn && (m = t.match(/^(if this (?:artifact|creature|permanent) is untapped, )?that player adds (\{[WUBRGC]\}) for each (artifact|creature|land|permanent) they control$/i))) {
    const r = compileFn(`${m[1] || ''}add ${m[2]} for each ${m[3].toLowerCase()} you control.`, { sourceName });
    if (!ok(r) || r.requirements.length) return null;
    const i = r.effects.findIndex(e => e.kind === 'add-mana');
    if (i < 0 || r.effects.filter(e => e.kind === 'add-mana').length !== 1 || r.effects.length !== (m[1] ? 2 : 1)) return null;
    return plain(r.effects.map((e, j) => (j === i ? { ...e, forPlayerBind: 'eventPlayer' } : e)));
  }
  // Najeela: "you may have its controller create a 1/1 white Warrior creature token that's tapped and attacking" (the attacker's controller)
  if (compileFn && (m = t.match(/^(?:you may )?have its controller create (.+)$/i))) {
    const r = compileFn(`Its controller creates ${m[1]}.`, { sourceName });
    return ok(r) && !r.requirements.length && r.effects.length === 1 && r.effects[0].kind === 'create-token' && r.effects[0].forPlayerBind === 'eventController' ? plain(r.effects) : null;
  }
  // Tori D'Avenant: "Other red attacking creatures you control gain trample", "Untap each other white attacking creature you control"
  if (compileFn && (m = t.match(/^((?:(?:all |each )?other )?)(white|blue|black|red|green) attacking (creatures?) you control(.*)$/i)) && /^(?: (?:gains?|get|gets) .+ until end of turn)?$/i.test(m[4])) {
    const r = compileFn(`${m[1]}attacking ${m[2]} ${m[3]} you control${m[4]}.`, { sourceName });
    return ok(r) && !r.requirements.length && r.effects.every(e => /^(?:grant-keyword-each|pump-each)$/.test(e.kind) && /~att\b/.test(e.filter || '')) ? plain(r.effects) : null;
  }
  if (compileFn && (m = t.match(/^untap each other (white|blue|black|red|green) attacking creature you control$/i))) {
    const r = compileFn(`Untap each other attacking ${m[1]} creature you control.`, { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'b125A-tap-set' && r.effects[0].tap === false && r.effects[0].other && /~att$/.test(r.effects[0].filter) ? plain(r.effects) : null;
  }
  // Curse of Fool's Wisdom: "they lose 2 life and you gain 2 life" ("they" = the trigger's player, as for "they lose 2 life")
  if (compileFn && (m = t.match(/^they lose (\d+) life and you gain (\d+) life$/i))) {
    const r = compileFn(`That player loses ${m[1]} life and you gain ${m[2]} life.`, { sourceName });
    return ok(r) && !r.requirements.length && r.effects.length === 2 && r.effects[0].bind === 'eventPlayer' ? plain(r.effects) : null;
  }
  // Cavalier of Flame: "it deals X damage to each opponent and each planeswalker they control, where X is …"
  if (compileFn && (m = t.match(/^(?:it|this creature) deals (x|\d+) damage to each opponent and each planeswalker they control(, where X is .+)?$/i))) {
    const r = compileFn(`This creature deals ${m[1]} damage to each opponent${m[2] || ''}.`, { sourceName });
    const dmg = r.effects?.[r.effects.length - 1];
    if (!ok(r) || r.requirements.length || dmg?.kind !== 'damage-each' || dmg.players !== 'opponents' || dmg.creatures) return null;
    if (/^x$/i.test(m[1]) !== (r.effects.length === 2 && r.effects[0].kind === 'set-x')) return null;
    return plain([...r.effects, { ...dmg, players: null, creatures: 'opponents', filter: 'planeswalker' }]);
  }
  // Balan: "Attach all Equipment you control to Balan"
  if ((m = t.match(/^attach all equipment you control to (.+)$/i)) && (/^this creature$/i.test(m[1]) || m[1] === sourceName || m[1] === String(sourceName).split(',')[0].trim()))
    return plain([{ kind: 'b132B-attach-all-equipment' }]);
  // Well of Ideas: "draw two additional cards" (the extra cards are drawn on top of the draw step's own)
  if ((m = t.match(/^draw (a|one|two|three|\d+) additional cards?$/i)) && compileFn) {
    const r = compileFn(`Draw ${m[1]} ${/^(a|one)$/i.test(m[1]) ? 'card' : 'cards'}.`, { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'draw' && !r.requirements.length ? plain(r.effects) : null;
  }
  // Host of the Hereafter: "if it had counters on it, put its counters on up to one target creature you control" (the counters it had when it died)
  if (compileFn && /^if it had counters on it, put its counters on up to one target creature you control$/i.test(t)) {
    const r = compileFn('Put a +1/+1 counter on up to one target creature you control.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.effects[0].kind !== 'counter') return null;
    const bind = `target${reqCount}`;
    return plain([{ kind: 'condition', test: 'b132B-had-counters', skip: 1 }, { kind: 'b132B-move-its-counters', bind }], r.requirements.map(q => ({ ...q, bind })));
  }
  // Greatsword of Tyr: "put a +1/+1 counter on it and tap up to one target creature defending player controls"
  if (compileFn && (m = t.match(/^put (a|one|two|\d+) (\+1\/\+1) counters? on it and (tap up to one target creature defending player controls)$/i))) {
    const a = compileFn(`Put ${m[1]} ${m[2]} counter${/^(a|one)$/i.test(m[1]) ? '' : 's'} on it.`, { sourceName }), b = compileFn(`${m[3][0].toUpperCase()}${m[3].slice(1)}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.requirements.length || b.requirements.length !== 1 || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].bind !== 'eventCard') return null;
    const bind = `target${reqCount}`;
    return plain([...a.effects, { ...b.effects[0], bind }], b.requirements.map(q => ({ ...q, bind })));
  }
  return null;
}

/** Two sentences read together; `parts` holds what the earlier sentences compiled to. */
export function compileSeqB132B(clauses, i, parts = [], sourceName = 'This card', compileFn) {
  const a = clean(clauses[i]), b = clean(clauses[i + 1] || '');
  let m;
  // Pain Distributor: "they" is the player of the trigger, but only when nothing before it could make "they" someone else
  if (compileFn && i === 0 && !parts.length && (m = a.match(/^they create (a|an) (Treasure|Clue|Food|Gold|Blood) token$/i))) {
    const r = compileFn(`That player creates ${m[1]} ${m[2]} token.`, { sourceName });
    if (ok(r) && r.effects.length === 1 && r.effects[0].kind === 'create-token' && r.effects[0].forPlayerBind === 'eventPlayer') return { part: plain(r.effects, r.requirements), consumed: 1 };
  }
  // Najeela: "Untap all attacking creatures. They gain trample, lifelink, and haste until end of turn." ("they" = those creatures)
  if (compileFn && /^untap all attacking creatures$/i.test(a) && (m = b.match(/^they gain (.+) until end of turn$/i))) {
    const u = compileFn('Untap all attacking creatures.', { sourceName }), g = compileFn(`Attacking creatures gain ${m[1]} until end of turn.`, { sourceName });
    if (ok(u) && ok(g) && u.effects.length === 1 && u.effects[0].kind === 'b125B-untap-all' && g.effects.every(e => e.kind === 'grant-keyword-each' && e.scope === 'all' && e.filter === 'creature|attacking' && !e.exceptSource)) return { part: plain([...u.effects, ...g.effects]), consumed: 2 };
  }
  // Grindstone: "Target player mills two cards. If two cards that share a color were milled this way, repeat this process."
  if (compileFn && /^if two cards that share a colou?r were milled this way, repeat this process$/i.test(b) && (m = a.match(/^target player mills (two) cards$/i))) {
    const r = compileFn('Target player mills two cards.', { sourceName });
    if (ok(r) && r.effects.length === 1 && r.effects[0].kind === 'mill' && r.effects[0].amount === 2 && r.requirements.length === 1) return { part: plain([{ kind: 'b132B-mill-repeat', mill: r.effects[0] }], r.requirements), consumed: 2 };
  }
  // Rakdos, the Showstopper
  if ((m = a.match(/^flip a coin for each creature that isn'?t an? ([A-Za-z]+)(?:, ([A-Za-z]+),)? or ([A-Za-z]+)$/i)) && /^destroy each creature whose coin comes up tails$/i.test(b)) {
    const types = [m[1], m[2], m[3]].filter(Boolean).map(x => x.toLowerCase());
    if (types.every(x => KNOWN.has(x))) return { part: plain([{ kind: 'b132B-coin-destroy', except: types }]), consumed: 2 };
  }
  return null;
}

const SUBJECT = String.raw`(?:it|this creature|SELF)`;
/** "it has an odd/even number of counters on it" (Sab-Sunen): all counters on the source, of every kind. */
export function parseConditionB132B(t) {
  const m = String(t || '').trim().replace(/\.$/, '').match(new RegExp(`^${SUBJECT} has an (odd|even) number of counters on (?:it|this creature)$`, 'i'));
  return m ? { test: 'b132B-counters-parity', odd: m[1].toLowerCase() === 'odd' } : null;
}
export function conditionHoldsB132B(game, controllerId, effect, bindings) {
  if (effect.test === 'b132B-counters-parity') {
    const hit = locateCardInGame(game, bindings.sourceId);
    if (!hit) return false;
    const n = Object.values(hit.card.counters || {}).reduce((s, v) => s + Math.max(0, Number(v) || 0), 0);
    return (n % 2 === 1) === !!effect.odd;
  }
  if (effect.test === 'b132B-had-counters') return Object.values(bindings.eventCounters || {}).some(n => Number(n) > 0);
  if (effect.test === 'b132B-bound-not-named') {
    const hit = bindings[effect.bind] ? locateCardInGame(game, bindings[effect.bind]) : null;
    return !hit || String(definitionFor(game, hit.card)?.name || '') !== effect.name;
  }
  return undefined;
}

export function amountB132B(game, controllerId, amount) {
  if (amount.kind === 'b132B-unowned')
    return (playerOf(game, controllerId)?.deck?.battlefield || []).filter(c => (c.controllerId || controllerId) === controllerId && c.ownerId && c.ownerId !== controllerId).length;
  return 0;
}

/** Returns true when it handled the effect. */
export function applyB132B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  if (effect.kind === 'b132B-commanders-hand') {
    const me = playerOf(game, controllerId);
    const mine = c => (me?.commanders || []).some(k => k.cardId === c.definitionId) && !c.token && !c.companion;
    const ids = [...(me?.deck?.commandZone || []).filter(mine), ...(effect.graveyard ? (me?.deck?.graveyard || []).filter(mine) : [])].map(c => c.instanceId);
    for (const id of ids) moveCard(game, id, 'hand', { onEvent: emit });
    notes.push(ids.length ? `${ids.length} commander${ids.length === 1 ? '' : 's'} returned to hand.` : 'No commander to put into hand.');
    return true;
  }
  if (effect.kind === 'b132B-control-all') {
    const rows = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      if (isCreature(game, c) && subtypesOf(game, c).includes(effect.type) && (c.controllerId || p.playerId) !== controllerId) rows.push(c.instanceId);
    }
    for (const id of rows) notes.push(...applyFx([{ kind: 'gain-control', bind: '__b132B' }], { __b132B: id }));
    if (!rows.length) notes.push(`There is no ${effect.type} to gain control of.`);
    return true;
  }
  if (effect.kind === 'b132B-attach-all-equipment') {
    const me = playerOf(game, controllerId);
    const ids = (me?.deck?.battlefield || []).filter(c => /\bEquipment\b/.test(String(definitionFor(game, c)?.typeLine || '')) && (c.controllerId || controllerId) === controllerId && c.attachedTo !== bindings.sourceId).map(c => c.instanceId);
    for (const id of ids) notes.push(...applyFx([{ kind: 'attach', equipmentBind: '__b132Beq', creatureBind: 'sourceId' }], { __b132Beq: id }));
    if (!ids.length) notes.push('There is no Equipment to attach.');
    return true;
  }
  if (effect.kind === 'b132B-move-its-counters') {
    const id = bindings[effect.bind];
    const hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'battlefield') { notes.push('No creature was chosen to receive the counters.'); return true; }
    for (const [k, n] of Object.entries(bindings.eventCounters || {})) if (Number(n) > 0) notes.push(...applyFx([{ kind: 'counter', bind: '__b132Bt', counter: k, amount: Number(n) }], { __b132Bt: id }));
    return true;
  }
  if (effect.kind === 'b132B-mill-repeat') {
    const p = playerOf(game, bindings[effect.mill.bind]);
    if (!p) { notes.push('That player is no longer a legal target.'); return true; }
    const colorsOf = c => new Set(definitionFor(game, c)?.colors || []);
    for (let round = 0; round < 500; round++) {   // each round mills two cards, so it ends when the library is empty
      const top = (p.deck.remainingLibrary || []).slice(0, 2);
      notes.push(...applyFx([effect.mill]));
      const shares = top.length === 2 && [...colorsOf(top[0])].some(col => colorsOf(top[1]).has(col));
      if (!shares) break;
      notes.push('Two milled cards share a color: repeat.');
    }
    return true;
  }
  if (effect.kind === 'b132B-coin-destroy') {
    const rows = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      if (!isCreature(game, c)) continue;
      const subs = subtypesOf(game, c);
      if (effect.except.some(x => subs.includes(x))) continue;
      rows.push(c.instanceId);
    }
    for (const id of rows) {
      const heads = Math.random() < 0.5;
      emit({ type: 'coin-flipped', playerId: controllerId, controllerId, won: heads });
      if (!heads) notes.push(...applyFx([{ kind: 'destroy', bind: '__b132B' }], { __b132B: id }));
    }
    notes.push(`${rows.length} coin${rows.length === 1 ? '' : 's'} flipped.`);
    return true;
  }
  return false;
}
