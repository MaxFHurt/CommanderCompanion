// Phase 14 batch 15, agent A: more card wordings (rules long tail). Hooked from effects.js as a FALLBACK (tried only when no older
// reader took the clause, so wordings that already read keep their old reading).
//  - Non-targeted returns from the graveyard: "return a creature card from your graveyard to the battlefield" (Tomb Fortress,
//    Sauron), "Mill two cards, then you may return a creature card from your graveyard to your hand" (Corpse Churn, Dig Up the Body,
//    Acolyte of Affliction, Liliana the Last Hope). The milled cards can be chosen (effects.js adds plusMill).
//  - Whole sets tapped / untapped: "Tap all red creatures." (Riptide), "Untap all Forests." (Llanowar Druid), "tap all legendary creatures".
//  - Whole sets that can't attack / block this turn: "Creatures can't attack this turn." (Festival), "Nonartifact creatures can't block
//    this turn." (Ruthless Invasion), "Cowards can't block this turn." (Pyrophobia), "creatures with defender can't block this turn".
//  - "Target player discards their hand." (Wit's End)
//  - Lands you control back to the hand: "return two target lands you control to their owner's hand" (Sea Drake), "return up to two
//    lands you control to their owner's hand" (Kazandu Stomper, chosen on resolution).
//  - "SELF deals 2 damage to each creature except for creatures you control with flying." (Flame Sweep)
import { locateCardInGame, definitionFor, moveCard, cardMatchesFilter, setTapped } from './effects.js';
import { parseSetB120B } from './effects-b120B.js';
import { cardFitsWords } from './effects-catalog.js';
import { cardHasKeyword } from './combat.js';

const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
const alive = game => (game.players || []).filter(p => !p.eliminated);
const BF_WORD = '(?:creature|land|artifact|planeswalker)';
const ANY_WORD = '(?:creature|land|artifact|planeswalker|enchantment|permanent|instant|sorcery)';

export const QUICK_B125A = new RegExp('^(?:' + [
  `(?:you may )?return an? ${BF_WORD}(?: or ${BF_WORD})? card from your graveyard to the battlefield(?: tapped)?\\.?$`,
  `you may return an? ${ANY_WORD}(?: or ${ANY_WORD})? card from your graveyard to your hand\\.?$`,
  '(?:tap|untap) (?:all|each) ',
  '(?:other )?[a-z -]+ can\'?t (?:attack|block) this turn\\.?$',
  '(?:target (?:player|opponent)) discards their hand\\.?$',
  'each player returns all [a-z ]+ cards from their graveyard to their hand\\.?$',
  '(?:return|put) (?:each|all) [a-z ]+ cards? with mana value (?:x|\\d+)(?: or less)? from your graveyard (?:to|onto) the battlefield\\.?$',
  'return (?:two|up to two) (?:target )?lands you control to their owner\'s hand\\.?$',
  '.+ deals (?:\\d+|one|two|three|four) damage to each creature except for creatures you control with flying\\.?$'
].join('|') + ')', 'i');

export function compileB125A(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // ---- return a card from your graveyard (no target; chosen as the effect resolves) ----
  if ((m = t.match(new RegExp(`^(you may )?return an? (${ANY_WORD}(?: or ${ANY_WORD})?) card from your graveyard to (your hand|the battlefield(?: tapped)?)$`, 'i')))) {
    const toBf = /battlefield/i.test(m[3]);
    if (toBf && !new RegExp(`^${BF_WORD}(?: or ${BF_WORD})?$`, 'i').test(m[2])) return null;   // an Aura would come back attached to nothing
    if (!toBf && !m[1]) return null;   // the plain wording is read elsewhere
    const bind = `graveMulti${reqCount}`;
    return {
      effects: [{ kind: toBf ? 'graveyard-to-battlefield-many' : 'graveyard-to-hand-many', bind, ...(toBf ? { tapped: /tapped/i.test(m[3]) } : {}), b125A: true }],
      requirements: [{ kind: 'graveyard-multi', bind, filter: m[2].toLowerCase(), max: 1, min: m[1] ? 0 : 1, label: `${m[1] ? 'up to one' : 'a'} ${m[2]} card in your graveyard` }]
    };
  }
  // ---- tap / untap a whole set ----
  if ((m = t.match(/^(tap|untap) (?:all|each) (.+)$/i))) {
    const x = parseSetB120B(m[2]);
    if (!x) return null;
    return { effects: [{ kind: 'b125A-tap-set', tap: /^tap$/i.test(m[1]), scope: x.scope, filter: x.filter, ...(x.other ? { other: true } : {}) }], requirements: [] };
  }
  // ---- a whole set can't attack / block this turn ----
  if ((m = t.match(/^(.+?) can'?t (attack|block)(?: this turn)?$/i)) && /this turn$/i.test(t)) {
    if (/\b(?:target|that|it|them|this|chosen|their|its|you|unless|except|if)\b/i.test(m[1])) return null;
    if (/^other\b/i.test(m[1])) return null;   // "other than" what? (Intimidation Bolt: the target) stays by hand
    const x = parseSetB120B(m[1]);
    if (!x || x.other || !/\b(?:creatures?|[A-Z][a-z]+s)\b/.test(m[1])) return null;
    return { effects: [{ kind: 'b125A-restrict-set', restriction: `cant-${m[2].toLowerCase()}`, scope: x.scope, filter: x.filter }], requirements: [] };
  }
  // ---- Wit's End ----
  if ((m = t.match(/^target (player|opponent) discards their hand$/i))) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'discard-hand', scope: 'you', bind }], requirements: [{ kind: 'player', bind, scope: m[1].toLowerCase(), label: `Target ${m[1].toLowerCase()}` }] };
  }
  // ---- Empty the Catacombs: each player returns their own ----
  if ((m = t.match(/^each player returns all ([a-z ]+?) cards from their graveyard to their hand$/i))) {
    if (!new RegExp(`^${ANY_WORD}(?: or ${ANY_WORD})?$`, 'i').test(m[1])) return null;
    return { effects: [{ kind: 'graveyard-zone-each', scope: 'all', filter: m[1].toLowerCase(), to: 'hand' }], requirements: [] };
  }
  // ---- Immortal Servitude: "Return each creature card with mana value X from your graveyard to the battlefield." ----
  if ((m = t.match(new RegExp(`^(?:return|put) (?:each|all) (${BF_WORD}(?: or ${BF_WORD})?) cards? with mana value (x|\\d+)( or less)? from your graveyard (?:to|onto) the battlefield$`, 'i')))) {
    if (/\bland\b/i.test(m[1])) return null;
    return { effects: [{ kind: 'b125A-gy-mv-return', words: m[1].toLowerCase(), value: /^x$/i.test(m[2]) ? 'X' : Number(m[2]), orLess: !!m[3] }], requirements: [] };
  }
  // ---- Sea Drake / Kazandu Stomper ----
  if ((m = t.match(/^return (two|up to two) (target )?lands you control to their owner's hand$/i))) {
    const bind = `multi${reqCount}`, upTo = /^up to/i.test(m[1]);
    if (m[2]) {
      if (upTo) return null;
      return { effects: [{ kind: 'bounce-many', bind }], requirements: [{ kind: 'multi-target', bind, scope: 'target land you control', min: 2, max: 2, label: 'Choose two target lands you control' }] };
    }
    return { effects: [{ kind: 'b125A-bounce-chosen', bind }], requirements: [{ kind: 'card-selection', bind, filter: 'land', amount: 2, upTo: true, label: 'lands you control to return to your hand' }] };
  }
  // ---- Flame Sweep ----
  if ((m = t.match(/^(?:.+?) deals (\d+|one|two|three|four) damage to each creature except for creatures you control with flying$/i))) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUM[m[1].toLowerCase()];
    return { effects: [{ kind: 'b125A-damage-except', amount: n, sourceName }], requirements: [] };
  }
  return null;
}

/** Scope -> players. */
function playersFor(game, controllerId, scope) {
  const all = alive(game);
  return scope === 'you' ? all.filter(p => p.playerId === controllerId) : scope === 'opponents' ? all.filter(p => p.playerId !== controllerId) : all;
}

export function applyB125A(game, controllerId, effect, bindings, notes, emit, run) {
  if (effect.kind === 'b125A-tap-set') {
    let n = 0;
    for (const p of playersFor(game, controllerId, effect.scope))
      for (const c of p.deck?.battlefield || []) {
        if (effect.other && c.instanceId === bindings.sourceId) continue;
        if (!cardMatchesFilter(game, c, effect.filter)) continue;
        setTapped(c, !!effect.tap);
        n++;
      }
    notes.push(`${n} permanent${n === 1 ? '' : 's'} ${effect.tap ? 'tap' : 'untap'}.`);
    return;
  }
  if (effect.kind === 'b125A-restrict-set') {
    let n = 0;
    for (const p of playersFor(game, controllerId, effect.scope))
      for (const c of p.deck?.battlefield || []) {
        if (!/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''))) continue;
        if (!cardMatchesFilter(game, c, effect.filter)) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: effect.restriction, expires: 'cleanup' }];
        n++;
      }
    notes.push(`${n} creature${n === 1 ? '' : 's'} can't ${effect.restriction === 'cant-attack' ? 'attack' : 'block'} this turn.`);
    return;
  }
  if (effect.kind === 'b125A-bounce-chosen') {
    const chosen = bindings[effect.bind];
    const ids = [].concat(chosen && !Array.isArray(chosen) && typeof chosen === 'object' ? (chosen[controllerId] || []) : chosen || []);
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      moveCard(game, id, 'hand', { onEvent: emit }); n++;
    }
    notes.push(n ? `${n} land${n === 1 ? '' : 's'} return to hand.` : 'No land returns to hand.');
    return;
  }
  if (effect.kind === 'b125A-gy-mv-return') {
    const p = (game.players || []).find(x => x.playerId === controllerId);
    const limit = effect.value === 'X' ? Number(bindings.X || 0) : effect.value;
    const cards = (p?.deck?.graveyard || []).filter(c => {
      const d = definitionFor(game, c), mv = Number(d?.manaValue ?? d?.cmc ?? 0);
      return cardFitsWords(d, effect.words) && (effect.orLess ? mv <= limit : mv === limit);
    });
    for (const c of cards) moveCard(game, c.instanceId, 'battlefield', { controllerId, onEvent: emit });
    bindings.lastMoved = cards.map(c => c.instanceId).filter(id => locateCardInGame(game, id)?.zone === 'battlefield');
    notes.push(`${cards.length} card${cards.length === 1 ? '' : 's'} return from the graveyard to the battlefield.`);
    return;
  }
  if (effect.kind === 'b125A-damage-except') {
    bindings.__b125Aself = controllerId;
    notes.push(...run([
      { kind: 'damage-each', amount: effect.amount, creatures: 'opponents', filter: 'creature', players: null, sourceName: effect.sourceName },
      { kind: 'damage-each', amount: effect.amount, creatures: 'bound', creaturesBind: '__b125Aself', filter: 'creature|nokeyword:flying', players: null, sourceName: effect.sourceName }
    ]));
  }
}

/** effects.js post-pass: a graveyard choice made before a surveil can't include the card the surveil puts there, so those stay by hand. */
export function surveilBeforeB125A(effects) {
  let seen = false;
  for (const e of effects) {
    if (e.kind === 'surveil' || (e.kind === 'manifest' && e.dreadBind)) seen = true;   // batch 15 review: manifest dread also puts a card in the graveyard first
    if (e.b125A && seen) return true;
  }
  return false;
}
export { cardFitsWords, cardHasKeyword };
