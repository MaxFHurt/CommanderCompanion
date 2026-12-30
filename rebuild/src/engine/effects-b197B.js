// Card rules batch 87 (agent B): popular cards still by hand (fifth pass). All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability
// resolves are asked by gatherB197B (hooked in ops.js, before the effects run).
import { definitionFor, locateCardInGame, moveCard, exiledWith, resolveAmount } from './effects.js';
import { effectivePower, cardHasKeyword } from './combat.js';
import { shuffleLibrary } from './deck.js';
import { lifeGainedB116A } from './effects-b116A.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { candidatesFor } from '../game/requirements.js';
import { enchantTarget } from '../game/attachments.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\u2019/g, "'").replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, firstId) => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subs = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(subs(d)) || /\bChangeling\b/.test(String(d?.oracleText || ''));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p, ctrl: c.controllerId || p.playerId, d: definitionFor(game, c) })));
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down card' : definitionFor(game, c)?.name || 'a card');
const opt = (game, c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: nameOf(game, c), sub: sub ?? (d?.typeLine || ''), instanceId: c.instanceId, definitionId: c.definitionId }; };
const gy = p => p?.deck?.graveyard || [];
const lib = p => p?.deck?.remainingLibrary || [];
const hand = p => p?.deck?.hand || [];
const manaValueOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const isPermanentCard = d => /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/.test(head(d));
// Subtypes that are not creature types: kept when a creature "loses all other creature types".
const OTHER_SUBTYPE = /^(?:Plains|Island|Swamp|Mountain|Forest|Desert|Gate|Cave|Lair|Locus|Mine|Tower|Power-Plant|Urza['\u2019]s|Sphere|Equipment|Vehicle|Spacecraft|Fortification|Food|Treasure|Clue|Blood|Gold|Map|Powerstone|Junk|Incubator|Aura|Saga|Case|Room|Class|Shrine|Cartouche|Curse|Background|Role|Rune|Contraption|Attraction)$/i;
const keptSubtypes = d => subs(d).split(/\s+/).filter(w => OTHER_SUBTYPE.test(w));
const isAura = d => /\bAura\b/.test(subs(d));
const isCreatureOnField = ({ c, d }) => isType(d, 'Creature') || (c.temporaryEffects || []).some(e => e?.kind === 'animate' && (e.addTypes || []).includes('Creature'));

/** Graveyard cards a cast-time target of this batch may pick (requirement kind b101-gy-cards with b197B). */
const GY_PREDS = {
  'bird-cleric': d => isPermanentCard(d) && (hasSub(d, 'Bird') || hasSub(d, 'Cleric')),
  creature: d => isType(d, 'Creature'),
  'noncreature-permanent': d => isPermanentCard(d) && !isType(d, 'Creature'),
};
export function gatherGyB197B(game, ctx, req, bindings, ask, key, title, base, util) {
  const rows = gy(ctx.player).filter(c => c.instanceId !== bindings.sourceId && GY_PREDS[req.pred](util.defOf(game, c)));
  const max = Math.min(req.max, rows.length);
  bindings[req.bind] = max ? ask(key, () => ({ ...base, kind: 'choose-many', title, prompt: `Choose up to ${req.max} ${req.label}.`, min: 0, max, options: rows.map(c => util.cardOption(game, c, ctx.player, 'Your graveyard')) })) : [];
  return true;
}
const gyReq = (bind, max, pred, label) => ({ kind: 'b101-gy-cards', b197B: true, bind, max, min: 0, mine: true, pred, label });

/** "Each creature in your party": up to one each of Cleric, Rogue, Warrior and Wizard (casting.js countPhrase). */
export function partyB197B(game, player) { return Number(resolveAmount(game, player.playerId, { kind: 'b101-party' }, {})) || 0; }

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB197B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  const one = (kind, extra = {}) => done([{ kind, ...extra }]);

  // Mercadia's Downfall
  if (l === "each attacking creature gets +1/+0 until end of turn for each nonbasic land defending player controls") return one('b197B-downfall');
  // Moira, Urborg Haunt: the same words as the b159A "Choose target … Return it to the battlefield" reading, in the other order.
  if (l === 'return to the battlefield target creature card in your graveyard that was put there from the battlefield this turn') {
    const r = c('Choose target creature card in your graveyard that was put there from the battlefield this turn. Return it to the battlefield.');
    return ok(r) ? done(r.effects, r.requirements) : null;
  }
  // Celestial Gatekeeper
  if (l === 'exile it, then return up to two target bird and/or cleric permanent cards from your graveyard to the battlefield') {
    return done([{ kind: 'b197B-exile-own-dead' }, { kind: 'b197B-gy-return', binds: ['b197Bgy'], to: 'battlefield' }], [gyReq('b197Bgy', 2, 'bird-cleric', 'Bird or Cleric permanent cards')]);
  }
  // Retrieve
  if (l === `return up to one target creature card and up to one target noncreature permanent card from your graveyard to your hand. exile ${String(sourceName).toLowerCase()}`) {
    const x = c(`Exile ${sourceName}.`);
    return ok(x) && !x.requirements.length ? done([{ kind: 'b197B-gy-return', binds: ['b197Bcr', 'b197Bnc'], to: 'hand' }, ...x.effects],
      [gyReq('b197Bcr', 1, 'creature', 'creature card'), gyReq('b197Bnc', 1, 'noncreature-permanent', 'noncreature permanent card')]) : null;
  }
  // Liliana, the Necromancer −7
  if (l === 'destroy up to two target creatures. put up to two creature cards from graveyards onto the battlefield under your control') {
    const d = c('Destroy up to two target creatures.');
    return ok(d) && d.requirements.length === 1 ? done([...d.effects, { kind: 'b197B-liliana', bind: d.requirements[0].bind }], d.requirements) : null;
  }
  // Silver Surfer, Cosmic Voyager
  if (l === "exile any number of other target permanents you control. return those cards to the battlefield under their owner's control at the beginning of the next end step. if a land enters this way, it enters tapped") {
    return done([{ kind: 'b197B-surfer', bind: 'b197Bm' }], [{ kind: 'multi-target', bind: 'b197Bm', scope: 'target permanents you control', excludeBind: 'sourceId', min: 0, max: 99, label: 'Choose any number of other permanents you control' }]);
  }
  // Slumbering Walker
  if (l === 'you may remove a counter from this creature. when you do, return target creature card with power 2 or less from your graveyard to the battlefield') return one('b197B-walker');
  // Death's Oasis
  if (l === 'mill two cards. then return a creature card with lesser mana value than the creature that died from your graveyard to your hand') return one('b197B-oasis');
  // Shanna, Purifying Blade
  if (l.replace(/^you may /, '') === "pay {x}. if you do, draw x cards. x can't be greater than the amount of life you gained this turn") return one('b197B-shanna');
  // End of the Hunt
  if (l === 'target opponent exiles a creature or planeswalker they control with the greatest mana value among creatures and planeswalkers they control') {
    return done([{ kind: 'b197B-hunt', bind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }]);
  }
  // Collision of Realms
  if (l === 'each player shuffles all creatures they own into their library. each player who shuffled a nontoken creature into their library this way reveals cards from the top of their library until they reveal a creature card, then puts that card onto the battlefield and the rest on the bottom of their library in a random order') return one('b197B-collision');
  // Moonlight Bargain
  if (l === 'look at the top five cards of your library. for each card, put that card into your graveyard unless you pay 2 life. then put the rest into your hand') return one('b197B-moonlight');
  // Standardize
  if (l === 'choose a creature type other than wall. each creature becomes that type until end of turn') return one('b197B-standardize');
  // Sensei Golden-Tail
  if (/^put a training counter on target creature\. that creature gains bushido 1 and becomes a samurai in addition to its other creature types(\. activate only as a sorcery)?$/.test(l)) {
    const p = c('Put a training counter on target creature.');
    return ok(p) && p.requirements.length === 1 ? done([...p.effects, { kind: 'b197B-sensei', bind: p.requirements[0].bind }], p.requirements) : null;
  }
  // Terrapact Intimidator
  if (l === "target opponent may have you create two lander tokens. if they don't, put two +1/+1 counters on this creature") {
    const tokens = c('Create two Lander tokens.'), counters = c('Put two +1/+1 counters on this creature.');
    return ok(tokens) && ok(counters) ? done([{ kind: 'b197B-intimidate', tokens: tokens.effects, counters: counters.effects, bind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }]) : null;
  }
  // Stream of Thought
  if (l === 'target player mills four cards. you shuffle up to four cards from your graveyard into your library') {
    const m = c('Target player mills four cards.');
    return ok(m) && m.requirements.length === 1 ? done([...m.effects, { kind: 'b197B-stream', bind: m.requirements[0].bind }], m.requirements) : null;
  }
  // Death Is Irrelevant
  if (l === 'assimilate target creature card from a graveyard') {
    return done([{ kind: 'b197B-assimilate', bind: 'grave0' }], [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target creature card in a graveyard', label: 'target creature card in a graveyard' }]);
  }
  // Assimilation Assessor
  if (l === 'assimilate a creature card exiled with it') return one('b197B-assimilate-exiled');
  return null;
}

// ---------------------------------------------------------------------------------------------
/** Choices made as it resolves (ops.js, before the effects run). */
export function gatherB197B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b197B-'))) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const head_ = who => ({ playerId: who.playerId, cancellable: false, source, title: `${source} \u2014 ${who.displayName}` });
    const one = (k, who, prompt, options, extra = {}) => { const v = ask(`b197B:${k}`, () => ({ ...head_(who), kind: 'choose-one', prompt, options, ...extra })); return options.some(o => o.id === v) ? v : options[0]?.id ?? null; };
    const many = (k, who, prompt, options, max, extra = {}) => (!options.length || max <= 0 ? [] : [].concat(ask(`b197B:${k}`, () => ({ ...head_(who), kind: 'choose-many', prompt, options, min: 0, max, ...extra })) || []).filter(id => options.some(o => o.id === id)).slice(0, max));

    switch (e.kind) {
      case 'b197B-liliana': {
        // The two targets are destroyed first: those that will reach a graveyard can be chosen too.
        const dying = [].concat(bindings[e.bind] || []).map(id => onField(game, id)).filter(h => h && !h.card.token && !cardHasKeyword(h.card, definitionFor(game, h.card), 'indestructible', game)).map(h => h.card);
        const rows = [...living(game).flatMap(p => gy(p)), ...dying].filter(x => isType(definitionFor(game, x), 'Creature'));
        bindings.b197Braise = many('raise', you, 'Put up to two creature cards from graveyards onto the battlefield under your control.', rows.map(x => opt(game, x, dying.includes(x) ? 'being destroyed' : `${playerOf(game, x.ownerId)?.displayName || ''}'s graveyard`)), Math.min(2, rows.length));
        break;
      }
      case 'b197B-surfer-back': {
        // An Aura coming back without being cast: its owner chooses what it enchants (the cards returning with it can be chosen).
        const back = e.ids.map(id => locateCardInGame(game, id)).filter(h => h?.zone === 'exile').map(h => h.card);
        const hosts = {};
        for (const a of back.filter(x => isAura(definitionFor(game, x)))) {
          const who = playerOf(game, a.ownerId), want = enchantTarget(definitionFor(game, a));
          if (!who) continue;
          const word = (want.match(/\b(creature|land|artifact|enchantment|planeswalker|permanent)\b/i) || [])[1];
          const coming = word ? back.filter(x => x !== a && !isAura(definitionFor(game, x)) && (word === 'permanent' || isType(definitionFor(game, x), word)) && (!/you control/i.test(want) || x.ownerId === who.playerId)) : [];
          const rows = [...candidatesFor(game, { kind: 'choose-permanent', scope: `target ${want}` }, who, a), ...coming.map(x => opt(game, x, 'returning'))];
          if (rows.length) hosts[a.instanceId] = one(`aura:${a.instanceId}`, who, `What does ${nameOf(game, a)} enchant as it returns?`, rows);
        }
        bindings.b197Bhosts = hosts;
        break;
      }
      case 'b197B-walker': {
        const hit = onField(game, bindings.sourceId);
        const kinds = Object.entries(hit?.card.counters || {}).filter(([, v]) => Number(v) > 0).map(([k]) => k);
        if (!kinds.length) break;
        const which = one('walker', you, 'You may remove a counter from this creature.', [{ id: 'no', label: 'Don\u2019t remove a counter' }, ...kinds.map(k => ({ id: k, label: `Remove a ${k} counter` }))]);
        if (which === 'no') break;
        bindings.b197Bcounter = which;
        const rows = gy(you).filter(x => { const d = definitionFor(game, x); return isType(d, 'Creature') && Number.isFinite(Number(d.power)) && Number(d.power) <= 2; });
        if (rows.length) bindings.b197Bback = one('walker-card', you, 'Return which creature card to the battlefield?', rows.map(x => opt(game, x)));
        break;
      }
      case 'b197B-oasis': {
        const dead = bindings.eventCard && locateCardInGame(game, bindings.eventCard)?.card;
        const limit = manaValueOf(definitionFor(game, dead || { definitionId: bindings.eventDefinitionIdB161B }));
        const rows = [...gy(you), ...lib(you).slice(0, 2)].filter(x => { const d = definitionFor(game, x); return isType(d, 'Creature') && manaValueOf(d) < limit; });
        if (rows.length) bindings.b197Boasis = one('oasis', you, `Return a creature card with mana value less than ${limit} to your hand (after milling two).`, rows.map(x => opt(game, x)), { private: true });
        break;
      }
      case 'b197B-shanna': {
        const pays = bindings.b197BplanFor;
        let max = lifeGainedB116A(game, you.playerId); 
        while (max > 0 && pays && !pays(max).ok) max--;
        const n = max > 0 ? Math.min(max, Math.max(0, Math.floor(Number(ask('b197B:shanna', () => ({ ...head_(you), kind: 'number', prompt: 'You may pay {X}. You draw X cards.', min: 0, max }))) || 0))) : 0;
        if (n > 0) bindings.b197Bpay?.(n);
        bindings.b197Bpaid = n;
        break;
      }
      case 'b197B-hunt': {
        const who = playerOf(game, bindings[e.bind]);
        if (!who) break;
        const mine = fieldOf(game).filter(r => r.ctrl === who.playerId && (isCreatureOnField(r) || isType(r.d, 'Planeswalker')));
        const top_ = Math.max(-1, ...mine.map(r => (r.c.faceDownKind ? 0 : manaValueOf(r.d))));
        const rows = mine.filter(r => (r.c.faceDownKind ? 0 : manaValueOf(r.d)) === top_);
        if (rows.length) bindings.b197Bhunt = one('hunt', who, 'Exile which one?', rows.map(r => opt(game, r.c)));
        break;
      }
      case 'b197B-moonlight': {
        const cards = lib(you).slice(0, 5);
        const max = Math.min(cards.length, Math.floor(Math.max(0, Number(you.life || 0)) / 2));
        bindings.b197Bkeep = many('moonlight', you, 'Pay 2 life for each card to keep (the others go to your graveyard).', cards.map(x => opt(game, x)), max, { private: true });
        break;
      }
      case 'b197B-standardize': {
        const v = ask('b197B:type', () => ({ ...head_(you), kind: 'text', prompt: 'Choose a creature type other than Wall', suggestions: CREATURE_TYPES.filter(t => t !== 'Wall'), mustMatchSuggestion: true }));
        bindings.b197Btype = CREATURE_TYPES.find(t => t !== 'Wall' && t.toLowerCase() === String(v || '').toLowerCase()) || null;
        break;
      }
      case 'b197B-intimidate': {
        const who = playerOf(game, bindings[e.bind]);
        if (who) bindings.b197Btokens = one('intimidate', who, `Have ${you.displayName} create two Lander tokens? If you don't, two +1/+1 counters go on the creature.`, [{ id: 'no', label: 'No (counters)' }, { id: 'yes', label: 'Yes (two Landers)' }]) === 'yes';
        break;
      }
      case 'b197B-stream': {
        const coming = bindings[e.bind] === you.playerId ? lib(you).slice(0, 4) : [];
        const rows = [...gy(you), ...coming];
        bindings.b197Bstream = many('stream', you, 'Shuffle up to four cards from your graveyard into your library.', rows.map(x => opt(game, x, coming.includes(x) ? 'being milled' : 'in your graveyard')), Math.min(4, rows.length));
        break;
      }
      case 'b197B-assimilate-exiled': {
        const rows = exiledWith(game, bindings.sourceId).filter(x => isType(definitionFor(game, x), 'Creature'));
        if (rows.length) bindings.b197Bassim = one('assim', you, 'Assimilate which creature card?', rows.map(x => opt(game, x, 'exiled with this')));
        break;
      }
      default:
    }
  }
}

// ---------------------------------------------------------------------------------------------
export function applyB197B(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => { if (locateCardInGame(game, id)) moveCard(game, id, to, { onEvent: emit, ...extra }); };
  const inZone = (id, zone) => locateCardInGame(game, id)?.zone === zone;
  const shuffle = p => { shuffleLibrary(p.deck); emit({ type: 'library-shuffled', playerId: p.playerId, controllerId: p.playerId }); };
  const assimilate = id => {
    if (!locateCardInGame(game, id)) return;
    move(id, 'battlefield', { controllerId });
    if (!onField(game, id)) return;
    bindings.__b197Ba = id;
    const keep = keptSubtypes(definitionFor(game, onField(game, id).card));
    run([{ kind: 'animate', bind: '__b197Ba', power: null, toughness: null, addTypes: ['Artifact', 'Creature'], subtypes: [...keep, 'Borg'], replaceSubtypes: true, keywords: [], colors: null, expires: null },
      { kind: 'counter', bind: '__b197Ba', counter: '+1/+1', amount: 1 }]);
  };

  if (k === 'b197B-downfall') {
    const rows = [];
    for (const a of game.combatState?.attackers || []) {
      if (!onField(game, a.instanceId)) continue;
      const n = fieldOf(game).filter(r => r.ctrl === a.defenderId && isType(r.d, 'Land') && !isType(r.d, 'Basic')).length;
      if (n) rows.push([a.instanceId, n]);
    }
    rows.forEach(([id, n], i) => { bindings[`__b197Bp${i}`] = id; run([{ kind: 'pump', bind: `__b197Bp${i}`, power: n, toughness: 0, expires: 'cleanup' }]); });
    if (!rows.length) notes.push('No attacking creature gets a bonus.');
  } else if (k === 'b197B-exile-own-dead') {
    if (inZone(bindings.sourceId, 'graveyard')) move(bindings.sourceId, 'exile');
  } else if (k === 'b197B-gy-return') {
    const ids = effect.binds.flatMap(b => [].concat(bindings[b] || [])).filter(id => inZone(id, 'graveyard'));
    for (const id of ids) move(id, effect.to, { controllerId });
    notes.push(ids.length ? `${plural(ids.length, 'card')} return${ids.length === 1 ? 's' : ''} from the graveyard.` : 'No card was returned.');
  } else if (k === 'b197B-liliana') {
    for (const id of [].concat(bindings.b197Braise || [])) if (inZone(id, 'graveyard')) move(id, 'battlefield', { controllerId });
  } else if (k === 'b197B-surfer') {
    const lands = [], others = [];
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const h = onField(game, id);
      if (!h || (h.card.controllerId || h.player.playerId) !== controllerId || id === bindings.sourceId) continue;
      const isLand = isType(definitionFor(game, h.card), 'Land'), token = !!h.card.token;
      move(id, 'exile');
      if (!token) (isLand ? lands : others).push(id);
    }
    const ids = [...others, ...lands];
    if (ids.length) run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b197B-surfer-back', ids, lands }], requirements: [] }]);
  } else if (k === 'b197B-surfer-back') {
    const waiting = effect.ids.filter(id => inZone(id, 'exile'));
    const auras = waiting.filter(id => isAura(definitionFor(game, locateCardInGame(game, id).card)));
    const bring = id => {
      const owner = locateCardInGame(game, id).card.ownerId;
      move(id, 'battlefield', { controllerId: owner, tapped: effect.lands.includes(id) });
      return onField(game, id);
    };
    for (const id of waiting.filter(x => !auras.includes(x))) if (bring(id)) notes.push(`${nameOf(game, locateCardInGame(game, id).card)} returns to the battlefield.`);
    for (const id of auras) {
      const to = bindings.b197Bhosts?.[id];
      if (!to || !(onField(game, to) || playerOf(game, to))) { notes.push('An Aura has nothing to enchant and stays in exile.'); continue; }
      const hit = bring(id);
      if (hit) hit.card.attachedTo = to;
    }
  } else if (k === 'b197B-walker') {
    const h = onField(game, bindings.sourceId), kind = bindings.b197Bcounter;
    if (!h || !kind || !(Number(h.card.counters?.[kind]) > 0)) return;
    h.card.counters = { ...h.card.counters, [kind]: Number(h.card.counters[kind]) - 1 };
    if (!h.card.counters[kind]) delete h.card.counters[kind];
    if (bindings.b197Bback && inZone(bindings.b197Bback, 'graveyard')) move(bindings.b197Bback, 'battlefield', { controllerId });
  } else if (k === 'b197B-oasis') {
    run([{ kind: 'mill', scope: 'you', amount: 2 }]);
    const id = bindings.b197Boasis;
    if (id && gy(me).some(x => x.instanceId === id)) move(id, 'hand');
  } else if (k === 'b197B-shanna') {
    const n = Number(bindings.b197Bpaid || 0);
    if (n > 0) run([{ kind: 'draw', scope: 'you', amount: n }]);
  } else if (k === 'b197B-hunt') {
    if (bindings.b197Bhunt && onField(game, bindings.b197Bhunt)) move(bindings.b197Bhunt, 'exile');
  } else if (k === 'b197B-collision') {
    const order = inOrder(game, game.activePlayerId);
    const mine = order.map(p => ({ p, rows: fieldOf(game).filter(r => (r.c.ownerId || r.p.playerId) === p.playerId && isCreatureOnField(r)) }));
    const reveal = [];
    for (const { p, rows } of mine) {
      if (!rows.length) continue;
      if (rows.some(r => !r.c.token)) reveal.push(p);
      for (const r of rows) move(r.c.instanceId, 'library');
      shuffle(p);
    }
    for (const p of reveal) {
      const seen = [];
      let found = null;
      for (const x of lib(p)) { if (isType(definitionFor(game, x), 'Creature')) { found = x; break; } seen.push(x); }
      const rest = seen.slice();
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      if (found) move(found.instanceId, 'battlefield', { controllerId: p.playerId });
      p.deck.remainingLibrary = [...lib(p).filter(x => !rest.includes(x)), ...rest];
      notes.push(`${p.displayName} reveals ${plural(seen.length + (found ? 1 : 0), 'card')}${found ? ` and puts ${nameOf(game, found)} onto the battlefield` : ''}.`);
    }
  } else if (k === 'b197B-moonlight') {
    const top5 = lib(me).slice(0, 5).map(x => x.instanceId);
    const keep = [].concat(bindings.b197Bkeep || []).filter(id => top5.includes(id)).slice(0, Math.floor(Math.max(0, Number(me.life || 0)) / 2));
    if (keep.length) run([{ kind: 'life', scope: 'you', amount: 2 * keep.length, deltaSign: -1 }]);
    for (const id of top5) move(id, keep.includes(id) ? 'hand' : 'graveyard');
    notes.push(`${me.displayName} keeps ${plural(keep.length, 'card')} and puts ${top5.length - keep.length} into their graveyard.`);
  } else if (k === 'b197B-standardize') {
    const type = bindings.b197Btype;
    if (!type) return;
    for (const r of fieldOf(game).filter(isCreatureOnField)) r.c.temporaryEffects = [...(r.c.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [...keptSubtypes(r.d), type], replaceSubtypes: true, keywords: [], colors: null, power: null, toughness: null, expires: 'cleanup' }];
    notes.push(`Each creature becomes a ${type} until end of turn.`);
  } else if (k === 'b197B-sensei') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) return;
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'b190A-keyword-text', text: 'Bushido 1', expires: null },
      { kind: 'animate', addTypes: [], subtypes: ['Samurai'], keywords: [], colors: null, power: null, toughness: null, expires: null }];
  } else if (k === 'b197B-intimidate') {
    if (!playerOf(game, bindings[effect.bind])) return;
    run(bindings.b197Btokens ? effect.tokens : effect.counters);
  } else if (k === 'b197B-stream') {
    const ids = [].concat(bindings.b197Bstream || []).filter(id => gy(me).some(x => x.instanceId === id));
    for (const id of ids) move(id, 'library');
    shuffle(me);
    notes.push(`${me.displayName} shuffles ${plural(ids.length, 'card')} from their graveyard into their library.`);
  } else if (k === 'b197B-assimilate') {
    if (inZone(bindings[effect.bind], 'graveyard')) assimilate(bindings[effect.bind]);
  } else if (k === 'b197B-assimilate-exiled') {
    const id = bindings.b197Bassim;
    if (id && inZone(id, 'exile')) assimilate(id);
  }
}
