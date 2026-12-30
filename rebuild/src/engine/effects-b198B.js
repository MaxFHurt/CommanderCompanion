// Card rules batch 88 (agent B): popular cards still by hand (fifth pass). All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability
// resolves are asked by gatherB198B (hooked in ops.js, before the effects run).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\u2019/g, "'").replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const lib = p => p?.deck?.remainingLibrary || [];
const shuffled = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Each opponent's reveal for Gift of Perfection: the cards from the top down to the first creature card. */
function reveals(game, me) {
  return living(game).filter(p => p.playerId !== me).map(p => {
    const all = lib(p), at = all.findIndex(c => isType(definitionFor(game, c), 'Creature'));
    return { p, cards: at < 0 ? [...all] : all.slice(0, at + 1), creature: at < 0 ? null : all[at] };
  });
}

/** Put a card onto the battlefield under `me` with a +1/+1 counter; it is a Borg artifact creature and nothing else. */
function assimilate(game, me, id, notes, emit, apply) {
  moveCard(game, id, 'battlefield', { controllerId: me, onEvent: emit });
  const hit = onField(game, id);
  if (!hit) return;
  hit.card.counters = hit.card.counters || {};
  hit.card.counters['+1/+1'] = Number(hit.card.counters['+1/+1'] || 0) + 1;
  hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', addTypes: ['Artifact'], subtypes: ['Borg'], replaceSubtypes: true, keywords: [], colors: null, power: null, toughness: null }];
  notes.push(`${nameOf(game, hit.card)} is assimilated: a Borg artifact creature with a +1/+1 counter, under ${playerOf(game, me)?.displayName || 'your'} control.`);
}

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB198B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase(), me = String(sourceName).toLowerCase();
  const c = t => compileFn(t, { sourceName });
  const one = (kind, extra = {}) => done([{ kind, ...extra }]);
  let m;

  // Summon the School: the spell makes the tokens; the other line is an ability of the card in the graveyard (legal.js abilityZone).
  if ((m = s.match(/^(Create two 1\/1 blue Merfolk Wizard creature tokens)\. Tap four untapped Merfolk you control: Return this card from your graveyard to your hand$/i))) {
    const r = c(`${m[1]}.`);
    return ok(r) ? done(r.effects, r.requirements) : null;
  }
  // Serene Master: the attacker it blocks is the only creature "blocking or blocked by it".
  if (l === "exchange its power and the power of target creature it's blocking until end of combat") {
    return done([{ kind: 'b198B-exchange-power', bind: 'b198Bblocked' }],
      [{ kind: 'target', bind: 'b198Bblocked', scope: 'target creature blocking or blocked by it', label: "target creature it's blocking" }]);
  }
  // Pollen Lullaby
  if ((m = s.match(/^(Prevent all combat damage that would be dealt this turn)\. (Clash with an opponent)\. If you win, creatures that player controls don't untap during the player's next untap step$/i))) {
    const r = c(`${m[1]}. ${m[2]}.`);
    return ok(r) && r.effects.some(e => e.kind === 'clash') ? done([...r.effects, { kind: 'b198B-clash-lock', bind: r.effects.find(e => e.kind === 'clash').bind }], r.requirements) : null;
  }
  // Borg Queen
  if (/^assimilate target creature card from an opponent's graveyard$/i.test(s)) {
    return done([{ kind: 'b198B-assimilate', bind: 'b198Bdead' }],
      [{ kind: 'graveyard-target', bind: 'b198Bdead', scope: "target creature card in an opponent's graveyard", label: "target creature card in an opponent's graveyard" }]);
  }
  // Gift of Perfection
  if (l === 'each opponent reveals cards from the top of their library until they reveal a creature card. assimilate one of the creature cards revealed this way. then each opponent puts the other cards they revealed this way on the bottom of their library in a random order') return one('b198B-gift');
  return null;
}

// ---------------------------------------------------------------------------------------------
/** ops.js hook: choices made as it resolves. */
export function gatherB198B(game, top, player, bindings, ask) {
  const effects = top.effects || [];
  const base = { playerId: player.playerId, cancellable: false, source: top.label };
  if (effects.some(e => e.kind === 'b198B-gift')) {
    const rows = reveals(game, player.playerId).filter(r => r.creature);
    bindings.b198Bgift = rows.length > 1 ? ask('b198B-gift', () => ({ ...base, kind: 'choose-one', title: 'Gift of Perfection', prompt: 'Assimilate one of the revealed creature cards.',
      options: rows.map(r => ({ id: r.creature.instanceId, label: nameOf(game, r.creature), sub: `${r.p.displayName}'s library`, instanceId: r.creature.instanceId, definitionId: r.creature.definitionId })) })) : rows[0]?.creature.instanceId || null;
  }
}

// ---------------------------------------------------------------------------------------------
export function applyB198B(game, controllerId, effect, bindings, notes, apply, emit) {
  if (effect.kind === 'b198B-exchange-power') {
    const self = onField(game, bindings.sourceId), other = onField(game, bindings[effect.bind]);
    if (!self || !other) { notes.push('Nothing is exchanged.'); return true; }
    const power = h => effectivePower(h.card, definitionFor(game, h.card), game);
    const mine = power(self), theirs = power(other);
    for (const [h, d] of [[self, theirs - mine], [other, mine - theirs]]) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'pt', power: d, toughness: 0, expires: 'end-combat' }];
    notes.push(`${nameOf(game, self.card)} and ${nameOf(game, other.card)} exchange power until end of combat (${theirs} and ${mine}).`);
    return true;
  }
  if (effect.kind === 'b198B-clash-lock') {
    const r = bindings[effect.bind] || {}, opp = playerOf(game, r.opponent);
    if (!r.won || !opp) return true;
    opp.skipNextUntap = [...new Set([...(opp.skipNextUntap || []), 'Creature'])];   // flow.js untapStep
    notes.push(`${opp.displayName}'s creatures don't untap during their next untap step.`);
    return true;
  }
  if (effect.kind === 'b198B-assimilate') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (hit?.zone !== 'graveyard') { notes.push('The card is no longer in that graveyard.'); return true; }
    assimilate(game, controllerId, id, notes, emit, apply);
    return true;
  }
  if (effect.kind === 'b198B-gift') {
    const rows = reveals(game, controllerId);
    const pick = bindings.b198Bgift;
    for (const r of rows) notes.push(`${r.p.displayName} reveals ${r.cards.map(x => nameOf(game, x)).join(', ') || 'no cards'}.`);
    const chosen = rows.find(r => r.creature?.instanceId === pick);
    if (chosen) assimilate(game, controllerId, pick, notes, emit, apply);
    for (const r of rows) {
      const rest = shuffled(r.cards.filter(x => x.instanceId !== pick));
      const ids = new Set(rest.map(x => x.instanceId));
      r.p.deck.remainingLibrary = [...lib(r.p).filter(x => !ids.has(x.instanceId)), ...rest];
    }
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
// Casting (casting.js / ops.js): Voltage Surge's optional artifact sacrifice, Dragonlord's Prerogative's optional reveal.
export const optionalArtifactB198B = text => /As an additional cost to cast this spell, you may sacrifice an artifact\./i.test(String(text || ''));
const DRAGON_LINE = /If you revealed a Dragon card or controlled a Dragon as you cast this spell, this spell can['\u2019]?t be countered\.[ \t]*/i;
/** ops.js castText: what the resolving spell says, with its additional cost paid or not. */
export function castTextB198B(t, original, paid) {
  let s = t.replace(new RegExp(DRAGON_LINE.source, 'gi'), '');
  if (!optionalArtifactB198B(original)) return s;
  const m = s.match(/If this spell['\u2019]?s additional cost was paid, [^.]+? deals (\d+) damage instead\./i);
  if (!m) return s;
  s = s.replace(m[0], '').replace(/[ \t]+(?=\n|$)/g, '');
  return paid ? s.replace(/deals \d+ damage/i, `deals ${m[1]} damage`) : s;
}
const isDragon = d => !!d && (/\bDragon\b/.test(String(d.typeLine || '').split('//')[0].split('\u2014')[1] || '') || /\bChangeling\b/.test(String(d.oracleText || '')));
/** ops.js: "you may reveal a Dragon card from your hand" (not asked when a Dragon you control already covers it). */
export function revealDragonB198B(game, player, card, def, ask) {
  if (!/As an additional cost to cast this spell, you may reveal a Dragon card from your hand\./i.test(String(def.oracleText || ''))) return false;
  if ((player.deck.battlefield || []).some(c => isDragon(definitionFor(game, c)))) return false;
  const rows = (player.deck.hand || []).filter(c => c.instanceId !== card.instanceId && isDragon(definitionFor(game, c)));
  if (!rows.length) return false;
  const pick = ask('cost:reveal-dragon', () => ({ playerId: player.playerId, cancellable: true, private: true, kind: 'choose-one', source: def.name, title: `${def.name} \u2014 additional cost`, prompt: "You may reveal a Dragon card from your hand; then this spell can't be countered.",
    options: [{ id: 'none', label: 'Reveal nothing' }, ...rows.map(c => ({ id: c.instanceId, label: nameOf(game, c), instanceId: c.instanceId, definitionId: c.definitionId }))] }));
  return rows.some(c => c.instanceId === pick);
}
/** effects-b186C.js uncounterableB186C: the Dragon was revealed, or one was controlled as the spell was cast. */
export function uncounterableB198B(obj, text) {
  return DRAGON_LINE.test(String(text)) && !!(obj?.effectBindings?.revealedDragonB198B || obj?.castStateB188C?.dragon);
}
