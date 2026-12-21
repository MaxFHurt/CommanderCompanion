// Phase 15 batch 50 (agent A): by-hand cards from the popularity list. All code here; shared files have only hook lines.
//  - Warcry Phoenix: "you may pay {2}{R}. If you do, return this card from your graveyard to the battlefield tapped and attacking."
//  - The Neutrinos: "exile up to one target creature you own, then return it to the battlefield under your control tapped and attacking."
//  - Rebuild the City: "Choose target land. Create three tokens that are copies of it, except they're 3/3 creatures … vigilance and menace."
//  - Don & Raph: "the next noncreature spell you cast this turn has affinity for artifacts." (a next-spell grant; casting.js reads it)
//  - The Archimandrite: "each Advisor, Artificer, and Monk you control gains vigilance and gets +X/+0 until end of turn, where X is the amount of life you gained."
//  - Portcullis: "exile that creature. Return that card to the battlefield under its owner's control when this artifact leaves the battlefield."
//  - Captain Burnham: short name "Captain Burnham" for "Captain Michael Burnham".
//  - Not Forgotten: "put target card from a graveyard on your choice of the top or bottom of its owner's library. Create …"
//  - Vhati il-Dal: "until end of turn, target creature has base power 1 or base toughness 1." (the player picks which)
import { locateCardInGame, moveCard, definitionFor, enterAttackingB130C } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const escRx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4 };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB160A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const nm = String(sourceName || '').trim();
  const SELF = `(?:this (?:creature|permanent|card)${nm ? `|${escRx(nm.toLowerCase())}|${escRx(nm.split(',')[0].toLowerCase())}` : ''})`;

  // --- Warcry Phoenix: pay, then return itself from the graveyard tapped and attacking
  if ((m = s.match(new RegExp(`^you may pay ((?:\\{[^}]+\\})+)\\. if you do, return (?:this card|${SELF}) from your graveyard to the battlefield tapped and attacking\\.?$`, 'i')))) {
    const a = compileFn(`You may pay ${m[1]}. If you do, return this card from your graveyard to the battlefield.`, { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'may-pay' || a.effects[1].kind !== 'return-self-graveyard' || a.requirements.length) return null;
    return done([a.effects[0], { kind: 'b160A-return-self-attacking' }]);
  }

  // --- The Neutrinos: flicker one of your creatures, back tapped and attacking
  if (/^exile up to one target creature you own, then return it to the battlefield under your control tapped and attacking\.?$/i.test(s)) {
    const a = compileFn('Exile up to one target creature you control, then return it to the battlefield under your control.', { sourceName });
    const f = a?.effects?.[0], q = a?.requirements?.[0];
    if (!ok(a) || a.effects.length !== 1 || f.kind !== 'flicker' || a.requirements.length !== 1 || q.kind !== 'target' || q.bind !== f.bind) return null;
    return done([{ kind: 'b160A-flicker-attacking', bind: f.bind }], [{ ...q, scope: 'target creature you own', label: 'up to one target creature you own' }]);
  }

  // --- Rebuild the City
  if ((m = s.match(/^(?:choose target land\. )?create (a|two|three|four) tokens? that (?:is a copy|are copies) of (?:it|target land), except (?:it'?s|they'?re) (?:an? )?(\d+)\/(\d+) creatures? in addition to (?:its|their) other types and (?:it has|they have) (vigilance|menace|haste|trample|flying) and (vigilance|menace|haste|trample|flying)\.?$/i)) && (/^choose target land/i.test(s) || /of target land/i.test(s))) {
    const a = compileFn("Create a token that's a copy of target land.", { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'copy-token' || a.requirements.length !== 1 || a.requirements[0].bind !== a.effects[0].bind) return null;
    const cap = w => w[0].toUpperCase() + w.slice(1).toLowerCase();
    const copy = { ...a.effects[0], except: { ...(a.effects[0].except || {}), b150B: { creature: true, power: Number(m[2]), toughness: Number(m[3]), keywords: [cap(m[4]), cap(m[5])] } } };
    return done(Array.from({ length: NUM[m[1].toLowerCase()] }, () => ({ ...copy })), a.requirements);
  }

  // --- Don & Raph: affinity for artifacts on the next noncreature spell
  if ((m = s.match(/^the next (noncreature )?spell you cast this turn has affinity for artifacts\.?$/i)))
    return done([{ kind: 'b160A-next-affinity', noncreature: !!m[1] }]);

  // --- The Archimandrite
  if ((m = s.match(/^each ([A-Z][a-z]+(?:, [A-Z][a-z]+)*,? and [A-Z][a-z]+) you control gains (vigilance|haste|trample|lifelink|menace|flying) and gets \+X\/\+0 until end of turn, where X is the amount of life you gained\.?$/))) {
    const a = compileFn(`Each ${m[1]} you control gets +1/+0 until end of turn.`, { sourceName });
    const b = compileFn(`Each ${m[1]} you control gains ${m[2].toLowerCase()} until end of turn.`, { sourceName });
    const p = a?.effects?.[0], g = b?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || p.kind !== 'pump-each' || a.requirements.length || !ok(b) || b.effects.length !== 1 || g.kind !== 'grant-keyword-each' || b.requirements.length) return null;
    return done([{ kind: 'set-x', amount: { kind: 'binding', bind: 'eventAmount' } }, g, { ...p, power: 'X' }]);
  }

  // --- Portcullis: the exile lasts until the artifact leaves
  if ((m = s.match(/^(?:if there are (two|three|four|five) or more other creatures on the battlefield, )?exile that creature\. return that card to the battlefield under its owner'?s control when (this artifact|this permanent|this creature|this enchantment) leaves the battlefield\.?$/i))) {
    const a = compileFn(`Exile that creature until ${m[2].toLowerCase()} leaves the battlefield.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'exile' || !a.effects[0].untilLeaves || a.requirements.length) return null;
    // "two or more OTHER creatures": the entering creature is on the battlefield too, so the total must be one more
    if (m[1]) return done([{ kind: 'condition', test: 'creatures-total', min: NUM[m[1].toLowerCase()] + 1, skip: 1 }, ...a.effects]);
    return done(a.effects);
  }

  // --- Captain Burnham: the card's short name
  if (/^captain burnham deals 1 damage to each opponent\. if this is the second time this ability has resolved this turn, put a \+1\/\+1 counter on captain burnham\.?$/i.test(s) && /^captain michael burnham$/i.test(nm)) {
    const a = compileFn('This creature deals 1 damage to each opponent. If this is the second time this ability has resolved this turn, put a +1/+1 counter on this creature.', { sourceName });
    if (!ok(a) || a.effects.length !== 3 || a.effects[1].kind !== 'condition' || a.effects[1].test !== 'b114-ability-count' || a.requirements.length) return null;
    return done(a.effects);
  }

  // --- Not Forgotten: your choice of top or bottom (a yes/no), then the token
  if ((m = s.match(/^put target card from a graveyard on your choice of the top or bottom of its owner'?s library\.(?: (create .+))?$/i))) {
    const top = compileFn("Put target card from a graveyard on top of its owner's library.", { sourceName });
    const mv = top?.effects?.[0], gq = top?.requirements?.[0];
    if (!ok(top) || top.effects.length !== 1 || mv.kind !== 'move-zone' || mv.to !== 'library' || mv.position !== 'top' || top.requirements.length !== 1 || gq.kind !== 'graveyard-target') return null;
    let tail = [];
    if (m[1]) { const t = compileFn(m[1].replace(/\.?$/, '.'), { sourceName }); if (!ok(t) || t.requirements.length || t.effects.some(e => e.kind !== 'create-token')) return null; tail = t.effects; }
    const yn = 'topB160A';
    return done([
      { kind: 'condition', test: 'chosen', bind: yn, skip: 1 }, mv,
      { kind: 'b118B-otherwise', bind: yn, then: [{ ...mv, position: 'bottom' }] },
      ...tail,
    ], [gq, { kind: 'yes-no', bind: yn, label: "Put the card on top of its owner's library? (No: on the bottom)" }]);
  }

  // --- Vhati il-Dal: base power 1 or base toughness 1 (the player picks)
  if (/^until end of turn, target creature has base power 1 or base toughness 1\.?$/i.test(s)) {
    const a = compileFn('Until end of turn, target creature has base power 1.', { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'animate' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target') return null;
    const yn = 'powB160A';
    return done([
      { kind: 'condition', test: 'chosen', bind: yn, skip: 1 }, e,
      { kind: 'b118B-otherwise', bind: yn, then: [{ ...e, power: null, toughness: '1' }] },
    ], [...a.requirements, { kind: 'yes-no', bind: yn, label: 'Base power 1? (No: base toughness 1)' }]);
  }
  return null;
}

/** Artifacts (affinity for artifacts) the player's next-spell grant reduces this spell by (casting.js); noncreature grants skip creature spells. */
export function affinityGrantB160A(game, player, def) {
  const grants = (player?.temporaryPermissions || []).filter(x => x?.kind === 'next-spell-keyword' && x.keyword === 'affinity-artifacts' && !(x.noncreature && /\bCreature\b/.test(def?.typeLine || '')));
  if (!grants.length) return 0;
  return (player.deck?.battlefield || []).filter(c => /\bArtifact\b/.test(definitionFor(game, c)?.typeLine || '')).length;
}

export function applyB160A(game, controllerId, effect, bindings, notes, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b160A-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b160A-return-self-attacking') {
    const hit = locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return true; }
    moveCard(game, hit.card.instanceId, 'battlefield', { controllerId: hit.card.ownerId, tapped: true, onEvent: emit });
    const now = locateCardInGame(game, hit.card.instanceId);
    if (now?.zone === 'battlefield') {
      enterAttackingB130C(game, now.card.controllerId || controllerId, now.card, bindings);
      notes.push(`${definitionFor(game, now.card)?.name || 'The card'} returns to the battlefield tapped and attacking.`);
    }
    return true;
  }
  if (k === 'b160A-flicker-attacking') {
    const id = bindings[effect.bind], hit = id ? locateCardInGame(game, id) : null;
    if (!id || !hit || hit.zone !== 'battlefield') { notes.push('No creature was exiled.'); return true; }
    if (hit.card.ownerId !== controllerId) { notes.push('That creature is not yours.'); return true; }   // "you own"
    const name = definitionFor(game, hit.card)?.name || 'The creature', token = !!hit.card.token;
    moveCard(game, id, 'exile', { onEvent: emit });
    if (token) { notes.push(`${name} is exiled and the token ceases to exist.`); return true; }
    moveCard(game, id, 'battlefield', { controllerId, tapped: true, onEvent: emit });
    const now = locateCardInGame(game, id);
    if (now?.zone === 'battlefield') { enterAttackingB130C(game, controllerId, now.card, bindings); notes.push(`${name} returns to the battlefield tapped and attacking.`); }
    return true;
  }
  if (k === 'b160A-next-affinity') {
    if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'next-spell-keyword', keyword: 'affinity-artifacts', noncreature: !!effect.noncreature, expires: 'cleanup' }];
    notes.push(`The next ${effect.noncreature ? 'noncreature ' : ''}spell you cast this turn has affinity for artifacts.`);
    return true;
  }
  return false;
}
