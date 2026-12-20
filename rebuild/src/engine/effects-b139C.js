// Phase 14 batch 29 (agent C): popular by-hand cards. All code here; effects.js has only hook lines.
import { rewriteTriggerEffectB151C } from './effects-b151C.js';   // b151C
import { locateCardInGame, definitionFor, parseCondition, moveCard } from './effects.js';
import { parseDescB113, fitsTypeLineB113, normalizeSelfB113 } from './effects-b113.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

// the card's own name (full or the part before a comma) read as "this creature"
const selfSub = (s, sourceName) => { let out = String(s || ''); for (const n of [String(sourceName || '').split(' // ')[0], String(sourceName || '').split(',')[0]].filter(x => x && x.length > 2).sort((a, b) => b.length - a.length)) out = out.split(n).join('this creature'); return out; };
const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

export const QUICK_B139C = /^(?:[a-z -]+ you control gain protection from the colou?r of your choice until end of turn$|(?:tap this creature|counter that spell) unless you sacrifice (?:a|another) creature$|(?:if (?:this creature|this permanent) is an? [A-Z][a-z]+, (?:it|this creature) |(?:this creature|this permanent) )becomes an? [A-Z][A-Za-z ]+ with base power and toughness \d+\/\d+|put a number of .+ counters on .+ equal to the number of (?:experience|energy|poison|rad|ticket) counters you have$|investigate once for each |(?:until end of turn, )?up to \w+ target creatures? you control each gain "|put an? .+ counters? on .+ for each 1 life lost this way$|put a number of .+ counters on .+ equal to the (?:life|amount of life) lost this way$)/i;

export function compileB139C(c, compileFn, sourceName = 'This card') {
  const t = clean(c);
  let m;
  // Kratos: "put a number of +1/+1 counters on target creature equal to the number of experience counters you have" is one counter for each experience counter
  if (compileFn && (m = t.match(/^put a number of (\+1\/\+1|-1\/-1|[a-z]+) counters on (.+) equal to the number of ((?:experience|energy|poison|rad|ticket) counters) you have$/i))) {
    const r = compileFn(`Put a ${m[1]} counter on ${m[2]} for each ${m[3].replace(/s$/, '')} you have.`, { sourceName });
    return ok(r) && r.effects.length === 2 && r.effects[0].kind === 'set-x' && r.effects[0].amount?.kind === 'b101-player-counter' && r.effects[1].kind === 'counter' && r.effects[1].amount === 'X' ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Sophina: "investigate once for each X" makes one Clue for each X
  if (compileFn && (m = t.match(/^investigate once for each (.+)$/i))) {
    const r = compileFn(`Create a Clue token for each ${m[1]}.`, { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'create-token' && r.effects[0].name === 'Clue' && r.effects[0].amount && typeof r.effects[0].amount === 'object' ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Blood Tyrant: the counters count the life the players just lost (bindings.lifeLostThisWay, set by the life effect before it)
  if (compileFn && (m = t.match(/^put (?:an? (.+?) counters?|a number of (.+?) counters) on (.+?) (?:for each 1 life lost this way|equal to the (?:life|amount of life) lost this way)$/i))) {
    const kind = m[1] || m[2];
    const r = compileFn(`Put a ${kind} counter on ${m[3]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.requirements.length) return null;
    return { effects: [{ ...r.effects[0], amount: { kind: 'binding', bind: 'lifeLostThisWay' } }], requirements: [] };
  }
  // Figure of Destiny: "SELF becomes a Kithkin Spirit with base power and toughness 2/2." / "If SELF is a Spirit, it becomes … 4/4." / "…, flying, and first strike." (no duration: it stays)
  if ((m = normalizeSelfB113(t).match(/^(?:if (?:this creature|this permanent) is an? ([A-Z][a-z]+), it|this creature|this permanent) becomes an? ((?:[A-Z][a-z]+ )+)with base power and toughness (\d+)\/(\d+)(?:,? (?:and )?(.+))?$/i))) {
    const subs = m[2].trim().split(/\s+/), kws = m[5] ? m[5].replace(/^and /, '').split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim()).filter(Boolean) : [];
    const KW = new Set(['flying', 'first strike', 'double strike', 'vigilance', 'trample', 'haste', 'lifelink', 'deathtouch', 'reach', 'menace', 'indestructible']);
    if (!subs.every(x => CREATURE_TYPES.includes(x)) || (m[1] && !CREATURE_TYPES.includes(m[1])) || !kws.every(k => KW.has(k.toLowerCase()))) return null;
    const animate = { kind: 'animate', bind: 'sourceId', power: m[3], toughness: m[4], addTypes: [], subtypes: subs, replaceSubtypes: true, keywords: kws.map(k => k.charAt(0).toUpperCase() + k.slice(1).toLowerCase()), colors: null, expires: null };
    if (!m[1]) return { effects: [animate], requirements: [] };
    const cond = parseCondition(`this creature is a ${m[1]}`);
    return cond && cond.test === 'b113-src-is' ? { effects: [{ kind: 'condition', ...cond, noIv: true, skip: 1 }, animate], requirements: [] } : null;
  }
  // Apocalypse Demon / Blood Funnel: "X unless you sacrifice a creature" is "You may sacrifice a creature. If you don't, X."
  if (compileFn && (m = normalizeSelfB113(t).match(/^(tap this creature|counter that spell) unless you sacrifice (a|another) creature$/i))) {
    const r = compileFn(`You may sacrifice ${m[2].toLowerCase()} creature. If you don't, ${m[1].toLowerCase()}.`, { sourceName });
    const last = r?.effects?.[r.effects.length - 1];
    return ok(r) && r.effects.length === 3 && last.kind === 'b118B-otherwise' && last.then.length === 1 && /^(?:tap|counter-event-spell)$/.test(last.then[0].kind) && r.effects[1].kind === 'sacrifice-many' ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Borg Incursion: "artifact creatures you control gain protection from the color of your choice until end of turn" (the older reading granted a keyword naming no colour)
  if (compileFn && (m = t.match(/^([a-z -]+ you control) gain protection from the colou?r of your choice until end of turn$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)} gain flying until end of turn.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'grant-keyword-each' || r.effects[0].keyword !== 'flying' || r.requirements.length) return null;
    return { effects: [{ kind: 'b139C-protect-each', each: r.effects[0], colorBind: 'b139CColor' }], requirements: [{ kind: 'b110-pick-color', bind: 'b139CColor', whoBind: null, label: 'a color for protection' }] };
  }
  // Warriors' Lesson: each of up to two chosen creatures gains the quoted ability until end of turn
  if (compileFn && (m = t.match(/^(?:until end of turn, )?(up to \w+ target creatures? you control) each gain "([^"]+)"(?: until end of turn)?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)} gain flying until end of turn.`, { sourceName });
    const w = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || w.kind !== 'b101-each-bound' || w.effects.length !== 1 || w.effects[0].kind !== 'grant-keyword' || r.requirements.length !== 1) return null;
    return { effects: [{ ...w, effects: [{ kind: 'grant-text', bind: '__each', texts: [m[2]], until: 'turn' }] }], requirements: r.requirements };
  }
  return null;
}

/** Whole-text readers (several sentences). Returns a compile result or null. */
export function wholeB139C(text, compileFn, opts = {}) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  const res = (effects, requirements) => ({ effects, requirements, unsupported: [], supported: true, raw: String(text), guidedFallbackAvailable: false });
  let m;
  // Greven, Predator Captain: the sacrificed creature's power draws and its toughness costs life (both as it was when sacrificed)
  if (compileFn && (m = s.match(/^(.*?)(you may sacrifice another creature\.) if you do, you draw cards equal to that creature'?s power and you lose life equal to that creature'?s toughness\.?$/i))) {
    const r = compileFn(`${m[1]}You may sacrifice another creature. If you do, draw cards equal to that creature's power.`, opts);
    if (!ok(r)) return null;
    const i = r.effects.findIndex(e => e.kind === 'condition' && e.test === 'done');
    const last = r.effects[r.effects.length - 1];
    if (i < 0 || last.kind !== 'draw' || i + 1 + r.effects[i].skip !== r.effects.length) return null;
    const j = r.effects.findIndex(e => e.kind === 'condition' && e.test === 'chosen');
    if (j !== 0 || 1 + r.effects[j].skip !== r.effects.length) return null;
    const effects = r.effects.map((e, k) => k === i || k === j ? { ...e, skip: e.skip + 1 } : e);
    effects.push({ kind: 'life', scope: 'you', amount: { kind: 'binding', bind: 'sacrificedToughness' }, deltaSign: -1 });
    return res(effects, r.requirements);
  }
  // Glistening Dawn: "Incubate X twice, where X is …" makes two Incubator tokens with the same X
  if (compileFn && (m = s.match(/^incubate x twice, where x is (.+?)\.?$/i))) {
    const r = compileFn(`Incubate X, where X is ${m[1]}.`, opts);
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'incubate') return null;
    return res([r.effects[0], r.effects[1], { ...r.effects[1] }], r.requirements);
  }
  // Atomic Microsizer: "Choose up to one target creature. That creature can't be blocked this turn and has base power and toughness 1/1 until end of turn."
  if (compileFn && (m = s.match(/^choose up to one target creature\. that creature can'?t be blocked this turn and has base power and toughness (\d+)\/(\d+) until end of turn\.?$/i))) {
    const a = compileFn("Target creature can't be blocked this turn.", opts), b = compileFn(`Target creature has base power and toughness ${m[1]}/${m[2]} until end of turn.`, opts);
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'combat-restriction' || b.effects[0].kind !== 'animate' || a.effects[0].bind !== 'target0' || b.effects[0].bind !== 'target0') return null;
    return res([{ ...a.effects[0], optionalTarget: true }, { ...b.effects[0], optionalTarget: true }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'up to one target creature', optional: true }]);
  }
  // Declaration in Stone: the target's controller investigates once for each nontoken creature exiled
  if (/^exile target creature and all other creatures its controller controls with the same name as that creature\. that player investigates for each nontoken creature exiled this way\.?$/i.test(s))
    return res([{ kind: 'b139C-declaration', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  // Daredevil: the damage is the mana value of the card just exiled (bindings.__lastManaValue, set by the exile)
  if (compileFn && /^exile the top card of your library\. (?:this creature|this permanent) deals damage to you equal to that card'?s mana value\. you may play it this turn\.?$/i.test(selfSub(s, opts.sourceName))) {
    const r = compileFn('Exile the top card of your library. You may play it this turn.', opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'impulse' || r.effects[0].amount !== 1 || r.effects[0].until !== 'turn') return null;
    return res([r.effects[0], { kind: 'damage', amount: { kind: 'binding', bind: '__lastManaValue' }, toController: true, sourceName: opts.sourceName }], []);
  }
  // Necroplasm: every creature whose mana value equals the +1/+1 counters on this creature
  if (/^destroy each creature with mana value equal to the number of \+1\/\+1 counters on (?:this creature|this permanent)\.?$/i.test(selfSub(s, opts.sourceName)))
    return res([{ kind: 'b139C-destroy-mv-counters' }], []);
  // Saltskitter: "Exile this creature. Return this creature to the battlefield under its owner's control at the beginning of the next end step."
  if (compileFn && /^exile (?:this creature|this permanent)\. return (?:this creature|this permanent) to the battlefield under its owner'?s control at the beginning of the next end step\.?$/i.test(s)) {
    const r = compileFn(`Exile this creature. Return it to the battlefield under its owner's control at the beginning of the next end step.`, opts);
    return ok(r) && r.effects.length === 2 && r.effects[0].kind === 'exile-self' && r.effects[1].kind === 'delay' ? res(r.effects, r.requirements) : null;
  }
  // Shepherd of the Clouds: "Return target X card from your graveyard to your hand. Return that card to the battlefield instead if COND."
  if (compileFn && (m = s.match(/^(return target [^.]+? card [^.]*?from your graveyard) to your hand\. return that card to the battlefield instead if (.+?)\.?$/i))) {
    const cond = parseCondition(m[2]);
    const a = compileFn(`${m[1]} to your hand.`, opts), b = compileFn(`${m[1]} to the battlefield.`, opts);
    if (!cond || cond.test !== 'control' || !ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || b.effects[0].kind !== 'return-from-graveyard' || b.effects[0].to !== 'battlefield') return null;
    if (JSON.stringify(a.requirements) !== JSON.stringify(b.requirements) || a.requirements.length !== 1) return null;
    return res([{ kind: 'condition', ...cond, negate: true, noIv: true, skip: 1 }, a.effects[0], { kind: 'condition', ...cond, noIv: true, skip: 1 }, b.effects[0]], a.requirements);
  }
  // Precognitive Perception: "A. Addendum — If you cast this spell during your main phase, instead B." (B replaces A, as the Threshold reading does)
  if (compileFn && (m = s.match(/^(.+?\.) Addendum — If you cast this spell during your main phase, instead (.+)$/i))) {
    const cond = parseCondition('you cast this spell during your main phase');
    const a = compileFn(m[1], opts), b = compileFn(m[2].charAt(0).toUpperCase() + m[2].slice(1), opts);
    if (!cond || cond.test !== 'b49-cast-in-main' || !ok(a) || !ok(b) || a.requirements.length || b.requirements.length) return null;
    if ([...a.effects, ...b.effects].some(e => e.kind === 'condition')) return null;
    return res([{ kind: 'condition', ...cond, negate: true, noIv: true, skip: a.effects.length }, ...a.effects, { kind: 'condition', ...cond, noIv: true, skip: b.effects.length }, ...b.effects], []);
  }
  // Cantankerous Keepers: "Mill four cards, then put all Elf cards from among them into your hand."
  if (compileFn && (m = s.match(/^(mill (?:a|one|two|three|four|five|six|seven|eight|\d+) cards?)(?:, then |\. )(?:put|return) all ([A-Za-z]+) cards (?:from among them|milled this way) (?:into|to) your hand\.?$/i))) {
    const a = compileFn(`${m[1]}.`, opts), alts = parseDescB113(/^[A-Z]/.test(m[2]) || /^(?:creature|land|artifact|enchantment|instant|sorcery|planeswalker)$/i.test(m[2]) ? m[2].toLowerCase() === m[2] || /^(?:creature|land|artifact|enchantment|instant|sorcery|planeswalker)$/i.test(m[2]) ? m[2].toLowerCase() : m[2] : '');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'mill' || (a.effects[0].scope || 'you') !== 'you' || !alts) return null;
    return res([a.effects[0], { kind: 'b139C-milled-to-hand', alts }], []);
  }
  return null;
}

const mvOf = (game, card) => { const d = definitionFor(game, card); return Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)); };

/** Applies a b139C-* effect. Returns true if handled. */
export function applyB139C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  if (effect.kind === 'b139C-declaration') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') throw new Error('The selected creature is no longer on the battlefield.');
    const owner = hit.player || (game.players || []).find(p => (p.deck?.battlefield || []).includes(hit.card));
    const who = hit.card.controllerId || owner?.playerId;
    const name = definitionFor(game, hit.card)?.name;
    const ids = [hit.card.instanceId];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      if (c.instanceId !== hit.card.instanceId && (c.controllerId || p.playerId) === who && /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '') && definitionFor(game, c)?.name === name) ids.push(c.instanceId);
    }
    let nontoken = 0;
    for (const x of ids) {
      const h = locateCardInGame(game, x), wasToken = !!h?.card?.token;
      bindings.__b139C = x; applyFx([{ kind: 'exile', bind: '__b139C' }]);
      if (!wasToken && locateCardInGame(game, x)?.zone === 'exile') nontoken++;
    }
    notes.push(`${ids.length} creature${ids.length === 1 ? '' : 's'} exiled; ${nontoken} nontoken.`);
    if (nontoken > 0) { bindings.__b139CPlayer = who; applyFx([{ kind: 'create-token', amount: nontoken, name: 'Clue', typeLine: 'Token Artifact — Clue', oracleText: '{2}, Sacrifice this artifact: Draw a card.', forPlayerBind: '__b139CPlayer' }]); }
    return true;
  }
  if (effect.kind === 'b139C-protect-each') {
    const color = bindings[effect.colorBind];
    if (!color) { notes.push('No colour was chosen, so nothing gains protection.'); return true; }
    applyFx([{ ...effect.each, keyword: `protection from ${color}` }]);
    return true;
  }
  if (effect.kind === 'b139C-destroy-mv-counters') {
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    const n = src && src.zone === 'battlefield' ? Number(src.card.counters?.['+1/+1'] || 0) : Number(bindings.__b139CLastCounters || 0);
    const ids = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      const d = definitionFor(game, c);
      if (/\bCreature\b/.test(d?.typeLine || '') && mvOf(game, c) === n) ids.push(c.instanceId);
    }
    for (const id of ids) { bindings.__b139C = id; applyFx([{ kind: 'destroy', bind: '__b139C' }]); }
    notes.push(`Each creature with mana value ${n} is destroyed.`);
    return true;
  }
  if (effect.kind === 'b139C-milled-to-hand') {
    // the cards this resolution just milled from your library that fit the description and are still in your graveyard
    const ids = [...new Set((bindings.__log || []).filter(e => e.type === 'mill' && e.playerId === controllerId && e.sourceId).map(e => e.sourceId))];
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'graveyard' || hit.card.token) continue;
      const d = definitionFor(game, hit.card);
      if (!fitsTypeLineB113(d?.typeLine || '', false, effect.alts, d?.colors || [])) continue;
      moveCard(game, id, 'hand', { onEvent: e => emit(e) });
      n++;
    }
    notes.push(`${n} milled card${n === 1 ? '' : 's'} put into your hand.`);
    return true;
  }
  return false;
}

/** Conditions of the b139C-* tests. Returns undefined for tests that are not ours. */
export function conditionHoldsB139C(game, controllerId, effect, bindings) {
  return undefined;
}

/** Narcomoeba: "When this card is put into your graveyard from your library, you may put it onto the battlefield." The milled card is the source, in your graveyard. */
export function rewriteTriggerEffectB139C(trigger, effect) {
  effect = rewriteTriggerEffectB151C(trigger, effect);   // b151C: Angelic Skirmisher "choose first strike, vigilance, or lifelink"
  if (/^When (?:this card|.+?) is put into your graveyard from your library$/i.test(String(trigger || '')) && /^you may put it onto the battlefield\.?$/i.test(String(effect || '').trim()))
    return 'You may return this card from your graveyard to the battlefield.';
  // Selfless Police Captain: "When this creature leaves the battlefield, put its +1/+1 counters on target creature you control." (its counters as it left)
  if (/^When (?:this creature|[A-Z][^,]*?) leaves the battlefield$/.test(String(trigger || '')) && /^put its \+1\/\+1 counters on target creature you control\.?$/i.test(String(effect || '').trim()))
    return 'Put a +1/+1 counter on target creature you control for each +1/+1 counter on this creature.';
  return effect;
}

export const WORDING_B139C = /^Whenever you activate an exhaust ability$/i;
export const PROBE_EVENTS_FAST_B139C = ['ability-activated'];
export const PROBE_VARIANTS_B139C = [{ event: { exhaust: true } }];
/** true / false when this batch reads the wording, undefined to leave it to the other readers. */
export function b139cTriggerMatch(game, row, t, event, h = {}) {
  const me = row.player.playerId;
  // Adrenaline Jockey: "Whenever you activate an exhaust ability" (the game marks the activation, see transactions.js putAbilityOnStack)
  if (/^Whenever you activate an exhaust ability$/i.test(t)) return event.type === 'ability-activated' && event.controllerId === me && event.exhaust === true;
  return undefined;
}
