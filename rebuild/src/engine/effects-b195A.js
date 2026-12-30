// Card rules batch 85 (agent A): popular cards still by hand. All code here; other files have only hook lines.
// Every reader matches one card's whole wording (keyed on the card's name), so none can take over another card's line.
// Choices made as the spell or ability resolves (by any player) are asked by gatherB195A (hooked in ops.js).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower, lifeFixed } from './combat.js';
import { candidatesFor, protectedFrom } from '../game/requirements.js';
import { attach, enchantTarget } from '../game/attachments.js';
import { cardFitsWords } from './effects-catalog.js';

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
const creaturesOf = (game, pid) => controlled(game, pid).filter(c => isType(definitionFor(game, c), 'Creature'));
const apnap = game => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)); return [...all.slice(at), ...all.slice(0, at)]; };
/** Turn order starting with this player. */
const from = (game, pid) => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === pid)); return [...all.slice(at), ...all.slice(0, at)]; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const one = (kind, extra = {}, reqs = []) => done([{ kind, ...extra }], reqs);
/** A compiled sub-reading with no choices of its own, or null. */
const plain = (compileFn, text, sourceName) => { const r = compileFn(text, { sourceName }); return r?.supported && !(r.requirements || []).length && r.effects?.length ? r.effects : null; };

const COLOUR_PAIRS = [['W', 'U'], ['U', 'B'], ['B', 'R'], ['R', 'G'], ['G', 'W'], ['W', 'B'], ['U', 'R'], ['B', 'G'], ['R', 'W'], ['G', 'U']];
const PAIR_NAMES = { WU: 'white-blue', UB: 'blue-black', BR: 'black-red', RG: 'red-green', GW: 'green-white', WB: 'white-black', UR: 'blue-red', BG: 'black-green', RW: 'red-white', GU: 'green-blue' };
const CARD_TYPES = ['Artifact', 'Creature', 'Enchantment', 'Land', 'Planeswalker', 'Battle', 'Kindred'];
const isAura = d => /\bAura\b/.test(subLine(d));

const WHOLE = [
  ['Phyrexian Dreadnought', /^sacrifice it unless you sacrifice any number of creatures with total power 12 or greater$/i, () => one('b195A-dreadnought', { pickBind: 'dread195A' })],
  ['Scrambleverse', /^For each nonland permanent, choose a player at random\. Then each player gains control of each permanent for which they were chosen\. Untap those permanents$/i, () => one('b195A-scramble')],
  ['Another Chance', /^You may mill two cards\. Then return up to two creature cards from your graveyard to your hand$/i, (compileFn, name) => {
    const mill = plain(compileFn, 'Mill two cards.', name);
    return mill ? one('b195A-another', { mill, pickBind: 'another195A' }) : null;
  }],
  ['Memories Returning', /^Reveal the top five cards of your library\. Put one of them into your hand\. Then choose an opponent\. They put one on the bottom of your library\. Then you put one into your hand\. Then they put one on the bottom of your library\. Put the other into your hand$/i, () => one('b195A-memories', { pickBind: 'memories195A' })],
  ['Niv-Mizzet Reborn', /^reveal the top ten cards of your library\. For each color pair, choose a card that's exactly those colors from among them\. Put the chosen cards into your hand and the rest on the bottom of your library in a random order$/i, () => one('b195A-niv', { pickBind: 'niv195A' })],
  ['Second Sunrise', /^Each player returns to the battlefield all artifact, creature, enchantment, and land cards in their graveyard that were put there from the battlefield this turn$/i, () => one('b195A-sunrise', { hostBind: 'sunrise195A' })],
  ['Ancient Excavation', /^Draw cards equal to the number of cards in your hand, then discard a card for each card drawn this way$/i, () => one('b195A-excavate', { pickBind: 'excavate195A' })],
  ['Muerra, Trash Tactician', /^add \{R\} or \{G\} for each Raccoon you control$/i, () => one('b195A-muerra', { pickBind: 'muerra195A' })],
  ['Capital Punishment', /^(?:Council's dilemma — )?Starting with you, each player votes for death or taxes\. Each opponent sacrifices a creature of their choice for each death vote and discards a card for each taxes vote$/i, () => one('b195A-capital', { pickBind: 'capital195A' })],
  ['Tempt with Reflections', /^(?:Tempting offer — )?Choose target creature you control\. Create a token that's a copy of that creature\. Each opponent may create a token that's a copy of that creature\. For each opponent who does, create a token that's a copy of that creature$/i, () => done(
    [{ kind: 'b195A-tempt', bind: 'target0', pickBind: 'tempt195A' }], [target('target creature you control')])],
  ['Full Flowering', /^Populate X times$/i, () => one('b195A-flowering', { pickBind: 'flowering195A' })],
  ['Sensational Spider-Man', /^tap target creature defending player controls and put a stun counter on it\. Then you may remove up to three stun counters from among all permanents\. Draw cards equal to the number of stun counters removed this way$/i, (compileFn, name) => {
    const tap = compileFn('Tap target creature defending player controls and put a stun counter on it.', { sourceName: name });
    return tap?.supported ? done([...tap.effects, { kind: 'b195A-spider', bind: 'target0', pickBind: 'spider195A' }], tap.requirements) : null;
  }],
  ['Aven Courier', /^choose a counter on a permanent you control\. Put a counter of that kind on target permanent you control if it doesn't have a counter of that kind on it$/i, () => done(
    [{ kind: 'b195A-courier', bind: 'target0', pickBind: 'courier195A' }], [target('target permanent you control')])],
  ['Six-Sided Die', /^Choose target creature\. Roll a six-sided die\.¦1-1¦It has base toughness 1 until end of turn\.¦2-2¦Put two -1\/-1 counters on it\.¦3-3¦Six-Sided Die deals 3 damage to it and you gain 3 life\.¦4-4¦It gets -4\/-4 until end of turn\.¦5-5¦Destroy it\.¦6-6¦Exile it$/i, (compileFn, name) => {
    const rows = ['Put two -1/-1 counters on target creature.', `${name} deals 3 damage to target creature and you gain 3 life.`, 'Target creature gets -4/-4 until end of turn.', 'Destroy target creature.', 'Exile target creature.']
      .map(t => compileFn(t, { sourceName: name }));
    if (!rows.every(r => r?.supported && r.requirements.length === 1 && r.requirements[0].bind === 'target0')) return null;
    return done([{ kind: 'roll-die', sides: 6 }, { kind: 'b195A-sixdie', bind: 'target0', rows: rows.map(r => r.effects) }], [target('target creature')]);
  }],
  ['Kiora, Master of the Depths', /^Untap up to one target creature and up to one target land$/i, () => done(
    [{ kind: 'untap', bind: 'target0', optionalTarget: true }, { kind: 'untap', bind: 'target1', optionalTarget: true }],
    [target('target creature', 'target0', { optional: true }), target('target land', 'target1', { optional: true })])],
  ['Over the Edge', /^Target creature you control explores, then it explores again$/i, () => done(
    [{ kind: 'b195A-explore-twice', bind: 'target0', pickBind: 'edge195A' }], [target('target creature you control')])],
  ['Archfiend of Spite', /^that source's controller loses that much life unless they sacrifice that many permanents of their choice$/i, () => one('b195A-spite', { pickBind: 'spite195A' })],
  ["Shirei, Shizo's Caretaker", /^(?:you may )?return that card to the battlefield at the beginning of the next end step if Shirei is still on the battlefield$/i, () => one('b195A-shirei')],
  ['Zurgo and Ojutai', /^look at the top three cards of your library\. Put one of them into your hand and the rest on the bottom of your library in any order\. You may return one of those Dragons to its owner's hand$/i, () => one('b195A-zurgo', { pickBind: 'zurgo195A' })],
  ['Reality Scramble', /^Put target permanent you own on the bottom of your library\. Reveal cards from the top of your library until you reveal a card that shares a card type with that permanent\. Put that card onto the battlefield and the rest on the bottom of your library in a random order$/i, () => done(
    [{ kind: 'b195A-scrambled', bind: 'target0', pickBind: 'scrambled195A' }], [target('target permanent you own')])],
  ['Gollum, Scheming Guide', /^look at the top two cards of your library, put them back in any order, then choose land or nonland\. An opponent guesses whether the top card of your library is the chosen kind\. Reveal that card\. If they guessed right, remove Gollum from combat\. Otherwise, you draw a card and Gollum can't be blocked this turn$/i, (compileFn, name) => {
    const sneak = plain(compileFn, `${name} can't be blocked this turn.`, name);
    return sneak ? one('b195A-gollum', { sneak, pickBind: 'gollum195A' }) : null;
  }],
  ['Kaya, Intangible Slayer', /^You draw two cards\. Then each opponent may scry 1$/i, () => one('b195A-kaya-scry', { pickBind: 'kaya195A' })],
  ['Kaya, Intangible Slayer', /^Exile target creature or enchantment\. If it wasn't an Aura, create a token that's a copy of it, except it's a 1\/1 white Spirit creature with flying in addition to its other types$/i, () => done(
    [{ kind: 'b195A-kaya-exile', bind: 'target0' }], [target('target creature or enchantment')])],
  ['Contractual Safeguard', /^(?:Addendum — )?If you cast this spell during your main phase, put a shield counter on a creature you control\.\s+Choose a kind of counter on a creature you control\. Put a counter of that kind on each other creature you control$/i, () => one('b195A-safeguard', { pickBind: 'safeguard195A' })],
];

export function wholeB195A(text, compileFn, sourceName = '') {
  if (!sourceName) return null;
  const s = norm(text).replace(/\s*\n\s*/g, ' ');
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(compileFn, sourceName);
  return null;
}

/** triggers.js: Archfiend of Spite (any damage to it from a source an opponent controls, combat or not). */
export function triggerMatchB195A(game, row, t, event) {
  if (row.definition?.name !== 'Archfiend of Spite' || !/^Whenever a source an opponent controls deals damage to this creature$/i.test(t)) return undefined;
  return (event.type === 'damage-permanent' || event.type === 'combat-damage-creature') && event.targetId === row.card.instanceId
    && Number(event.amount || 0) > 0 && !!event.controllerId && event.controllerId !== row.player.playerId;
}

/** triggers.js: the Dragons that hit one player at the same time make ONE Zurgo and Ojutai trigger (it was one per Dragon). */
export function batchB195A(game, row, ability, event) {
  if (row.definition?.name !== 'Zurgo and Ojutai' || event.type !== 'combat-damage-player') return false;
  const waiting = (game.pendingTriggers || []).find(r => r.sourceId === row.card.instanceId && r.abilityId === ability.id && r.event?.type === event.type && !r.onStack && r.event?.playerId === event.playerId);
  if (waiting) waiting.event.cardIds = [...(waiting.event.cardIds || [waiting.event.sourceId]), event.sourceId];
  return !!waiting;
}

function auraHosts(game, card, pid) {
  const def = definitionFor(game, card), want = enchantTarget(def), who = playerOf(game, pid);
  if (/^(?:player|opponent)$/.test(want)) return living(game).filter(p => want === 'player' || p.playerId !== pid).map(p => ({ id: p.playerId, label: p.displayName }));
  if (/graveyard/.test(want)) return [];
  return candidatesFor(game, { kind: 'choose-permanent', scope: `target ${want}` }, who, card).filter(r => {
    const h = onField(game, r.id);
    return h && !protectedFrom(game, h.card, { ...card, controllerId: pid, ...def });
  });
}
const sunriseCards = (game, p) => (p.deck.graveyard || []).filter(c => c.fromBattlefieldTurn === game.turnNumber && !c.token && /\b(?:Artifact|Creature|Enchantment|Land)\b/.test(head(definitionFor(game, c))));
const cardTypes = d => CARD_TYPES.filter(t => isType(d, t));
/** Reality Scramble: the card the reveal will stop at, once the target is on the bottom. */
function scrambleFind(game, permanent) {
  const types = cardTypes(definitionFor(game, permanent)), owner = playerOf(game, permanent.ownerId);
  if (!owner) return { owner: null, types };
  const library = [...owner.deck.remainingLibrary, ...(permanent.token ? [] : [permanent])];
  return { owner, types, card: library.find(c => cardTypes(definitionFor(game, c)).some(t => types.includes(t))) || null };
}
const myTokens = (game, pid) => creaturesOf(game, pid).filter(c => c.token);

// --- Choices made as it resolves (ops.js) ---------------------------------------------------------------------------------------
export function gatherB195A(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b195A-'))) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b195A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    const many = (key, who, prompt, options, min, max, extra = {}) => [].concat(max > 0 ? ask(`b195A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-many', private: true, source, title: source, prompt, options, min: Math.min(min, max), max, ...extra })) || [] : []);
    const number = (key, who, prompt, max) => max > 0 ? Math.max(0, Math.min(max, Number(ask(`b195A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'number', source, title: source, prompt, min: 0, max }))) || 0)) : 0;
    const yesNo = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];
    const shown = { private: false };
    switch (e.kind) {
      case 'b195A-dreadnought': {
        const rows = creaturesOf(game, you.playerId).filter(c => c.instanceId !== bindings.sourceId);
        const power = c => effectivePower(c, definitionFor(game, c), game);
        bindings[e.pickBind] = rows.reduce((n, c) => n + power(c), 0) >= 12 ? many('dread', you, `Sacrifice creatures with total power 12 or more to keep ${source}. Choose less than that and ${source} is sacrificed instead (and nothing else).`, rows.map(c => ({ ...opt(c), sub: `Power ${power(c)}` })), 0, rows.length, shown) : [];
        break;
      }
      case 'b195A-another': {
        const mill = choose('mill', you, 'Mill two cards first?', yesNo, shown) === 'yes';
        const pool = [...(mill ? you.deck.remainingLibrary.slice(0, 2) : []), ...you.deck.graveyard].filter(c => isType(definitionFor(game, c), 'Creature'));
        bindings[e.pickBind] = { mill, ids: many('back', you, 'Return up to two creature cards to your hand.', pool.map(opt), 0, Math.min(2, pool.length), shown) };
        break;
      }
      case 'b195A-memories': {
        const left = you.deck.remainingLibrary.slice(0, 5), hand = [], bottom = [];
        const opponents = living(game).filter(p => p.playerId !== you.playerId);
        let opponent = null;
        for (let step = 0; step < 4 && left.length; step++) {
          const mine = step % 2 === 0;
          if (!mine && !opponent) opponent = opponents.length > 1 ? playerOf(game, choose('opponent', you, 'Choose the opponent who takes cards away.', opponents.map(p => ({ id: p.playerId, label: p.displayName })), shown)) : opponents[0] || you;
          const who = mine ? you : opponent;
          const id = left.length === 1 ? left[0].instanceId : choose(`step${step}`, who, mine ? 'Put which of the revealed cards into your hand?' : `Put which of ${you.displayName}'s revealed cards on the bottom of their library?`, left.map(opt), shown);
          (mine ? hand : bottom).push(id);
          left.splice(left.findIndex(c => c.instanceId === id), 1);
        }
        bindings[e.pickBind] = { hand: [...hand, ...left.map(c => c.instanceId)], bottom };
        break;
      }
      case 'b195A-niv': {
        const cards = you.deck.remainingLibrary.slice(0, 10), picks = [];
        for (const pair of COLOUR_PAIRS) {
          const rows = cards.filter(c => { const colors = definitionFor(game, c)?.colors || []; return colors.length === 2 && pair.every(x => colors.includes(x)); });
          if (!rows.length) continue;
          const key = pair.join('');
          picks.push(rows.length === 1 ? rows[0].instanceId : choose(`pair:${key}`, you, `Choose the ${PAIR_NAMES[key]} card to put into your hand.`, rows.map(opt), shown));
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b195A-sunrise': {
        const hosts = {};
        for (const p of apnap(game)) for (const c of sunriseCards(game, p)) {
          if (!isAura(definitionFor(game, c))) continue;
          const rows = auraHosts(game, c, p.playerId);
          if (rows.length) hosts[c.instanceId] = rows.length === 1 ? rows[0].id : choose(`aura:${c.instanceId}`, p, `Attach ${nameOf(game, c)} to what?`, rows, shown);
        }
        bindings[e.hostBind] = hosts;
        break;
      }
      case 'b195A-excavate': {
        const n = (you.deck.hand || []).length, drawn = Math.min(n, you.deck.remainingLibrary.length);
        bindings[e.pickBind] = many('discard', you, `You draw ${drawn}, then discard ${drawn}. Listed are your hand and the cards you are about to draw: choose what to discard.`, [...you.deck.hand, ...you.deck.remainingLibrary.slice(0, drawn)].map(opt), drawn, drawn);
        break;
      }
      case 'b195A-muerra': {
        const n = controlled(game, you.playerId).filter(c => cardFitsWords(definitionFor(game, c), 'Raccoon')).length;
        bindings[e.pickBind] = { n, red: number('red', you, `You add ${n} mana, one for each Raccoon. How much of it is red? The rest is green.`, n) };
        break;
      }
      case 'b195A-capital': {
        const votes = { death: 0, taxes: 0 };
        for (const p of from(game, you.playerId)) {
          const vote = choose(`vote:${p.playerId}`, p, `${p.displayName}: vote for death or taxes. (So far: death ${votes.death}, taxes ${votes.taxes}.)`, [{ id: 'death', label: 'Death' }, { id: 'taxes', label: 'Taxes' }], shown);
          votes[vote === 'taxes' ? 'taxes' : 'death']++;
        }
        const sacrifice = {}, discard = {};
        for (const p of apnap(game)) {
          if (p.playerId === you.playerId) continue;
          const creatures = creaturesOf(game, p.playerId), n = Math.min(votes.death, creatures.length);
          sacrifice[p.playerId] = n === creatures.length ? creatures.map(c => c.instanceId) : many(`sac:${p.playerId}`, p, `Sacrifice ${n} creature${n === 1 ? '' : 's'}.`, creatures.map(opt), n, n, shown);
        }
        for (const p of apnap(game)) {
          if (p.playerId === you.playerId) continue;
          const hand = p.deck.hand || [], n = Math.min(votes.taxes, hand.length);
          discard[p.playerId] = n === hand.length ? hand.map(c => c.instanceId) : many(`discard:${p.playerId}`, p, `Discard ${n} card${n === 1 ? '' : 's'}.`, hand.map(opt), n, n);
        }
        bindings[e.pickBind] = { votes, sacrifice, discard };
        break;
      }
      case 'b195A-tempt': {
        const h = onField(game, bindings[e.bind]); if (!h) break;
        const takers = [];
        for (const p of from(game, you.playerId)) if (p.playerId !== you.playerId && choose(`tempt:${p.playerId}`, p, `Tempting offer: create a copy of ${nameOf(game, h.card)} for yourself? ${you.displayName} then gets one more.`, yesNo, shown) === 'yes') takers.push(p.playerId);
        bindings[e.pickBind] = takers;
        break;
      }
      case 'b195A-flowering': {
        const rows = myTokens(game, you.playerId), X = Math.max(0, Number(bindings.X || 0)), picks = [];
        const same = rows.every(c => c.definitionId === rows[0]?.definitionId);
        for (let i = 0; i < X && rows.length; i++) picks.push(same ? rows[0].instanceId : choose(`populate:${i}`, you, `Populate ${i + 1} of ${X}: copy which creature token?`, rows.map(opt), shown));
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b195A-spider': {
        // The stun counter the ability is about to put on the target can be removed too.
        const taken = {}, picks = [];
        const count = c => Number(c.counters?.stun || 0) + (c.instanceId === bindings[e.bind] ? 1 : 0) - (taken[c.instanceId] || 0);
        for (let i = 0; i < 3; i++) {
          const rows = fieldOf(game).map(x => x.c).filter(c => !c.phasedOut && count(c) > 0);
          if (!rows.length) break;
          const id = choose(`stun:${i}`, you, `Remove a stun counter (${i + 1} of up to 3)? You draw a card for each one removed.`, [...rows.map(c => ({ ...opt(c), sub: `${count(c)} stun, ${playerOf(game, c.controllerId)?.displayName || ''}` })), { id: 'stop', label: 'Remove no more' }], shown);
          if (!id || id === 'stop') break;
          taken[id] = (taken[id] || 0) + 1; picks.push(id);
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b195A-courier': {
        const kinds = [...new Set(controlled(game, you.playerId).flatMap(c => Object.entries(c.counters || {}).filter(([, n]) => Number(n) > 0).map(([k]) => k)))];
        bindings[e.pickBind] = !kinds.length ? null : kinds.length === 1 ? kinds[0] : choose('kind', you, 'Choose a kind of counter on a permanent you control.', kinds.map(k => ({ id: k, label: k })), shown);
        break;
      }
      case 'b195A-explore-twice': {
        const choices = [];
        for (let i = 0, at = 0; i < 2; i++) {
          const card = you.deck.remainingLibrary[at];
          if (!card || isType(definitionFor(game, card), 'Land')) { choices.push(false); if (card) at++; continue; }
          const bin = choose(`explore:${i}`, you, `Explore ${i + 1} of 2: you reveal ${nameOf(game, card)}. It is not a land, so the creature gets a +1/+1 counter. Where does ${nameOf(game, card)} go?`, [{ id: 'top', label: 'Keep it on top' }, { id: 'graveyard', label: 'Into your graveyard' }], shown) === 'graveyard';
          choices.push(bin); if (bin) at++;
        }
        bindings[e.pickBind] = choices;
        break;
      }
      case 'b195A-spite': {
        const p = playerOf(game, bindings.eventController), n = Number(bindings.eventAmount || 0);
        if (!p || p.eliminated || n <= 0) break;
        const rows = controlled(game, p.playerId);
        if (rows.length < n || (!lifeFixed(game, p) && choose('how', p, `Sacrifice ${n} permanent${n === 1 ? '' : 's'}, or lose ${n} life?`, [{ id: 'sacrifice', label: `Sacrifice ${n}` }, { id: 'life', label: `Lose ${n} life` }], shown) !== 'sacrifice')) break;
        bindings[e.pickBind] = many('spite', p, `Sacrifice ${n} permanent${n === 1 ? '' : 's'}.`, rows.map(opt), n, n, shown);
        break;
      }
      case 'b195A-shirei-back': {
        const card = locateCardInGame(game, e.cardId195);
        if (card?.zone === 'graveyard' && card.card.fromBattlefieldTurn === e.since && onField(game, bindings.sourceId)?.card.enteredTurn === e.shireiTurn)
          bindings[e.pickBind] = choose('shirei', you, `Return ${nameOf(game, card.card)} to the battlefield?`, yesNo, shown);
        break;
      }
      case 'b195A-zurgo': {
        const cards = you.deck.remainingLibrary.slice(0, 3);
        const hand = cards.length > 1 ? choose('take', you, 'Put which card into your hand?', cards.map(opt)) : cards[0]?.instanceId || null;
        const rest = cards.filter(c => c.instanceId !== hand);
        const last = rest.length > 1 ? choose('bottom', you, 'Which of the other two goes to the very bottom of your library?', rest.map(opt)) : rest[0]?.instanceId;
        const dragons = [].concat(bindings.eventCardIds || bindings.eventCard || []).map(id => onField(game, id)?.card).filter(c => c && c.controllerId === you.playerId && cardFitsWords(definitionFor(game, c), 'Dragon'));
        const back = dragons.length ? choose('dragon', you, "Return one of those Dragons to its owner's hand?", [...dragons.map(opt), { id: 'none', label: 'No' }], shown) : null;
        bindings[e.pickBind] = { hand, bottom: [...rest.filter(c => c.instanceId !== last).map(c => c.instanceId), ...(last ? [last] : [])], back: back === 'none' ? null : back };
        break;
      }
      case 'b195A-scrambled': {
        const h = onField(game, bindings[e.bind]); if (!h) break;
        const { card, owner } = scrambleFind(game, h.card);
        if (!card || !isAura(definitionFor(game, card))) break;
        const rows = auraHosts(game, card, owner.playerId).filter(r => r.id !== h.card.instanceId);
        if (rows.length) bindings[e.pickBind] = rows.length === 1 ? rows[0].id : choose('host', owner, `You reveal ${nameOf(game, card)}. Attach it to what?`, rows, shown);
        break;
      }
      case 'b195A-gollum': {
        const cards = you.deck.remainingLibrary.slice(0, 2); if (!cards.length) break;
        const first = cards.length > 1 ? choose('order', you, 'Look at your top two cards: which goes on top?', cards.map(opt)) : cards[0].instanceId;
        const kind = choose('kind', you, 'Choose land or nonland.', [{ id: 'land', label: 'Land' }, { id: 'nonland', label: 'Nonland' }], shown);
        const opponents = living(game).filter(p => p.playerId !== you.playerId);
        const guesser = opponents.length > 1 ? playerOf(game, choose('guesser', you, 'Which opponent guesses?', opponents.map(p => ({ id: p.playerId, label: p.displayName })), shown)) : opponents[0];
        const guess = guesser ? choose('guess', guesser, `Is the top card of ${you.displayName}'s library a ${kind} card?`, yesNo, shown) : 'yes';
        bindings[e.pickBind] = { first, kind, guess };
        break;
      }
      case 'b195A-kaya-scry': {
        const picks = {};
        for (const p of apnap(game)) {
          if (p.playerId === you.playerId) continue;
          const card = p.deck.remainingLibrary[0]; if (!card) continue;
          picks[p.playerId] = choose(`scry:${p.playerId}`, p, `You may scry 1. The top card of your library is ${nameOf(game, card)}.`, [{ id: 'top', label: 'Scry: keep it on top' }, { id: 'bottom', label: 'Scry: put it on the bottom' }, { id: 'no', label: "Don't scry" }]);
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b195A-safeguard': {
        const creatures = creaturesOf(game, you.playerId);
        let shield = null;
        // Addendum: the shield counter is put first, so it is one of the kinds that can be chosen next.
        if (bindings.castInMain && creatures.length) shield = creatures.length === 1 ? creatures[0].instanceId : choose('shield', you, 'Addendum: put a shield counter on which creature?', creatures.map(opt), shown);
        const rows = [];
        for (const c of creatures) {
          const kinds = new Set(Object.entries(c.counters || {}).filter(([, n]) => Number(n) > 0).map(([k]) => k));
          if (c.instanceId === shield) kinds.add('shield');
          for (const k of kinds) rows.push({ ...opt(c), id: `${c.instanceId}|${k}`, label: `${k} (on ${nameOf(game, c)})` });
        }
        const pick = !rows.length ? null : rows.length === 1 ? rows[0].id : choose('counter', you, 'Choose a kind of counter on a creature you control: each other creature you control gets one.', rows, shown);
        bindings[e.pickBind] = { shield, pick };
        break;
      }
      default: break;
    }
  }
}

// --- Applying ---------------------------------------------------------------------------------------------------------------------
export function applyB195A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId), events = { onEvent: emit };
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...events, ...extra });
  const sacrifice = (ids, who = controllerId) => { for (const id of ids) if (onField(game, id)) run([{ kind: 'sacrifice', bind: 'sac195A' }], { sac195A: id }, who); };
  const counter = (id, kind) => run([{ kind: 'counter', bind: 'counter195A', counter: kind, amount: 1 }], { counter195A: id });
  const toLibraryBottom = (p, ids) => { const lib = p.deck.remainingLibrary; for (const id of ids) { const i = lib.findIndex(c => c.instanceId === id); if (i >= 0) lib.push(...lib.splice(i, 1)); } };
  const inLibrary = (p, id) => p.deck.remainingLibrary.some(c => c.instanceId === id);
  const picked = effect.pickBind ? bindings[effect.pickBind] : null;
  switch (effect.kind) {
    case 'b195A-dreadnought': {
      const rows = [].concat(picked || []).map(id => onField(game, id)?.card).filter(c => c && (c.controllerId || controllerId) === controllerId);
      if (rows.reduce((n, c) => n + effectivePower(c, definitionFor(game, c), game), 0) >= 12) sacrifice(rows.map(c => c.instanceId));
      else sacrifice([bindings.sourceId]);
      return;
    }
    case 'b195A-scramble': {
      const players = living(game);
      // Every choice is made before anything changes hands.
      const chosen = fieldOf(game).filter(({ c }) => !c.phasedOut && !isType(definitionFor(game, c), 'Land')).map(({ c, p }) => ({ id: c.instanceId, has: c.controllerId || p.playerId, to: players[Math.floor(Math.random() * players.length)].playerId }));
      for (const row of chosen) if (row.to !== row.has) run([{ kind: 'gain-control', bind: 'scr195A' }], { scr195A: row.id }, row.to);
      for (const row of chosen) if (onField(game, row.id)?.card.tapped) run([{ kind: 'untap', bind: 'scr195A' }], { scr195A: row.id }, row.to);
      return;
    }
    case 'b195A-another': {
      if (picked?.mill) run(effect.mill);
      for (const id of [].concat(picked?.ids || [])) if (me.deck.graveyard.some(c => c.instanceId === id)) { notes.push(`${nameOf(game, locateCardInGame(game, id).card)} returns to ${me.displayName}'s hand.`); move(id, 'hand'); }
      return;
    }
    case 'b195A-memories': {
      if (!picked) return;
      toLibraryBottom(me, picked.bottom);
      for (const id of picked.hand) if (inLibrary(me, id)) { notes.push(`${me.displayName} puts ${nameOf(game, locateCardInGame(game, id).card)} into their hand.`); move(id, 'hand'); }
      return;
    }
    case 'b195A-niv': {
      const revealed = me.deck.remainingLibrary.slice(0, 10).map(c => c.instanceId), take = new Set([].concat(picked || []));
      toLibraryBottom(me, shuffle(revealed.filter(id => !take.has(id))));
      for (const id of revealed) if (take.has(id)) { notes.push(`${me.displayName} puts ${nameOf(game, locateCardInGame(game, id).card)} into their hand.`); move(id, 'hand'); }
      return;
    }
    case 'b195A-sunrise': {
      const hosts = bindings[effect.hostBind] || {};
      const rows = apnap(game).flatMap(p => sunriseCards(game, p).map(card => ({ card, p })));
      for (const { card, p } of rows) {
        const d = definitionFor(game, card), n = d?.name || 'A card', host = hosts[card.instanceId];
        if (isAura(d) && !(host && (onField(game, host) || playerOf(game, host)))) { notes.push(`${n} has nothing to enchant and stays in the graveyard.`); continue; }
        move(card.instanceId, 'battlefield', { controllerId: p.playerId });
        if (isAura(d)) attach(game, card.instanceId, host);
        notes.push(`${n} returns to the battlefield under ${p.displayName}'s control.`);
      }
      return;
    }
    case 'b195A-excavate': {
      const n = me.deck.hand.length; if (!n) return;
      const drawn = Math.min(n, me.deck.remainingLibrary.length);
      run([{ kind: 'draw', scope: 'you', amount: n }]);
      if (!drawn) return;
      const inHand = [].concat(picked || []).filter(id => me.deck.hand.some(c => c.instanceId === id));
      // A replaced draw can leave a chosen card out of the hand: the newest other cards make up the number.
      for (const c of [...me.deck.hand].reverse()) if (inHand.length < drawn && !inHand.includes(c.instanceId)) inHand.push(c.instanceId);
      run([{ kind: 'discard', scope: 'you', amount: drawn, cardsBind: 'exc195A' }], { exc195A: inHand });
      return;
    }
    case 'b195A-muerra': {
      const n = Number(picked?.n || 0), red = Math.min(n, Number(picked?.red || 0));
      if (red) run([{ kind: 'add-mana', amount: red, color: 'R' }]);
      if (n - red) run([{ kind: 'add-mana', amount: n - red, color: 'G' }]);
      return;
    }
    case 'b195A-capital': {
      if (!picked) return;
      notes.push(`The vote: death ${picked.votes.death}, taxes ${picked.votes.taxes}.`);
      for (const [pid, ids] of Object.entries(picked.sacrifice)) sacrifice([].concat(ids), pid);
      for (const [pid, ids] of Object.entries(picked.discard)) {
        const list = [].concat(ids);
        if (list.length) run([{ kind: 'discard', scope: 'you', amount: list.length, cardsBind: 'cap195A' }], { cap195A: list }, pid);
      }
      return;
    }
    case 'b195A-tempt': {
      const id = bindings[effect.bind];
      if (!onField(game, id)) { notes.push('The creature is gone: no copies are made.'); return; }
      const takers = [].concat(picked || []).filter(pid => playerOf(game, pid));
      const copy = who => run([{ kind: 'copy-token', bind: 'tmp195A' }], { tmp195A: id }, who);
      copy(controllerId);
      for (const pid of takers) copy(pid);
      for (let i = 0; i < takers.length; i++) copy(controllerId);
      return;
    }
    case 'b195A-flowering': {
      for (const id of [].concat(picked || [])) if (onField(game, id)) run([{ kind: 'copy-token', bind: 'flw195A' }], { flw195A: id });
      return;
    }
    case 'b195A-spider': {
      let removed = 0;
      for (const id of [].concat(picked || [])) {
        const c = onField(game, id)?.card;
        if (!c || !(Number(c.counters?.stun || 0) > 0)) continue;
        c.counters.stun -= 1; if (!c.counters.stun) delete c.counters.stun;
        removed++;
      }
      if (removed) { notes.push(`${removed} stun counter${removed === 1 ? ' is' : 's are'} removed.`); run([{ kind: 'draw', scope: 'you', amount: removed }]); }
      return;
    }
    case 'b195A-courier': {
      const h = onField(game, bindings[effect.bind]);
      if (h && picked && !(Number(h.card.counters?.[picked] || 0) > 0)) counter(h.card.instanceId, picked);
      return;
    }
    case 'b195A-sixdie': {
      const id = bindings[effect.bind], r = Number(bindings.dieResult);
      if (!onField(game, id)) return;
      if (r === 1) run([{ kind: 'animate', bind: effect.bind, toughness: '1', addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }]);
      else run(effect.rows[r - 2] || []);
      return;
    }
    case 'b195A-explore-twice': {
      [].concat(picked || [false, false]).forEach((bin, i) => run([{ kind: 'explore', bind: effect.bind, choiceBind: `edge195A${i}` }], { [`edge195A${i}`]: !!bin }));
      return;
    }
    case 'b195A-spite': {
      const p = playerOf(game, bindings.eventController), n = Number(bindings.eventAmount || 0);
      if (!p || p.eliminated || n <= 0) return;
      const ids = [].concat(picked || []).filter(id => onField(game, id));
      if (ids.length >= n) sacrifice(ids.slice(0, n), p.playerId);
      else if (!lifeFixed(game, p)) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }], null, p.playerId);
      return;
    }
    case 'b195A-shirei': {
      // The delayed part is left here, holding which card and which Shirei it means.
      const card = locateCardInGame(game, bindings.eventCard), shirei = onField(game, bindings.sourceId);
      if (card?.zone !== 'graveyard') return;
      run([{ kind: 'delay', when: { event: 'end-step', sameTurn: true }, effects: [{ kind: 'b195A-shirei-back', pickBind: 'shirei195A', cardId195: card.card.instanceId, since: card.card.fromBattlefieldTurn, shireiTurn: shirei?.card.enteredTurn }], requirements: [] }]);
      return;
    }
    case 'b195A-shirei-back': {
      const card = locateCardInGame(game, effect.cardId195);
      if (picked !== 'yes' || !onField(game, bindings.sourceId) || card?.zone !== 'graveyard') return;
      notes.push(`${nameOf(game, card.card)} returns to the battlefield.`);
      move(effect.cardId195, 'battlefield', { controllerId });
      return;
    }
    case 'b195A-zurgo': {
      if (!picked) return;
      if (picked.hand && inLibrary(me, picked.hand)) move(picked.hand, 'hand');
      toLibraryBottom(me, picked.bottom);
      if (picked.back && onField(game, picked.back)) { notes.push(`${nameOf(game, onField(game, picked.back).card)} returns to its owner's hand.`); move(picked.back, 'hand'); }
      return;
    }
    case 'b195A-scrambled': {
      const h = onField(game, bindings[effect.bind]); if (!h) return;
      const { card, owner, types } = scrambleFind(game, h.card); if (!owner) return;
      const permanent = h.card.instanceId, n = nameOf(game, h.card);
      move(permanent, 'library');
      notes.push(`${n} goes to the bottom of ${owner.displayName}'s library.`);
      const lib = owner.deck.remainingLibrary;
      const at = card ? lib.findIndex(c => c.instanceId === card.instanceId) : -1;
      const passed = lib.slice(0, at < 0 ? lib.length : at).map(c => c.instanceId);
      let entered = false;
      if (at >= 0) {
        const d = definitionFor(game, card), host = picked;
        if (/\b(?:Instant|Sorcery)\b/.test(head(d)) || (isAura(d) && !(host && (onField(game, host) || playerOf(game, host))))) passed.push(card.instanceId);
        else {
          move(card.instanceId, 'battlefield', { controllerId: owner.playerId });
          if (isAura(d)) attach(game, card.instanceId, host);
          notes.push(`${d?.name || 'A card'} is put onto the battlefield.`);
          entered = true;
        }
      }
      if (!entered) notes.push(`No ${types.join(' or ').toLowerCase()} card can be put onto the battlefield.`);
      toLibraryBottom(owner, shuffle(passed));
      return;
    }
    case 'b195A-gollum': {
      if (!picked) return;
      const lib = me.deck.remainingLibrary, i = lib.findIndex(c => c.instanceId === picked.first);
      if (i > 0) lib.unshift(...lib.splice(i, 1));
      const card = lib[0]; if (!card) return;
      const is = isType(definitionFor(game, card), 'Land') === (picked.kind === 'land');
      const right = (picked.guess === 'yes') === is;
      notes.push(`${me.displayName} reveals ${nameOf(game, card)}: the guess was ${right ? 'right' : 'wrong'}.`);
      if (right) { if (onField(game, bindings.sourceId)) run([{ kind: 'remove-from-combat', bind: 'sourceId' }]); }
      else { run([{ kind: 'draw', scope: 'you', amount: 1 }]); if (onField(game, bindings.sourceId)) run(effect.sneak); }
      return;
    }
    case 'b195A-kaya-scry': {
      run([{ kind: 'draw', scope: 'you', amount: 2 }]);
      for (const [pid, where] of Object.entries(picked || {})) {
        const card = playerOf(game, pid)?.deck.remainingLibrary[0];
        if (!card || where === 'no') continue;
        run([{ kind: 'scry', scope: 'you', amount: 1, bind: 'kay195A' }], { kay195A: where === 'bottom' ? { top: [], bottom: [card.instanceId] } : { top: [card.instanceId], bottom: [] } }, pid);
      }
      return;
    }
    case 'b195A-kaya-exile': {
      const h = onField(game, bindings[effect.bind]); if (!h) return;
      const d = definitionFor(game, h.card), aura = isAura(d), n = d?.name || 'Spirit';
      const [types, subs] = String(d?.typeLine || '').split('//')[0].split('—').map(x => x.trim());
      const words = (types || '').replace(/^Token\s+/, '');
      const typeLine = `Token ${/\bCreature\b/.test(words) ? words : `${words} Creature`} — ${[...new Set([...(subs ? subs.split(/\s+/) : []), 'Spirit'])].join(' ')}`;
      const keywords = [...new Set([...(d?.keywords || []), 'Flying'])], oracleText = d?.oracleText || '';
      run([{ kind: 'exile', bind: effect.bind }]);
      if (!aura) run([{ kind: 'create-token', amount: 1, name: n, typeLine, power: 1, toughness: 1, colors: ['W'], keywords, oracleText }]);
      return;
    }
    case 'b195A-safeguard': {
      if (!picked) return;
      if (picked.shield && onField(game, picked.shield)) counter(picked.shield, 'shield');
      const [fromId, kind] = String(picked.pick || '').split('|');
      const h = fromId && onField(game, fromId);
      if (!h || !(Number(h.card.counters?.[kind] || 0) > 0)) return;
      for (const c of creaturesOf(game, controllerId)) if (c.instanceId !== fromId) counter(c.instanceId, kind);
      return;
    }
    default: return;
  }
}
