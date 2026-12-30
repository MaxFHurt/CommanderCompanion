// Card rules batch 84 (agent A): popular cards still by hand, fifth pass. All code here; other files have only hook lines.
// Every reader matches one card's whole wording (keyed on the card's name), so none can take over another card's line.
// Choices made as the spell or ability resolves (by any player) are asked by gatherB194A (hooked in ops.js).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectiveToughness, lifeFixed, cardHasKeyword } from './combat.js';
import { candidatesFor, protectedFrom } from '../game/requirements.js';
import { attach, enchantTarget } from '../game/attachments.js';
import { planMana, playerManaAvailability } from './rules.js';
import { payMana } from './transactions.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/’/g, "'").trim().replace(/\.$/, '');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const subLine = d => String(d?.typeLine || '').split('//')[0].split('—')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
const controlled = (game, pid) => fieldOf(game).filter(({ c, p }) => !c.phasedOut && (c.controllerId || p.playerId) === pid).map(x => x.c);
const allCreatures = game => fieldOf(game).filter(({ c }) => !c.phasedOut && isType(definitionFor(game, c), 'Creature')).map(x => x.c);
const apnap = game => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)); return [...all.slice(at), ...all.slice(0, at)]; };
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const one = (kind, extra = {}, reqs = []) => done([{ kind, ...extra }], reqs);
/** A compiled sub-reading with no choices of its own, or null. */
const plain = (compileFn, text, sourceName) => { const r = compileFn(text, { sourceName }); return r?.supported && !(r.requirements || []).length && r.effects?.length ? r.effects : null; };

const WHOLE = [
  ['Whirlwind Denial', /^For each spell and ability your opponents control, counter it unless its controller pays \{4\}$/i, () => one('b194A-whirlwind', { pickBind: 'whirl194A' })],
  ['Nimble Obstructionist', /^counter target activated or triggered ability you don't control$/i, () => done([{ kind: 'counter-ability', bind: 'stack0' }], [{ kind: 'stack-target', bind: 'stack0', scope: 'ability', label: "target activated or triggered ability you don't control", notYours: true }])],
  ['Temporal Extortion', /^any player may pay half their life, rounded up\. If a player does, counter Temporal Extortion$/i, () => one('b194A-extortion', { pickBind: 'extort194A' })],
  ["Faith's Reward", /^Return to the battlefield all permanent cards in your graveyard that were put there from the battlefield this turn$/i, () => one('b194A-reward', { hostBind: 'hosts194A' })],
  ['Reyhan, Last of the Abzan', /^if it had one or more \+1\/\+1 counters on it, you may put that many \+1\/\+1 counters on target creature$/i, () => done(
    [{ kind: 'condition', test: 'chosen', bind: 'mayDo0', skip: 1 }, { kind: 'b194A-reyhan', bind: 'target0' }],
    [{ kind: 'yes-no', bind: 'mayDo0', label: 'Put that many +1/+1 counters on the creature?' }, target('target creature')])],
  ['Drafna, Founder of Lat-Nam', /^Copy target artifact spell you control$/i, () => done([{ kind: 'copy-stack', bind: 'stack0', retarget: false }], [{ kind: 'stack-target', bind: 'stack0', scope: 'spell', label: 'target artifact spell you control', spellFilter: 'artifact', yours: true }])],
  ['Azlask, the Swelling Scourge', /^Creatures you control get \+X\/\+X until end of turn, where X is the number of experience counters you have\. Scions and Spawns you control gain indestructible and annihilator 1 until end of turn$/i, (compileFn, name) => {
    const pump = plain(compileFn, 'Creatures you control get +X/+X until end of turn, where X is the number of experience counters you have.', name);
    return pump ? done([...pump, { kind: 'b194A-azlask' }]) : null;
  }],
  ['Iroh, Dragon of the West', /^each creature you control with a counter on it gains firebending 2 until end of turn$/i, () => one('b194A-iroh')],
  ['Plague of Vermin', /^Starting with you, each player may pay any amount of life\. Repeat this process until no one pays life\. Each player creates a 1\/1 black Rat creature token for each 1 life they paid this way$/i, (compileFn, name) => {
    const rat = plain(compileFn, 'Create a 1/1 black Rat creature token.', name);
    return rat ? one('b194A-vermin', { token: rat, pickBind: 'vermin194A' }) : null;
  }],
  ['Mog, Moogle Warrior', /^each player may discard a card\. Each player who discarded a card this way draws a card\. If a creature card was discarded this way, you create a 1\/2 white Moogle creature token with lifelink\. Then if a noncreature card was discarded this way, put a \+1\/\+1 counter on each Moogle you control$/i, (compileFn, name) => {
    const token = plain(compileFn, 'Create a 1/2 white Moogle creature token with lifelink.', name), counters = plain(compileFn, 'Put a +1/+1 counter on each Moogle you control.', name);
    return token && counters ? one('b194A-mog', { token, counters, pickBind: 'mog194A' }) : null;
  }],
  ['Zero Point Ballad', /^Destroy all creatures with toughness X or less\. You lose X life\. If X is 6 or more, return a creature card put into a graveyard this way to the battlefield under your control$/i, () => one('b194A-ballad', { pickBind: 'ballad194A' })],
  ['Mythos of Snapdax', /^Each player chooses an artifact, a creature, an enchantment, and a planeswalker from among the nonland permanents they control, then sacrifices the rest\. If \{B\}\{R\} was spent to cast this spell, you choose the permanents for each player instead$/i, () => one('b194A-snapdax', { pickBind: 'snapdax194A' })],
  ['Mutinous Massacre', /^Choose odd or even\. Destroy each creature with mana value of the chosen quality\. Then gain control of all creatures until end of turn\. Untap them\. They gain haste until end of turn$/i, () => one('b194A-massacre', { pickBind: 'massacre194A' })],
  ['Nissa, Steward of Elements', /^Look at the top card of your library\. If it's a land card or a creature card with mana value less than or equal to the number of loyalty counters on Nissa, you may put that card onto the battlefield$/i, () => one('b194A-nissa', { pickBind: 'nissa194A' })],
  // The generic reading is right but its scope "target lands you control" offers no land (requirements.js): the singular does.
  ['Nissa, Steward of Elements', /^Untap up to two target lands you control\. They become 5\/5 Elemental creatures with flying and haste until end of turn\. They're still lands$/i, (compileFn) => {
    const r = compileFn("Untap up to two target lands you control. They become 5/5 Elemental creatures with flying and haste until end of turn. They're still lands.", { sourceName: 'SELFNAME' });
    return r?.supported ? done(r.effects, r.requirements.map(x => ({ ...x, scope: x.scope.replace(/\blands\b/, 'land') }))) : null;
  }],
  ['Charitable Levy', /^put a collection counter on this enchantment\. Then if there are three or more collection counters on it, sacrifice it\. If you do, draw a card, then you may search your library for a Plains card, put it onto the battlefield tapped, then shuffle$/i, (compileFn, name) => {
    const counter = plain(compileFn, 'Put a collection counter on this enchantment.', name), draw = plain(compileFn, 'Draw a card.', name);
    return counter && draw ? one('b194A-levy', { counter, draw, pickBind: 'levy194A' }) : null;
  }],
  ['Imposing Grandeur', /^Each player may discard their hand and draw cards equal to the greatest mana value of a commander they own on the battlefield or in the command zone$/i, () => one('b194A-grandeur', { pickBind: 'grandeur194A' })],
  ["Gix's Command", /^Put two \+1\/\+1 counters on up to one creature\. It gains lifelink until end of turn$/i, () => one('b194A-gix', { pickBind: 'gix194A' })],
  ['Elrond, Master of Healing', /^put a \+1\/\+1 counter on each of up to X target creatures, where X is the number of cards looked at while scrying this way$/i, () => done(
    [{ kind: 'b194A-elrond', bind: 'multi0' }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target creatures', min: 0, max: 'X', xExpr: { kind: 'binding', bind: 'eventLooked' }, label: 'Choose up to X creatures (X is the number of cards you looked at)' }])],
  ['Ochre Jelly', /^if it had two or more \+1\/\+1 counters on it, create a token that's a copy of it at the beginning of the next end step\. The token enters with half that many \+1\/\+1 counters on it, rounded down$/i, () => one('b194A-jelly')],
  ['Mass of Mysteries', /^another target Elemental you control gains myriad until end of turn$/i, () => done([{ kind: 'grant-keyword', bind: 'target0', keyword: 'myriad', enabled: true, expires: 'cleanup' }], [target('target elemental creature you control', 'target0', { notSource: true, label: 'another target Elemental you control' })])],
  ['Waltz of Rage', /^Target creature you control deals damage equal to its power to each other creature\. Until end of turn, whenever a creature you control dies, exile the top card of your library\. You may play it until the end of your next turn$/i, (compileFn, name) => {
    const hit = compileFn('Target creature you control deals damage equal to its power to each other creature.', { sourceName: name });
    const exile = plain(compileFn, 'Exile the top card of your library. You may play it until the end of your next turn.', name);
    return hit?.supported && exile ? done([...hit.effects, { kind: 'b128C-watch', ev: 'dies', repeat: true, mine: true, effects: exile }], hit.requirements) : null;
  }],
];

export function wholeB194A(text, compileFn, sourceName = '') {
  if (!sourceName) return null;
  const s = norm(text);
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(compileFn, sourceName);
  return null;
}

/** effects.js: a cast trigger is read on its own; it is not part of what the spell does as it resolves. */
export function stripCastLineB194A(text) {
  const s = String(text);
  return /^When you cast this spell, any player may pay half their life, rounded up\. If a player does, counter Temporal Extortion\.\n/.test(s) ? s.slice(s.indexOf('\n') + 1) : s;
}

/** keyword-triggers-b49.js: annihilator (Azlask) or myriad (Mass of Mysteries) given for a while is read like a printed one. */
export function grantedAnnihilatorB194A(card) {
  const lines = (card?.temporaryEffects || []).filter(e => e?.kind === 'keyword' && e.enabled !== false && /^(?:annihilator \d+|myriad)$/i.test(String(e.keyword || ''))).map(e => e.keyword.replace(/^[am]/, c => c.toUpperCase()));
  return lines.length ? `\n${lines.join('\n')}` : '';
}

/** triggers.js: Reyhan's "dies or is put into the command zone", only for a creature that had a +1/+1 counter. */
export function triggerMatchB194A(game, row, t, event) {
  // Elrond's second ability never fired: the general subject reader does not know "a creature you control with a +1/+1 counter on it" here.
  if (row.definition?.name === 'Elrond, Master of Healing' && /^Whenever a creature you control with a \+1\/\+1 counter on it becomes the target of a spell or ability an opponent controls$/i.test(t)) {
    if (event.type !== 'becomes-target' || event.byPlayerId === row.player.playerId) return false;
    const h = onField(game, event.sourceId);
    return !!h && (h.card.controllerId || h.player.playerId) === row.player.playerId && isType(definitionFor(game, h.card), 'Creature') && Number(h.card.counters?.['+1/+1'] || 0) > 0;
  }
  if (!/^Whenever a creature you control dies or is put into the command zone$/i.test(t)) return undefined;
  const moved = event.type === 'dies' || (event.type === 'leaves-battlefield' && /^command(?:Zone)?$/.test(event.destination || ''));
  return moved && event.controllerId === row.player.playerId && /\bCreature\b/.test(event.typeLine || '') && Number(event.last?.counters?.['+1/+1'] || 0) > 0;
}

// --- Auras returning from a graveyard (the same rule as b193A: the host is chosen before anything moves) -----------------------
const isAura = d => /\bAura\b/.test(subLine(d));
function auraHosts(game, card, pid) {
  const def = definitionFor(game, card), want = enchantTarget(def), who = playerOf(game, pid);
  if (/^(?:player|opponent)$/.test(want)) return living(game).filter(p => want === 'player' || p.playerId !== pid).map(p => ({ id: p.playerId, label: p.displayName }));
  if (/graveyard/.test(want)) return [];
  return candidatesFor(game, { kind: 'choose-permanent', scope: `target ${want}` }, who, card).filter(r => {
    const h = onField(game, r.id);
    return h && !protectedFrom(game, h.card, { ...card, controllerId: pid, ...def });
  });
}
const rewardCards = (game, pid) => (playerOf(game, pid)?.deck.graveyard || []).filter(c => c.fromBattlefieldTurn === game.turnNumber && !c.token && /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/.test(head(definitionFor(game, c))));

// --- Choices made as it resolves (ops.js) ---------------------------------------------------------------------------------------
const lethalShield = (game, c) => cardHasKeyword(c, definitionFor(game, c), 'indestructible', game) || Number(c.counters?.shield || 0) > 0;
const balladTargets = (game, X) => allCreatures(game).filter(c => effectiveToughness(c, definitionFor(game, c), game) <= X);
const commanderMv = (game, p) => {
  const mine = new Set((p.commanders || []).map(k => k.cardId));
  const cards = [...(p.deck.commandZone || []), ...fieldOf(game).map(x => x.c)].filter(c => !c.token && mine.has(c.definitionId) && (c.ownerId || p.playerId) === p.playerId);
  return Math.max(0, ...cards.map(c => mv(game.cardDefinitions?.[c.definitionId] || definitionFor(game, c))));
};
const SNAPDAX = ['Artifact', 'Creature', 'Enchantment', 'Planeswalker'];
const nonland = (game, pid) => controlled(game, pid).filter(c => !isType(definitionFor(game, c), 'Land'));

export function gatherB194A(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b194A-'))) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b194A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    const many = (key, who, prompt, options, min, max, extra = {}) => [].concat(max > 0 ? ask(`b194A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-many', private: true, source, title: source, prompt, options, min: Math.min(min, max), max, ...extra })) || [] : []);
    const number = (key, who, prompt, max) => max > 0 ? Math.max(0, Math.min(max, Number(ask(`b194A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'number', source, title: source, prompt, min: 0, max }))) || 0)) : 0;
    const yesNo = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];
    switch (e.kind) {
      case 'b194A-whirlwind': {
        // Each spell and ability is paid for on its own; its controller says which ones they pay {4} for.
        const paid = {};
        for (const p of apnap(game)) {
          if (p.playerId === you.playerId) continue;
          const theirs = (game.stack || []).filter(x => x.controllerId === p.playerId);
          if (!theirs.length) continue;
          let can = 0;
          while (can < theirs.length && planMana(playerManaAvailability(p, game), `{${4 * (can + 1)}}`, 0, { lifeAvailable: 0 }).ok) can++;
          paid[p.playerId] = many(`whirl:${p.playerId}`, p, 'Pay {4} for which of your spells and abilities? The others are countered.', theirs.map(x => ({ id: x.id, label: x.label || nameOf(game, x.card) || 'Ability' })), 0, can, { private: false });
        }
        bindings[e.pickBind] = paid;
        break;
      }
      case 'b194A-extortion': {
        let payer = null;
        for (const p of apnap(game)) {
          const half = Math.ceil(Number(p.life || 0) / 2);
          if (half <= 0 || lifeFixed(game, p)) continue;
          if (choose(`extort:${p.playerId}`, p, `Pay ${half} life (half your life) to counter ${source}?`, yesNo, { private: false }) === 'yes') { payer = p.playerId; break; }
        }
        bindings[e.pickBind] = payer;
        break;
      }
      case 'b194A-reward': {
        const hosts = {};
        for (const c of rewardCards(game, you.playerId)) {
          if (!isAura(definitionFor(game, c))) continue;
          const rows = auraHosts(game, c, you.playerId);
          if (rows.length) hosts[c.instanceId] = rows.length === 1 ? rows[0].id : choose(`aura:${c.instanceId}`, you, `Attach ${nameOf(game, c)} to what?`, rows, { private: false });
        }
        bindings[e.hostBind] = hosts;
        break;
      }
      case 'b194A-vermin': {
        // Round after round, starting with you, until a round in which nobody pays.
        const at = apnap(game), from = Math.max(0, at.findIndex(p => p.playerId === you.playerId)), order = [...at.slice(from), ...at.slice(0, from)];
        const paid = {};
        for (let round = 0; round < 100; round++) {
          let any = false;
          for (const p of order) {
            if (lifeFixed(game, p)) continue;
            const left = Number(p.life || 0) - (paid[p.playerId] || 0);
            const n = number(`vermin:${round}:${p.playerId}`, p, `Pay any amount of life (round ${round + 1}): one 1/1 Rat for each life. You have ${left}.`, left);
            if (n > 0) { paid[p.playerId] = (paid[p.playerId] || 0) + n; any = true; }
          }
          if (!any) break;
        }
        bindings[e.pickBind] = paid;
        break;
      }
      case 'b194A-mog': {
        const picks = {};
        for (const p of apnap(game)) {
          const rows = p.deck.hand || [];
          const got = many(`mog:${p.playerId}`, p, 'You may discard a card: if you do, you draw a card.', rows.map(opt), 0, Math.min(1, rows.length));
          if (got.length) picks[p.playerId] = got[0];
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b194A-ballad': {
        const X = Math.max(0, Number(bindings.X || 0));
        if (X < 6) break;
        // The creature cards this is about to put into graveyards: not tokens, not ones that survive.
        const rows = balladTargets(game, X).filter(c => !c.token && !lethalShield(game, c));
        if (rows.length) bindings[e.pickBind] = rows.length === 1 ? rows[0].instanceId : choose('ballad', you, 'Return which of the destroyed creature cards to the battlefield under your control?', rows.map(opt), { private: false });
        break;
      }
      case 'b194A-snapdax': {
        const spent = bindings.colorsSpentB190C || [], mine = spent.includes('B') && spent.includes('R');
        const keep = [];
        for (const p of apnap(game)) {
          const field = nonland(game, p.playerId);
          for (const type of SNAPDAX) {
            const rows = field.filter(c => isType(definitionFor(game, c), type));
            if (!rows.length) continue;
            const who = mine ? you : p;
            keep.push(rows.length === 1 ? rows[0].instanceId : choose(`snapdax:${p.playerId}:${type}`, who, `${mine && p.playerId !== you.playerId ? `${p.displayName}: k` : 'K'}eep which ${type.toLowerCase()}? Every nonland permanent not chosen is sacrificed.`, rows.map(opt), { private: false }));
          }
        }
        bindings[e.pickBind] = keep;
        break;
      }
      case 'b194A-massacre': {
        bindings[e.pickBind] = choose('parity', you, 'Choose odd or even: every creature with mana value of that kind is destroyed.', [{ id: 'odd', label: 'Odd' }, { id: 'even', label: 'Even (zero is even)' }], { private: false });
        break;
      }
      case 'b194A-nissa': {
        const c = you.deck.remainingLibrary[0]; if (!c) break;
        const d = definitionFor(game, c), src = locateCardInGame(game, bindings.sourceId), loyalty = Number(src?.card?.counters?.loyalty || 0);
        const ok = isType(d, 'Land') || (isType(d, 'Creature') && mv(d) <= loyalty);
        const pick = choose('nissa', you, `The top card of your library is ${d?.name || 'a card'}.${ok ? ' Put it onto the battlefield?' : ' It stays there.'}`, ok ? yesNo : [{ id: 'no', label: 'OK' }]);
        bindings[e.pickBind] = pick === 'yes' ? c.instanceId : null;
        break;
      }
      case 'b194A-levy': {
        // The third counter sacrifices it, then a card is drawn, and only then is the library searched (so the top card is not offered).
        const src = onField(game, bindings.sourceId);
        // A counter doubler (Doubling Season, Vorinclex) can reach three from one: ask then too.
        const doubled = controlled(game, you.playerId).some(c => /twice that many[^.\n]*counters|counters?[^.\n]*plus one|that many plus one[^.\n]*counters/i.test(String(definitionFor(game, c)?.oracleText || '')));
        if (!src || Number(src.card.counters?.collection || 0) + (doubled ? 2 : 1) < 3) break;
        const rows = you.deck.remainingLibrary.slice(1).filter(c => /\bPlains\b/.test(subLine(definitionFor(game, c))));
        if (choose('levy', you, 'Search your library for a Plains card (it enters tapped)?', yesNo) !== 'yes') break;
        bindings[e.pickBind] = { id: rows.length ? choose('levy-card', you, 'Choose a Plains card.', [...rows.map(opt), { id: 'none', label: 'Find no card' }]) : 'none' };
        break;
      }
      case 'b194A-grandeur': {
        const picks = [];
        for (const p of apnap(game)) if (choose(`grandeur:${p.playerId}`, p, `Discard your hand and draw ${commanderMv(game, p)} card${commanderMv(game, p) === 1 ? '' : 's'}?`, yesNo, { private: false }) === 'yes') picks.push(p.playerId);
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b194A-gix': {
        const rows = allCreatures(game).map(opt);
        bindings[e.pickBind] = many('gix', you, 'Put two +1/+1 counters on up to one creature; it gains lifelink.', rows, 0, Math.min(1, rows.length), { private: false });
        break;
      }
      default: break;
    }
  }
}

// --- Applying ---------------------------------------------------------------------------------------------------------------------
export function applyB194A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId), events = { onEvent: emit };
  const loseLife = (who, n) => run([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }], null, who);
  const keyword = (ids, kw) => { for (const id of ids) run([{ kind: 'grant-keyword', bind: 'kw194A', keyword: kw, enabled: true, expires: 'cleanup' }], { kw194A: id }); };
  switch (effect.kind) {
    case 'b194A-whirlwind': {
      const paid = bindings[effect.pickBind] || {};
      // Who pays for what is settled first; then everything unpaid is countered.
      const objects = (game.stack || []).filter(x => x.controllerId !== controllerId);
      const spared = new Set();
      for (const [pid, ids] of Object.entries(paid)) {
        const q = playerOf(game, pid), n = [].concat(ids).length; if (!q || !n) continue;
        const plan = planMana(playerManaAvailability(q, game), `{${4 * n}}`, 0, { lifeAvailable: 0 });
        if (!plan.ok) continue;
        payMana(game, q, plan.chosen);
        notes.push(`${q.displayName} pays {${4 * n}}.`);
        for (const id of [].concat(ids)) spared.add(id);
      }
      for (const obj of objects) {
        if (spared.has(obj.id) || !(game.stack || []).includes(obj)) continue;
        if (obj.kind === 'spell') run([{ kind: 'counter-spell', stackId: obj.id }]);
        else { game.stack.splice(game.stack.indexOf(obj), 1); notes.push(`${obj.label || 'An ability'} is countered.`); }
      }
      return;
    }
    case 'b194A-extortion': {
      const q = playerOf(game, bindings[effect.pickBind]); if (!q) return;
      const half = Math.ceil(Number(q.life || 0) / 2);
      if (half <= 0 || lifeFixed(game, q)) return;
      loseLife(q.playerId, half);
      const spell = (game.stack || []).find(x => x.kind === 'spell' && x.card?.instanceId === bindings.sourceId);
      if (spell) run([{ kind: 'counter-spell', stackId: spell.id }]);
      return;
    }
    case 'b194A-reward': {
      const hosts = bindings[effect.hostBind] || {};
      for (const card of rewardCards(game, controllerId)) {
        const d = definitionFor(game, card), n = d?.name || 'A card', host = hosts[card.instanceId];
        if (isAura(d) && !(host && (onField(game, host) || playerOf(game, host)))) { notes.push(`${n} has nothing to enchant and stays in the graveyard.`); continue; }
        moveCard(game, card.instanceId, 'battlefield', { controllerId, ...events });
        if (isAura(d)) attach(game, card.instanceId, host);
        notes.push(`${n} returns to the battlefield.`);
      }
      return;
    }
    case 'b194A-reyhan': {
      const n = Number(bindings.eventCounters?.['+1/+1'] || 0);
      if (n && onField(game, bindings[effect.bind])) run([{ kind: 'counter', bind: effect.bind, counter: '+1/+1', amount: n }]);
      return;
    }
    case 'b194A-azlask': {
      const ids = controlled(game, controllerId).filter(c => /\b(?:Scion|Spawn)\b/.test(subLine(definitionFor(game, c)))).map(c => c.instanceId);
      keyword(ids, 'indestructible');
      keyword(ids, 'annihilator 1');
      return;
    }
    case 'b194A-iroh': {
      keyword(controlled(game, controllerId).filter(c => isType(definitionFor(game, c), 'Creature') && Object.values(c.counters || {}).some(n => Number(n) > 0)).map(c => c.instanceId), 'firebending 2');
      return;
    }
    case 'b194A-vermin': {
      const paid = bindings[effect.pickBind] || {};
      const rows = apnap(game).filter(p => Number(paid[p.playerId] || 0) > 0).map(p => [p.playerId, Number(paid[p.playerId])]);
      for (const [pid, n] of rows) loseLife(pid, n);
      for (const [pid, n] of rows) run(effect.token.map(x => ({ ...x, amount: n })), null, pid);
      return;
    }
    case 'b194A-mog': {
      const picks = bindings[effect.pickBind] || {}, gone = [];
      for (const [pid, id] of Object.entries(picks)) {
        const card = (playerOf(game, pid)?.deck.hand || []).find(c => c.instanceId === id); if (!card) continue;
        gone.push({ pid, creature: isType(definitionFor(game, card), 'Creature') });
        run([{ kind: 'discard', scope: 'you', amount: 1, cardsBind: 'mogDiscard194A' }], { mogDiscard194A: [id] }, pid);
      }
      for (const { pid } of gone) run([{ kind: 'draw', scope: 'you', amount: 1 }], null, pid);
      if (gone.some(x => x.creature)) run(effect.token);
      if (gone.some(x => !x.creature)) run(effect.counters);
      return;
    }
    case 'b194A-ballad': {
      const X = Math.max(0, Number(bindings.X || 0));
      run([{ kind: 'zone-each', scope: 'all', filter: `creature|b122a-toughness<=${X}`, to: 'graveyard', destroy: true }]);
      loseLife(controllerId, X);
      const id = X >= 6 && bindings[effect.pickBind], hit = id && locateCardInGame(game, id);
      if (hit && hit.zone === 'graveyard') { moveCard(game, id, 'battlefield', { controllerId, ...events }); notes.push(`${nameOf(game, hit.card)} returns to the battlefield.`); }
      return;
    }
    case 'b194A-snapdax': {
      const keep = new Set(bindings[effect.pickBind] || []);
      const rest = apnap(game).flatMap(p => nonland(game, p.playerId).filter(c => !keep.has(c.instanceId)).map(c => ({ c, pid: p.playerId })));
      for (const { c, pid } of rest) {
        if (!onField(game, c.instanceId)) continue;
        const n = nameOf(game, c);
        moveCard(game, c.instanceId, 'graveyard', { moveReason: 'sacrifice', ...events });
        notes.push(`${playerOf(game, pid).displayName} sacrifices ${n}.`);
      }
      return;
    }
    case 'b194A-massacre': {
      const odd = bindings[effect.pickBind] === 'odd';
      const doomed = allCreatures(game).filter(c => (mv(definitionFor(game, c)) % 2 === 1) === odd).map(c => c.instanceId);
      if (doomed.length) run([{ kind: 'destroy-many', bind: 'doomed194A' }], { doomed194A: doomed });
      const left = allCreatures(game);
      for (const c of left) if ((c.controllerId || '') !== controllerId) run([{ kind: 'gain-control', bind: 'take194A', untilEndOfTurn: true }], { take194A: c.instanceId });
      for (const c of left) c.tapped = false;
      keyword(left.map(c => c.instanceId), 'haste');
      return;
    }
    case 'b194A-levy': {
      if (!onField(game, bindings.sourceId)) return;
      run(effect.counter);
      const src = onField(game, bindings.sourceId);
      if (!src || Number(src.card.counters?.collection || 0) < 3) return;
      moveCard(game, src.card.instanceId, 'graveyard', { moveReason: 'sacrifice', ...events });
      notes.push(`${nameOf(game, src.card)} is sacrificed.`);
      run(effect.draw);
      const pick = bindings[effect.pickBind]; if (!pick) return;   // chose not to search
      if (me.deck.remainingLibrary.some(c => c.instanceId === pick.id)) run([{ kind: 'library-search', bind: 'levyFound194A', text: 'search your library for a Plains card, put it onto the battlefield tapped' }], { levyFound194A: pick.id });
      run([{ kind: 'shuffle' }]);
      return;
    }
    case 'b194A-grandeur': {
      const who = (bindings[effect.pickBind] || []).map(id => playerOf(game, id)).filter(Boolean);
      const n = new Map(who.map(p => [p.playerId, commanderMv(game, p)]));
      for (const p of who) { const ids = p.deck.hand.map(c => c.instanceId); if (ids.length) run([{ kind: 'discard', scope: 'you', amount: ids.length, cardsBind: 'hand194A' }], { hand194A: ids }, p.playerId); }
      for (const p of who) if (n.get(p.playerId)) run([{ kind: 'draw', scope: 'you', amount: n.get(p.playerId) }], null, p.playerId);
      return;
    }
    case 'b194A-gix': {
      const id = [].concat(bindings[effect.pickBind] || [])[0];
      if (!onField(game, id)) return;
      run([{ kind: 'counter', bind: 'gixT194A', counter: '+1/+1', amount: 2 }], { gixT194A: id });
      keyword([id], 'lifelink');
      return;
    }
    case 'b194A-elrond': {
      for (const id of [].concat(bindings[effect.bind] || [])) if (onField(game, id)) run([{ kind: 'counter', bind: 'elrond194A', counter: '+1/+1', amount: 1 }], { elrond194A: id });
      return;
    }
    case 'b194A-jelly': {
      const n = Number(bindings.eventCounters?.['+1/+1'] || 0);
      if (n < 2) return;
      // game.delayedTriggers is where "at the beginning of the next end step" waits; the count is fixed now.
      run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b194A-jelly-token', of: bindings.eventCard || bindings.sourceId, counters: Math.floor(n / 2) }], requirements: [] }]);
      return;
    }
    case 'b194A-jelly-token': {
      if (!locateCardInGame(game, effect.of)) return;
      run([{ kind: 'copy-token', targetId: effect.of, anyZone: true }]);
      for (const id of bindings.lastCreated || []) run([{ kind: 'counter', bind: 'jelly194A', counter: '+1/+1', amount: effect.counters }], { jelly194A: id });
      return;
    }
    case 'b194A-levy': {
      if (!onField(game, bindings.sourceId)) return;
      run(effect.counter);
      const src = onField(game, bindings.sourceId);
      if (!src || Number(src.card.counters?.collection || 0) < 3) return;
      moveCard(game, src.card.instanceId, 'graveyard', { moveReason: 'sacrifice', ...events });
      notes.push(`${nameOf(game, src.card)} is sacrificed.`);
      run(effect.draw);
      const pick = bindings[effect.pickBind]; if (!pick) return;   // chose not to search
      if (me.deck.remainingLibrary.some(c => c.instanceId === pick.id)) run([{ kind: 'library-search', bind: 'levyFound194A', text: 'search your library for a Plains card, put it onto the battlefield tapped' }], { levyFound194A: pick.id });
      run([{ kind: 'shuffle' }]);
      return;
    }
    case 'b194A-grandeur': {
      const who = (bindings[effect.pickBind] || []).map(id => playerOf(game, id)).filter(Boolean);
      const n = new Map(who.map(p => [p.playerId, commanderMv(game, p)]));
      for (const p of who) { const ids = p.deck.hand.map(c => c.instanceId); if (ids.length) run([{ kind: 'discard', scope: 'you', amount: ids.length, cardsBind: 'hand194A' }], { hand194A: ids }, p.playerId); }
      for (const p of who) if (n.get(p.playerId)) run([{ kind: 'draw', scope: 'you', amount: n.get(p.playerId) }], null, p.playerId);
      return;
    }
    case 'b194A-gix': {
      const id = [].concat(bindings[effect.pickBind] || [])[0];
      if (!onField(game, id)) return;
      run([{ kind: 'counter', bind: 'gixT194A', counter: '+1/+1', amount: 2 }], { gixT194A: id });
      keyword([id], 'lifelink');
      return;
    }
    case 'b194A-elrond': {
      for (const id of [].concat(bindings[effect.bind] || [])) if (onField(game, id)) run([{ kind: 'counter', bind: 'elrond194A', counter: '+1/+1', amount: 1 }], { elrond194A: id });
      return;
    }
    case 'b194A-jelly': {
      const n = Number(bindings.eventCounters?.['+1/+1'] || 0);
      if (n < 2) return;
      // game.delayedTriggers is where "at the beginning of the next end step" waits; the count is fixed now.
      run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b194A-jelly-token', of: bindings.eventCard || bindings.sourceId, counters: Math.floor(n / 2) }], requirements: [] }]);
      return;
    }
    case 'b194A-jelly-token': {
      if (!locateCardInGame(game, effect.of)) return;
      run([{ kind: 'copy-token', targetId: effect.of, anyZone: true }]);
      for (const id of bindings.lastCreated || []) run([{ kind: 'counter', bind: 'jelly194A', counter: '+1/+1', amount: effect.counters }], { jelly194A: id });
      return;
    }
    case 'b194A-nissa': {
      const c = me.deck.remainingLibrary[0];
      if (!c || c.instanceId !== bindings[effect.pickBind]) return;
      moveCard(game, c.instanceId, 'battlefield', { controllerId, ...events });
      notes.push(`${nameOf(game, c)} is put onto the battlefield.`);
      return;
    }
    default: return;
  }
}
