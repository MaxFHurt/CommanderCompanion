// Phase 17 batch 7, agent B (card rules long tail): wordings read by this file only. Hooked from effects.js next to compileB116A:
//   - "Then discard a card unless you attacked this turn" (Chart a Course)
//   - "Your opponents can't gain life this turn" (Atarka's Command)
//   - "You have no maximum hand size until your next turn" (Live Long and Prosper, Deep Space Scan)
//   - "Creatures target player controls attack this turn if able" (Incite War, Instigator)
//   - "Attacking/Blocking creatures with flying get +N/+N until end of turn" (Kangee, Kangee's Lieutenant)
//   - "If that land was nonbasic, <source> deals N damage to the land's controller" (Molten Rain, Choking Sands)
//   - "Each player sacrifices X lands" (Tectonic Break)
//   - "Sacrifice <it> unless you exile the top creature card of your graveyard" (Barrow Ghoul, Circling Vultures)
//   - "Counter target instant or Aura spell that targets a permanent you control" (Avoid Fate, Ring of Immortals)
//   - "... with an additional +1/+1 counter on it" (Prison Break); Mayhem {cost} is a casting mode (casting.js), the discard is tallied in triggers.js
//   - "Recruit." (Bard's Company, Great Gilded Boat, Lake-town Lookout, ...): draw a card, then discard a card; a nonland discard makes a 1/1 Human Soldier
//   - "Roll a six-sided die." + "You gain life / Draw cards equal to the result" (Vegetation Abomination, Ancient Silver Dragon)
//   - "Scry N, then reveal the top card of your library" (Interpret the Signs, Sifter Wurm, Track Down, Thrasios): read as two sentences
//   - "All creatures gain menace until end of turn" (Demoralize); "Double the power of target creature until end of turn" (Unleash Fury)
//   - "Choose an opponent. If that player has more cards in hand than you, draw cards equal to the difference." (Sandstone Oracle, Slithermuse)
// A wording that is not read exactly returns null and stays by hand.
import { compileEffectText, numberFromText, locateCardInGame, definitionFor, moveCard } from './effects.js';

const esc = x => String(x || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SELF = '(?:SELFNAME|this (?:creature|permanent|artifact|enchantment|land|Equipment|Aura|Saga|Vehicle|planeswalker|card|token))';
const selfPattern = sourceName => `(?:${SELF}|${esc(sourceName)}|${esc(String(sourceName).split(',')[0])}|${esc(String(sourceName).split(' // ')[0])})`;
const NUM = '(one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';

export const QUICK_B117B = /unless you attacked this turn\.?$|^your opponents can'?t gain life this turn|^you have no maximum hand size until your next turn|^creatures target player controls attack this turn if able|^(?:attacking|blocking) creatures with \w+ get |^each player sacrifices X lands|unless you exile the top creature card of your graveyard|^counter target instant or aura spell that targets a permanent you control|^recruit\.?$|with an additional [+-]1\/[+-]1 counter on it\.?$|^(?:you )?roll an? \w+-sided die\.?$|^(?:you )?(?:gain life|draw cards) equal to the result\.?$|^all creatures (?:gain|have) |^double the power of target creature until end of turn/i;

export function compileB117B(c, reqCount = 0, sourceName = 'This card', priorEffects = []) {
  const t = String(c || '').trim().replace(/\.$/, '');
  const SELFP = selfPattern(sourceName);
  let m;
  // "Draw two cards. Then discard a card unless you attacked this turn." Read as "If you didn't attack this turn, discard a card."
  if ((m = t.match(/^(?:then )?discard (a|one|two|three|\d+) cards? unless you attacked this turn$/i))) {
    const inner = compileEffectText(`If you didn't attack this turn, discard ${m[1]} card${/^(a|one)$/i.test(m[1]) ? '' : 's'}.`, { sourceName });
    if (!inner.supported || inner.requirements.length !== 1 || inner.requirements[0].kind !== 'discard-cards') return null;
    const from = inner.requirements[0].bind, to = `discardCards${reqCount}`;
    const fix = o => JSON.parse(JSON.stringify(o).split(`"${from}"`).join(`"${to}"`));
    return { effects: fix(inner.effects), requirements: fix(inner.requirements) };
  }
  if (/^your opponents can'?t gain life this turn$/i.test(t)) return { effects: [{ kind: 'b117B-opp-nolife' }], requirements: [] };
  if (/^you have no maximum hand size until your next turn$/i.test(t)) return { effects: [{ kind: 'b117B-no-max-hand' }], requirements: [] };
  if (/^creatures target player controls attack this turn if able$/i.test(t))
    return { effects: [{ kind: 'b117B-must-attack', playerBind: `player${reqCount}` }], requirements: [{ kind: 'player', bind: `player${reqCount}`, scope: 'player', label: 'target player' }] };
  // "Attacking creatures with flying get +2/+0 until end of turn." (the creatures on the battlefield as it resolves; any controller)
  if ((m = t.match(/^(attacking|blocking) creatures with (flying|reach|trample|first strike|deathtouch|lifelink|vigilance|menace|haste) get ([+-]\d+)\/([+-]\d+) until end of turn$/i)))
    return { effects: [{ kind: 'pump-each', scope: 'all', filter: `creature|${m[1].toLowerCase()}|keyword:${m[2].toLowerCase()}`, power: Number(m[3]), toughness: Number(m[4]), expires: 'cleanup', exceptSource: false }], requirements: [] };
  // "Each player sacrifices X lands." (Tectonic Break): every player chooses their own X lands.
  if (/^each player sacrifices X lands(?: of their choice)?$/i.test(t)) {
    const inner = compileEffectText('Each player sacrifices two lands of their choice.', { sourceName });
    if (!inner.supported || inner.effects.length !== 1 || inner.requirements.length !== 1) return null;
    const bind = `cards${reqCount}`;
    return { effects: [{ ...inner.effects[0], amount: 'X', bind }], requirements: [{ ...inner.requirements[0], amount: 'X', bind, label: 'Choose lands to sacrifice' }] };
  }
  // "Sacrifice this creature unless you exile the top creature card of your graveyard." (upkeep: Barrow Ghoul, Circling Vultures)
  if (new RegExp(`^sacrifice (?:${SELFP}) unless you exile the top creature card of your graveyard$`, 'i').test(t))
    return { effects: [{ kind: 'b117B-sac-unless-exile', bind: `exileTop${reqCount}` }], requirements: [{ kind: 'yes-no', bind: `exileTop${reqCount}`, label: 'Exile the top creature card of your graveyard? (No: sacrifice this creature)' }] };
  // "Counter target instant or Aura spell that targets a permanent you control." (Avoid Fate, Ring of Immortals)
  if (/^counter target instant or aura spell that targets a permanent you control$/i.test(t)) {
    const bind = `stack${reqCount}`;
    return { effects: [{ kind: 'counter-spell', bind }], requirements: [{ kind: 'stack-target', bind, scope: 'spell', spellFilter: 'instant|aura', targetsFilter: 'yours', label: 'target instant or Aura spell that targets a permanent you control' }] };
  }
  // "Return target creature card from your graveyard to the battlefield with an additional +1/+1 counter on it." (Prison Break): the counter is put on as it enters, like the plain "with a +1/+1 counter".
  if ((m = t.match(/^(return target creature card from your graveyard to the battlefield) with an additional (\+1\/\+1) counter on it$/i))) {
    const inner = compileEffectText(`${m[1]} with a ${m[2]} counter on it.`, { sourceName });
    if (!inner.supported || !inner.effects.some(e => e.kind === 'counter')) return null;
    const rename = o => JSON.parse(JSON.stringify(o).replace(/"(grave|target)0"/g, `"$1${reqCount}"`));
    return { effects: rename(inner.effects), requirements: rename(inner.requirements) };
  }
  // Recruit (Lord of the Rings): "Draw a card, then discard a card. If you discarded a nonland card, create a 1/1 white Human Soldier creature token."
  if (/^recruit$/i.test(t)) {
    const inner = compileEffectText('Draw a card, then discard a card. If you discarded a nonland card this way, create a 1/1 white Human Soldier creature token.', { sourceName });
    if (!inner.supported || inner.requirements.length !== 1 || inner.requirements[0].kind !== 'discard-cards' || inner.effects.length !== 4) return null;
    const from = inner.requirements[0].bind, to = `discardCards${reqCount}`;
    const fix = o => JSON.parse(JSON.stringify(o).split(`"${from}"`).join(`"${to}"`));
    return { effects: fix(inner.effects), requirements: fix(inner.requirements) };
  }
  // "Roll a six-sided die." (the same as "Roll a d6."), and the results it names
  if ((m = t.match(/^(?:you )?roll an? (four|six|eight|ten|twelve|twenty|\d+)-sided die$/i))) {
    const sides = { four: 4, six: 6, eight: 8, ten: 10, twelve: 12, twenty: 20 }[m[1].toLowerCase()] || Number(m[1]);
    return sides >= 2 ? { effects: [{ kind: 'roll-die', sides }], requirements: [] } : null;
  }
  if (/^(?:you )?gain life equal to the result$/i.test(t)) return { effects: [{ kind: 'life', scope: 'you', amount: { kind: 'binding', bind: 'dieResult' }, deltaSign: 1 }], requirements: [] };
  if (/^(?:you )?draw cards equal to the result$/i.test(t)) return { effects: [{ kind: 'set-x', amount: { kind: 'binding', bind: 'dieResult' } }, { kind: 'draw', scope: 'you', amount: 'X' }], requirements: [] };
  // "All creatures gain menace until end of turn." (the creatures on the battlefield as it resolves)
  if ((m = t.match(/^all creatures (?:gain|have) ([a-z ]+?) until end of turn$/i)) && /^(?:flying|menace|trample|haste|reach|first strike|double strike|deathtouch|lifelink|vigilance|indestructible)$/i.test(m[1])) {
    const inner = compileEffectText(`Creatures you control gain ${m[1]} until end of turn.`, { sourceName });
    if (!inner.supported || inner.effects.length !== 1 || inner.effects[0].kind !== 'grant-keyword-each' || inner.effects[0].scope !== 'you') return null;
    return { effects: [{ ...inner.effects[0], scope: 'all' }], requirements: [] };
  }
  // "Double the power of target creature until end of turn." (Unleash Fury): the same as "Double target creature's power until end of turn."
  if (/^double the power of target creature until end of turn$/i.test(t)) {
    const inner = compileEffectText("Double target creature's power until end of turn.", { sourceName });
    if (!inner.supported || inner.effects.length !== 1 || inner.effects[0].kind !== 'double-power' || inner.requirements.length !== 1) return null;
    const bind = `target${reqCount}`;
    return { effects: [{ ...inner.effects[0], bind }], requirements: [{ ...inner.requirements[0], bind }] };
  }
  return null;
}

/** Apply one b117B-* effect. `damage` plays a nested effect list through the engine. */
export function applyB117B(game, controllerId, effect, bindings, notes, emit, applyNested) {
  const me = game.players.find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b117B-opp-nolife':
      game.noLifeGainOpp = [...(game.noLifeGainOpp || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, by: controllerId }];
      notes.push('Your opponents can’t gain life this turn.');
      return true;
    case 'b117B-no-max-hand':
      if (me) { me.noMaxHandUntilNext = true; notes.push(`${me.displayName} has no maximum hand size until their next turn.`); }
      return true;
    case 'b117B-must-attack': {
      const pid = bindings[effect.playerBind];
      const p = game.players.find(x => x.playerId === pid);
      if (!p) { notes.push('That player is no longer a legal target.'); return true; }
      let n = 0;
      for (const c of p.deck?.battlefield || []) {
        if (!/\bCreature\b/.test(definitionFor(game, c)?.typeLine || '') || (c.controllerId || p.playerId) !== p.playerId) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'must-attack', expires: 'cleanup' }];
        n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} ${p.displayName} controls must attack this turn if able.`);
      return true;
    }
    case 'b117B-nonbasic-dmg': {
      const id = bindings[effect.bind], hit = id ? locateCardInGame(game, id) : null;
      if (!hit) { notes.push('The land is gone, so no damage is dealt.'); return true; }
      const def = definitionFor(game, hit.card);
      if (/\bBasic\b/.test(def?.typeLine || '')) { notes.push('That land was basic: no damage.'); return true; }
      // The controller as the land last existed: the destroy step remembers it; otherwise the land is still where it was.
      const ctrl = bindings.lastMoved?.[0] === id && bindings.__lastController ? bindings.__lastController : (hit.card.controllerId || hit.player?.playerId);
      if (!ctrl) return true;
      applyNested([{ kind: 'damage', amount: effect.amount, bind: '__b117BLandController', sourceName: effect.sourceName }], { __b117BLandController: ctrl });
      return true;
    }
    case 'b117B-sac-unless-exile': {
      const gy = me?.deck?.graveyard || [];
      let top = null;
      for (let i = gy.length - 1; i >= 0; i--) if (/\bCreature\b/.test(definitionFor(game, gy[i])?.typeLine || '')) { top = gy[i]; break; }
      const yes = bindings[effect.bind] === true || bindings[effect.bind] === 'yes' || bindings[effect.bind] === 'true';
      if (yes && top) {
        moveCard(game, top.instanceId, 'exile', { onEvent: emit });
        notes.push(`${definitionFor(game, top)?.name || 'A creature card'} is exiled from the graveyard.`);
        return true;
      }
      const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
      if (src && src.zone === 'battlefield') { moveCard(game, src.card.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: emit }); notes.push(`${definitionFor(game, src.card)?.name || 'It'} is sacrificed.`); }
      return true;
    }
    case 'b117B-hand-diff-draw': {
      const opp = game.players.find(p => p.playerId === bindings[effect.playerBind]);
      if (!opp || !me) { notes.push('That player is no longer in the game.'); return true; }
      const diff = (opp.deck?.hand?.length || 0) - (me.deck?.hand?.length || 0);
      if (diff <= 0) { notes.push(`${opp.displayName} does not have more cards in hand than ${me.displayName}.`); return true; }
      applyNested([{ kind: 'draw', scope: 'you', amount: diff }]);
      return true;
    }
    default: return false;
  }
}

/** "Scry 3, then reveal the top card of your library." is two instructions: the clause reader takes them as two sentences. */
export function rewriteTextB117B(text) {
  return String(text || '').replace(/\b(scry \d+), then reveal the top card of your library\./gi, '$1. Reveal the top card of your library.');
}

/** Whole texts of two sentences that need each other (the clause reader sees one sentence at a time):
 *  "Destroy target land. If that land was nonbasic, <source> deals 2 damage to the land's controller." (Molten Rain, Choking Sands) */
export function compileWholeB117B(text, sourceName) {
  const m = String(text || '').trim().match(new RegExp(`^(destroy target (?:non-[a-z]+ )?land)\\. if that land was nonbasic, (?:${selfPattern(sourceName)}) deals ${NUM} damage to the land's controller\\.?$`, 'i'));
  if (!m) return null;
  const inner = compileEffectText(`${m[1]}.`, { sourceName });
  if (!inner.supported || inner.effects.length !== 1 || inner.effects[0].kind !== 'destroy' || inner.requirements.length !== 1) return null;
  return { effects: [...inner.effects, { kind: 'b117B-nonbasic-dmg', bind: inner.effects[0].bind, amount: numberFromText(m[2]), sourceName }], requirements: inner.requirements };
}

/** "Choose an opponent. If that player has more cards in hand than you, draw cards equal to the difference." (Sandstone Oracle, Slithermuse) */
export function compileWholeHandDiffB117B(text) {
  if (!/^choose an opponent\. if that player has more cards in hand than you, draw cards equal to the difference\.?$/i.test(String(text || '').trim())) return null;
  return { effects: [{ kind: 'b117B-hand-diff-draw', playerBind: 'player0' }], requirements: [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'an opponent', notTargeted: true }] };
}
