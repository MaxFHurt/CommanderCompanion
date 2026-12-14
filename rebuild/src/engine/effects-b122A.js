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
import { numberFromText, compileEffectText, cardMatchesFilter } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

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
const single = (r, kind) => r && r.supported && !r.requirements.length && !r.unsupported.length && r.effects.length === 1 && r.effects[0].kind === kind ? r.effects[0] : null;

export function compileB122A(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  const self = `(?:this spell|this creature|it|${esc(sourceName)})`;
  let m;
  // "Create a tapped 1/1 black Rat creature token for each creature card in your graveyard"
  if ((m = t.match(/^create a tapped (\d+\/\d+ [^.]*? creature token) for each (.+)$/i))) {
    const tok = single(compileEffectText(`Create a ${m[1]} for each ${m[2]}.`, { sourceName }), 'create-token');
    return tok && tok.amount && typeof tok.amount === 'object' ? { effects: [{ ...tok, tapped: true }], requirements: [] } : null;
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
  // "Sacrifice this token." (the end-step trigger a token carries: Spark Elemental, Lightning Rager)
  if (/^sacrifice this token$/i.test(t)) return { effects: [{ kind: 'sacrifice', bind: 'sourceId' }], requirements: [] };
  // "Destroy all other permanents except for lands and tokens" (Elspeth Tirel)
  if (/^destroy all other permanents except for lands and tokens$/i.test(t))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'nonland permanent|nontoken', to: 'graveyard', destroy: true, notSource: true }], requirements: [] };
  // "Destroy all creatures with toughness 4 or greater" (Citywide Bust)
  if ((m = t.match(/^destroy all creatures with (power|toughness) (\d+) or (greater|less)$/i)))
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
