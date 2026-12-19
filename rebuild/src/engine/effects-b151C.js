// Phase 15 batch 151 (agent C): whole-text readers. All code here; effects.js has only hook lines.
//  - Winota, Joiner of Forces: "Look at the top six cards … You may put a Human creature card from among them onto the battlefield tapped and attacking.
//    It gains indestructible until end of turn. Put the rest … on the bottom … in a random order." (the card put in gets the keyword, not the attacker)
//  - Xu-Ifit, Osteoharmonist: "Return target creature card from your graveyard to the battlefield. It's a Skeleton in addition to its other types and has no abilities."
//  - Rydia, Summoner of Mist: "Return target Saga card with mana value X from your graveyard to the battlefield with a finality counter on it. It gains haste until end of turn."
//  - Dauntless Dismantler: "Destroy each artifact with mana value X." (b123B-mass with mvEquals, edit in effects-b123B.js)
//  - Nightmare Shepherd: "You may exile it. If you do, create a token that's a copy of that creature, except it's 1/1 and it's a Nightmare in addition to its other types."
//  - Angelic Skirmisher: "Choose first strike, vigilance, or lifelink. Creatures you control gain that ability until end of turn." (rewritten to a modal trigger)
import { locateCardInGame, definitionFor, makeTokenB116B, enterAttackingB130C } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => { const x = String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' '); return x.charAt(0).toUpperCase() + x.slice(1); };   // a trigger's effect starts lowercase

export function wholeB151C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Winota: dig for a creature of a type, tapped and attacking, with indestructible until end of turn.
  if ((m = s.match(/^Look at the top (one|two|three|four|five|six|seven|eight|nine|ten) cards? of your library\. You may put an? ([A-Z][a-z]+) creature card from among them onto the battlefield tapped and attacking\. It gains indestructible until end of turn\. Put the rest (?:of the cards )?on the bottom of your library in a random order\.?$/)) && CREATURE_TYPES.includes(m[2])) {
    const a = compileFn(`Look at the top ${m[1]} cards of your library. You may put a ${m[2]} creature card from among them onto the battlefield tapped. Put the rest on the bottom of your library in a random order.`, { sourceName });
    const d = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || d.kind !== 'dig' || a.requirements.length !== 1 || a.requirements[0].kind !== 'dig' || d.picks?.length !== 1 || d.picks[0].to !== 'battlefield' || !d.picks[0].tapped || d.picks[0].min !== 0 || d.rest?.to !== 'bottom' || d.rest?.order !== 'random') return null;
    return done([d, { kind: 'b151C-dig-attack', indestructible: true }], a.requirements);
  }

  // --- Xu-Ifit: the returned card is a Skeleton in addition to its other types and has no abilities (it stays that way).
  if ((m = s.match(/^(Return target creature card from your graveyard to the battlefield)\. It'?s an? ([A-Z][a-z]+) in addition to its other types and has no abilities\.?(?: Activate only as a sorcery\.)?$/)) && CREATURE_TYPES.includes(m[2])) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || a.effects[0].to !== 'battlefield' || a.effects[0].tapped || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target') return null;
    return done([a.effects[0], { kind: 'b151C-become', bind: a.effects[0].bind, subtype: m[2], loseAbilities: true }], a.requirements);
  }

  // --- Rydia: "Return target Saga card with mana value X from your graveyard to the battlefield with a finality counter on it. It gains haste until end of turn."
  if ((m = s.match(/^(Return target [A-Za-z]+ card with mana value X from your graveyard to the battlefield) with a finality counter on it\. It gains haste until end of turn\.?(?: Activate only as a sorcery\.)?$/))) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || a.effects[0].to !== 'battlefield' || a.effects[0].tapped || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target') return null;
    const bind = a.effects[0].bind;
    return done([a.effects[0], { kind: 'counter', bind, counter: 'finality', amount: 1 }, { kind: 'grant-keyword', bind, keyword: 'haste', enabled: true, expires: 'cleanup' }], a.requirements);
  }

  // --- Dauntless Dismantler: "Destroy each artifact with mana value X." (exactly X, unlike "X or less")
  if ((m = s.match(/^Destroy (?:each|all) (artifact|creature|enchantment|land|planeswalker)s? with mana value (X|\d+)\.?$/i))) {
    const a = compileFn(`Destroy all ${m[1].toLowerCase()}s with mana value ${/^x$/i.test(m[2]) ? 'X' : m[2]} or less.`, { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'b123B-mass' || e.verb !== 'destroy' || e.mvAtMost == null || a.requirements.some(q => q.kind !== 'number' || q.bind !== 'X')) return null;
    const { mvAtMost, ...rest } = e;
    return done([{ ...rest, mvEquals: mvAtMost }], a.requirements);   // the X choice stays when it is a spell; an {X} ability binds X from its cost
  }

  // --- Nightmare Shepherd: the exiled card's token copy is 1/1 and gains a creature type.
  if ((m = s.match(/^(You may exile it)\. If you do, create a token that'?s a copy of that creature, except it'?s (\d+)\/(\d+) and it'?s an? ([A-Z][a-z]+) in addition to its other types\.?$/)) && CREATURE_TYPES.includes(m[4])) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'condition' || a.effects[0].test !== 'chosen' || a.effects[0].skip !== 1 || a.effects[1].kind !== 'exile-event-card' || a.requirements.length !== 1 || a.requirements[0].kind !== 'yes-no') return null;
    return done([{ ...a.effects[0], skip: 2 }, a.effects[1], { kind: 'b151C-exiled-copy', power: m[2], toughness: m[3], subtype: m[4] }], a.requirements);
  }
  return null;
}

/** triggers.js: "At the beginning of each combat, choose first strike, vigilance, or lifelink. Creatures you control gain that ability until end of turn." */
export function rewriteTriggerEffectB151C(trigger, effect) {
  const m = String(effect || '').trim().match(/^choose ([a-z ]+?), ([a-z ]+?), or ([a-z ]+?)\. Creatures you control gain that ability until end of turn\.?$/i);
  if (!m) return effect;
  const kws = [m[1], m[2], m[3]].map(x => x.trim().toLowerCase());
  if (!kws.every(k => ['first strike', 'vigilance', 'lifelink', 'flying', 'deathtouch', 'trample', 'haste', 'menace', 'reach', 'indestructible', 'double strike'].includes(k))) return effect;
  return `Choose one —\n${kws.map(k => `• Creatures you control gain ${k} until end of turn.`).join('\n')}`;
}

export function conditionHoldsB151C(game, controllerId, effect, bindings) {
  if (typeof effect.test !== 'string' || !effect.test.startsWith('b151C-')) return undefined;
  return undefined;
}

export function applyB151C(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b151C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);

  if (k === 'b151C-dig-attack') {
    const ids = [...(bindings.digMoved || [])];
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      enterAttackingB130C(game, controllerId, hit.card, bindings);
      if (effect.indestructible) hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'keyword', keyword: 'indestructible', enabled: true, expires: 'cleanup' }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'It'} enters attacking${effect.indestructible ? ' and gains indestructible until end of turn' : ''}.`);
    }
    if (!ids.length) notes.push('No card was put onto the battlefield.');
    return true;
  }

  if (k === 'b151C-become') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The returned card is not on the battlefield.'); return true; }
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', loseAbilities: !!effect.loseAbilities, addTypes: [], subtypes: [effect.subtype], keywords: [], colors: null }];
    notes.push(`${definitionFor(game, hit.card)?.name || 'It'} is ${/^[AEIOU]/.test(effect.subtype) ? 'an' : 'a'} ${effect.subtype} in addition to its other types${effect.loseAbilities ? ' and has no abilities' : ''}.`);
    return true;
  }

  if (k === 'b151C-exiled-copy') {
    // The card was just exiled from the graveyard (eventCard); the token copies it as it last was.
    const id = bindings.eventCard;
    const hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'exile') { notes.push('The creature was not exiled, so no token is created.'); return true; }
    const d = definitionFor(game, hit.card);
    if (!d || !me) return true;
    const [front, back] = String(d.typeLine || 'Creature').split('—');
    const subs = String(back || '').trim().split(/\s+/).filter(Boolean);
    if (!subs.includes(effect.subtype)) subs.push(effect.subtype);
    const types = front.trim().replace(/^Token\s+/i, '');
    const token = makeTokenB116B(game, me, { name: d.name, typeLine: `Token ${types} — ${subs.join(' ')}`, oracleText: d.oracleText || '', power: String(effect.power), toughness: String(effect.toughness), keywords: [...(d.keywords || [])], colors: [...(d.colors || [])] }, 0);
    me.deck.battlefield.push(token);
    bindings.lastCreated = [...(bindings.lastCreated || []), token.instanceId];
    emit({ type: 'token-created', sourceId: token.instanceId, definitionId: token.definitionId, controllerId });
    emit({ type: 'enters-battlefield', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, typeLine: definitionFor(game, token)?.typeLine || '', token: true });
    notes.push(`${me.displayName} creates a ${effect.power}/${effect.toughness} token that's a copy of ${d.name}, and it is a ${effect.subtype} in addition to its other types.`);
    return true;
  }
  return false;
}
