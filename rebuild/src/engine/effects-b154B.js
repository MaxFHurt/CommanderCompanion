// Phase 15 batch 44 (agent B): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Matter Reshaper (dies): "Reveal the top card of your library. You may put that card onto the battlefield if it's a permanent card with mana value 3 or less. Otherwise, put that card into your hand."
//  - Mirko, Obsessive Theorist: "return target creature card with power less than Mirko's from your graveyard …" (the short name stands for its power)
//  - Dáin Ironfoot: "Create a colorless Equipment artifact token named Axe with "…" and equip {2}. When you do, attach it to target creature you control." (the NEW token is attached)
//  - Diviner of Mist: "You may cast an instant or sorcery spell from your graveyard with mana value 4 or less without paying its mana cost." (word order)
//  - Demonic Covenant: "Create a 5/5 … Demon …, then mill two cards. If two cards that share all their card types were milled this way, sacrifice this enchantment."
//  - Rampaging Aetherhood / Localized Destruction: "You get {E} …. Then you may pay one or more {E}. If you do, …" (the player says how many {E} to pay)
//  - Venerable Warsinger / Astelli Reclaimer: "return target … card with mana value X or less from your graveyard …, where X is the damage dealt / the mana spent to cast it"
//  - Gonti, Canny Acquisitor (casting.js): "Spells you cast but don't own cost {1} less to cast."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => { const x = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'"); return x.charAt(0).toUpperCase() + x.slice(1); };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const PERMANENT = /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/;
const SUPERTYPES = new Set(['Legendary', 'Basic', 'Snow', 'World', 'Ongoing', 'Elite', 'Host']);
const cardTypesOf = typeLine => new Set(String(typeLine || '').split('—')[0].split(/\s+/).filter(w => w && !SUPERTYPES.has(w)));

/** Whole-text reader: returns a compiled result or null. */
export function wholeB154B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const SELF = String(sourceName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // --- Matter Reshaper: reveal; a cheap permanent may enter (declining or anything else: into your hand)
  if ((m = s.match(/^Reveal the top card of your library\. You may put that card onto the battlefield if it'?s a permanent card with mana value (\d+) or less\. Otherwise, put that card into your hand\.?$/i))) {
    return done([{ kind: 'b154B-reveal-put', maxMv: Number(m[1]), bind: 'b154Bmay' }],
      [{ kind: 'yes-no', bind: 'b154Bmay', label: `Put the revealed card onto the battlefield if it is a permanent card with mana value ${m[1]} or less? (otherwise it goes to your hand)` }]);
  }

  // --- Mirko: "power less than Mirko's" (the card's own current power, written with its short name)
  if ((m = s.match(/^((?:You may )?return target creature card with power less than )([A-Z][\w'-]*(?:,? [A-Z][\w'-]*)*)'s( from your graveyard to the battlefield with a finality counter on it\.?)$/)) && String(sourceName).startsWith(m[2].split(/[ ,]/)[0])) {
    const r = compileFn(`${m[1]}${m[2]}'s power${m[3]}`, { sourceName });
    const g = (r?.requirements || []).find(q => q.kind === 'graveyard-target');
    if (!ok(r) || !g || !/power less than [a-z' ,-]*'s power/.test(g.scope || '') || !r.effects.some(e => e.kind === 'return-from-graveyard') || !r.effects.some(e => e.kind === 'counter' && e.counter === 'finality')) return null;
    return done(r.effects, r.requirements);
  }

  // --- Dáin Ironfoot: the Equipment token just created is the thing attached
  if ((m = s.match(/^(Create a colorless Equipment artifact token named [A-Z][A-Za-z' ]+? with "[^"]+" and equip \{[^}]+\}(?:\{[^}]+\})*)\. When you do, attach it to target (creature you control)\.?$/i))) {
    const t = compileFn(`${m[1]}.`, { sourceName });
    const a = compileFn(`Attach it to target ${m[2]}.`, { sourceName });
    const te = t?.effects?.[0], ae = a?.effects?.[0];
    if (!ok(t) || t.effects.length !== 1 || te.kind !== 'create-token' || !/Equipment/.test(te.typeLine || '') || !ok(a) || a.effects.length !== 1 || ae.kind !== 'attach' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].bind !== ae.creatureBind) return null;
    return done([te, { kind: 'b154B-attach-new-token', creatureBind: ae.creatureBind }], a.requirements);
  }

  // --- Diviner of Mist: "an instant or sorcery spell from your graveyard with mana value 4 or less" is read in the order the older reader knows
  if ((m = s.match(/^(.*?)(\b(?:an? )?[a-z ]+? spell) from your graveyard (with mana value \d+ or less)( without paying its mana cost.*)$/i)) && /^(?:mill [a-z0-9]+ cards?\. )?you may cast /i.test(s)) {
    const r = compileFn(`${m[1]}${m[2]} ${m[3]} from your graveyard${m[4]}`, { sourceName });
    if (!ok(r) || !r.effects.some(e => e.kind === 'cast-from-graveyard' && e.free && e.exileInstead) || !/If that spell would be put into your graveyard, exile it instead/i.test(s)) return null;
    return done(r.effects, r.requirements);
  }

  // --- Demonic Covenant: mill two; two cards with the very same card types milled -> sacrifice it
  if ((m = s.match(new RegExp(`^(Create (?:a|an) [^.]*?\\btokens?\\b[^.]*?), then mill two cards\\. If two cards that share all their card types were milled this way, sacrifice (?:this [a-z]+|${SELF})\\.?$`, 'i')))) {
    const t = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(t) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token' || t.requirements.length) return null;
    return done([t.effects[0], { kind: 'b154B-mill-share-sac', amount: 2 }]);
  }

  // --- Rampaging Aetherhood: energy equal to its power, then pay some of it for counters on it
  if ((m = s.match(new RegExp(`^You get an amount of \\{E\\} equal to (?:this [a-z]+|${SELF})'?s power\\. Then you may pay one or more \\{E\\}\\. If you do, put that many \\+1/\\+1 counters on (?:this [a-z]+|${SELF})\\.?$`, 'i')))) {
    return done([{ kind: 'b154B-energy-power-counters', bind: 'b154Bpay' }], [{ kind: 'number', bind: 'b154Bpay', label: 'How many {E} do you pay? (0 = none; you get {E} equal to its power first)', min: 0, max: 99 }]);
  }

  // --- Localized Destruction: energy, then pay any for indestructible on the creatures with exactly that power (and the sweep follows)
  if ((m = s.match(/^You get ((?:\{E\})+), then you may pay one or more \{E\}\. If you do, each creature you control with power equal to the amount of \{E\} paid this way gains indestructible until end of turn\.( Destroy all creatures\.)?$/i))) {
    const sweep = m[2] ? compileFn('Destroy all creatures.', { sourceName }) : null;
    if (m[2] && (!ok(sweep) || sweep.requirements.length)) return null;
    return done([{ kind: 'b154B-energy-power-indestructible', gain: m[1].length / 3, bind: 'b154Bpay' }, ...(sweep ? sweep.effects : [])],
      [{ kind: 'number', bind: 'b154Bpay', label: `How many {E} do you pay? (0 = none; you get ${m[1].length / 3} {E} first)`, min: 0, max: 99 }]);
  }

  // --- Venerable Warsinger: the mana value limit is the damage this creature just dealt (counted as the target is chosen)
  if ((m = s.match(/^((?:You may )?return target creature card with mana value X or less from your graveyard to the battlefield), where X is the amount of damage this creature dealt to that player\.?$/i))) {
    return xLimit(compileFn, sourceName, m[1], { kind: 'binding', bind: 'eventAmount' }, 'the damage dealt');
  }

  // --- Astelli Reclaimer: the mana value limit is the mana spent to cast it
  if ((m = s.match(/^(Return target noncreature, nonland permanent card with mana value X or less from your graveyard to the battlefield), where X is the amount of mana spent to cast this creature\.?$/i))) {
    return xLimit(compileFn, sourceName, m[1], { kind: 'b101-mana-spent' }, 'the mana spent to cast it');
  }
  return null;
}

/** "<return target … with mana value X or less from your graveyard to the battlefield>" with X counted as the target is chosen. */
function xLimit(compileFn, sourceName, base, expr, what) {
  const r = compileFn(`${base}.`, { sourceName });
  const g = (r?.requirements || [])[r?.requirements?.length - 1];
  if (!ok(r) || !g || g.kind !== 'graveyard-target' || !/mana value x or less/i.test(g.scope || '') || !r.effects.some(e => e.kind === 'return-from-graveyard' && e.to === 'battlefield')) return null;
  g.xExpr = expr; g.label = `${g.label} (X: ${what})`;
  return done([{ kind: 'set-x', amount: expr }, ...r.effects], r.requirements);
}

const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);

/** Effects. Returns true when handled. */
export function applyB154B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b154B-')) return false;
  const me = playerOf(game, controllerId);

  if (k === 'b154B-reveal-put') {
    const top = me?.deck?.remainingLibrary?.[0];
    if (!top) { notes.push('The library is empty: nothing to reveal.'); bindings.__notDone = true; return true; }
    const d = definitionFor(game, top), name = d?.name || 'a card', mv = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
    notes.push(`${me.displayName} reveals ${name}.`);
    if (PERMANENT.test(d?.typeLine || '') && mv <= effect.maxMv && bindings[effect.bind]) { moveCard(game, top.instanceId, 'battlefield', { controllerId, onEvent: emit }); notes.push(`${name} enters the battlefield.`); }
    else { moveCard(game, top.instanceId, 'hand', { onEvent: emit }); notes.push(`${name} goes to ${me.displayName}'s hand.`); }
    return true;
  }

  if (k === 'b154B-attach-new-token') {
    const id = [].concat(bindings.lastCreated || []).pop(), host = bindings[effect.creatureBind];
    if (!id || !host || !locateCardInGame(game, id) || locateCardInGame(game, id).zone !== 'battlefield') { notes.push('There is nothing to attach.'); return true; }
    if (locateCardInGame(game, host)?.zone !== 'battlefield') { notes.push('The creature is no longer there: the Equipment stays unattached.'); return true; }
    bindings.__b154Beq = id;
    applyFx([{ kind: 'attach', equipmentBind: '__b154Beq', creatureBind: effect.creatureBind }]);
    return true;
  }

  if (k === 'b154B-mill-share-sac') {
    const before = (me?.deck?.remainingLibrary || []).slice(0, effect.amount || 2).map(c => c.instanceId);
    applyFx([{ kind: 'mill', scope: 'you', amount: effect.amount || 2 }]);
    const milled = before.filter(id => locateCardInGame(game, id)?.zone === 'graveyard');
    if (milled.length !== 2) { notes.push('Fewer than two cards were milled: nothing is sacrificed.'); return true; }
    const [a, b] = milled.map(id => cardTypesOf(definitionFor(game, locateCardInGame(game, id).card)?.typeLine));
    const same = a.size > 0 && a.size === b.size && [...a].every(t => b.has(t));
    notes.push(same ? 'The two milled cards share all their card types.' : 'The two milled cards do not share all their card types.');
    if (same) applyFx([{ kind: 'sacrifice', bind: 'sourceId' }]);
    return true;
  }

  if (k === 'b154B-energy-power-counters') {
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (!me || !src || src.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return true; }
    const gain = Math.max(0, Number(effectivePower(src.card, definitionFor(game, src.card), game) || 0));
    me.counters = me.counters || {};
    me.counters.energy = Number(me.counters.energy || 0) + gain;
    notes.push(`${me.displayName} gets ${gain} {E}.`);
    const pay = Math.min(Math.max(0, Math.floor(Number(bindings[effect.bind]) || 0)), Number(me.counters.energy));
    if (pay < 1) { notes.push('No {E} is paid.'); bindings.__notDone = true; return true; }
    me.counters.energy -= pay;
    notes.push(`${me.displayName} pays ${pay} {E}.`);
    bindings.__notDone = false;
    applyFx([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: pay }]);
    return true;
  }

  if (k === 'b154B-energy-power-indestructible') {
    if (!me) return true;
    me.counters = me.counters || {};
    me.counters.energy = Number(me.counters.energy || 0) + effect.gain;
    notes.push(`${me.displayName} gets ${effect.gain} {E}.`);
    const pay = Math.min(Math.max(0, Math.floor(Number(bindings[effect.bind]) || 0)), Number(me.counters.energy));
    if (pay < 1) { notes.push('No {E} is paid.'); return true; }
    me.counters.energy -= pay;
    notes.push(`${me.displayName} pays ${pay} {E}.`);
    let n = 0;
    for (const c of [...(me.deck?.battlefield || [])]) {
      const d = definitionFor(game, c);
      if (!/\bCreature\b/.test(d?.typeLine || '') || (c.controllerId || me.playerId) !== controllerId) continue;
      if (Number(effectivePower(c, d, game)) !== pay) continue;
      bindings.__b154Bc = c.instanceId;
      applyFx([{ kind: 'grant-keyword', bind: '__b154Bc', keyword: 'indestructible', enabled: true, expires: 'cleanup' }]);
      n++;
    }
    notes.push(`${n} creature${n === 1 ? '' : 's'} with power ${pay} gain${n === 1 ? 's' : ''} indestructible until end of turn.`);
    return true;
  }
  return false;
}
