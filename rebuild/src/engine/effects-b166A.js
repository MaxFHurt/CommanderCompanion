// Phase 14 batch 56 (agent A, third pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Tezzeret, Master of the Bridge: "Exile the top ten cards of your library. Put all artifact cards from among them onto the battlefield."
//  - Andúril, Flame of the West: "Create two tapped … tokens. If that creature is legendary, instead create two of those tokens that are tapped and attacking."
//  - Keen Duelist: "you and target opponent each reveal the top card of your library. You each lose life equal to the mana value of the card revealed by the other player. You each put the card you revealed into your hand."
//  - Zimone, Paradox Sculptor: "Double the number of each kind of counter on up to two target creatures and/or artifacts you control."
//  - Dihada, Binder of Wills: "+2: Up to one target legendary creature gains vigilance, lifelink, and indestructible until your next turn." and
//    "−11: Gain control of all nonland permanents until end of turn. Untap them. They gain haste until end of turn."
import { definitionFor, locateCardInGame, moveCard, changeControl } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const mvOf = (game, card) => { const d = card ? definitionFor(game, card) : null; return Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0) || 0); };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB166A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // ---- Tezzeret: exile the top N, then every card of one type from among them enters the battlefield (Auras are left out: they would enter attached to nothing) ----
  if ((m = s.match(/^exile the top (one|two|three|four|five|six|seven|eight|nine|ten) cards of your library\. put all (artifact|creature|land|planeswalker) cards from among them onto the battlefield\.?$/i)))
    return done([{ kind: 'b166A-exile-put-all', amount: NUMW[m[1].toLowerCase()], type: m[2].toLowerCase() }]);

  // ---- Andúril: the plain token effect, or (when the attacker is legendary) the same tokens tapped and attacking ----
  if ((m = s.match(/^(create (?:a|an|one|two|three|four) tapped [^.]*? tokens?[^.]*?)\. if that creature is legendary, instead create (?:a|an|one|two|three|four) of those tokens that are tapped and attacking\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || !r.effects[0].tapped || r.effects[0].attacking) return null;
    const a = s.match(/^create (a|an|one|two|three|four) /i)[1].toLowerCase(), b = s.match(/instead create (a|an|one|two|three|four) of/i)[1].toLowerCase();
    if (a !== b) return null;   // "instead create" a different number: not this wording
    return done([{ kind: 'b166A-legendary-instead', plain: r.effects[0], instead: { ...r.effects[0], attacking: true } }]);
  }

  // ---- Keen Duelist ----
  if (/^you and target opponent each reveal the top card of your library\. you each lose life equal to the mana value of the card revealed by the other player\. you each put the card you revealed into your hand\.?$/i.test(s))
    return done([{ kind: 'b166A-duelist', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }]);

  // ---- Zimone: up to N targets (the multi-target requirement is the one the counter reader builds) ----
  if ((m = s.match(/^double the number of each kind of counter on up to (two|three) target ((?:creatures|artifacts)(?: and\/or | or )(?:creatures|artifacts) you control)\.?$/i))) {
    const r = compileFn(`Put a +1/+1 counter on each of up to ${m[1].toLowerCase()} target ${m[2]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target') return null;
    return done([{ kind: 'b166A-double-many', bind: r.effects[0].bind }], r.requirements);
  }

  // ---- Dihada +2: "Up to one target legendary creature gains A, B, and C until your next turn." (the older reader wants the duration first) ----
  if ((m = s.match(/^(up to one target [a-z]+ creature) gains ([a-z]+(?:, [a-z]+)*,? and [a-z]+|[a-z]+ and [a-z]+) until your next turn\.?$/i))) {
    const r = compileFn(`Until your next turn, ${m[1]} gains ${m[2]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b122B-until-next' || r.requirements.length !== 1 || !r.requirements[0].optional) return null;
    // "up to one": with no target chosen nothing happens (the older reader marks the inner effects only for a bare "target creature")
    return done(r.effects.map(e => ({ ...e, effects: e.effects.map(x => ({ ...x, optionalTarget: true })) })), r.requirements);
  }

  // ---- Dihada -11: control of every nonland permanent (not only the other players') until end of turn; untap and haste go to all of them ----
  if (/^gain control of all nonland permanents until end of turn\. untap them\. they gain haste until end of turn\.?$/i.test(s)) {
    const r = compileFn('Untap them. They gain haste until end of turn.', { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'untap-those' || r.effects[1].kind !== 'grant-keyword-recent') return null;
    return done([{ kind: 'b166A-take-nonland' }, ...r.effects]);
  }
  return null;
}

/** Apply: returns true when it handled the effect. */
export function applyB166A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b166A-')) return false;
  const me = playerOf(game, controllerId);

  if (k === 'b166A-exile-put-all') {
    const lib = me?.deck?.remainingLibrary || [];
    const ids = lib.slice(0, effect.amount).map(c => c.instanceId);
    for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
    notes.push(`${me.displayName} exiles ${ids.length} card${ids.length === 1 ? '' : 's'} from the top of their library.`);
    const rx = new RegExp(`^[^—]*\\b${effect.type}\\b`, 'i');
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'exile' || !rx.test(String(definitionFor(game, hit.card)?.typeLine || ''))) continue;
      moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      n++;
    }
    notes.push(`${n} ${effect.type} card${n === 1 ? '' : 's'} from among them enter${n === 1 ? 's' : ''} the battlefield.`);
    return true;
  }

  if (k === 'b166A-legendary-instead') {
    const hit = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
    const leg = !!hit && /\bLegendary\b/.test(String(definitionFor(game, hit.card)?.typeLine || ''));
    run([leg ? effect.instead : effect.plain]);
    return true;
  }

  if (k === 'b166A-duelist') {
    const opp = playerOf(game, bindings[effect.playerBind]);
    if (!me || !opp || opp.eliminated) { notes.push('The target opponent is no longer there.'); return true; }
    const mine = me.deck.remainingLibrary[0] || null, theirs = opp.deck.remainingLibrary[0] || null;
    notes.push(`${me.displayName} reveals ${mine ? definitionFor(game, mine)?.name : 'no card'}; ${opp.displayName} reveals ${theirs ? definitionFor(game, theirs)?.name : 'no card'}.`);
    const lose = (p, n) => { if (n > 0) run([{ kind: 'life', scope: 'you', playerId: p.playerId, amount: n, deltaSign: -1 }]); };
    const a = mvOf(game, theirs), b = mvOf(game, mine);   // each loses life equal to the OTHER player's revealed card
    lose(me, a); lose(opp, b);
    for (const [p, c] of [[me, mine], [opp, theirs]]) if (c && /^(?:library|remainingLibrary)$/.test(locateCardInGame(game, c.instanceId)?.zone || '')) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
    return true;
  }

  if (k === 'b166A-double-many') {
    const ids = [].concat(bindings[effect.bind] || []);
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      bindings.__b166Aid = id;
      notes.push(...run([{ kind: 'double-counter', bind: '__b166Aid', counter: 'each kind of' }]));
      n++;
    }
    delete bindings.__b166Aid;
    if (!n) notes.push('No target is left to double counters on.');
    return true;
  }

  if (k === 'b166A-take-nonland') {
    const all = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      const [front] = String(definitionFor(game, c)?.typeLine || '').split('—');
      if (!/\bLand\b/i.test(front)) all.push({ c, holder: c.controllerId || p.playerId });
    }
    let n = 0;
    for (const { c, holder } of all) {
      if (holder === controllerId) continue;   // already yours: nothing to take, but it is still one of "them" below
      changeControl(game, c.instanceId, controllerId, { untilEndOfTurn: true, bindings });
      n++;
    }
    bindings.lastMoved = all.map(x => x.c.instanceId); bindings.lastCreated = [];
    notes.push(`${me.displayName} gains control of ${n} nonland permanent${n === 1 ? '' : 's'} until end of turn.`);
    return true;
  }
  return false;
}
