// Phase 15 batch 45 (agent B): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Ginger, Queen of Sweets / any "create a Gingerbrute token": the Food Golem token with haste and its two abilities
//  - Reprocess: "Sacrifice any number of artifacts, creatures, and/or lands. Draw a card for each permanent sacrificed this way."
//  - Saheeli, Filigree Master (-4): an emblem with two quoted lines (an anthem and a cost reduction; casting.js reads emblems)
//  - Power Sink: counter unless its controller pays {X} (the X paid for the spell); if they don't, they tap their mana lands and lose unspent mana
//  - Fateful Handoff: draw cards equal to the mana value of target artifact or creature you control; an opponent gains control of it
//  - Planar Atlas: "you may look at the top four cards … reveal up to one land card from among them, put it on top and the rest on the bottom in a random order"
//  - Crackling Spellslinger: "If you cast it, the next instant or sorcery spell you cast this turn has storm." (a typed next-spell-keyword grant: keyword-triggers.js, transactions.js)
//  - Trepanation Blade: defending player reveals until a land card, the attacker gets +1/+0 for each card revealed, they all go to that player's graveyard
//  - Daxos the Returned: a 0/0 Spirit that counts your experience counters (combat.js)
//  - Saheeli (+1) tap an untapped artifact: b123A-tap-pick (tapFilterB123A knows artifacts)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => { const x = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'"); return x.charAt(0).toUpperCase() + x.slice(1); };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);

const GINGERBRUTE = '1/1 colorless Food Golem artifact creature token with haste and "{1}: This token can\'t be blocked this turn except by creatures with haste" and "{2}, {T}, Sacrifice this token: You gain 3 life."';
const ANTHEM = /^(?:Other )?[A-Za-z ]*creatures? you control (?:get [+-]\d+\/[+-]\d+(?: and (?:have|gain) [A-Za-z ,]+)?|(?:have|gain) [A-Za-z ,]+)\.?$/i;
const COST_LESS = /^(?:Artifact|Creature|Enchantment|Instant|Sorcery|Noncreature|Instant and sorcery) spells you cast cost \{\d+\} less to cast\.?$/i;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB155B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Gingerbrute (Ginger, Queen of Sweets): "create a Gingerbrute token" is a named Food Golem token with its two abilities
  if (/\bcreates? an? Gingerbrute tokens?\b/i.test(s) && !/\bnamed Gingerbrute\b/.test(s)) {
    const r = compileFn(s.replace(/\ban? Gingerbrute token\b/i, `a ${GINGERBRUTE}`).replace(/\bcreate a a\b/i, 'create a'), { sourceName });
    if (!ok(r) || !r.effects.some(e => e.kind === 'create-token' && e.typeLine === 'Token Artifact Creature — Food Golem' && e.name === 'Golem')) return null;
    return done(r.effects.map(e => (e.kind === 'create-token' && e.name === 'Golem' ? { ...e, name: 'Gingerbrute' } : e)), r.requirements);
  }

  // --- Reprocess: any number of artifacts, creatures and/or lands (the player picks, possibly none); a card per permanent sacrificed
  if (/^Sacrifice any number of artifacts, creatures, and\/or lands\. Draw a card for each permanent sacrificed this way\.?$/i.test(s)) {
    const r = compileFn('Sacrifice any number of creatures you control. Draw that many cards.', { sourceName });
    const sac = r?.effects?.[0], rq = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 2 || sac.kind !== 'b133B-sacrifice-any' || r.effects[1].kind !== 'draw' || rq?.kind !== 'card-selection') return null;
    const filter = 'artifact or creature or land';
    return done([{ ...sac, filter }, r.effects[1]], [{ ...rq, filter, label: 'Choose any number of artifacts, creatures, and/or lands to sacrifice' }]);
  }

  // --- Saheeli, Filigree Master (-4): two emblems (the anthem is read in combat.js, the cost reduction in casting.js)
  if ((m = s.match(/^You get an emblem with "([^"]+)" and "([^"]+)"\.?$/i)) && ANTHEM.test(m[1]) && COST_LESS.test(m[2])) {
    return done([{ kind: 'emblem', text: m[1] }, { kind: 'emblem', text: m[2] }]);
  }

  // --- Power Sink: the X is the X paid for the spell; a refusal makes them tap their mana lands and lose unspent mana
  if (/^Counter target spell unless its controller pays \{X\}\. If that player doesn'?t, they tap all lands with mana abilities they control and lose all unspent mana\.?$/i.test(s)) {
    const r = compileFn('Counter target spell unless its controller pays {X}.', { sourceName });
    const u = r?.effects?.[0], c = r?.effects?.[1];
    if (!ok(r) || r.effects.length !== 2 || u.kind !== 'unless-pays' || c.kind !== 'counter-spell' || !r.requirements.some(q => q.kind === 'stack-target' && q.bind === c.bind)) return null;
    return done([{ ...u, skip: 2 }, c, { kind: 'b155B-power-sink', bind: c.bind }], r.requirements);
  }

  // --- Fateful Handoff: the card count is the mana value as the spell resolves (read before it changes hands)
  if (/^Draw cards equal to the mana value of target artifact or creature you control\. An opponent gains control of that permanent\.?$/i.test(s)) {
    const d = compileFn('Draw cards equal to the mana value of target creature you control.', { sourceName });
    const de = d?.effects?.[0], dq = d?.requirements?.[0];
    if (!ok(d) || d.effects.length !== 1 || de.kind !== 'draw' || de.amount?.kind !== 'b117A-stat' || dq?.kind !== 'target') return null;
    const tq = { ...dq, scope: 'target artifact or creature you control', label: 'target artifact or creature you control' };
    return done([de, { kind: 'b155B-handoff', bind: dq.bind, playerBind: 'b155Bopp' }], [tq, { kind: 'player', bind: 'b155Bopp', scope: 'opponent', label: 'An opponent (gains control of it)' }]);
  }

  // --- Planar Atlas: you may look; the player may then pick one land to go on top, the rest go to the bottom in a random order
  if (/^You may look at the top four cards of your library\. If you do, reveal up to one land card from among them, then put that card on top of your library and the rest on the bottom in a random order\.?$/i.test(s)) {
    const r = compileFn('Look at the top four cards of your library. You may put a land card from among them on top of your library. Put the rest on the bottom of your library in a random order.', { sourceName });
    const dg = r?.effects?.[0], dq = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || dg.kind !== 'dig' || dg.amount !== 4 || dq?.kind !== 'dig' || dg.picks?.length !== 1 || dg.picks[0].filter !== 'land' || dg.picks[0].to !== 'top' || dg.picks[0].max !== 1 || dg.rest?.to !== 'bottom' || dg.rest?.order !== 'random') return null;
    return done([{ kind: 'condition', test: 'chosen', bind: 'b155Blook', skip: 1 }, dg],
      [{ kind: 'yes-no', bind: 'b155Blook', label: 'look at the top four cards of your library?' }, { ...dq, onlyIf: { test: 'chosen', bind: 'b155Blook' } }]);
  }

  // --- Daxos the Returned: a 0/0 Spirit whose power and toughness count the experience counters you have (combat.js)
  if ((m = s.match(/^Create a (white and black) Spirit enchantment creature token\. It has ("This creature's power and toughness are each equal to the number of experience counters you have\.")$/i))) {
    const r = compileFn(`Create a 0/0 ${m[1]} Spirit enchantment creature token with ${m[2]}`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].power !== 0 || r.requirements.length) return null;
    return done(r.effects);
  }

  // --- Trepanation Blade: "Whenever equipped creature attacks, defending player reveals … until they reveal a land card. The creature gets +1/+0 … for each card revealed this way."
  if (/^Defending player reveals cards from the top of their library until they reveal a land card\. The creature gets \+1\/\+0 until end of turn for each card revealed this way\. That player puts the revealed cards into their graveyard\.?$/i.test(s) && /^Trepanation Blade$/i.test(sourceName)) {
    return done([{ kind: 'b155B-trepanation' }]);
  }

  // --- Crackling Spellslinger: storm for the next instant or sorcery spell (a creature spell cast first does not use it up)
  if ((m = s.match(/^(If you cast it, )?the next instant or sorcery spell you cast this turn has storm\.?$/i))) {
    const fx = { kind: 'b155B-next-storm' };
    return done(m[1] ? [{ kind: 'condition', test: 'source-cast', skip: 1 }, fx] : [fx]);
  }
  return null;
}

export function applyB155B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b155B-')) return false;
  const me = playerOf(game, controllerId);

  if (k === 'b155B-next-storm') {
    if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'next-spell-keyword', keyword: 'storm', types: 'Instant|Sorcery', expires: 'cleanup' }];
    notes.push('The next instant or sorcery spell you cast this turn has storm.');
    return true;
  }

  if (k === 'b155B-trepanation') {
    // The attacking creature (eventCard) and the player it attacks (defendingPlayer) come from the trigger; with either missing nothing is revealed.
    const def = playerOf(game, bindings.defendingPlayer), att = locateCardInGame(game, bindings.eventCard);
    if (!def || !att || att.zone !== 'battlefield') { notes.push('There is no defending player or attacking creature.'); return true; }
    const mill = [];
    for (const c of def.deck?.remainingLibrary || []) { mill.push(c); if (/\bLand\b/.test(definitionFor(game, c)?.typeLine || '')) break; }
    for (const c of mill) moveCard(game, c.instanceId, 'graveyard', { onEvent: emit });
    notes.push(`${def.displayName} reveals ${mill.length} card${mill.length === 1 ? '' : 's'} and puts them into their graveyard.`);
    if (mill.length) applyFx([{ kind: 'pump', bind: 'eventCard', power: `+${mill.length}`, toughness: '+0', expires: 'cleanup' }]);
    return true;
  }

  if (k === 'b155B-power-sink') {
    // The spell's controller was the payer (ops.js); a payment skips this effect. The spell is countered by now: its controller is kept in eventPlayer.
    const pid = bindings.eventPlayer, p = playerOf(game, pid);
    if (!p) return true;
    let n = 0;
    for (const c of p.deck?.battlefield || []) {
      const d = definitionFor(game, c);
      if (c.tapped || !/\bLand\b/.test(d?.typeLine || '')) continue;
      if (!/\{T\}[^:\n]*:[^\n]*\bAdd\b/i.test(String(d?.oracleText || '')) && !/\bBasic\b/.test(d?.typeLine || '')) continue;   // a land with a mana ability
      c.tapped = true; n++;
    }
    p.mana = p.mana || {};
    p.mana.floating = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
    notes.push(`${p.displayName} did not pay: ${n} land${n === 1 ? '' : 's'} tapped and unspent mana lost.`);
    return true;
  }

  if (k === 'b155B-handoff') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    const opp = playerOf(game, bindings[effect.playerBind]);
    if (!hit || hit.zone !== 'battlefield' || !opp || opp.playerId === controllerId || opp.eliminated) { notes.push('No opponent gains control of it.'); return true; }
    applyFx([{ kind: 'gain-control', bind: effect.bind, untilEndOfTurn: false, forPlayerBind: effect.playerBind }]);
    return true;
  }
  return false;
}
