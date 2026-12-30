// Card rules batch 86 (agent A): popular cards still by hand. All code here; other files have only hook lines.
// Every reader matches one card's whole wording (keyed on the card's name), so none can take over another card's line.
// Choices and random results made as the spell or ability resolves are asked by gatherB196A (hooked in ops.js); a random
// result is rolled when its question is first built and travels back in the answer, so a replay never rolls it again.
import { definitionFor, locateCardInGame, moveCard, copyableDef } from './effects.js';
import { effectivePower, cardHasKeyword, lifeFixed } from './combat.js';
import { protectionsOf } from '../game/requirements.js';
import { cardFitsWords } from './effects-catalog.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s*\n\s*/g, ' ').replace(/[ \t]+/g, ' ').replace(/’/g, "'").trim().replace(/\.$/, '');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
const controlled = (game, pid) => fieldOf(game).filter(({ c, p }) => !c.phasedOut && (c.controllerId || p.playerId) === pid).map(x => x.c);
const creaturesOf = (game, pid) => controlled(game, pid).filter(c => isType(definitionFor(game, c), 'Creature') || (c.temporaryEffects || []).some(e => e?.kind === 'animate' && (e.addTypes || []).includes('Creature')));
const apnap = game => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)); return [...all.slice(at), ...all.slice(0, at)]; };
/** Turn order starting with this player. */
const from = (game, pid) => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === pid)); return [...all.slice(at), ...all.slice(0, at)]; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const d6 = () => 1 + Math.floor(Math.random() * 6);
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const one = (kind, extra = {}, reqs = []) => done([{ kind, ...extra }], reqs);
/** A compiled sub-reading with no choices of its own, or null. */
const plain = (compileFn, text, sourceName) => { const r = compileFn(text, { sourceName }); return r?.supported && !(r.requirements || []).length && r.effects?.length ? r.effects : null; };
const BASIC_LAND = d => /\bBasic\b/.test(head(d)) && isType(d, 'Land');
const hasFlashback = d => (d?.keywords || []).some(k => /^flashback$/i.test(k)) || /(?:^|\n)Flashback\b/.test(String(d?.oracleText || ''));

const EVERGREEN = ['flying', 'fear', 'first strike', 'double strike', 'trample', 'vigilance'];

const WHOLE = [
  ['Tyrant of Discord', /^target opponent chooses a permanent they control at random and sacrifices it\. If a nonland permanent is sacrificed this way, repeat this process$/i, () => one('b196A-tyrant', { bind: 'player0' }, [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }])],
  ['Fated Clash', /^Target creature you control and target creature an opponent controls each gain indestructible until end of turn\. Then destroy all creatures$/i, (compileFn, name) => {
    const all = plain(compileFn, 'Destroy all creatures.', name);
    return all && done([
      { kind: 'grant-keyword', bind: 'target0', keyword: 'indestructible', enabled: true, expires: 'cleanup' },
      { kind: 'grant-keyword', bind: 'target1', keyword: 'indestructible', enabled: true, expires: 'cleanup' }, ...all],
    [target('target creature you control'), target('target creature an opponent controls', 'target1')]);
  }],
  ['Skanos Dragonheart', /^it gets \+X\/\+X until end of turn, where X is the greatest power among other Dragons you control and Dragon cards in your graveyard$/i, () => one('b196A-skanos')],
  ['Rabid Attack', /^Until end of turn, any number of target creatures you control each get \+1\/\+0 and gain "When this creature dies, draw a card\."?$/i, (compileFn, name) => {
    const r = compileFn('Until end of turn, any number of target creatures you control each get +1/+0 and gain trample.', { sourceName: name });
    const each = r?.supported && r.effects[0];
    if (!each || each.kind !== 'each-id' || each.effects?.length !== 2) return null;
    return done([{ ...each, effects: [each.effects[0], { kind: 'grant-text', bind: each.effects[1].bind, texts: ['When this creature dies, draw a card.'], until: 'turn' }] }], r.requirements);
  }],
  ['Terrifying Presence', /^Prevent all combat damage that would be dealt by creatures other than target creature this turn$/i, () => one('b196A-presence', { bind: 'target0' }, [target('target creature')])],
  ['Stigma Lasher', /^that player can't gain life for the rest of the game$/i, () => one('b196A-nogain')],
  ['Concerted Effort', /^creatures you control gain flying until end of turn if a creature you control has flying\. The same is true for fear, first strike, double strike, landwalk, protection, trample, and vigilance$/i, () => one('b196A-effort')],
  ["Krenko's Buzzcrusher", /^for each player, destroy up to one nonbasic land that player controls\. For each land destroyed this way, its controller may search their library for a basic land card, put it onto the battlefield tapped, then shuffle$/i, () => one('b196A-buzz', { pickBind: 'buzz196A' })],
  ['Dwarven Armorer', /^Put a \+0\/\+1 counter or a \+1\/\+0 counter on target creature$/i, () => one('b196A-armorer', { bind: 'target0', pickBind: 'armorer196A' }, [target('target creature')])],
  ["Pair o' Dice Lost", /^Roll two six-sided dice\. Return any number of cards with total mana value X or less from your graveyard to your hand, where X is the total of those results\. Exile Pair o' Dice Lost$/i, (compileFn, name) => {
    const gone = plain(compileFn, `Exile ${name}.`, name);
    return gone && done([{ kind: 'b196A-pair', pickBind: 'pair196A' }, ...gone]);
  }],
  ['Valiant Endeavor', /^Roll two d6 and choose one result\. Destroy each creature with power greater than or equal to that result\. Then create a number of 2\/2 white Knight creature tokens with vigilance equal to the other result$/i, (compileFn, name) => {
    const knights = plain(compileFn, 'Create two 2/2 white Knight creature tokens with vigilance.', name);
    return knights && knights.length === 1 && knights[0].kind === 'create-token' ? one('b196A-valiant', { pickBind: 'valiant196A', knights }) : null;
  }],
  ['Goblin Assassin', /^each player flips a coin\. Each player whose coin comes up tails sacrifices a creature of their choice$/i, () => one('b196A-assassin', { pickBind: 'assassin196A' })],
  ['Quiet Speculation', /^Search target player's library for up to three cards with flashback and put them into that player's graveyard\. Then the player shuffles$/i, () => one('b196A-speculation', { bind: 'player0', pickBind: 'spec196A' }, [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }])],
  ['Guided Passage', /^Reveal the cards in your library\. An opponent chooses from among them a creature card, a land card, and a noncreature, nonland card\. You put the chosen cards into your hand\. Then shuffle$/i, () => one('b196A-passage', { pickBind: 'passage196A' })],
  ['Deeproot Wayfinder', /^surveil 1, then you may return a land card from your graveyard to the battlefield tapped$/i, () => one('b196A-wayfinder', { pickBind: 'wayfinder196A' })],
  ['Peer Pressure', /^Choose a creature type\. If you control more creatures of that type than each other player, you gain control of all creatures of that type$/i, () => one('b196A-peer', { pickBind: 'peer196A' })],
  ['Reverse the Sands', /^Redistribute any number of players' life totals$/i, () => one('b196A-sands', { pickBind: 'sands196A' })],
  ['Sunder the Gateway', /^Incubate 2, then transform an Incubator token you control$/i, () => one('b196A-sunder', { pickBind: 'sunder196A' })],
  ['Tide Shaper', /^target land becomes an Island for as long as this creature remains on the battlefield$/i, () => done([{ kind: 'b164C-land-while', bind: 'target0', landType: 'Island' }], [target('target land')])],
  ['Fleeting Reflection', /^Target creature you control gains hexproof until end of turn\. Untap that creature\. Until end of turn, it becomes a copy of up to one other target creature$/i, () => done(
    [{ kind: 'grant-keyword', bind: 'target0', keyword: 'hexproof', enabled: true, expires: 'cleanup' }, { kind: 'untap', bind: 'target0' }, { kind: 'b196A-reflect', bind: 'target0', otherBind: 'target1' }],
    [target('target creature you control'), target('target creature', 'target1', { optional: true, excludeBind: 'target0' })])],
  ['Galloping Lizrog', /^you may remove any number of \+1\/\+1 counters from among creatures you control\. If you do, put twice that many \+1\/\+1 counters on this creature$/i, () => one('b196A-lizrog', { pickBind: 'lizrog196A' })],
  ['Starlight Spectacular', /^(?:Parade! — )?choose creatures you control one at a time until each creature you control has been chosen\. Each of those creatures gets \+1\/\+1 until end of turn for each creature chosen before it$/i, () => one('b196A-parade', { pickBind: 'parade196A' })],
  ['Read the Runes', /^Draw X cards\. For each card drawn this way, discard a card unless you sacrifice a permanent$/i, () => one('b196A-runes', { pickBind: 'runes196A' }, [])],
  ['Illicit Auction', /^Each player may bid life for control of target creature\. You start the bidding with a bid of 0\. In turn order, each player may top the high bid\. The bidding ends if the high bid stands\. The high bidder loses life equal to the high bid and gains control of the creature$/i, () => one('b196A-auction', { bind: 'target0', pickBind: 'auction196A' }, [target('target creature')])],
  ['Bite of the Black Rose', /^(?:Will of the council — )?Starting with you, each player votes for sickness or psychosis\. If sickness gets more votes, creatures your opponents control get -2\/-2 until end of turn\. If psychosis gets more votes or the vote is tied, each opponent discards two cards$/i, () => one('b196A-rose', { pickBind: 'rose196A' })],
  ['Tainted Adversary', /^you may pay \{2\}\{B\} any number of times\. When you pay this cost one or more times, put that many \+1\/\+1 counters on this creature, then create twice that many 2\/2 black Zombie creature tokens with decayed$/i, (compileFn, name) => {
    const zombies = plain(compileFn, 'Create a 2/2 black Zombie creature token with decayed.', name);
    return zombies && zombies.length === 1 && zombies[0].kind === 'create-token' ? one('b196A-adversary', { pickBind: 'adversary196A', zombies }) : null;
  }],
  ['Reckless Blaze', /^Reckless Blaze deals 5 damage to each creature\. Whenever a creature you control dealt damage this way dies this turn, add \{R\}$/i, (compileFn, name) => {
    const blaze = plain(compileFn, `${name} deals 5 damage to each creature.`, name);
    return blaze && one('b196A-blaze', { blaze });
  }],
  ['Ellie, Brick Master', /^that attacking player creates a tapped 1\/1 black Fungus Zombie creature token named Cordyceps Infected that's attacking that opponent$/i, () => one('b196A-ellie')],
];

export function wholeB196A(text, compileFn, sourceName = '') {
  if (!sourceName) return null;
  const s = norm(text);
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(compileFn, sourceName);
  return null;
}

/** effects-b111.js: Terrifying Presence's shield covers combat damage from every creature except the chosen one. */
export function shieldFitsB196A(game, shield, sourceId, combat) {
  if (!combat || !sourceId || sourceId === shield.b196Aexcept) return false;
  const hit = locateCardInGame(game, sourceId);
  return !!hit && hit.zone === 'battlefield';
}

const lizrogCounters = (game, pid) => creaturesOf(game, pid).flatMap(c => Array.from({ length: Math.max(0, Number(c.counters?.['+1/+1'] || 0)) }, (_, i) => ({ id: `${c.instanceId}#${i}`, card: c, i })));

// --- Choices made as it resolves (ops.js) ---------------------------------------------------------------------------------------
export function gatherB196A(game, top, you, bindings, ask, mana) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b196A-'))) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b196A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt: typeof prompt === 'function' ? prompt() : prompt, options: typeof options === 'function' ? options() : options, ...extra }));
    const many = (key, who, prompt, options, min, max, extra = {}) => [].concat(max > 0 ? ask(`b196A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-many', private: true, source, title: source, prompt, options, min: Math.min(min, max), max, ...extra })) || [] : []);
    const number = (key, who, prompt, min, max) => Math.max(min, Math.min(max, Number(ask(`b196A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'number', source, title: source, prompt, min, max }))) || 0));
    const shown = { private: false };
    const yesNo = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];
    const byName = cards => [...cards].sort((a, b) => nameOf(game, a).localeCompare(nameOf(game, b)));
    switch (e.kind) {
      case 'b196A-buzz': {
        const rows = [];
        for (const p of from(game, you.playerId)) {
          const lands = controlled(game, p.playerId).filter(c => { const d = definitionFor(game, c); return isType(d, 'Land') && !/\bBasic\b/.test(head(d)); });
          if (!lands.length) continue;
          const id = choose(`land:${p.playerId}`, you, `Destroy up to one nonbasic land that ${p.displayName} controls.`, [...lands.map(opt), { id: 'none', label: 'Destroy none' }], shown);
          if (id && id !== 'none') rows.push({ pid: p.playerId, land: id });
        }
        for (const row of rows) {
          const p = playerOf(game, row.pid), hit = onField(game, row.land);
          if (!hit || cardHasKeyword(hit.card, definitionFor(game, hit.card), 'Indestructible', game)) continue;
          const basics = p.deck.remainingLibrary.filter(c => BASIC_LAND(definitionFor(game, c)));
          const unique = [...new Map(byName(basics).map(c => [nameOf(game, c), c])).values()];
          const pick = choose(`basic:${row.pid}`, p, `${nameOf(game, hit.card)} is destroyed. You may search your library for a basic land card and put it onto the battlefield tapped.`, [...unique.map(opt), { id: 'none', label: "Don't search" }]);
          row.basic = pick && pick !== 'none' ? pick : null;
          row.searched = pick !== 'none';
        }
        bindings[e.pickBind] = rows;
        break;
      }
      case 'b196A-armorer': {
        bindings[e.pickBind] = choose('counter', you, 'Which counter?', [{ id: '+0/+1', label: '+0/+1' }, { id: '+1/+0', label: '+1/+0' }], shown);
        break;
      }
      case 'b196A-pair': {
        const rolled = choose('roll', you, () => 'You roll two six-sided dice.', () => { const a = d6(), b = d6(); return [{ id: `${a}+${b}`, label: `Rolled ${a} and ${b}: X is ${a + b}` }]; }, shown);
        const [a, b] = String(rolled).split('+').map(Number), mv = c => Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0);
        const self = top.card?.instanceId;
        let left = a + b;
        const picks = [];
        for (let i = 0; i < 80; i++) {
          const rows = (you.deck.graveyard || []).filter(c => c.instanceId !== self && !picks.includes(c.instanceId) && mv(c) <= left);
          if (!rows.length) break;
          const id = choose(`take${i}`, you, `Return a card to your hand? Total mana value ${left} left of ${a + b}.`, [...rows.map(c => ({ ...opt(c), sub: `Mana value ${mv(c)}` })), { id: 'stop', label: 'Return no more' }], shown);
          if (!id || id === 'stop') break;
          picks.push(id); left -= mv(rows.find(c => c.instanceId === id));
        }
        bindings[e.pickBind] = { a, b, picks };
        break;
      }
      case 'b196A-valiant': {
        const picked = choose('roll', you, 'Choose the result that destroys creatures (power that much or greater). The other result is the number of 2/2 Knights.', () => {
          const a = d6(), b = d6();
          return [{ id: `${a}+${b}`, label: `Destroy power ${a}+, create ${b} Knight${b === 1 ? '' : 's'}` }, ...(a === b ? [] : [{ id: `${b}+${a}`, label: `Destroy power ${b}+, create ${a} Knight${a === 1 ? '' : 's'}` }])];
        }, shown);
        const [destroy, knights] = String(picked).split('+').map(Number);
        bindings[e.pickBind] = { destroy, knights };
        break;
      }
      case 'b196A-assassin': {
        const rows = {};
        for (const p of apnap(game)) {
          const creatures = creaturesOf(game, p.playerId);
          const pick = choose(`flip:${p.playerId}`, p, `${p.displayName} flips a coin.`, () => Math.random() < 0.5 ? [{ id: 'heads', label: 'Heads: nothing is sacrificed' }]
            : creatures.length ? creatures.map(c => ({ ...opt(c), label: `Tails: sacrifice ${nameOf(game, c)}` })) : [{ id: 'tails', label: 'Tails: no creature to sacrifice' }], shown);
          rows[p.playerId] = pick;
        }
        bindings[e.pickBind] = rows;
        break;
      }
      case 'b196A-speculation': {
        const p = playerOf(game, bindings[e.bind]); if (!p) break;
        const rows = byName(p.deck.remainingLibrary.filter(c => hasFlashback(definitionFor(game, c))));
        bindings[e.pickBind] = many('cards', you, `Search ${p.displayName}'s library for up to three cards with flashback.`, rows.map(opt), 0, Math.min(3, rows.length));
        break;
      }
      case 'b196A-passage': {
        const opponents = living(game).filter(p => p.playerId !== you.playerId);
        if (!opponents.length) break;
        const opponent = opponents.length > 1 ? playerOf(game, choose('opponent', you, 'Which opponent chooses the cards?', opponents.map(p => ({ id: p.playerId, label: p.displayName })), shown)) : opponents[0];
        const picks = [];
        const kinds = [['creature', 'a creature card', d => isType(d, 'Creature')], ['land', 'a land card', d => isType(d, 'Land')], ['other', 'a noncreature, nonland card', d => !isType(d, 'Creature') && !isType(d, 'Land')]];
        for (const [key, label, fits] of kinds) {
          const rows = byName(you.deck.remainingLibrary.filter(c => !picks.includes(c.instanceId) && fits(definitionFor(game, c))));
          if (!rows.length) continue;
          picks.push(choose(key, opponent, `${you.displayName}'s library is revealed. Choose ${label} for them to put into their hand.`, rows.map(opt), shown));
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b196A-wayfinder': {
        const card = you.deck.remainingLibrary[0];
        const bin = !!card && choose('surveil', you, `Surveil 1: the top card of your library is ${nameOf(game, card)}.`, [{ id: 'top', label: 'Keep it on top' }, { id: 'graveyard', label: 'Into your graveyard' }]) === 'graveyard';
        const lands = [...(you.deck.graveyard || []), ...(bin ? [card] : [])].filter(c => isType(definitionFor(game, c), 'Land'));
        const land = lands.length ? choose('land', you, 'You may return a land card from your graveyard to the battlefield tapped.', [...lands.map(opt), { id: 'none', label: 'Return none' }], shown) : null;
        bindings[e.pickBind] = { bin, top: card?.instanceId || null, land: land === 'none' ? null : land };
        break;
      }
      case 'b196A-peer': {
        const creatures = living(game).flatMap(p => creaturesOf(game, p.playerId));
        const types = CREATURE_TYPES.filter(t => creatures.some(c => cardFitsWords(definitionFor(game, c), t)));
        bindings[e.pickBind] = types.length ? choose('type', you, 'Choose a creature type.', types.map(t => ({ id: t, label: t })), shown) : null;
        break;
      }
      case 'b196A-sands': {
        const players = from(game, you.playerId), pool = players.map(p => ({ id: p.playerId, life: Number(p.life || 0), name: p.displayName }));
        const rows = {};
        for (const p of players) {
          const id = pool.length === 1 ? pool[0].id : choose(`life:${p.playerId}`, you, `Which life total does ${p.displayName} get (now ${p.life})?`, pool.map(x => ({ id: x.id, label: `${x.life} (${x.name}'s)` })), shown);
          const at = Math.max(0, pool.findIndex(x => x.id === id));
          rows[p.playerId] = pool.splice(at, 1)[0].life;
        }
        bindings[e.pickBind] = rows;
        break;
      }
      case 'b196A-sunder': {
        const have = controlled(game, you.playerId).filter(c => c.token && !c.incubatorTransformed && isType(definitionFor(game, c), 'Artifact') && /\bIncubator\b/.test(definitionFor(game, c)?.typeLine || ''));
        bindings[e.pickBind] = have.length ? choose('token', you, 'Which Incubator token do you transform?', [{ id: 'new', label: 'The new one (two +1/+1 counters)' }, ...have.map(c => ({ ...opt(c), sub: `${c.counters?.['+1/+1'] || 0} +1/+1 counters` }))], shown) : 'new';
        break;
      }
      case 'b196A-lizrog': {
        const rows = lizrogCounters(game, you.playerId);
        bindings[e.pickBind] = many('counters', you, 'Remove any number of +1/+1 counters from among your creatures. This creature gets twice that many.', rows.map(r => ({ ...opt(r.card), id: r.id, label: `+1/+1 counter on ${nameOf(game, r.card)}` })), 0, rows.length, shown);
        break;
      }
      case 'b196A-parade': {
        const rows = creaturesOf(game, you.playerId), order = [];
        while (order.length < rows.length) {
          const left = rows.filter(c => !order.includes(c.instanceId));
          order.push(left.length === 1 ? left[0].instanceId : choose(`order${order.length}`, you, `Choose the next creature: it gets +${order.length}/+${order.length}.`, left.map(opt), shown));
        }
        bindings[e.pickBind] = order;
        break;
      }
      case 'b196A-runes': {
        const X = Math.max(0, Number(bindings.X || 0)), drawn = Math.min(X, you.deck.remainingLibrary.length);
        const perms = controlled(game, you.playerId);
        const sac = many('sacrifice', you, `You draw ${drawn}. For each card drawn, discard a card unless you sacrifice a permanent. Choose what to sacrifice (the rest are discards).`, perms.map(opt), 0, Math.min(drawn, perms.length), shown);
        const offered = [...(you.deck.hand || []), ...you.deck.remainingLibrary.slice(0, drawn)];
        const n = Math.min(offered.length, drawn - sac.length);
        const discard = many('discard', you, `Discard ${n} card${n === 1 ? '' : 's'} (your hand and the cards you are about to draw are listed).`, offered.map(opt), n, n);
        bindings[e.pickBind] = { sac, discard, X };
        break;
      }
      case 'b196A-auction': {
        if (!onField(game, bindings[e.bind])) break;
        const order = from(game, you.playerId);
        let high = 0, holder = you, passes = 0;
        for (let i = 1; i < 300 && passes < order.length - 1; i++) {
          const p = order[i % order.length];
          if (p.playerId === holder.playerId) continue;
          const max = Math.max(high, Number(p.life || 0), 0) + 1;
          const bid = number(`bid${i}`, p, `${holder.displayName} holds the high bid of ${high} life for control of ${nameOf(game, onField(game, bindings[e.bind]).card)}. Enter a higher number to top it, or ${high} to pass.`, high, max);
          if (bid > high) { high = bid; holder = p; passes = 0; } else passes++;
        }
        bindings[e.pickBind] = { high, winner: holder.playerId };
        break;
      }
      case 'b196A-rose': {
        const votes = { sickness: 0, psychosis: 0 };
        for (const p of from(game, you.playerId)) {
          const vote = choose(`vote:${p.playerId}`, p, `${p.displayName}: vote for sickness or psychosis. (So far: sickness ${votes.sickness}, psychosis ${votes.psychosis}.)`, [{ id: 'sickness', label: 'Sickness' }, { id: 'psychosis', label: 'Psychosis' }], shown);
          votes[vote === 'sickness' ? 'sickness' : 'psychosis']++;
        }
        const discard = {};
        if (votes.sickness <= votes.psychosis) for (const p of apnap(game)) {
          if (p.playerId === you.playerId) continue;
          const hand = p.deck.hand || [], n = Math.min(2, hand.length);
          discard[p.playerId] = n === hand.length ? hand.map(c => c.instanceId) : many(`discard:${p.playerId}`, p, `Discard ${n} cards.`, hand.map(opt), n, n);
        }
        bindings[e.pickBind] = { votes, discard };
        break;
      }
      case 'b196A-adversary': {
        let max = 0;
        const cost = n => '{2}{B}'.repeat(n);
        while (max < 40 && mana.planMana(you, cost(max + 1)).ok) max++;
        const n = max > 0 ? number('times', you, 'Pay {2}{B} how many times?', 0, max) : 0;
        if (n > 0) mana.pay(you, mana.planMana(you, cost(n)), `${you.displayName} pays ${cost(n)}.`);
        bindings[e.pickBind] = n;
        break;
      }
      default: break;
    }
  }
}

export function applyB196A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId), events = { onEvent: emit };
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...events, ...extra });
  const sacrifice = (ids, who = controllerId) => { for (const id of ids) if (onField(game, id)) run([{ kind: 'sacrifice', bind: 'sac196A' }], { sac196A: id }, who); };
  const discard = (who, ids) => { const p = playerOf(game, who), list = [].concat(ids).filter(id => p?.deck?.hand.some(c => c.instanceId === id)); if (list.length) run([{ kind: 'discard', scope: 'you', amount: list.length, cardsBind: 'dis196A' }], { dis196A: list }, who); };
  const counter = (id, kind, amount) => run([{ kind: 'counter', bind: 'counter196A', counter: kind, amount }], { counter196A: id });
  const rolled = results => { for (const r of results) emit({ type: 'die-rolled', playerId: controllerId, controllerId, result: r, amount: r, sides: 6 }); notes.push(`${me.displayName} rolls ${results.join(' and ')}.`); };
  const shuffled = p => { shuffle(p.deck.remainingLibrary); emit({ type: 'library-shuffled', playerId: p.playerId, controllerId: p.playerId }); };
  const picked = effect.pickBind ? bindings[effect.pickBind] : null;
  switch (effect.kind) {
    case 'b196A-tyrant': {
      const p = playerOf(game, bindings[effect.bind]); if (!p || p.eliminated) return;
      for (let i = 0; i < 500; i++) {
        const rows = controlled(game, p.playerId); if (!rows.length) return;
        const c = rows[Math.floor(Math.random() * rows.length)], land = isType(definitionFor(game, c), 'Land');
        notes.push(`${p.displayName} chooses ${nameOf(game, c)} at random.`);
        sacrifice([c.instanceId], p.playerId);
        if (onField(game, c.instanceId) || land) return;   // nothing was sacrificed, or it was a land
      }
      return;
    }
    case 'b196A-skanos': {
      const source = onField(game, bindings.sourceId); if (!source) return;
      const dragon = d => cardFitsWords(d, 'Dragon');
      const powers = [
        ...creaturesOf(game, controllerId).filter(c => c.instanceId !== bindings.sourceId && dragon(definitionFor(game, c))).map(c => effectivePower(c, definitionFor(game, c), game)),
        ...(me.deck.graveyard || []).filter(c => dragon(definitionFor(game, c))).map(c => Number(definitionFor(game, c)?.power) || 0)];
      const x = Math.max(0, ...powers);
      if (x) run([{ kind: 'pump', bind: 'skanos196A', power: x, toughness: x, expires: 'cleanup' }], { skanos196A: bindings.sourceId });
      else notes.push('No other Dragon gives it anything.');
      return;
    }
    case 'b196A-presence': {
      game.damagePrevention = game.damagePrevention || [];
      game.damagePrevention.push({ anyTarget: true, amount: 99999, expires: 'cleanup', b196Aexcept: bindings[effect.bind] });
      const hit = onField(game, bindings[effect.bind]);
      notes.push(`All combat damage from creatures other than ${hit ? nameOf(game, hit.card) : 'that creature'} is prevented this turn.`);
      return;
    }
    case 'b196A-nogain': {
      const p = playerOf(game, bindings.eventPlayer); if (!p) return;
      game.noLifeGainForeverB181A = [...new Set([...(game.noLifeGainForeverB181A || []), p.playerId])];
      notes.push(`${p.displayName} can't gain life for the rest of the game.`);
      return;
    }
    case 'b196A-effort': {
      const rows = creaturesOf(game, controllerId), words = new Set();
      for (const c of rows) {
        const d = definitionFor(game, c);
        for (const k of EVERGREEN) if (cardHasKeyword(c, d, k, game)) words.add(k);
        for (const t of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) if (cardHasKeyword(c, d, `${t.toLowerCase()}walk`, game)) words.add(`${t.toLowerCase()}walk`);
        for (const q of protectionsOf(game, c)) words.add(`protection from ${({ W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' })[q] || q}`);
      }
      for (const keyword of words) run([{ kind: 'grant-keyword-each', scope: 'you', filter: 'creature', keyword, expires: 'cleanup' }]);
      if (!words.size) notes.push('No creature you control has any of those abilities.');
      return;
    }
    case 'b196A-buzz': {
      const rows = [].concat(picked || []);
      for (const row of rows) if (onField(game, row.land)) run([{ kind: 'destroy', bind: 'buzz196A' }], { buzz196A: row.land });
      for (const row of rows) {
        const p = playerOf(game, row.pid);
        if (!p || onField(game, row.land) || !row.searched) continue;
        if (row.basic && p.deck.remainingLibrary.some(c => c.instanceId === row.basic)) { notes.push(`${p.displayName} puts ${nameOf(game, locateCardInGame(game, row.basic).card)} onto the battlefield tapped.`); move(row.basic, 'battlefield', { controllerId: p.playerId, tapped: true }); }
        shuffled(p);
      }
      return;
    }
    case 'b196A-armorer': { if (onField(game, bindings[effect.bind]) && picked) counter(bindings[effect.bind], picked, 1); return; }
    case 'b196A-pair': {
      if (!picked) return;
      rolled([picked.a, picked.b]);
      for (const id of picked.picks) if (me.deck.graveyard.some(c => c.instanceId === id)) { notes.push(`${nameOf(game, locateCardInGame(game, id).card)} returns to ${me.displayName}'s hand.`); move(id, 'hand'); }
      return;
    }
    case 'b196A-valiant': {
      if (!picked) return;
      rolled([picked.destroy, picked.knights]);
      const ids = living(game).flatMap(p => creaturesOf(game, p.playerId)).filter(c => effectivePower(c, definitionFor(game, c), game) >= picked.destroy).map(c => c.instanceId);
      for (const id of ids) if (onField(game, id)) run([{ kind: 'destroy', bind: 'val196A' }], { val196A: id });
      if (picked.knights) run([{ ...effect.knights[0], amount: picked.knights }]);
      return;
    }
    case 'b196A-assassin': {
      for (const [pid, pick] of Object.entries(picked || {})) {
        const p = playerOf(game, pid); if (!p) continue;
        notes.push(`${p.displayName} flips ${pick === 'heads' ? 'heads' : 'tails'}.`);
        if (pick !== 'heads' && pick !== 'tails') sacrifice([pick], pid);
      }
      return;
    }
    case 'b196A-speculation': {
      const p = playerOf(game, bindings[effect.bind]); if (!p) return;
      for (const id of [].concat(picked || [])) if (p.deck.remainingLibrary.some(c => c.instanceId === id)) { notes.push(`${nameOf(game, locateCardInGame(game, id).card)} goes to ${p.displayName}'s graveyard.`); move(id, 'graveyard'); }
      shuffled(p);
      return;
    }
    case 'b196A-passage': {
      for (const id of [].concat(picked || [])) if (me.deck.remainingLibrary.some(c => c.instanceId === id)) { notes.push(`${me.displayName} puts ${nameOf(game, locateCardInGame(game, id).card)} into their hand.`); move(id, 'hand'); }
      shuffled(me);
      return;
    }
    case 'b196A-wayfinder': {
      if (picked?.top && me.deck.remainingLibrary[0]?.instanceId === picked.top) run([{ kind: 'surveil', scope: 'you', amount: 1, bind: 'surv196A' }], { surv196A: picked.bin ? { top: [], graveyard: [picked.top] } : { top: [picked.top], graveyard: [] } });
      if (picked?.land && me.deck.graveyard.some(c => c.instanceId === picked.land)) { notes.push(`${nameOf(game, locateCardInGame(game, picked.land).card)} returns to the battlefield tapped.`); move(picked.land, 'battlefield', { controllerId, tapped: true }); }
      return;
    }
    case 'b196A-peer': {
      if (!picked) return;
      const of = pid => creaturesOf(game, pid).filter(c => cardFitsWords(definitionFor(game, c), picked));
      const mine = of(controllerId).length;
      if (!living(game).every(p => p.playerId === controllerId || mine > of(p.playerId).length)) { notes.push(`${me.displayName} doesn't control more ${picked} creatures than each other player.`); return; }
      const ids = living(game).filter(p => p.playerId !== controllerId).flatMap(p => of(p.playerId)).map(c => c.instanceId);
      for (const id of ids) run([{ kind: 'gain-control', bind: 'peer196A' }], { peer196A: id });
      return;
    }
    case 'b196A-sands': {
      const changes = Object.entries(picked || {}).map(([pid, life]) => ({ pid, delta: life - Number(playerOf(game, pid)?.life || 0) })).filter(x => x.delta);
      for (const { pid, delta } of changes) if (!lifeFixed(game, playerOf(game, pid))) run([{ kind: 'life', scope: 'you', amount: Math.abs(delta), deltaSign: delta > 0 ? 1 : -1 }], {}, pid);
      return;
    }
    case 'b196A-sunder': {
      const before = new Set(controlled(game, controllerId).map(c => c.instanceId));
      run([{ kind: 'incubate', amount: 2 }]);
      const fresh = controlled(game, controllerId).find(c => !before.has(c.instanceId) && /\bIncubator\b/.test(definitionFor(game, c)?.typeLine || ''));
      const id = picked && picked !== 'new' && onField(game, picked) ? picked : fresh?.instanceId;
      if (id) run([{ kind: 'transform', bind: 'inc196A' }], { inc196A: id });
      return;
    }
    case 'b196A-reflect': {
      const hit = onField(game, bindings[effect.bind]), other = onField(game, bindings[effect.otherBind]);
      if (!hit || !other || other.card.instanceId === hit.card.instanceId) return;
      const def = copyableDef(game, other.card), was = nameOf(game, hit.card);
      hit.card.copyDef = { ...def, definitionId: hit.card.definitionId };
      hit.card.copyUntilTurn = game.turnNumber;
      notes.push(`${was} becomes a copy of ${def.name} until end of turn.`);
      return;
    }
    case 'b196A-lizrog': {
      const by = {};
      for (const key of [].concat(picked || [])) { const id = String(key).slice(0, String(key).lastIndexOf('#')); by[id] = (by[id] || 0) + 1; }
      let removed = 0;
      for (const [id, n] of Object.entries(by)) {
        const hit = onField(game, id); if (!hit) continue;
        const take = Math.min(n, Number(hit.card.counters?.['+1/+1'] || 0));
        if (!take) continue;
        hit.card.counters['+1/+1'] -= take; removed += take;
        notes.push(`${take} +1/+1 counter${take === 1 ? ' is' : 's are'} removed from ${nameOf(game, hit.card)}.`);
      }
      if (removed && onField(game, bindings.sourceId)) counter(bindings.sourceId, '+1/+1', removed * 2);
      return;
    }
    case 'b196A-parade': {
      [].concat(picked || []).forEach((id, i) => { if (i && onField(game, id)) run([{ kind: 'pump', bind: 'par196A', power: i, toughness: i, expires: 'cleanup' }], { par196A: id }); });
      return;
    }
    case 'b196A-runes': {
      if (!picked?.X) return;
      run([{ kind: 'draw', scope: 'you', amount: picked.X }]);
      sacrifice(picked.sac);
      discard(controllerId, picked.discard);
      return;
    }
    case 'b196A-auction': {
      const winner = picked && playerOf(game, picked.winner); if (!winner) return;
      notes.push(`${winner.displayName} wins the auction with a bid of ${picked.high} life.`);
      if (picked.high) run([{ kind: 'life', scope: 'you', amount: picked.high, deltaSign: -1 }], {}, winner.playerId);
      const hit = onField(game, bindings[effect.bind]);
      if (hit && (hit.card.controllerId || hit.player.playerId) !== winner.playerId) run([{ kind: 'gain-control', bind: 'auc196A' }], { auc196A: bindings[effect.bind] }, winner.playerId);
      return;
    }
    case 'b196A-rose': {
      if (!picked) return;
      notes.push(`The vote: sickness ${picked.votes.sickness}, psychosis ${picked.votes.psychosis}.`);
      if (picked.votes.sickness > picked.votes.psychosis) {
        const ids = living(game).filter(p => p.playerId !== controllerId).flatMap(p => creaturesOf(game, p.playerId)).map(c => c.instanceId);
        for (const id of ids) if (onField(game, id)) run([{ kind: 'pump', bind: 'rose196A', power: -2, toughness: -2, expires: 'cleanup' }], { rose196A: id });
      } else for (const [pid, ids] of Object.entries(picked.discard)) discard(pid, ids);
      return;
    }
    case 'b196A-adversary': {
      const n = Number(picked || 0); if (!n) return;
      if (onField(game, bindings.sourceId)) counter(bindings.sourceId, '+1/+1', n);
      run([{ ...effect.zombies[0], amount: 2 * n }]);
      return;
    }
    case 'b196A-blaze': {
      const mine = creaturesOf(game, controllerId).map(c => c.instanceId);
      run(effect.blaze);
      // Only creatures actually damaged are watched (one that already died is picked up by the watch from this resolution's log).
      const hurt = mine.filter(id => (bindings.__log || []).some(e => e.type === 'damage-permanent' && e.targetId === id && Number(e.amount || 0) > 0));
      for (const id of hurt) run([{ kind: 'b128C-watch', ev: 'dies', bind: 'blaze196A', effects: [{ kind: 'add-mana', amount: 1, color: 'R' }] }], { blaze196A: id });
      return;
    }
    case 'b196A-ellie': {
      const attacker = playerOf(game, bindings.eventPlayer), defender = bindings.defendingPlayer;
      if (!attacker || attacker.eliminated) return;
      const before = new Set(controlled(game, attacker.playerId).map(c => c.instanceId));
      run([{ kind: 'create-token', amount: 1, power: 1, toughness: 1, name: 'Cordyceps Infected', typeLine: 'Token Creature — Fungus Zombie', colors: ['B'], keywords: [], tapped: true }], {}, attacker.playerId);
      const token = controlled(game, attacker.playerId).find(c => !before.has(c.instanceId)), cs = game.combatState;
      if (!token || !cs?.attackers || !defender) return;
      cs.attackers.push({ playerId: attacker.playerId, instanceId: token.instanceId, defenderId: defender, targetId: null, blocksConfirmed: false });
      if (!(cs.defenders || []).includes(defender)) cs.defenders = [...(cs.defenders || []), defender];
      token.attacking = defender; token.attackedTurn = game.turnNumber;
      return;
    }
    default: return;
  }
}
