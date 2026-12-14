// Phase 14 batch 14 (B): small readers for single wordings the long-tail audit still left by hand.
//   - "Each opponent sacrifices a creature or enchantment of their choice." (Mire in Misery, Braids, Cabal Minion): the ordinary
//     sacrifice with a wider type list.
//   - "Each player who controls an artifact or enchantment creates a 2/2 green Bear creature token." (Fade from History),
//     "Each player who controls a creature with power 4 or greater draws a card." (Shatter the Sky), "Each player who controls a
//     permanent named SELF draws a card." (Bonder's Ornament): b124B-each-controller.
//   - "untap up to six lands" (Time Spiral, Pore Over the Pages): b124B-untap-lands.
//   - "each player loses a third of their life, rounded up" (Dire Fleet Ravager), "each opponent loses half their life" (Betor):
//     b124B-life-fraction, worked out per player.
//   - "Target player shuffles." (Lantern of Insight): the same as "shuffles their library".
//   - A comma list of independent instructions ("each opponent discards a card, you draw a card, and you gain 2 life"): every part
//     must read on its own and none may need what another produced.
import { applyEffects, numberFromText, cardMatchesFilter, setTapped, definitionFor, locateCardInGame } from './effects.js';
import { excessB114 } from './effects-b114.js';
import { parseSetB120B } from './effects-b120B.js';

export const QUICK_B124B = /^(?:(?=.*\beach of your opponents\b)|(?:destroy|exile) each |.+? deals? \w+ damage to you for each |(?:destroy|exile) (?:up to )?(?:five|six|seven|eight|nine|ten) target |have (?:each opponent|target opponent|that player|each player) (?:lose|gain) |(?:until end of turn, )?(?:target creature you control|that creature|this creature) has base power and toughness \d+\/\d+ and gains |return target creature card from your graveyard to the battlefield with \w+ additional |if .+?, (?:each opponent|each player|you|this creature) also |(?:each (?:opponent|player)|that player|target (?:player|opponent)) sacrifices an? [a-z, ]+ of their choice|each player who controls |(?:you )?untap up to \w+ lands?|each (?:player|opponent) loses (?:half|a third)(?: of)? their life|target player shuffles\.?$|(?:artifacts and creatures|creatures|lands|artifacts) target (?:player|opponent) controls don'?t untap|create a number of (?:tapped )?.+ equal to the amount of excess|create .+ that'?s all colors|create .+ for each poison counter|(?:then )?(?:you )?(?:draw|investigate|create|put)\b.* for each (?:opponent|player) |[A-Za-z][^.]*?, (?:and |then )?(?:you |each opponent |each player |target |draw |gain |lose |untap |discard |create |scry |mill |surveil |put )[^.]*\.?$)/i;

let guard = false;
/** True while this module compiles a clause with its own readers switched off (effects.js keeps those results apart in its compile cache). */
export const guardOnB124B = () => guard;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const cnt = w => /^\d+$/.test(w) ? Number(w) : numberFromText(String(w).toLowerCase().replace(/^an?$/, 'one'));
const TYPES = 'artifact|creature|enchantment|land|planeswalker|battle';

/** Compile `c` with every other reader; null when this module's own hook should not run (no recursion). */
const readOnly = (compile, text, sourceName) => { const was = guard; guard = true; try { return compile(text, { sourceName }); } finally { guard = was; } };

export function compileB124B(c, reqCount = 0, sourceName = 'This card', compile) {
  if (guard) return null;
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // the rewrites below (and the comma list) are for wordings the other readers leave by hand: a clause they already read keeps its old reading
  // (their answer is asked once, lazily; it is a nested compile, so it can only ever say "yes" more often than the top level: that leaves a card by hand, never misreads one)
  let othersAnswer = null;
  const others = () => (othersAnswer ??= readOnly(compile, c, sourceName).supported);
  // ---- sacrifice with a list of types: "a creature or enchantment", "an artifact, creature, or land" ----
  if ((m = t.match(new RegExp(`^(each opponent|each player|that player|target player|target opponent) sacrifices an? ((?:${TYPES})(?:(?:, | or |, or )(?:${TYPES}))+) of their choice$`, 'i')))) {
    const types = m[2].toLowerCase().split(/, or |, | or /);
    if (new Set(types).size !== types.length) return null;
    const r = compile(`${cap(m[1])} sacrifices a creature of their choice.`, { sourceName });
    const e = r.supported && !r.unsupported.length && r.effects.length === 1 && r.effects[0];
    if (!e || e.kind !== 'sacrifice-many' || e.filter !== 'creature') return null;
    const filter = types.join(' or ');
    return { effects: [{ ...e, filter }], requirements: r.requirements.map(q => (q.bind === e.bind && q.filter ? { ...q, filter, label: `Choose ${/^[aeiou]/.test(filter) ? 'an' : 'a'} ${filter} to sacrifice` } : q)) };   // batch 14 review: the label names every type
  }
  // ---- "Each player who controls <something> <draws N cards | creates a token | gains/loses N life>" ----
  if ((m = t.match(/^each player who controls (an? .+?) (draws? .+|creates? .+|gains? \w+ life|loses? \w+ life)$/i))) {
    const desc = m[1].replace(/^an?\s+/i, '');
    let spec = null;
    const named = desc.match(/^(?:permanent|artifact|creature|land|enchantment) named (.+)$/i);
    if (named) { const nm = named[1].trim(); if (nm === 'SELF' || nm.toLowerCase() === String(sourceName).toLowerCase()) spec = { named: String(sourceName) }; }
    else { const set = parseSetB120B(`${desc} you control`); if (set && !set.other && set.scope === 'you') spec = { filter: set.filter }; }
    if (!spec) return null;
    const imp = m[2].replace(/^(draw|create|gain|lose)s\b/i, '$1');
    const youForm = compile(`You ${imp.charAt(0).toLowerCase()}${imp.slice(1)}.`, { sourceName });
    if (!youForm.supported || youForm.unsupported.length || youForm.requirements.length || !youForm.effects.length) return null;
    if (youForm.effects.some(e => !['draw', 'create-token', 'life'].includes(e.kind) || (e.scope && e.scope !== 'you'))) return null;
    return { effects: [{ kind: 'b124B-each-controller', ...spec, effects: youForm.effects }], requirements: [] };
  }
  // ---- "You untap up to six lands." (Time Spiral). batch 14 review: a plain "Untap up to N lands" keeps the older reading, where the
  // player picks which lands (Peregrine Drake, Frantic Search); inside a comma list the untap is read this way (Pore Over the Pages). ----
  if ((m = t.match(/^you untap up to (\w+) lands$/i)) && cnt(m[1]) != null) return { effects: [{ kind: 'b124B-untap-lands', amount: cnt(m[1]) }], requirements: [] };
  // ---- "each player loses a third of their life, rounded up" / "each opponent loses half their life, rounded down" ----
  if ((m = t.match(/^each (player|opponent) loses (half|a third) of their life, rounded (up|down)$/i)) || (m = t.match(/^each (player|opponent) loses (half) their life, rounded (up|down)$/i)))
    return { effects: [{ kind: 'b124B-life-fraction', scope: m[1].toLowerCase() === 'player' ? 'each-player' : 'each-opponent', denom: /half/i.test(m[2]) ? 2 : 3, up: /up/i.test(m[3]) }], requirements: [] };
  // ---- "Target player shuffles." ----
  if (/^target player shuffles$/i.test(t)) { const r = compile('Target player shuffles their library.', { sourceName }); return r.supported ? { effects: r.effects, requirements: r.requirements } : null; }
  // ---- "<instruction> for each opponent who lost life this turn" (Teysa, Wojek Investigator, Smuggler's Share): the instruction runs once per opponent that fits ----
  {
    const segs = t.split(/,\s+then\s+/i);
    const fe = segs.map(sg => sg.match(/^((?:then )?(?:you )?(?:draw|investigate|create|put)\b.*?)(?: once)? for each (opponent|player) (who (?:lost life this turn|was dealt damage this turn|dealt damage this turn|has more cards in (?:their )?hand than you|has one or fewer cards in hand|drew two or more cards this turn|had two or more lands enter the battlefield under their control this turn)|you attacked(?: this turn)?)$/i));
    if (fe.every(Boolean)) {
      const out = [];
      for (const x of fe) {
        const r = compile(`${cap(x[1].replace(/^then /i, '').replace(/^you /i, ''))}.`, { sourceName });
        if (!r.supported || r.unsupported.length || r.requirements.length || !r.effects.length || r.effects.some(e => !['draw', 'create-token', 'investigate', 'counter'].includes(e.kind) || e.amount === 'X' || (e.amount != null && typeof e.amount === 'object'))) return null;
        const cond = x[3].toLowerCase().replace(/ this turn$/, '').replace(/^who /, '');
        out.push({ kind: 'b124B-each-count', who: x[2].toLowerCase(), cond, effects: r.effects });
      }
      return { effects: out, requirements: [] };
    }
  }
  // "create a 1/1 Insect token with infect for each poison counter your opponents have" (Phyrexian Swarmlord)
  if ((m = t.match(/^(create .+?) for each poison counter your opponents have$/i))) {
    const r = compile(`${cap(m[1])}.`, { sourceName });
    if (!r.supported || r.unsupported.length || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 1) return null;
    return { effects: [{ kind: 'b124B-each-count', who: 'poison', cond: 'poison', effects: r.effects }], requirements: [] };
  }
  // "Create a number of tapped Treasure tokens equal to the amount of excess damage dealt to that creature this way" (Hell to Pay, Goblin Negotiation)
  if ((m = t.match(/^create a number of (tapped )?(.+? tokens?) equal to the amount of excess damage dealt (?:to that creature )?this way$/i))) {
    const one = m[2].replace(/\btokens\b/i, 'token');
    const r = compile(`Create a ${one}.`, { sourceName });
    const e = r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 1 && r.effects[0];
    if (!e || e.kind !== 'create-token' || e.amount !== 1) return null;
    return { effects: [{ ...e, amount: { kind: 'b114-excess' }, ...(m[1] ? { tapped: true } : {}) }], requirements: [] };
  }
  // "create a 2/2 Elemental creature token that's all colors" (The Wandering Minstrel)
  if ((m = t.match(/^(create .+? token) that'?s all colors$/i))) {
    const r = compile(`${cap(m[1])}.`, { sourceName });
    const e = r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 1 && r.effects[0];
    if (!e || e.kind !== 'create-token' || (e.colors || []).length) return null;
    return { effects: [{ ...e, colors: ['W', 'U', 'B', 'R', 'G'] }], requirements: [] };
  }
  // "artifacts and creatures target opponent controls don't untap during that player's next untap step" (Icebreaker Kraken), "Lands target player controls don't untap during their next untap step" (Mana Vapors)
  if ((m = t.match(/^(artifacts and creatures|creatures|lands|artifacts) target (player|opponent) controls don'?t untap during (?:that player'?s|their) next untap step$/i))) {
    const f = { 'artifacts and creatures': ['artifact', 'creature'], creatures: ['creature'], lands: ['land'], artifacts: ['artifact'] }[m[1].toLowerCase()];
    return { effects: [{ kind: 'b122A-each', action: 'skip-untap', filters: f, playerBind: `player${reqCount}` }], requirements: [{ kind: 'player', bind: `player${reqCount}`, scope: m[2].toLowerCase(), label: `target ${m[2].toLowerCase()}` }] };
  }
  // ---- "Until end of turn, that creature has base power and toughness 4/4 and gains flying." (Taranika, Eidolon of Astral Winds, Water Wings, Creeperhulk, Dragonblood Twins) ----
  if ((m = t.match(/^(?:until end of turn, )?(target creature you control|that creature|this creature) has base power and toughness (\d+)\/(\d+) and gains ((?:flying|hexproof|trample|indestructible|haste|vigilance|lifelink|deathtouch|first strike|menace|reach)(?:(?:, | and |, and )(?:flying|hexproof|trample|indestructible|haste|vigilance|lifelink|deathtouch|first strike|menace|reach))*)(?: until end of turn)?$/i))) {
    const a = compile(`${cap(m[1])} has base power and toughness ${m[2]}/${m[3]} until end of turn.`, { sourceName });
    const b = compile(`${cap(m[1])} gains ${m[4]} until end of turn.`, { sourceName });
    // "that creature" is read as thatCard by one reader and eventCard by the other: both are the same creature, resolved the same way afterwards
    const pron = /^that creature$/i.test(m[1]);
    const ok = a.supported && b.supported && !a.unsupported.length && !b.unsupported.length && a.effects.length === 1 && a.effects[0].kind === 'animate' && a.effects[0].power != null
      && b.effects.length >= 1 && b.effects.every(e => e.kind === 'grant-keyword' && (e.bind === a.effects[0].bind || (pron && e.bind === 'eventCard'))) && JSON.stringify(a.requirements) === JSON.stringify(b.requirements);
    if (!ok) return null;
    return { effects: [...a.effects, ...b.effects.map(e => ({ ...e, bind: a.effects[0].bind }))], requirements: a.requirements };
  }
  // ---- "Return target creature card from your graveyard to the battlefield with two additional +1/+1 counters on it." (Evil Reawakened, Rakdos Joins Up): a card in a graveyard has no counters, so "additional" is all of them ----
  if ((m = t.match(/^(return target creature card from your graveyard to the battlefield) with (two|three|four|five|\d+) additional (\+1\/\+1|-1\/-1) counters on it$/i)) && cnt(m[2]) > 1) {
    const r = compile(`${cap(m[1])} with a ${m[3]} counter on it.`, { sourceName });
    const k = r.supported && !r.unsupported.length && r.effects.length === 2 && r.effects[0].kind === 'return-from-graveyard' && r.effects[1].kind === 'counter' && r.effects[1].amount === 1;
    return k ? { effects: [r.effects[0], { ...r.effects[1], amount: cnt(m[2]) }], requirements: r.requirements } : null;
  }
  // ---- "If you control a Liliana planeswalker, each opponent also discards a card." (Liliana's Triumph): "also" only says this is on top of the sentence before ----
  if ((m = t.match(/^if (.+?), (each opponent|each player|you|this creature) also (\w+ .+)$/i)) && !/\b(?:instead|it|that|those|them)\b/i.test(m[3]) && !others()) {
    const r = compile(`If ${m[1]}, ${m[2]} ${m[3]}.`, { sourceName });
    return r.supported && !r.unsupported.length ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // ---- "This creature deals 2 damage to you for each Treasure you control." (Black Market Tycoon): the "each opponent" reading with the damage turned on its controller ----
  if ((m = t.match(/^(.+? deals? (?:one|two|three|four|five|\d+) damage) to you( for each .+)$/i)) && !/\b(?:that|those|it|its)\b/i.test(m[2]) && !others()) {
    const r = compile(`${m[1]} to each opponent${m[2]}.`, { sourceName });
    const e = r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 2 && r.effects[0].kind === 'set-x' && r.effects[1].kind === 'damage-each' && r.effects[1].players === 'opponents' && !r.effects[1].creatures && r.effects[1].amount === 'X';
    return e ? { effects: [r.effects[0], { kind: 'damage', amount: 'X', toController: true, sourceName: r.effects[1].sourceName }], requirements: [] } : null;
  }
  // ---- "Destroy six target creatures." (Hex) / "Destroy up to six target nonland permanents" (Lord Windgrace): the counts the older readers stop short of ----
  if ((m = t.match(/^(destroy|exile) (up to )?(five|six|seven|eight|nine|ten) target (creatures|artifacts|enchantments|lands|permanents|nonland permanents)$/i))) {
    const n = cnt(m[3]), r = compile(`${cap(m[1])} ${m[2] ? 'up to ' : ''}${m[2] ? 'four' : 'two'} target ${m[4]}.`, { sourceName });
    const q = r.requirements.length === 1 && r.requirements[0], e = r.effects.length === 1 && r.effects[0];
    if (!r.supported || r.unsupported.length || !q || q.kind !== 'multi-target' || !e || !/^(?:destroy|exile)-many$/.test(e.kind) || q.max !== (m[2] ? 4 : 2) || q.min !== (m[2] ? 0 : 2)) return null;
    return { effects: r.effects, requirements: [{ ...q, max: n, min: m[2] ? 0 : n, label: `Choose ${m[2] ? 'up to ' : ''}${m[3].toLowerCase()} ${m[4].toLowerCase()}` }] };
  }
  // ---- "have each opponent lose 1 life" (Faerie Tauntings; the "you may" is taken off by the caller) ----
  if ((m = t.match(/^have (each opponent|target opponent|that player|each player) (lose|gain) (\w+) life$/i)) && !others()) {
    const r = compile(`${cap(m[1])} ${m[2].toLowerCase() === 'lose' ? 'loses' : 'gains'} ${m[3]} life.`, { sourceName });
    return r.supported && !r.unsupported.length ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // ---- "Destroy each creature your opponents control with a prey counter on it." (Tetzimoc, Eye of Doom): "each" and "all" say the same ----
  if ((m = t.match(/^(destroy|exile) each (.+)$/i)) && !/\b(?:that|those|its|target|other)\b/i.test(m[2]) && !others()) {
    const r = compile(`${cap(m[1])} all ${m[2]}.`, { sourceName });
    return r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 1 && r.effects[0].kind === 'zone-each' ? { effects: r.effects, requirements: [] } : null;
  }
  // ---- "each of your opponents" is "each opponent" (Everything Pizza, Lyzolda, the Blood Witch) ----
  if (/\beach of your opponents\b(?!['’])/i.test(t) && !/protection|\bwho\b/i.test(t) && !others()) {
    const r = compile(`${t.replace(/\beach of your opponents\b/gi, m => (m[0] === 'E' ? 'Each opponent' : 'each opponent'))}.`, { sourceName });
    return r.supported && !r.unsupported.length ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // ---- a comma list of independent instructions ----
  if (t.includes(', ') && !/["“(]/.test(t)) {
    const parts = t.split(/,\s+(?:and\s+|then\s+)?/i).map(s => s.trim()).filter(Boolean);
    if (parts.length < 2 || parts.length > 4) return null;
    if (parts.some(p => /\b(?:may|if|unless|instead|for each|where|that|those|them|they|its|their|it|until|equal|again|also|rest|other|repeat|each time|whenever|when|choose|then)\b/i.test(p.replace(/\beach (?:opponent|player) /i, '').replace(/\bthat player\b/i, '')) && !/^(?:that player|each opponent|each player) /i.test(p) )) return null;
    if (parts.some(p => /\btarget\b/i.test(p))) return null;
    // "You may draw a card, and you gain 2 life." reaches this reader with "you may" already taken off the front: an imperative start followed by a part with its own subject is that case (which part is optional?), so it stays by hand
    if (!/^(?:you|each|that|they|target)\b/i.test(parts[0]) && parts.slice(1).some(p => /^(?:you|each|that|they|target)\b/i.test(p))) return null;
    if (others()) return null;   // another reader already has the whole clause
    const effects = [], requirements = [], binds = new Set();
    for (const p of parts) {
      const r = compile(/^untap up to \w+ lands$/i.test(p) ? `You ${p}.` : `${cap(p)}.`, { sourceName });
      if (!r.supported || r.unsupported.length || !r.effects.length) return null;
      for (const q of r.requirements) { if (binds.has(q.bind)) return null; binds.add(q.bind); }
      // a choice is made before anything resolves: after an instruction that changes cards (mill, create, sacrifice …) a later choice
      // could not see what it made ("Mill three cards, then return a creature card from your graveyard"); only a discard after a draw is
      // known to the requirement (plusDraw)
      if (effects.length && r.requirements.some(q => q.kind !== 'discard-cards') && effects.some(e => !['life', 'scry', 'b124B-untap-lands'].includes(e.kind))) return null;
      if (effects.length && r.requirements.some(q => q.kind === 'discard-cards') && effects.some(e => !['life', 'scry', 'draw', 'b124B-untap-lands'].includes(e.kind))) return null;
      effects.push(...r.effects); requirements.push(...r.requirements);
    }
    if (effects.some(e => e.kind === 'condition' || e.kind === 'may-pay' || e.kind === 'if-you-do' || e.kind === 'set-x')) return null;
    return { effects, requirements };
  }
  return null;
}

const order = (game, fromId) => {
  const ps = (game.players || []).filter(p => !p.eliminated), at = Math.max(0, ps.findIndex(p => p.playerId === fromId));
  return [...ps.slice(at), ...ps.slice(0, at)];
};

export function applyB124B(game, controllerId, effect, bindings, notes) {
  switch (effect.kind) {
    case 'b124B-each-controller': {
      const who = order(game, game.activePlayerId || controllerId).filter(p => (p.deck?.battlefield || []).some(c => (c.controllerId || p.playerId) === p.playerId && (effect.named
        ? String(game.cardDefinitions?.[c.definitionId]?.name || c.name || '').split(' // ')[0] === effect.named
        : cardMatchesFilter(game, c, effect.filter))));
      // players are chosen first (everyone who controls one now), then each acts
      for (const p of who) notes.push(...applyEffects(game, p.playerId, effect.effects, { ...bindings, sourceId: bindings.sourceId }));
      return true;
    }
    case 'b124B-untap-lands': {
      const mine = (game.players.find(p => p.playerId === controllerId)?.deck?.battlefield || []).filter(c => c.tapped && cardMatchesFilter(game, c, 'land'));
      let n = 0;
      for (const c of mine) { if (n >= effect.amount) break; if (setTapped(c, false)) { n++; (bindings.__untappedNow = bindings.__untappedNow || []).push(c.instanceId); } }
      notes.push(`${n} land${n === 1 ? '' : 's'} untap.`);
      return true;
    }
    case 'b124B-life-fraction': {
      const pls = effect.scope === 'each-opponent' ? order(game, controllerId).filter(p => p.playerId !== controllerId) : order(game, game.activePlayerId || controllerId);
      for (const p of pls) {
        const life = Math.max(0, Number(p.life || 0)), n = effect.up ? Math.ceil(life / effect.denom) : Math.floor(life / effect.denom);
        if (n > 0) notes.push(...applyEffects(game, controllerId, [{ kind: 'life', scope: 'you', playerId: p.playerId, amount: n, deltaSign: -1 }], bindings));
      }
      return true;
    }
    case 'b124B-each-count': {
      const n = countB124B(game, controllerId, effect);
      for (let i = 0; i < n; i++) notes.push(...applyEffects(game, controllerId, effect.effects, bindings));
      if (!n) notes.push('No one counts, so nothing happens.');
      return true;
    }
    case 'b124B-life-per-color': {
      const hit = locateCardInGame(game, bindings[effect.bind]) || (bindings.__b124Bcard ? { card: bindings.__b124Bcard } : null);
      const d = hit ? definitionFor(game, hit.card) : null;
      const n = (d?.colors || []).length;
      if (n > 0) notes.push(...applyEffects(game, controllerId, [{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }], bindings));
      return true;
    }
    default: return false;
  }
}

/** How many opponents (or players) fit the condition of "for each opponent who …" now. */
function countB124B(game, controllerId, effect) {
  const alive = (game.players || []).filter(p => !p.eliminated);
  if (effect.cond === 'poison') return alive.filter(p => p.playerId !== controllerId).reduce((a, p) => a + Math.max(0, Number(p.poison || 0)), 0);
  const T = game.b114Tally?.turn === Number(game.turnNumber || 0) ? game.b114Tally : {};
  const pool = effect.who === 'player' ? alive : alive.filter(p => p.playerId !== controllerId);
  const me = alive.find(p => p.playerId === controllerId);
  const hand = p => (p.deck?.hand || []).length;
  return pool.filter(p => {
    switch (effect.cond) {
      case 'lost life': return Number(T.lifeLost?.[p.playerId] || 0) > 0;
      case 'was dealt damage': case 'dealt damage': return Number(T.dealtTo?.[p.playerId] || 0) > 0;
      case 'has more cards in hand than you': case 'has more cards in their hand than you': return !!me && hand(p) > hand(me);
      case 'has one or fewer cards in hand': return hand(p) <= 1;
      case 'drew two or more cards': return Number(T.draws?.[p.playerId] || 0) >= 2;
      case 'had two or more lands enter the battlefield under their control': return (game.turnTally?.turn === Number(game.turnNumber || 0) ? game.turnTally.entered || [] : []).filter(e => e.controllerId === p.playerId && /\bLand\b/.test(e.typeLine || '')).length >= 2;
      case 'you attacked': return (game.turnTally?.turn === Number(game.turnNumber || 0) ? (game.turnTally.attacked?.[controllerId] || []) : []).includes(p.playerId);
      default: return false;
    }
  }).length;
}

/** Two sentences that are one instruction (hooked from the clause loop in effects.js): Sleep ("Tap all creatures target player controls. Those creatures don't untap …"),
 *  Breathe Your Last ("Destroy target creature or planeswalker. You gain 1 life for each of its colors."). Returns { part, consumed } or null. */
export function compileSeqB124B(clauses, i, parts = [], sourceName = 'This card') {
  const a = String(clauses[i] || '').trim(), b = String(clauses[i + 1] || '').trim();
  let m;
  if ((m = a.match(/^tap all (creatures|lands|artifacts) target (player|opponent) controls\.?$/i)) && /^(?:those (?:creatures|lands|artifacts)|they) don'?t untap during that player'?s next untap step\.?$/i.test(b)) {
    const f = { creatures: 'creature', lands: 'land', artifacts: 'artifact' }[m[1].toLowerCase()], bind = 'player0';
    return { part: { effects: [{ kind: 'b122A-each', action: 'tap', filters: [f], playerBind: bind }, { kind: 'b122A-each', action: 'skip-untap', filters: [f], playerBind: bind }], requirements: [{ kind: 'player', bind, scope: m[2].toLowerCase(), label: `target ${m[2].toLowerCase()}` }], unsupported: [] }, consumed: 2 };
  }
  if (/^you gain 1 life for each of its colors\.?$/i.test(a) && parts.length) {
    const prev = parts[parts.length - 1], d = (prev.effects || []).filter(e => e.kind === 'destroy' && e.bind);
    if (d.length === 1 && (prev.effects || []).length === 1 && !(prev.unsupported || []).length) return { part: { effects: [{ kind: 'b124B-life-per-color', bind: d[0].bind }], requirements: [], unsupported: [] }, consumed: 1 };
  }
  return null;
}
