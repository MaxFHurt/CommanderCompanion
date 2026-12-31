// Phase 14 batch 6, agent B (card rules long tail): wordings read by this file only. Hooked from effects.js next to compileMoreB114:
//   - "<it> deals N damage to you unless you pay {M}" / "<it> phases out unless you pay {M}" (Force of Nature, Vaporous Djinn)
//   - "<source> deals that much damage to that creature's controller" (Repercussion, Binding Agony, Backfire)
//   - Role tokens (Monster, Royal, Sorcerer, Young Hero) attached to a creature, replacing the creature's other Role of yours
//   - "Return all instant and sorcery cards from your graveyard to your hand" (Wisdom of Ages)
//   - "Exile all creature cards from target player's graveyard" (Crypt Incursion)
// A wording that is not read exactly returns null and stays by hand.
import { compileEffectText, numberFromText, locateCardInGame, definitionFor, moveCard, makeTokenB116B } from './effects.js';
import { cardFitsWords } from './effects-catalog.js';

const esc = x => String(x || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SELF = '(?:SELFNAME|this (?:creature|permanent|artifact|enchantment|land|Equipment|Aura|Saga|Vehicle|planeswalker|card|token))';
const selfPattern = sourceName => `(?:${SELF}|${esc(sourceName)}|${esc(String(sourceName).split(',')[0])}|${esc(String(sourceName).split(' // ')[0])})`;
const NUM = '(one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';

// What each Role gives its creature. Only Roles whose whole text the engine's attachment code reads are here
// (src/game/attachments.js: "+N/+N", keywords, quoted abilities). Wicked (a death trigger of the token), Cursed (base power and
// toughness) and Virtuous (a count of enchantments) are left by hand.
export const ROLES_B116B = {
  monster: { name: 'Monster', text: 'Enchanted creature gets +1/+1 and has trample.', colors: ['R'] },
  royal: { name: 'Royal', text: 'Enchanted creature gets +1/+1 and has ward {1}.', colors: ['W'] },
  sorcerer: { name: 'Sorcerer', text: 'Enchanted creature gets +1/+1 and has "Whenever this creature attacks, scry 1."', colors: ['U'] },
  // b199B: Spiteful Hexmage, Eriette's Whisper (their readers are in effects-b199B.js)
  cursed: { name: 'Cursed', text: 'Enchanted creature has base power and toughness 1/1.', colors: ['B'] },
  wicked: { name: 'Wicked', text: 'Enchanted creature gets +1/+1.\nWhen this Aura is put into a graveyard from the battlefield, each opponent loses 1 life.', colors: ['B'] },
  'young hero': { name: 'Young Hero', text: 'Enchanted creature has "Whenever this creature attacks, if its toughness is 3 or less, put a +1/+1 counter on it."', colors: ['R'] },
};

export const QUICK_B116B = /unless you pay|deals that much damage to that creature's controller|\bRole token attached to\b|^return all instant and sorcery cards from your graveyard to your hand\.?$|^exile all creature cards from target player's graveyard\.?$|^vehicles you control become artifact creatures until end of turn\.?$|deals damage equal to its power to that creature\.?$|^if it's a creature, it can't be regenerated this turn, and if it would die this turn, exile it instead\.?$/i;

export function compileB116B(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  const SELFP = selfPattern(sourceName);
  let m;
  // "This creature deals 8 damage to you unless you pay {G}{G}{G}{G}." / "This creature phases out unless you pay {U}{U}."
  if ((m = t.match(new RegExp(`^(?:${SELFP}|it) (deals ${NUM} damage to you|phases out) unless you pay ((?:\\{[^}]+\\})+)$`, 'i')))) {
    const base = /^phases/i.test(m[1]) ? 'This creature phases out.' : `This creature deals ${m[2]} damage to you.`;
    const inner = compileEffectText(base, { sourceName });
    if (!inner.supported || inner.requirements.length || !inner.effects.length) return null;
    return { effects: [{ kind: 'may-pay', cost: m[3], lifeCost: 0, skip: inner.effects.length, invert: true }, ...inner.effects], requirements: [] };
  }
  // "… deals that much damage to that creature's controller" (Whenever a creature is dealt damage / enchanted creature deals damage to you)
  if (new RegExp(`^(?:${SELFP}) deals that much damage to that creature's controller$`, 'i').test(t))
    return { effects: [{ kind: 'damage', amount: { kind: 'binding', bind: 'eventAmount' }, bind: '__thatController', sourceName }], requirements: [] };
  // "Create a Monster Role token attached to target creature you control." (+ "another", "up to one", "it", "that creature")
  if ((m = t.match(/^create an? (Monster|Royal|Sorcerer|Young Hero) Role token attached to (it|that creature|(?:up to one )?(?:other |another )?target creature(?: you control)?)$/i))) {
    const role = m[1].toLowerCase(), who = m[2].toLowerCase();
    if (!ROLES_B116B[role]) return null;
    if (/^(?:it|that creature)$/.test(who)) return { effects: [{ kind: 'b116B-role', role, hostRef: 'ref' }], requirements: [] };
    const bind = `target${reqCount}`, optional = /^up to one/.test(who), other = /\b(?:other|another)\b/.test(who);
    const scope = /you control$/.test(who) ? 'target creature you control' : 'target creature';
    return { effects: [{ kind: 'b116B-role', role, hostBind: bind }], requirements: [{ kind: 'target', bind, scope, label: who.replace(/^create /, ''), optional, notSource: other }] };
  }
  if ((m = t.match(/^return all instant and sorcery cards from your graveyard to your hand$/i)))
    return { effects: [{ kind: 'b116B-gy-return', words: 'instant or sorcery' }], requirements: [] };
  if ((m = t.match(/^exile all creature cards from target player's graveyard$/i)))
    return { effects: [{ kind: 'b116B-gy-exile', words: 'creature', playerBind: `player${reqCount}` }], requirements: [{ kind: 'player', bind: `player${reqCount}`, scope: 'player', label: 'target player' }] };
  // "Vehicles you control become artifact creatures until end of turn." (Start Your Engines, The Thanos-Copter): they keep their printed power and toughness.
  if (/^vehicles you control become artifact creatures until end of turn$/i.test(t))
    return { effects: [{ kind: 'animate-each', scope: 'you', filter: 'vehicle', power: null, toughness: null, addTypes: ['Creature', 'Artifact'], subtypes: [], keywords: [], colors: null, expires: 'cleanup', typeOnly: false }], requirements: [] };
  // "This creature deals damage equal to its power to that creature." (Palazzo Archers: the attacker; Abyssal Hunter: the one it tapped)
  if (new RegExp(`^(?:${SELFP}) deals damage equal to its power to that creature$`, 'i').test(t))
    return { effects: [{ kind: 'set-x', amount: { kind: 'source-power' } }, { kind: 'damage', amount: 'X', bind: 'thatCard', sourceName }], requirements: [] };
  // Disintegrate / Carbonize: after the damage, the creature it hit can't regenerate and is exiled if it would die (effects.js moves the second half onto the damage).
  if (/^if it's a creature, it can't be regenerated this turn, and if it would die this turn, exile it instead$/i.test(t)) {
    const inner = compileEffectText("If it's a creature, it can't be regenerated this turn.", { sourceName });
    if (!inner.supported || inner.requirements.length) return null;
    return { effects: [...inner.effects, { kind: 'exile-if-dies', bind: 'lastTarget' }], requirements: [] };
  }
  return null;
}

export function applyRoleB116B(game, controllerId, effect, bindings, notes, emit) {
  const R = ROLES_B116B[effect.role];
  // "it" / "that creature": what the earlier instruction of this text picked (a returned card, a target), else the permanent whose ability this is.
  const id = effect.hostBind ? bindings[effect.hostBind] : [bindings.grave0, bindings.target0, bindings.sourceId].find(Boolean);
  if (!id) { notes.push('No creature was chosen, so no Role is created.'); return; }
  const host = locateCardInGame(game, id);
  if (!host || host.zone !== 'battlefield' || !/\bCreature\b/.test(definitionFor(game, host.card)?.typeLine || '')) { notes.push('That creature is no longer on the battlefield, so no Role is created.'); return; }
  const controller = game.players.find(p => p.playerId === controllerId);
  // "If you control another Role on it, put that one into the graveyard." (only Roles you control)
  for (const q of game.players) for (const o of [...(q.deck.battlefield || [])]) {
    if (o.attachedTo !== host.card.instanceId || (o.controllerId || q.playerId) !== controllerId) continue;
    if (!/\bRole\b/.test(definitionFor(game, o)?.typeLine || '')) continue;
    moveCard(game, o.instanceId, 'graveyard', { onEvent: emit });
    host.card.attachments = (host.card.attachments || []).filter(x => x !== o.instanceId);
  }
  const token = makeTokenB116B(game, controller, { name: `${R.name} Role`, typeLine: 'Token Enchantment — Aura Role', oracleText: `Enchant creature\n${R.text}`, power: null, toughness: null, colors: R.colors, keywords: [] }, 0);
  token.attachedTo = host.card.instanceId;
  controller.deck.battlefield.push(token);
  host.card.attachments = [...(host.card.attachments || []), token.instanceId];
  bindings.lastCreated = [...(bindings.lastCreated || []), token.instanceId];
  const tl = definitionFor(game, token)?.typeLine || '';
  emit({ type: 'token-created', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, ownerId: controllerId, typeLine: tl });
  emit({ type: 'enters-battlefield', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, ownerId: controllerId, typeLine: tl, token: true });
  emit({ type: 'attached', sourceId: token.instanceId, hostId: host.card.instanceId, typeLine: tl, controllerId });
  notes.push(`${controller.displayName} creates a ${R.name} Role token attached to ${definitionFor(game, host.card)?.name || 'a creature'}.`);
}

export function applyGyReturnB116B(game, controllerId, effect, notes, emit) {
  const p = game.players.find(x => x.playerId === controllerId);
  const cards = (p?.deck?.graveyard || []).filter(c => cardFitsWords(definitionFor(game, c), effect.words));
  for (const c of [...cards]) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
  notes.push(`${cards.length} card${cards.length === 1 ? '' : 's'} return from the graveyard to ${p?.displayName || 'your'} hand.`);
}

export function applyGyExileB116B(game, controllerId, effect, bindings, notes, emit) {
  const p = game.players.find(x => x.playerId === bindings[effect.playerBind]);
  if (!p) throw new Error('The targeted player is unavailable.');
  const cards = (p.deck.graveyard || []).filter(c => cardFitsWords(definitionFor(game, c), effect.words));
  for (const c of [...cards]) moveCard(game, c.instanceId, 'exile', { onEvent: emit });
  notes.push(`${cards.length} card${cards.length === 1 ? '' : 's'} exiled from ${p.displayName}'s graveyard.`);
}
