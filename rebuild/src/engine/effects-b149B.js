// Phase 14 batch 39 (agent B, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Radiance / same name: "SELF deals N damage to target creature and each other creature that shares a color with it" (Cleansing Beam,
//    Wojek Embermage, Brightflame + "You gain life equal to the damage dealt this way"); "… and each other creature with the same name as
//    that creature" (Izzet Staticaster, Homing Lightning). The group is fixed from the target as the spell resolves, before any damage.
//  - "Destroy/Exile target … if its power/toughness/mana value is less than or equal to the number of …" (Ghastly Demise, Rending Vines,
//    Unified Strike); "Destroy target nonland permanent if another permanent with the same name is on the battlefield. Draw a card." (Winnow)
//  - "Destroy/Exile target …. <gain life | draw X and lose X> equal to the number of counters on it" (Flay Essence, Parting Thoughts):
//    the counters are counted as the target is before it goes.
//  - "SELF deals N damage to target player [or planeswalker] and M damage to each creature that player [or that planeswalker's controller]
//    controls" (Radiating Lightning, Chandra's Fury)
//  - "It/he/this creature deals N damage to target creature and N damage to you / that creature's controller [, where X is the number of …]"
//    (Forge Devil, Shocker, Sparksmith): read as two sentences
//  - "Create a A token, a B token, and a C token." (Bestial Menace)
import { definitionFor, locateCardInGame, resolveAmount, catalogHelpers as H } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const escRx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const alive = game => (game.players || []).filter(p => !p.eliminated);
const isCreatureCard = (game, c) => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''));

/** The amount a "the number of …" phrase compiles to (through a plain draw, so the older count readers do the work). */
function countAmount(phrase, compileFn, sourceName) {
  const r = compileFn(`Draw cards equal to ${phrase}.`, { sourceName });
  const e = r?.effects?.[0];
  if (!ok(r) || r.effects.length !== 1 || e.kind !== 'draw' || !e.amount || typeof e.amount !== 'object' || (r.requirements || []).length) return null;
  return e.amount;
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB149B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const nm = String(sourceName || '').trim();
  const SELF = `(?:this (?:creature|permanent|spell|card)|test card${nm ? `|${escRx(nm.toLowerCase())}|${escRx(nm.split(',')[0].toLowerCase())}` : ''})`;
  const sl = s.toLowerCase();
  const src = nm || 'This spell';
  // --- Radiance / same-name group damage
  if ((m = sl.match(new RegExp(`^(?:radiance\\s*[—-]\\s*)?${SELF} deals (\\d+|x) damage to target creature and each other creature (that shares a color with it|with the same name as that creature)\\.?( you gain life equal to the damage dealt this way\\.?)?$`, 'i')))) {
    const r = compileFn(`This spell deals ${/^x$/i.test(m[1]) ? 'X' : m[1]} damage to target creature.`, { sourceName });
    const d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'damage' || !r.requirements.some(q => q.kind === 'target' && q.bind === d.bind) || r.requirements.some(q => !(q.kind === 'target' && q.bind === d.bind) && !(q.kind === 'number' && q.bind === 'X')) || (m[3] && /with the same name/.test(m[2]))) return null;
    return { effects: [{ kind: 'b149B-radiance', amount: d.amount, bind: d.bind, mode: /color/.test(m[2]) ? 'color' : 'name', gain: !!m[3], sourceName: d.sourceName || src }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- "Destroy/Exile target … if its <stat> is <cmp> the number of …" (+ an unconditional rest)
  if (!/mana spent to cast/i.test(s) && (m = s.match(/^((?:destroy|exile) target [^.]*?) if its (power|toughness|mana value) is (less than or equal to|less than|greater than or equal to|greater than) (the number of [^.]+?)\.(?: (.+))?$/i))) {
    const base = compileFn(`${m[1]}.`, { sourceName });
    const b = base?.effects?.[0];
    const amount = countAmount(m[4], compileFn, sourceName);
    if (!ok(base) || base.effects.length !== 1 || !['destroy', 'exile'].includes(b.kind) || !b.bind || base.requirements.length !== 1 || base.requirements[0].bind !== b.bind || !amount) return null;
    let rest = { effects: [], requirements: [] };
    if (m[5]) { rest = compileFn(m[5], { sourceName }); if (!ok(rest) || rest.requirements.length) return null; }
    const op = /^less than or equal/i.test(m[3]) ? 'le' : /^less/i.test(m[3]) ? 'lt' : /^greater than or equal/i.test(m[3]) ? 'ge' : 'gt';
    return { effects: [{ kind: 'condition', test: 'b149B-cmp', stat: m[2].toLowerCase(), op, amount, bind: b.bind, skip: 1 }, b, ...rest.effects], requirements: base.requirements, unsupported: [], supported: true };
  }
  // --- Winnow
  if ((m = s.match(/^((?:destroy|exile) target [^.]*?) if another permanent with the same name is on the battlefield\.(?: (.+))?$/i))) {
    const base = compileFn(`${m[1]}.`, { sourceName });
    const b = base?.effects?.[0];
    if (!ok(base) || base.effects.length !== 1 || !['destroy', 'exile'].includes(b.kind) || !b.bind || base.requirements.length !== 1 || base.requirements[0].bind !== b.bind) return null;
    let rest = { effects: [], requirements: [] };
    if (m[2]) { rest = compileFn(m[2], { sourceName }); if (!ok(rest) || rest.requirements.length) return null; }
    return { effects: [{ kind: 'condition', test: 'b149B-same-name', bind: b.bind, skip: 1 }, b, ...rest.effects], requirements: base.requirements, unsupported: [], supported: true };
  }
  // --- Flay Essence / Parting Thoughts: the counters the target had
  if ((m = s.match(/^((?:destroy|exile) target [^.]*?)\. (you gain life equal to the number of counters on (?:it|that (?:creature|permanent))|you draw x cards and you lose x life, where x is the number of counters on (?:it|that (?:creature|permanent)))\.?$/i))) {
    const base = compileFn(`${m[1]}.`, { sourceName });
    const b = base?.effects?.[0];
    if (!ok(base) || base.effects.length !== 1 || !['destroy', 'exile'].includes(b.kind) || !b.bind || base.requirements.length !== 1 || base.requirements[0].bind !== b.bind) return null;
    const amt = { kind: 'b149B-bound', key: 'b149Bcounters' };
    const after = /^you gain/i.test(m[2]) ? [{ kind: 'life', scope: 'you', amount: amt, deltaSign: 1 }] : [{ kind: 'draw', scope: 'you', amount: amt }, { kind: 'life', scope: 'you', amount: amt, deltaSign: -1 }];
    return { effects: [{ kind: 'b149B-remember-counters', bind: b.bind }, b, ...after], requirements: base.requirements, unsupported: [], supported: true };
  }
  // --- Radiating Lightning / Chandra's Fury
  if ((m = sl.match(new RegExp(`^${SELF} deals (\\d+) damage to target player( or planeswalker)? and (?:(\\d+) damage to )?each creature that (?:player|player or that planeswalker's controller) controls\\.?$`, 'i')))) {
    if (!!m[2] !== /planeswalker's controller/.test(sl)) return null;
    if (!m[3] && m[2]) return null;   // "… target player or planeswalker and each creature …" (one amount) stays with b127C-burn-all
    const r = compileFn(`This spell deals ${m[1]} damage to target player${m[2] || ''}.`, { sourceName });
    const d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'damage' || r.requirements.length !== 1 || r.requirements[0].bind !== d.bind) return null;
    return { effects: [{ kind: 'b149B-damage-and-each', a: Number(m[1]), b: Number(m[3] ?? m[1]), bind: d.bind, sourceName: d.sourceName || src }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Forge Devil / Shocker / Sparksmith
  if ((m = sl.match(new RegExp(`^(?:it|he|she|${SELF}) deals (\\d+|x) damage to target creature and (\\d+|x) damage to (you|that creature's controller|its controller)(?:, where x is (the number of [^.]+?))?\\.?$`, 'i')))) {
    const x1 = /^x$/i.test(m[1]), x2 = /^x$/i.test(m[2]);
    if (x1 !== x2 || (x1 && !m[4]) || (!x1 && m[4])) return null;
    const amount = x1 ? countAmount(m[4], compileFn, sourceName) : null;
    if (x1 && !amount) return null;
    const who = m[3] === 'you' ? 'you' : "that creature's controller";
    const r = compileFn(`This creature deals ${x1 ? 1 : m[1]} damage to target creature. This creature deals ${x1 ? 1 : m[2]} damage to ${who}.`, { sourceName });
    const fx = r?.effects || [];
    const dmg = fx.filter(e => e.kind === 'damage');
    if (!ok(r) || dmg.length !== 2 || fx.length !== (who === 'you' ? 2 : 3) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.requirements[0].bind !== dmg[0].bind || /\band\b/.test(r.requirements[0].scope)) return null;
    if (who !== 'you' && (fx[0].kind !== 'remember-controller' || dmg[1].bind !== fx[0].as)) return null;
    if (x1) for (const e of dmg) e.amount = amount;
    return { effects: fx, requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Bestial Menace: three different tokens in one sentence
  if ((m = s.match(/^create (an? [^,]+? token), (an? [^,]+? token),? and (an? [^,]+? token)\.?$/i))) {
    const parts = [m[1], m[2], m[3]].map(p => compileFn(`Create ${p}.`, { sourceName }));
    if (!parts.every(r => ok(r) && r.effects.length === 1 && r.effects[0].kind === 'create-token' && !(r.requirements || []).length)) return null;
    return { effects: parts.map(r => r.effects[0]), requirements: [], unsupported: [], supported: true };
  }
  return null;
}

/** resolveAmount: a number remembered in the bindings. */
export function amountB149B(game, controllerId, amount, bindings) {
  if (amount.kind === 'b149B-bound') return Math.max(0, Number(bindings[amount.key] || 0));
  return 0;
}

/** conditionHolds hook: undefined when the test is not ours. */
export function conditionHoldsB149B(game, controllerId, effect, bindings) {
  if (effect.test === 'b149B-cmp') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    const d = hit && definitionFor(game, hit.card);
    if (!d) return false;
    const v = effect.stat === 'power' ? effectivePower(hit.card, d, game) : effect.stat === 'toughness' ? effectiveToughness(hit.card, d, game) : Number(d.manaValue ?? d.cmc ?? 0);
    const n = Number(resolveAmount(game, controllerId, effect.amount, bindings) || 0);
    return effect.op === 'le' ? v <= n : effect.op === 'lt' ? v < n : effect.op === 'ge' ? v >= n : v > n;
  }
  if (effect.test === 'b149B-same-name') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    const d = hit && definitionFor(game, hit.card);
    if (!d) return false;
    return alive(game).some(p => (p.deck?.battlefield || []).some(c => c.instanceId !== id && String(definitionFor(game, c)?.name || '') === String(d.name || '')));
  }
  return undefined;
}

export function applyB149B(game, controllerId, effect, bindings, notes) {
  const dmg = (id, amount) => {
    const b = { ...bindings, b149Hit: id };
    notes.push(...H.applyEffectsUnsafe(game, controllerId, [{ kind: 'damage', amount, bind: 'b149Hit', sourceName: effect.sourceName }], b));
    return Number(b.damageDealt || 0);
  };
  switch (effect.kind) {
    case 'b149B-radiance': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      const d = definitionFor(game, hit.card);
      const ids = [id];
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) {
        if (c.instanceId === id || !isCreatureCard(game, c)) continue;
        const cd = definitionFor(game, c);
        if (effect.mode === 'color' ? (cd?.colors || []).some(k => (d?.colors || []).includes(k)) : String(cd?.name || '') === String(d?.name || '')) ids.push(c.instanceId);
      }
      let total = 0;
      for (const x of ids) { if (locateCardInGame(game, x)?.zone === 'battlefield') total += dmg(x, effect.amount); }
      if (effect.gain && total > 0) notes.push(...H.applyEffectsUnsafe(game, controllerId, [{ kind: 'life', scope: 'you', amount: total, deltaSign: 1 }], { ...bindings }));
      return true;
    }
    case 'b149B-remember-counters': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
      bindings.b149Bcounters = hit ? Object.values(hit.card.counters || {}).reduce((a, v) => a + Number(v || 0), 0) : 0;
      return true;
    }
    case 'b149B-damage-and-each': {
      const tid = [].concat(bindings[effect.bind] || [])[0];
      const pl = alive(game).find(p => p.playerId === tid);
      const hit = !pl && tid ? locateCardInGame(game, tid) : null;
      const ownerId = pl ? pl.playerId : hit?.zone === 'battlefield' ? (hit.card.controllerId || hit.player?.playerId) : null;
      if (!ownerId) { notes.push('The target is no longer there.'); return true; }
      dmg(tid, effect.a);
      const owner = game.players.find(p => p.playerId === ownerId);
      const ids = (owner?.deck?.battlefield || []).filter(c => (c.controllerId || owner.playerId) === owner.playerId && isCreatureCard(game, c)).map(c => c.instanceId);
      for (const x of ids) if (locateCardInGame(game, x)?.zone === 'battlefield') dmg(x, effect.b);
      return true;
    }
    default: return false;
  }
}
