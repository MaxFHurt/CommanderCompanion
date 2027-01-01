// Card rules batch 104 (agent C): by-hand cards from the popularity list (tests/node/b416.mjs).
// Mutant's Prey, Embiggen, The Elderspell, Lifeline, Herald of the Forgotten, Scout for Survivors, Lodestone Bauble,
// Tatsunari, Cheering Crowd, Sister of Silence, Deliver Unto Evil, Boneyard Parley, Multiple Choice, Jailbreak,
// Fighting Chance, You've Been Caught Stealing, Xira, Kinzu.
// Every reader matches its whole wording. Targets the stock requirement kinds cannot express ride on 'b101-gy-cards'
// (req.b214C, asked as the spell or ability is put on the stack); resolution choices are asked by gatherB214C (ops.js).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { manaValueOf } from './entry.js';
import { auraHosts } from './effects-b196B.js';
import { attach } from '../game/attachments.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\u2019/g, "'").replace(/\u2014/g, '-').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '').toLowerCase();
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const inGrave = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'graveyard' ? h : null; };
const head = d => String(d?.typeLine || '').split(' // ')[0].split('\u2014')[0];
const subs = d => String(d?.typeLine || '').split(' // ')[0].split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const isAura = d => /\bAura\b/.test(subs(d));
const isPermanentCard = d => !/\b(?:Instant|Sorcery)\b/.test(head(d));
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const alive = game => (game.players || []).filter(p => !p.eliminated);
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const fieldRows = (game, p, type) => (p.deck.battlefield || []).filter(c => isType(definitionFor(game, c), type));
const creatureOnBattlefield = game => (game.players || []).some(p => fieldRows(game, p, 'Creature').length);
const SWAP = (reqs, scope) => reqs.map((r, i) => (i === 0 ? { ...r, scope, label: scope } : r));

export function wholeB214C(text, c) {
  const l = norm(text);
  // Mutant's Prey
  if (l === 'target creature you control with a +1/+1 counter on it fights target creature an opponent controls') {
    const a = c('Target creature you control fights target creature an opponent controls.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'fight' || a.requirements.length !== 2) return null;
    return done(a.effects, SWAP(a.requirements, 'target creature you control with a +1/+1 counter on it'));
  }
  // Embiggen
  if (l === 'until end of turn, target non-brushwagg creature gets +1/+1 for each supertype, card type, and subtype it has')
    return done([{ kind: 'b214C-embiggen', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target non-brushwagg creature', label: 'target non-Brushwagg creature' }]);
  // The Elderspell
  if (l === 'destroy any number of target planeswalkers. choose a planeswalker you control. put two loyalty counters on it for each planeswalker destroyed this way') {
    const a = c('Destroy any number of target planeswalkers.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'destroy-many') return null;
    return done([{ kind: 'b214C-elder', bind: a.effects[0].bind, pick: 'elder214C' }], a.requirements);
  }
  // Lifeline
  if (l === "if another creature is on the battlefield, return the first card to the battlefield under its owner's control at the beginning of the next end step")
    return done([{ kind: 'condition', test: 'b214C-other-creature', iv: true, skip: 1 }, { kind: 'b214C-lifeline' }]);
  // Herald of the Forgotten
  if (l === 'if you cast it, return any number of target permanent cards with cycling abilities from your graveyard to the battlefield')
    return done([{ kind: 'condition', test: 'source-cast', skip: 1 }, { kind: 'b214C-herald', bind: 'herald214C' }],
      [{ kind: 'graveyard-multi', bind: 'herald214C', filter: 'permanent with cycling', max: 99, min: 0, onlyIf: { test: 'source-cast' }, label: 'any number of permanent cards with cycling abilities in your graveyard' }]);
  // Scout for Survivors
  if (l === 'return up to three target creature cards with total mana value 3 or less from your graveyard to the battlefield. put a +1/+1 counter on each of them')
    return done([{ kind: 'b214C-scout', bind: 'scout214C' }], [{ kind: 'b101-gy-cards', b214C: 'scout', b211Btargets: true, bind: 'scout214C', label: 'up to three creature cards with total mana value 3 or less' }]);
  // Lodestone Bauble
  if (l === "put up to four target basic land cards from a player's graveyard on top of their library in any order. that player draws a card at the beginning of the next turn's upkeep")
    return done([{ kind: 'b214C-bauble', bind: 'bauble214C' }], [{ kind: 'b101-gy-cards', b214C: 'bauble', b211Btargets: true, bind: 'bauble214C', label: "up to four basic land cards in a player's graveyard" }]);
  // Tatsunari, Toad Rider
  if (l === "tatsunari and target frog you control can't be blocked this turn except by creatures with flying or reach")
    return done([{ kind: 'b214C-fly-only', bind: 'sourceId' }, { kind: 'b214C-fly-only', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target frog creature you control', label: 'target Frog you control' }]);
  // Cheering Crowd
  if (l === 'that player may put a +1/+1 counter on this creature. if they do, they add {c} for each counter on it')
    return done([{ kind: 'b214C-crowd', bind: 'crowd214C' }]);
  // Sister of Silence
  if (l === 'counter target instant spell, sorcery spell, activated ability, or triggered ability')
    return done([{ kind: 'b214C-silence', bind: 'silence214C' }], [{ kind: 'b101-gy-cards', b214C: 'silence', b211Btargets: true, bind: 'silence214C', label: 'target instant spell, sorcery spell, activated ability, or triggered ability' }]);
  // Deliver Unto Evil
  if (l === 'choose up to four target cards in your graveyard. if you control a bolas planeswalker, return those cards to your hand. otherwise, an opponent chooses two of them. leave the chosen cards in your graveyard and put the rest into your hand. exile deliver unto evil') {
    const a = c('Exile Deliver Unto Evil.');
    if (!ok(a) || a.requirements.length) return null;
    return done([{ kind: 'b214C-deliver', bind: 'deliver214C', pick: 'deliverKeep214C' }, ...a.effects],
      [{ kind: 'graveyard-multi', bind: 'deliver214C', filter: 'card', max: 4, min: 0, label: 'up to four cards in your graveyard' }]);
  }
  // Boneyard Parley
  if (l === "exile up to five target creature cards from graveyards. an opponent separates those cards into two piles. put all cards from the pile of your choice onto the battlefield under your control and the rest into their owners' graveyards")
    return done([{ kind: 'b214C-parley', bind: 'parley214C', pick: 'parleyPile214C' }], [{ kind: 'b101-gy-cards', b214C: 'parley', b211Btargets: true, bind: 'parley214C', label: 'up to five creature cards in graveyards' }]);
  // Multiple Choice
  if (l === "if x is 1, scry 1, then draw a card. if x is 2, you may choose a player. they return a creature they control to its owner's hand. if x is 3, create a 4/4 blue and red elemental creature token. if x is 4 or more, do all of the above") {
    const token = c('Create a 4/4 blue and red Elemental creature token.');
    if (!ok(token) || token.effects.length !== 1 || token.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b214C-choice', bind: 'choice214C', token: token.effects[0] }]);
  }
  // Jailbreak
  if (l === "return target permanent card in an opponent's graveyard to the battlefield under their control. when that permanent enters, return up to one target permanent card with equal or lesser mana value from your graveyard to the battlefield")
    return done([{ kind: 'b214C-jail', bind: 'jail214C', pick: 'jailBack214C' }], [{ kind: 'b101-gy-cards', b214C: 'jail', b211Btargets: true, bind: 'jail214C', label: "a permanent card in an opponent's graveyard" }]);
  // Fighting Chance
  if (l === 'for each blocking creature, flip a coin. if you win the flip, prevent all combat damage that would be dealt by that creature this turn')
    return done([{ kind: 'b214C-chance' }]);
  // You've Been Caught Stealing
  if (l === 'each creature blocks this turn if able') return done([{ kind: 'b214C-all-block' }]);
  if (l === 'you create a treasure token for each opponent who was dealt damage this turn') {
    const a = c('Create a Treasure token.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b214C-stealing', token: a.effects[0] }]);
  }
  // Xira, the Golden Sting
  if (l === 'put an egg counter on another target creature without an egg counter on it. when that creature dies, if it has an egg counter on it, draw a card and create a 1/1 black insect creature token with flying') {
    const reward = c('Draw a card and create a 1/1 black Insect creature token with flying.');
    if (!ok(reward) || reward.requirements.length) return null;
    return done([{ kind: 'b214C-egg', bind: 'target0', reward: reward.effects }], [{ kind: 'target', bind: 'target0', scope: 'target creature|nocounter:egg', notSource: true, label: 'another target creature without an egg counter' }]);
  }
  // Kinzu of the Bleak Coven
  if (l === "you may pay 2 life and exile it. if you do, create a token that's a copy of that creature, except it's 1/1 and has toxic 1")
    return done([{ kind: 'b214C-kinzu', bind: 'kinzu214C' }]);
  return null;
}

/** Targets asked as the spell or ability is put on the stack (dispatched from effects-b101.js on req.b214C). */
export function gatherReqB214C(game, ctx, req, bindings, ask, key, title, base, util) {
  const { player } = ctx;
  const row = (c, q, sub) => util.cardOption(game, c, q, sub);
  const many = (rows, max, prompt, k = key) => (rows.length ? ask(k, () => ({ ...base, kind: 'choose-many', title, prompt, options: rows, min: 0, max: Math.min(max, rows.length) })) : []);
  const one = (rows, prompt, k = key) => ask(k, () => ({ ...base, kind: 'choose-one', title, prompt, options: rows }));
  if (req.b214C === 'scout') {
    const picked = []; let left = 3;
    while (picked.length < 3) {
      const rows = (player.deck.graveyard || []).filter(c => !picked.includes(c.instanceId) && isType(definitionFor(game, c), 'Creature') && manaValueOf(definitionFor(game, c)) <= left);
      if (!rows.length) break;
      const id = one([...rows.map(c => row(c, player, `Mana value ${manaValueOf(definitionFor(game, c))}`)), { id: 'none', label: 'Done' }], `Return a creature card (mana value ${left} or less left), or Done.`, `${key}:${picked.length}`);
      if (!id || id === 'none' || !rows.some(c => c.instanceId === id)) break;
      picked.push(id); left -= manaValueOf(definitionFor(game, rows.find(c => c.instanceId === id)));
    }
    bindings[req.bind] = picked;
  } else if (req.b214C === 'bauble') {
    const basics = p => (p.deck.graveyard || []).filter(c => { const h = head(definitionFor(game, c)); return /\bBasic\b/.test(h) && /\bLand\b/.test(h); });
    const owners = alive(game).filter(p => basics(p).length);
    const who = owners.length > 1 ? playerOf(game, one(owners.map(p => ({ id: p.playerId, label: `${p.displayName}'s graveyard (${basics(p).length} basic land cards)` })), 'Choose the graveyard.', `${key}:who`)) : owners[0];
    bindings[req.bind] = who ? many(basics(who).map(c => row(c, who, 'Graveyard')), 4, 'Choose up to four basic land cards. The first one you choose goes on top.') : [];
  } else if (req.b214C === 'parley') {
    const rows = alive(game).flatMap(p => (p.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature')).map(c => row(c, p, `${p.displayName}'s graveyard`)));
    bindings[req.bind] = many(rows, 5, 'Choose up to five creature cards from graveyards.');
  } else if (req.b214C === 'jail') {
    const rows = alive(game).filter(p => p.playerId !== player.playerId).flatMap(p => (p.deck.graveyard || []).filter(c => isPermanentCard(definitionFor(game, c))).map(c => row(c, p, `${p.displayName}'s graveyard`)));
    bindings[req.bind] = rows.length ? one(rows, "Choose a permanent card in an opponent's graveyard.") : null;
  } else if (req.b214C === 'silence') {
    const rows = (game.stack || []).filter(x => x.sourceId !== bindings.sourceId || x.kind === 'spell').filter(x => x.kind === 'ability' || x.kind === 'trigger' || ((x.kind === 'spell' || x.kind === 'spell-copy') && /\b(?:Instant|Sorcery)\b/.test(head(definitionFor(game, x.card)))))
      .map(x => ({ id: x.id, label: x.label || x.name || 'Stack object', sub: playerOf(game, x.controllerId)?.displayName || x.kind, definitionId: x.sourceDefinitionId }));
    bindings[req.bind] = rows.length ? one(rows, 'Counter which spell or ability?') : null;
  } else return false;
  return true;
}

/** Choices made while resolving (ops.js, beside gatherB213C). */
export function gatherB214C(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b214C-'))) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: nameOf(game, c), sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const put = (key, who, spec) => ask(`b214C:${key}`, () => ({ playerId: who.playerId, cancellable: false, private: false, source, title: source, ...spec }));
    const choose = (key, who, prompt, options) => put(key, who, { kind: 'choose-one', prompt, options });
    const chooseMany = (key, who, prompt, options, min, max) => put(key, who, { kind: 'choose-many', prompt, options, min, max });
    const yesNo = (key, who, prompt) => choose(key, who, prompt, [{ id: 'yes', label: 'Yes' }, { id: 'none', label: 'No' }]);
    const opponents = alive(game).filter(p => p.playerId !== you.playerId);
    const pickOpponent = (key, why) => (opponents.length > 1 ? playerOf(game, choose(key, you, why, opponents.map(p => ({ id: p.playerId, label: p.displayName })))) : opponents[0]);
    if (e.kind === 'b214C-herald') {
      const hosts = {};
      for (const id of [].concat(bindings[e.bind] || [])) {
        const c = inGrave(game, id)?.card;
        if (!c || !isAura(definitionFor(game, c))) continue;
        const rows = auraHosts(game, c, you.playerId);
        if (rows.length) hosts[id] = rows.length === 1 ? rows[0].id : choose(`herald:${id}`, you, `Attach ${nameOf(game, c)} to what?`, rows);
      }
      bindings.heraldHosts214C = hosts;
    }
    if (e.kind === 'b214C-elder') {
      const doomed = new Set([].concat(bindings[e.bind] || []));
      const rows = fieldRows(game, you, 'Planeswalker');
      const safe = rows.filter(c => !doomed.has(c.instanceId));
      bindings[e.pick] = safe.length > 1 ? choose('elder', you, 'Put two loyalty counters per destroyed planeswalker on which of yours?', safe.map(opt)) : safe[0]?.instanceId || null;
    }
    if (e.kind === 'b214C-crowd') {
      const them = playerOf(game, bindings.eventPlayer);
      if (!them || !onField(game, bindings.sourceId)) continue;
      bindings[e.bind] = yesNo('crowd', them, `Put a +1/+1 counter on ${source}? You then add {C} for each counter on it.`);
    }
    if (e.kind === 'b214C-deliver') {
      const bolas = (you.deck.battlefield || []).some(c => { const d = definitionFor(game, c); return isType(d, 'Planeswalker') && /\bBolas\b/.test(subs(d)); });
      const rows = [].concat(bindings[e.bind] || []).map(id => inGrave(game, id)?.card).filter(Boolean);
      bindings[e.pick] = [];
      if (bolas || !rows.length) continue;
      if (rows.length <= 2) { bindings[e.pick] = rows.map(c => c.instanceId); continue; }
      const them = pickOpponent('deliver-who', 'Which opponent chooses the two cards that stay in your graveyard?');
      if (them) bindings[e.pick] = chooseMany('deliver', them, `Choose two cards that stay in ${you.displayName}'s graveyard. The rest go to their hand.`, rows.map(opt), 2, 2);
    }
    if (e.kind === 'b214C-parley') {
      const rows = [].concat(bindings[e.bind] || []).map(id => inGrave(game, id)?.card).filter(Boolean);
      bindings[e.pick] = [];
      if (!rows.length || !opponents.length) continue;
      const them = pickOpponent('parley-who', 'Which opponent separates the cards into two piles?');
      const first = [].concat(chooseMany('parley-split', them, 'Choose the cards for the first pile. The others form the second pile.', rows.map(opt), 0, rows.length) || []);
      const second = rows.map(c => c.instanceId).filter(id => !first.includes(id));
      const label = ids => ids.map(id => nameOf(game, rows.find(c => c.instanceId === id))).join(', ') || 'no cards';
      const pile = choose('parley-pile', you, 'Which pile do you put onto the battlefield?', [{ id: 'first', label: `Pile 1: ${label(first)}` }, { id: 'second', label: `Pile 2: ${label(second)}` }]);
      bindings[e.pick] = pile === 'second' ? second : first;
    }
    if (e.kind === 'b214C-jail') {
      const h = inGrave(game, bindings[e.bind]);
      bindings[e.pick] = null;
      if (!h) continue;
      const mv = manaValueOf(definitionFor(game, h.card));
      const rows = (you.deck.graveyard || []).filter(c => { const d = definitionFor(game, c); return isPermanentCard(d) && manaValueOf(d) <= mv; });
      if (!rows.length) continue;
      const id = choose('jail', you, `Return a permanent card with mana value ${mv} or less from your graveyard?`, [...rows.map(opt), { id: 'none', label: 'Return nothing' }]);
      bindings[e.pick] = id === 'none' ? null : id;
    }
    if (e.kind === 'b214C-choice') {
      const x = Number(bindings.X || 0), all = x >= 4;
      if ((x === 1 || all) && (you.deck.remainingLibrary || []).length) {
        const cards = you.deck.remainingLibrary.slice(0, 1).map(c => opt(c));
        bindings.choiceScry214C = ask('b214C:scry', () => ({ playerId: you.playerId, cancellable: false, private: true, source, kind: 'arrange', title: `${source} \u2014 Scry 1`, prompt: 'Keep the card on top, or put it on the bottom.', cards, otherZone: 'bottom' }));
      }
      if (x === 2 || all) {
        const who = choose('choice-who', you, 'Choose a player to return a creature they control?', [...alive(game).map(p => ({ id: p.playerId, label: p.displayName })), { id: 'none', label: 'No one' }]);
        const them = playerOf(game, who);
        const rows = them ? fieldRows(game, them, 'Creature') : [];
        bindings.choiceBack214C = rows.length > 1 ? choose('choice-back', them, "Return which of your creatures to its owner's hand?", rows.map(opt)) : rows[0]?.instanceId || null;
      }
    }
    if (e.kind === 'b214C-kinzu') {
      const h = inGrave(game, bindings.eventCard);
      bindings[e.bind] = null;
      if (!h || Number(you.life || 0) < 2) continue;
      bindings[e.bind] = yesNo('kinzu', you, `Pay 2 life and exile ${nameOf(game, h.card)} to create a 1/1 copy of it with toxic 1?`);
    }
  }
}

function distinctTypes(game, card) {
  const d = definitionFor(game, card), front = String(d?.typeLine || '').split(' // ')[0];
  const [left, right = ''] = front.split('\u2014');
  const words = new Set(left.split(/\s+/).filter(w => /^(?:Legendary|Basic|Snow|World|Ongoing|Artifact|Creature|Enchantment|Land|Planeswalker|Kindred|Tribal|Battle|Instant|Sorcery)$/.test(w)));
  const subtypes = new Set(right.replace(/\bTime Lord\b/, 'Time-Lord').split(/\s+/).filter(Boolean));
  if ((d?.keywords || []).some(k => /^changeling$/i.test(k)) || /(?:^|\n)changeling\b/i.test(String(d?.oracleText || ''))) for (const t of CREATURE_TYPES) subtypes.add(String(t).replace(/^Time Lord$/, 'Time-Lord'));
  words.add('Creature');   // the target is a creature now, also when an effect made it one
  for (const e of card.temporaryEffects || []) if (e?.kind === 'animate') for (const t of e.subtypes || []) subtypes.add(t);
  return words.size + subtypes.size;
}

export function applyB214C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId);
  const move = (id, to, opts = {}) => moveCard(game, id, to, { ...opts, onEvent: emit });
  const pushRun = (fx, extra, who) => { run(fx, extra, who); };
  const counter = (id, type, amount) => pushRun([{ kind: 'counter', bind: 'b214Ccounter', counter: type, amount }], { b214Ccounter: id });
  const list = v => [].concat(v || []).filter(Boolean);
  if (k === 'b214C-embiggen') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) return;
    const n = distinctTypes(game, h.card);
    pushRun([{ kind: 'pump', bind: effect.bind, power: n, toughness: n, expires: 'cleanup' }]);
  } else if (k === 'b214C-elder') {
    const ids = list(bindings[effect.bind]).filter(id => onField(game, id));
    if (ids.length) pushRun([{ kind: 'destroy-many', bind: effect.bind }]);
    const destroyed = ids.filter(id => !onField(game, id)).length;
    const pw = bindings[effect.pick];
    if (destroyed && onField(game, pw)) counter(pw, 'loyalty', 2 * destroyed);
  } else if (k === 'b214C-lifeline') {
    const id = bindings.eventCard;
    if (!inGrave(game, id)) return;
    pushRun([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b214C-lifeline-back', cardId: id }], requirements: [] }]);
    notes.push(`${nameOf(game, inGrave(game, id).card)} returns at the next end step.`);
  } else if (k === 'b214C-lifeline-back') {
    const h = inGrave(game, effect.cardId);
    if (!h) return;
    move(effect.cardId, 'battlefield', { controllerId: h.card.ownerId });
    notes.push(`${nameOf(game, h.card)} returns to the battlefield.`);
  } else if (k === 'b214C-herald') {
    const ids = list(bindings[effect.bind]).filter(id => inGrave(game, id));
    // An Aura entering this way is attached to the host chosen in gatherB214C; one with no legal host stays in the graveyard.
    // Hosts are the permanents that were there before: the cards enter at the same time.
    const hosts = bindings.heraldHosts214C || {};
    const back = ids.filter(id => !isAura(definitionFor(game, inGrave(game, id).card)) || hosts[id]);
    for (const id of back) {
      const moved = move(id, 'battlefield', { controllerId });
      if (hosts[id]) attach(game, moved.card.instanceId, hosts[id]);
    }
    if (back.length) notes.push(`${back.length} card${back.length === 1 ? '' : 's'} return${back.length === 1 ? 's' : ''} to the battlefield.`);
  } else if (k === 'b214C-scout') {
    let total = 0; const back = [];
    for (const id of list(bindings[effect.bind])) {
      const h = inGrave(game, id);
      if (!h || h.player.playerId !== controllerId) continue;
      total += manaValueOf(definitionFor(game, h.card));
      if (total > 3) break;
      move(id, 'battlefield', { controllerId }); back.push(id);
    }
    for (const id of back) if (onField(game, id)) counter(id, '+1/+1', 1);
    notes.push(`${back.length} creature${back.length === 1 ? '' : 's'} returned.`);
  } else if (k === 'b214C-bauble') {
    const ids = list(bindings[effect.bind]).filter(id => inGrave(game, id));
    if (!ids.length) return;
    const owner = inGrave(game, ids[0]).player;
    for (const id of [...ids].reverse()) move(id, 'library', { position: 'top' });
    notes.push(`${ids.length} basic land card${ids.length === 1 ? '' : 's'} put on top of ${owner.displayName}'s library.`);
    pushRun([{ kind: 'delay', when: { event: 'upkeep', whose: 'any' }, effects: [{ kind: 'b214C-draw', playerId: owner.playerId }], requirements: [] }]);
  } else if (k === 'b214C-draw') {
    if (playerOf(game, effect.playerId)) pushRun([{ kind: 'draw', scope: 'you', amount: 1 }], null, effect.playerId);
  } else if (k === 'b214C-fly-only') {
    if (onField(game, bindings[effect.bind])) pushRun([{ kind: 'combat-restriction', bind: effect.bind, restriction: 'cant-be-blocked-except-flying-reach', expires: 'cleanup' }]);
  } else if (k === 'b214C-crowd') {
    const h = onField(game, bindings.sourceId), them = playerOf(game, bindings.eventPlayer);
    if (!h || !them || bindings[effect.bind] !== 'yes') return;
    counter(bindings.sourceId, '+1/+1', 1);
    const n = Object.values(h.card.counters || {}).reduce((a, b) => a + Math.max(0, Number(b) || 0), 0);
    if (n > 0) pushRun([{ kind: 'add-mana', color: 'C', amount: n }], null, them.playerId);
    notes.push(`${them.displayName} adds ${n} {C}.`);
  } else if (k === 'b214C-silence') {
    const item = (game.stack || []).find(x => x.id === bindings[effect.bind]);
    if (!item) return;
    pushRun([{ kind: item.kind === 'spell' || item.kind === 'spell-copy' ? 'counter-spell' : 'counter-ability', bind: effect.bind }]);
  } else if (k === 'b214C-deliver') {
    const keep = new Set(list(bindings[effect.pick]));
    const back = list(bindings[effect.bind]).filter(id => inGrave(game, id) && !keep.has(id));
    for (const id of back) move(id, 'hand');
    notes.push(`${me.displayName} returns ${back.length} card${back.length === 1 ? '' : 's'} to their hand.`);
  } else if (k === 'b214C-parley') {
    const ids = list(bindings[effect.bind]).filter(id => inGrave(game, id)), pile = new Set(list(bindings[effect.pick]));
    for (const id of ids) move(id, 'exile');
    for (const id of ids) {
      if (!locateCardInGame(game, id)) continue;
      if (pile.has(id)) move(id, 'battlefield', { controllerId }); else move(id, 'graveyard');
    }
    notes.push(`${ids.filter(id => pile.has(id)).length} creature card(s) enter under ${me.displayName}'s control.`);
  } else if (k === 'b214C-jail') {
    const h = inGrave(game, bindings[effect.bind]);
    if (!h || h.player.playerId === controllerId) return;
    move(bindings[effect.bind], 'battlefield', { controllerId: h.card.ownerId });
    notes.push(`${nameOf(game, h.card)} returns to the battlefield.`);
    const back = inGrave(game, bindings[effect.pick]);
    if (back && back.player.playerId === controllerId && onField(game, bindings[effect.bind])) { move(bindings[effect.pick], 'battlefield', { controllerId }); notes.push(`${nameOf(game, back.card)} returns to the battlefield.`); }
  } else if (k === 'b214C-choice') {
    const x = Number(bindings.X || 0), all = x >= 4;
    if (x === 1 || all) {
      if (bindings.choiceScry214C) pushRun([{ kind: 'scry', bind: 'choiceScry214C', amount: 1 }]);
      pushRun([{ kind: 'draw', scope: 'you', amount: 1 }]);
    }
    if ((x === 2 || all) && onField(game, bindings.choiceBack214C)) { notes.push(`${nameOf(game, onField(game, bindings.choiceBack214C).card)} returns to its owner's hand.`); move(bindings.choiceBack214C, 'hand'); }
    if (x === 3 || all) pushRun([effect.token]);
  } else if (k === 'b214C-chance') {
    const blockers = [...new Set(Object.values(game.combatState?.blocks || {}).flatMap(b => (b?.assignments || []).map(a => a.blockerId)))].filter(id => onField(game, id));
    for (const id of blockers) pushRun([{ kind: 'flip-coin' }, { kind: 'condition', test: 'coin', won: true, skip: 1 }, { kind: 'prevent-combat', scope: 'by-card', bind: 'b214Cblocker' }], { b214Cblocker: id });
  } else if (k === 'b214C-all-block') {
    for (const p of game.players || []) for (const c of fieldRows(game, p, 'Creature')) pushRun([{ kind: 'b101-temp', bind: 'b214Cblock', fx: { kind: 'must-block-any', expires: 'cleanup' }, note: 'must block this turn if able' }], { b214Cblock: c.instanceId });
  } else if (k === 'b214C-stealing') {
    const n = (game.players || []).filter(p => p.playerId !== controllerId && game.damageTakenTurn?.[p.playerId]?.turn === game.turnNumber && game.damageTakenTurn[p.playerId].n > 0).length;
    if (n) pushRun([{ ...effect.token, amount: n }]);
    else notes.push('No opponent was dealt damage this turn.');
  } else if (k === 'b214C-egg') {
    const h = onField(game, bindings[effect.bind]);
    if (!h || Number(h.card.counters?.egg || 0) > 0) return;
    counter(h.card.instanceId, 'egg', 1);
    const src = locateCardInGame(game, bindings.sourceId)?.card;
    game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:b214C:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { event: 'b214C-egg', cardId: h.card.instanceId }, effects: effect.reward, requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName: src ? nameOf(game, src) : 'Xira' }];
  } else if (k === 'b214C-kinzu') {
    const id = bindings.eventCard;
    if (bindings[effect.bind] !== 'yes' || !inGrave(game, id) || Number(me.life || 0) < 2) return;
    me.life -= 2;
    emit({ type: 'life-lost', playerId: controllerId, amount: 2 });
    move(id, 'exile');
    notes.push(`${me.displayName} pays 2 life.`);
    if (locateCardInGame(game, id)) pushRun([{ kind: 'copy-token', bind: 'b214Ckinzu', anyZone: true, setPower: 1, setToughness: 1, except: { extraText: 'Toxic 1' } }], { b214Ckinzu: id });
  }
}

/** Xira's delayed trigger: the marked creature died with an egg counter on it. Leaving any other way drops it. */
export function dueB214C(game, d, event) {
  const w = d.when || {};
  if (w.event !== 'b214C-egg') return null;
  if (event.sourceId !== w.cardId) return { keep: true };
  if (event.type === 'dies') return { due: Number(event.last?.counters?.egg || 0) > 0 };
  if (event.type === 'zone-change' && event.from === 'battlefield' && event.to !== 'graveyard') return {};
  return { keep: true };
}

/** Lifeline's intervening "if": some creature is on the battlefield as the trigger would go on the stack. */
export function conditionHoldsB214C(game, effect) { return effect?.test === 'b214C-other-creature' ? creatureOnBattlefield(game) : undefined; }
