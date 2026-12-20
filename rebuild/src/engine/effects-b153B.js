// Phase 15 batch 43 (agent B, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Exponential Growth: "Until end of turn, double target creature's power X times."
//  - Vile Mutilator: "Each opponent sacrifices a nontoken enchantment of their choice, then sacrifices a nontoken creature of their choice."
//  - Scrap Mastery: "Each player exiles all artifact cards from their graveyard, then sacrifices all artifacts they control, then puts all cards they exiled this way onto the battlefield."
//  - Anax, Hardened in the Forge: "… If the creature had power 4 or greater, create two of those tokens instead."
//  - Tomik, Wielder of Law: "if two or more of those creatures are attacking you and/or planeswalkers you control, that opponent loses 3 life and you draw a card."
//  - Surge of Brilliance: "Draw a card for each spell you've cast this turn from anywhere other than your hand."
//  - Molten-Core Maestro: "add an amount of {R} equal to this creature's power." (the mana-spent condition was already read)
//  - Slime Against Humanity: "Put X +1/+1 counters on it, where X is two plus the total number of cards you own in exile and in your graveyard that are Oozes or are named …"
import { CREATURE_TYPES } from '../data/creature-types.js';
import { definitionFor, locateCardInGame, moveCard, cardMatchesFilter, compileEffectText } from './effects.js';
import { effectivePower } from './combat.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const typesOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('—')[0];
const esc = t => String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB153B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Exponential Growth: X is chosen as the spell is cast ({X}{X}); each doubling reads the power as it is then.
  if ((m = s.match(/^until end of turn, double target creature'?s power x times\.?$/i))) {
    const r = compileFn('Double target creature\'s power until end of turn.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'double-power' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'b153B-double-x-times', bind: e.bind }], r.requirements);
  }
  // --- Vile Mutilator: two separate sacrifices by each opponent (an enchantment first, then a creature).
  if ((m = s.match(/^each opponent sacrifices (an? [a-z]+ [a-z]+) of their choice, then sacrifices (an? [a-z]+ [a-z]+) of their choice\.?$/i)) && m[1].toLowerCase() !== m[2].toLowerCase()) {
    const r = compileFn(`Each opponent sacrifices ${m[1]} of their choice. Each opponent sacrifices ${m[2]} of their choice.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.requirements.length !== 2 || r.effects.some(e => e.kind !== 'sacrifice-many' || e.scope !== 'each-opponent' || e.amount !== 1)
      || r.effects[0].bind === r.effects[1].bind || r.requirements.some(q => q.kind !== 'card-selection')) return null;
    // one effect for both steps: the creature picked in advance may already be gone (an enchantment creature sacrificed first)
    return done([{ kind: 'b153B-sacrifice-pair', first: { filter: r.effects[0].filter, bind: r.effects[0].bind }, second: { filter: r.effects[1].filter, bind: r.effects[1].bind } }], r.requirements);
  }
  // --- Scrap Mastery
  if (/^each player exiles all artifact cards from their graveyard, then sacrifices all artifacts they control, then puts all cards they exiled this way onto the battlefield\.?$/i.test(s))
    return done([{ kind: 'b153B-scrap-mastery' }]);
  // --- Anax: a token (or two when the dead creature had power N or more)
  if ((m = s.match(/^(create (?:a|an|one) .+?) if the creature had power (\d+) or greater, create two of those tokens instead\.?$/i))) {
    const r = compileFn(m[1], { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'create-token' || e.amount !== 1 || r.requirements.length) return null;
    return done([{ ...e, amount: { kind: 'b153B-last-power-ge', n: Number(m[2]), yes: 2, no: 1 } }]);
  }
  // --- Magmatic Hellkite: the destroyed land's controller fetches a basic land, tapped and stunned (mandatory search, like Winds of Abandon)
  if (/^destroy target nonbasic land an opponent controls\. its controller searches their library for a basic land card, puts it onto the battlefield tapped with a stun counter on it, then shuffles\.?$/i.test(s)) {
    const r = compileFn('Destroy target nonbasic land an opponent controls.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].bind !== e.bind) return null;
    return done([e, { kind: 'their-search', bind: e.bind, filter: 'basic land', tapped: true, optional: false, stun: true }], r.requirements);
  }
  // --- Rendmaw, Creaking Nest: the tokens made by this very resolution are goaded by you, with no end
  if ((m = s.match(/^(each player creates .+?)\. the tokens are goaded for the rest of the game\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length || !/^(?:for-each-player|create-token)$/.test(r.effects[0].kind)) return null;
    return done([{ kind: 'b153B-mark-created' }, r.effects[0], { kind: 'b153B-goad-created' }]);
  }
  // --- Oversimplify: exile all creatures; each player's Fractal gets counters equal to the power of their creatures exiled
  if (/^exile all creatures\. each player creates a 0\/0 green and blue fractal creature token and puts a number of \+1\/\+1 counters on it equal to the total power of creatures they controlled that were exiled this way\.?$/i.test(s))
    return done([{ kind: 'b153B-oversimplify' }]);
  // --- Nissa, Steward of Elements (-6): untap up to N target lands, they become N/N creatures until end of turn (still lands)
  if ((m = s.match(/^untap up to (one|two|three) target lands you control\. they become (\d+)\/(\d+) ([A-Z][a-z]+) creatures with ((?:[a-z]+)(?:(?:, | and |, and )[a-z]+)*) until end of turn\. they'?re still lands\.?$/i))) {
    const u = compileFn(`Untap up to ${m[1]} target lands you control.`, { sourceName });
    const a = compileFn(`Target land you control becomes a ${m[2]}/${m[3]} ${m[4]} creature with ${m[5]} until end of turn. It's still a land.`, { sourceName });
    const ue = u?.effects?.[0], ae = a?.effects?.[0];
    if (!ok(u) || !ok(a) || u.effects.length !== 1 || ue.kind !== 'untap-many' || u.requirements.length !== 1 || u.requirements[0].kind !== 'multi-target'
      || a.effects.length !== 1 || ae.kind !== 'animate' || ae.expires !== 'cleanup' || !ae.keywords?.length || ae.keywords.some(k => !/^(?:Flying|Haste|Trample|Vigilance|Reach|Menace|Lifelink|Deathtouch|First strike|Double strike|Indestructible)$/i.test(k))) return null;
    return done([ue, { kind: 'b153B-animate-each', bind: ue.bind, animate: ae }], u.requirements);
  }
  // --- Aggressive Biomancy: X token copies that each have a quoted "When this token enters, …" trigger
  if ((m = s.match(/^create (x|one|two|three|a|an) tokens? that are copies of (target creature you control), except (?:they|it) ha(?:ve|s) "(when this token enters, it fights up to one target creature you don'?t control\.?)"\.?$/i))) {
    const r = compileFn(`Create ${m[1]} ${/^(x|two|three)$/i.test(m[1]) ? 'tokens' : 'token'} that ${/^(x|two|three)$/i.test(m[1]) ? 'are copies' : 'is a copy'} of ${m[2]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1) return null;
    const e = r.effects[0], inner = e.kind === 'b150C-times' ? e.fx : [e];
    if (!inner || inner.length !== 1 || inner[0].kind !== 'copy-token' || inner[0].except) return null;
    const patched = { ...inner[0], except: { extraText: m[3].replace(/\.?$/, '.') } };
    return done([e.kind === 'b150C-times' ? { ...e, fx: [patched] } : patched], r.requirements);
  }
  // --- Tomik: the attackers of one declaration (event attacks), counted when the trigger resolves
  if ((m = s.match(/^if (two|three) or more of those creatures are attacking you and\/or planeswalkers you control, (that opponent|that player) (loses \d+ life(?: and you draw a card)?)\.?$/i))) {
    const r = compileFn(`That player ${m[3]}.`, { sourceName });
    if (!ok(r) || r.requirements.length) return null;
    return done([{ kind: 'condition', test: 'b153B-attackers-at-me', min: NUMW[m[1].toLowerCase()], skip: r.effects.length }, ...r.effects]);
  }
  return null;
}

/** Single clause reader (called from compileSingleClauseRaw). Returns {effects, requirements} or null. */
export function compileClauseB153B(clause, reqCount, sourceName = 'This card') {
  const c = norm(clause).replace(/^paradox — /i, '');
  let m;
  // --- deck-building reminder (Slime Against Humanity): no game effect
  if (/^a deck can have any number of cards named [^.]+\.?$/i.test(c)) return { effects: [], requirements: [] };
  // --- Baron Strucker: "you may have it connive" = the creature that entered connives ("Do this only once each turn" is the trigger's once-per-turn limit, read in triggers.js)
  if (reqCount === 0 && /^(?:you may )?have it connive\.?$/i.test(c)) {   // with an earlier target in the same text, "it" could be that target: left by hand
    const r = compileEffectText('It connives.', { sourceName });
    if (!ok(r) || r.effects.length !== 3 || r.effects[2].kind !== 'connive-counters' || r.effects[2].bind !== 'eventCard') return null;
    return { effects: r.effects, requirements: r.requirements };
  }
  // --- Liliana, Untouched by Death (-3): graveyard casting this turn, only spells of one real creature type (casting.js reads the permission's subtype)
  if ((m = c.match(/^you may cast ([A-Z][a-z]+) spells from your graveyard this turn\.?$/i)) && CREATURE_TYPES.includes(m[1][0].toUpperCase() + m[1].slice(1)) && m[1][0] === m[1][0].toUpperCase())
    return { effects: [{ kind: 'grant-cast-zone', zone: 'graveyard', expires: 'cleanup', subtype: m[1] }], requirements: [] };
  // --- Surge of Brilliance
  if (/^draw a card for each spell you'?ve cast this turn from anywhere other than your hand\.?$/i.test(c))
    return { effects: [{ kind: 'draw', scope: 'you', amount: { kind: 'spells-cast-this-turn', notFromHand: true } }], requirements: [] };
  // --- Molten-Core Maestro
  if (/^add an amount of \{([WUBRG])\} equal to (?:this creature|this permanent)'?s power\.?$/i.test(c)) {
    const col = c.match(/\{([WUBRG])\}/i)[1].toUpperCase();
    return { effects: [{ kind: 'add-mana', amount: { kind: 'source-power' }, color: col, colorBind: null }], requirements: [] };
  }
  // --- Slime Against Humanity: the token made just before gets the counters
  if ((m = c.match(/^put x \+1\/\+1 counters on it, where x is (two|one|three) plus the total number of cards you own in exile and in your graveyard that are ([A-Z][a-z]+)s or are named (.+?)\.?$/i)) && m[3] === sourceName) {
    return { effects: [{ kind: 'set-x', amount: { kind: 'b153B-owned-ex-gy', base: NUMW[m[1].toLowerCase()], subtype: m[2], name: m[3] } }, { kind: 'counter', bind: '__lastMade', counter: '+1/+1', amount: 'X' }], requirements: [] };
  }
  return null;
}

/** Amounts. */
export function amountB153B(game, controllerId, amount, bindings = {}) {
  if (amount.kind === 'b153B-last-power-ge') {
    const p = Number(bindings.eventLast?.power);
    return Number.isFinite(p) && p >= amount.n ? amount.yes : amount.no;
  }
  if (amount.kind === 'b153B-owned-ex-gy') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    let n = Number(amount.base || 0);
    const subtype = new RegExp(`\\b${esc(amount.subtype)}\\b`, 'i');
    for (const c of [...(me?.deck?.graveyard || []), ...(me?.deck?.exile || [])]) {   // cards you own live in your own zones
      const d = definitionFor(game, c);
      if (!d || c.token) continue;   // tokens are not cards
      if (d.name === amount.name || subtype.test(String(d.typeLine || '').split('—')[1] || '')) n++;
    }
    return n;
  }
  return 0;
}

export function conditionHoldsB153B(game, controllerId, effect, bindings) {
  if (typeof effect.test !== 'string' || !effect.test.startsWith('b153B-')) return undefined;
  if (effect.test === 'b153B-attackers-at-me') {
    // attacking you, or a planeswalker you control (a battle is not either)
    const n = (bindings.eventAttacksB149C || []).filter(a => {
      if (a.defenderId !== controllerId) return false;
      if (!a.targetId) return true;
      const t = locateCardInGame(game, a.targetId);
      return !!t && /\bPlaneswalker\b/.test(typesOf(game, t.card));
    }).length;
    return n >= Number(effect.min || 2);
  }
  return undefined;
}

export function applyB153B(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b153B-')) return false;

  if (k === 'b153B-double-x-times') {
    const id = bindings[effect.bind], hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'battlefield') { notes.push('The target is gone, so its power is not doubled.'); return true; }
    const x = Math.max(0, Math.min(40, Number(bindings.X ?? bindings.x ?? 0) || 0));
    hit.card.temporaryEffects = hit.card.temporaryEffects || [];
    for (let i = 0; i < x; i++) {
      const cur = effectivePower(hit.card, definitionFor(game, hit.card), game);
      hit.card.temporaryEffects.push({ kind: 'pt', power: cur, toughness: 0, expires: 'cleanup' });
    }
    notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'}'s power is doubled ${x} time${x === 1 ? '' : 's'}.`);
    return true;
  }

  if (k === 'b153B-sacrifice-pair') {
    for (const p of (game.players || []).filter(x => x.playerId !== controllerId && !x.eliminated)) {
      for (const [i, step] of [effect.first, effect.second].entries()) {
        const legal = c => c && cardMatchesFilter(game, c, step.filter) && (c.controllerId || p.playerId) === p.playerId;
        const pool = (p.deck?.battlefield || []).filter(legal);
        if (!pool.length) continue;   // nothing to sacrifice: as many as they can
        const raw = bindings[step.bind] || {};
        const ids = Array.isArray(raw) ? raw : (raw[p.playerId] || []);
        let pick = ids.length ? locateCardInGame(game, ids[0]) : null;
        if (pick && !(pick.zone === 'battlefield' && legal(pick.card))) pick = null;
        if (!pick && i === 0) throw new Error(`${p.displayName} must choose a permanent to sacrifice.`);
        let card = pick?.card;
        if (!card) {   // the second choice was already sacrificed by the first step: the weakest legal one goes instead
          card = [...pool].sort((a, b) => Number(definitionFor(game, a)?.manaValue ?? definitionFor(game, a)?.cmc ?? 0) - Number(definitionFor(game, b)?.manaValue ?? definitionFor(game, b)?.cmc ?? 0))[0];
        }
        notes.push(`${p.displayName} sacrifices ${definitionFor(game, card)?.name || 'a permanent'}.`);
        moveCard(game, card.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      }
    }
    return true;
  }

  if (k === 'b153B-mark-created') { bindings.b153BMark = (bindings.lastCreated || []).length; return true; }
  if (k === 'b153B-goad-created') {
    let n = 0;
    for (const id of (bindings.lastCreated || []).slice(Number(bindings.b153BMark || 0))) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'goad', by: controllerId, expires: 'forever' }];
      n++;
    }
    notes.push(`${n} token${n === 1 ? ' is' : 's are'} goaded for the rest of the game.`);
    return true;
  }

  if (k === 'b153B-animate-each') {
    for (const id of (Array.isArray(bindings[effect.bind]) ? bindings[effect.bind] : [bindings[effect.bind]].filter(Boolean))) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      bindings.b153Btmp = id;
      run([{ ...effect.animate, bind: 'b153Btmp' }]);
    }
    return true;
  }

  if (k === 'b153B-oversimplify') {
    const list = game.players || [], start = Math.max(0, list.findIndex(p => p.playerId === controllerId));
    const order = [];
    for (let i = 0; i < list.length; i++) { const p = list[(start + i) % list.length]; if (!p.eliminated) order.push(p); }
    const power = new Map(order.map(p => [p.playerId, 0]));
    let n = 0;
    for (const p of order) for (const c of [...(p.deck?.battlefield || [])]) {
      const d = definitionFor(game, c);
      if (!/\bCreature\b/.test(String(d?.typeLine || '').split('—')[0])) continue;
      const who = c.controllerId || p.playerId;
      power.set(who, (power.get(who) || 0) + Math.max(0, Number(effectivePower(c, d, game) || 0)));
      moveCard(game, c.instanceId, 'exile', { onEvent: emit });
      n++;
    }
    notes.push(`${n} creature${n === 1 ? ' is' : 's are'} exiled.`);
    for (const p of order) {
      const amt = power.get(p.playerId) || 0;
      run([{ kind: 'create-token', amount: 1, power: 0, toughness: 0, name: 'Fractal', typeLine: 'Token Creature — Fractal', keywords: [], colors: ['G', 'U'] }, ...(amt ? [{ kind: 'counter', bind: '__lastMade', counter: '+1/+1', amount: amt }] : [])], p.playerId);
    }
    return true;
  }

  if (k === 'b153B-scrap-mastery') {
    const order = [], list = game.players || [];
    const start = Math.max(0, list.findIndex(p => p.playerId === controllerId));
    for (let i = 0; i < list.length; i++) { const p = list[(start + i) % list.length]; if (!p.eliminated) order.push(p); }
    const exiled = new Map();
    for (const p of order) {
      const mine = [];
      for (const c of [...(p.deck?.graveyard || [])]) {
        if (!/\bArtifact\b/.test(typesOf(game, c))) continue;
        moveCard(game, c.instanceId, 'exile', { onEvent: emit });
        mine.push(c.instanceId);
      }
      exiled.set(p.playerId, mine);
    }
    let sac = 0;
    for (const p of order) for (const c of [...(p.deck?.battlefield || [])]) {
      if (!/\bArtifact\b/.test(typesOf(game, c)) || (c.controllerId || p.playerId) !== p.playerId) continue;
      moveCard(game, c.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      sac++;
    }
    let back = 0;
    for (const p of order) for (const id of exiled.get(p.playerId) || []) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'exile') continue;
      moveCard(game, id, 'battlefield', { controllerId: p.playerId, onEvent: emit });
      back++;
    }
    notes.push(`${sac} artifact${sac === 1 ? ' is' : 's are'} sacrificed; ${back} artifact card${back === 1 ? ' returns' : 's return'} from exile.`);
    return true;
  }
  return false;
}
