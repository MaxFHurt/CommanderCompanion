// Phase 14 batch 12, agent A: more card wordings (rules long tail). Hooked from effects.js next to the b114 hooks.
//  - "Create a tapped 1/1 black Rat creature token for each creature card in your graveyard." (Revenge of the Rats)
//  - "for each token you control, create a 1/1 white Rabbit creature token." (Cadira): the count is taken once, as the ability resolves.
//  - "Create a Treasure token for each artifact they control." (Hoard Hauler): "they" is the player the trigger is about.
//  - "SELF deals X damage to each creature without flying and each planeswalker." (Magmaquake), "... each nonartifact creature and each player."
//    (Delete), "... each creature without horsemanship and each player." (Rolling Earthquake).
//  - "it deals damage to defending player equal to the number of artifacts they control." (Generous Plunderer).
//  - "Destroy all other permanents except for lands and tokens." (Elspeth Tirel), "Destroy all creatures with toughness 4 or greater." (Citywide Bust).
//  - Token riders after "Create …": "That token gains haste until end of turn and attacks this combat if able." (Legion Warboss) and
//    'It has trample, haste, and "At the beginning of the end step, sacrifice this token."' (Sparkspitter, Rite of the Raging Storm).
import { numberFromText, compileEffectText, cardMatchesFilter, locateCardInGame, definitionFor, setTapped } from './effects.js';
import { effectivePower, effectiveToughness, lifeFixed } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const nv = w => (/^x$/i.test(w) ? 'X' : numberFromText(String(w).toLowerCase()));
const TYPES = { artifact: 'artifact', artifacts: 'artifact', creature: 'creature', creatures: 'creature', land: 'land', lands: 'land', enchantment: 'enchantment', enchantments: 'enchantment' };

/** A count phrase this batch can read: "token you control", "artifact they control". Anything else is not read (null). */
function countPhraseB122A(p, theyBind) {
  let m;
  if (/^tokens? you control$/i.test(p)) return { kind: 'count', zone: 'battlefield', filter: 'permanent|token' };
  if ((m = p.match(/^(artifacts?|creatures?|lands?|enchantments?) (you|they) control$/i))) {
    const filter = TYPES[m[1].toLowerCase()];
    if (/^you$/i.test(m[2])) return { kind: 'count', zone: 'battlefield', filter };
    return theyBind ? { kind: 'b122A-count', playerBind: theyBind, filter } : null;
  }
  return null;
}
const realType = w => CREATURE_TYPES.some(x => x.toLowerCase() === String(w).toLowerCase());
const single = (r, kind) => r && r.supported && !r.requirements.length && !r.unsupported.length && r.effects.length === 1 && r.effects[0].kind === kind ? r.effects[0] : null;

export function compileB122A(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  const self = `(?:this spell|this creature|it|${esc(sourceName)})`;
  let m;
  // "Create a tapped 1/1 black Rat creature token for each creature card in your graveyard" (Revenge of the Rats),
  // "create a 2/2 green Wolf creature token that's tapped and attacking for each creature card in your graveyard" (Kessig Cagebreakers)
  if ((m = t.match(/^create a (tapped )?(\d+\/\d+ [^.]*? creature token)( that's tapped and attacking)? for each (.+)$/i)) && (m[1] || m[3]) && !(m[1] && m[3])) {
    const tok = single(compileEffectText(`Create a ${m[2]} for each ${m[4]}.`, { sourceName }), 'create-token');
    return tok && tok.amount && typeof tok.amount === 'object' ? { effects: [{ ...tok, tapped: true, ...(m[3] ? { attacking: true } : {}) }], requirements: [] } : null;
  }
  // "for each token you control, create a 1/1 white Rabbit creature token"
  if ((m = t.match(/^for each (.+?), create (an? .+? tokens?)$/i))) {
    const count = countPhraseB122A(m[1], null);
    if (!count || /\bwith\b|\bfor each\b/i.test(m[2])) return null;
    const tok = single(compileEffectText(`Create ${m[2]}.`, { sourceName }), 'create-token');
    return tok && tok.amount === 1 ? { effects: [{ ...tok, amount: count }], requirements: [] } : null;
  }
  // "Create a Treasure token for each artifact they control"
  if ((m = t.match(/^create an? (Treasure|Food|Clue|Blood) tokens? for each (.+)$/i))) {
    const count = countPhraseB122A(m[2], 'eventPlayer');
    if (!count || count.kind !== 'b122A-count') return null;
    const tok = single(compileEffectText(`Create a ${m[1]} token.`, { sourceName }), 'create-token');
    return tok ? { effects: [{ ...tok, amount: count }], requirements: [] } : null;
  }
  // "X damage to each creature without flying and each planeswalker" / "each nonartifact creature and each player" / "without horsemanship and each player"
  if ((m = t.match(new RegExp(`^${self} deals? (\\w+) damage to each (creature without (flying|horsemanship)|nonartifact creature) and each (planeswalker|player)$`, 'i')))) {
    const amount = nv(m[1]);
    if (amount == null || (amount !== 'X' && !(amount > 0))) return null;
    const noKw = m[3] ? m[3].toLowerCase() : null, pw = /planeswalker/i.test(m[4]);
    if (pw && noKw !== 'flying') return null;
    if (!pw && /^nonartifact/i.test(m[2]) === false && noKw !== 'horsemanship') return null;
    return { effects: [{ kind: 'damage-each', amount, filter: pw ? 'creature or planeswalker|b122a-nokwpw:flying' : noKw ? `creature|nokeyword:${noKw}` : 'creature|non:artifact', creatures: 'all', players: pw ? null : 'all', sourceName }], requirements: [] };
  }
  // "it deals damage to defending player equal to the number of artifacts they control" (Generous Plunderer)
  if ((m = t.match(/^it deals damage to defending player equal to the number of (artifacts|creatures|lands|enchantments) they control$/i)))
    return { effects: [{ kind: 'damage', amount: { kind: 'b122A-count', playerBind: 'defendingPlayer', filter: TYPES[m[1].toLowerCase()] }, bind: 'defendingPlayer', sourceName }], requirements: [] };
  // Tangle, Spore Cloud: "Tap all blocking creatures." / "Each attacking creature (and each blocking creature) doesn't untap during its controller's next untap step."
  if (/^tap all blocking creatures$/i.test(t)) return { effects: [{ kind: 'b122A-each', action: 'tap', filters: ['creature|blocking'] }], requirements: [] };
  if ((m = t.match(/^each (attacking|blocking) creature(?: and each (attacking|blocking) creature)? doesn'?t untap during its controller'?s next untap step$/i)) && (!m[2] || m[2].toLowerCase() !== m[1].toLowerCase()))
    return { effects: [{ kind: 'b122A-each', action: 'skip-untap', filters: [m[1], m[2]].filter(Boolean).map(w => `creature|${w.toLowerCase()}`) }], requirements: [] };
  // Phyrexian Atlas, Feed the Infection: "each opponent who has three or more poison counters loses 3 life"
  if ((m = t.match(/^(?:corrupted — )?each opponent who has (\w+) or more poison counters loses (\w+) life$/i)) && numberFromText(m[1]) > 0 && numberFromText(m[2]) > 0)
    return { effects: [{ kind: 'b122A-poison-lose', min: numberFromText(m[1]), amount: numberFromText(m[2]) }], requirements: [] };
  // Oran-Rief Ooze: "put a +1/+1 counter on each attacking creature with a +1/+1 counter on it"
  if ((m = t.match(/^put (a|one|two|three) ([+-]\d+\/[+-]\d+) counters? on each attacking creature with an? \2 counter on it$/i)))
    return { effects: [{ kind: 'counter-each', scope: 'all', filter: `creature|attacking|counter:${m[2]}`, counter: m[2], amount: numberFromText(m[1].replace(/^a$/i, 'one')) }], requirements: [] };
  // Vampire Hexmage, Blitz Leech: "Remove all counters from target permanent / that creature"
  if ((m = t.match(/^remove all counters from (target permanent|target creature|that creature|that permanent)$/i))) {
    if (/^target/i.test(m[1])) return { effects: [{ kind: 'b122A-clear-counters', bind: `target${reqCount}` }], requirements: [{ kind: 'target', bind: `target${reqCount}`, scope: m[1].toLowerCase(), label: m[1] }] };
    return { effects: [{ kind: 'b122A-clear-counters', bind: 'b101That' }], requirements: [] };
  }
  // Nylea's Colossus, Dragonclaw Strike: "Double target creature's power and toughness until end of turn" (the b116A effect, on a target)
  if ((m = t.match(/^double (?:the power and toughness of (target creature(?: you control)?)|(target creature(?: you control)?)'s power and toughness) until end of turn$/i))) {
    const who = (m[1] || m[2]).toLowerCase();
    return { effects: [{ kind: 'b116A-double-pt', bind: `target${reqCount}` }], requirements: [{ kind: 'target', bind: `target${reqCount}`, scope: who, label: who }] };
  }
  // Aether Snap: "Remove all counters from all permanents and exile all tokens."
  if (/^remove all counters from all permanents and exile all tokens$/i.test(t))
    return { effects: [{ kind: 'b122A-clear-counters-all' }, { kind: 'zone-each', scope: 'all', filter: 'permanent|token', to: 'exile' }], requirements: [] };
  // Elvish Dreadlord: "non-Elf creatures get -3/-3 until end of turn"
  if ((m = t.match(/^non-([A-Za-z]+) creatures get ([+-]\d+)\/([+-]\d+) until end of turn$/i)) && realType(m[1]))
    return { effects: [{ kind: 'pump-each', scope: 'all', filter: `creature|nonsub:${m[1].toLowerCase()}`, power: Number(m[2]), toughness: Number(m[3]), expires: 'cleanup' }], requirements: [] };
  // Cavalry Pegasus: "each attacking Human gains flying until end of turn"; Suki: "Attacking Warriors you control gain double strike until end of turn"
  if ((m = t.match(/^(?:each attacking ([A-Za-z]+)|attacking ([A-Za-z]+?)s? you control) gains? (flying|double strike|first strike|trample|menace|vigilance|lifelink|deathtouch|haste|indestructible) until end of turn$/i)) && realType(m[1] || m[2]))
    return { effects: [{ kind: 'grant-keyword-each', scope: m[1] ? 'all' : 'you', filter: `creature|attacking|subtype:${(m[1] || m[2]).toLowerCase()}`, keyword: m[3].toLowerCase(), expires: 'cleanup' }], requirements: [] };
  // Double Trouble: "Double the power of each creature you control until end of turn"
  if (/^double the power of each creature you control until end of turn$/i.test(t)) return { effects: [{ kind: 'b122A-double-power-each' }], requirements: [] };
  // Thundercloud Shaman: "it deals damage equal to the number of Giants you control to each non-Giant creature"
  if ((m = t.match(/^it deals damage equal to the number of ([A-Za-z]+?)s you control to each non-([A-Za-z]+) creature$/i)) && m[1].toLowerCase() === m[2].toLowerCase() && realType(m[1]))
    return { effects: [{ kind: 'damage-each', amount: { kind: 'count', zone: 'battlefield', filter: `permanent|subtype:${m[1].toLowerCase()}` }, filter: `creature|nonsub:${m[1].toLowerCase()}`, creatures: 'all', players: null, sourceName }], requirements: [] };
  // End Hostilities: "Destroy all creatures and all permanents attached to creatures" (all at once)
  if (/^destroy all creatures and all permanents attached to creatures$/i.test(t))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'permanent|b122a-creature-or-attached', to: 'graveyard', destroy: true }], requirements: [] };
  // Retract: "Return all artifacts you control to their owner's hand"
  if ((m = t.match(/^return all (artifacts|enchantments|lands) you control to their owner'?s hand$/i)))
    return { effects: [{ kind: 'zone-each', scope: 'you', filter: TYPES[m[1].toLowerCase()], to: 'hand' }], requirements: [] };
  // Pest Control: "Destroy all nonland permanents with mana value 1 or less"
  if ((m = t.match(/^destroy all nonland permanents with mana value (\d+) or less$/i)))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'nonland permanent', to: 'graveyard', destroy: true, maxManaValue: Number(m[1]) }], requirements: [] };
  // Akoum Battlesinger, Highland Berserker, Gallant Fowlknight: "have Ally creatures you control get +1/+0 …" / "Kithkin creatures you control also gain first strike …"
  if ((m = t.match(/^(?:you may )?(?:have )?([A-Z][a-z]+) creatures you control (?:also )?(?:get|gain) /)) && realType(m[1]) && (/^(?:you may )?have /i.test(t) || / also gain /.test(t))) {
    const may = /^you may /i.test(t);
    const body = t.replace(/^you may /i, '').replace(/^have /i, '').replace(/ also gain /, ' gain ');
    const r = compileEffectText(`${body.charAt(0).toUpperCase()}${body.slice(1)}.`, { sourceName });
    if (!r.supported || r.requirements.length || r.unsupported.length) return null;
    return may ? { effects: [{ kind: 'condition', test: 'chosen', bind: `mayB122A${reqCount}`, skip: r.effects.length }, ...r.effects], requirements: [{ kind: 'yes-no', bind: `mayB122A${reqCount}`, label: `Have ${body}?` }] } : { effects: r.effects, requirements: [] };
  }
  // Flame Blitz: "this enchantment deals 5 damage to each planeswalker"
  if ((m = t.match(new RegExp(`^${self.replace('this creature|', 'this enchantment|')} deals? (\\w+) damage to each planeswalker$`, 'i'))) && numberFromText(m[1]) > 0)
    return { effects: [{ kind: 'damage-each', amount: numberFromText(m[1]), filter: 'planeswalker', creatures: 'all', players: null, sourceName }], requirements: [] };
  // Death-Rattle Oni, Swift Demise: creatures that were dealt damage this turn
  if (/^destroy all other creatures that were dealt damage this turn$/i.test(t)) return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'creature|b122a-damaged', to: 'graveyard', destroy: true, notSource: true }], requirements: [] };
  if (/^destroy each creature you don'?t control that was dealt damage this turn$/i.test(t)) return { effects: [{ kind: 'zone-each', scope: 'opponents', filter: 'creature|b122a-damaged', to: 'graveyard', destroy: true }], requirements: [] };
  // Exhaustion: "Creatures and lands target opponent controls don't untap during their next untap step"
  if (/^creatures and lands target opponent controls don'?t untap during their next untap step$/i.test(t))
    return { effects: [{ kind: 'b122A-each', action: 'skip-untap', filters: ['creature', 'land'], playerBind: `player${reqCount}` }], requirements: [{ kind: 'player', bind: `player${reqCount}`, scope: 'opponent', label: 'target opponent' }] };
  // "Sacrifice this token." (the end-step trigger a token carries: Spark Elemental, Lightning Rager)
  if (/^sacrifice this token$/i.test(t)) return { effects: [{ kind: 'sacrifice', bind: 'sourceId' }], requirements: [] };
  // "Destroy all other permanents except for lands and tokens" (Elspeth Tirel)
  if (/^destroy all other permanents except for lands and tokens$/i.test(t))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'nonland permanent|nontoken', to: 'graveyard', destroy: true, notSource: true }], requirements: [] };
  // "Destroy all creatures with toughness 4 or greater" (Citywide Bust)
  if ((m = t.match(/^destroy all creatures with (toughness) (\d+) or (greater|less)$/i)))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: `creature|b122a-${m[1].toLowerCase()}${/greater/i.test(m[3]) ? '>=' : '<='}${m[2]}`, to: 'graveyard', destroy: true }], requirements: [] };
  return null;
}

/** Extra filter conditions (cardMatchesFilter, "b122a-…"): power/toughness limits, "planeswalker or creature without <keyword>". */
export function condB122A(game, card, d, c, hasKeyword) {
  let m;
  if ((m = c.match(/^b122a-(power|toughness)(>=|<=)(\d+)$/))) {
    const v = Number(m[1] === 'power' ? effectivePower(card, d, game) : effectiveToughness(card, d, game));
    return m[2] === '>=' ? v >= Number(m[3]) : v <= Number(m[3]);
  }
  if (c === 'b122a-damaged') return Number(card.damageMarked || 0) > 0 || (game.b114Tally?.turn === Number(game.turnNumber || 0) && Number((game.b114Tally.dealtToCard || {})[card.instanceId] || 0) > 0);   // dealt damage this turn (tally, or damage still marked)
  if (c === 'b122a-creature-or-attached') {
    if (/\bCreature\b/.test(d?.typeLine || '')) return true;
    const host = card.attachedTo ? locateCardInGame(game, card.attachedTo) : null;
    return !!host && host.zone === 'battlefield' && /\bCreature\b/.test(definitionFor(game, host.card)?.typeLine || '');
  }
  if ((m = c.match(/^b122a-nokwpw:([a-z ]+)$/))) return /\bPlaneswalker\b/.test(d?.typeLine || '') || !hasKeyword(card, d, m[1]);
  return false;
}

/** Amounts: the number of permanents of a type a bound player controls ("artifacts they control"). */
export function amountB122A(game, controllerId, amount, bindings) {
  if (amount.kind === 'b122A-count') {
    const p = (game.players || []).find(x => x.playerId === bindings[amount.playerBind]);
    return p ? (p.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, amount.filter)).length : 0;
  }
  return 0;
}

/** A sentence after "Create … token." that changes that token: returns true when it was absorbed into the token effect. */
export function tokenRiderB122A(clause, parts) {
  const last = parts[parts.length - 1]?.effects?.slice(-1)[0];
  if (!last || last.kind !== 'create-token' || last.amount !== 1) return false;
  let m;
  // Legion Warboss: "That token gains haste until end of turn and attacks this combat if able."
  if (/^that token gains haste until end of turn and attacks this combat if able\.?$/i.test(clause)) {
    last.tempKeywords = [...(last.tempKeywords || []), 'haste'];
    last.tempExtraB122A = [...(last.tempExtraB122A || []), { kind: 'combat-restriction', restriction: 'must-attack', expires: 'cleanup' }];
    return true;
  }
  // b150B: Howlsquad Heavy: "That token attacks this combat if able." (no haste of its own: a new token stays summoning sick unless something gives it haste)
  if (/^that token attacks this combat if able\.?$/i.test(clause)) {
    last.tempExtraB122A = [...(last.tempExtraB122A || []), { kind: 'combat-restriction', restriction: 'must-attack', expires: 'cleanup' }];
    return true;
  }
  // Sparkspitter, Rite of the Raging Storm: 'It has trample, haste, and "At the beginning of the end step, sacrifice this token."'
  if ((m = clause.match(/^it has ((?:[a-z]+, )*[a-z]+,? and) "(at the beginning of the end step, sacrifice this token\.?)"$/i)) && !last.oracleText) {
    const kws = m[1].replace(/,? and$/i, '').split(/,\s*/).map(x => x.trim().toLowerCase());
    if (!kws.every(k => ['trample', 'haste', 'flying', 'menace', 'first strike', 'vigilance', 'deathtouch', 'lifelink'].includes(k))) return false;
    last.keywords = [...new Set([...(last.keywords || []), ...kws])];
    last.oracleText = 'At the beginning of the end step, sacrifice this token.';
    return true;
  }
  return false;
}

/** Apply the effects this batch adds (dispatched from effects.js applyEffectsUnsafe). */
export function applyB122A(game, controllerId, effect, bindings, notes, emit) {
  if (effect.kind === 'b122A-each') {
    let n = 0;
    for (const p of effect.playerBind ? (game.players || []).filter(x => x.playerId === bindings[effect.playerBind]) : game.players || [])
      for (const c of p.deck?.battlefield || []) {
        if (!effect.filters.some(f => cardMatchesFilter(game, c, f))) continue;
        if (effect.action === 'tap') setTapped(c, true);
        else c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'skip-next-untap' }];
        n++;
      }
    notes.push(effect.action === 'tap' ? `${n} creature${n === 1 ? '' : 's'} tap.` : `${n} creature${n === 1 ? '' : 's'} won't untap during their controller's next untap step.`);
  } else if (effect.kind === 'b122A-poison-lose') {
    for (const p of (game.players || []).filter(x => !x.eliminated && x.playerId !== controllerId && Number(x.poison || 0) >= effect.min)) {
      if (lifeFixed(game, p)) { notes.push(`${p.displayName}'s life total can't change.`); continue; }
      p.life = Math.max(0, Number(p.life || 0) - effect.amount);
      notes.push(`${p.displayName} loses ${effect.amount} life.`);
      emit({ type: 'life-lost', playerId: p.playerId, amount: effect.amount, controllerId, sourceId: bindings.sourceId || null });
    }
  } else if (effect.kind === 'b122A-double-power-each') {
    for (const c of game.players.find(p => p.playerId === controllerId)?.deck?.battlefield || []) {
      const d = definitionFor(game, c);
      if (!/\bCreature\b/.test(d?.typeLine || '')) continue;
      c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'pt', power: effectivePower(c, d, game), toughness: 0, expires: 'cleanup' }];
    }
    notes.push('Each creature you control doubles its power until end of turn.');
  } else if (effect.kind === 'b122A-clear-counters-all') {
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      for (const [counter, amount] of Object.entries(c.counters || {})) if (Number(amount) > 0) emit({ type: 'counter-removed', sourceId: c.instanceId, controllerId, counter, amount: Number(amount) });
      c.counters = {};
    }
    notes.push('All counters are removed from all permanents.');
  } else if (effect.kind === 'b122A-clear-counters') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The permanent is no longer on the battlefield.'); return; }
    for (const [counter, amount] of Object.entries(hit.card.counters || {})) {
      if (!(Number(amount) > 0)) continue;
      emit({ type: 'counter-removed', sourceId: hit.card.instanceId, controllerId, counter, amount: Number(amount) });
    }
    hit.card.counters = {};
    notes.push(`All counters are removed from ${definitionFor(game, hit.card)?.name || 'the permanent'}.`);
  }
}
