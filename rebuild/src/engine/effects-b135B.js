// Phase 14 batch 25 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Extinction Event: "Choose odd or even. Exile each creature with mana value of the chosen quality."
//  - Winds of Qal Sisma: fog, and with Ferocious (a creature with power 4 or greater) only the opponents' creatures are stopped.
//  - Hammerheim: "Target creature loses all landwalk abilities until end of turn."
//  - Barret Wallace: "it deals damage equal to the number of equipped creatures you control to defending player."
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { normalizeSelfB113 } from './effects-b113.js';
import { effectivePower } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isCreature = d => /\bCreature\b/.test(String(d?.typeLine || '').split('—')[0]);
const mvOf = (game, card) => { const d = definitionFor(game, card); return Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)); };

export const QUICK_B135B = /^until end of turn, (?:this creature|SELF|Test Card) has base power (\d+) and gains (?:trample|haste|menace|reach|flying|vigilance|deathtouch|lifelink)$|^(?:until end of turn, )?target creature gets [+-]\d+\/[+-]\d+, gains [a-z ]+, and becomes an? [A-Z][a-z]+ (?:enchantment|artifact) creature in addition to its other types(?: until end of turn)?$|^prevent all combat damage that would be dealt this turn by creatures with no \+1\/\+1 counters on them$|^each opponent who doesn't control an? [A-Z][a-z]+ loses \d+ life$|^destroy all other creatures that share a color with it$|^target creature becomes an? [A-Z][a-z]+ with base power and toughness \d+\/\d+ until end of turn$|^(?:this creature|SELF|Test Card) can't be blocked this turn except by creatures with defender$|^destroy all nonartifact, nonblack creatures$|^destroy each creature that isn't all colors$|^exile each creature with power (?:greater|less) than the number of cards in your hand$|^up to one other target creature loses all abilities and becomes an? (?:white|blue|black|red|green) [A-Z][a-z]+ creature with base power and toughness \d+\/\d+$|^(?:this (?:artifact|creature|permanent|enchantment)|SELF|Test Card|[A-Z][A-Za-z' ,-]+) deals damage to any target equal to 1 plus the number of instant and sorcery spells cast before that spell this turn$|^another target creature you control can't be blocked this turn except by [A-Z][a-z]+s$|^target creature loses all landwalk abilities until end of turn$|^(?:it|this creature|SELF|Test Card|[A-Z][A-Za-z' ,-]+) deals damage equal to the number of equipped creatures you control to defending player$/i;

/** One sentence. */
export function compileB135B(c, compileFn, sourceName = 'This card', reqCount = 0) {
  const t = clean(c);
  let m;
  // Departed Deckhand: a restriction naming one creature type (rules.js validateBlock asks blockExceptReasonB135B).
  if (compileFn && (m = t.match(/^another target creature you control can't be blocked this turn except by ([a-z]+)s$/i)) && CREATURE_TYPES.includes(m[1] = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase())) {
    const r = compileFn('Destroy another target creature you control.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b135B-except-subtype', bind, subtype: m[1] }], requirements: [{ ...r.requirements[0], bind }] };
  }
  // Sentinel Tower: the spell that triggered it is not counted (the cast event carries the count of instants and sorceries before it).
  if (compileFn && (m = t.match(/^(this (?:artifact|creature|permanent|enchantment)|SELF|Test Card|[A-Z][A-Za-z' ,-]+) deals damage to any target equal to 1 plus the number of instant and sorcery spells cast before that spell this turn$/i))
    && (/^this /i.test(m[1]) || m[1] === 'SELF' || m[1] === 'Test Card' || m[1] === sourceName)) {
    const r = compileFn('This artifact deals 1 damage to any target.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1) return null;
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b135B-damage-prior', dmg: { ...r.effects[0], bind, sourceName } }], requirements: [{ ...r.requirements[0], bind }] };
  }
  // Reiver Demon: both limits at once ("nonartifact, nonblack" is one set: neither).
  if (/^destroy all nonartifact, nonblack creatures$/i.test(t)) return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'creature|non:artifact|noncolor:B', to: 'graveyard', destroy: true }], requirements: [] };
  // Iridian Maelstrom: any creature missing at least one colour.
  if (/^destroy each creature that isn't all colors$/i.test(t)) return { effects: [{ kind: 'b135B-destroy-not-all-colors' }], requirements: [] };
  // Nightmare Unmaking (each mode): my hand size now (the spell itself is on the stack, not in my hand).
  if ((m = t.match(/^exile each creature with power (greater|less) than the number of cards in your hand$/i))) return { effects: [{ kind: 'b135B-exile-power-hand', cmp: m[1].toLowerCase() }], requirements: [] };
  // Lizard, Connors's Curse: for good, not only until end of turn; the creature stops being its old types and colours.
  if (compileFn && (m = t.match(/^up to one other target creature loses all abilities and becomes an? (white|blue|black|red|green) ([A-Z][a-z]+) creature with base power and toughness (\d+)\/(\d+)$/i)) && CREATURE_TYPES.includes(m[2])) {
    const r = compileFn('Destroy up to one other target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !r.requirements[0].optional || !r.requirements[0].notSource) return null;
    const bind = `target${reqCount}`, col = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[1].toLowerCase()];
    return { effects: [{ kind: 'b135B-become', bind, optionalTarget: true, subtype: m[2], color: col, power: m[3], toughness: m[4] }], requirements: [{ ...r.requirements[0], bind }] };
  }
  // Omnibian: its creature types become just Frog (it keeps everything else).
  if (compileFn && (m = t.match(/^target creature becomes an? ([A-Z][a-z]+) with base power and toughness (\d+)\/(\d+) until end of turn$/i)) && CREATURE_TYPES.includes(m[1])) {
    const r = compileFn('Destroy target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b101-temp', bind, fx: { kind: 'animate', addTypes: [], subtypes: [m[1]], replaceSubtypes: true, keywords: [], colors: null, power: m[2], toughness: m[3], expires: 'cleanup' }, note: `becomes a ${m[1]} with base power and toughness ${m[2]}/${m[3]} until end of turn` }], requirements: [{ ...r.requirements[0], bind }] };
  }
  // Tin Street Dodger (like Gingerbrute, with Defender): rules.js validateBlock asks blockExceptReasonB135B.
  if (/^(?:this creature|SELF|Test Card) can't be blocked this turn except by creatures with defender$/i.test(t))
    return { effects: [{ kind: 'combat-restriction', bind: 'sourceId', restriction: 'cant-be-blocked-except-defender', expires: 'cleanup' }], requirements: [] };
  // Turtle-Duck: its base power only (toughness is not touched), and the keyword, until end of turn.
  if ((m = t.match(/^until end of turn, (?:this creature|SELF|Test Card) has base power (\d+) and gains (trample|haste|menace|reach|flying|vigilance|deathtouch|lifelink)$/i)))
    return { effects: [{ kind: 'b101-temp', bind: 'sourceId', fx: { kind: 'animate', addTypes: [], subtypes: [], keywords: [m[2][0].toUpperCase() + m[2].slice(1).toLowerCase()], colors: null, power: m[1], expires: 'cleanup' }, note: `has base power ${m[1]} and gains ${m[2].toLowerCase()} until end of turn` }], requirements: [] };
  // Jump Scare: a pump, a keyword and an added type and subtype on the same target.
  if (compileFn && (m = t.match(/^(?:until end of turn, )?target creature (gets [+-]\d+\/[+-]\d+), gains ([a-z ]+), and becomes an? ([A-Z][a-z]+) (enchantment|artifact) creature in addition to its other types(?: until end of turn)?$/i)) && CREATURE_TYPES.includes(m[3])) {
    const r = compileFn(`Target creature ${m[1]} and gains ${m[2]} until end of turn.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'pump' || r.effects[1].kind !== 'grant-keyword' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const bind = r.requirements[0].bind, ty = m[4][0].toUpperCase() + m[4].slice(1).toLowerCase();
    return { effects: [...r.effects, { kind: 'b101-temp', bind, fx: { kind: 'animate', addTypes: [ty], subtypes: [m[3]], keywords: [], colors: null, expires: 'cleanup' }, note: `becomes a ${m[3]} ${m[4].toLowerCase()} creature in addition to its other types until end of turn` }], requirements: r.requirements };
  }
  // Hindervines: only creatures without a +1/+1 counter are stopped.
  if (/^prevent all combat damage that would be dealt this turn by creatures with no \+1\/\+1 counters on them$/i.test(t)) return { effects: [{ kind: 'b135B-prevent-no-counters' }], requirements: [] };
  // Thornbow Archer
  if (compileFn && (m = t.match(/^each opponent who doesn't control an? ([A-Z][a-z]+) loses (\d+) life$/i)) && CREATURE_TYPES.includes(m[1])) {
    const r = compileFn(`Target opponent loses ${m[2]} life.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'life' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b135B-opps-lose-without', subtype: m[1], life: { ...r.effects[0], bind: '__oppB135B' } }], requirements: [] };
  }
  // Spreading Plague: the creature that entered is "it" (the trigger's card), and it survives.
  if (/^destroy all other creatures that share a color with it$/i.test(t)) return { effects: [{ kind: 'b135B-destroy-share-color' }], requirements: [] };
  // Hammerheim
  if (compileFn && /^target creature loses all landwalk abilities until end of turn$/i.test(t)) {
    const r = compileFn('Destroy target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b101-temp', bind, fx: { kind: 'animate', loseLandwalk: true, addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }, note: 'loses all landwalk abilities until end of turn' }], requirements: [{ ...r.requirements[0], bind }] };
  }
  // Barret Wallace
  if ((m = t.match(/^(it|this creature|SELF|Test Card|[A-Z][A-Za-z' ,-]+) deals damage equal to the number of equipped creatures you control to defending player$/i))
    && (/^(?:it|this creature)$/i.test(m[1]) || normalizeSelfB113(t).startsWith('SELF') || m[1] === sourceName || m[1] === 'Test Card'))
    return { effects: [{ kind: 'b135B-damage-equipped', sourceName }], requirements: [] };
  return null;
}

/** A whole text (a spell with several sentences). */
export function wholeB135B(text, compileFn, opts = {}) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '');
  let m;
  // Extinction Event
  if (/^choose odd or even\. exile each creature with mana value of the chosen quality\.?$/i.test(s))
    return { effects: [{ kind: 'b135B-exile-parity', bind: 'parityB135B' }], requirements: [{ kind: 'choose-text', bind: 'parityB135B', options: ['Odd', 'Even'], label: 'Choose odd or even' }], unsupported: [], supported: true };
  // Pharika, God of Affliction: the card's OWNER (not its controller or the exiler) gets the token.
  if (compileFn && /^exile target creature card from a graveyard\. its owner creates an? .+? token(?: with [a-z, ]+)?\.?$/i.test(s)) {
    const a = s.match(/^(exile target creature card from a graveyard)\. its owner (creates an? .+? token(?: with [a-z, ]+)?)\.?$/i);
    const r = compileFn(`${a[1]}.`, {}), q = compileFn(`Create ${a[2].replace(/^creates /i, '')}.`, {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'move-zone' || r.effects[0].to !== 'exile' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target') return null;
    if (!ok(q) || q.effects.length !== 1 || q.effects[0].kind !== 'create-token' || q.requirements.length) return null;
    return { effects: [{ kind: 'b135B-exile-owner-token', bind: r.effects[0].bind, exile: r.effects[0], token: q.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Release to the Wind: the exiled card's OWNER (not the caster of this spell) may cast it free while it stays in exile.
  if (compileFn && /^exile target nonland permanent\.\s*for as long as that card remains exiled, its owner may cast it without paying its mana cost\.?$/i.test(s)) {
    const r = compileFn('Exile target nonland permanent.', {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'exile' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b135B-exile-owner-permit', bind: r.effects[0].bind, exile: r.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Crater's Claws
  if (compileFn && (m = s.match(/^(.+?) deals X damage to any target\.\s+ferocious — (.+?) deals X plus 2 damage instead if you control a creature with power 4 or greater\.?$/i)) && m[1].toLowerCase() === m[2].toLowerCase()) {
    const r = compileFn('Test Card deals X damage to any target.', { sourceName: m[1] });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.effects[0].amount !== 'X') return null;
    return { effects: [{ kind: 'b135B-damage-ferocious', dmg: { ...r.effects[0], sourceName: m[1] } }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Winds of Qal Sisma
  if (/^prevent all combat damage that would be dealt this turn\.\s+ferocious — if you control a creature with power 4 or greater, instead prevent all combat damage that would be dealt this turn by creatures your opponents control\.?$/i.test(s))
    return { effects: [{ kind: 'b135B-winds' }], requirements: [], unsupported: [], supported: true };
  return null;
}

/** rules.js validateBlock: "can't be blocked except by Spirits" (static, or granted until end of turn). Returns a reason, or '' when the block is fine. */
export function blockExceptReasonB135B(attacker, attackerDef, blockerDef) {
  const isType = ty => /\bChangeling\b/i.test((blockerDef?.keywords || []).join(' ')) || /(?:^|\n)\s*Changeling\b/i.test(String(blockerDef?.oracleText || '')) || new RegExp(`\\b${ty}\\b`).test(String(blockerDef?.typeLine || '').split('—')[1] || '');
  for (const e of attacker?.temporaryEffects || []) if (e?.kind === 'combat-restriction' && e.restriction === 'cant-be-blocked-except-subtype' && !isType(e.subtype)) return `This attacker can be blocked only by ${e.subtype}s.`;
  if ((attacker?.temporaryEffects || []).some(e => e?.kind === 'combat-restriction' && e.restriction === 'cant-be-blocked-except-defender')
    && !((blockerDef?.keywords || []).some(k => /^defender$/i.test(String(k))) || /(?:^|\n|, )\s*Defender\b/i.test(String(blockerDef?.oracleText || '').replace(/\([^()]*\)/g, '')))) return 'This attacker can be blocked only by creatures with defender.';
  for (const l of staticExceptLinesB135B(attackerDef)) { const ty = l.match(/except by ([A-Z][a-z]+)s/)[1]; if (!isType(ty)) return `This attacker can be blocked only by ${ty}s.`; }
  return '';
}
const bareB135B = l => String(l || '').replace(/\([^()]*\)/g, '').trim();
const staticExceptLinesB135B = def => String(def?.oracleText || '').split('\n').map(bareB135B).filter(l => /^(?:this creature|[A-Z][^,.]*?) can't be blocked except by [A-Z][a-z]+s\.?$/i.test(l) && CREATURE_TYPES.includes(l.match(/except by ([A-Z][a-z]+)s/)[1]));
/** The text `validateBlock` reads for "can't be blocked": static lines naming a creature type are taken out, and so are activated and
 *  triggered abilities (they grant it later; "{3}{U}: Another target creature … can't be blocked this turn" does not make THIS creature unblockable). */
export function withoutExceptLinesB135B(text) {
  const ex = new Set(staticExceptLinesB135B({ oracleText: text }));
  if (!/can'?t be blocked/i.test(String(text || '')) ) return text;
  const lines = String(text || '').split('\n');
  const keep = lines.filter(l => { const b = bareB135B(l); if (ex.has(b)) return false; const k = b.search(/can'?t be blocked/i); return !(k > 0 && (/^(?:when|whenever|at) /i.test(b) || b.slice(0, k).includes(': '))); });
  return keep.length === lines.length ? text : keep.join('\n');
}

export function applyB135B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const players = game.players || [];
  switch (effect.kind) {
    case 'b135B-damage-equipped': {
      let n = 0;
      for (const p of players) for (const c of p.deck?.battlefield || []) {
        if ((c.controllerId || p.playerId) !== controllerId || !isCreature(definitionFor(game, c))) continue;
        if (players.some(q => (q.deck?.battlefield || []).some(e => e.attachedTo === c.instanceId && /\bEquipment\b/.test(String(definitionFor(game, e)?.typeLine || ''))))) n++;
      }
      if (!n) { notes.push('You control no equipped creatures, so no damage is dealt.'); return true; }
      notes.push(...(applyFx([{ kind: 'damage', amount: n, bind: 'defendingPlayer', sourceName: effect.sourceName }]) || []));
      return true;
    }
    case 'b135B-except-subtype': {
      const hit = locateCardInGame(game, [].concat(bindings[effect.bind] || [])[0]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-be-blocked-except-subtype', subtype: effect.subtype, expires: 'cleanup' }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} can't be blocked this turn except by ${effect.subtype}s.`);
      return true;
    }
    case 'b135B-exile-owner-token': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'graveyard') { notes.push('That card is no longer in a graveyard.'); return true; }
      const owner = hit.card.ownerId || hit.player?.playerId;
      applyFx([effect.exile]);
      bindings.__ownerB135B = owner;
      applyFx([{ ...effect.token, forPlayerBind: '__ownerB135B' }]);
      return true;
    }
    case 'b135B-exile-owner-permit': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('That permanent is no longer on the battlefield.'); return true; }
      const token = !!hit.card.isToken || !!hit.card.token, ownerId = hit.card.ownerId || hit.player?.playerId;
      applyFx([effect.exile]);
      const now = locateCardInGame(game, id);
      if (token || !now || now.zone !== 'exile') return true;   // a token ceases to exist; a card that went elsewhere cannot be cast
      now.card.playPermission = { playerId: ownerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: true, free: true };
      notes.push(`${(game.players || []).find(p => p.playerId === ownerId)?.displayName || 'Its owner'} may cast ${definitionFor(game, now.card)?.name || 'it'} without paying its mana cost for as long as it remains exiled.`);
      return true;
    }
    case 'b135B-damage-prior': {
      notes.push(...(applyFx([{ ...effect.dmg, amount: 1 + Math.max(0, Number(bindings.priorCastB135B || 0)) }]) || []));
      return true;
    }
    case 'b135B-destroy-not-all-colors': {
      const ids = [];
      for (const p of players) for (const c of p.deck?.battlefield || []) { const d = definitionFor(game, c); if (isCreature(d) && new Set((d?.colors || []).map(x => String(x).toUpperCase())).size < 5) ids.push(c.instanceId); }
      for (const id of ids) { bindings.__oneB135B = id; notes.push(...(applyFx([{ kind: 'destroy', bind: '__oneB135B' }]) || [])); }
      return true;
    }
    case 'b135B-exile-power-hand': {
      const hand = (players.find(p => p.playerId === controllerId)?.deck?.hand || []).length;
      const ids = [];
      for (const p of players) for (const c of p.deck?.battlefield || []) {
        const d = definitionFor(game, c); if (!isCreature(d)) continue;
        const pw = Number(effectivePower(c, d, game));
        if (effect.cmp === 'greater' ? pw > hand : pw < hand) ids.push(c.instanceId);
      }
      for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${ids.length} creature${ids.length === 1 ? '' : 's'} exiled (${hand} cards in hand).`);
      return true;
    }
    case 'b135B-become': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit) { if (!id) notes.push('No creature was chosen.'); return true; }
      if (hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', loseAbilities: true, addTypes: [], subtypes: [effect.subtype], replaceSubtypes: true, keywords: [], colors: [effect.color], power: effect.power, toughness: effect.toughness }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} loses all abilities and becomes a ${effect.subtype} with base power and toughness ${effect.power}/${effect.toughness}.`);
      return true;
    }
    case 'b135B-damage-ferocious': {
      const ferocious = (players.find(p => p.playerId === controllerId)?.deck?.battlefield || []).some(c => isCreature(definitionFor(game, c)) && Number(effectivePower(c, definitionFor(game, c), game)) >= 4);
      notes.push(...(applyFx([{ ...effect.dmg, amount: Math.max(0, Number(bindings.X || 0)) + (ferocious ? 2 : 0) }]) || []));
      return true;
    }
    case 'b135B-prevent-no-counters': {
      game.combatPrevention = (game.combatPrevention || []).filter(x => x.turn === game.turnNumber);
      game.combatPrevention.push({ turn: game.turnNumber, scope: 'b121A', dir: 'by', playerId: null, noP1P1: true });
      notes.push('Combat damage dealt by creatures with no +1/+1 counters is prevented this turn.');
      return true;
    }
    case 'b135B-opps-lose-without': {
      for (const p of players) {
        if (p.eliminated || p.playerId === controllerId) continue;
        const has = (p.deck?.battlefield || []).some(c => { const d = definitionFor(game, c); return new RegExp(`\\b${effect.subtype}\\b`).test(String(d?.typeLine || '').split('—')[1] || '') || /(?:^|\n)\s*Changeling\b/i.test(String(d?.oracleText || '')); });
        if (has) continue;
        bindings.__oppB135B = p.playerId;
        notes.push(...(applyFx([effect.life]) || []));
      }
      return true;
    }
    case 'b135B-destroy-share-color': {
      const hit = locateCardInGame(game, bindings.eventCard || '');
      const cols = new Set((hit ? definitionFor(game, hit.card)?.colors || [] : []).map(x => String(x).toUpperCase()));
      if (!hit || !cols.size) { notes.push('The creature has no color, so nothing is destroyed.'); return true; }
      const ids = [];
      for (const p of players) for (const c of p.deck?.battlefield || []) {
        if (c.instanceId === hit.card.instanceId) continue;
        const d = definitionFor(game, c);
        if (isCreature(d) && (d?.colors || []).some(x => cols.has(String(x).toUpperCase()))) ids.push(c.instanceId);
      }
      for (const id of ids) { bindings.__oneB135B = id; notes.push(...(applyFx([{ kind: 'destroy', bind: '__oneB135B', noRegen: true }]) || [])); }
      return true;
    }
    case 'b135B-exile-parity': {
      const want = String(bindings[effect.bind] || '').toLowerCase() === 'odd' ? 1 : 0;
      const ids = [];
      for (const p of players) for (const c of p.deck?.battlefield || []) if (isCreature(definitionFor(game, c)) && mvOf(game, c) % 2 === want) ids.push(c.instanceId);
      for (const id of ids) moveCard(game, id, 'exile');
      notes.push(`${ids.length} creature${ids.length === 1 ? '' : 's'} with ${want ? 'odd' : 'even'} mana value exiled.`);
      return true;
    }
    case 'b135B-winds': {
      const ferocious = (players.find(p => p.playerId === controllerId)?.deck?.battlefield || []).some(c => isCreature(definitionFor(game, c)) && Number(effectivePower(c, definitionFor(game, c), game)) >= 4);
      if (ferocious) {
        game.combatPrevention = (game.combatPrevention || []).filter(x => x.turn === game.turnNumber);
        game.combatPrevention.push({ turn: game.turnNumber, scope: 'b121A', dir: 'by', playerId: null, notPlayerId: controllerId });
        notes.push('Ferocious: combat damage dealt by creatures your opponents control is prevented this turn.');
      } else applyFx([{ kind: 'prevent-combat', scope: 'all' }]);
      return true;
    }
    default: return false;
  }
}

export function conditionHoldsB135B(game, controllerId, effect, bindings) {
  return undefined;
}
