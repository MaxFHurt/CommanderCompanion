// Phase 14 batch 64 (agent C), third pass over by-hand cards. All code here; other files have only hook lines.
//  - Search Warrant: "Target player reveals their hand. You gain life equal to the number of cards in that player's hand."
//  - Gutsplitter Gang: "You may blight N. If you don't, you lose M life."  (b174C-blight-or-lose)
//  - Arzakon: "Create a Black Lotus token."  (a {0} artifact token: "{T}, Sacrifice this token: Add three mana of any one color.")
//  - Gruesome Encore: "Put target creature card from an opponent's graveyard onto the battlefield under your control. It gains haste. Exile it at the
//    beginning of the next end step. If that creature would leave the battlefield, exile it instead of putting it anywhere else."
//  - Luminescent Rain: "Choose a creature type. You gain N life for each permanent you control of that type."
//  - Peace in Our Time: "That player may draw a card. If they do, they can't attack this turn and you put a peace counter on this enchantment."
//    (game.b174CNoAttack[playerId] = turn, read by validateAttack in rules.js; "twelve" is now a number word in effects-b49.js)
//  - Heirloom Mirror: "<steps ending with a counter on this>. Then if it has N or more X counters on it, remove them and transform it."
//  - Renegade Doppelganger: "You may have this creature become a copy of that creature until end of turn." ("that creature" = the creature the
//    trigger is about, the event card)
import { cardMatchesFilter, definitionFor, locateCardInGame } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = w => /^\d+$/.test(w) ? Number(w) : NUM[String(w).toLowerCase()];

/** Whole-text reader: returns a compiled result or null. */
export function wholeB174C(text, compileFn, sourceName) {
  const s = norm(text);
  let m;

  // ---- Search Warrant: reveal a player's hand, then gain life equal to that hand's size.
  if (/^target player reveals their hand\. you gain life equal to the number of cards in that player's hand\.?$/i.test(s)) {
    const r = compileFn('Target player reveals their hand.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'reveal-hand' || !r.effects[0].playerBind || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    return done([r.effects[0], { kind: 'b174C-gain-hand-size', playerBind: r.effects[0].playerBind }], r.requirements);
  }

  // ---- Gutsplitter Gang: "You may blight 2. If you don't, you lose 3 life."
  if ((m = s.match(/^you may blight (\d+)\. if you don't, you lose (\d+|one|two|three|four|five|six|seven|eight|nine|ten) life\.?$/i))) {
    const n = Number(m[1]), life = num(m[2]);
    if (!(n >= 1) || !(life >= 1)) return null;
    return done([{ kind: 'b174C-blight-or-lose', bind: 'blightSelC', mayBind: 'mayBlightC', amount: n, life }],
      [{ kind: 'yes-no', bind: 'mayBlightC', label: `Blight ${n}? (If you don't, you lose ${life} life.)` },
        { kind: 'card-selection', bind: 'blightSelC', scope: 'you', filter: 'creature', amount: 1, label: `a creature you control to put ${n === 1 ? 'a -1/-1 counter' : `${n} -1/-1 counters`} on (blight ${n})`, onlyIf: { test: 'chosen', bind: 'mayBlightC' } }]);
  }

  // ---- Arzakon: "Create a Black Lotus token."
  if (/^create (?:a|one) black lotus token\.?$/i.test(s))
    return done([{ kind: 'create-token', amount: 1, name: 'Black Lotus', typeLine: 'Token Artifact', oracleText: '{T}, Sacrifice this token: Add three mana of any one color.', tapped: false }]);

  // ---- Gruesome Encore: the opponent's creature card returns under your control with haste, and is exiled at the end step or if it would leave.
  if ((m = s.match(/^put target creature card from an opponent's graveyard onto the battlefield under your control\. (it gains haste\. exile it at the beginning of the next end step\. if that creature would leave the battlefield, exile it instead of putting it anywhere else)\.?$/i))) {
    const r = compileFn(`Return target creature card from your graveyard to the battlefield. ${m[1].replace(/^it/, 'It')}.`, { sourceName });
    const q = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'graveyard-target' || r.effects.length !== 4
      || r.effects[0].kind !== 'return-from-graveyard' || r.effects[0].to !== 'battlefield' || r.effects[0].tapped
      || r.effects[1].kind !== 'grant-keyword-recent' || r.effects[1].keyword !== 'Haste'
      || r.effects[2].kind !== 'delay' || r.effects[3].kind !== 'mark-exile-if-leaves') return null;
    return done(r.effects, [{ ...q, scope: "target creature card in an opponent's graveyard", label: "target creature card in an opponent's graveyard" }]);
  }

  // ---- Luminescent Rain: choose a creature type, gain life for each permanent you control of that type.
  if ((m = s.match(/^choose a creature type\. you gain (\d+) life for each permanent you control of that type\.?$/i))) {
    return done([{ kind: 'b174C-life-per-type', bind: 'creatureTypeC', perEach: Number(m[1]) }],
      [{ kind: 'creature-type-choice', bind: 'creatureTypeC', label: 'Choose a creature type' }]);
  }

  // ---- Peace in Our Time: that player (the one whose combat it is) may draw; if they do they can't attack this turn and a peace counter goes on the source.
  if ((m = s.match(/^that player may draw a card\. if they do, they can't attack this turn and you put a peace counter on (?:this enchantment|selfname)\.?$/i)) || (sourceName && s.toLowerCase() === `that player may draw a card. if they do, they can't attack this turn and you put a peace counter on ${String(sourceName).toLowerCase()}.`)) {
    const d = compileFn('That player may draw a card.', { sourceName }), c = compileFn('Put a peace counter on this enchantment.', { sourceName });
    if (!ok(d) || d.effects.length !== 2 || d.effects[0].test !== 'chosen' || d.effects[1].kind !== 'draw' || d.effects[1].forPlayerBind !== 'eventPlayer' || d.requirements.length !== 1 || d.requirements[0].playerBind !== 'eventPlayer'
      || !ok(c) || c.effects.length !== 1 || c.effects[0].kind !== 'counter' || c.effects[0].bind !== 'sourceId' || c.effects[0].counter !== 'peace') return null;
    return done([{ ...d.effects[0], skip: 3 }, d.effects[1], { kind: 'b174C-no-attack', playerBind: 'eventPlayer' }, c.effects[0]], d.requirements);
  }

  // ---- Heirloom Mirror: "<steps>, then put a ritual counter on this artifact. Then if it has three or more ritual counters on it, remove them and transform it."
  if ((m = s.match(/^(.+?\. )?(.+?)\. then if it has (\w+) or more ([a-z]+) counters on it, remove them and transform it\.?$/i)) || (m = s.match(/^()(.+?)\. then if it has (\w+) or more ([a-z]+) counters on it, remove them and transform it\.?$/i))) {
    const first = ((m[1] || '') + m[2]).trim(), kind = m[4].toLowerCase(), n = num(m[3]);
    if (!(n >= 2) || /\b(?:target|that|each|all|another|opponent|any number)\b/i.test(first)) return null;
    const a = compileFn(`${first.replace(/\.?$/, '.')}`, { sourceName });
    const b = compileFn(`If this artifact has ${n} or more ${kind} counters on it, remove all ${kind} counters from this artifact and transform it.`, { sourceName });
    if (!ok(a) || a.requirements.length || !ok(b) || b.requirements.length || b.effects.length !== 3
      || b.effects[0].test !== 'b49-self-counters' || b.effects[0].min !== n || b.effects[0].counter !== kind || b.effects[0].skip !== 2
      || b.effects[1].kind !== 'remove-counter' || b.effects[1].bind !== 'sourceId' || b.effects[2].kind !== 'transform' || b.effects[2].bind !== 'sourceId') return null;
    const last = a.effects[a.effects.length - 1];
    if (last.kind !== 'counter' || last.bind !== 'sourceId' || last.counter !== kind || last.amount !== 1 || a.effects.some(e => e.kind === 'condition' && e.skip)) return null;
    return done([...a.effects, ...b.effects]);
  }

  // ---- Renegade Doppelganger: "You may have this creature become a copy of that creature until end of turn."
  if (/^you may have (?:this creature|selfname) become a copy of that creature until end of turn\.?$/i.test(s) || (sourceName && s.toLowerCase() === `you may have ${String(sourceName).toLowerCase()} become a copy of that creature until end of turn.`)) {
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayCopyC', skip: 1 }, { kind: 'b174C-become-copy-event' }],
      [{ kind: 'yes-no', bind: 'mayCopyC', label: 'Have this creature become a copy of that creature until end of turn?' }]);
  }
  return null;
}

/** Apply a b174C-* effect; returns true when handled. */
export function applyB174C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b174C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const nm = c => definitionFor(game, c)?.name || 'a card';

  if (k === 'b174C-no-attack') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
    if (!p) { notes.push('No player to stop from attacking.'); return true; }
    game.b174CNoAttack = { ...(game.b174CNoAttack || {}), [p.playerId]: game.turnNumber };
    notes.push(`${p.displayName} can't attack this turn.`);
    return true;
  }

  if (k === 'b174C-gain-hand-size') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
    if (!p) { notes.push('No player to count cards for.'); return true; }
    const n = (p.deck?.hand || []).length;
    notes.push(`${p.displayName} has ${n} card${n === 1 ? '' : 's'} in hand.`);
    if (n > 0) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]);
    return true;
  }

  if (k === 'b174C-blight-or-lose') {
    const mine = (me?.deck?.battlefield || []).filter(c => /\bCreature\b/.test(definitionFor(game, c)?.typeLine || ''));
    let pick = null;
    if (bindings[effect.mayBind] === true) {
      const ids = [].concat(bindings[effect.bind] || []);
      pick = ids.find(id => mine.some(c => c.instanceId === id)) || (mine.length === 1 ? mine[0].instanceId : null);
      if (!pick && mine.length) throw new Error('Choose a creature you control to put -1/-1 counters on (blight).');
    }
    if (pick) {
      bindings.__blightC = pick;
      run([{ kind: 'counter', bind: '__blightC', counter: '-1/-1', amount: effect.amount }]);
      notes.push(`${me.displayName} blights ${effect.amount}.`);
    } else {
      notes.push(`${me.displayName} doesn't blight${bindings[effect.mayBind] === true ? ' (no creature)' : ''}.`);
      run([{ kind: 'life', scope: 'you', amount: effect.life, deltaSign: -1 }]);
    }
    return true;
  }

  if (k === 'b174C-life-per-type') {
    const ty = String(bindings[effect.bind] || '').trim();
    if (!ty) { notes.push('No creature type was chosen.'); return true; }
    const n = (me?.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, `permanent|subtype:${ty.toLowerCase()}`)).length;
    notes.push(`${me.displayName} controls ${n} ${ty} permanent${n === 1 ? '' : 's'}.`);
    if (n > 0) run([{ kind: 'life', scope: 'you', amount: n * effect.perEach, deltaSign: 1 }]);
    return true;
  }

  if (k === 'b174C-become-copy-event') {
    const src = locateCardInGame(game, bindings.sourceId), t = locateCardInGame(game, bindings.eventCard);
    if (!src || src.zone !== 'battlefield' || !t || t.card.instanceId === src.card.instanceId) { notes.push('Nothing is copied.'); return true; }
    const baseDef = definitionFor(game, t.card);
    if (!baseDef || !/\bCreature\b/.test(baseDef.typeLine || '')) { notes.push('That is not a creature: nothing is copied.'); return true; }
    const card = src.card, before = nm(card);
    card.copyDef = { ...baseDef, definitionId: card.definitionId, keywords: [...(baseDef.keywords || [])], oracleText: baseDef.oracleText };
    card.copyUntilTurn = game.turnNumber;
    notes.push(`${before} becomes a copy of ${baseDef.name} until end of turn.`);
    return true;
  }
  return false;
}
