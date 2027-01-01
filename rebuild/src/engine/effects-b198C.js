// Phase 14 batch 88 (agent C): attack and block taxes. All code here; effects.js, rules.js, abilities.js, ops.js, flow.js and
// attachments.js have only hook lines.
//  - "Creatures can't attack you [or planeswalkers you control] unless their controller pays …" (Ghostly Prison, Propaganda,
//    Windborn Muse, Baird, Archon of Absolution, Sphere of Safety, Collective Restraint, Norn's Annex, Koskun Falls, Elephant
//    Grass, Dáin, Archangel of Tithes; planeswalkers only: Oko, Onakke Oathkeeper; per counters: Nils)
//  - "Enchanted creature can't attack [or block] unless its controller pays …" (Brainwash, Oppressive Rays, Cowed by Wisdom)
//  - "Creatures can't block unless …" while Archangel of Tithes attacks; Whipgrass Entangler's granted ability
//  - "Until your next turn / This turn, creatures can't attack … unless …" (Sivitri, Forbidding Spirit, Yojimbo, War Tax)
// A tax never makes an attack illegal: it is asked and paid as attackers (blockers) are declared (flow.js). A creature that
// "attacks each combat if able" or is goaded is never forced to pay (rules.js). Freeplay and a judge's override ask nothing.
import { nowDef } from './entry.js';
import { parseManaCost, planMana, playerManaAvailability } from './rules.js';
import { effectivePower } from './combat.js';
import { attackablePermanents } from '../game/helpers.js';

const alive = game => (game?.players || []).filter(p => !p.eliminated);
const permanents = game => alive(game).flatMap(player => (player.deck?.battlefield || []).map(card => ({ card, player })));
const lines = def => String(def?.oracleText || '').split('\n').map(l => l.replace(/\([^()]*\)/g, '').trim()).filter(Boolean);
const front = def => String(def?.typeLine || '').split('—')[0];
const subtypes = def => String(def?.typeLine || '').split('—').slice(1).join(' ');

// --- static lines -----------------------------------------------------------------------------------------------------

const COST = '(\\{\\d+\\}|\\{[WUBRG]\\/P\\}|\\{X\\})';
const DEFEND = new RegExp(`^(?:Domain — )?(As long as this creature is untapped, |As long as you have an enduring story, )?(Nonblack creatures|Creatures) can['’]t attack (you or planeswalkers you control|planeswalkers you control|you) unless their controller pays ${COST} for each (?:of those creatures|creature they control that['’]s attacking (?:you|a planeswalker you control))(?:, where X is the number of (enchantments you control|basic land types among lands you control))?\\.$`, 'i');
const BAN = /^(Black) creatures can['’]t attack you\.$/i;
const BY_COUNTERS = /^Each creature with one or more counters on it can['’]t attack you or planeswalkers you control unless its controller pays \{X\}, where X is the number of counters on that creature\.$/i;
const NO_BLOCK_WHILE_ATTACKING = /^As long as this creature is attacking, creatures can['’]t block unless their controller pays (\{\d+\}) for each of those creatures\.$/i;
const ENCHANTED = /^Enchanted creature can['’]t attack( or block)? unless its controller pays (\{\d+\})( for each card in your hand)?\.$/i;
const SELF_PER = /^This creature can['’]t attack or block unless its controller pays \{1\} for each Cleric on the battlefield\.$/i;
const RAYS = /^Activated abilities of enchanted creature cost \{(\d+)\} more to activate\.$/i;
const COLOR_OF = { black: 'B' };

/** abilities.js: is this static line applied by this module? */
export function staticB198C(line) {
  const l = String(line || '').replace(/\([^()]*\)/g, '').trim();
  const m = l.match(DEFEND);
  if (m) return (m[4].toUpperCase() === '{X}') === !!m[5];
  return BAN.test(l) || BY_COUNTERS.test(l) || NO_BLOCK_WHILE_ATTACKING.test(l) || ENCHANTED.test(l) || SELF_PER.test(l) || RAYS.test(l);
}

const basicTypes = (game, player) => {
  const found = new Set();
  for (const c of player.deck?.battlefield || []) {
    const t = String(nowDef(game, c)?.typeLine || '');
    if (/\bLand\b/.test(t)) for (const w of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) if (t.includes(w)) found.add(w);
  }
  return found.size;
};
/** Storied: once three artifacts, legendaries and/or Sagas, for the rest of the game (the same rule effects.js uses). */
function enduringStory(game, player) {
  if (!player.enduringStory && (player.deck?.battlefield || []).filter(c => /\bArtifact\b|\bSaga\b|\bLegendary\b/.test(nowDef(game, c)?.typeLine || '')).length >= 3) player.enduringStory = true;
  return !!player.enduringStory;
}
const counterCount = card => Object.values(card?.counters || {}).reduce((n, v) => n + Math.max(0, Number(v) || 0), 0);
const costOf = (symbol, n) => {
  const d = symbol.match(/^\{(\d+)\}$/);
  return d ? { generic: Number(d[1]) * n, symbols: '' } : { generic: 0, symbols: symbol.toUpperCase().repeat(n) };
};

const empty = () => ({ generic: 0, symbols: '', life: 0, from: [] });
function add(sum, part, from) {
  if (!part.generic && !part.symbols && !part.life) return sum;
  sum.generic += part.generic || 0; sum.symbols += part.symbols || ''; sum.life += part.life || 0;
  if (from && !sum.from.includes(from)) sum.from.push(from);
  return sum;
}
export const hasTax = t => !!t && !!(t.generic || t.symbols || t.life);
export const taxMana = t => `${t.generic ? `{${t.generic}}` : ''}${t.symbols || ''}`;
export const taxText = t => [taxMana(t), t.life ? `${t.life} life` : ''].filter(Boolean).join(' and ');
export const sumTaxes = list => list.reduce((s, t) => { add(s, t); for (const n of t.from || []) if (!s.from.includes(n)) s.from.push(n); return s; }, empty());

/** Auras on this creature and its own granted lines: the tax to attack ('attack') or block ('block') at all. */
function ownTaxes(game, card, sum, what) {
  for (const { card: src, player } of permanents(game)) {
    if (src.attachedTo !== card.instanceId) continue;
    const def = nowDef(game, src);
    for (const l of lines(def)) {
      const m = l.match(ENCHANTED);
      if (!m || (what === 'block' && !m[1])) continue;
      add(sum, costOf(m[2], m[3] ? (player.deck?.hand || []).length : 1), def.name);
    }
  }
  const def = nowDef(game, card);
  const n = lines(def).filter(l => SELF_PER.test(l)).length;
  if (n) {
    const clerics = permanents(game).filter(x => { const d = nowDef(game, x.card); return /\bCleric\b/.test(subtypes(d)) || (/\b(?:Creature|Kindred|Tribal)\b/.test(front(d)) && /(?:^|\n)\s*Changeling\b/i.test(String(d?.oracleText || ''))); }).length;
    add(sum, { generic: n * clerics }, def.name);
  }
}

/**
 * The tax for this creature to attack `defenderId` (targetId: a planeswalker or battle of theirs, null for the player).
 * Returns { generic, symbols, life, from: [card names] }.
 */
export function attackTaxB198C(game, card, defenderId, targetId = null) {
  const sum = empty();
  if (!card) return sum;
  const defender = alive(game).find(p => p.playerId === defenderId);
  const target = targetId && defender ? attackablePermanents(game, defender).find(x => x.card.instanceId === targetId) : null;
  const atPlayer = !targetId, atWalker = target?.kind === 'planeswalker';
  const colors = nowDef(game, card)?.colors || [];
  for (const { card: src } of defender ? (defender.deck?.battlefield || []).map(c => ({ card: c })) : []) {
    const def = nowDef(game, src);
    for (const l of lines(def)) {
      let m;
      if ((m = l.match(DEFEND))) {
        const [, when, who, whom, symbol, count] = m;
        const scope = whom.toLowerCase();
        if (!(scope === 'you' ? atPlayer : scope === 'planeswalkers you control' ? atWalker : atPlayer || atWalker)) continue;
        if (/^nonblack/i.test(who) && colors.includes('B')) continue;
        if (when && /untapped/i.test(when) && src.tapped) continue;
        if (when && /enduring story/i.test(when) && !enduringStory(game, defender)) continue;
        if (symbol.toUpperCase() === '{X}') {
          if (!count) continue;
          const x = /enchantments/i.test(count) ? (defender.deck.battlefield || []).filter(c => /\bEnchantment\b/.test(front(nowDef(game, c)))).length : basicTypes(game, defender);
          add(sum, { generic: x }, def.name);
        } else add(sum, costOf(symbol, 1), def.name);
      } else if (BY_COUNTERS.test(l) && (atPlayer || atWalker)) add(sum, { generic: counterCount(card) }, def.name);
    }
  }
  for (const e of game.b198CTax || []) {
    if (e.block) continue;   // b214B: War Cadence taxes blocks
    if (e.turnOnly != null && e.turnOnly !== game.turnNumber) continue;
    if (e.scope !== 'all' && !(e.owner === defenderId && (atPlayer || (e.scope === 'you-pw' && atWalker)))) continue;
    add(sum, { generic: e.generic, life: e.life }, e.name);
  }
  ownTaxes(game, card, sum, 'attack');
  return sum;
}

/** The tax for this creature to block at all (once, however many attackers it blocks). */
export function blockTaxB198C(game, card) {
  const sum = empty();
  if (!card) return sum;
  const attacking = new Set((game.combatState?.attackers || []).map(a => a.instanceId));
  for (const { card: src } of permanents(game)) {
    if (!attacking.has(src.instanceId)) continue;
    const def = nowDef(game, src);
    for (const l of lines(def)) { const m = l.match(NO_BLOCK_WHILE_ATTACKING); if (m) add(sum, costOf(m[1], 1), def.name); }
  }
  for (const e of game.b198CTax || []) if (e.block && e.turnOnly === game.turnNumber) add(sum, { generic: e.generic }, e.name);   // b214B: War Cadence
  ownTaxes(game, card, sum, 'block');
  return sum;
}

/** rules.js validateAttack: "Black creatures can't attack you." Their planeswalkers and battles may still be attacked. */
export function attackBanB198C(game, card, defenderId, targetId = null) {
  if (targetId) return null;
  const defender = alive(game).find(p => p.playerId === defenderId);
  if ((game.b214Bban || []).some(e => e.turn === game.turnNumber && e.defender === defenderId && e.attacker === card?.controllerId)) return `Web of Inertia: those creatures can’t attack ${defender?.displayName} this turn.`;   // b214B
  for (const src of defender?.deck?.battlefield || []) {
    const def = nowDef(game, src);
    for (const l of lines(def)) {
      const m = l.match(BAN);
      if (m && (nowDef(game, card)?.colors || []).includes(COLOR_OF[m[1].toLowerCase()])) return `${def.name}: ${m[1].toLowerCase()} creatures can’t attack ${defender.displayName}.`;
    }
  }
  return null;
}
/** rules.js: an attack on this player costs nothing (and nothing bans it). */
export function freeAttackB198C(game, card, defenderId) {
  return !attackBanB198C(game, card, defenderId) && !hasTax(attackTaxB198C(game, card, defenderId, null));
}
/** rules.js: some attack on this player (them, or a planeswalker or battle of theirs) costs nothing. */
export function freeAnyB198C(game, card, defenderId) {
  if (freeAttackB198C(game, card, defenderId)) return true;
  const defender = alive(game).find(p => p.playerId === defenderId);
  return !!defender && attackablePermanents(game, defender).some(x => !hasTax(attackTaxB198C(game, card, defenderId, x.card.instanceId)));
}

/** rules.js: the extra {N} an Aura puts on this permanent's activated abilities (Oppressive Rays). */
export function activationIncreaseB198C(game, card) {
  if (!card) return 0;
  let n = 0;
  for (const { card: src } of permanents(game)) {
    if (src.attachedTo !== card.instanceId) continue;
    for (const l of lines(nowDef(game, src))) { const m = l.match(RAYS); if (m) n += Number(m[1]); }
  }
  return n;
}

// --- paying ----------------------------------------------------------------------------------------------------------

/** The ways this player can pay `tax` now: [] when they can't; more than one only for Phyrexian mana (mana or life). */
export function taxPlansB198C(game, player, tax, tapping = new Set()) {
  let payer = player;
  if (tapping.size) {   // creatures that will be tapped as they attack can't tap for mana
    const available = { ...(player.mana?.available || {}) };
    const battlefield = (player.deck?.battlefield || []).map(c => {
      if (!tapping.has(c.instanceId) || c.tapped) return c;
      const opts = c.manaCapacityOptions?.length ? c.manaCapacityOptions : (c.manaCapacityColor ? [c.manaCapacityColor] : []);
      if (c.manaCapacityRegistered && opts.length === 1) available[opts[0]] = Math.max(0, Number(available[opts[0]] || 0) - Math.max(1, Number(c.manaCapacityAmount || 1)));
      return { ...c, tapped: true };
    });
    payer = { ...player, mana: { ...player.mana, available }, deck: { ...player.deck, battlefield } };
  }
  const life = Number(player.life || 0);
  if (tax.life && life < tax.life) return [];
  const mana = taxMana(tax);
  if (!mana) return [{ chosen: null, lifePayment: 0 }];
  const plan = planMana(playerManaAvailability(payer, game), mana, 0, { lifeAvailable: Math.max(0, life - (tax.life || 0)) });
  if (!plan.ok) return [];
  if (!parseManaCost(mana).phyrexian.length) return [{ chosen: plan.chosen, lifePayment: 0 }];
  const seen = new Map();
  for (const alt of plan.alternatives) if (!seen.has(alt.lifePayment || 0)) seen.set(alt.lifePayment || 0, { chosen: alt.chosen, lifePayment: alt.lifePayment || 0 });
  return [...seen.values()];
}
/** The op's question; returns the chosen plan, or null for "don't pay". */
export function askTaxB198C(game, player, tax, ask, { key, verb, refuse, tapping }) {
  const plans = taxPlansB198C(game, player, tax, tapping);
  const label = p => [p.lifePayment ? [tax.generic ? `{${tax.generic}}` : '', `${p.lifePayment + tax.life} life`].filter(Boolean).join(' and ') : taxText(tax)].join('');
  const options = plans.length ? plans.map(p => ({ id: `pay${p.lifePayment}`, label: `Pay ${label(p)}` })) : [{ id: 'pay0', label: `Pay ${taxText(tax)}`, disabled: true }];
  const pick = ask(key, () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: tax.from[0] || 'Tax', title: `${tax.from.join(', ')} — pay to ${verb}?`,
    prompt: `To ${verb} you must pay ${taxText(tax)}${plans.length ? '' : ', and you can’t pay that now'}. Cancel to choose again.`,
    options: [...options, { id: 'no', label: refuse }] }));
  return plans.find(p => `pay${p.lifePayment}` === pick) || null;
}
export function payTaxB198C(game, player, tax, tapping, commit, lifePayment) {
  const plans = taxPlansB198C(game, player, tax, tapping);
  const plan = plans.find(p => p.lifePayment === lifePayment) || plans[0];
  if (!plan) return false;
  commit(game, { type: 'pay-mana', playerId: player.playerId, payment: plan.chosen || {}, lifeCost: tax.life || 0, label: `${player.displayName} pays ${taxText(tax)} (${tax.from.join(', ')}).` });
  return true;
}

// --- temporary taxes -------------------------------------------------------------------------------------------------

/** flow.js untapStep: "until your next turn" taxes end as that player's turn begins. */
export function turnStartB198C(game) {
  if (!game.b198CTax?.length) return;
  game.b198CTax = game.b198CTax.filter(e => (e.turnOnly != null ? e.turnOnly === game.turnNumber : !(e.owner === game.activePlayerId && e.madeTurn < game.turnNumber)));
}

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });

export function compileB198C(c, compileFn, sourceName = 'This card') {
  const s = String(c || '').trim().replace(/\s+/g, ' ');
  let m;
  if ((m = s.match(/^until your next turn, creatures can['’]t attack (you|you or planeswalkers you control) unless their controller pays (\{\d+\}|\d+ life) for each of those creatures\.?$/i))) {
    const life = m[2].match(/^(\d+) life$/i);
    return done([{ kind: 'b198C-tax', scope: /planeswalkers/i.test(m[1]) ? 'you-pw' : 'you', generic: life ? 0 : Number(m[2].slice(1, -1)), life: life ? Number(life[1]) : 0, until: 'next-turn', sourceName }]);
  }
  if (/^this turn, creatures can['’]t attack unless their controller pays \{X\} for each attacking creature they control\.?$/i.test(s))
    return done([{ kind: 'b198C-tax', scope: 'all', xPaid: true, generic: 0, life: 0, until: 'turn', sourceName }]);
  if (!compileFn) return null;
  if ((m = s.match(/^until end of turn, target creature gains ["“](This creature can['’]t attack or block unless its controller pays \{1\} for each Cleric on the battlefield\.)["”]\.?$/i))) {
    const r = compileFn('Until end of turn, target creature gains flying.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'grant-keyword' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'grant-text', bind: r.effects[0].bind, texts: [m[1]], until: 'turn' }], r.requirements);
  }
  if (/^create X treasure tokens, where X is the number of opponents who control a creature with power 4 or greater\.?$/i.test(s)) {
    const r = compileFn('Create a Treasure token.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b198C-treasures', token: r.effects[0] }]);
  }
  return null;
}

export function applyTaxB198C(game, controllerId, effect, bindings, notes) {
  const generic = effect.xPaid ? Math.max(0, Number(bindings?.X || 0)) : Number(effect.generic || 0);
  if (!generic && !effect.life) return notes.push('The attack tax is {0}.');
  game.b198CTax = [...(game.b198CTax || []), { owner: controllerId, scope: effect.scope, generic, life: Number(effect.life || 0), madeTurn: game.turnNumber, turnOnly: effect.until === 'turn' ? game.turnNumber : null, name: effect.sourceName }];
  notes.push(`${effect.sourceName}: ${effect.until === 'turn' ? 'this turn' : 'until your next turn'}, attacking ${effect.scope === 'all' ? '' : 'you '}costs ${effect.life ? `${effect.life} life` : `{${generic}}`} for each creature.`);
}
/** The number of Treasures: opponents with a creature of power 4 or greater, counted as the effect resolves. */
export function treasureCountB198C(game, controllerId) {
  return alive(game).filter(p => p.playerId !== controllerId && (p.deck?.battlefield || []).some(c => { const d = nowDef(game, c); return /\bCreature\b/.test(front(d)) && effectivePower(c, d, game) >= 4; })).length;
}
