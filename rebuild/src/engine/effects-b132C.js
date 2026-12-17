// Phase 14 batch 22 (agent C): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Create Ragavan, a legendary 2/1 … token. Ragavan enters tapped and attacking. Exile that token at end of combat." (Kari Zev):
//    the second sentence is folded into the first ("… token that's tapped and attacking").
//  - "Add X mana of any one color, where X is the number of Shrines you control." (Sanctum of Fruitful Harvest): read as "one mana of any color for each …".
//  - "Look at the top twenty cards of your library, put any number of land cards from among them onto the battlefield tapped, then shuffle." (Through the Forest Gate)
//  - "Until end of turn, target creature you control becomes a green Wurm with base power and toughness 6/4." and its overloaded "each" form (Scale Up)
//  - "Draw X cards. Then you may put a permanent card with mana value X or less from your hand onto the battlefield tapped." (Mind into Matter)
//  - "Target creature gets +3/-3 and loses all creature types until end of turn." (Nameless Inversion)
//  - "This creature deals damage equal to 2 plus the sacrificed permanent's mana value to any target." (Broadside Bombardiers)
//  - "Until end of turn, up to one target creature gets +2/+2 for each Treasure you control." (Gold Rush)
//  - "Each player returns all black and all red creature cards from their graveyard to the battlefield." (Balthor the Defiled)
//  - "If your life total is less than your starting life total, it becomes equal to your starting life total." (Resolute Archangel)
//  - "It deals damage to the player or planeswalker it's attacking equal to the number of artifacts you control." (Fathom Fleet Swordjack)
//  - "Draw a card and reveal it. The creature gets +X/+X until end of turn and you lose X life, where X is that card's mana value." (Pact Weapon)
//  - "Roll a six-sided die. That creature gets +X/+0 …, where X is the result. Then if it has the greatest power … draw a card." (Strength-Testing Hammer)
//  - "put a Dragon creature card from your hand onto the battlefield tapped and attacking" (Minion of the Mighty; its pack-tactics condition already reads).
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { numberFromText } from './effects.js';
import { normalizeSelfB113 } from './effects-b113.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
const TYPES132 = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

export const QUICK_B132C = /^it deals damage to the player or planeswalker it's attacking equal to the number of .+$|^if your life total is less than your starting life total, it becomes equal to your starting life total\.?$|^target creature gets [+-]\d+\/[+-]\d+ and loses all creature types until end of turn\.?$|^each player returns all (?:white|blue|black|red|green)(?: and all (?:white|blue|black|red|green))* creature cards from their graveyard to the battlefield\.?$|^(?:until end of turn, )?(?:up to one )?target creature gets \+[2-9]\/\+[2-9] for each .+$|^(?:this creature|[A-Z][\w' ,-]*?) deals damage equal to (?:\w+) plus the sacrificed (?:creature|permanent|artifact)'?s mana value to any target\.?$|^(?:until end of turn, )?target creature you control becomes an? (?:white|blue|black|red|green) [A-Z][a-z]+ with base power and toughness \d+\/\d+\.?$|(?:until end of turn, )?each creature you control becomes an? (?:white|blue|black|red|green) [A-Z][a-z]+ with base power and toughness \d+\/\d+\.?$|(?:you may )?put an? [A-Za-z]+ creature card from your hand onto the battlefield tapped and attacking\.?$/i;

/** One sentence. */
export function compileB132C(c, compileFn, sourceName = 'This card') {
  const t = clean(c);
  let m;
  // Minion of the Mighty: the creature enters attacking the same player or planeswalker the attacking creature does (as Kaalia's).
  if ((m = t.match(/^(?:you may )?put an? ([A-Za-z]+) creature card from your hand onto the battlefield tapped and attacking$/i)) && TYPES132.has(m[1].toLowerCase()))
    return { effects: [{ kind: 'b130C-hand-attack', bind: 'handCard0' }], requirements: [{ kind: 'hand-card', bind: 'handCard0', filter: '', fitsWords: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} creature`, label: `${m[1]} creature card to put onto the battlefield tapped and attacking` }] };
  // Broadside Bombardiers: "2 plus the sacrificed permanent's mana value" (the sacrifice cost remembers it as sacrificedManaValue).
  if (compileFn && (m = normalizeSelfB113(t).match(/^(?:this (?:creature|permanent)|SELF) deals damage equal to (\w+) plus the sacrificed (?:creature|permanent|artifact)'?s mana value to any target$/i)) && numberFromText(m[1]) != null) {
    const r = compileFn("This creature deals damage equal to the sacrificed creature's mana value to any target.", { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'damage' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'b132C-x-plus', plus: numberFromText(m[1]) }, r.effects[1]], requirements: r.requirements };
  }
  // Gold Rush: "+2/+2 for each Treasure you control": the +1/+1 reading with its count multiplied.
  if (compileFn && (m = t.match(/^(?:until end of turn, )?(up to one )?target creature gets \+([2-9])\/\+([2-9]) for each (.+)$/i)) && m[2] === m[3]) {
    const r = compileFn(`${m[1] ? 'Up to one target' : 'Target'} creature gets +1/+1 until end of turn for each ${m[4]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'pump' || r.effects[1].power !== '+X' || r.effects[1].toughness !== '+X' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'b132C-x-times', times: Number(m[2]) }, r.effects[1]], requirements: r.requirements };
  }
  // Balthor the Defiled: every player's own graveyard; a card of either colour comes back (creature cards only, so no Auras).
  if ((m = t.match(/^each player returns all ((?:white|blue|black|red|green)(?: and all (?:white|blue|black|red|green))*) creature cards from their graveyard to the battlefield$/i)))
    return { effects: [{ kind: 'b132C-each-return', colors: m[1].toLowerCase().split(/ and all /).map(w => ({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' })[w]) }], requirements: [] };
  // Nameless Inversion: the pump is the ordinary reading; the creature types are taken off the same target.
  if (compileFn && (m = t.match(/^(target creature gets [+-]\d+\/[+-]\d+) and loses all creature types until end of turn\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)} until end of turn.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [r.effects[0], { kind: 'b132C-lose-types', bind: r.effects[0].bind }], requirements: r.requirements };
  }
  // Resolute Archangel: the condition is the ordinary "less than your starting life total"; the new total is the starting life total.
  if (compileFn && /^if your life total is less than your starting life total, it becomes equal to your starting life total$/i.test(t)) {
    const r = compileFn('If your life total is less than your starting life total, draw a card.', { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'draw') return null;
    return { effects: [r.effects[0], { kind: 'b132C-start-life' }], requirements: [] };
  }
  // Fathom Fleet Swordjack: the ordinary "deals N damage to the player or planeswalker it's attacking" with a counted N.
  if (compileFn && (m = t.match(/^it deals damage to the player or planeswalker it's attacking equal to the number of (.+)$/i))) {
    const r = compileFn(`You gain life equal to the number of ${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'life' || !r.effects[0].amount || typeof r.effects[0].amount !== 'object' || r.requirements.length) return null;
    return { effects: [{ kind: 'b114-attacked-damage', amount: r.effects[0].amount, sourceName }], requirements: [] };
  }
  // Scale Up: the older reader takes "target creature"; "you control" is put back on the target.
  if (compileFn && (m = t.match(/^(?:until end of turn, )?target creature you control becomes an? (white|blue|black|red|green) ([A-Z][a-z]+) with base power and toughness (\d+)\/(\d+)$/i)) && TYPES132.has(m[2].toLowerCase())) {
    const r = compileFn(`Until end of turn, target creature becomes a ${m[1].toLowerCase()} ${m[2]} with base power and toughness ${m[3]}/${m[4]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'animate' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: r.effects, requirements: [{ ...r.requirements[0], scope: 'target creature you control', label: 'target creature you control' }] };
  }
  // Scale Up overloaded ("each" for "target"): every creature you control, now.
  if ((m = t.match(/^(?:until end of turn, )?each creature you control becomes an? (white|blue|black|red|green) ([A-Z][a-z]+) with base power and toughness (\d+)\/(\d+)$/i)) && TYPES132.has(m[2].toLowerCase()))
    return { effects: [{ kind: 'b132C-animate-each', power: m[3], toughness: m[4], subtypes: [m[2]], colors: [({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' })[m[1].toLowerCase()]] }], requirements: [] };
  return null;
}

/** Text-level rewrites (effects.js compileEffectText). */
export function rewriteB132C(raw) {
  const s = String(raw);
  if (!/enters tapped and attacking|add X mana of any one color|look at the top (?:eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty) cards|look at the top \w+ cards? of your library, put any number/i.test(s)) return s;
  return s
    // Through the Forest Gate: the dig reader knows the number words up to ten only.
    .replace(/\b(Look at the top )(eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)( cards?)/gi, (_, a, w, b) => `${a}${11 + ['eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'].indexOf(w.toLowerCase())}${b}`)
    // Kari Zev: "create <Name>, a legendary … token. <Name> enters tapped and attacking." (the token is the one just created)
    .replace(/\b([Cc]reate ([A-Z][A-Za-z' -]+?), an? [^.]*? creature token)\.\s*\2 enters tapped and attacking\./, (_, a) => `${a} that's tapped and attacking.`)
    // Through the Forest Gate: the comma joins two sentences the dig reader reads separately.
    .replace(/\b(Look at the top \w+ cards? of your library), (put any number of [a-z ]+? cards? from among them)/i, (_, a, b) => `${a}. ${b[0].toUpperCase()}${b.slice(1)}`)
    // Sanctum of Fruitful Harvest: one colour is chosen for all of the mana.
    .replace(/\b([Aa]dd) X mana of any one color, where X is (the number of [A-Za-z ]+? you control)(?=\.|$)/, (_, a, b) => `${a} one mana of any color for each ${b.replace(/^the number of /, '')}`);
}

/** Whole text. */
export function wholeB132C(text, compileFn) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '');
  let m;
  // Pact Weapon
  if (/^draw a card and reveal it\. the creature gets \+X\/\+X until end of turn and you lose X life, where X is that card'?s mana value\.?$/i.test(s))
    return { effects: [{ kind: 'b132C-draw-reveal' }, { kind: 'pump', bind: 'thatCard', power: 'X', toughness: 'X', expires: 'cleanup' }, { kind: 'life', scope: 'you', amount: 'X', deltaSign: -1 }], requirements: [], unsupported: [], supported: true };
  // Mind into Matter: cards drawn by this very spell can be the one put onto the battlefield (the choice is made as it resolves, and is optional).
  if (/^draw X cards\. then you may put a permanent card with mana value X or less from your hand onto the battlefield tapped\.?$/i.test(s))
    return { effects: [{ kind: 'draw', scope: 'you', amount: 'X' }, { kind: 'hand-to-battlefield-any', bind: 'handCard1', tapped: true, optionalTarget: true }], requirements: [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }, { kind: 'hand-card', bind: 'handCard1', filter: '', fitsWords: 'permanent card with mana value X or less', plusDrawAmount: 'X', label: 'a permanent card with mana value X or less to put onto the battlefield tapped' }], unsupported: [], supported: true };
  // Strength-Testing Hammer
  if ((m = s.match(/^roll a six-sided die\. that creature gets \+X\/\+0 until end of turn, where X is the result\. then if it has the greatest power or is tied for greatest power among creatures on the battlefield, draw a card\.?$/i)))
    return { effects: [{ kind: 'roll-die', sides: 6 }, { kind: 'set-x', amount: { kind: 'binding', bind: 'dieResult' } }, { kind: 'pump', bind: 'thatCard', power: 'X', toughness: 0, expires: 'cleanup' }, { kind: 'b132C-greatest-draw' }], requirements: [], unsupported: [], supported: true };
  return null;
}

/** Apply. Returns true when it handled the effect. applyFx(effects) runs ordinary effects with the same bindings. */
export function applyB132C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b132C-draw-reveal': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const top = me?.deck?.remainingLibrary?.[0];
      if (!top) { notes.push('The library is empty: no card is drawn.'); bindings.X = 0; return true; }
      const mv = Math.max(0, Number(definitionFor(game, top)?.manaValue ?? definitionFor(game, top)?.cmc ?? 0));
      notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: 1 }]));
      notes.push(`${me.displayName} reveals ${definitionFor(game, top)?.name || 'a card'} (mana value ${mv}).`);
      bindings.X = mv;
      return true;
    }
    case 'b132C-greatest-draw': {
      const hit = locateCardInGame(game, bindings.thatCard || bindings.eventCard);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      const mine = Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0);
      let best = -Infinity;
      for (const p of (game.players || [])) for (const c of p.deck?.battlefield || []) { const d = definitionFor(game, c); if (/\bCreature\b/.test(String(d?.typeLine || ''))) best = Math.max(best, Number(effectivePower(c, d, game) || 0)); }
      if (mine >= best) notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: 1 }]));
      else notes.push('It does not have the greatest power: no card is drawn.');
      return true;
    }
    case 'b132C-animate-each': {
      let n = 0;
      for (const card of (game.players || []).flatMap(p => p.deck?.battlefield || [])) {
        const d = definitionFor(game, card);
        if ((card.controllerId || controllerId) !== controllerId || !/\bCreature\b/.test(String(d?.typeLine || ''))) continue;
        card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: ['Creature'], subtypes: effect.subtypes, replaceSubtypes: true, keywords: [], colors: effect.colors, power: effect.power, toughness: effect.toughness, expires: 'cleanup' }]; n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} become${n === 1 ? 's' : ''} ${effect.subtypes[0]} with base power and toughness ${effect.power}/${effect.toughness} until end of turn.`);
      return true;
    }
    case 'b132C-lose-types': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      const right = String(definitionFor(game, hit.card)?.typeLine || '').split(/\s+—\s+/)[1] || '';
      const keep = right.split(/\s+/).filter(w => w && !TYPES132.has(w.toLowerCase()));   // land types and the like stay
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: keep, replaceSubtypes: true, keywords: [], colors: null, power: null, toughness: null, expires: 'cleanup' }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} loses all creature types until end of turn.`);
      return true;
    }
    case 'b132C-x-plus': bindings.X = Math.max(0, Number(bindings.X || 0)) + effect.plus; return true;
    case 'b132C-x-times': bindings.X = Math.max(0, Number(bindings.X || 0)) * effect.times; return true;
    case 'b132C-each-return': {
      for (const p of (game.players || []).filter(q => !q.eliminated)) {
        const ids = (p.deck?.graveyard || []).filter(c => { const d = definitionFor(game, c); return /\bCreature\b/.test(String(d?.typeLine || '')) && (d?.colors || []).some(x => effect.colors.includes(x)); }).map(c => c.instanceId);
        for (const id of ids) moveCard(game, id, 'battlefield', { controllerId: p.playerId, onEvent: emit });
        notes.push(`${p.displayName} returns ${ids.length} creature card${ids.length === 1 ? '' : 's'} from their graveyard to the battlefield.`);
      }
      return true;
    }
    case 'b132C-start-life': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const start = Number(game.rules?.startingLife || me?.startingLife || 40);
      notes.push(...applyFx([{ kind: 'set-life', scope: 'you', amount: start }]));
      return true;
    }
    default: return false;
  }
}
