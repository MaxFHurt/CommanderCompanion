// Phase 14 batch 64 (agent C), third pass over by-hand cards. All code here; other files have only hook lines.
//  - Search Warrant: "Target player reveals their hand. You gain life equal to the number of cards in that player's hand."
//  - Gutsplitter Gang: "You may blight N. If you don't, you lose M life."  (b174C-blight-or-lose)
//  - Arzakon: "Create a Black Lotus token."  (a {0} artifact token: "{T}, Sacrifice this token: Add three mana of any one color.")
//  - Gruesome Encore: "Put target creature card from an opponent's graveyard onto the battlefield under your control. It gains haste. Exile it at the
//    beginning of the next end step. If that creature would leave the battlefield, exile it instead of putting it anywhere else."
//  - Luminescent Rain: "Choose a creature type. You gain N life for each permanent you control of that type."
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
