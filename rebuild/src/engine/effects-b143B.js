// Phase 14 batch 33 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Until end of turn, X becomes a [colors] Dragon with base power and toughness 4/4, loses all abilities, and gains flying."
//    (Dragonshift, Bogardan Dragonheart, Majestic Metamorphosis)
//  - "Prevent all combat damage that would be dealt this turn by creatures without trample." (Tanglesap)
//  - "Destroy all creatures except for SELF. Those creatures can't be regenerated." (Mageta the Lion)
//  - "SELF deals N damage to that player unless they control two or more basic lands." (Furnace Punisher)
//  - "Draw a card if you had two or more creatures enter the battlefield under your control this turn." (Park Heights Pegasus)
//  - "you lose N life, you sacrifice two creatures, and target opponent draws two cards." (Lord of Tresserhorn)
//  - "Move all +1/+1 counters from all creatures onto it." (Spike Cannibal)
//  - "Creatures that are green and/or white get an additional -2/-2 until end of turn." (Glistening Deluge)
//  - "Counter target spell if it shares a color with a creature you control." (Jaded Response)
//  - "Return SELF to its owner's hand unless you remove two oil counters from it." (Magmatic Sprinter)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const KEYWORDS = ['flying', 'haste', 'vigilance', 'trample', 'lifelink', 'deathtouch', 'reach', 'menace', 'indestructible', 'first strike', 'hexproof'/* b159C: Chromium */];
const cap = w => w.charAt(0).toUpperCase() + w.slice(1);
const isSelf = (w, sourceName) => /^(?:this (?:creature|card|permanent|artifact))$/i.test(w) || (!!sourceName && (w === sourceName || w === String(sourceName).split(',')[0].trim()));
const alive = game => (game.players || []).filter(p => !p.eliminated);
const isCreature = (game, card) => /\bCreature\b/.test(String(definitionFor(game, card)?.typeLine || ''));

/** The part after "becomes a/an": "[colors] [N/N] Subtype [artifact] [creature] [with base power and toughness N/N]" + keyword tail. */
function parseBecomes(desc) {
  let s = desc.trim().replace(/\.$/, ''), m;
  const out = { colors: null, power: null, toughness: null, addTypes: [], subtype: null, keywords: [], loseAbilities: false };
  if ((m = s.match(/^((?:white|blue|black|red|green)(?: and (?:white|blue|black|red|green))?) /i))) { out.colors = m[1].toLowerCase().split(' and ').map(c => COLOR[c]); s = s.slice(m[0].length); }
  if ((m = s.match(/^(\d+)\/(\d+) /))) { out.power = m[1]; out.toughness = m[2]; s = s.slice(m[0].length); }
  if (!(m = s.match(/^([A-Z][a-z]+)( artifact)?( creature)?( with base power and toughness (\d+)\/(\d+))?(.*)$/))) return null;
  if (!CREATURE_TYPES.includes(m[1])) return null;
  out.subtype = m[1];
  if (m[2]) out.addTypes.push('Artifact');
  if (m[3]) out.addTypes.push('Creature');
  if (m[4]) { if (out.power != null) return null; out.power = m[5]; out.toughness = m[6]; }
  if (out.power == null) return null;                        // "becomes a Dragon" without a size is not this reader
  if ((out.addTypes.includes('Artifact') && !out.addTypes.includes('Creature'))) return null;
  const tail = m[7].trim();
  if (tail) {
    const toks = tail.replace(/^,\s*/, '').replace(/^and\s+/, '').split(/\s*,\s*(?:and\s+)?|\s+and\s+/).filter(Boolean);
    for (let t of toks) {
      t = t.trim().toLowerCase();
      if (t === 'loses all abilities') { out.loseAbilities = true; continue; }
      t = t.replace(/^gains?\s+/, '');
      if (KEYWORDS.includes(t)) { out.keywords.push(t.split(' ').map(cap).join(' ')); continue; }
      return null;
    }
  }
  return out;
}

export function wholeB143B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- becomes a Dragon with base power and toughness 4/4 ...
  if ((m = (s.endsWith('.') ? s : s + '.').match(/^until end of turn, (target creature you control|target artifact or creature|this creature|this permanent) becomes an? ([^.]+)\.(?: (draw a card)\.)?$/i))) {
    const d = parseBecomes(m[2]);
    if (!d) return null;
    const self = /^this /i.test(m[1]);
    const subject = m[1].toLowerCase();
    const bind = self ? 'sourceId' : 'target0';
    const effects = [{ kind: 'b143B-becomes', bind, ...d }];
    const requirements = self ? [] : [{ kind: 'target', bind, scope: subject, label: cap(subject) }];
    if (m[3]) {
      const dr = compileFn('Draw a card.', { sourceName });
      if (!ok(dr)) return null;
      effects.push(...dr.effects);
    }
    return { effects, requirements, unsupported: [], supported: true };
  }
  // --- Tanglesap
  if ((m = s.match(/^prevent all combat damage that would be dealt this turn by creatures without (trample|flying|first strike|vigilance|haste|reach|menace|deathtouch|lifelink)\.?$/i)))
    return { effects: [{ kind: 'b121A-prevent-combat', dir: 'by', noKw: cap(m[1].toLowerCase()) }], requirements: [], unsupported: [], supported: true };
  // --- Mageta the Lion
  if ((m = s.match(/^destroy all creatures except for (.+?)\. (?:those creatures|they) can'?t be regenerated\.?$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn('Destroy all other creatures. They can\'t be regenerated.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'zone-each' || !r.effects[0].notSource || !r.effects[0].noRegen) return null;
    return r;
  }
  // --- Furnace Punisher
  if ((m = s.match(/^(.+?) deals (\d+) damage to that player unless they control (two|three|four|five) or more basic lands\.?$/i)) && isSelf(m[1], sourceName)) {
    const dmg = compileFn(`This creature deals ${m[2]} damage to that player.`, { sourceName });
    if (!ok(dmg) || dmg.effects.length !== 1 || dmg.effects[0].kind !== 'damage' || dmg.effects[0].bind !== 'eventPlayer' || dmg.requirements.length) return null;
    const min = { two: 2, three: 3, four: 4, five: 5 }[m[3].toLowerCase()];
    return { effects: [{ kind: 'condition', test: 'b143B-controls-basic', min, not: true, skip: 1 }, dmg.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // --- Park Heights Pegasus
  if ((m = s.match(/^draw a card if you had (two|three) or more creatures enter the battlefield under your control this turn\.?$/i)))
    return { effects: [{ kind: 'condition', test: 'b110-amount', expr: { kind: 'b101-tally', what: 'entered', other: false, nontoken: false, subs: ['creature'] }, min: { two: 2, three: 3 }[m[1].toLowerCase()], skip: 1 }, { kind: 'draw', scope: 'you', amount: 1 }], requirements: [], unsupported: [], supported: true };
  // --- Lord of Tresserhorn: a comma list of three plain instructions
  if ((m = s.match(/^you lose (\d+) life, you sacrifice (two|three) creatures, and target opponent draws (two|three) cards\.?$/i))) {
    const r = compileFn(`You lose ${m[1]} life. Sacrifice ${m[2]} creatures. Target opponent draws ${m[3]} cards.`, { sourceName });
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'life' || r.effects[1].kind !== 'sacrifice-many' || r.effects[2].kind !== 'draw' || r.effects[2].bind !== r.requirements.find(q => q.kind === 'player')?.bind) return null;
    return r;
  }
  // --- Spike Cannibal
  if ((m = s.match(/^move all \+1\/\+1 counters from all creatures onto (it|this creature)\.?$/i)))
    return { effects: [{ kind: 'b143B-move-all-counters' }], requirements: [], unsupported: [], supported: true };
  // --- Glistening Deluge (the first sentence is the ordinary "All creatures get -1/-1")
  if ((m = s.match(/^(all creatures get -(\d+)\/-(\d+) until end of turn)\. creatures that are (white|blue|black|red|green) and\/or (white|blue|black|red|green) get an additional -(\d+)\/-(\d+) until end of turn\.?$/i))) {
    const first = compileFn(m[1] + '.', { sourceName });
    if (!ok(first) || first.effects.length !== 1 || first.requirements.length) return null;
    return { effects: [first.effects[0], { kind: 'b143B-pump-colors', colors: [COLOR[m[4].toLowerCase()], COLOR[m[5].toLowerCase()]], power: -Number(m[6]), toughness: -Number(m[7]) }], requirements: [], unsupported: [], supported: true };
  }
  // --- Jaded Response
  if (/^counter target spell if it shares a color with a creature you control\.?$/i.test(s)) {
    const c = compileFn('Counter target spell.', { sourceName });
    if (!ok(c) || c.effects.length !== 1 || c.effects[0].kind !== 'counter-spell' || c.requirements.length !== 1) return null;
    return { effects: [{ kind: 'condition', test: 'b143B-shares-color', bind: c.effects[0].bind, skip: 1 }, c.effects[0]], requirements: c.requirements, unsupported: [], supported: true };
  }
  // --- Magmatic Sprinter: the player chooses (yes = remove the counters and stay)
  if ((m = s.match(/^return (.+?) to its owner'?s hand unless you remove (two|three|one|a) (oil|time|charge|fade|age) counters? from it\.?$/i)) && isSelf(m[1], sourceName)) {
    const n = { a: 1, one: 1, two: 2, three: 3 }[m[2].toLowerCase()];
    return { effects: [{ kind: 'b143B-bounce-unless-remove', bind: 'payB143B', counter: m[3].toLowerCase(), amount: n }], requirements: [
      { kind: 'yes-no', bind: 'payB143B', label: `Remove ${n} ${m[3].toLowerCase()} counter${n === 1 ? '' : 's'} from this permanent? (If not, it returns to its owner's hand.)` }], unsupported: [], supported: true };
  }
  // --- Hellcat, Undying Vigilante: comes back as a new object that has lost every ability (for good) and has haste
  if ((m = s.match(/^return (her|him) to the battlefield under (?:her|his) owner'?s control with a \+1\/\+1 counter on (?:her|him)\. (?:she|he) loses all abilities and gains haste\.?$/i)))
    return { effects: [{ kind: 'return-self-graveyard', tapped: false }, { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }, { kind: 'b143B-lose-abilities-haste' }], requirements: [], unsupported: [], supported: true };
  // --- Clear the Land: each player's top five, the lands onto the battlefield tapped, the rest exiled
  if (/^each player reveals the top (five) cards of their library, puts all land cards revealed this way onto the battlefield tapped, and exiles the rest\.?$/i.test(s))
    return { effects: [{ kind: 'b143B-clear-the-land', n: 5 }], requirements: [], unsupported: [], supported: true };
  // --- Countryside Crusher: reveal the top card; a land goes to the graveyard and the process repeats
  if (/^reveal the top card of your library\. if it'?s a land card, put it into your graveyard and repeat this process\.?$/i.test(s))
    return { effects: [{ kind: 'b143B-reveal-lands-away' }], requirements: [], unsupported: [], supported: true };
  // --- Bottled Cloister: the ordinary hand exile (cards exiled while this resolves are "exiled with" the artifact), face down is only hidden information
  if (/^exile all cards from your hand face down\.?$/i.test(s)) { const r = compileFn('Exile all cards from your hand.', { sourceName }); return ok(r) ? r : null; }
  if (/^return all cards you own exiled with this (artifact|permanent) to your hand, then draw a card\.?$/i.test(s)) {
    const r = compileFn(`Return all cards exiled with this ${s.match(/this (artifact|permanent)/i)[1].toLowerCase()} to their owners' hands. Draw a card.`, { sourceName });
    return ok(r) && r.effects.length === 2 && r.effects[0].kind === 'linked-move' && !r.requirements.length ? r : null;
  }
  // --- Dissatisfied Customer: "Roll a six-sided die. If the result is 3 or less, you lose that much life."
  if ((m = s.match(/^(roll an? (?:four|six|eight|ten|twelve|twenty)-sided die)\. if the result is (\d+) or (less|higher|greater), you (lose|gain) that much life\.?$/i))) {
    const roll = compileFn(m[1] + '.', { sourceName });
    if (!ok(roll) || roll.effects.length !== 1 || roll.effects[0].kind !== 'roll-die' || roll.requirements.length) return null;
    return { effects: [roll.effects[0], { kind: 'condition', test: 'b143B-die-vs', n: Number(m[2]), low: /less/i.test(m[3]), skip: 1 }, { kind: 'life', scope: 'you', amount: { kind: 'binding', bind: 'dieResult' }, deltaSign: /lose/i.test(m[4]) ? -1 : 1 }], requirements: [], unsupported: [], supported: true };
  }
  // --- Induce Paranoia: the countered spell's controller mills its mana value if {B} was spent
  if ((m = s.match(/^counter target spell\. if \{([WUBRG])\} was spent to cast this spell, that spell'?s controller mills x cards, where x is (?:that|the) spell'?s mana value\.?$/i))) {
    const c = compileFn('Counter target spell.', { sourceName });
    if (!ok(c) || c.effects.length !== 1 || c.effects[0].kind !== 'counter-spell' || c.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b143B-remember-spell', bind: c.effects[0].bind }, c.effects[0], { kind: 'condition', test: 'b49-color-spent', color: m[1].toUpperCase(), skip: 1 }, { kind: 'b143B-mill-remembered' }], requirements: c.requirements, unsupported: [], supported: true };
  }
  return null;
}

export function conditionHoldsB143B(game, controllerId, effect, bindings) {
  let r;
  switch (effect.test) {
    case 'b143B-controls-basic': {   // "they control N or more basic lands": the player the event is about
      const p = alive(game).find(x => x.playerId === bindings.eventPlayer);
      const n = p ? (p.deck?.battlefield || []).filter(c => (c.controllerId || p.playerId) === p.playerId && /\bBasic\b/.test(String(definitionFor(game, c)?.typeLine || '')) && /\bLand\b/.test(String(definitionFor(game, c)?.typeLine || ''))).length : 0;
      r = n >= effect.min;
      return effect.not ? !r : r;
    }
    case 'b143B-shares-color': {     // the targeted spell shares a color with a creature its caster... no: with a creature YOU control
      const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
      const cols = definitionFor(game, obj?.card)?.colors || [];
      if (!cols.length) return false;
      const me = alive(game).find(x => x.playerId === controllerId);
      return (me?.deck?.battlefield || []).some(c => (c.controllerId || controllerId) === controllerId && isCreature(game, c) && (definitionFor(game, c)?.colors || []).some(k => cols.includes(k)));
    }
    case 'b143B-die-vs': return effect.low ? Number(bindings.dieResult) <= effect.n : Number(bindings.dieResult) >= effect.n;
    default: return undefined;
  }
}

export function applyB143B(game, controllerId, effect, bindings, notes, emit) {
  const nm = c => definitionFor(game, c)?.name || 'It';
  switch (effect.kind) {
    case 'b143B-becomes': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
      // A creature's creature types are replaced; a noncreature artifact keeps its artifact types.
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', loseAbilities: !!effect.loseAbilities, addTypes: effect.addTypes || [], subtypes: [effect.subtype, ...(effect.extraSubtypes || [])] /* b178B: Dance of the Skywise, "Dragon Illusion" */, replaceSubtypes: isCreature(game, hit.card), keywords: effect.keywords || [], colors: effect.colors ? [...effect.colors] : null, power: effect.power, toughness: effect.toughness, expires: 'cleanup' }];
      notes.push(`${nm(hit.card)} becomes a ${effect.subtype} with base power and toughness ${effect.power}/${effect.toughness} until end of turn.`);
      return true;
    }
    case 'b143B-move-all-counters': {
      const dest = locateCardInGame(game, bindings.sourceId);
      if (!dest || dest.zone !== 'battlefield') { notes.push('There is nothing to move the counters onto.'); return true; }
      let total = 0;
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) {
        if (c.instanceId === dest.card.instanceId || !isCreature(game, c)) continue;
        const have = Number(c.counters?.['+1/+1'] || 0);
        if (!have) continue;
        delete c.counters['+1/+1']; total += have;
      }
      if (total) {
        const oldValue = Number(dest.card.counters?.['+1/+1'] || 0);
        dest.card.counters = { ...(dest.card.counters || {}), '+1/+1': oldValue + total };
        emit({ type: 'counter-added', targetId: dest.card.instanceId, controllerId: dest.card.controllerId, sourceId: bindings.sourceId || null, counter: '+1/+1', amount: total, oldValue, newValue: oldValue + total });
      }
      notes.push(total ? `${total} +1/+1 counter${total === 1 ? '' : 's'} move onto ${nm(dest.card)}.` : 'No creature has a +1/+1 counter to move.');
      return true;
    }
    case 'b143B-pump-colors': {
      let n = 0;
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) {
        if (!isCreature(game, c) || !(definitionFor(game, c)?.colors || []).some(k => effect.colors.includes(k))) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'pt', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }]; n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} get the extra power/toughness change.`);
      return true;
    }
    case 'b143B-bounce-unless-remove': {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
      const have = Number(hit.card.counters?.[effect.counter] || 0);
      if (bindings[effect.bind] === true && have >= effect.amount) {
        hit.card.counters[effect.counter] = have - effect.amount;
        if (!hit.card.counters[effect.counter]) delete hit.card.counters[effect.counter];
        notes.push(`${nm(hit.card)} loses ${effect.amount} ${effect.counter} counter${effect.amount === 1 ? '' : 's'} and stays.`);
        return true;
      }
      moveCard(game, hit.card.instanceId, 'hand', { onEvent: emit });
      notes.push(`${nm(hit.card)} returns to its owner's hand.`);
      return true;
    }
    case 'b143B-remember-spell': {   // before the counter: who controls the spell and what its mana value is
      const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
      bindings.spellControllerB143B = obj?.controllerId || null;
      bindings.spellValueB143B = Number(definitionFor(game, obj?.card)?.manaValue ?? definitionFor(game, obj?.card)?.cmc ?? 0);
      return true;
    }
    case 'b143B-mill-remembered': {
      const p = alive(game).find(x => x.playerId === bindings.spellControllerB143B), n = Number(bindings.spellValueB143B || 0);
      if (!p || n <= 0) { notes.push('Nothing is milled.'); return true; }
      let moved = 0;
      for (let i = 0; i < n; i++) {   // the same steps as the ordinary mill
        const c = p.deck.remainingLibrary.shift();
        if (!c) break;
        c.zone = 'graveyard'; p.deck.graveyard.push(c); moved++;
        emit({ type: 'mill', playerId: p.playerId, sourceId: c.instanceId, definitionId: c.definitionId, amount: 1 });
      }
      notes.push(`${p.displayName || 'That player'} mills ${moved} card${moved === 1 ? '' : 's'}.`);
      return true;
    }
    case 'b143B-lose-abilities-haste': {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'battlefield') { notes.push('It did not come back to the battlefield.'); return true; }
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', loseAbilities: true, addTypes: [], subtypes: [], keywords: ['Haste'], colors: null }];
      notes.push(`${nm(hit.card)} loses all abilities and gains haste.`);
      return true;
    }
    case 'b143B-clear-the-land': {
      const order = alive(game);
      const i0 = Math.max(0, order.findIndex(p => p.playerId === controllerId));
      for (const p of [...order.slice(i0), ...order.slice(0, i0)]) {   // starting with you, in turn order
        const top = (p.deck?.remainingLibrary || []).slice(0, effect.n);
        let lands = 0, exiled = 0;
        for (const c of top) {
          if (/\bLand\b/.test(String(definitionFor(game, c)?.typeLine || ''))) { moveCard(game, c.instanceId, 'battlefield', { controllerId: p.playerId, tapped: true, onEvent: emit }); lands++; }
        }
        for (const c of top) if (locateCardInGame(game, c.instanceId)?.zone === 'remainingLibrary') { moveCard(game, c.instanceId, 'exile', { onEvent: emit }); exiled++; }
        notes.push(`${p.displayName || 'A player'} puts ${lands} land${lands === 1 ? '' : 's'} onto the battlefield tapped and exiles ${exiled} other card${exiled === 1 ? '' : 's'}.`);
      }
      return true;
    }
    case 'b143B-reveal-lands-away': {
      const me = alive(game).find(p => p.playerId === controllerId);
      let n = 0;
      while (me && me.deck.remainingLibrary.length) {
        const top = me.deck.remainingLibrary[0];
        if (!/\bLand\b/.test(String(definitionFor(game, top)?.typeLine || ''))) { notes.push(`${definitionFor(game, top)?.name || 'The top card'} is revealed and stays on top.`); break; }
        moveCard(game, top.instanceId, 'graveyard', { onEvent: emit }); n++;
      }
      if (n) notes.push(`${n} land card${n === 1 ? '' : 's'} put into your graveyard.`);
      return true;
    }
    default: return false;
  }
}
