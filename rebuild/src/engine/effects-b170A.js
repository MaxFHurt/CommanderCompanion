// Phase 14 batch 60 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Deep Space 9: "Exile the top four cards of your library. Put all permanent cards exiled this way onto the battlefield."
//    (Auras stay in exile: they would enter attached to nothing; same limit as Tezzeret's b166A reader.)
//  - Anowon, the Ruin Thief: "That player mills a card for each 1 damage dealt to them. If the player mills at least one creature card this way, you draw a card."
//    (= "mills that many cards" with the trigger's amount, then the "milled this way" condition; triggers.js sums the damage of several Rogues.)
//  - Nashi, Searcher in the Dark / Rampant Frogantua: "[You may] mill that many cards. [You may] put any number of <filter> cards from among them into your hand / onto the battlefield tapped."
//    (a dig whose picks take any number; Nashi's "If you put no cards into your hand this way, <step>" is the existing no-pick rider)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB170A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Deep Space 9 ----
  if ((m = s.match(/^exile the top (one|two|three|four|five|six|seven|eight|nine|ten) cards of your library\. put all permanent cards exiled this way onto the battlefield\.?$/i)))
    return done([{ kind: 'b170A-exile-put-permanents', amount: NUMW[m[1].toLowerCase()] }]);

  // ---- Anowon, the Ruin Thief ----
  if (/^that player mills a card for each 1 damage dealt to them\. if the player mills at least one creature card this way, you draw a card\.?$/i.test(s)) {
    const r = c('That player mills that many cards. If a creature card was milled this way, you draw a card.');
    if (!ok(r) || r.requirements.length || r.effects.length !== 3 || r.effects[0].kind !== 'mill' || r.effects[0].forPlayerBind !== 'eventPlayer' || r.effects[0].amount?.bind !== 'eventAmount'
      || r.effects[1].test !== 'b114-way-ev' || r.effects[2].kind !== 'draw' || r.effects[2].scope !== 'you') return null;
    return r;
  }

  // ---- Nashi / Rampant Frogantua: mill that many, then any number of a filtered kind from among them ----
  if ((m = s.match(/^(you may mill|you mill|mill) that many cards\. (?:you may )?put any number of ([a-z]+(?:(?: and\/or | or )[a-z]+)?) cards from among them (into your hand|onto the battlefield tapped)\.?(?: if you put no cards into your hand this way, (.+))?$/i))) {
    const optionalMill = /^you may/i.test(m[1]);
    const toHand = /hand/i.test(m[3]);
    if (optionalMill === toHand) return null;                       // Frogantua = optional mill + battlefield; Nashi = forced mill + hand
    if (!toHand && m[4]) return null;
    const filter = m[2].toLowerCase().replace(/ and\/or /, ' or ');
    if (!/^(?:land|creature|artifact|enchantment|legendary|planeswalker|instant|sorcery|(?:legendary|artifact|creature|enchantment|land|planeswalker) or (?:legendary|artifact|creature|enchantment|land|planeswalker))$/.test(filter)) return null;
    const probe = c(`Mill three cards. You may put a ${filter} card from among them ${toHand ? m[3] : 'onto the battlefield'}.`);   // the tapped flag is added below
    const d = probe?.effects?.[0], q = probe?.requirements?.[0];
    if (!ok(probe) || probe.effects.length !== 1 || probe.requirements.length !== 1 || d.kind !== 'dig' || q.kind !== 'dig' || d.amount !== 3 || d.playerBind || d.picks?.length !== 1
      || d.picks[0].filter !== filter || d.picks[0].min !== 0 || d.picks[0].max !== 1 || d.picks[0].to !== (toHand ? 'hand' : 'battlefield') || d.picks[0].tapped || d.rest?.to !== 'graveyard' || !d.rest.mill) return null;
    const amountExpr = { kind: 'binding', bind: 'eventAmount' };
    const picks = [{ ...d.picks[0], max: 99, ...(toHand ? {} : { tapped: true }) }];
    const dig = { ...d, amount: 'X', amountExpr, picks }, req = { ...q, amount: 'X', amountExpr, picks, label: 'the cards you mill' };
    let then = null;
    if (m[4]) {
      const r = c(m[4].replace(/^./, x => x.toUpperCase()));
      if (!ok(r) || r.requirements.length || r.effects.some(e => e.kind === 'condition')) return null;
      then = r.effects;
    }
    const tail = then ? [{ kind: 'b118B-if-no-pick', bind: dig.bind, then }] : [];
    if (optionalMill) return done([{ kind: 'condition', test: 'chosen', bind: 'b170AMill', skip: 1 }, dig], [{ kind: 'yes-no', bind: 'b170AMill', label: 'Mill that many cards?' }, { ...req, ifChosen: 'b170AMill' }]);
    return done([dig, ...tail], [req]);
  }

  // ---- Claim the Kingdom / Glorious Purpose / Juniper Order Ranger: "Put a <A> counter on <target creature you control | that creature> and a <B> counter on this <type>." ----
  if ((m = s.match(/^put (a|an) ([a-z+\/0-9-]+) counters? on (target creature you control|that creature) and (a|an) ([a-z+\/0-9-]+) counters? on (this (?:enchantment|artifact|creature|permanent))\.?$/i))) {
    const a = c(`Put ${m[1]} ${m[2]} counter on ${m[3]}.`), b = c(`Put ${m[4]} ${m[5]} counter on ${m[6]}.`);
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'counter' || b.effects[0].kind !== 'counter' || b.requirements.length || b.effects[0].bind !== 'sourceId' || a.requirements.length > 1) return null;
    return done([a.effects[0], b.effects[0]], a.requirements);
  }

  // ---- Claim the Kingdom: "sacrifice it" is the enchantment itself (the trigger is its own counter threshold); the reflexive target is a different thing ----
  if (/^sacrifice it\. when you do, put an indestructible counter on target creature you control\.?$/i.test(s) && sourceName === 'Claim the Kingdom') {
    const r = c('Sacrifice this enchantment. When you do, put an indestructible counter on target creature you control.');
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'sacrifice' || r.effects[0].bind !== 'sourceId' || r.effects[1].kind !== 'counter' || r.effects[1].bind === 'sourceId' || r.requirements.length !== 1) return null;
    return r;
  }
  return null;
}

/** Apply: returns true when it handled the effect. */
export function applyB170A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b170A-')) return false;
  const me = playerOf(game, controllerId);

  if (k === 'b170A-exile-put-permanents') {
    const lib = me?.deck?.remainingLibrary || [];
    const ids = lib.slice(0, effect.amount).map(c => c.instanceId);
    for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
    notes.push(`${me.displayName} exiles ${ids.length} card${ids.length === 1 ? '' : 's'} from the top of their library.`);
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      const tl = String(hit && definitionFor(game, hit.card)?.typeLine || '').split('—')[0];
      const sub = String(hit && definitionFor(game, hit.card)?.typeLine || '').split('—')[1] || '';
      if (!hit || hit.zone !== 'exile' || !/\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/.test(tl) || /\bAura\b/.test(sub)) continue;
      moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      n++;
    }
    notes.push(`${n} permanent card${n === 1 ? '' : 's'} from among them enter${n === 1 ? 's' : ''} the battlefield.`);
    return true;
  }
  return false;
}
