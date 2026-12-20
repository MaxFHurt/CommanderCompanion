// Phase 15 batch 47 (agent A): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Old Man Willow: "you may sacrifice another creature or a token. When you do, …" (the older "another creature" reading with the filter widened to "creature or token")
//  - Flamehold Grappler: "copy the next spell you cast this turn when you cast it. You may choose new targets for the copy." (a player permission; transactions.js marks the spell, keyword-triggers.js queues one storm-style copy)
//  - Soulfire Grand Master: "The next time you cast an instant or sorcery spell from your hand this turn, put that card into your hand instead of into your graveyard as it resolves." (a player permission read in ops.js when the spell is cast)
//  - Dead Before Sunrise: "Until end of turn, outlaw creatures you control get +1/+0 and gain "{T}: This creature deals damage equal to its power to target creature.""
//  - Dollhouse of Horrors: "Create a token that's a copy of the exiled card, except it's a 0/0 Construct artifact in addition to its other types and it has "This token gets +1/+1 for each Construct you control." It gains haste until end of turn."
import { definitionFor, locateCardInGame, moveCard, applyEffects, cardMatchesFilter } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB157A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Old Man Willow: "you may sacrifice another creature or a token. When you do, <rest>"
  if ((m = s.match(/^(you may )?sacrifice another creature or an? token\. (When you do, .+)$/i))) {
    const a = compileFn(`${m[1] || ''}sacrifice another creature. ${m[2]}`, { sourceName });
    if (!ok(a)) return null;
    const sac = a.effects.find(e => e.kind === 'sacrifice-many');
    if (!sac || sac.filter !== 'creature' || !sac.notSource) return null;
    const q = a.requirements.find(r => r.kind === 'card-selection' && r.bind === sac.bind);
    if (!q) return null;
    return {
      ...a,
      effects: a.effects.map(e => (e === sac ? { ...e, filter: 'creature or token' } : e)),
      requirements: a.requirements.map(r => (r === q ? { ...r, filter: 'creature or token', label: 'another creature or a token to sacrifice' } : r.kind === 'yes-no' ? { ...r, label: 'sacrifice another creature or a token?' } : r))
    };
  }

  // --- Dollhouse of Horrors: copy of the card exiled as the cost, a 0/0 Construct artifact that counts Constructs, with haste this turn
  if (/^create a token that'?s a copy of the exiled card, except it'?s a 0\/0 construct artifact in addition to its other types and it has "this token gets \+1\/\+1 for each construct you control\."? it gains haste until end of turn\.?(?: activate only as a sorcery\.?)?$/i.test(s)) {
    return done([{ kind: 'b157A-construct-copy' }]);
  }

  // --- Flamehold Grappler
  if (/^copy the next spell you cast this turn when you cast it\.?(?: you may choose new targets for the copy\.?)?$/i.test(s)) return done([{ kind: 'b157A-next-copy' }]);

  // --- Soulfire Grand Master
  if (/^the next time you cast an instant or sorcery spell from your hand this turn, put that card into your hand instead of into your graveyard as it resolves\.?$/i.test(s)) return done([{ kind: 'b157A-next-return' }]);

  // --- Dead Before Sunrise
  if ((m = s.match(/^until end of turn, outlaw creatures you control get \+1\/\+0 and gain "(\{T\}: This creature deals damage equal to its power to target creature\.)"\.?$/i))) {
    return done([{ kind: 'pump-each', scope: 'you', filter: OUTLAW, power: 1, toughness: 0, expires: 'cleanup' }, { kind: 'b157A-grant-each', filter: OUTLAW, text: m[1] }]);
  }
  return null;
}
const OUTLAW = 'creature|anysub:Assassin,Mercenary,Pirate,Rogue,Warlock';

/** Effect dispatcher: returns true when it handled the effect. */
export function applyB157A(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b157A-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b157A-construct-copy') {
    const id = [].concat(bindings.lastMoved || [])[0];
    const hit = id ? locateCardInGame(game, id) : null;
    const d = hit ? definitionFor(game, hit.card) : null;
    if (!d) { notes.push('There is nothing to copy.'); return true; }
    run([{ kind: 'create-token', amount: 1, name: d.name, typeLine: 'Token Artifact Creature — Construct', oracleText: `${d.oracleText || ''}\nThis token gets +1/+1 for each Construct you control.`, power: '0', toughness: '0', keywords: [...(d.keywords || [])], colors: d.colors || [], tempKeywords: ['Haste'] }]);
    notes.push(`${me?.displayName || 'You'} create a token copy of ${d.name}, a 0/0 Construct artifact.`);
    return true;
  }
  if (k === 'b157A-next-copy') {
    if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b157A-next-copy', expires: 'cleanup' }];
    notes.push('The next spell you cast this turn will be copied when you cast it.');
    return true;
  }
  if (k === 'b157A-next-return') {
    if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b157A-next-return', expires: 'cleanup' }];
    notes.push('The next instant or sorcery spell you cast from your hand this turn returns to your hand as it resolves.');
    return true;
  }
  if (k === 'b157A-grant-each') {
    const cards = (me?.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, effect.filter));
    for (const card of cards) {
      card.temporaryGrants = [...(card.temporaryGrants || []), { text: effect.text, until: 'turn', turn: game.turnNumber }];
      card.grantedText = [...(card.grantedText || []), effect.text];
    }
    notes.push(`${cards.length} outlaw creature${cards.length === 1 ? '' : 's'} gain "${effect.text}" until end of turn.`);
    return true;
  }
  return false;
}
