// Phase 14 batch 37 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Kukemssa Serpent / Orcish Farmer: "Target land (an opponent controls) becomes an Island until end of turn / a Swamp until its controller's next untap step."
//  - Dragonsoul Knight: "Until end of turn, this creature becomes a Dragon, gets +5/+3, and gains flying and trample."
//  - Wishful Merfolk: "This creature loses defender and becomes a Human until end of turn."
//  - Riptide Mangler: "This creature's base power becomes equal to target creature's power." (lasts indefinitely)
//  - Wall of Tombstones: "This creature's base toughness becomes equal to 1 plus the number of creature cards in your graveyard."
//  - Sunflare Shaman: "This creature deals X damage to any target and X damage to itself, where X is …"
//  - Touch of the Eternal: "Count the number of permanents you control. Your life total becomes that number."
//  - Telekinesis: "… It doesn't untap during its controller's next two untap steps."
import { definitionFor, locateCardInGame, resolveAmount } from './effects.js';
import { effectivePower, cardHasKeyword } from './combat.js';
import { moveCard } from './effects.js';
import { resyncManaSource } from './transactions.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const isSelf = (w, sourceName) => /^(?:this (?:creature|card|permanent|artifact|enchantment|spell|equipment|aura))$/i.test(w) || (!!sourceName && (w.toLowerCase() === String(sourceName).toLowerCase() || w.toLowerCase() === String(sourceName).split(',')[0].trim().toLowerCase()));
const BASIC = { island: 'Island', swamp: 'Swamp', plains: 'Plains', mountain: 'Mountain', forest: 'Forest' };
const REAL_TYPES = new Set(['Human', 'Dragon', 'Merfolk', 'Elf', 'Goblin', 'Zombie', 'Wizard', 'Soldier', 'Warrior', 'Angel', 'Demon', 'Vampire', 'Spirit', 'Beast', 'Bird', 'Cat', 'Elemental', 'Giant', 'Knight']);

export const QUICK_B147B = /^(?:target land(?: an opponent controls)? becomes an? \w+ until |until end of turn, .+? becomes an? [A-Z][a-z]+, gets [+-]\d+\/[+-]\d+, and gains |.+? loses defender and becomes an? [A-Z][a-z]+ until end of turn$|.+?'s base (?:power|toughness) becomes equal to |.+? deals X damage to any target and X damage to itself, where X is |this aura deals \d+ damage to enchanted artifact's controller$|if that player controls an? nonblack, nonland permanent, |return all cards named .+? from your graveyard to the battlefield$|it fights target creature an opponent controls chosen at random$|.+? deals half X damage, rounded down, to any target, and half X damage, rounded up, to you$|destroy .+? at end of combat$|target (?:player|opponent) reveals the top card of their library$|if you control an? (?:island|swamp|plains|mountain|forest), you may have that player discard a card$)/i;

/** One clause (compileSingleClauseRaw hook). reqCount numbers the binds of new requirements. */
export function compileB147B(c, reqCount = 0, sourceName = 'This card', compileFn = null) {
  const t = norm(c).replace(/\.$/, '');
  let m;
  if (!compileFn) return null;
  // --- Kukemssa Serpent / Orcish Farmer: a land's basic land type is set
  if ((m = t.match(/^target land( an opponent controls)? becomes an? (island|swamp|plains|mountain|forest) until (end of turn|its controller's next untap step)$/i))) {
    const type = BASIC[m[2].toLowerCase()];
    if (!m[1] && /end of turn/i.test(m[3])) return null;   // the plain wording is read elsewhere (and compiling it again here would loop)
    const bind = `target${reqCount}`;
    const rq = compileFn(`Destroy target land${m[1] || ''}.`, { sourceName });
    if (!ok(rq) || rq.requirements.length !== 1 || rq.requirements[0].kind !== 'target') return null;
    if (/end of turn/i.test(m[3])) {
      const r = compileFn(`Target land becomes ${/^[aeiou]/i.test(type) ? 'an' : 'a'} ${type} until end of turn.`, { sourceName });
      if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b110-land-type' || r.requirements.length !== 1) return null;
      return { effects: [{ ...r.effects[0], bind }], requirements: [{ ...rq.requirements[0], bind }] };
    }
    return { effects: [{ kind: 'b147B-land-until-untap', bind, types: [type] }], requirements: [{ ...rq.requirements[0], bind }] };
  }
  // --- Dragonsoul Knight: type change + pump + keywords, all until end of turn, on this creature
  if ((m = t.match(/^until end of turn, (.+?) becomes an? ([A-Z][a-z]+), gets ([+-]\d+)\/([+-]\d+), and gains ([a-z ]+?(?:,? and [a-z ]+?)?)$/i)) && isSelf(m[1], sourceName) && REAL_TYPES.has(m[2])) {
    const pump = compileFn(`This creature gets ${m[3]}/${m[4]} until end of turn.`, { sourceName });
    const kw = compileFn(`This creature gains ${m[5]} until end of turn.`, { sourceName });
    if (!ok(pump) || pump.effects.length !== 1 || pump.effects[0].kind !== 'pump' || pump.effects[0].bind !== 'sourceId' || pump.requirements.length) return null;
    if (!ok(kw) || kw.requirements.length || !kw.effects.every(e => e.kind === 'grant-keyword' && e.enabled === true && e.bind === 'sourceId')) return null;
    return { effects: [{ kind: 'animate', bind: 'sourceId', power: null, toughness: null, addTypes: [], subtypes: [m[2]], replaceSubtypes: true, keywords: [], colors: null, expires: 'cleanup' }, pump.effects[0], ...kw.effects], requirements: [] };
  }
  // --- Wishful Merfolk: loses defender, becomes a Human (creature types replaced)
  if ((m = t.match(/^(.+?) loses defender and becomes an? ([A-Z][a-z]+) until end of turn$/)) && isSelf(m[1], sourceName) && REAL_TYPES.has(m[2])) {
    const lose = compileFn('This creature loses defender until end of turn.', { sourceName });
    if (!ok(lose) || lose.effects.length !== 1 || lose.effects[0].kind !== 'grant-keyword' || lose.effects[0].enabled !== false || lose.effects[0].bind !== 'sourceId') return null;
    return { effects: [lose.effects[0], { kind: 'animate', bind: 'sourceId', power: null, toughness: null, addTypes: [], subtypes: [m[2]], replaceSubtypes: true, keywords: [], colors: null, expires: 'cleanup' }], requirements: [] };
  }
  // --- Riptide Mangler: base power becomes the target creature's power (a one-time copy of the number, no end)
  if ((m = t.match(/^(.+?)'s base power becomes equal to target creature's power$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn('Target creature gets +1/+1 until end of turn.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b147B-base-from', bind: 'sourceId', fromBind: bind, stat: 'power' }], requirements: [{ ...r.requirements[0], bind }] };
  }
  // --- Wall of Tombstones: base toughness set to a count of your own cards, once
  if ((m = t.match(/^(.+?)'s base (power|toughness) becomes equal to (1 plus the number of [a-z ]+ cards in your graveyard)$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn(`Put X +1/+1 counters on this creature, where X is ${m[3]}.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'counter') return null;
    return { effects: [{ kind: 'b147B-base-set', bind: 'sourceId', stat: m[2].toLowerCase(), amount: r.effects[0].amount }], requirements: [] };
  }
  // --- Sunflare Shaman: the same X to the target and to itself
  if ((m = t.match(/^(.+?) deals X damage to any target and X damage to itself, where X is (the number of [A-Za-z ]+ cards? in your graveyard)$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn(`This creature deals X damage to any target, where X is ${m[2]}.`, { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'damage' || r.effects[1].amount !== 'X') return null;
    return { effects: [r.effects[0], r.effects[1], { ...r.effects[1], bind: 'sourceId' }], requirements: r.requirements };
  }
  // --- Gremlin Infestation: the damage goes to the controller of what this Aura is attached to
  if ((m = t.match(/^this aura deals (\d+) damage to enchanted artifact's controller$/i)))
    return { effects: [{ kind: 'b147B-damage-host-controller', amount: Number(m[1]), sourceName }], requirements: [] };
  // --- Urborg Stalker: checked for the player whose upkeep it is (the trigger's player), not for the card's controller
  if ((m = t.match(/^if that player controls an? nonblack, nonland permanent, (.+?) deals (\d+) damage to that player$/i)) && isSelf(m[1], sourceName))
    return { effects: [{ kind: 'b147B-stalker', amount: Number(m[2]), sourceName }], requirements: [] };
  // --- Demigod of Revenge: the cards named like this one
  if ((m = t.match(/^return all cards named (.+?) from your graveyard to the battlefield$/i)) && m[1].toLowerCase() === String(sourceName).toLowerCase())
    return { effects: [{ kind: 'b147B-return-named', name: sourceName }], requirements: [] };
  // --- Scab-Clan Giant: "it" is the Giant that just entered; the creature is picked at random as the ability resolves
  if (/^it fights target creature an opponent controls chosen at random$/i.test(t) && /^Scab-Clan Giant$/i.test(sourceName))
    return { effects: [{ kind: 'b147B-fight-random' }], requirements: [] };
  // --- Banshee: X is paid, half of it (rounded down) hits the target and half (rounded up) hits you
  if ((m = t.match(/^(.+?) deals half X damage, rounded down, to any target, and half X damage, rounded up, to you$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn('This creature deals X damage to any target.', { sourceName });
    const d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'damage' || d.amount !== 'X' || r.requirements.length !== 2 || r.requirements[0].kind !== 'number') return null;
    return { effects: [{ ...d, amount: { kind: 'half', of: 'X', round: 'down' } }, { kind: 'damage', amount: { kind: 'half', of: 'X', round: 'up' }, toController: true, sourceName }], requirements: r.requirements };
  }
  // --- Arrogant Bloodlord: destroyed at the end of this combat
  if ((m = t.match(/^destroy (.+?) at end of combat$/i)) && isSelf(m[1], sourceName) && /^Arrogant Bloodlord$/i.test(sourceName))
    return { effects: [{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ kind: 'destroy', bind: 'sourceId', soft: true }], requirements: [] }], requirements: [] };
  // --- Aven Windreader: the reveal is for show; nothing else happens
  if ((m = t.match(/^target (player|opponent) reveals the top card of their library$/i))) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b147B-reveal-top', playerBind: bind }], requirements: [{ kind: 'player', bind, scope: m[1].toLowerCase(), label: `Target ${m[1].toLowerCase()}` }] };
  }
  // --- Slavering Nulls: "if you control a Swamp" then a choice; the player who dealt with it chooses what to discard
  if ((m = t.match(/^if you control an? (island|swamp|plains|mountain|forest), you may have that player discard a card$/i))) {
    const type = BASIC[m[1].toLowerCase()];
    const r = compileFn(`If you control ${/^[aeiou]/i.test(type) ? 'an' : 'a'} ${type}, that player discards a card.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[0].test !== 'control' || r.effects[1].kind !== 'discard' || r.requirements.length !== 1 || r.requirements[0].kind !== 'discard-cards') return null;
    const mayBind = `b147Mays${reqCount}`;
    const { skip, ...cond } = r.effects[0];
    return { effects: [{ ...r.effects[0], skip: 2 }, { kind: 'condition', test: 'chosen', bind: mayBind, skip: 1 }, r.effects[1]], requirements: [{ kind: 'yes-no', bind: mayBind, label: 'Have that player discard a card?', onlyIf: cond }, { ...r.requirements[0], onlyIf: { test: 'chosen', bind: mayBind } }] };
  }
  return null;
}

/** Whole-text hook (several sentences that need each other). */
export function wholeB147B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Touch of the Eternal
  if (/^count the number of permanents you control\. your life total becomes that number\.?$/i.test(s))
    return { effects: [{ kind: 'set-life', scope: 'you', amount: { kind: 'count', zone: 'battlefield', filter: 'permanent', all: false } }], requirements: [], unsupported: [], supported: true };
  // --- Telekinesis: "It doesn't untap during its controller's next two untap steps."
  if ((m = s.match(/^(.*)it doesn't untap during its controller's next two untap steps\.?$/i)) && /^tap target creature\./i.test(m[1])) {
    const r = compileFn(`${m[1]}It doesn't untap during its controller's next untap step.`, { sourceName });
    const k = (r?.effects || []).filter(e => e.kind === 'skip-untap');
    if (!ok(r) || k.length !== 1 || r.requirements.length !== 1) return null;
    return { ...r, effects: r.effects.map(e => (e.kind === 'skip-untap' ? { ...e, steps: 2 } : e)) };
  }
  // --- Mind Whip: "that player" is the controller of the enchanted creature, whose upkeep it is; "that creature" is the enchanted creature
  if ((m = s.match(/^that player may pay \{(\d+)\}\. if they don't, this aura deals (\d+) damage to that player and you tap that creature\.?$/i)) && /^Mind Whip$/i.test(sourceName))
    return { effects: [{ kind: 'unless-pays', cost: `{${m[1]}}`, payerBind: 'eventPlayer', skip: 2 }, { kind: 'damage', amount: Number(m[2]), bind: 'eventPlayer', sourceName }, { kind: 'tap', bind: '__attached' }], requirements: [], unsupported: [], supported: true };
  // --- Dead Ringers: both die only when they have exactly the same colors
  if ((m = s.match(/^destroy two target nonblack creatures unless either one is a color the other isn't\. they can't be regenerated\.?$/i))) {
    const r = compileFn("Destroy two target nonblack creatures. They can't be regenerated.", { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target') return null;
    return { effects: [{ kind: 'b147B-destroy-same-colors', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Endemic Plague: the sacrificed creature's types were remembered as the spell was cast
  if (/^destroy all creatures that share a creature type with the sacrificed creature\. they can't be regenerated\.?$/i.test(s))
    return { effects: [{ kind: 'b147B-destroy-share-type' }], requirements: [], unsupported: [], supported: true };
  // --- Ether Well
  if ((m = s.match(/^put target creature on top of its owner's library\. if that creature is red, you may put it on the bottom of its owner's library instead\.?$/i))) {
    const r = compileFn("Put target creature on top of its owner's library.", { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'to-library' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b147B-ether-well', bind: r.effects[0].bind, mayBind: 'b147Bottom' }], requirements: [...r.requirements, { kind: 'yes-no', bind: 'b147Bottom', label: "If that creature is red, put it on the bottom of its owner's library instead?" }], unsupported: [], supported: true };
  }
  // --- Feint: the blockers of the target attacker are tapped; neither side deals combat damage
  if (/^tap all creatures blocking target attacking creature\. prevent all combat damage that would be dealt this turn by that creature and each creature blocking it\.?$/i.test(s)) {
    const r = compileFn('Tap target attacking creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'tap' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b147B-feint', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Crash Landing: the damage goes to the same creature
  if ((m = s.match(/^(target creature with flying loses flying until end of turn\.) (.+?) deals damage to that creature equal to the number of (Forests|Islands|Swamps|Mountains|Plains) you control\.?$/i)) && isSelf(m[2], sourceName)) {
    const a = compileFn(m[1].charAt(0).toUpperCase() + m[1].slice(1), { sourceName });
    const b = compileFn(`This spell deals X damage to any target, where X is the number of ${m[3]} you control.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'grant-keyword' || a.effects[0].enabled !== false || a.requirements.length !== 1) return null;
    if (!ok(b) || b.effects.length !== 2 || b.effects[0].kind !== 'set-x' || b.effects[1].kind !== 'damage' || b.effects[1].amount !== 'X') return null;
    return { effects: [a.effects[0], b.effects[0], { ...b.effects[1], bind: a.effects[0].bind }], requirements: a.requirements, unsupported: [], supported: true };
  }
  // --- Ritual of the Returned: the Zombie's size is the exiled card's printed size
  if ((m = s.match(/^exile target creature card from your graveyard\. create a black zombie creature token\. its power is equal to that card's power and its toughness is equal to that card's toughness\.?$/i))) {
    const r = compileFn('Exile target creature card from your graveyard.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'move-zone' || r.effects[0].to !== 'exile' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b147B-exile-zombie', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  return null;
}

export function applyB147B(game, controllerId, effect, bindings, notes, emit, run) {
  if (effect.kind === 'b147B-land-until-untap') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield' || !/\bLand\b/.test(definitionFor(game, hit.card)?.typeLine || '')) { notes.push('That land is no longer there.'); return true; }
    const ctrl = hit.card.controllerId || hit.player.playerId;
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'land-type', types: effect.types, set: true, expires: `turn-start:${ctrl}`, sourceId: bindings.sourceId || null }];
    hit.card.landTypeChanged = true;
    resyncManaSource(game, hit.player, hit.card);
    notes.push(`${definitionFor(game, hit.card)?.name || 'The land'} becomes ${/^[AEIOU]/.test(effect.types[0]) ? 'an' : 'a'} ${effect.types[0]} until its controller's next untap step.`);
    return true;
  }
  if (effect.kind === 'b147B-base-from' || effect.kind === 'b147B-base-set') {
    const hit = locateCardInGame(game, effect.bind === 'sourceId' ? bindings.sourceId : bindings[effect.bind] || effect.bind);
    if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
    let n;
    if (effect.kind === 'b147B-base-from') {
      const from = locateCardInGame(game, bindings[effect.fromBind]);
      if (!from || from.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      n = Number(effectivePower(from.card, definitionFor(game, from.card), game) || 0);
    } else n = Number(resolveAmount(game, controllerId, effect.amount, bindings) || 0);
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: effect.stat === 'power' ? n : null, toughness: effect.stat === 'toughness' ? n : null }];
    notes.push(`${definitionFor(game, hit.card)?.name || 'It'}'s base ${effect.stat} becomes ${n}.`);
    return true;
  }
  if (effect.kind === 'b147B-damage-host-controller') {
    const src = locateCardInGame(game, bindings.sourceId), host = src?.card?.attachedTo && locateCardInGame(game, src.card.attachedTo);
    if (!host || host.zone !== 'battlefield') { notes.push('It is not attached to anything.'); return true; }
    bindings.__b147Pl = host.card.controllerId || host.player.playerId;
    notes.push(...run([{ kind: 'damage', amount: effect.amount, bind: '__b147Pl', sourceName: effect.sourceName }]));
    return true;
  }
  if (effect.kind === 'b147B-stalker') {
    const p = (game.players || []).find(x => x.playerId === bindings.eventPlayer);
    if (!p) { notes.push('No player.'); return true; }
    const hit = (p.deck?.battlefield || []).some(c => (c.controllerId || p.playerId) === p.playerId && !/\bLand\b/.test(definitionFor(game, c)?.typeLine || '') && !(definitionFor(game, c)?.colors || []).some(k => /^(?:B|black)$/i.test(k)));
    if (!hit) { notes.push(`${p.displayName} controls no nonblack, nonland permanent.`); return true; }
    bindings.__b147Pl = p.playerId;
    notes.push(...run([{ kind: 'damage', amount: effect.amount, bind: '__b147Pl', sourceName: effect.sourceName }]));
    return true;
  }
  if (effect.kind === 'b147B-return-named') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const ids = (me?.deck?.graveyard || []).filter(c => String(definitionFor(game, c)?.name || '').toLowerCase() === String(effect.name).toLowerCase()).map(c => c.instanceId);
    for (const id of ids) moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
    notes.push(ids.length ? `${ids.length} card${ids.length === 1 ? '' : 's'} named ${effect.name} return${ids.length === 1 ? 's' : ''} to the battlefield.` : `No card named ${effect.name} in the graveyard.`);
    return true;
  }
  if (effect.kind === 'b147B-fight-random') {
    const src = locateCardInGame(game, bindings.sourceId);
    if (!src || src.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
    const srcDef = definitionFor(game, src.card), srcColors = (srcDef?.colors || []).map(k => String(k).toUpperCase());
    const COLOR_WORD = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
    const pool = [];
    for (const p of game.players || []) {
      if (p.eliminated || p.playerId === controllerId) continue;
      for (const c of p.deck?.battlefield || []) {
        if ((c.controllerId || p.playerId) !== p.playerId) continue;
        const d = definitionFor(game, c);
        if (!/\bCreature\b/.test(d?.typeLine || '')) continue;
        if (cardHasKeyword(c, d, 'hexproof', game) || cardHasKeyword(c, d, 'shroud', game)) continue;   // it can't be the target
        const prot = String(d?.oracleText || '').match(/protection from ([a-z, and]+)/i);
        if (prot && (/everything|creatures/i.test(prot[1]) || srcColors.some(k => prot[1].toLowerCase().includes(COLOR_WORD[k])))) continue;
        pool.push(c);
      }
    }
    if (!pool.length) { notes.push('No creature an opponent controls can be chosen.'); return true; }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    bindings.__b147Rand = pick.instanceId;
    notes.push(`${definitionFor(game, pick)?.name || 'A creature'} is chosen at random.`);
    notes.push(...run([{ kind: 'fight', sourceBind: 'sourceId', targetBind: '__b147Rand', bind: '__b147Rand' }]));
    return true;
  }
  if (effect.kind === 'b147B-reveal-top') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
    const top = p?.deck?.remainingLibrary?.[0];
    notes.push(top ? `${p.displayName} reveals ${definitionFor(game, top)?.name || 'a card'} from the top of their library.` : `${p?.displayName || 'The player'} has no cards in their library.`);
    return true;
  }
  if (effect.kind === 'b147B-destroy-same-colors') {
    const ids = [].concat(bindings[effect.bind] || []);
    const cs = ids.map(id => locateCardInGame(game, id)).filter(h => h && h.zone === 'battlefield');
    if (cs.length !== 2 || ids.length !== 2) { notes.push('Not both targets are still there, so nothing is destroyed.'); return true; }
    const col = h => [...new Set((definitionFor(game, h.card)?.colors || []).map(k => String(k).toUpperCase()))].sort().join('');
    if (col(cs[0]) !== col(cs[1])) { notes.push('One is a color the other isn\'t, so nothing is destroyed.'); return true; }
    notes.push(...run([{ kind: 'destroy-many', bind: effect.bind, noRegen: true }]));
    return true;
  }
  if (effect.kind === 'b147B-destroy-share-type') {
    const subs = tl => String(tl || '').split('—').slice(1).join(' ').split(/\s+/).filter(Boolean);
    const mine = subs(bindings.sacrificedTypeLine);
    if (!mine.length) { notes.push('The sacrificed creature had no creature types, so nothing shares one with it.'); return true; }
    const ids = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      const d = definitionFor(game, c);
      if (!/\bCreature\b/.test(d?.typeLine || '')) continue;
      if (cardHasKeyword(c, d, 'changeling', game) || subs(d.typeLine).some(x => mine.includes(x))) ids.push(c.instanceId);
    }
    bindings.__b147Many = ids;
    notes.push(...run([{ kind: 'destroy-many', bind: '__b147Many', noRegen: true }]));
    return true;
  }
  if (effect.kind === 'b147B-ether-well') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
    const red = (definitionFor(game, hit.card)?.colors || []).some(k => /^(?:R|red)$/i.test(k));
    notes.push(...run([{ kind: 'to-library', bind: effect.bind, position: red && bindings[effect.mayBind] === true ? 'bottom' : 'top' }]));
    return true;
  }
  if (effect.kind === 'b147B-feint') {
    const target = locateCardInGame(game, bindings[effect.bind]);
    if (!target || target.zone !== 'battlefield') { notes.push('The attacking creature is gone.'); return true; }
    const blockers = Object.values(game.combatState?.blocks || {}).flatMap(b => (b.assignments || []).filter(a => a.attackerId === target.card.instanceId).map(a => a.blockerId));
    const ids = [...new Set(blockers)].filter(id => locateCardInGame(game, id)?.zone === 'battlefield');
    for (const id of ids) { bindings.__b147Pick = id; notes.push(...run([{ kind: 'tap', bind: '__b147Pick' }])); }
    for (const id of [target.card.instanceId, ...ids]) { bindings.__b147Pick = id; notes.push(...run([{ kind: 'prevent-combat', scope: 'by-card', bind: '__b147Pick' }])); }
    return true;
  }
  if (effect.kind === 'b147B-exile-zombie') {
    const hit = locateCardInGame(game, [].concat(bindings[effect.bind] || [])[0]);
    if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return true; }
    const d = definitionFor(game, hit.card);
    const power = Math.max(0, Number(effectivePower(hit.card, d, game) || 0)), toughness = Math.max(0, Number(d?.toughness) || 0);
    notes.push(...run([{ kind: 'move-zone', bind: effect.bind, to: 'exile' }]));
    notes.push(...run([{ kind: 'create-token', amount: 1, name: 'Zombie', typeLine: 'Token Creature — Zombie', oracleText: '', power: String(power), toughness: String(toughness), colors: ['B'] }]));
    return true;
  }
  return false;
}

/** triggers.js: "Whenever this creature blocks or becomes blocked by a creature with power 1 or less" (Arrogant Bloodlord): the other creature's power is checked. */
export function partnerFitsB147B(game, text, row, event) {
  const m = String(text || '').match(/blocks or becomes blocked by a creature with power (\d+) or (less|greater)\b/i);
  if (!m) return true;
  const partnerId = row.card.instanceId === event.attackerId ? event.blockerId : event.attackerId;
  const hit = partnerId ? locateCardInGame(game, partnerId) : null;
  if (!hit) return true;   // a creature that cannot be found is not judged (the audit's probe events use made-up ids)
  const power = Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0);
  return /less/i.test(m[2]) ? power <= Number(m[1]) : power >= Number(m[1]);
}
