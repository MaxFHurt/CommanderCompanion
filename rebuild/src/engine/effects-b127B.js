// Phase 14 batch 17 (agent B): readers for single wordings the long-tail audit still left by hand. Effect kinds are named b127B-….
//   - "… until end of combat" for a pump or a becomes-a-creature (Murk Dwellers, Jade Statue): the same effect that ends at the end of combat.
//   - "This artifact becomes a 2/2 … creature until end of turn and can't be blocked this turn." (Dimir Keyrune)
//   - "Prevent all damage that would be dealt to you and creatures you control this turn." (Safe Passage)
//   - "Prevent all damage that would be dealt this turn by target creature you control. That creature gets +0/+X …, where X is its mana value." (Kry Shield)
//   - "Prevent all combat damage that would be dealt this turn by target attacking creature with flying." (Songstitcher)
//   - "Prevent all damage that would be dealt to artifact creatures this turn." (Ethersworn Shieldmage)
//   - "Prevent all damage that would be dealt to that creature this turn by colorless sources." (Lithomancer's Focus)
//   - "You gain X plus 3 life." (Vitalizing Cascade)
//   - "Target creature gains trample and gets +X/+0 until end of turn, where X is that creature's mana value." (Surge of Strength)
//   - "Put X +0/+1 counters on target creature, where X is that creature's mana value." (Living Armor)
//   - "SELF deals damage to that player equal to the number of white cards in their hand." (Inquisition)
//   - "Choose target creature you control. You gain life equal to that creature's power plus its toughness." (Predator's Rapport)
//   - "gain life equal to that creature's toughness" (Orchard Warden)
//   - "Target player draws two cards, then SELF deals damage to that player equal to the number of cards they've drawn this turn." (Cerebral Vortex)
//   - "you skip your next two turns" (Eater of Days)
//   - "It fights target green creature an opponent controls." after a pump of the first target (Hunt the Hunter)
//   - "SELF deals damage to that creature's controller equal to SELF's power." (Meglonoth, after "Whenever this creature blocks a creature")
//   - "Mill a card, then draw cards equal to the milled card's mana value." (Heed the Mists)
//   - "Prevent all damage that would be dealt to you this turn by attacking creatures without flying." (Al-abara's Carpet)
//   - "Prevent the next 1 damage that would be dealt by SELF this turn." (Barbed Wire)
//   - "Creatures you control get +0/+1 until end of turn for each card discarded this way." (Sacred Rites, Pyretic Charge)
//   - "Counter target spell if it was kicked." (Ertai's Trickery)
//   - "Destroy target artifact. SELF deals damage to that artifact's controller equal to the artifact's mana value." (Viashino Heretic)
import { definitionFor, locateCardInGame, applyEffects } from './effects.js';
import { statB117A, mvB117A } from './effects-b117A.js';
import { cardHasKeyword, effectivePower } from './combat.js';

const alive = game => (game.players || []).filter(p => !p.eliminated);
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const KEYWORDS = 'flying|trample|haste|vigilance|menace|lifelink|deathtouch|first strike|double strike|reach|indestructible';

/** A cheap pre-test so the sequence reader costs nothing for clauses it never reads. */
export const QUICK_B127B = /until end of combat$|can't be blocked this turn$|^prevent all (?:combat )?damage|^you gain x plus|gains? (?:[a-z ]+) and gets \+x\/\+0|^put x \+0\/\+1|in their hand$|^choose target creature you control$|^you gain life equal to that creature's power plus|^(?:you may )?gain life equal to that creature's toughness|cards they've drawn this turn$|^you skip your next \w+ turns$|^it fights target \w+ creature an opponent controls$|deals damage to that artifact's controller|that creature's controller equal to .+ power$|^mill a card, then draw cards equal|without flying$|^prevent the next \d+ damage that would be dealt by|discarded this way$|^for each card discarded this way, creatures|^counter target spell if it was kicked$/i;

function selfWords(sourceName) {
  const full = String(sourceName || '').trim(), short = full.split(/,| \/\/ /)[0].trim();
  const names = [...new Set([full, short])].filter(n => n.length > 2).map(esc);
  return `(?:SELFNAME|SELF|this (?:creature|permanent|artifact|enchantment|planeswalker|spell|card|land|Equipment|Aura|Vehicle|sorcery|instant)${names.length ? `|${names.join('|')}` : ''})`;
}
const reqCount = parts => parts.reduce((n, p) => n + (p.requirements || []).length, 0);
/** Compile a rewritten sentence on its own; null unless it is fully understood. */
const via = (compile, text, sourceName) => { const r = compile(text, { sourceName }); return r && r.supported && !(r.unsupported || []).length ? r : null; };
/** Standalone compiles name their choices target0, player0 …; give them the numbers they would have after `base` earlier choices. */
function shift(r, base) {
  if (!base) return r;
  const map = {};
  for (const q of r.requirements || []) { const m = /^([a-zA-Z]+)(\d+)$/.exec(q.bind || ''); if (m) map[q.bind] = m[1] + (Number(m[2]) + base); }
  const sw = o => JSON.parse(JSON.stringify(o).replace(/"([a-zA-Z]+\d+)"/g, (s, id) => (map[id] ? `"${map[id]}"` : s)));
  return { ...r, effects: sw(r.effects), requirements: sw(r.requirements) };
}
const plain = (effects, requirements = []) => ({ effects, requirements, unsupported: [] });

/** The one earlier part's single target/player choice, when the part before this clause is exactly that. */
function priorChoice(parts, kind) {
  const prev = parts[parts.length - 1];
  if (!prev || (prev.unsupported || []).length) return null;
  const rq = (prev.requirements || []).filter(r => r.kind === kind);
  return rq.length === 1 && (prev.requirements || []).length === 1 ? { prev, rq: rq[0] } : null;
}

/** Sequence reader (effects.js compileEffectTextUncachedInner): returns { part, consumed } or null. */
export function compileSeqB127B(clauses, i, parts = [], sourceName = 'This card', compile) {
  const a = String(clauses[i] || '').trim().replace(/\.$/, '');
  if (!QUICK_B127B.test(a)) return null;
  const next = String(clauses[i + 1] || '').trim().replace(/\.$/, '');
  const base = reqCount(parts), self = selfWords(sourceName);
  let m;

  // "… until end of combat": read as "until end of turn", then ending at the end of combat (Murk Dwellers, Jade Statue)
  if ((m = a.match(/^(.+?) until end of combat$/i)) && !/\bat end of combat\b/i.test(a)) {
    const r = via(compile, `${m[1]} until end of turn.`, sourceName);
    if (r && r.effects.length === 1 && ['pump', 'animate'].includes(r.effects[0].kind) && r.effects[0].expires === 'cleanup')
      return { part: plain([{ ...r.effects[0], expires: 'end-combat' }], shift(r, base).requirements), consumed: 1 };
    return null;
  }
  // Dimir Keyrune: "This artifact becomes a 2/2 blue and black Horror artifact creature until end of turn and can't be blocked this turn."
  if ((m = a.match(/^(.+? until end of turn) and can't be blocked this turn$/i)) && /\bbecomes? an? \d+\/\d+\b/i.test(m[1])) {
    const r = via(compile, `${m[1]}.`, sourceName);
    if (r && r.effects.length === 1 && r.effects[0].kind === 'animate' && r.effects[0].expires === 'cleanup' && !r.requirements.length)
      return { part: plain([r.effects[0], { kind: 'combat-restriction', bind: r.effects[0].bind, restriction: 'cant-be-blocked', expires: 'cleanup' }]), consumed: 1 };
    return null;
  }
  // Safe Passage
  if (/^prevent all damage that would be dealt to you and creatures you control this turn$/i.test(a))
    return { part: plain([{ kind: 'prevent-damage', toController: true, amount: 9999, expires: 'cleanup' }, { kind: 'b115B-shield', mode: 'to-my-creatures' }]), consumed: 1 };
  // Ethersworn Shieldmage
  if (/^prevent all damage that would be dealt to artifact creatures this turn$/i.test(a))
    return { part: plain([{ kind: 'b127B-shield', mode: 'to-artifact-creatures' }]), consumed: 1 };
  // Kry Shield: the creature is the one chosen, and "its mana value" is that creature's
  if (/^prevent all damage that would be dealt this turn by target creature you control$/i.test(a) && /^that creature gets \+0\/\+X until end of turn, where X is its mana value$/i.test(next)) {
    const bind = `target${base}`;
    return { part: plain([{ kind: 'b115B-shield', mode: 'by-creature', bind }, { kind: 'set-x', amount: { kind: 'b117A-mv', bind } }, { kind: 'pump', bind, power: 0, toughness: 'X', expires: 'cleanup' }],
      [{ kind: 'target', bind, scope: 'target creature you control', label: 'target creature you control' }]), consumed: 2 };
  }
  // Songstitcher
  if ((m = a.match(/^prevent all combat damage that would be dealt this turn by target attacking creature with (flying|first strike|trample|haste|menace|vigilance|deathtouch|lifelink)$/i))) {
    const bind = `target${base}`, scope = `target attacking creature with ${m[1].toLowerCase()}`;
    return { part: plain([{ kind: 'prevent-combat', scope: 'by-card', bind }], [{ kind: 'target', bind, scope, label: scope }]), consumed: 1 };
  }
  // Lithomancer's Focus: after "Target creature gets +2/+2 until end of turn."
  if (/^prevent all damage that would be dealt to that creature this turn by colorless sources$/i.test(a)) {
    const pc = priorChoice(parts, 'target');
    if (pc && (pc.prev.effects || []).length === 1 && pc.prev.effects[0].kind === 'pump' && pc.prev.effects[0].bind === pc.rq.bind)
      return { part: plain([{ kind: 'b127B-shield', mode: 'to-creature-from-colorless', bind: pc.rq.bind }]), consumed: 1 };
    return null;
  }
  // Vitalizing Cascade
  if ((m = a.match(/^you gain X plus (\d+) life$/i)))
    return { part: plain([{ kind: 'life', scope: 'you', amount: { kind: 'b127B-x-plus', n: Number(m[1]) }, deltaSign: 1 }]), consumed: 1 };
  // Surge of Strength
  if ((m = a.match(new RegExp(`^target creature gains (${KEYWORDS}) and gets \\+X/\\+0 until end of turn, where X is that creature's mana value$`, 'i')))) {
    const bind = `target${base}`;
    return { part: plain([{ kind: 'grant-keyword', bind, keyword: m[1].toLowerCase(), enabled: true, expires: 'cleanup' }, { kind: 'set-x', amount: { kind: 'b117A-mv', bind } }, { kind: 'pump', bind, power: 'X', toughness: 0, expires: 'cleanup' }],
      [{ kind: 'target', bind, scope: 'target creature', label: 'Target creature' }]), consumed: 1 };
  }
  // Living Armor
  if ((m = a.match(/^put X (\+0\/\+1|\+1\/\+0|\+1\/\+1|-1\/-1) counters on target creature, where X is that creature's mana value$/i))) {
    const bind = `target${base}`;
    return { part: plain([{ kind: 'set-x', amount: { kind: 'b117A-mv', bind } }, { kind: 'counter', bind, counter: m[1], amount: 'X' }], [{ kind: 'target', bind, scope: 'target creature', label: 'target creature' }]), consumed: 1 };
  }
  // Inquisition: after "Target player reveals their hand."
  if ((m = a.match(new RegExp(`^${self} deals damage to that player equal to the number of (white|blue|black|red|green) cards in their hand$`, 'i')))) {
    const pc = priorChoice(parts, 'player');
    if (pc && (pc.prev.effects || []).length === 1 && pc.prev.effects[0].kind === 'reveal-hand' && pc.prev.effects[0].playerBind === pc.rq.bind) {
      const pb = pc.rq.bind;
      return { part: plain([{ kind: 'set-x', amount: { kind: 'b101-n', who: 'ref', zone: 'hand', alts: [{ types: [], subs: [] }], adj: [], colors: [COLOR_LETTER[m[1].toLowerCase()]], playerBind: pb } }, { kind: 'damage', amount: 'X', bind: pb, sourceName }]), consumed: 1 };
    }
    return null;
  }
  // Predator's Rapport: after "Choose target creature you control."
  if (/^you gain life equal to that creature's power plus its toughness$/i.test(a)) {
    const prev = parts[parts.length - 1], tq = (prev?.requirements || []).filter(r => r.kind === 'target');
    if (prev && !(prev.unsupported || []).length && tq.length === 1 && (prev.requirements || []).length === 1 && (prev.effects || []).every(e => e.kind === 'note' && !e.text))
      return { part: plain([{ kind: 'set-x', amount: { kind: 'b127B-stat-sum', bind: tq[0].bind } }, { kind: 'life', scope: 'you', amount: 'X', deltaSign: 1 }]), consumed: 1 };
    return null;
  }
  // Orchard Warden: "Whenever another Treefolk creature you control enters, you may gain life equal to that creature's toughness."
  if (/^(?:you may )?gain life equal to that creature's toughness$/i.test(a) && !parts.length)
    return { part: plain([{ kind: 'life', scope: 'you', amount: { kind: 'b127B-event-toughness' }, deltaSign: 1 }]), consumed: 1 };
  // Cerebral Vortex: one sentence, "Target player draws two cards, then SELF deals damage to that player equal to the number of cards they've drawn this turn."
  if ((m = a.match(new RegExp(`^target player draws (a|one|two|three|four|\\d+) cards?, then ${self} deals damage to that player equal to the number of cards they've drawn this turn$`, 'i')))) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : ({ a: 1, one: 1, ...NUMW })[m[1].toLowerCase()], bind = `player${base}`;
    return { part: plain([{ kind: 'draw', scope: 'you', amount: n, bind }, { kind: 'damage', amount: { kind: 'b127B-drawn', playerBind: bind }, bind, sourceName }], [{ kind: 'player', bind, scope: 'player', label: 'Target player' }]), consumed: 1 };
  }
  // Eater of Days
  if ((m = a.match(/^you skip your next (two|three|four) turns$/i)))
    return { part: plain(Array.from({ length: NUMW[m[1].toLowerCase()] }, () => ({ kind: 'b101-skip-turn' }))), consumed: 1 };
  // Hunt the Hunter: the same "It fights" as effects.js reads, with a colour in the target
  if ((m = a.match(/^it fights target (white|blue|black|red|green) creature an opponent controls$/i))) {
    const pc = priorChoice(parts, 'target');
    if (pc && (pc.prev.effects || []).length === 1 && pc.prev.effects[0].kind === 'pump' && pc.prev.effects[0].bind === pc.rq.bind) {
      const bind = `target${base}`, scope = `target ${m[1].toLowerCase()} creature an opponent controls`;
      return { part: plain([{ kind: 'fight', sourceBind: pc.rq.bind, targetBind: bind, bind }], [{ kind: 'target', bind, scope, label: scope }]), consumed: 1 };
    }
    return null;
  }
  // Meglonoth: "that creature" is the other creature in the block (ops.js triggerBindings thatCard)
  if (new RegExp(`^${self} deals damage to that creature's controller equal to (?:${self}'s|its) power$`, 'i').test(a))
    return { part: plain([{ kind: 'b127B-damage-that-controller', sourceName }]), consumed: 1 };
  // Heed the Mists: one sentence
  if (/^mill a card, then draw cards equal to the milled card's mana value$/i.test(a))
    return { part: plain([{ kind: 'mill', scope: 'you', amount: 1 }, { kind: 'draw', scope: 'you', amount: { kind: 'b126B-milled-mv' } }]), consumed: 1 };
  // Al-abara's Carpet
  if (/^prevent all damage that would be dealt to you this turn by attacking creatures without flying$/i.test(a))
    return { part: plain([{ kind: 'b127B-shield', mode: 'to-me-by-attackers-no-flying' }]), consumed: 1 };
  // Barbed Wire: only what this permanent would deal
  if ((m = a.match(new RegExp(`^prevent the next (\\d+) damage that would be dealt by ${self} this turn$`, 'i'))))
    return { part: plain([{ kind: 'b127B-shield', mode: 'next-from-self', amount: Number(m[1]) }]), consumed: 1 };
  // Sacred Rites, Pyretic Charge: "+1/+0" for each card the earlier instruction discarded
  if ((m = a.match(/^(?:for each card discarded this way, )?creatures you control get ([+-])(\d)\/([+-])(\d) until end of turn(?: for each card discarded this way)?$/i)) && /discarded this way/i.test(a)) {
    const [, sp, pn, st, tn] = m, ok = v => v === '0' || v === '1';
    const discards = parts.length && parts.some(p => (p.effects || []).some(e => e.kind === 'discard-hand' || e.kind === 'b101-discard-chosen' || e.kind === 'discard-cards'));
    if (discards && sp === '+' && st === '+' && ok(pn) && ok(tn) && !(pn === '0' && tn === '0'))
      return { part: plain([{ kind: 'set-x', amount: { kind: 'binding', bind: 'discardedThisWay' } }, { kind: 'pump-each', scope: 'you', filter: 'creature', expires: 'cleanup', power: pn === '1' ? '+X' : 0, toughness: tn === '1' ? '+X' : 0 }]), consumed: 1 };
    return null;
  }
  // Ertai's Trickery
  if (/^counter target spell if it was kicked$/i.test(a)) {
    const r = via(compile, 'Counter target spell.', sourceName);
    if (r && r.effects.length === 1 && r.effects[0].kind === 'counter-spell')
      return { part: plain([{ kind: 'b127B-counter-if-kicked', bind: shift(r, base).effects[0].bind }], shift(r, base).requirements), consumed: 1 };
    return null;
  }
  // Viashino Heretic: after "Destroy target artifact."
  if (new RegExp(`^${self} deals damage to that artifact's controller equal to the artifact's mana value$`, 'i').test(a)) {
    const pc = priorChoice(parts, 'target');
    if (pc && /artifact$/.test(pc.rq.scope || '') && (pc.prev.effects || []).length === 1 && pc.prev.effects[0].kind === 'destroy' && pc.prev.effects[0].bind === pc.rq.bind) {
      // the controller is noted before the destroy runs
      if (!pc.prev.effects.some(e => e.kind === 'b127B-note-controller')) pc.prev.effects = [{ kind: 'b127B-note-controller', bind: pc.rq.bind }, ...pc.prev.effects];
      return { part: plain([{ kind: 'b127B-damage-controller-mv', bind: pc.rq.bind, sourceName }]), consumed: 1 };
    }
    return null;
  }
  return null;
}

// ---- amounts ----
export function amountB127B(game, controllerId, amount, bindings) {
  switch (amount.kind) {
    case 'b127B-x-plus': return Math.max(0, Number(bindings.X ?? bindings.x ?? 0) || 0) + Number(amount.n || 0);
    case 'b127B-stat-sum': return statB117A(game, bindings[amount.bind], 'power') + statB117A(game, bindings[amount.bind], 'toughness');
    case 'b127B-event-toughness': {
      const hit = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
      const d = hit && definitionFor(game, hit.card);
      if (!d) return 0;
      return hit.zone === 'battlefield' ? statB117A(game, bindings.eventCard, 'toughness') : Math.max(0, Number(d.toughness) || 0);
    }
    case 'b127B-drawn': {
      const p = alive(game).find(x => x.playerId === bindings[amount.playerBind]) || (game.players || []).find(x => x.playerId === bindings[amount.playerBind]);
      return Math.max(0, Number(p?.counters?.cardsDrawnThisTurn || 0));
    }
    default: return 0;
  }
}

// ---- damage shields with limits (effects-b111.js shieldFitsB111 asks this) ----
export function shieldFitsB127B(game, shield, targetId, sourceId) {
  const lim = shield.b127B;
  if (!lim) return true;
  if (lim.toArtifactCreatures) {
    const hit = locateCardInGame(game, targetId);
    const tl = hit && hit.zone === 'battlefield' ? String(definitionFor(game, hit.card)?.typeLine || '').split('—')[0] : '';
    if (!/\bArtifact\b/.test(tl) || !/\bCreature\b/.test(tl)) return false;
  }
  if (lim.fromNoFlying) {
    const hit = sourceId && locateCardInGame(game, sourceId);
    if (hit && cardHasKeyword(hit.card, definitionFor(game, hit.card), 'flying', game)) return false;
  }
  if (lim.fromColorless) {
    const hit = sourceId && locateCardInGame(game, sourceId);
    const d = hit && definitionFor(game, hit.card);
    if (!d || (d.colors || []).length) return false;
  }
  return true;
}

// ---- effects ----
export function applyB127B(game, controllerId, effect, bindings, notes) {
  switch (effect.kind) {
    case 'b127B-shield': {
      game.damagePrevention = game.damagePrevention || [];
      if (effect.mode === 'to-artifact-creatures') game.damagePrevention.push({ anyTarget: true, amount: 99999, expires: 'cleanup', b127B: { toArtifactCreatures: true } });
      else if (effect.mode === 'to-creature-from-colorless') {
        const id = bindings[effect.bind], hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer legal.'); return true; }
        game.damagePrevention.push({ targetId: id, amount: 99999, expires: 'cleanup', b127B: { fromColorless: true } });
      } else if (effect.mode === 'to-me-by-attackers-no-flying') game.damagePrevention.push({ targetId: controllerId, amount: 99999, expires: 'cleanup', b115B: { fromAttacking: true }, b127B: { fromNoFlying: true } });
      else if (effect.mode === 'next-from-self') {
        if (!bindings.sourceId) return true;
        game.damagePrevention.push({ anyTarget: true, sourceId: bindings.sourceId, amount: Number(effect.amount || 1), expires: 'cleanup' });
      } else return false;
      notes.push('Damage is prevented this turn.');
      return true;
    }
    case 'b127B-damage-that-controller': {
      const other = bindings.thatCard && locateCardInGame(game, bindings.thatCard), me = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
      if (!other || other.zone !== 'battlefield') { notes.push('That creature is gone: no one to deal damage to.'); return true; }
      if (!me || me.zone !== 'battlefield') { notes.push('The source is gone: no damage.'); return true; }
      const pid = other.card.controllerId || other.player?.playerId, n = Math.max(0, effectivePower(me.card, definitionFor(game, me.card), game));
      if (pid && n > 0) notes.push(...applyEffects(game, controllerId, [{ kind: 'damage', amount: n, bind: 'b127BP', sourceName: effect.sourceName }], { ...bindings, b127BP: pid }));
      return true;
    }
    case 'b127B-counter-if-kicked': {
      const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
      if (!obj) throw new Error('The targeted spell is no longer on the stack.');
      if (obj.kicked || Number(obj.kickCount || 0) > 0) notes.push(...applyEffects(game, controllerId, [{ kind: 'counter-spell', bind: effect.bind }], bindings));
      else notes.push('That spell was not kicked, so it is not countered.');
      return true;
    }
    case 'b127B-note-controller': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      bindings[`${effect.bind}Controller`] = hit ? (hit.card.controllerId || hit.player?.playerId || null) : null;
      bindings[`${effect.bind}MV`] = hit ? mvB117A(game, bindings[effect.bind]) : 0;
      return true;
    }
    case 'b127B-damage-controller-mv': {
      const pid = bindings[`${effect.bind}Controller`], mv = Number(bindings[`${effect.bind}MV`] || 0);
      if (!pid) { notes.push('The artifact is gone: no damage.'); return true; }
      if (mv > 0) notes.push(...applyEffects(game, controllerId, [{ kind: 'damage', amount: mv, bind: 'b127BP', sourceName: effect.sourceName }], { ...bindings, b127BP: pid }));
      else notes.push('The artifact has mana value 0, so no damage.');
      return true;
    }
    default: return false;
  }
}
