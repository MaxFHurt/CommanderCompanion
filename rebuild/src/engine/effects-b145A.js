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
import { cardHasKeyword, effectivePower } from './combat.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };

export const QUICK_B145A = /^(?:.*\bone or two target\b.*|each (?:player|opponent) exiles (?:a|an|one|two|three|\d+) cards? from their hand|shuffle target [a-z ]+ you control into its owner's library|(?:this creature|this artifact|[A-Z][\w'-]+) doesn't untap during your next untap step|[A-Z][\w'-]+ deals \w+ damage to .+ and doesn't untap during your next untap step|return target nonland permanent you control and target nonland permanent you don't control to their owners' hands|remove (?:a|one) -1\/-1 counter from each creature you control|prevent all damage one or two target creatures would deal this turn|prevent all damage that would be dealt to you this turn by creatures with flying|move a \+1\/\+1 counter from this enchantment onto target creature|put target card from an opponent's graveyard on the bottom of their library|(?:you may )?return target creature to its owner's hand if its power is less than this creature's power|(?:you may )?shuffle (?:this creature|[A-Z][\w',-]+(?: [A-Za-z',-]+)*) into your library)$/i;

const shiftBinds = (obj, from, to) => JSON.parse(JSON.stringify(obj).split(`"${from}"`).join(`"${to}"`));


function oneOrTwo(r, reqCount) {
  const bind = `multi${reqCount}`, old = r.requirements[0].bind;
  const fx = shiftBinds(r.effects, old, bind), rq = shiftBinds(r.requirements, old, bind);
  rq[0].min = 1; rq[0].label = String(rq[0].label || '').replace(/^Choose up to /, 'Choose one or ');
  if (/^Choose one or two\b/.test(rq[0].label) === false) rq[0].label = 'Choose one or two targets';
  return { effects: fx, requirements: rq };
}

export function compileB145A(c, reqCount = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  // "one or two target X": the same reader as "up to two target X", but at least one target must be chosen.
  if (compileFn && /\bone or two target\b/i.test(t) && !/\band\/or\b|\bwithout\b|\beach of one or two targets\b/i.test(t)) {
    const r = compileFn(t.replace(/\bone or two target\b/i, 'up to two target').replace(/ to their owner's hand$/i, " to their owners' hands"), { sourceName });
    if (ok(r) && r.requirements.length === 1 && r.requirements[0].kind === 'multi-target' && r.requirements[0].max === 2 && r.requirements[0].min === 0) return oneOrTwo(r, reqCount);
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
  // Soul Parry: one shield per chosen creature (at least one, at most two).
  if (/^prevent all damage one or two target creatures would deal this turn$/i.test(t)) {
    const bind = `multi${reqCount}`;
    return { effects: [{ kind: 'b145A-shield-multi', bind }], requirements: [{ kind: 'multi-target', bind, scope: 'target creature', min: 1, max: 2, label: 'Choose one or two creatures' }] };
  }
  // Scarecrow: damage to you from creatures that have flying (checked as each source deals damage).
  if (/^prevent all damage that would be dealt to you this turn by creatures with flying$/i.test(t))
    return { effects: [{ kind: 'b145A-shield-flying' }], requirements: [] };
  // Afiya Grove: the Enchantment reads like the Artifact wording of the shared reader.
  if (compileFn && /^move a \+1\/\+1 counter from this enchantment onto target creature$/i.test(t)) {
    const r = compileFn(t.replace(/this enchantment/i, 'this artifact'), { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b114-move-counter' || r.effects[0].from !== 'self') return null;
    return { effects: shiftBinds(r.effects, 'target0', `target${reqCount}`), requirements: shiftBinds(r.requirements, 'target0', `target${reqCount}`) };
  }
  // Landscaper Colos: the card goes to the bottom of ITS OWNER'S library (the opponent's).
  if (/^put target card from an opponent's graveyard on the bottom of their library$/i.test(t)) {
    const bind = `grave${reqCount}`;
    return { effects: [{ kind: 'move-zone', bind, to: 'library', position: 'bottom' }], requirements: [{ kind: 'graveyard-target', bind, scope: "target card from an opponent's graveyard", label: "target card from an opponent's graveyard" }] };
  }
  // Sage-Eye Avengers: the target is chosen when the ability goes on the stack; the comparison is made as it resolves.
  if ((m = t.match(/^(you may )?return target creature to its owner's hand if its power is less than this creature's power$/i))) {
    const bind = `target${reqCount}`, yn = `mayDo${reqCount + 1}`;
    const body = [{ kind: 'condition', test: 'b145A-power-less', bind, skip: 1 }, { kind: 'bounce', bind }];
    const rq = [{ kind: 'target', bind, scope: 'target creature', label: 'target creature' }];
    if (!m[1]) return { effects: body, requirements: rq };
    return { effects: [{ kind: 'condition', test: 'chosen', bind: yn, skip: 2 }, ...body], requirements: [...rq, { kind: 'yes-no', bind: yn, label: "Return the creature if its power is less than this creature's power?" }] };
  }
  // "shuffle Guan Yu into your library" (a dies-style trigger: the card is in the graveyard by then; the shared reader handles every zone)
  if ((m = t.match(/^(you may )?shuffle (this creature|.+?) into your library$/i)) && selfSubject(m[2], sourceName)) {
    if (!m[1]) return { effects: [{ kind: 'self-shuffle-into-library' }], requirements: [] };
    const bind = `mayDo${reqCount}`;
    return { effects: [{ kind: 'condition', test: 'chosen', bind, skip: 1 }, { kind: 'self-shuffle-into-library' }], requirements: [{ kind: 'yes-no', bind, label: `Shuffle ${m[2]} into your library?` }] };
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

const sameCount = (parts) => (parts || []).reduce((n, p) => n + (p.requirements || []).length, 0);
/** Two sentences: "Target creature gets -2/-2 until end of turn. It gets an additional -1/-1 until end of turn for each Desert you control." (Desert's Due) */
export function compileSeqB145A(clauses, i, parts = [], sourceName = 'This card', compileFn) {
  const a = clean(clauses[i]), b = clean(clauses[i + 1] || ''); let m;
  if (!compileFn || !(m = b.match(/^it gets an additional ([+-]\d+)\/([+-]\d+) until end of turn for each ([A-Za-z ]+? you control)$/i))) return null;
  if (!/^target creature gets [+-]\d+\/[+-]\d+ until end of turn$/i.test(a)) return null;
  const x = compileFn(`${a}.`, { sourceName }), y = compileFn(`Target creature gets ${m[1]}/${m[2]} until end of turn for each ${m[3]}.`, { sourceName });
  if (!ok(x) || !ok(y) || x.effects.length !== 1 || x.effects[0].kind !== 'pump' || x.requirements.length !== 1 || y.requirements.length !== 1 || y.effects.length !== 2 || y.effects[0].kind !== 'set-x' || y.effects[1].kind !== 'pump') return null;
  const bind = `target${sameCount(parts)}`;
  const fx = shiftBinds([...x.effects, ...y.effects.map(e => ({ ...e }))], 'target0', bind);
  return { part: { effects: fx, requirements: shiftBinds(x.requirements, 'target0', bind), unsupported: [] }, consumed: 2 };
}

/** "if its power is less than this creature's power": the target's power now against the source's (its last power if the source is gone is not known: then no). */
export function conditionHoldsB145A(game, controllerId, effect, bindings) {
  if (effect.test !== 'b145A-power-less') return undefined;
  const a = locateCardInGame(game, bindings[effect.bind]), b = locateCardInGame(game, bindings.sourceId);
  if (!a || !b || a.zone !== 'battlefield' || b.zone !== 'battlefield') return false;
  return Number(effectivePower(a.card, definitionFor(game, a.card), game)) < Number(effectivePower(b.card, definitionFor(game, b.card), game));
}

/** Does a damage shield made here cover this source? (effects-b111.js shieldFitsB111) */
export function shieldFitsB145A(game, shield, targetId, sourceId) {
  const lim = shield.b145A;
  if (!lim) return true;
  if (lim.fromFlying) {
    const hit = sourceId ? locateCardInGame(game, sourceId) : null;
    if (!hit || hit.zone !== 'battlefield') return false;
    const d = definitionFor(game, hit.card);
    if (!/\bCreature\b/.test(String(d?.typeLine || '')) || !cardHasKeyword(hit.card, d, 'Flying', game)) return false;
  }
  return true;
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
  if (effect.kind === 'b145A-shield-multi') {
    game.damagePrevention = game.damagePrevention || [];
    let n = 0;
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      game.damagePrevention.push({ anyTarget: true, amount: 99999, expires: 'cleanup', b115B: { fromId: id } }); n++;
    }
    notes.push(n ? 'Damage from the chosen creatures is prevented this turn.' : 'No chosen creature is still a legal target.');
    return true;
  }
  if (effect.kind === 'b145A-shield-flying') {
    game.damagePrevention = game.damagePrevention || [];
    game.damagePrevention.push({ targetId: controllerId, amount: 99999, expires: 'cleanup', b145A: { fromFlying: true } });
    notes.push('Damage to you from creatures with flying is prevented this turn.');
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
