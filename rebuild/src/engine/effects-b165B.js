// Phase 15 batch 55 (agent B, third pass): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Tyvar, Jubilant Brawler / Overlord of the Balemurk: "Mill N cards, then you may return a <filtered> card from your graveyard to …"
//    (the older reader only knew a bare type; the filter words are read by cardFitsWords, so mana-value limits and "non-Avatar" work).
//  - Sheoldred // The True Scriptures: "each opponent sacrifices a nontoken creature or planeswalker of their choice".
//  - Stuffy Doll / Saskia the Unyielding: "it deals that much damage to the chosen player" ("choose a player" is asked as the permanent enters: abilities.js, ops.js).
//  - Kazuul, Tyrant of the Cliffs: "Whenever a creature an opponent controls attacks, if you're the defending player, create … unless that creature's controller pays {3}."
//  - Phyrexian Obliterator: "Whenever a source deals damage to this creature, that source's controller sacrifices that many permanents of their choice."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const NUMW = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

const TYPE_W = '(?:creature|planeswalker|artifact|land)';
const ALT_W = `(?:non-?[A-Za-z]+ )?${TYPE_W}(?: with mana value \\d+ or less)?`;
const FILTER_RX = new RegExp(`^${ALT_W}(?: or an? ${ALT_W})?$`, 'i');

const DAMAGE_EVENTS = ['damage-permanent', 'combat-damage-creature'];
export const WORDING_B165B = /^Whenever a source deals damage to (?:this creature|this permanent)$/i;
export const PROBE_EVENTS_B165B = ['damage-permanent', 'combat-damage-creature'];
export const PROBE_VARIANTS_B165B = [{}];
/** true / false when this batch reads the wording, undefined to leave it to the other readers. */
export function b165bTriggerMatch(game, row, t, event) {
  if (!WORDING_B165B.test(String(t || '').trim())) return undefined;
  return DAMAGE_EVENTS.includes(event?.type) && Number(event.amount) > 0 && event.targetId === row.card?.instanceId;
}

/** triggers.js triggerMatches (it knows the ability's effect): Kazuul's "if you're the defending player" is checked as the attack is declared. */
export function b165bAbilityMatch(game, row, ability, t, event) {
  if (!/^Whenever a creature an opponent controls attacks$/i.test(String(t || '').trim()) || !/^if you're the defending player, /i.test(String(ability?.effect || '').trim())) return undefined;
  const me = row.player?.playerId;
  return event?.type === 'attacks' && !!event.controllerId && event.controllerId !== me && event.defenderId === me;
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB165B(text, compileFn, sourceName = 'This card') {
  const s0 = norm(text);
  let m;
  if (!compileFn || !s0) return null;
  const c = t => compileFn(t, { sourceName });
  const s = s0;

  // ---- Tyvar / Overlord of the Balemurk: mill, then may return a filtered card (the milled cards can be chosen) ----
  if ((m = s.match(/^mill (a|one|two|three|four|five|six|seven|eight|nine|ten|\d+) cards?, then you may return an? (.+?) cards? from your graveyard to (your hand|the battlefield)\.?$/i)) ||
      (m = s.match(/^mill (a|one|two|three|four|five|six|seven|eight|nine|ten|\d+) cards?, then you may return an? (.+? with mana value \d+ or less) from your graveyard to (your hand|the battlefield)\.?$/i))) {
    const words = m[2].replace(/ cards?\b/gi, '');   // "non-Avatar creature card or a planeswalker" -> "non-Avatar creature or a planeswalker"
    if (!FILTER_RX.test(words) || /^(?:creature|planeswalker|artifact|land)$/i.test(words)) return null;   // a bare type is read by the older reader
    const toBf = /battlefield/i.test(m[3]);
    if (toBf && /\bplaneswalker\b/i.test(words)) return null;   // a planeswalker would need its loyalty set: leave it
    const n = NUMW[m[1].toLowerCase()] ?? Number(m[1]);
    const r = c(`Mill ${n} cards, then you may return a creature card from your graveyard to ${m[3]}.`);
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'mill' || r.effects[0].amount !== n || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-multi' || r.requirements[0].plusMill !== n
      || r.effects[1].kind !== (toBf ? 'graveyard-to-battlefield-many' : 'graveyard-to-hand-many') || r.effects[1].bind !== r.requirements[0].bind) return null;
    const filter = words.toLowerCase().replace(/\bor an? /g, 'or ');
    return done(r.effects, [{ ...r.requirements[0], filter, label: `up to one ${m[2].replace(/ cards?\b/gi, '').replace(/\bor an? /g, 'or ')} card in your graveyard` }]);
  }

  // ---- Sheoldred // The True Scriptures: the edict skips tokens ----
  if ((m = s.match(/^each opponent sacrifices a nontoken (creature or planeswalker|creature|artifact|enchantment) of their choice\.?$/i))) {
    const r = c(`Each opponent sacrifices a ${m[1]} of their choice.`);
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || e.scope !== 'each-opponent' || e.amount !== 1 || r.requirements.length !== 1 || q.kind !== 'card-selection' || q.scope !== 'each-opponent' || q.bind !== e.bind) return null;
    const filter = `${e.filter}|nontoken`;
    return done([{ ...e, filter }], [{ ...q, filter, label: `Choose a nontoken ${m[1]} to sacrifice` }]);
  }

  // ---- Kazuul: the attacker's controller may pay; the defending-player check is the trigger's (b165bAbilityMatch) and is repeated as the effect resolves ----
  if ((m = s.match(/^if you're the defending player, (create [^.]+? token) unless that creature's controller pays (\{[^}]+\})\.?$/i)) && !/\btokens\b|\bfor each\b|\bwhere\b/i.test(m[1])) {
    const r = c(`${m[1]}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return done([{ kind: 'b165B-defending-check', skip: 2 }, { kind: 'unless-pays', cost: m[2], xFromPower: false, payerBind: 'eventController', skip: 1 }, r.effects[0]]);
  }

  // ---- Stuffy Doll / Saskia: "it" is set by bindingsB165B (the Doll itself; the creature that dealt the damage) ----
  if (/^it deals that much damage to the chosen player\.?$/i.test(s))
    return done([{ kind: 'b165B-dmg-chosen', amount: { kind: 'binding', bind: 'eventAmount' }, sourceName }]);

  // ---- Phyrexian Obliterator: the damage source's controller (eventController) sacrifices as many permanents as the damage dealt ----
  if (/^that source's controller sacrifices that many permanents of their choice\.?$/i.test(s)) {
    const bind = 'b165Bsac0';
    return done([{ kind: 'sacrifice-many', scope: 'you', amount: { kind: 'binding', bind: 'eventAmount' }, filter: 'permanent', playerBind: 'eventController', bind }],
      [{ kind: 'b165B-pick-perms', bind, playerBind: 'eventController', amountBind: 'eventAmount' }]);
  }
  return null;
}

/** triggers: which creature "it" is for the chosen-player damage lines (ops.js triggerBindings). */
export function bindingsB165B(ev, text, bindings, trigger) {
  const s = String(text || '');
  if (!/it deals that much damage to the chosen player\.?$/i.test(s)) return;
  if (/^Whenever this creature is dealt damage, /i.test(s)) bindings.b165BIt = trigger?.sourceId || null;   // Stuffy Doll: the Doll deals it
  else if (/^Whenever a creature you control deals combat damage to a player, /i.test(s) && ev?.type === 'combat-damage-player') bindings.b165BIt = ev.sourceId || null;   // Saskia: the creature that hit
}

/** Applies a b165B effect. Returns true if handled. */
export function applyB165B(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b165B-')) return false;
  if (k === 'b165B-defending-check') {
    if (!bindings.defendingPlayer || bindings.defendingPlayer !== controllerId) { bindings.skipEffects = effect.skip || 0; notes.push("You aren't the defending player."); }
    return true;
  }
  if (k === 'b165B-dmg-chosen') {
    // The chosen player is remembered on the permanent that chose them (card.chosenPlayerId, set as it entered).
    const holder = locateCardInGame(game, bindings.sourceId)?.card;
    const who = holder?.chosenPlayerId, q = playerOf(game, who), amount = Math.max(0, Number(bindings.eventAmount || 0));
    if (!q || q.eliminated) { notes.push('There is no chosen player to be dealt the damage.'); return true; }
    if (!bindings.b165BIt || !locateCardInGame(game, bindings.b165BIt)) { notes.push('The creature that deals the damage is gone.'); return true; }
    if (!amount) return true;
    const prev = bindings.sourceId;
    bindings.sourceId = bindings.b165BIt; bindings.__b165Bp = q.playerId;   // the creature is the source of the damage
    try { run([{ kind: 'damage', amount, bind: '__b165Bp', sourceName: effect.sourceName }]); } finally { bindings.sourceId = prev; }
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB165B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (typeof req.kind !== 'string' || !req.kind.startsWith('b165B-')) return false;
  const name = ctx?.sourceName || 'the ability';
  if (req.kind === 'b165B-pick-perms') {
    // "that source's controller sacrifices that many permanents of their choice": that player chooses, on their own device.
    const q = playerOf(game, bindings[req.playerBind]);
    const need0 = Math.max(0, Number(bindings[req.amountBind] || 0));
    const rows = q ? (q.deck?.battlefield || []).filter(c => (c.controllerId || q.playerId) === q.playerId) : [];
    const need = Math.min(need0, rows.length);
    if (!q || !need) { bindings[req.bind] = []; return true; }
    if (need === rows.length) { bindings[req.bind] = rows.map(c => c.instanceId); return true; }
    const pick = [].concat(ask(key, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: `${name} — ${q.displayName}`, prompt: `${q.displayName}: choose ${need} permanent${need === 1 ? '' : 's'} to sacrifice.`, options: rows.map(c => util.cardOption(game, c, q, 'Sacrifice this')), min: need, max: need })) || []);
    const ids = pick.filter(id => rows.some(c => c.instanceId === id)).slice(0, need);
    bindings[req.bind] = ids.length === need ? ids : rows.slice(0, need).map(c => c.instanceId);
    return true;
  }
  return false;
}
