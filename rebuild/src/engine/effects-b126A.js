// Phase 14 batch 16, agent A: more card wordings (rules long tail). Hooked from effects.js as a FALLBACK (tried only when no older
// reader took the clause, so wordings that already read keep their old reading).
//  - "Create a tapped Powerstone token for each other creature you control." (Great Desert Prospector)
//  - "Put a +1/+1 counter on each other creature you control named SELF." (Charmed Stray)
//  - "Put two level counters on each creature you control with level up." (Venerated Teacher)
//  - "Put a +1/+1 counter on each creature each opponent controls." (Aku Djinn)
//  - "Put the top card of your graveyard on the bottom of your library." (Soldevi Digger)
//  - "Put the top card of your library on the bottom of your library." (Crown of Convergence)
//  - "Target player puts the bottom card of their library into their graveyard." (Cellar Door; the "if it's a creature card" rider reads it)
//  - "Sacrifice all creatures you control, then create that many 4/4 red Hellion creature tokens." (Hellion Eruption)
//  - "Put a number of +1/+1 counters on it equal to your devotion to green." (Reverent Hunter): read as "Put X counters …, where X is …".
//  - "Target attacking creature has base power 0 until end of turn." (Singing Tree, Island of Wak-Wak, Symmetry Sage, Crater Elemental)
//  - "Return this creature and target creature you control to their owner's hand." (Wizard Mentor); "Return target creature and
//    target land to their owners' hands." (Churning Eddy)
//  - "it deals 7 damage to a creature an opponent controls chosen at random." (Cinderheart Giant)
import { locateCardInGame, definitionFor, moveCard, cardMatchesFilter } from './effects.js';

const alive = game => (game.players || []).filter(p => !p.eliminated);
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const num = w => (/^\d+$/.test(String(w)) ? Number(w) : NUM[String(w).toLowerCase()] ?? null);
const isCreature = (game, c) => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''));

export const QUICK_B126A = new RegExp('^(?:' + [
  'create an? tapped (?:Food|Treasure|Clue|Blood|Powerstone|Map|Gold) token for each ',
  'put (?:a|an|one|two|three|four|five|\\d+) (?:\\+1/\\+1|level) counters? on each ',
  'put the top card of your (?:graveyard|library) on the bottom of your library',
  'target player puts the bottom card of their library into their graveyard',
  'sacrifice all [a-z ]+ you control, then create that many ',
  'put a number of \\+1/\\+1 counters on ',
  '(?:target [a-z ]+?|this creature|this permanent) has base power \\d+ until end of turn',
  'return this creature and target [a-z ]+ to their owner\'s hand',
  'return target [a-z ]+ and target [a-z ]+ to their owners\' hands',
  'each creature you control named .+ gets [+-]\\d+/[+-]\\d+ until end of turn',
  '(?:this creature|.+?) and each other creature with the same name as it get [+-]\\d+/[+-]\\d+ until end of turn',
  'if the player is your opponent and has (?:\\w+) or more cards in hand, ',
  'if target (?:player|opponent) has exactly \\d+ life, ',
  '(?:it|this creature) deals \\w+ damage to a creature an opponent controls chosen at random',
  'target creature(?: you control)? gets [+-]\\d+/[+-]\\d+ until end of turn and can block (?:an additional creature|any number of creatures) this turn'
].join('|') + ')', 'i');

export function compileB126A(c, reqCount = 0, sourceName = 'This card', compileText = null) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // ---- Great Desert Prospector: a (tapped) named artifact token for each …, the count read like "Draw a card for each …" ----
  if (compileText && (m = t.match(/^create an? (tapped )(Food|Treasure|Clue|Blood|Powerstone|Map|Gold) token for each (.+)$/i))) {   // only the tapped wording: the plain one is read by effects-b123B.js
    const tok = compileText(`Create a ${m[1] ? 'tapped ' : ''}${m[2]} token.`, { sourceName }), cnt = compileText(`Draw a card for each ${m[3]}.`, { sourceName });
    const te = tok.supported && !tok.requirements.length && tok.effects.length === 1 && tok.effects[0].kind === 'create-token' ? tok.effects[0] : null;
    const ce = cnt.supported && !cnt.requirements.length && cnt.effects.length === 1 && cnt.effects[0].kind === 'draw' && cnt.effects[0].amount && typeof cnt.effects[0].amount === 'object' && !cnt.effects[0].forPlayerBind ? cnt.effects[0] : null;
    if (te && ce) return { effects: [{ ...te, amount: ce.amount }], requirements: [] };
    return null;
  }
  // ---- counters on each creature with a name / with level up / each opponent controls ----
  if ((m = t.match(/^put (a|an|one|two|three|four|five|\d+) (\+1\/\+1|level) counters? on each (.+)$/i))) {
    const n = num(m[1]), counter = m[2].toLowerCase(), rest = m[3];
    let r;
    if (n == null) return null;
    if ((r = rest.match(/^(other )?creature you control named (.+)$/i)) && r[2].trim().toLowerCase() === String(sourceName).toLowerCase())
      return { effects: [{ kind: 'b126A-counter-set', amount: n, counter, name: r[2].trim(), other: !!r[1] }], requirements: [] };
    if (/^creature you control with level up$/i.test(rest) && counter === 'level')
      return { effects: [{ kind: 'b126A-counter-set', amount: n, counter, levelUp: true }], requirements: [] };
    if (/^creature each opponent controls$/i.test(rest) && counter === '+1/+1')
      return { effects: [{ kind: 'counter-each', scope: 'opponents', filter: 'creature', counter, amount: n }], requirements: [] };
    return null;
  }
  // ---- library / graveyard shuffling of one card ----
  if (/^put the top card of your graveyard on the bottom of your library$/i.test(t)) return { effects: [{ kind: 'b126A-gy-top-bottom' }], requirements: [] };
  if (/^put the top card of your library on the bottom of your library$/i.test(t)) return { effects: [{ kind: 'b126A-lib-top-bottom' }], requirements: [] };
  if ((m = t.match(/^target (player|opponent) puts the bottom card of their library into their graveyard$/i))) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b126A-bottom-to-gy', bind }], requirements: [{ kind: 'player', bind, scope: m[1].toLowerCase(), label: `Target ${m[1].toLowerCase()}` }] };
  }
  // ---- Hellion Eruption ----
  if (compileText && (m = t.match(/^sacrifice all ([a-z ]+?) you control, then create that many (.+? tokens?)$/i))) {
    const sac = compileText(`Sacrifice all ${m[1]} you control.`, { sourceName }), tok = compileText(`Create a ${m[2].replace(/ tokens$/i, ' token')}.`, { sourceName });
    const se = sac.supported && !sac.requirements.length && sac.effects.length === 1 && sac.effects[0].kind === 'zone-each' && sac.effects[0].sacrifice && sac.effects[0].scope === 'you' ? sac.effects[0] : null;
    const te = tok.supported && !tok.requirements.length && tok.effects.length === 1 && tok.effects[0].kind === 'create-token' && tok.effects[0].amount === 1 ? tok.effects[0] : null;
    if (se && te) return { effects: [{ kind: 'b126A-sac-then-tokens', sac: se, token: te }], requirements: [] };
    return null;
  }
  // ---- "put a number of +1/+1 counters on it equal to X" = "put X +1/+1 counters on it, where X is X" ----
  if (compileText && (m = t.match(/^put a number of \+1\/\+1 counters on (it|this creature|this permanent) equal to (.+)$/i))) {
    const r = compileText(`Put X +1/+1 counters on ${m[1]}, where X is ${m[2]}.`, { sourceName });
    if (r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 2 && r.effects[0].kind === 'set-x' && r.effects[1].kind === 'counter') return { effects: r.effects, requirements: [] };
    return null;
  }
  // ---- "has base power N until end of turn": read through the matching "gets +1/+1" target, then set the base power ----
  if (compileText && (m = t.match(/^(target [a-z ]+?|this creature|this permanent) has base power (\d+) until end of turn$/i))) {
    const power = String(m[2]);
    if (/^this /i.test(m[1])) return { effects: [{ kind: 'animate', bind: 'sourceId', power, toughness: null, addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }], requirements: [] };
    const r = compileText(`${m[1][0].toUpperCase()}${m[1].slice(1)} gets +1/+1 until end of turn.`, { sourceName });
    if (!r.supported || r.unsupported.length || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'animate', bind, power, toughness: null, addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }], requirements: [{ ...r.requirements[0], bind }] };
  }
  // ---- two things to their owners' hands ----
  if (compileText && (m = t.match(/^return this creature and (target [a-z ]+?) to their owner's hand$/i))) {
    const r = compileText(`Return ${m[1]} to its owner's hand.`, { sourceName });
    if (r.supported && !r.unsupported.length && r.effects.length === 1 && r.effects[0].kind === 'bounce' && r.requirements.length === 1)
      return { effects: [{ kind: 'b126A-bounce-pair', bind: r.effects[0].bind }], requirements: r.requirements.map(q => ({ ...q, bind: r.effects[0].bind })) };
    return null;
  }
  if (compileText && (m = t.match(/^return (target [a-z ]+?) and (target [a-z ]+?) to their owners' hands$/i))) {
    const kindOf = s => s.replace(/^target /, '').split(' ')[0];
    if (kindOf(m[1]) === kindOf(m[2])) return null;   // two of one kind could pick the same permanent
    const r = compileText(`Return ${m[1]} to its owner's hand and return ${m[2]} to its owner's hand.`, { sourceName });
    if (r.supported && !r.unsupported.length && r.effects.length === 2 && r.effects.every(e => e.kind === 'bounce') && r.requirements.length === 2) return { effects: r.effects, requirements: r.requirements };
    return null;
  }
  // ---- Give No Ground ("It gets … and can block" after an untap, Act of Heroism, is left: the pronoun is bound elsewhere): a pump and "can block an additional creature / any number of creatures this turn" on the same creature ----
  if (compileText && (m = t.match(/^(target creature(?: you control)?) gets ([+-]\d+)\/([+-]\d+) until end of turn and can block (an additional creature|any number of creatures) this turn$/i))) {
    const r = compileText(`${m[1][0].toUpperCase()}${m[1].slice(1)} gets ${m[2]}/${m[3]} until end of turn.`, { sourceName });
    if (!r.supported || r.unsupported.length || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.requirements.length > 1) return null;
    const bind = r.effects[0].bind;
    return { effects: [r.effects[0], { kind: 'b101-temp', bind, fx: { kind: 'extra-blocks', amount: /any number/i.test(m[4]) ? 99 : 1, expires: 'cleanup' }, note: 'can block more creatures this turn' }], requirements: r.requirements.map(q => ({ ...q, bind })) };
  }
  // ---- Hidetsugu's Second Rite: "If target player has exactly 10 life, SELF deals 10 damage to that player." ----
  if ((m = t.match(/^if target (player|opponent) has exactly (\d+) life, (.+?) deals (\d+) damage to that player$/i)) && (m[3].toLowerCase() === String(sourceName).toLowerCase() || /^(?:this spell|it)$/i.test(m[3]))) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b126A-life-exact-damage', bind, life: Number(m[2]), amount: Number(m[4]), sourceName }], requirements: [{ kind: 'player', bind, scope: m[1].toLowerCase(), label: `Target ${m[1].toLowerCase()}` }] };
  }
  // ---- Fevered Visions: "If the player is your opponent and has four or more cards in hand, this enchantment deals 2 damage to that player." ----
  if ((m = t.match(/^if the player is your opponent and has (\w+) or more cards in hand, (.+?) deals (\w+) damage to that player$/i)) && num(m[1]) != null && num(m[3]) != null && (m[2].toLowerCase() === String(sourceName).toLowerCase() || /^this (?:enchantment|artifact|creature|permanent)$/i.test(m[2])))
    return { effects: [{ kind: 'b126A-opp-hand-damage', hand: num(m[1]), amount: num(m[3]), sourceName }], requirements: [] };
  // ---- Pack Mastiff / Cylian Sunsinger: a pump for creatures that share the card's name ----
  if ((m = t.match(/^each creature you control named (.+?) gets ([+-]\d+)\/([+-]\d+) until end of turn$/i)) && m[1].toLowerCase() === String(sourceName).toLowerCase())
    return { effects: [{ kind: 'b126A-pump-named', scope: 'you', power: Number(m[2]), toughness: Number(m[3]) }], requirements: [] };
  if ((m = t.match(/^(this creature|.+?) and each other creature with the same name as it get ([+-]\d+)\/([+-]\d+) until end of turn$/i)) && (/^this creature$/i.test(m[1]) || m[1].toLowerCase() === String(sourceName).toLowerCase()))
    return { effects: [{ kind: 'b126A-pump-named', scope: 'all', power: Number(m[2]), toughness: Number(m[3]) }], requirements: [] };
  // ---- Cinderheart Giant ----
  if ((m = t.match(/^(?:it|this creature) deals (\w+) damage to a creature an opponent controls chosen at random$/i)) && num(m[1]) != null)
    return { effects: [{ kind: 'b126A-random-damage', amount: num(m[1]), sourceName }], requirements: [] };
  return null;
}

export function applyB126A(game, controllerId, effect, bindings, notes, emit, run) {
  const me = alive(game).find(p => p.playerId === controllerId);
  if (effect.kind === 'b126A-counter-set') {
    const hit = [];
    for (const c of me?.deck?.battlefield || []) {
      if (!isCreature(game, c) || (effect.other && c.instanceId === bindings.sourceId)) continue;
      const d = definitionFor(game, c);
      if (effect.name && String(d?.name || '').toLowerCase() !== effect.name.toLowerCase()) continue;
      if (effect.levelUp && !/\blevel up\b/i.test(String(d?.oracleText || ''))) continue;
      hit.push(c.instanceId);
    }
    for (const id of hit) { bindings.b126Atmp = id; run([{ kind: 'counter', bind: 'b126Atmp', counter: effect.counter, amount: effect.amount }]); }
    delete bindings.b126Atmp;
    notes.push(`${hit.length} creature${hit.length === 1 ? '' : 's'} get ${effect.amount} ${effect.counter} counter${effect.amount === 1 ? '' : 's'}.`);
    return;
  }
  if (effect.kind === 'b126A-gy-top-bottom') {
    const gy = me?.deck?.graveyard || [], top = gy[gy.length - 1];
    if (!top) { notes.push('The graveyard is empty.'); return; }
    moveCard(game, top.instanceId, 'library', { position: 'bottom', onEvent: emit });
    notes.push('The top card of the graveyard goes to the bottom of the library.');
    return;
  }
  if (effect.kind === 'b126A-lib-top-bottom') {
    const lib = me?.deck?.remainingLibrary || [];
    if (lib.length > 1) lib.push(lib.shift());
    notes.push('The top card of the library goes to the bottom.');
    return;
  }
  if (effect.kind === 'b126A-bottom-to-gy') {
    const p = alive(game).find(x => x.playerId === bindings[effect.bind]);
    const lib = p?.deck?.remainingLibrary || [], card = lib[lib.length - 1];
    bindings.lastMoved = [];
    if (!card) { notes.push('That library is empty.'); return; }
    moveCard(game, card.instanceId, 'graveyard', { onEvent: emit });
    bindings.lastMoved = [card.instanceId];
    notes.push(`${definitionFor(game, card)?.name || 'A card'} goes from the bottom of the library to the graveyard.`);
    return;
  }
  if (effect.kind === 'b126A-sac-then-tokens') {
    const n = (me?.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, effect.sac.filter || 'creature')).length;
    run([effect.sac]);
    if (n > 0) run([{ ...effect.token, amount: n }]); else notes.push('Nothing was sacrificed, so no tokens are created.');
    return;
  }
  if (effect.kind === 'b126A-bounce-pair') {
    const ids = [bindings[effect.bind], bindings.sourceId];
    let n = 0;
    for (const id of [...new Set(ids)]) {
      const hit = id && locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      moveCard(game, id, 'hand', { onEvent: emit }); n++;
    }
    notes.push(`${n} permanent${n === 1 ? '' : 's'} return to their owners' hands.`);
    return;
  }
  if (effect.kind === 'b126A-life-exact-damage') {
    const p = alive(game).find(x => x.playerId === bindings[effect.bind]);
    if (!p) { notes.push('That player is no longer in the game.'); return; }
    if (Number(p.life) !== effect.life) { notes.push(`${p.displayName} does not have exactly ${effect.life} life.`); return; }
    run([{ kind: 'damage', amount: effect.amount, bind: effect.bind, sourceName: effect.sourceName }]);
    return;
  }
  if (effect.kind === 'b126A-pump-named') {
    const src = locateCardInGame(game, bindings.sourceId), name = String(definitionFor(game, src?.card)?.name || '').toLowerCase();
    if (!name) { notes.push('The source is no longer here.'); return; }
    let n = 0;
    for (const p of alive(game)) {
      if (effect.scope === 'you' && p.playerId !== controllerId) continue;
      for (const c of p.deck?.battlefield || []) {
        if (!isCreature(game, c) || String(definitionFor(game, c)?.name || '').toLowerCase() !== name) continue;
        bindings.b126Atmp = c.instanceId; run([{ kind: 'pump', bind: 'b126Atmp', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }]); n++;
      }
    }
    delete bindings.b126Atmp;
    notes.push(`${n} creature${n === 1 ? '' : 's'} named ${name} get ${effect.power >= 0 ? '+' : ''}${effect.power}/${effect.toughness >= 0 ? '+' : ''}${effect.toughness}.`);
    return;
  }
  if (effect.kind === 'b126A-opp-hand-damage') {
    const p = alive(game).find(x => x.playerId === bindings.eventPlayer);
    if (!p || p.playerId === controllerId) { notes.push('That player is not an opponent.'); return; }
    if ((p.deck?.hand || []).length < effect.hand) { notes.push(`${p.displayName} has fewer than ${effect.hand} cards in hand.`); return; }
    run([{ kind: 'damage', amount: effect.amount, bind: 'eventPlayer', sourceName: effect.sourceName }]);
    return;
  }
  if (effect.kind === 'b126A-random-damage') {
    const pool = alive(game).filter(p => p.playerId !== controllerId).flatMap(p => (p.deck?.battlefield || []).filter(c => isCreature(game, c)));
    if (!pool.length) { notes.push('No creature an opponent controls to damage.'); return; }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    bindings.b126Atmp = pick.instanceId;
    run([{ kind: 'damage', amount: effect.amount, bind: 'b126Atmp', sourceName: effect.sourceName }]);
    delete bindings.b126Atmp;
  }
}
