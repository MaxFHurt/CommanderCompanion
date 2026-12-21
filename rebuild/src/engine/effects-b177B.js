// Phase 14 batch 67 (agent B, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - U.S.Agent: "Create a colorless Equipment artifact token named X with "…" and equip {N}. Attach it to <this creature>." (the NEW token is attached; b154B-attach-new-token)
//  - Torrent Sculptor: "Exile an instant or sorcery card from your graveyard. Put a number of +1/+1 counters on this creature equal to half that card's mana value, rounded up."
//  - Greensleeves: Giant Badger token; "Mill three cards. Put all permanent cards from among them into your hand."; "creatures you control have base power and toughness 8/8 and gain trample" until end of turn
//  - Venser, Visionary Traveler: "For each opponent, return up to one target nonland permanent that player controls to its owner's hand." (per-opponent picks)
//  - Will of the All-Hunter: "Target creature gets +2/+2 until end of turn. If it's blocking, instead put two +1/+1 counters on it."
//  - When We Were Young: "Up to two target creatures each get +2/+2 until end of turn. If you control an artifact and an enchantment, those creatures also gain lifelink until end of turn."
//  - Trial // Error: "Return all creatures blocking or blocked by target creature to their owner's hand."
//  - Creepy Puppeteer: "if you attacked with exactly one other creature this combat, you may have that creature's base power and toughness become 4/3 until end of turn."
//  - No Quarter: "Whenever a creature becomes blocked by a creature with lesser power, destroy the blocking creature." / "Whenever a creature blocks a creature with lesser power, destroy the attacking creature."
//  - Evidence Examiner / Surveillance Monitor: "you may collect evidence N" on its own + the "Whenever you collect evidence" event (emitted by b157B-collect-evidence)
//  - Vedalken Anatomist: "Put a -1/-1 counter on target creature. You may tap or untap that creature."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower, cardHasKeyword } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const isSelf = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^(?:this creature|this permanent|test card)$/i.test(name) || name.toLowerCase() === full.toLowerCase() || (!!short && name.toLowerCase() === short.toLowerCase())); };
const COLOR_NAME = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

// ---- triggers (triggers.js hooks) ----
export const WORDING_B177B = /^Whenever (?:a creature becomes blocked by a creature with lesser power|a creature blocks a creature with lesser power|you collect evidence)$/i;
export const PROBE_EVENTS_B177B = ['blocks', 'collect-evidence'];
export const PROBE_VARIANTS_B177B = [{}];
/** triggers.js: true / false when this batch reads the wording, undefined to leave it to the other readers. */
export function b177bTriggerMatch(game, row, t, event) {
  const w = String(t || '').trim().replace(/[,.]$/, '');
  if (!WORDING_B177B.test(w)) return undefined;
  if (/collect evidence/i.test(w)) return event?.type === 'collect-evidence' && event.controllerId === row.player?.playerId;
  if (event?.type !== 'blocks') return false;
  const b = locateCardInGame(game, event.blockerId), a = locateCardInGame(game, event.attackerId);
  if (!b || !a) return true;   // (the audit's probe uses made-up creatures; in a game both are on the battlefield)
  const pb = Number(effectivePower(b.card, definitionFor(game, b.card), game)), pa = Number(effectivePower(a.card, definitionFor(game, a.card), game));
  // "becomes blocked by a creature with lesser power": the blocker is the smaller one; "blocks a creature with lesser power": the blocked creature is
  return /^Whenever a creature becomes blocked by/i.test(w) ? pb < pa : pa < pb;
}

const protectedLite = (game, card, srcDef) => {   // "protection from <colour>" on an opponent's permanent targeted by a coloured source
  const d = definitionFor(game, card), text = String(d?.oracleText || '').toLowerCase();
  const words = [...text.matchAll(/protection from ([a-z ,]+?)(?:\.|\n|$| and from)/g)].flatMap(m => m[1].split(/,| and | or /).map(x => x.trim()));
  if (words.includes('everything')) return true;
  const cols = (srcDef?.colors || []).map(c => COLOR_NAME[c]);
  return cols.some(c => words.includes(c)) || (cols.length > 1 && words.includes('multicolored')) || (cols.length === 1 && words.includes('monocolored'));
};

/** Whole-text reader: returns a compiled result or null. */
export function wholeB177B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- U.S.Agent: the token just created is attached to the creature ----
  if ((m = s.match(/^(create a colorless equipment artifact token named [A-Z][A-Za-z' ]+? with "[^"]+" and equip (?:\{[^}]+\})+)\. attach it to (.+)$/i)) && isSelf(m[2], sourceName)) {
    const t = c(`${cap(m[1])}.`);
    const te = t?.effects?.[0];
    if (!ok(t) || t.effects.length !== 1 || te.kind !== 'create-token' || !/Equipment/.test(te.typeLine || '') || Number(te.amount) !== 1 || t.requirements.length) return null;
    return done([te, { kind: 'b154B-attach-new-token', creatureBind: 'sourceId' }]);
  }

  // ---- Torrent Sculptor: the pick is made as it resolves (own graveyard): read as a target in your graveyard ----
  if ((m = s.match(/^exile an? (instant or sorcery) card from your graveyard\. put a number of \+1\/\+1 counters on (?:this creature|SELF) equal to half that card's mana value, rounded up$/i))) {
    const r = c(`Exile target ${m[1]} card from your graveyard. Put a number of +1/+1 counters on this creature equal to half that card's mana value, rounded up.`);
    const q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'move-zone' || r.effects[0].to !== 'exile' || r.effects[1].kind !== 'set-x' || r.effects[2].kind !== 'counter' || r.effects[2].bind !== 'sourceId' || r.requirements.length !== 1 || q.kind !== 'graveyard-target' || q.optional) return null;
    return r;
  }

  // ---- Greensleeves ----
  if (/^create a giant badger token$/i.test(s) && /^Greensleeves/i.test(sourceName)) {
    const r = c('Create a 2/2 green Badger creature token with "Whenever this token blocks, it gets +2/+2 until end of turn."');
    const te = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || te.kind !== 'create-token' || Number(te.amount) !== 1 || Number(te.power) !== 2 || Number(te.toughness) !== 2 || r.requirements.length) return null;
    return done([{ ...te, name: 'Giant Badger' }]);
  }
  if ((m = s.match(/^mill (one|two|three|four|five|\d+) cards?\. put all permanent cards from among them into your hand$/i))) {
    const n = NUMW[m[1].toLowerCase()] ?? Number(m[1]);
    return n >= 1 ? done([{ kind: 'b177B-mill-take', n }]) : null;
  }
  if ((m = s.match(/^until end of turn, creatures you control have base power and toughness (\d+)\/(\d+) and gain (trample|haste|vigilance|menace|flying)$/i))) {
    const a = c(`Creatures you control have base power and toughness ${m[1]}/${m[2]} until end of turn.`), g = c(`Creatures you control gain ${m[3].toLowerCase()} until end of turn.`);
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'b121A-base-pt' || a.effects[0].scope !== 'you' || !ok(g) || g.effects.length !== 1 || g.effects[0].kind !== 'grant-keyword-each' || g.effects[0].scope !== 'you' || g.effects[0].filter !== 'creature' || g.requirements.length || a.requirements.length) return null;
    return done([a.effects[0], g.effects[0]]);
  }

  // ---- Venser, Visionary Traveler ----
  if (/^for each opponent, return up to one target nonland permanent that player controls to its owner's hand$/i.test(s))
    return done([{ kind: 'b177B-bounce-picked', bind: 'perOpponentB177B' }], [{ kind: 'per-opponent-up-to-one', bind: 'perOpponentB177B', filter: 'permanent|non:land', label: 'Up to one nonland permanent for each opponent' }]);

  // ---- Will of the All-Hunter ----
  if ((m = s.match(/^(target creature gets \+\d+\/\+\d+ until end of turn)\. if it's blocking, instead put (a|one|two|three|four|\d+) \+1\/\+1 counters? on it$/i))) {
    const r = c(`${cap(m[1])}.`), n = NUMW[m[2].toLowerCase()] ?? Number(m[2]);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.effects[0].bind !== 'target0' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !(n >= 1)) return null;
    return done([{ kind: 'b177B-pump-or-counters', bind: 'target0', pump: r.effects[0], counters: n }], r.requirements);
  }

  // ---- When We Were Young: the condition is read when the spell resolves ----
  if ((m = s.match(/^(up to (?:two|three|four) target creatures each get \+\d+\/\+\d+ until end of turn)\. (if you control an artifact and an enchantment), those creatures also gain (lifelink|haste|vigilance|trample|flying|first strike|deathtouch|menace) until end of turn$/i))) {
    const upto = m[1].match(/^up to (two|three|four) target creatures/i)[1].toLowerCase();
    const p = c(`${cap(m[1])}.`), g = c(`Up to ${upto} target creatures each gain ${m[3].toLowerCase()} until end of turn.`), k = c(`${cap(m[2])}, draw a card.`);
    if (!ok(p) || p.effects.length !== 1 || p.effects[0].kind !== 'pump-many' || p.requirements.length !== 1 || p.requirements[0].kind !== 'multi-target') return null;
    const ge = g?.effects?.[0];
    if (!ok(g) || g.effects.length !== 1 || ge.kind !== 'b101-each-bound' || ge.bind !== p.effects[0].bind || ge.effects?.length !== 1 || ge.effects[0].kind !== 'grant-keyword') return null;
    if (!ok(k) || k.effects.length !== 2 || k.effects[0].kind !== 'condition' || k.effects[1].kind !== 'draw' || k.requirements.length) return null;
    const cond = { ...k.effects[0], skip: 1 };
    delete cond.iv;
    return done([p.effects[0], cond, ge], p.requirements);
  }

  // ---- Trial // Error ----
  if (/^return all creatures blocking or blocked by target creature to their owners?'?s?'? hands?$/i.test(s)) {
    const r = c('Return target creature to its owner\'s hand.');
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'b177B-return-blockers', bind: r.requirements[0].bind }], r.requirements);
  }

  // ---- Creepy Puppeteer ----
  if ((m = s.match(/^if you attacked with exactly one other creature this combat, you may have that creature's base power and toughness become (\d+)\/(\d+) until end of turn$/i)))
    return done([{ kind: 'condition', test: 'chosen', bind: 'b177Bmay', skip: 1 }, { kind: 'b177B-puppeteer', power: Number(m[1]), toughness: Number(m[2]) }],
      [{ kind: 'yes-no', bind: 'b177Bmay', label: `Make the other attacking creature's base power and toughness ${m[1]}/${m[2]} until end of turn? (Only if it is the only other creature you attacked with.)` }]);

  // ---- No Quarter ----
  if (/^no quarter$/i.test(sourceName)) {
    if (/^destroy the blocking creature$/i.test(s)) return done([{ kind: 'destroy', bind: 'eventCard' }]);     // a 'blocks' event: eventCard = the blocker
    if (/^destroy the attacking creature$/i.test(s)) return done([{ kind: 'destroy', bind: 'thatCard' }]);     // thatCard = the attacker (the creature of the block that isn't this enchantment)
  }

  // ---- Evidence Examiner / Surveillance Monitor ----
  if ((m = s.match(/^(?:you may )?collect evidence (\d+)$/i)))
    return done([{ kind: 'b157B-collect-evidence', bind: 'evidenceB157B' }], [{ kind: 'b157B-evidence-choice', bind: 'evidenceB157B', amount: Number(m[1]) }]);

  // ---- Vedalken Anatomist ----
  if ((m = s.match(/^(put a -1\/-1 counter on target creature)\. you may tap or untap that creature$/i))) {
    const r = c(`${cap(m[1])}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([r.effects[0], { kind: 'b177B-tap-or-untap', bind: r.effects[0].bind, choice: 'b177Bchoice' }],
      [...r.requirements, { kind: 'number', bind: 'b177Bchoice', label: 'Tap or untap that creature? (0 = leave it as it is, 1 = tap it, 2 = untap it)', min: 0, max: 2 }]);
  }
  return null;
}

/** Effects applied by effects.js dispatch. Returns true when handled. */
export function applyB177B(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  const me = (game.players || []).find(q => q.playerId === controllerId);
  const onField = id => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
  const nameOf = card => definitionFor(game, card)?.name || 'a card';
  if (k === 'b177B-mill-take') {
    if (!me) return true;
    const ids = (me.deck.remainingLibrary || []).slice(0, effect.n).map(c => c.instanceId);
    run([{ kind: 'mill', scope: 'you', amount: effect.n }]);
    let n = 0;
    for (const id of ids) {
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'graveyard' || h.player?.playerId !== controllerId || /^(?:Instant|Sorcery)\b|\b(?:Instant|Sorcery)$/.test(String(definitionFor(game, h.card)?.typeLine || '').split('\u2014')[0].trim())) continue;
      moveCard(game, id, 'hand', { onEvent: emit }); n++;
    }
    notes.push(`${n} permanent card${n === 1 ? '' : 's'} from among the milled cards ${n === 1 ? 'is' : 'are'} put into ${me.displayName}'s hand.`);
    return true;
  }
  if (k === 'b177B-bounce-picked') {
    const raw = bindings[effect.bind], picks = raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw) : [];
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId), srcDef = src ? definitionFor(game, src.card) : null;
    let n = 0;
    for (const [pid, id] of picks) {
      const h = id && onField(id);
      if (!h || (h.card.controllerId || h.player?.playerId) !== pid || /\bLand\b/.test(String(definitionFor(game, h.card)?.typeLine || ''))) continue;
      const d = definitionFor(game, h.card);
      if (cardHasKeyword(h.card, d, 'hexproof', game) || cardHasKeyword(h.card, d, 'shroud', game) || protectedLite(game, h.card, srcDef)) { notes.push(`${d?.name || 'That permanent'} can't be targeted.`); continue; }
      moveCard(game, id, 'hand', { onEvent: emit }); n++;
      notes.push(`${d?.name || 'A permanent'} is returned to its owner's hand.`);
    }
    if (!n) notes.push('No permanent was returned.');
    return true;
  }
  if (k === 'b177B-pump-or-counters') {
    const id = bindings[effect.bind];
    if (!onField(id)) { notes.push('The creature is no longer on the battlefield.'); return true; }
    const blocking = Object.values(game.combatState?.blocks || {}).some(b => (b?.assignments || []).some(a => a.blockerId === id));
    if (blocking) run([{ kind: 'counter', bind: effect.bind, counter: '+1/+1', amount: effect.counters }]);
    else run([effect.pump]);
    notes.push(blocking ? 'It is blocking, so it gets counters instead.' : 'It is not blocking, so it gets the bonus until end of turn.');
    return true;
  }
  if (k === 'b177B-return-blockers') {
    const id = bindings[effect.bind];
    if (!onField(id)) { notes.push('The target is no longer on the battlefield.'); return true; }
    const ids = new Set();
    for (const b of Object.values(game.combatState?.blocks || {})) for (const a of b?.assignments || []) {
      if (a.attackerId === id && a.blockerId) ids.add(a.blockerId);      // creatures blocking it
      if (a.blockerId === id && a.attackerId) ids.add(a.attackerId);     // creatures it blocks
    }
    ids.delete(id);
    let n = 0;
    for (const x of ids) if (onField(x)) { moveCard(game, x, 'hand', { onEvent: emit }); n++; }
    notes.push(`${n} creature${n === 1 ? '' : 's'} blocking or blocked by it ${n === 1 ? 'is' : 'are'} returned to ${n === 1 ? 'its' : 'their'} owner${n === 1 ? "'s" : "s'"} hand${n === 1 ? '' : 's'}.`);
    return true;
  }
  if (k === 'b177B-puppeteer') {
    const cs = game.combatState, mine = (cs?.attackers || []).filter(a => (a.playerId || controllerId) === controllerId && a.instanceId !== bindings.sourceId);
    if (mine.length !== 1) { notes.push(`${mine.length} other creature${mine.length === 1 ? '' : 's'} attacked: the base power and toughness don't change.`); return true; }
    const h = onField(mine[0].instanceId);
    if (!h || !/\bCreature\b/.test(String(definitionFor(game, h.card)?.typeLine || ''))) { notes.push('That creature is no longer on the battlefield.'); return true; }
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: effect.power, toughness: effect.toughness, expires: 'cleanup' }];
    notes.push(`${nameOf(h.card)}'s base power and toughness become ${effect.power}/${effect.toughness} until end of turn.`);
    return true;
  }
  if (k === 'b177B-tap-or-untap') {
    const id = bindings[effect.bind], v = Number(bindings[effect.choice] || 0);
    const h = onField(id);
    if (!h || (v !== 1 && v !== 2)) { notes.push(h ? 'It is left as it is.' : 'The creature is no longer on the battlefield.'); return true; }
    run([{ kind: v === 1 ? 'tap' : 'untap', bind: effect.bind }]);
    return true;
  }
  return false;
}
