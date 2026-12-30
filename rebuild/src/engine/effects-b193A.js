// Card rules batch 83 (agent A): popular cards still by hand, fifth pass. All code here; other files have only hook lines.
// Every reader matches one card's whole wording (keyed on the card's name), so none can take over another card's line.
// Choices made as the spell or ability resolves are asked by gatherB193A (hooked in ops.js).
import { definitionFor, locateCardInGame, moveCard, preventDamage, copyableDef } from './effects.js';
import { effectivePower, effectiveToughness, lifeFixed } from './combat.js';
import { candidatesFor, protectedFrom } from '../game/requirements.js';
import { attach, enchantTarget } from '../game/attachments.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subLine = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = (c, p) => c.controllerId || p.playerId;
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
const controlled = (game, pid) => fieldOf(game).filter(({ c, p }) => !c.phasedOut && ctrlOf(c, p) === pid).map(x => x.c);
const creaturesOf = (game, pid) => controlled(game, pid).filter(c => isType(definitionFor(game, c), 'Creature'));
const apnap = game => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)); return [...all.slice(at), ...all.slice(0, at)]; };
const opponentsOf = (game, pid) => apnap(game).filter(p => p.playerId !== pid);
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const player = () => ({ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' });
const one = (kind, extra = {}, reqs = []) => done([{ kind, ...extra }], reqs);
/** A compiled sub-reading with no choices of its own, or null. */
const plain = (compileFn, text, sourceName) => { const r = compileFn(text, { sourceName }); return r?.supported && !(r.requirements || []).length && r.effects?.length ? r.effects : null; };
const mass = (types, all = false) => () => one('b193A-mass', { types, all, hostBind: 'hosts193A' });
const emblem = text => () => one('emblem', { text });

const WHOLE = [
  // Return every card of a type from graveyards (Auras go to a host chosen as they enter, or stay).
  ['Replenish', /^Return all enchantment cards from your graveyard to the battlefield$/i, mass(['Enchantment'])],
  ['Redress Fate', /^Return all artifact and enchantment cards from your graveyard to the battlefield$/i, mass(['Artifact', 'Enchantment'])],
  ['Open the Vaults', /^Return all artifact and enchantment cards from all graveyards to the battlefield under their owners' control$/i, mass(['Artifact', 'Enchantment'], true)],
  ['Exhume', /^Each player puts a creature card from their graveyard onto the battlefield$/i, () => one('b193A-exhume', { pickBind: 'exhume193A' })],
  ['Afterlife from the Loam', /^For each player, choose up to one target creature card in that player's graveyard\. Put those cards onto the battlefield under your control\. They're Zombies in addition to their other types$/i, () => one('b193A-loam', { pickBind: 'loam193A' })],
  ['Another Round', /^Exile any number of creatures you control, then return them to the battlefield under their owner's control\. Then repeat this process X more times$/i, () => one('b193A-round', { pickBind: 'round193A' })],
  ['Compulsive Research', /^Target player draws three cards\. Then that player discards two cards unless they discard a land card$/i, () => one('b193A-research', { playerBind: 'player0', pickBind: 'research193A' }, [player()])],
  ['Felothar the Steadfast', /^Draw cards equal to the sacrificed creature's toughness, then discard cards equal to its power$/i, () => one('b193A-felothar', { pickBind: 'felothar193A' })],
  ['Stargaze', /^Look at twice X cards from the top of your library\. Put X cards from among them into your hand and the rest into your graveyard\. You lose X life$/i, () => one('b193A-stargaze', { pickBind: 'stars193A' })],
  ['Flow State', /^Look at the top three cards of your library\. Put one of them into your hand and the rest on the bottom of your library in any order\. If there is an instant card and a sorcery card in your graveyard, instead put two of them into your hand and the rest on the bottom of your library in any order$/i, () => one('b193A-flow', { pickBind: 'flow193A' })],
  ['Mathemagics', /^Target player draws 2\u02e3 cards$/i, () => one('b193A-mathemagics', { playerBind: 'player0' }, [player()])],
  ['Maddening Hex', /^roll a d6\. This Aura deals damage to that player equal to the result\. Then attach this Aura to another one of your opponents chosen at random$/i, () => one('b193A-hex')],
  ['Tinybones Joins Up', /^any number of target players each discard a card$/i, () => done([{ kind: 'b193A-bones-discard', bind: 'multi0', pickBind: 'bones193A' }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target players', min: 0, max: 99, label: 'Choose any number of target players' }])],
  ['Tinybones Joins Up', /^any number of target players each mill a card and lose 1 life$/i, () => done([{ kind: 'b193A-bones-mill', bind: 'multi0' }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target players', min: 0, max: 99, label: 'Choose any number of target players' }])],
  ['Sword of Sinew and Steel', /^destroy up to one target planeswalker and up to one target artifact$/i, () => done(
    [{ kind: 'b193A-destroy-two', binds: ['target0', 'target1'] }],
    [target('target planeswalker', 'target0', { optional: true, label: 'up to one target planeswalker' }), target('target artifact', 'target1', { optional: true, label: 'up to one target artifact' })])],
  ['Turnabout', /^Choose artifact, creature, or land\. Tap all untapped permanents of the chosen type target player controls, or untap all tapped permanents of that type that player controls$/i, () => one('b193A-turnabout', { playerBind: 'player0', typeBind: 'type193A', modeBind: 'mode193A' }, [player()])],
  ["Vona's Hunger", /^Each opponent sacrifices a creature of their choice\. If you have the city's blessing, instead each opponent sacrifices half the creatures they control of their choice, rounded up$/i, () => one('b193A-vona', { pickBind: 'vona193A' })],
  ['Shadowgrange Archfiend', /^each opponent sacrifices a creature with the greatest power among creatures they control\. You gain life equal to the greatest power among creatures sacrificed this way$/i, () => one('b193A-archfiend', { pickBind: 'arch193A' })],
  ['Calamity of the Titans', /^Exile each creature and planeswalker with mana value less than the revealed card's mana value$/i, () => one('b193A-calamity')],
  ['Swashbuckler Extraordinaire', /^you may sacrifice one or more Treasures\. When you do, up to that many target creatures gain double strike until end of turn$/i, () => one('b193A-swash', { pickBind: 'swash193A', targetBind: 'swashT193A' })],
  ['Unwanted Remake', /^Destroy target creature\. Its controller manifests dread$/i, () => done(
    [{ kind: 'b193A-remake', bind: 'target0', pickBind: 'remake193A' }], [target('target creature')])],
  ['Reins of Power', /^Untap all creatures you control and all creatures target opponent controls\. You and that opponent each gain control of all creatures the other controls until end of turn\. Those creatures gain haste until end of turn$/i, () => done(
    [{ kind: 'b193A-reins', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }])],
  ['Slippery Bogbonder', /^put a hexproof counter on target creature\. Then move any number of counters from among creatures you control onto that creature$/i, () => done(
    [{ kind: 'counter', bind: 'target0', counter: 'hexproof', amount: 1 }, { kind: 'b193A-bogbonder', bind: 'target0', pickBind: 'bog193A' }], [target('target creature')])],
  ['Consuming Tide', /^Each player chooses a nonland permanent they control\. Return all nonland permanents not chosen this way to their owners' hands\. Then you draw a card for each opponent who has more cards in their hand than you$/i, () => one('b193A-tide', { pickBind: 'tide193A' })],
  ['Snort', /^Each player may discard their hand and draw five cards\. Then Snort deals 5 damage to each opponent who discarded their hand this way$/i, () => one('b193A-snort', { pickBind: 'snort193A' })],
  ['Heartwood Storyteller', /^each of that player's opponents may draw a card$/i, () => one('b193A-story', { pickBind: 'story193A' })],
  ['Animation Module', /^Choose a counter on target permanent or player\. Give that permanent or player another counter of that kind$/i, () => done(
    [{ kind: 'b193A-module', bind: 'target0', pickBind: 'module193A' }], [target('target permanent or player')])],
  ["Tifa's Limit Break", /^Triple target creature's power and toughness until end of turn$/i, () => one('b193A-triple', { bind: 'target0' }, [target('target creature')])],
  ['Tezzeret, Betrayer of Flesh', /^Target artifact becomes an artifact creature\. If it isn't a Vehicle, it has base power and toughness 4\/4$/i, () => one('b193A-tezzeret', { bind: 'target0' }, [target('target artifact')])],
  ['Shuri, Wakandan Inventor', /^Target artifact you control becomes a copy of a second target artifact you control until end of turn, except it isn't legendary(?:\. Activate only as a sorcery)?$/i, () => done(
    [{ kind: 'b193A-shuri', bind: 'target0', fromBind: 'target1' }], [target('target artifact you control'), target('target artifact you control', 'target1', { excludeBind: 'target0', label: 'a second artifact you control (to copy)' })])],
  ['Indulgent Tormentor', /^draw a card unless target opponent sacrifices a creature of their choice or pays 3 life$/i, () => one('b193A-tormentor', { playerBind: 'player0', pickBind: 'torment193A' }, [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }])],
  ['Bloodroot Apothecary', /^you and target opponent each create a Treasure token$/i, (compileFn, sn) => {
    const made = plain(compileFn, 'Create a Treasure token.', sn);
    return made ? done([...made, { kind: 'b193A-they-make', playerBind: 'player0', make: made }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]) : null;
  }],
  ["Ajani's Chosen", /^create a 2\/2 white Cat creature token\. If that enchantment is an Aura, you may attach it to the token$/i, (compileFn, sn) => {
    const made = plain(compileFn, 'Create a 2/2 white Cat creature token.', sn);
    return made ? one('b193A-chosen', { make: made, pickBind: 'chosen193A' }) : null;
  }],
  ['Birthing Ritual', /^(?:if you control a creature, )?look at the top seven cards of your library\. Then you may sacrifice a creature\. If you do, you may put a creature card with mana value X or less from among those cards onto the battlefield, where X is 1 plus the sacrificed creature's mana value\. Put the rest on the bottom of your library in a random order$/i, () => one('b193A-ritual', { sacBind: 'ritualSac193A', pickBind: 'ritual193A' })],
  ["Scavenger's Talent", /^you may sacrifice three other nonland permanents\. If you do, return a creature card from your graveyard to the battlefield with a finality counter on it$/i, () => one('b193A-scavenger', { sacBind: 'scavSac193A', pickBind: 'scav193A' })],
  // Planeswalker emblems (triggers.js plays an emblem's triggered ability; each wording is played in tests/node/b353.mjs).
  ['Kaito, Cunning Infiltrator', /^You get an emblem with "Whenever a player casts a spell, you create a 2\/1 blue Ninja creature token\."$/i, emblem('Whenever a player casts a spell, you create a 2/1 blue Ninja creature token.')],
  ['Koth, Fire of Resistance', /^You get an emblem with "Whenever a Mountain you control enters, this emblem deals 4 damage to any target\."$/i, emblem('Whenever a Mountain you control enters, this emblem deals 4 damage to any target.')],
  ['Vraska, Golgari Queen', /^You get an emblem with "Whenever a creature you control deals combat damage to a player, that player loses the game\."$/i, emblem('Whenever a creature you control deals combat damage to a player, that player loses the game.')],
  ['Tezzeret, Betrayer of Flesh', /^You get an emblem with "Whenever an artifact you control becomes tapped, draw a card\."$/i, emblem('Whenever an artifact you control becomes tapped, draw a card.')],
  ['Ob Nixilis Reignited', /^Target opponent gets an emblem with "Whenever a player draws a card, you lose 2 life\."$/i, () => one('b193A-emblem-them', { playerBind: 'player0', text: 'Whenever a player draws a card, you lose 2 life.' }, [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }])]
];

export function wholeB193A(text, compileFn, sourceName = '') {
  if (!sourceName) return null;
  const s = norm(text).replace(/\."$/, '."');
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(compileFn, sourceName);
  return null;
}

// --- Helpers for permanents put onto the battlefield ---------------------------------------------------------------------------
const isAura = d => /\bAura\b/.test(subLine(d));
/** Permanents or players this Aura card could enchant if `pid` put it onto the battlefield. */
function auraHosts(game, card, pid) {
  const def = definitionFor(game, card), want = enchantTarget(def), who = playerOf(game, pid);
  if (/^(?:player|opponent)$/.test(want)) return living(game).filter(p => want === 'player' || p.playerId !== pid).map(p => ({ id: p.playerId, label: p.displayName }));
  if (/graveyard/.test(want)) return [];
  return candidatesFor(game, { kind: 'choose-permanent', scope: `target ${want}` }, who, card).filter(r => {
    const h = onField(game, r.id);
    return h && !protectedFrom(game, h.card, { ...card, controllerId: pid, ...def });
  });
}
const massCards = (game, controllerId, e) => living(game).filter(p => e.all || p.playerId === controllerId)
  .flatMap(p => (p.deck.graveyard || []).filter(c => e.types.some(t => isType(definitionFor(game, c), t))).map(c => ({ card: c, owner: p.playerId })));

// --- Choices made as it resolves (ops.js) ---------------------------------------------------------------------------------------
export function gatherB193A(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b193A-'))) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b193A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    const many = (key, who, prompt, options, min, max, extra = {}) => [].concat(max > 0 ? ask(`b193A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-many', private: true, source, title: source, prompt, options, min: Math.min(min, max), max, ...extra })) || [] : []);
    const yesNo = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];
    switch (e.kind) {
      case 'b193A-mass': {
        const hosts = {};
        for (const { card: c, owner } of massCards(game, you.playerId, e)) {
          if (!isAura(definitionFor(game, c))) continue;
          const pid = e.all ? owner : you.playerId, rows = auraHosts(game, c, pid);
          if (rows.length) hosts[c.instanceId] = rows.length === 1 ? rows[0].id : choose(`aura:${c.instanceId}`, playerOf(game, pid), `Attach ${nameOf(game, c)} to what?`, rows, { private: false });
        }
        bindings[e.hostBind] = hosts;
        break;
      }
      case 'b193A-exhume': {
        const picks = [];
        for (const p of apnap(game)) {
          const rows = (p.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature'));
          if (rows.length) picks.push(rows.length === 1 ? rows[0].instanceId : choose(`exhume:${p.playerId}`, p, `${p.displayName}: put which creature card onto the battlefield?`, rows.map(opt), { private: false }));
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b193A-loam': {
        const picks = [];
        for (const p of apnap(game)) {
          const rows = (p.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature'));
          picks.push(...many(`loam:${p.playerId}`, you, `Choose up to one creature card in ${p.displayName}'s graveyard.`, rows.map(opt), 0, Math.min(1, rows.length), { private: false }));
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b193A-round': {
        const rounds = [], gone = new Set();
        const times = Math.max(0, Number(bindings.X || 0)) + 1;
        for (let i = 0; i < times; i++) {
          // A token, or a creature owned by someone else, that already left is not yours any more in a later round.
          const rows = creaturesOf(game, you.playerId).filter(c => !gone.has(c.instanceId));
          if (!rows.length) break;
          const ids = many(`round:${i}`, you, `Time ${i + 1} of ${times}: choose any number of creatures to exile and return.`, rows.map(opt), 0, rows.length, { private: false });
          rounds.push(ids);
          for (const id of ids) { const c = rows.find(x => x.instanceId === id); if (c && (c.token || (c.ownerId && c.ownerId !== you.playerId))) gone.add(id); }
        }
        bindings[e.pickBind] = rounds;
        break;
      }
      case 'b193A-research': {
        const who = playerOf(game, bindings[e.playerBind]); if (!who) break;
        const rows = [...(who.deck.hand || []), ...(who.deck.remainingLibrary || []).slice(0, 3)];
        const lands = rows.filter(c => isType(definitionFor(game, c), 'Land'));
        let how = 'two';
        if (lands.length) how = choose('how', who, 'Discard one land card, or two cards?', [{ id: 'land', label: 'Discard one land card' }, { id: 'two', label: 'Discard two cards' }]);
        bindings[e.pickBind] = how === 'land'
          ? [choose('land', who, 'Discard which land card?', lands.map(opt))]
          : many('two', who, 'Discard two cards.', rows.map(opt), 2, Math.min(2, rows.length));
        break;
      }
      case 'b193A-felothar': {
        const draw = Math.max(0, Number(bindings.sacrificedToughness || 0)), lose = Math.max(0, Number(bindings.sacrificedPower || 0));
        const rows = [...(you.deck.hand || []), ...(you.deck.remainingLibrary || []).slice(0, draw)];
        const n = Math.min(lose, rows.length);
        bindings[e.pickBind] = n ? many('discard', you, `You draw ${draw} card${draw === 1 ? '' : 's'}, then discard ${n}. Choose what to discard.`, rows.map(opt), n, n) : [];
        break;
      }
      case 'b193A-stargaze': {
        const x = Math.max(0, Number(bindings.X || 0)), rows = (you.deck.remainingLibrary || []).slice(0, 2 * x), n = Math.min(x, rows.length);
        bindings[e.pickBind] = n ? many('keep', you, `Put ${n} into your hand; the rest go to your graveyard.`, rows.map(opt), n, n) : [];
        break;
      }
      case 'b193A-flow': {
        const rows = (you.deck.remainingLibrary || []).slice(0, 3), gy = (you.deck.graveyard || []).map(c => definitionFor(game, c));
        const two = gy.some(d => isType(d, 'Instant')) && gy.some(d => isType(d, 'Sorcery'));
        const n = Math.min(two ? 2 : 1, rows.length);
        bindings[e.pickBind] = n ? many('keep', you, `Put ${n} into your hand; the rest go to the bottom.`, rows.map(opt), n, n) : [];
        break;
      }
      case 'b193A-bones-discard': {
        const picks = {};
        for (const pid of apnap(game).map(p => p.playerId).filter(id => [].concat(bindings[e.bind] || []).includes(id))) {
          const who = playerOf(game, pid), rows = who.deck.hand || [];
          if (rows.length) picks[pid] = choose(`bones:${pid}`, who, `${who.displayName}: discard a card.`, rows.map(opt));
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b193A-turnabout': {
        const who = playerOf(game, bindings[e.playerBind]); if (!who) break;
        bindings[e.typeBind] = choose('type', you, 'Choose artifact, creature, or land.', ['Artifact', 'Creature', 'Land'].map(t => ({ id: t, label: t })), { private: false });
        bindings[e.modeBind] = choose('mode', you, `${who.displayName}'s permanents of that type: tap the untapped ones, or untap the tapped ones?`, [{ id: 'tap', label: 'Tap all untapped' }, { id: 'untap', label: 'Untap all tapped' }], { private: false });
        break;
      }
      case 'b193A-vona': {
        // Ascend: you get the blessing as the spell resolves if you control ten or more permanents.
        const half = !!you.citysBlessing || controlled(game, you.playerId).length >= 10, picks = [];
        for (const p of opponentsOf(game, you.playerId)) {
          const rows = creaturesOf(game, p.playerId), n = half ? Math.ceil(rows.length / 2) : Math.min(1, rows.length);
          picks.push(...(n === rows.length ? rows.map(c => c.instanceId) : many(`vona:${p.playerId}`, p, `${p.displayName}: sacrifice ${n} creature${n === 1 ? '' : 's'}.`, rows.map(opt), n, n, { private: false })));
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b193A-archfiend': {
        const picks = [];
        for (const p of opponentsOf(game, you.playerId)) {
          const all = creaturesOf(game, p.playerId); if (!all.length) continue;
          const pow = c => effectivePower(c, definitionFor(game, c), game), best = Math.max(...all.map(pow)), rows = all.filter(c => pow(c) === best);
          picks.push(rows.length === 1 ? rows[0].instanceId : choose(`arch:${p.playerId}`, p, `${p.displayName}: sacrifice a creature with the greatest power.`, rows.map(opt), { private: false }));
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b193A-swash': {
        const treasures = controlled(game, you.playerId).filter(c => /\bTreasure\b/.test(subLine(definitionFor(game, c))));
        const gone = many('treasures', you, 'Sacrifice any number of Treasures (or none).', treasures.map(opt), 0, treasures.length, { private: false });
        bindings[e.pickBind] = gone;
        if (!gone.length) { bindings[e.targetBind] = []; break; }
        const rows = candidatesFor(game, { kind: 'target', scope: 'target creature' }, you, top.card || null);
        bindings[e.targetBind] = many('targets', you, `Choose up to ${gone.length} creature${gone.length === 1 ? '' : 's'} to gain double strike.`, rows, 0, Math.min(gone.length, rows.length), { private: false });
        break;
      }
      case 'b193A-remake': {
        const hit = onField(game, bindings[e.bind]); if (!hit) break;
        const who = playerOf(game, ctrlOf(hit.card, hit.player)), rows = (who?.deck.remainingLibrary || []).slice(0, 2);
        bindings[e.pickBind] = rows.length < 2 ? rows[0]?.instanceId : choose('dread', who, 'Manifest dread: choose one to manifest; the other goes to your graveyard.', rows.map(opt));
        break;
      }
      case 'b193A-bogbonder': {
        const moves = [], to = bindings[e.bind];
        for (const c of creaturesOf(game, you.playerId).filter(x => x.instanceId !== to)) {
          for (const [kind, n] of Object.entries(c.counters || {}).filter(([, n]) => Number(n) > 0)) {
            const take = Math.min(Number(n), Math.max(0, Number(ask(`b193A:move:${c.instanceId}:${kind}`, () => ({ playerId: you.playerId, cancellable: false, kind: 'number', source, title: source, prompt: `Move how many ${kind} counters from ${nameOf(game, c)}?`, min: 0, max: Number(n) }))) || 0));
            if (take) moves.push({ from: c.instanceId, kind, n: take });
          }
        }
        bindings[e.pickBind] = moves;
        break;
      }
      case 'b193A-tide': {
        const keep = [];
        for (const p of apnap(game)) {
          const rows = controlled(game, p.playerId).filter(c => !isType(definitionFor(game, c), 'Land'));
          if (rows.length) keep.push(rows.length === 1 ? rows[0].instanceId : choose(`tide:${p.playerId}`, p, `${p.displayName}: choose a nonland permanent to keep.`, rows.map(opt), { private: false }));
        }
        bindings[e.pickBind] = keep;
        break;
      }
      case 'b193A-snort': {
        bindings[e.pickBind] = apnap(game).filter(p => choose(`snort:${p.playerId}`, p, `${p.displayName}: discard your hand and draw five cards?`, yesNo, { private: false }) === 'yes').map(p => p.playerId);
        break;
      }
      case 'b193A-story': {
        bindings[e.pickBind] = opponentsOf(game, bindings.eventPlayer).filter(p => choose(`story:${p.playerId}`, p, `${p.displayName}: draw a card?`, yesNo, { private: false }) === 'yes').map(p => p.playerId);
        break;
      }
      case 'b193A-module': {
        const hit = onField(game, bindings[e.bind]), who = hit ? null : playerOf(game, bindings[e.bind]);
        const kinds = hit ? Object.entries(hit.card.counters || {}).filter(([, n]) => Number(n) > 0).map(([k]) => k)
          : who ? [...(Number(who.poison || 0) > 0 ? ['poison'] : []), ...(Number(who.energy || 0) > 0 ? ['energy'] : [])] : [];
        bindings[e.pickBind] = kinds.length > 1 ? choose('kind', you, 'Choose a kind of counter.', kinds.map(k => ({ id: k, label: k })), { private: false }) : kinds[0] || null;
        break;
      }
      case 'b193A-tormentor': {
        const who = playerOf(game, bindings[e.playerBind]); if (!who) break;
        const rows = creaturesOf(game, who.playerId);
        const options = [...(rows.length ? [{ id: 'sac', label: 'Sacrifice a creature' }] : []), ...(Number(who.life) >= 3 && !lifeFixed(game, who) ? [{ id: 'pay', label: 'Pay 3 life' }] : []), { id: 'no', label: `Neither: ${you.displayName} draws a card` }];
        const how = options.length > 1 ? choose('torment', who, `${who.displayName}: sacrifice a creature or pay 3 life?`, options, { private: false }) : 'no';
        bindings[e.pickBind] = { how, id: how === 'sac' ? (rows.length === 1 ? rows[0].instanceId : choose('torment-sac', who, 'Sacrifice which creature?', rows.map(opt), { private: false })) : null };
        break;
      }
      case 'b193A-chosen': {
        const hit = onField(game, bindings.eventCard);
        if (hit && isAura(definitionFor(game, hit.card))) bindings[e.pickBind] = choose('attach', you, `Attach ${nameOf(game, hit.card)} to the Cat token?`, yesNo, { private: false }) === 'yes';
        break;
      }
      case 'b193A-ritual': {
        const mine = creaturesOf(game, you.playerId); if (!mine.length) break;
        const seen = (you.deck.remainingLibrary || []).slice(0, 7);
        const sac = choose('sac', you, `You see: ${seen.map(c => nameOf(game, c)).join(', ')}. Sacrifice a creature?`, [{ id: 'no', label: 'No' }, ...mine.map(opt)]);
        bindings[e.sacBind] = sac === 'no' ? null : sac;
        const gone = mine.find(c => c.instanceId === sac); if (!gone) break;
        const limit = 1 + mv(definitionFor(game, gone));
        const rows = seen.filter(c => { const d = definitionFor(game, c); return isType(d, 'Creature') && mv(d) <= limit; });
        if (rows.length) { const got = choose('get', you, `Put a creature card with mana value ${limit} or less onto the battlefield?`, [{ id: 'none', label: 'None' }, ...rows.map(opt)]); bindings[e.pickBind] = got === 'none' ? null : got; }
        break;
      }
      case 'b193A-scavenger': {
        const rows = controlled(game, you.playerId).filter(c => c.instanceId !== bindings.sourceId && !isType(definitionFor(game, c), 'Land'));
        if (rows.length < 3 || choose('will', you, 'Sacrifice three other nonland permanents?', yesNo, { private: false }) !== 'yes') break;
        const sac = many('sac', you, 'Sacrifice three other nonland permanents.', rows.map(opt), 3, 3, { private: false });
        if (sac.length !== 3) break;
        bindings[e.sacBind] = sac;
        const creature = c => isType(definitionFor(game, c), 'Creature');
        const back = [...(you.deck.graveyard || []).filter(creature), ...rows.filter(c => sac.includes(c.instanceId) && !c.token && (!c.ownerId || c.ownerId === you.playerId) && creature(c))];
        if (back.length) bindings[e.pickBind] = choose('back', you, 'Return which creature card?', back.map(opt), { private: false });
        break;
      }
      default: break;
    }
  }
}

// --- Resolution -----------------------------------------------------------------------------------------------------------------
/** run(effects, extraBindings, controllerId) applies sub-effects through the normal engine. */
export function applyB193A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId), events = { onEvent: emit };
  const sacrifice = c => { const n = nameOf(game, c); moveCard(game, c.instanceId, 'graveyard', { moveReason: 'sacrifice', ...events }); notes.push(`${n} is sacrificed.`); };
  const toHand = id => { if (locateCardInGame(game, id)) moveCard(game, id, 'hand', events); };
  const loseLife = (who, n) => run([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }], null, who);
  const discard = (who, ids) => {
    const mine = ids.filter(id => (playerOf(game, who)?.deck.hand || []).some(c => c.instanceId === id));
    if (mine.length) run([{ kind: 'discard', scope: 'you', amount: mine.length, cardsBind: 'discard193A' }], { discard193A: mine }, who);
  };
  switch (effect.kind) {
    case 'b193A-mass': {
      // Every card enters at once; an Aura's host was chosen before anything moved. An Aura with nothing to enchant stays put.
      const hosts = bindings[effect.hostBind] || {};
      for (const { card, owner } of massCards(game, controllerId, effect)) {
        const d = definitionFor(game, card), n = d?.name || 'A card', host = hosts[card.instanceId];
        if (isAura(d) && !(host && (onField(game, host) || playerOf(game, host)))) { notes.push(`${n} has nothing to enchant and stays in the graveyard.`); continue; }
        moveCard(game, card.instanceId, 'battlefield', { controllerId: effect.all ? owner : controllerId, ...events });
        if (isAura(d)) attach(game, card.instanceId, host);
        notes.push(`${n} returns to the battlefield.`);
      }
      return;
    }
    case 'b193A-exhume':
    case 'b193A-loam': {
      for (const id of [].concat(bindings[effect.pickBind] || [])) {
        const hit = locateCardInGame(game, id); if (!hit || hit.zone !== 'graveyard') continue;
        const n = nameOf(game, hit.card);
        moveCard(game, id, 'battlefield', { controllerId: effect.kind === 'b193A-loam' ? controllerId : hit.player.playerId, ...events });
        if (effect.kind === 'b193A-loam') { const live = onField(game, id); if (live) live.card.temporaryEffects = [...(live.card.temporaryEffects || []), { kind: 'animate', subtypes: ['Zombie'] }]; }
        notes.push(`${n} is put onto the battlefield.`);
      }
      return;
    }
    case 'b193A-round': {
      for (const ids of bindings[effect.pickBind] || []) {
        const gone = [];
        for (const id of ids) { const h = onField(game, id); if (!h || ctrlOf(h.card, h.player) !== controllerId) continue; const token = !!h.card.token; notes.push(`${nameOf(game, h.card)} is exiled.`); moveCard(game, id, 'exile', events); if (!token) gone.push(id); }
        for (const id of gone) { const h = locateCardInGame(game, id); if (h?.zone !== 'exile') continue; moveCard(game, id, 'battlefield', { controllerId: h.card.ownerId || h.player.playerId, ...events }); notes.push(`${nameOf(game, h.card)} returns to the battlefield.`); }
      }
      return;
    }
    case 'b193A-research': {
      const who = playerOf(game, bindings[effect.playerBind]); if (!who) return;
      run([{ kind: 'draw', scope: 'you', amount: 3 }], null, who.playerId);
      discard(who.playerId, [].concat(bindings[effect.pickBind] || []));
      return;
    }
    case 'b193A-felothar': {
      const n = Math.max(0, Number(bindings.sacrificedToughness || 0));
      if (n) run([{ kind: 'draw', scope: 'you', amount: n }]);
      discard(controllerId, [].concat(bindings[effect.pickBind] || []));
      return;
    }
    case 'b193A-stargaze': {
      const x = Math.max(0, Number(bindings.X || 0)), top = (me?.deck.remainingLibrary || []).slice(0, 2 * x).map(c => c.instanceId);
      const keep = new Set([].concat(bindings[effect.pickBind] || []));
      for (const id of top) if (!keep.has(id)) moveCard(game, id, 'graveyard', events);
      for (const id of top) if (keep.has(id)) toHand(id);
      notes.push(`${me?.displayName} looks at ${top.length} cards and keeps ${keep.size}.`);
      if (x) loseLife(controllerId, x);
      return;
    }
    case 'b193A-flow': {
      const lib = me?.deck.remainingLibrary || [], top = lib.slice(0, 3).map(c => c.instanceId), keep = new Set([].concat(bindings[effect.pickBind] || []));
      for (const id of top) if (keep.has(id)) toHand(id);
      for (const id of top) if (!keep.has(id)) { const at = lib.findIndex(c => c.instanceId === id); if (at >= 0) lib.push(lib.splice(at, 1)[0]); }
      notes.push(`${me?.displayName} puts ${keep.size} into hand and the rest on the bottom.`);
      return;
    }
    case 'b193A-mathemagics': {
      const who = playerOf(game, bindings[effect.playerBind]); if (!who) return;
      // A library is never that large: past it the player simply draws from an empty library.
      run([{ kind: 'draw', scope: 'you', amount: Math.min(2 ** Math.max(0, Number(bindings.X || 0)), (who.deck.remainingLibrary || []).length + 1) }], null, who.playerId);
      return;
    }
    case 'b193A-hex': {
      const them = playerOf(game, bindings.eventPlayer);
      run([{ kind: 'roll-die', sides: 6 }]);
      const n = Number(bindings.dieResult || 0), src = onField(game, bindings.sourceId);
      if (them && !them.eliminated && n) {
        const dealt = preventDamage(game, them.playerId, n, bindings.sourceId);
        if (dealt && !lifeFixed(game, them)) {
          them.life = Math.max(0, Number(them.life || 0) - dealt);
          emit({ type: 'damage-player', playerId: them.playerId, amount: dealt, sourceId: bindings.sourceId, controllerId: them.playerId, combat: false });
          notes.push(`Maddening Hex deals ${dealt} damage to ${them.displayName}.`);
        }
      }
      if (!src) return;
      const others = living(game).filter(p => p.playerId !== ctrlOf(src.card, src.player) && p.playerId !== src.card.attachedTo);
      if (!others.length) return;
      const next = others[Math.floor(Math.random() * others.length)];
      attach(game, src.card.instanceId, next.playerId);
      notes.push(`Maddening Hex now enchants ${next.displayName}.`);
      return;
    }
    case 'b193A-bones-discard': {
      for (const [pid, id] of Object.entries(bindings[effect.pickBind] || {})) discard(pid, [id]);
      return;
    }
    case 'b193A-bones-mill': {
      const ids = [].concat(bindings[effect.bind] || []).filter(id => playerOf(game, id) && !playerOf(game, id).eliminated);
      for (const pid of ids) run([{ kind: 'mill', scope: 'you', amount: 1 }], null, pid);
      for (const pid of ids) loseLife(pid, 1);
      return;
    }
    case 'b193A-destroy-two': {
      for (const bind of effect.binds) if (bindings[bind] && onField(game, bindings[bind])) run([{ kind: 'destroy', bind }]);
      return;
    }
    case 'b193A-turnabout': {
      const who = playerOf(game, bindings[effect.playerBind]), type = bindings[effect.typeBind], tap = bindings[effect.modeBind] === 'tap';
      if (!who || !type) return;
      let n = 0;
      for (const c of controlled(game, who.playerId).filter(x => isType(definitionFor(game, x), type) && !!x.tapped !== tap)) {
        c.tapped = tap; n++;
        if (tap) emit({ type: 'tapped', sourceId: c.instanceId, controllerId: who.playerId, byControllerId: controllerId, wasTapped: false });
      }
      notes.push(`${n} ${type.toLowerCase()}${n === 1 ? '' : 's'} ${tap ? 'tapped' : 'untapped'}.`);
      return;
    }
    case 'b193A-vona': {
      if (controlled(game, controllerId).length >= 10 && me) me.citysBlessing = true;
      for (const id of [].concat(bindings[effect.pickBind] || [])) { const h = onField(game, id); if (h) sacrifice(h.card); }
      return;
    }
    case 'b193A-archfiend': {
      // The power of each is read before any leaves (they are sacrificed at once).
      const rows = [].concat(bindings[effect.pickBind] || []).map(id => onField(game, id)).filter(Boolean).map(h => ({ c: h.card, p: effectivePower(h.card, definitionFor(game, h.card), game) }));
      for (const r of rows) sacrifice(r.c);
      const best = Math.max(0, ...rows.map(r => r.p));
      if (best > 0) run([{ kind: 'life', scope: 'you', amount: best, deltaSign: 1 }]);
      return;
    }
    case 'b193A-calamity': {
      const limit = Number(bindings.revealedManaValueB191B || 0);
      const gone = fieldOf(game).filter(({ c }) => { const d = definitionFor(game, c); return !c.phasedOut && (isType(d, 'Creature') || isType(d, 'Planeswalker')) && mv(d) < limit; }).map(({ c }) => c);
      for (const c of gone) { notes.push(`${nameOf(game, c)} is exiled.`); moveCard(game, c.instanceId, 'exile', events); }
      return;
    }
    case 'b193A-swash': {
      const gone = [].concat(bindings[effect.pickBind] || []).map(id => onField(game, id)).filter(Boolean);
      for (const h of gone) sacrifice(h.card);
      if (!gone.length) return;
      for (const id of [].concat(bindings[effect.targetBind] || []).slice(0, gone.length)) if (onField(game, id)) run([{ kind: 'grant-keyword', bind: 'swash193Aone', keyword: 'double strike', enabled: true, expires: 'cleanup' }], { swash193Aone: id });
      return;
    }
    case 'b193A-remake': {
      const hit = onField(game, bindings[effect.bind]); if (!hit) return;
      const who = ctrlOf(hit.card, hit.player);
      run([{ kind: 'destroy', bind: effect.bind }]);
      // The player whose creature it was manifests, even if it survived (indestructible).
      run([{ kind: 'manifest', whose: 'you', dreadBind: 'dread193A' }], { dread193A: { manifest: bindings[effect.pickBind] } }, who);
      return;
    }
    case 'b193A-reins': {
      const them = playerOf(game, bindings[effect.playerBind]); if (!them) return;
      const mine = creaturesOf(game, controllerId), theirs = creaturesOf(game, them.playerId);
      for (const c of [...mine, ...theirs]) c.tapped = false;
      const give = (list, to) => { for (const c of list) run([{ kind: 'gain-control', bind: 'reins193A', untilEndOfTurn: true }], { reins193A: c.instanceId }, to); };
      give(theirs, controllerId); give(mine, them.playerId);
      for (const c of [...mine, ...theirs]) run([{ kind: 'grant-keyword', bind: 'reins193A', keyword: 'haste', enabled: true, expires: 'cleanup' }], { reins193A: c.instanceId });
      return;
    }
    case 'b193A-bogbonder': {
      const to = onField(game, bindings[effect.bind]); if (!to) return;
      for (const m of bindings[effect.pickBind] || []) {
        const from = onField(game, m.from); if (!from) continue;
        const n = Math.min(m.n, Number(from.card.counters?.[m.kind] || 0)); if (!n) continue;
        from.card.counters[m.kind] -= n;
        to.card.counters = { ...(to.card.counters || {}), [m.kind]: Number(to.card.counters?.[m.kind] || 0) + n };
        emit({ type: 'counter-added', sourceId: to.card.instanceId, counter: m.kind, amount: n, controllerId });
        notes.push(`${n} ${m.kind} counter${n === 1 ? '' : 's'} moved to ${nameOf(game, to.card)}.`);
      }
      return;
    }
    case 'b193A-tide': {
      const keep = new Set([].concat(bindings[effect.pickBind] || []));
      const back = fieldOf(game).filter(({ c }) => !c.phasedOut && !keep.has(c.instanceId) && !isType(definitionFor(game, c), 'Land')).map(({ c }) => c);
      for (const c of back) { notes.push(`${nameOf(game, c)} returns to its owner's hand.`); moveCard(game, c.instanceId, 'hand', events); }
      const mine = (me?.deck.hand || []).length;
      const n = opponentsOf(game, controllerId).filter(p => (p.deck.hand || []).length > mine).length;
      if (n) run([{ kind: 'draw', scope: 'you', amount: n }]);
      return;
    }
    case 'b193A-snort': {
      const who = [].concat(bindings[effect.pickBind] || []);
      for (const pid of who) discard(pid, (playerOf(game, pid)?.deck.hand || []).map(c => c.instanceId));
      for (const pid of who) run([{ kind: 'draw', scope: 'you', amount: 5 }], null, pid);
      for (const p of opponentsOf(game, controllerId).filter(q => who.includes(q.playerId))) {
        const dealt = preventDamage(game, p.playerId, 5, bindings.sourceId);
        if (!dealt || lifeFixed(game, p)) continue;
        p.life = Math.max(0, Number(p.life || 0) - dealt);
        emit({ type: 'damage-player', playerId: p.playerId, amount: dealt, sourceId: bindings.sourceId, controllerId: p.playerId, combat: false });
        notes.push(`Snort deals ${dealt} damage to ${p.displayName}.`);
      }
      return;
    }
    case 'b193A-story': {
      for (const pid of [].concat(bindings[effect.pickBind] || [])) run([{ kind: 'draw', scope: 'you', amount: 1 }], null, pid);
      return;
    }
    case 'b193A-module': {
      const kind = bindings[effect.pickBind], hit = onField(game, bindings[effect.bind]), who = hit ? null : playerOf(game, bindings[effect.bind]);
      if (!kind) { notes.push('There is no counter to copy.'); return; }
      if (hit) run([{ kind: 'counter', bind: effect.bind, counter: kind, amount: 1 }]);
      else if (who) { who[kind] = Number(who[kind] || 0) + 1; notes.push(`${who.displayName} gets another ${kind} counter.`); }
      return;
    }
    case 'b193A-emblem-them': {
      const who = playerOf(game, bindings[effect.playerBind]); if (!who) return;
      run([{ kind: 'emblem', text: effect.text }], null, who.playerId);
      return;
    }
    case 'b193A-triple': {
      const h = onField(game, bindings[effect.bind]); if (!h) return;
      const d = definitionFor(game, h.card), p = effectivePower(h.card, d, game), t = effectiveToughness(h.card, d, game);
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'pt', power: 2 * p, toughness: 2 * t, expires: 'cleanup' }];
      notes.push(`${nameOf(game, h.card)}'s power and toughness are tripled until end of turn.`);
      return;
    }
    case 'b193A-tezzeret': {
      const h = onField(game, bindings[effect.bind]); if (!h) return;
      const d = definitionFor(game, h.card), vehicle = /\bVehicle\b/.test(subLine(d));
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', addTypes: ['Creature'], ...(vehicle ? {} : { power: 4, toughness: 4 }) }];
      notes.push(`${d?.name || 'The artifact'} becomes an artifact creature.`);
      return;
    }
    case 'b193A-shuri': {
      const to = onField(game, bindings[effect.bind]), from = onField(game, bindings[effect.fromBind]);
      const base = to && from && to.card.instanceId !== from.card.instanceId ? copyableDef(game, from.card) : null;
      if (!base) { notes.push('Nothing is copied.'); return; }
      const card = to.card, before = nameOf(game, card);
      if (card.copyDef && card.copyUntilTurn === undefined) card.b181BPriorCopy = card.copyDef;   // a permanent copy comes back at cleanup
      card.copyDef = { ...base, definitionId: card.definitionId, keywords: [...(base.keywords || [])], typeLine: String(base.typeLine || '').replace(/\bLegendary\s+/g, '') };
      card.copyUntilTurn = game.turnNumber;
      notes.push(`${before} becomes a copy of ${base.name} until end of turn.`);
      return;
    }
    case 'b193A-tormentor': {
      const who = playerOf(game, bindings[effect.playerBind]), pick = bindings[effect.pickBind];
      if (!who) return;
      if (pick?.how === 'sac') { const h = onField(game, pick.id); if (h) { sacrifice(h.card); return; } }
      if (pick?.how === 'pay') { loseLife(who.playerId, 3); return; }
      run([{ kind: 'draw', scope: 'you', amount: 1 }]);
      return;
    }
    case 'b193A-they-make': {
      const who = playerOf(game, bindings[effect.playerBind]);
      if (who && !who.eliminated) run(effect.make.map(x => ({ ...x })), null, who.playerId);
      return;
    }
    case 'b193A-chosen': {
      const before = new Set((me?.deck.battlefield || []).map(c => c.instanceId));
      run(effect.make.map(x => ({ ...x })));
      if (!bindings[effect.pickBind]) return;
      const aura = onField(game, bindings.eventCard), cat = (me?.deck.battlefield || []).find(c => !before.has(c.instanceId) && c.token);
      if (!aura || !cat) return;
      if (!auraHosts(game, aura.card, ctrlOf(aura.card, aura.player)).some(r => r.id === cat.instanceId)) { notes.push(`${nameOf(game, aura.card)} can't enchant the token.`); return; }
      attach(game, aura.card.instanceId, cat.instanceId);
      notes.push(`${nameOf(game, aura.card)} moves to the token.`);
      return;
    }
    case 'b193A-ritual': {
      const lib = me?.deck.remainingLibrary || [], seen = lib.slice(0, 7).map(c => c.instanceId);
      if (!creaturesOf(game, controllerId).length) return;   // "if you control a creature"
      const sac = onField(game, bindings[effect.sacBind]);
      if (sac) sacrifice(sac.card);
      const got = sac ? bindings[effect.pickBind] : null;
      if (got && seen.includes(got)) { notes.push(`${nameOf(game, lib.find(c => c.instanceId === got))} is put onto the battlefield.`); moveCard(game, got, 'battlefield', { controllerId, ...events }); }
      const rest = seen.filter(id => id !== got).map(id => lib.findIndex(c => c.instanceId === id)).filter(i => i >= 0).sort((a, b) => b - a).map(i => lib.splice(i, 1)[0]);
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      lib.push(...rest);
      return;
    }
    case 'b193A-scavenger': {
      const rows = [].concat(bindings[effect.sacBind] || []).map(id => onField(game, id)).filter(Boolean);
      for (const h of rows) sacrifice(h.card);
      if (rows.length !== 3) return;
      const hit = bindings[effect.pickBind] && locateCardInGame(game, bindings[effect.pickBind]);
      if (!hit || hit.zone !== 'graveyard') return;
      const n = nameOf(game, hit.card);
      moveCard(game, hit.card.instanceId, 'battlefield', { controllerId, ...events });
      const live = onField(game, bindings[effect.pickBind]);
      if (live) live.card.counters = { ...(live.card.counters || {}), finality: 1 };
      notes.push(`${n} returns with a finality counter.`);
      return;
    }
    default: return;
  }
}
