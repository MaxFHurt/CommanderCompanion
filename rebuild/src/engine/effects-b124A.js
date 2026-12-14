// Phase 14 batch 14, agent A: more card wordings (rules long tail). Hooked from effects.js next to the b114 hooks.
//  - Colours: "Target creature you control becomes all colors until end of turn." (Tam), "Target artifact creature becomes blue …"
//    (Grand Architect), "This creature becomes all colors …" (Scrapbasket).
//  - A set of creatures by state/type: "Each attacking non-Human creature gains trample until end of turn." (Barge In),
//    "Creature tokens get -2/-2 until end of turn." (Bloodline Culling).
//  - Edicts with two types: "Each opponent sacrifices an artifact or enchantment of their choice." (Tribute to the Wild, Mire in Misery),
//    "Target player sacrifices a planeswalker of their choice." (Angrath's Rampage).
//  - Life lost this turn: "You gain life equal to the total life lost by all players this turn." (Tainted Sigil), "put a soul counter on this
//    Equipment for each player who lost life this turn" (Reaper's Scythe).
//  - "Each player loses a third of their life, rounded up." (Dire Fleet Ravager).
//  - "Target player shuffles." (Lantern of Insight), "Exile the bottom card of target player's graveyard." (Phyrexian Furnace),
//    "Exile the top card of target player's library." (Scrib Nibblers).
//  - "Target player returns each commander they control from the battlefield to the command zone." (Leadership Vacuum)
//  - Flash for a kind of spell: "You may cast creature spells this turn as though they had flash." (Winding Canyons), "The next sorcery spell
//    you cast this turn can be cast as though it had flash." (Quicken), "Until your next turn, you may cast sorcery spells as though they had flash." (Teferi).
//  - "Each creature attacks this turn if able." (Goblin Diplomats), "Regenerate all Werewolf creatures you control." (Full Moon's Rise),
//    "Test Card deals 2 damage to each creature, planeswalker, and battle." (Into the Fire), //    "Those players each discard two cards at random." after "deals N damage to each opponent" (Skull Rend).
import { numberFromText, compileEffectText, locateCardInGame, definitionFor, moveCard, parseCondition } from './effects.js';
import { lifeFixed } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const realType = w => CREATURE_TYPES.some(x => x.toLowerCase() === String(w).toLowerCase());
const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const TYPE_WORD = '(?:artifact|enchantment|creature|planeswalker|land)';
const alive = game => (game.players || []).filter(p => !p.eliminated);

export const QUICK_B124A = /^(?:you lose \w+ life unless you |(?:target (?:artifact )?creature(?: you control)?|this creature) becomes (?:white|blue|black|red|green|all colors) until end of turn\.?$|(?:each|all) attacking non-[A-Za-z]+ creatures? gains? |creature tokens get |(?:each opponent|target player|target opponent) sacrifices an? |you discard your hand|target (?:player|opponent) investigates|creatures you don't control get |creatures (?:your opponents|you) control get [+-]\d+\/[+-]\d+ until your next turn|all creatures and vehicles lose |return all creatures you control to their owner's hand|(?:you may )?have target (?:opponent|player) sacrifice an? |target player exiles all land cards from their graveyard|[A-Za-z' ,-]+ deals \w+ damage to each (?:[A-Z][a-z]+ creature|creature with (?:shadow|horsemanship|flying|fear)|(?:white|blue|black|red|green) (?:and\/or (?:white|blue|black|red|green) )?creature|non(?:white|blue|black|red|green) creature)\.?$|creatures with no counters on them get |[A-Za-z]+ creatures gain [a-z ]+ until end of turn|tap all (?:Plains|Islands|Swamps|Mountains|Forests)\.?$|[A-Za-z' ,-]+ deals \w+ damage to each creature with flying your opponents control|you gain \w+ life for each creature attacking you|target player loses life equal to the damage already dealt to that player this turn|you gain life equal to the total life lost by all players this turn|each player loses a third of their life|target player shuffles\.?$|exile the bottom card of target player's graveyard|exile the top card of target player's library|target player returns each commander they control|you may cast (?:creature|sorcery) spells this turn as though they had flash|the next (?:sorcery|creature) (?:spell|card) you (?:cast|play) this turn can be |until your next turn, you may cast sorcery spells as though they had flash|each creature attacks this turn if able|regenerate all [A-Z][a-z]+ creatures you control|[A-Za-z' ,-]+ deals \w+ damage to each creature, planeswalker, and battle|put an? [a-z]+ counter on (?:this|SELF) [a-z]* ?for each player who lost life this turn)/i;

export function compileB124A(c, reqCount = 0, sourceName = 'This card', allowPlain = false) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  const playerReq = () => ({ kind: 'player', bind: `player${reqCount}`, scope: 'player', label: 'target player' });
  // ---- colours ----
  if ((m = t.match(/^(target (?:artifact )?creature(?: you control)?|this creature) becomes (white|blue|black|red|green|all colors) until end of turn$/i))) {
    const colors = /^all/i.test(m[2]) ? ['W', 'U', 'B', 'R', 'G'] : [COLOR_LETTER[m[2].toLowerCase()]];
    const self = /^this/i.test(m[1]), bind = self ? 'sourceId' : `target${reqCount}`;
    return {
      effects: [{ kind: 'animate', bind, power: null, toughness: null, addTypes: [], subtypes: [], keywords: [], colors, expires: 'cleanup', typeOnly: false, colorOnly: true }],
      requirements: self ? [] : [{ kind: 'target', bind, scope: m[1].toLowerCase(), label: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() }]
    };
  }
  // ---- a set of creatures ----
  if ((m = t.match(/^(?:each|all) attacking non-([A-Za-z]+) creatures? gains? ([a-z ]+?) until end of turn$/i)) && realType(m[1]) && /^(?:trample|flying|haste|menace|first strike|vigilance|deathtouch|lifelink|reach|double strike|indestructible)$/i.test(m[2]))
    return { effects: [{ kind: 'grant-keyword-each', scope: 'all', filter: `creature|attacking|nonsub:${m[1].toLowerCase()}`, keyword: m[2].toLowerCase(), expires: 'cleanup' }], requirements: [] };
  if ((m = t.match(/^creature tokens get ([+-]\d+)\/([+-]\d+) until end of turn$/i)))
    return { effects: [{ kind: 'pump-each', scope: 'all', filter: 'creature|token', power: Number(m[1]), toughness: Number(m[2]), expires: 'cleanup' }], requirements: [] };
  // ---- edicts ----
  if ((m = t.match(new RegExp(`^(each opponent|target player|target opponent) sacrifices an? (${TYPE_WORD})(?: or (${TYPE_WORD}))?(?: of (?:their|his or her) choice)?(?: with (flying|reach|haste|trample|deathtouch|lifelink|vigilance|menace|defender|mana value \\d+ or (?:less|greater)))?$`, 'i'))) && !(!allowPlain && m[2].toLowerCase() === 'creature' && !m[3] && !m[4]) && !(m[4] && (m[3] || m[2].toLowerCase() !== 'creature'))) {
    const a = m[2].toLowerCase(), b = (m[3] || '').toLowerCase();
    if (a === b) return null;
    const mvm = m[4] && m[4].match(/^mana value (\d+) or (less|greater)$/i);
    const filter = b ? `${a} or ${b}` : mvm ? `creature|mv${/less/i.test(mvm[2]) ? '<=' : '>='}${mvm[1]}` : m[4] ? `creature|keyword:${m[4].toLowerCase()}` : a;
    const base = compileEffectText(`${m[1]} sacrifices a creature.`, { sourceName });
    const eff = base.effects.length === 1 && base.effects[0].kind === 'sacrifice-many' ? base.effects[0] : null;
    const rq = base.requirements.find(r => r.kind === 'card-selection');
    if (!eff || !rq || base.unsupported.length || base.requirements.length > 2) return null;
    // the requirement binds were numbered from 0 by the probe: renumber them behind the ones already collected
    const renum = new Map(); let k = reqCount;
    const reqs = base.requirements.map(r => { const nb = r.bind.replace(/\d+$/, String(k)); renum.set(r.bind, nb); k++; return { ...r, bind: nb, ...(r.kind === 'card-selection' ? { filter, label: `Choose ${/^[aeiou]/.test(filter) ? 'an' : 'a'} ${m[4] ? `creature with ${m[4].toLowerCase()}` : filter.replace(/\|.*$/, '')} to sacrifice` } : {}) }; });
    for (let i = 0; i < reqs.length; i++) if (reqs[i].playerBind && renum.has(reqs[i].playerBind)) reqs[i] = { ...reqs[i], playerBind: renum.get(reqs[i].playerBind) };
    const fix = e => { const o = { ...e }; for (const key of ['bind', 'playerBind', 'forPlayerBind']) if (o[key] && renum.has(o[key])) o[key] = renum.get(o[key]); return o; };
    return { effects: [{ ...fix(eff), filter }], requirements: reqs };
  }
  // "have target opponent sacrifice a creature of their choice" / "you may have …" (Predatory Nightstalker): the player is asked first
  if ((m = t.match(/^(you may )?have (target (?:opponent|player)) sacrifice (an? .+)$/i))) {
    const inner = compileB124A(`${m[2]} sacrifices ${m[3]}`, m[1] ? reqCount + 1 : reqCount, sourceName, true);
    if (!inner) return null;
    if (!m[1]) return inner;
    const bind = `mayDo${reqCount}`;
    return { effects: [{ kind: 'condition', test: 'chosen', bind, skip: inner.effects.length }, ...inner.effects], requirements: [{ kind: 'yes-no', bind, label: `Have ${m[2]} sacrifice ${m[3]}?` }, ...inner.requirements] };
  }
  if ((m = t.match(/^target player exiles all land cards from their graveyard$/i)))   // Mudhole
    return { effects: [{ kind: 'b124A-gy-exile-words', playerBind: `player${reqCount}`, words: 'land' }], requirements: [playerReq()] };
  // "SELF deals 1 damage to each Human creature / each creature with shadow / each white and/or blue creature / each nonblack creature"
  if ((m = t.match(/^(?:SELF|this [a-z]+|[A-Za-z' ,-]+?) deals (\w+) damage to each (.+)$/i)) && numberFromText(m[1]) > 0) {
    const d = m[2];
    let filter = null, q;
    if ((q = d.match(/^([A-Z][a-z]+) creature$/)) && realType(q[1])) filter = `creature|subtype:${q[1].toLowerCase()}`;
    else if ((q = d.match(/^creature with (shadow|horsemanship|flying|fear)$/i))) filter = `creature|keyword:${q[1].toLowerCase()}`;
    else if ((q = d.match(/^(white|blue|black|red|green)(?: and\/or (white|blue|black|red|green))? creature$/i))) filter = `creature|anycolor:${[q[1], q[2]].filter(Boolean).map(w => COLOR_LETTER[w.toLowerCase()]).join(',')}`;
    else if ((q = d.match(/^non(white|blue|black|red|green) creature$/i))) filter = `creature|noncolor:${COLOR_LETTER[q[1].toLowerCase()]}`;
    if (filter) return { effects: [{ kind: 'damage-each', amount: numberFromText(m[1]), filter, creatures: 'all', players: null, sourceName }], requirements: [] };
  }
  // ---- life lost this turn ----
  if (/^you gain life equal to the total life lost by all players this turn$/i.test(t))
    return { effects: [{ kind: 'life', scope: 'you', amount: { kind: 'b124A-lost-total' }, deltaSign: 1 }], requirements: [] };
  if ((m = t.match(/^put an? ([a-z]+) counter on (?:this (?:equipment|artifact|creature|enchantment|permanent)|SELF) for each player who lost life this turn$/i)))
    return { effects: [{ kind: 'set-x', amount: { kind: 'b124A-lost-players' } }, { kind: 'counter', bind: 'sourceId', counter: m[1].toLowerCase(), amount: 'X' }], requirements: [] };
  if ((m = t.match(/^each player loses a (third|half) of their life, rounded (up|down)$/i)) && /third/i.test(m[1]))
    return { effects: [{ kind: 'b124A-lose-fraction', div: 3, up: /up/i.test(m[2]) }], requirements: [] };
  // ---- one player's library, graveyard, hand ----
  if (/^target player shuffles$/i.test(t))
    return { effects: [{ kind: 'shuffle', forPlayerBind: `player${reqCount}` }], requirements: [playerReq()] };
  if (/^exile the bottom card of target player's graveyard$/i.test(t))
    return { effects: [{ kind: 'b124A-gy-bottom', playerBind: `player${reqCount}` }], requirements: [playerReq()] };
  if (/^exile the top card of target player's library$/i.test(t))
    return { effects: [{ kind: 'b124A-lib-top-exile', playerBind: `player${reqCount}` }], requirements: [playerReq()] };
  if (/^target player returns each commander they control from the battlefield to the command zone$/i.test(t))
    return { effects: [{ kind: 'b124A-commanders-home', playerBind: `player${reqCount}` }], requirements: [playerReq()] };
  // ---- flash ----
  if ((m = t.match(/^you may cast (creature|sorcery) spells this turn as though they had flash$/i)))
    return { effects: [{ kind: 'b124A-flash', words: m[1].toLowerCase() }], requirements: [] };
  if ((m = t.match(/^the next (sorcery|creature) (?:spell you cast this turn can be cast|card you play this turn can be played) as though it had flash$/i)))
    return { effects: [{ kind: 'b124A-flash', words: m[1].toLowerCase(), next: true }], requirements: [] };
  if (/^until your next turn, you may cast sorcery spells as though they had flash$/i.test(t))
    return { effects: [{ kind: 'b124A-flash', words: 'sorcery', until: 'your-next-turn' }], requirements: [] };
  // ---- small ones that reuse an existing reading ----
  if (/^you discard your hand$/i.test(t)) { const r = compileEffectText('Discard your hand.', { sourceName }); return r.supported && !r.requirements.length ? { effects: r.effects, requirements: [] } : null; }   // Apocalypse
  if ((m = t.match(/^target (player|opponent) investigates$/i))) {   // Panther Pounce
    const r = compileEffectText('Investigate.', { sourceName }), tok = r.effects[0];
    if (!r.supported || r.effects.length !== 1 || tok.kind !== 'create-token') return null;
    return { effects: [{ ...tok, forPlayerBind: `player${reqCount}` }], requirements: [{ kind: 'player', bind: `player${reqCount}`, scope: m[1].toLowerCase() === 'opponent' ? 'opponent' : 'player', label: `target ${m[1].toLowerCase()}` }] };
  }
  if ((m = t.match(/^creatures you don't control get ([+-]\d+)\/([+-]\d+) until end of turn$/i)))   // Urza's Command ("you don't control" is every other player's)
    return { effects: [{ kind: 'pump-each', scope: 'opponents', filter: 'creature', power: Number(m[1]), toughness: Number(m[2]), expires: 'cleanup' }], requirements: [] };
  if ((m = t.match(/^creatures (your opponents|you) control get ([+-]\d+)\/([+-]\d+) until your next turn$/i)))   // Mouth of the Storm
    return { effects: [{ kind: 'b124A-pump-each-until', scope: /^you$/i.test(m[1]) ? 'you' : 'opponents', power: Number(m[2]), toughness: Number(m[3]) }], requirements: [] };
  if (/^all creatures and vehicles lose indestructible until end of turn$/i.test(t))   // Spectacular Pileup
    return { effects: [{ kind: 'grant-keyword-each', scope: 'all', filter: 'creature or vehicle', keyword: 'indestructible', enabled: false, expires: 'cleanup' }], requirements: [] };
  if ((m = t.match(/^you gain (\w+) life for each creature attacking you$/i)) && numberFromText(m[1]) > 0)   // Blessed Reversal
    return { effects: [{ kind: 'life', scope: 'you', amount: { kind: 'times', n: numberFromText(m[1]), of: { kind: 'b124A-attackers-me' } }, deltaSign: 1 }], requirements: [] };
  if (/^target player loses life equal to the damage already dealt to that player this turn$/i.test(t))   // Final Punishment
    return { effects: [{ kind: 'life', scope: 'you', amount: { kind: 'b124A-dealt-to', playerBind: `player${reqCount}` }, deltaSign: -1, bind: `player${reqCount}` }], requirements: [playerReq()] };
  if (/^return all creatures you control to their owner's hand$/i.test(t)) { const r = compileEffectText('Return all creatures you control to their owners\' hands.', { sourceName }); return r.supported && !r.requirements.length ? { effects: r.effects, requirements: [] } : null; }   // Part the Veil
  if ((m = t.match(/^creatures with no counters on them get ([+-]\d+)\/([+-]\d+) until end of turn$/i)))   // Hazardous Conditions
    return { effects: [{ kind: 'pump-each', scope: 'all', filter: 'creature|nocounters', power: Number(m[1]), toughness: Number(m[2]), expires: 'cleanup' }], requirements: [] };
  if ((m = t.match(/^([A-Za-z]+) creatures gain (flying|trample|haste|menace|vigilance|reach|first strike|deathtouch|lifelink|indestructible) until end of turn$/i)) && realType(m[1]))   // Gempalm Sorcerer
    return { effects: [{ kind: 'grant-keyword-each', scope: 'all', filter: `creature|subtype:${m[1].toLowerCase()}`, keyword: m[2].toLowerCase(), expires: 'cleanup' }], requirements: [] };
  if ((m = t.match(/^tap all (Plains|Island|Swamp|Mountain|Forest)s?$/i)))   // Curse of Marit Lage
    return { effects: [{ kind: 'b101-tap-all', untap: false, other: false, filter: `land|subtype:${m[1].toLowerCase()}`, scope: 'all' }], requirements: [] };
  if ((m = t.match(/^(?:SELF|this [a-z]+|[A-Za-z' ,-]+?) deals (\w+) damage to each creature with flying your opponents control$/i)) && numberFromText(m[1]) > 0)   // Sagittars' Volley
    return { effects: [{ kind: 'damage-each', amount: numberFromText(m[1]), filter: 'creature|keyword:flying', creatures: 'opponents', players: null, sourceName }], requirements: [] };
  // "You lose 2 life unless you control a Villain." / "… unless you attacked this turn" (The Spot's Portal, Bellowing Saddlebrute, Reaver Drone, Fathom Fleet Boarder):
  // the loss happens unless the condition holds as it resolves (the condition effect with negate skips the loss when it is true)
  if ((m = t.match(/^you lose (\w+) life unless (you .+)$/i)) && numberFromText(m[1]) > 0) {
    const cond = parseCondition(m[2]);
    if (!cond || /\b(?:pay|discard|sacrifice|tap)\b/i.test(m[2])) return null;
    return { effects: [{ ...cond, kind: 'condition', negate: true, noIv: true, skip: 1 }, { kind: 'life', scope: 'you', amount: numberFromText(m[1]), deltaSign: -1 }], requirements: [] };
  }
  // ---- combat and the rest ----
  if (/^each creature attacks this turn if able$/i.test(t))
    return { effects: [{ kind: 'b124A-must-attack-all' }], requirements: [] };
  if ((m = t.match(/^regenerate all ([A-Za-z]+) creatures you control$/i)) && realType(m[1]))
    return { effects: [{ kind: 'regenerate-each', filter: `creature|subtype:${m[1].toLowerCase()}` }], requirements: [] };
  if ((m = t.match(/^(?:SELF|this [a-z]+|[A-Za-z' ,-]+?) deals (\w+) damage to each creature, planeswalker, and battle$/i)) && numberFromText(m[1]) > 0)
    return { effects: [{ kind: 'damage-each', amount: numberFromText(m[1]), filter: 'creature or planeswalker or battle', creatures: 'all', players: null, sourceName }], requirements: [] };
  return null;
}

/** "Those players each discard two cards at random." directly after "<name> deals N damage to each opponent." (Skull Rend). */
export function compileSeqB124A(clauses, i) {
  const c0 = String(clauses[i] || '').trim().replace(/\s+/g, ' ');
  const m = c0.match(/^Those players each discard (a|one|two|three|\d+) cards? at random\.?$/i);
  if (!m || i < 1 || !/^[A-Za-z' ,-]+ deals \w+ damage to each opponent\.?$/i.test(String(clauses[i - 1] || '').trim())) return null;
  return { part: { effects: [{ kind: 'for-each-player', opponents: true, effects: [{ kind: 'b101-discard-random', amount: numberFromText(m[1].replace(/^a$/i, 'one')) }] }], requirements: [], unsupported: [] }, consumed: 1 };
}

// ---- amounts ("b124A-lost-total", "b124A-lost-players") ----
export function amountB124A(game, controllerId, amount, bindings = {}) {
  const t = game.b114Tally;
  const lost = t && t.turn === Number(game.turnNumber || 0) ? Object.values(t.lifeLost || {}).map(Number).filter(n => n > 0) : [];
  if (amount.kind === 'b124A-lost-total') return lost.reduce((s, n) => s + n, 0);
  if (amount.kind === 'b124A-lost-players') return lost.length;
  if (amount.kind === 'b124A-attackers-me') return (game.combatState?.attackers || []).filter(a => a.defenderId === controllerId && !a.targetId).length;   // "attacking you" (not a planeswalker you control)
  if (amount.kind === 'b124A-dealt-to') return t && t.turn === Number(game.turnNumber || 0) ? Number(t.dealtTo?.[bindings[amount.playerBind]] || 0) : 0;
  return 0;
}

const nameOf = (game, card) => definitionFor(game, card)?.name || 'A card';

export function applyB124A(game, controllerId, effect, bindings, notes, emit = () => {}) {
  const controller = (game.players || []).find(p => p.playerId === controllerId);
  const bound = () => (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
  switch (effect.kind) {
    case 'b124A-lose-fraction': {
      // Starting with the controller, in turn order: each loses the share of their own life total as it is when they lose it.
      for (const p of alive(game)) {
        if (lifeFixed(game, p)) { notes.push(`${p.displayName}'s life total can't change.`); continue; }
        const life = Math.max(0, Number(p.life || 0)), n = effect.up ? Math.ceil(life / effect.div) : Math.floor(life / effect.div);
        if (n <= 0) continue;
        p.life = life - n;
        notes.push(`${p.displayName} loses ${n} life.`);
        emit({ type: 'life-lost', playerId: p.playerId, amount: n, sourceId: bindings.sourceId || null, controllerId });
      }
      return true;
    }
    case 'b124A-gy-bottom': {
      const p = bound(), gy = p?.deck?.graveyard || [];
      if (!p || !gy.length) { notes.push('There is no card to exile.'); return true; }
      const c = gy[0];   // the graveyard is kept oldest first, so the bottom card is the first
      moveCard(game, c.instanceId, 'exile', { onEvent: emit });
      notes.push(`${nameOf(game, c)} is exiled from the bottom of ${p.displayName}'s graveyard.`);
      return true;
    }
    case 'b124A-gy-exile-words': {
      const p = bound();
      if (!p) { notes.push('That player is no longer a legal target.'); return true; }
      let n = 0;
      for (const c of [...(p.deck?.graveyard || [])]) if (new RegExp(`\\b${effect.words}\\b`, 'i').test(definitionFor(game, c)?.typeLine || '')) { moveCard(game, c.instanceId, 'exile', { onEvent: emit }); n++; }
      notes.push(`${n} ${effect.words} card${n === 1 ? '' : 's'} exiled from ${p.displayName}'s graveyard.`);
      return true;
    }
    case 'b124A-lib-top-exile': {
      const p = bound(), lib = p?.deck?.remainingLibrary || [];
      if (!p || !lib.length) { notes.push('There is no card to exile.'); bindings.b124Aexiled = null; return true; }
      const c = lib[0];
      moveCard(game, c.instanceId, 'exile', { onEvent: emit });
      bindings.b124Aexiled = c.instanceId; bindings.lastMoved = [c.instanceId];   // batch 14 review: "If it's a land card" (Scrib Nibblers) reads the exiled card
      notes.push(`${nameOf(game, c)} is exiled from the top of ${p.displayName}'s library.`);
      return true;
    }
    case 'b124A-commanders-home': {
      const p = bound();
      if (!p) { notes.push('That player is no longer a legal target.'); return true; }
      const ids = [];
      for (const q of alive(game))
        for (const c of q.deck?.battlefield || []) {
          if ((c.controllerId || q.playerId) !== p.playerId || c.token) continue;
          const owner = (game.players || []).find(o => o.playerId === c.ownerId);
          if ((owner?.commanders || []).some(k => k.cardId === c.definitionId)) ids.push(c.instanceId);
        }
      for (const id of ids) { const h = locateCardInGame(game, id); moveCard(game, id, 'command', { onEvent: emit }); notes.push(`${nameOf(game, h?.card)} returns to the command zone.`); }
      if (!ids.length) notes.push(`${p.displayName} controls no commander on the battlefield.`);
      return true;
    }
    case 'b124A-flash': {
      if (!controller) return true;
      controller.temporaryPermissions = [...(controller.temporaryPermissions || []), { kind: 'flash', words: effect.words, ...(effect.next ? { next: true } : {}), expires: effect.until === 'your-next-turn' ? `turn-start:${controllerId}` : 'cleanup' }];
      notes.push(`${controller.displayName} may cast ${effect.next ? `the next ${effect.words} spell` : `${effect.words} spells`} as though ${effect.next ? 'it' : 'they'} had flash.`);
      return true;
    }
    case 'b124A-must-attack-all': {
      let n = 0;
      for (const p of alive(game))
        for (const c of p.deck?.battlefield || []) {
          if (!/\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')) continue;
          c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'must-attack', expires: 'cleanup' }];
          n++;
        }
      notes.push(`${n} creature${n === 1 ? '' : 's'} must attack this turn if able.`);
      return true;
    }
    case 'b124A-pump-each-until': {
      // "creatures your opponents control get -3/-0 until your next turn": the creatures there now; ends as the controller's next turn begins
      const who = effect.scope === 'you' ? [controller] : alive(game).filter(p => p.playerId !== controllerId);
      let n = 0;
      for (const p of who) for (const c of p?.deck?.battlefield || []) {
        if (!/\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'pt', power: effect.power, toughness: effect.toughness, expires: `turn-start:${controllerId}` }];
        n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} get ${effect.power >= 0 ? '+' : ''}${effect.power}/${effect.toughness >= 0 ? '+' : ''}${effect.toughness} until ${controller?.displayName || 'your'}'s next turn.`);
      return true;
    }
    default: return false;
  }
}
