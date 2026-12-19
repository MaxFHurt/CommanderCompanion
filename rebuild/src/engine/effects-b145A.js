// Phase 14 batch 35 (agent A): popular by-hand cards, in EDHREC order. All code here; effects.js has only hook lines.
//  - "one or two target X" (Predictive Preparations, Command of Unsummoning): read as "up to two target X" with a minimum of one target.
//  - "Each player / each opponent exiles two cards from their hand." (Mind Swords, Nicol Bolas, God-Pharaoh): each chooses their own cards.
//  - "Shuffle target nontoken permanent you control into its owner's library." (Rishadan Pawnshop)
//  - "This creature doesn't untap during your next untap step." (Arbalest Elite) and "SELF deals N damage to T and doesn't untap during
//    your next untap step." (Reveka, Wizard Savant)
//  - "Return target nonland permanent you control and target nonland permanent you don't control to their owners' hands." (Rite of Undoing):
//    two separate targets.
//  - "Remove a -1/-1 counter from each creature you control." (Heartmender)
import { locateCardInGame, definitionFor, moveCard } from './effects.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };

export const QUICK_B145A = /^(?:.*\bone or two target\b.*|each (?:player|opponent) exiles (?:a|an|one|two|three|\d+) cards? from their hand|shuffle target [a-z ]+ you control into its owner's library|(?:this creature|this artifact|[A-Z][\w'-]+) doesn't untap during your next untap step|[A-Z][\w'-]+ deals \w+ damage to .+ and doesn't untap during your next untap step|return target nonland permanent you control and target nonland permanent you don't control to their owners' hands|remove (?:a|one) -1\/-1 counter from each creature you control)$/i;

const shiftBinds = (obj, from, to) => JSON.parse(JSON.stringify(obj).split(`"${from}"`).join(`"${to}"`));

export function compileB145A(c, reqCount = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  // "one or two target X": the same reader as "up to two target X", but at least one target must be chosen.
  if (compileFn && /\bone or two target\b/i.test(t) && !/\band\/or\b|\bwithout\b|\beach of one or two targets\b/i.test(t)) {
    const r = compileFn(t.replace(/\bone or two target\b/i, 'up to two target').replace(/ to their owner's hand$/i, " to their owners' hands"), { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target' || r.requirements[0].max !== 2 || r.requirements[0].min !== 0) return null;
    const bind = `multi${reqCount}`, old = r.requirements[0].bind;
    const fx = shiftBinds(r.effects, old, bind), rq = shiftBinds(r.requirements, old, bind);
    rq[0].min = 1; rq[0].label = String(rq[0].label || '').replace(/^Choose up to /, 'Choose one or ');
    if (/^Choose one or two\b/.test(rq[0].label) === false) rq[0].label = 'Choose one or two targets';
    return { effects: fx, requirements: rq };
  }
  // "Each player exiles two cards from their hand."
  if ((m = t.match(/^each (player|opponent) exiles (a|an|one|two|three|\d+) cards? from their hand$/i))) {
    const amount = /^\d+$/.test(m[2]) ? Number(m[2]) : NUM[m[2].toLowerCase()], scope = m[1].toLowerCase() === 'player' ? 'each-player' : 'each-opponent';
    if (!amount) return null;
    const bind = `b145Acards${reqCount}`;
    return { effects: [{ kind: 'b145A-exile-hand', scope, amount, cardsBind: bind }], requirements: [{ kind: 'discard-cards', bind, playerBind: null, scope, amount }] };
  }
  // "Shuffle target nontoken permanent you control into its owner's library."
  if ((m = t.match(/^shuffle target ((?:nontoken )?(?:permanent|creature|artifact|enchantment|land))( you control) into its owner's library$/i))) {
    const scope = `target ${m[1].toLowerCase()}${m[2].toLowerCase()}`;
    return { effects: [{ kind: 'to-library', bind: `target${reqCount}`, position: 'shuffle', soft: true }], requirements: [{ kind: 'target', bind: `target${reqCount}`, scope, label: scope }] };
  }
  // "This creature doesn't untap during your next untap step." (a separate sentence after the ability's other effect)
  if (/^(?:this creature|this artifact|[A-Z][\w'-]+) doesn't untap during your next untap step$/i.test(t) && selfSubject(t.split(" doesn't")[0], sourceName))
    return { effects: [{ kind: 'skip-untap', bind: 'sourceId' }], requirements: [] };
  // "Reveka deals 2 damage to any target and doesn't untap during your next untap step."
  if (compileFn && (m = t.match(/^(.+? deals \w+ damage to .+?) and doesn't untap during your next untap step$/)) && selfSubject(m[1].split(' deals ')[0], sourceName)) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.some(e => e.kind === 'skip-untap')) return null;
    return { effects: [...r.effects, { kind: 'skip-untap', bind: 'sourceId' }], requirements: r.requirements };
  }
  // "Return target nonland permanent you control and target nonland permanent you don't control to their owners' hands." Two targets.
  if (/^return target nonland permanent you control and target nonland permanent you don't control to their owners' hands$/i.test(t)) {
    const a = `target${reqCount}`, b = `target${reqCount + 1}`;
    return { effects: [{ kind: 'bounce', bind: a }, { kind: 'bounce', bind: b }], requirements: [
      { kind: 'target', bind: a, scope: 'target nonland permanent you control', label: 'target nonland permanent you control' },
      { kind: 'target', bind: b, scope: "target nonland permanent you don't control", label: "target nonland permanent you don't control" }] };
  }
  if (/^remove (?:a|one) -1\/-1 counter from each creature you control$/i.test(t))
    return { effects: [{ kind: 'b145A-remove-counter-each', counter: '-1/-1' }], requirements: [] };
  return null;
}

// Only the permanent's own name (or "this creature") counts as the subject: a short name is the first word before a comma.
function selfSubject(subject, sourceName) {
  const s = String(subject || '').trim().toLowerCase(), full = String(sourceName || '').toLowerCase();
  if (/^this (?:creature|artifact)$/.test(s)) return true;
  if (!s || !full) return false;
  return s === full || s === full.split(',')[0].trim();
}

export function applyB145A(game, controllerId, effect, bindings, notes, emit) {
  if (effect.kind === 'b145A-exile-hand') {
    const players = (game.players || []).filter(p => !p.eliminated && (effect.scope === 'each-player' || p.playerId !== controllerId));
    const raw = bindings[effect.cardsBind] || {};
    for (const p of players) {
      let ids = Array.isArray(raw) ? raw : (raw[p.playerId] || []);
      if (!Array.isArray(ids)) ids = [ids];
      const need = Math.min(effect.amount, p.deck.hand.length);
      if (ids.length < need) throw new Error(`${p.displayName} must choose ${need} card${need === 1 ? '' : 's'} to exile from their hand.`);
      let n = 0;
      for (const id of ids.slice(0, need)) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'hand' || hit.player?.playerId !== p.playerId) throw new Error('A selected card is no longer in that player’s hand.');
        moveCard(game, id, 'exile', { onEvent: emit }); n++;
      }
      notes.push(`${p.displayName} exiles ${n} card${n === 1 ? '' : 's'} from their hand.`);
    }
    return true;
  }
  if (effect.kind === 'b145A-remove-counter-each') {
    let n = 0;
    const player = (game.players || []).find(p => p.playerId === controllerId);
    for (const c of player?.deck?.battlefield || []) {
      if (!/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''))) continue;
      if (Number(c.counters?.[effect.counter] || 0) <= 0) continue;
      c.counters[effect.counter] -= 1;
      if (c.counters[effect.counter] <= 0) delete c.counters[effect.counter];
      n++;
    }
    notes.push(`A ${effect.counter} counter is removed from ${n} creature${n === 1 ? '' : 's'}.`);
    return true;
  }
  return false;
}
