// Phase 14 batch 13, agent B: more card wordings (rules long tail). Hooked from effects.js next to the b122A hook.
//  - Mass moves on the battlefield with a plain set: "Destroy all permanents except for artifacts and lands." (Scourglass),
//    "Destroy each artifact, creature, and enchantment with mana value X or less." (Pernicious Deed), "Destroy all artifacts with mana value X or less."
//    (Hammer Mage), "Destroy all other enchantments." (Tranquil Grove), "Return all artifacts target player owns to their hand." (Hurkyl's Recall),
//    "Return each other creature you control to its owner's hand." (Denizen of the Deep), "... each other nonland permanent that entered this turn ..."
//    (Renet), "Tap all nonwhite creatures." (Blinding Light), "Untap all creatures defending player controls." (Jangling Automaton),
//    "Tap all lands its controller controls." (Tectonic Instability), "Target player untaps all basic lands they control." (Early Harvest).
//  - Graveyards and libraries: "Exile all cards from your library." (Leveler), "Return all cards from your graveyard to your hand." (Praetor's Counsel),
//    "Exile / Return all artifact and enchantment cards from all graveyards (to their owners' hands)" (Saprazzan Bailiff), "Each player returns all
//    artifact cards from their graveyard to the battlefield." (Roar of Reclamation), "Exile this artifact and all cards from all graveyards." (Silent Gravestone).
//  - "Create a Food token for each legendary creature you control." (Bosco): the count is read by the "Draw a card for each …" reader.
import { locateCardInGame, definitionFor, moveCard, resolveAmount, setTapped, whereXExpr } from './effects.js';
import { cardHasKeyword, effectivePower } from './combat.js';
import { regenerates } from './effects-catalog.js';
import { parseDescB113 } from './effects-b113.js';

export const QUICK_B123B = /^(?:exile all cards from your library|return all cards from your graveyard|(?:exile|return) all [a-z ,]+ cards from all graveyards|each player returns all [a-z ,]+ cards from their graveyard|exile this artifact and all cards|destroy (?:all|each) |return all [a-z]+ target player owns|return each other |(?:tap|untap) all |target player untaps all |all lands gain shroud|each other creature you control gets|discover X|airbend |create an? [A-Z][a-z]+ token for each )/i;

const TYPE_WORDS = ['artifact', 'creature', 'enchantment', 'land', 'planeswalker', 'battle'];
const alive = game => (game.players || []).filter(p => !p.eliminated);
const frontOf = d => String(d?.typeLine || '').split('—')[0];
const hasWord = (tl, w) => new RegExp(`\\b${w}\\b`, 'i').test(tl);
/** "artifacts, creatures, and enchantments" / "artifacts and lands" → ['artifact','creature','enchantment'] (null when a word is not a card type). */
function typeList(text) {
  const parts = String(text || '').toLowerCase().trim().split(/\s*,\s*(?:and\/or |and |or )?|\s+(?:and|or|and\/or)\s+/).filter(Boolean);
  const out = [];
  for (const p of parts) { const w = p.replace(/s$/, ''); if (!TYPE_WORDS.includes(w)) return null; out.push(w); }
  return out.length ? out : null;
}
const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

export function compileB123B(c, reqCount = 0, sourceName = 'This card', compileText = null) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // "Exile all cards from your library." (Leveler)
  if (/^exile all cards from your library$/i.test(t)) return { effects: [{ kind: 'b123B-lib-exile' }], requirements: [] };
  // "Return all cards from your graveyard to your hand." (Praetor's Counsel)
  if (/^return all cards from your graveyard to your hand$/i.test(t)) return { effects: [{ kind: 'graveyard-zone-each', scope: 'you', filter: 'card', to: 'hand' }], requirements: [] };
  // "Exile all artifact and enchantment cards from all graveyards." / "Return all … cards from all graveyards to their owners' hands." (Saprazzan Bailiff)
  // "Return all basic land cards from all graveyards to the battlefield tapped under their owners' control." (Planar Birth)
  if ((m = t.match(/^(exile|return) all ([a-z ,]+?) cards from all graveyards(?: (to their owners' hands)| (to the battlefield)( tapped)? under their owners' control)?$/i))) {
    const verb = m[1].toLowerCase(), to = verb === 'exile' ? (m[3] || m[4] ? null : 'exile') : m[3] ? 'hand' : m[4] ? 'battlefield' : null;
    const desc = descOf(m[2]);
    if (!to || !desc) return null;
    return { effects: [{ kind: 'graveyard-zone-each', scope: 'all', filter: desc, to, ...(m[5] ? { tapped: true } : {}) }], requirements: [] };
  }
  // "Each player returns all artifact cards from their graveyard to the battlefield." (Roar of Reclamation): each to their own control
  if ((m = t.match(/^each player returns all ([a-z ,]+?) cards from their graveyard to the battlefield$/i))) {
    const desc = descOf(m[1]);
    return desc ? { effects: [{ kind: 'graveyard-zone-each', scope: 'all', filter: desc, to: 'battlefield' }], requirements: [] } : null;
  }
  // "Exile this artifact and all cards from all graveyards." (Silent Gravestone)
  if (/^exile this artifact and all cards from all graveyards$/i.test(t)) return { effects: [{ kind: 'exile-self' }, { kind: 'graveyard-zone-each', scope: 'all', filter: 'card', to: 'exile' }], requirements: [] };

  // ---- mass moves on the battlefield ----
  // "Destroy all permanents except for artifacts and lands." (Scourglass)
  if ((m = t.match(/^destroy all permanents except (?:for )?([a-z ,]+)$/i)) && typeList(m[1]))
    return { effects: [{ kind: 'b123B-mass', verb: 'destroy', types: null, notTypes: typeList(m[1]), who: 'all' }], requirements: [] };
  // "Destroy each artifact, creature, and enchantment with mana value X or less." (Pernicious Deed), "Destroy all artifacts with mana value X or less." (Hammer Mage)
  if ((m = t.match(/^destroy (?:all|each) ([a-z ,]+?) with mana value (X|\d+) or less$/i)) && typeList(m[1]))
    return { effects: [{ kind: 'b123B-mass', verb: 'destroy', types: typeList(m[1]), who: 'all', mvAtMost: /^x$/i.test(m[2]) ? 'X' : Number(m[2]) }], requirements: [] };
  // "Destroy all other enchantments." (Tranquil Grove)
  if ((m = t.match(/^destroy all other (enchantments|artifacts|lands)$/i)))
    return { effects: [{ kind: 'b123B-mass', verb: 'destroy', types: typeList(m[1]), who: 'all', notSource: true }], requirements: [] };
  // "Return all artifacts target player owns to their hand." (Hurkyl's Recall)
  if ((m = t.match(/^return all (artifacts|creatures|enchantments|lands) target player owns to their hand$/i)))
    return { effects: [{ kind: 'b123B-mass', verb: 'bounce', types: typeList(m[1]), who: 'bound-owns', playerBind: `player${reqCount}` }], requirements: [{ kind: 'player', bind: `player${reqCount}`, scope: 'player', label: 'target player' }] };
  // "Return each other creature you control to its owner's hand." (Denizen of the Deep)
  if (/^return each other creature you control to its owner'?s hand$/i.test(t))
    return { effects: [{ kind: 'b123B-mass', verb: 'bounce', types: ['creature'], who: 'you', notSource: true }], requirements: [] };
  // "Return each other nonland permanent that entered this turn to its owner's hand." (Renet, Temporal Apprentice)
  if (/^return each other nonland permanent that entered (?:the battlefield )?this turn to its owner'?s hand$/i.test(t))
    return { effects: [{ kind: 'b123B-mass', verb: 'bounce', types: null, notTypes: ['land'], who: 'all', notSource: true, enteredThisTurn: true }], requirements: [] };
  // "Tap all nonwhite creatures." (Blinding Light)
  if ((m = t.match(/^tap all non(white|blue|black|red|green) creatures$/i)))
    return { effects: [{ kind: 'b123B-mass', verb: 'tap', types: ['creature'], notColors: [COLOR_LETTER[m[1].toLowerCase()]], who: 'all' }], requirements: [] };
  // "Untap all creatures defending player controls." (Jangling Automaton)
  if (/^untap all creatures defending player controls$/i.test(t))
    return { effects: [{ kind: 'b123B-mass', verb: 'untap', types: ['creature'], who: 'defending' }], requirements: [] };
  // "Tap all lands its controller controls." (Tectonic Instability: its = the land that entered)
  if (/^tap all lands its controller controls$/i.test(t))
    return { effects: [{ kind: 'b123B-mass', verb: 'tap', types: ['land'], who: 'event-controller' }], requirements: [] };
  // "Target player untaps all basic lands they control." (Early Harvest)
  if (/^target player untaps all basic lands they control$/i.test(t))
    return { effects: [{ kind: 'b123B-mass', verb: 'untap', types: ['land'], basic: true, who: 'bound-controls', playerBind: `player${reqCount}` }], requirements: [{ kind: 'player', bind: `player${reqCount}`, scope: 'player', label: 'target player' }] };
  // "All lands gain shroud until end of turn." (Skyshroud Blessing)
  if (/^all lands gain shroud until end of turn$/i.test(t))
    return { effects: [{ kind: 'grant-keyword-each', scope: 'all', filter: 'land', keyword: 'shroud', expires: 'cleanup' }], requirements: [] };

  // "Each other creature you control gets +X/+X until end of turn, where X is this creature's power." (Wild Beastmaster): X is read once, as it resolves.
  if ((m = t.match(/^each other creature you control gets \+X\/\+X until end of turn, where X is (this creature|SELFNAME|NAME)'?s power$/i)) || (t.toLowerCase().startsWith('each other creature you control gets +x/+x until end of turn, where x is ') && t.toLowerCase().endsWith(`${String(sourceName).toLowerCase()}'s power`)))
    return { effects: [{ kind: 'b123B-pump-power' }], requirements: [] };
  // "Discover X, where X is that spell's mana value." (Monstrous Vortex, Hurl into History), "... where X is its toughness." (Dinosaur Egg: the creature that died)
  if ((m = t.match(/^discover X, where X is (that spell'?s mana value|its toughness)$/i)))
    return { effects: [{ kind: 'b123B-discover', amount: /toughness/i.test(m[1]) ? { kind: 'b123B-last-toughness' } : whereXExpr("that spell's mana value") }], requirements: [] };
  // "Airbend target creature." (Airbending Lesson, Glider Staff, Aang): exile it; while it is exiled its OWNER may cast it for {2} rather than its mana cost.
  // The target words are read as "Exile <the same words>." so the requirement is exactly what exile would ask for.
  if (compileText && (m = t.match(/^airbend ((?:up to one |another |target |that )[a-z ]+?)$/i)) && !/\b(?:and|or|any number|two|spell)\b/i.test(m[1])) {
    const ex = compileText(`Exile ${m[1]}.`, { sourceName });
    if (ex.supported && !ex.unsupported.length && ex.effects.length === 1 && ex.effects[0].kind === 'exile' && ex.requirements.length <= 1)
      return { effects: [{ kind: 'b123B-airbend', bind: ex.effects[0].bind, ...(ex.effects[0].optionalTarget ? { optionalTarget: true } : {}) }], requirements: ex.requirements.map(r => ({ ...r, bind: ex.effects[0].bind === r.bind ? `target${reqCount}` : r.bind })), _rebind: true };
  }
  // "Airbend target creature." (Airbending Lesson, Glider Staff, Aang): exile it; while it is exiled its OWNER may cast it for {2} rather than its mana cost.
  // The target words are read as "Exile <the same words>." so the requirement is exactly what exile would ask for.
  if (compileText && (m = t.match(/^airbend ((?:up to one |another |target |that )[a-z ]+?)$/i)) && !/\b(?:and|or|any number|two|spell)\b/i.test(m[1])) {
    const ex = compileText(`Exile ${m[1]}.`, { sourceName });
    if (ex.supported && !ex.unsupported.length && ex.effects.length === 1 && ex.effects[0].kind === 'exile' && ex.requirements.length <= 1) {
      const bind = ex.requirements.length ? `target${reqCount}` : ex.effects[0].bind;
      return { effects: [{ kind: 'b123B-airbend', bind, ...(ex.effects[0].optionalTarget ? { optionalTarget: true } : {}) }], requirements: ex.requirements.map(r => ({ ...r, bind })) };
    }
  }
  // "Create a Food token for each legendary creature you control." (Bosco): a named token, the count read like "Draw a card for each …".
  if (compileText && (m = t.match(/^create an? (Food|Treasure|Clue|Blood|Powerstone|Map) token for each (.+)$/i))) {
    const tok = compileText(`Create a ${m[1]} token.`, { sourceName }), cnt = compileText(`Draw a card for each ${m[2]}.`, { sourceName });
    const te = tok.supported && !tok.requirements.length && tok.effects.length === 1 && tok.effects[0].kind === 'create-token' ? tok.effects[0] : null;
    const ce = cnt.supported && !cnt.requirements.length && cnt.effects.length === 1 && cnt.effects[0].kind === 'draw' && cnt.effects[0].amount && typeof cnt.effects[0].amount === 'object' && !cnt.effects[0].forPlayerBind ? cnt.effects[0] : null;
    if (te && ce) return { effects: [{ ...te, amount: ce.amount }], requirements: [] };
  }
  return null;
}

/** "artifact and enchantment" → a b120B descriptor filter ("artifact or enchantment"); null if a word is not a plain card type or basic land. */
function descOf(text) {
  const s = String(text || '').trim().toLowerCase();
  if (s === 'basic land') return 'b120B:basic land';
  const list = typeList(s);
  if (!list) return null;
  const desc = list.join(' or ');
  return parseDescB113(desc) ? `b120B:${desc}` : null;
}

function fitsMass(game, card, e, bindings, controllerId) {
  const d = definitionFor(game, card);
  if (!d) return false;
  const tl = frontOf(d);
  if (e.types && !e.types.some(w => hasWord(tl, w))) return false;
  if (e.notTypes && e.notTypes.some(w => hasWord(tl, w))) return false;
  if (e.notColors && e.notColors.some(col => (d.colors || []).includes(col))) return false;
  if (e.basic && !/\bBasic\b/.test(tl)) return false;
  if (e.notSource && card.instanceId === bindings.sourceId) return false;
  if (e.enteredThisTurn && Number(card.enteredTurn ?? -1) !== Number(game.turnNumber)) return false;
  if (e.mvAtMost != null) {
    const lim = e.mvAtMost === 'X' ? Math.max(0, Number(resolveAmount(game, controllerId, 'X', bindings)) || 0) : e.mvAtMost;
    if (Number(d.manaValue ?? d.cmc ?? 0) > lim) return false;
  }
  if (e.mvEquals != null) {   // b151C: "each artifact with mana value X" (Dauntless Dismantler): exactly X
    const eq = e.mvEquals === 'X' ? Math.max(0, Number(resolveAmount(game, controllerId, 'X', bindings)) || 0) : e.mvEquals;
    if (Number(d.manaValue ?? d.cmc ?? 0) !== eq) return false;
  }
  return true;
}

export function applyB123B(game, controllerId, effect, bindings, notes, emit) {
  if (effect.kind === 'b123B-lib-exile') {
    const p = (game.players || []).find(x => x.playerId === controllerId);
    const cards = [...(p?.deck?.remainingLibrary || [])];
    for (const c of cards) moveCard(game, c.instanceId, 'exile', { onEvent: emit });
    notes.push(`${cards.length} card${cards.length === 1 ? '' : 's'} from the library ${cards.length === 1 ? 'is' : 'are'} exiled.`);
    return;
  }
  if (effect.kind === 'b123B-pump-power') {
    const src = locateCardInGame(game, bindings.sourceId);
    if (!src || src.zone !== 'battlefield') { notes.push('The source is no longer on the battlefield; its power is not known.'); return; }
    const x = Number(effectivePower(src.card, definitionFor(game, src.card), game));
    let n = 0;
    for (const p of alive(game)) for (const c of p.deck?.battlefield || []) {
      if ((c.controllerId || p.playerId) !== controllerId || c.instanceId === bindings.sourceId || !/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''))) continue;
      c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'pt', power: x, toughness: x, expires: 'cleanup' }]; n++;
    }
    notes.push(`${n} other creature${n === 1 ? '' : 's'} get +${x}/+${x} until end of turn.`);
    return;
  }
  if (effect.kind === 'b123B-discover') {
    const x = effect.amount?.kind === 'b123B-last-toughness' ? Number(bindings.eventLast?.toughness ?? NaN) : Number(resolveAmount(game, controllerId, effect.amount, bindings));
    if (!Number.isFinite(x)) { notes.push('The amount to discover for is not known; nothing happens.'); return; }
    emit({ type: 'special-request', special: 'discover', amount: Math.max(0, x), playerId: controllerId, controllerId, sourceId: bindings.sourceId });
    notes.push(`Discover ${Math.max(0, x)}.`);
    return;
  }
  if (effect.kind === 'b123B-airbend') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The permanent is no longer on the battlefield; nothing is airbent.'); return; }
    const d = definitionFor(game, hit.card), name = d?.name || 'The permanent', owner = hit.card.ownerId || hit.player?.playerId, token = !!hit.card.token, id = hit.card.instanceId;
    moveCard(game, id, 'exile', { onEvent: emit });
    const now = locateCardInGame(game, id);
    if (token || !now || now.zone !== 'exile') { notes.push(`${name} is exiled${token ? ' and the token ceases to exist' : ''}.`); return; }
    // castOnly keeps lands out; the permission has no end (until it leaves exile); only its owner can use it
    now.card.playPermission = { playerId: owner, until: 'airbend', grantedTurn: game.turnNumber, castOnly: true, free: false, altCost: '{2}' };
    notes.push(`${name} is airbent: its owner may cast it for {2} while it is exiled.`);
    return;
  }
  if (effect.kind === 'b123B-mass') return applyMass(game, controllerId, effect, bindings, notes, emit);
  throw new Error(`Unknown effect ${effect.kind}`);
}

function applyMass(game, controllerId, e, bindings, notes, emit) {
  const ctrlOf = (c, p) => c.controllerId || p.playerId, ownOf = (c, p) => c.ownerId || p.playerId;
  const bound = bindings[e.playerBind];
  let who;
  if (e.who === 'you') who = (c, p) => ctrlOf(c, p) === controllerId;
  else if (e.who === 'bound-controls') who = (c, p) => !!bound && ctrlOf(c, p) === bound;
  else if (e.who === 'bound-owns') who = (c, p) => !!bound && ownOf(c, p) === bound;
  else if (e.who === 'defending') { const dp = bindings.defendingPlayer; who = (c, p) => !!dp && ctrlOf(c, p) === dp; }
  else if (e.who === 'event-controller') {
    const ev = locateCardInGame(game, bindings.eventCard || bindings.sourceId)?.card;
    const owner = bindings.eventController || ev?.controllerId || ev?.ownerId || null;
    who = (c, p) => !!owner && ctrlOf(c, p) === owner;
  } else who = () => true;
  const ids = [];
  for (const p of alive(game)) for (const c of p.deck?.battlefield || []) if (who(c, p) && fitsMass(game, c, e, bindings, controllerId)) ids.push(c.instanceId);
  let n = 0;
  for (const id of ids) {
    const hit = locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') continue;
    if (e.verb === 'destroy') {
      const d = definitionFor(game, hit.card);
      if (cardHasKeyword(hit.card, d, 'Indestructible', game) || regenerates(game, hit.card, notes)) continue;
      moveCard(game, id, 'graveyard', { onEvent: emit });
    } else if (e.verb === 'bounce') moveCard(game, id, 'hand', { onEvent: emit });
    else if (e.verb === 'tap') setTapped(hit.card, true);
    else if (e.verb === 'untap') setTapped(hit.card, false);
    n++;
  }
  bindings.movedThisWay = n;
  notes.push(`${n} permanent${n === 1 ? '' : 's'} ${e.verb === 'destroy' ? 'destroyed' : e.verb === 'bounce' ? 'returned to hand' : e.verb === 'tap' ? 'tapped' : 'untapped'}.`);
}
