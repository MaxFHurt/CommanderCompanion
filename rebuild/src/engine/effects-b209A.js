// Phase 14 batch 99, agent A: single cards from the sixth pass (tests/node/b400.mjs).
// Obstinate Baloth / Loxodon Smiter / Wilt-Leaf Liege / Dodecapod / Nullhide Ferox (discard replacement), Silumgar Scavenger,
// Prairie Dog, Gnostro, Foul-Tongue Invocation, Spiritualize, Earthbind, Ovinomancer, Polygraph Orb (and the collect evidence
// cost), H.M.S. Bounty, Nightcreep, Spoils of the Vault, Magus of the Mind.
import { moveCard, locateCardInGame, definitionFor } from './effects.js';
import { cardHasKeyword } from './combat.js';

const norm = t => String(t || '').replace(/[\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const ok = r => r && r.supported && !r.unsupported.length && r.effects.length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const tline = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const cardName = (game, c) => definitionFor(game, c)?.name || 'a card';
const field = game => (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p })));

// ---- "If a spell or ability an opponent controls causes you to discard this card, put it onto the battlefield instead …" ----
export const DISCARD_LINE_B209A = /^If a spell or ability an opponent controls causes you to discard this card, put it onto the battlefield (?:with (two) \+1\/\+1 counters on it )?instead of putting it into your graveyard\.?$/i;
const discardLine = def => String(def?.oracleText || '').split('\n').map(x => x.trim().match(DISCARD_LINE_B209A)).find(Boolean);

/** effects.js: every discard a resolving spell or ability causes passes here, before anything else sees it. */
export function replaceDiscardB209A(game, event, onEvent) {
  if (event?.type !== 'discard' || event.cost || !event.byController || event.byController === event.playerId || !event.sourceId) return;
  const hit = locateCardInGame(game, event.sourceId);
  if (!hit || hit.zone !== 'graveyard') return;
  const m = discardLine(definitionFor(game, hit.card));
  if (!m) return;
  event.replacedB209A = true;   // it never reached the graveyard (triggers.js)
  moveCard(game, event.sourceId, 'battlefield', { controllerId: event.playerId, onEvent });
  const now = locateCardInGame(game, event.sourceId);
  if (m[1] && now?.zone === 'battlefield') now.card.counters = { ...(now.card.counters || {}), '+1/+1': Number(now.card.counters?.['+1/+1'] || 0) + 2 };
}

/** rules.js validatePlay: "You can't cast noncreature spells." (Nullhide Ferox; gone while it has lost its abilities). */
export function noncreatureBlockedB209A(game, player, definition) {
  if (/\bCreature\b/.test(String(definition?.typeLine || '').split(' // ')[0])) return false;
  return (player?.deck?.battlefield || []).some(c => !c.phasedOut && !(c.temporaryEffects || []).some(e => e?.kind === 'animate' && e.loseAbilities)
    && /(?:^|\n)You can't cast noncreature spells\./.test(String(definitionFor(game, c)?.oracleText || '').replace(/[\u2019]/g, "'")));
}

/** triggers.js queueTriggers: which creature each exploit ability took (Silumgar Scavenger). */
export function noteB209A(game, event) {
  if (event?.type === 'exploited' && event.sacrificedId)
    game.exploitedB209A = [...(game.exploitedB209A || []).filter(x => x.turn === game.turnNumber), { by: event.sourceId, id: event.sacrificedId, turn: game.turnNumber }];
}

/** replacements.js counterCount: Prairie Dog's "until end of turn … that many plus one +1/+1 counters". */
export function extraCountersB209A(game, controllerId) {
  return (game.scalesB209A || []).filter(x => x.turn === game.turnNumber && x.playerId === controllerId).length;
}

/** rules.js parseActivatedAbilities: Gnostro's "Choose one. X is the number of …" followed by bullets. */
export function gnostroB209A(effect) {
  const m = String(effect || '').match(/^Choose one\. X is (the number of spells you've cast this turn)\.\n((?:• [^\n]+\n?)+)$/);
  if (!m) return effect;
  return `Choose one —\n${m[2].trim().split('\n').map(l => l.replace(/\.$/, `, where X is ${m[1]}.`)).join('\n')}`;
}

/** ops.js: "Collect evidence N" as part of an activation cost was never paid. */
export function evidenceCostB209A(game, player, card, ability, { costExileIds, ask, base, force, name }) {
  const m = String(ability.cost || '').match(/\bCollect evidence (\d+)\b/i);
  if (!m) return null;
  const need = Number(m[1]), mv = c => Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0);
  const rows = (player.deck.graveyard || []).filter(c => c.instanceId !== card.instanceId && !costExileIds.includes(c.instanceId));
  if (rows.reduce((t, c) => t + mv(c), 0) < need) return force ? null : `You need cards with total mana value ${need} or more in your graveyard to collect evidence.`;
  const picked = [].concat(ask('cost:evidence', () => ({ ...base, kind: 'choose-many', title: `${name} — pay cost`, prompt: `Collect evidence ${need}: exile cards from your graveyard with total mana value ${need} or more.`, min: 1, max: rows.length,
    options: rows.map(c => ({ id: c.instanceId, label: cardName(game, c), sub: `Mana value ${mv(c)}`, instanceId: c.instanceId, definitionId: c.definitionId })) })) || []);
  const cards = rows.filter(c => picked.includes(c.instanceId));
  if (cards.reduce((t, c) => t + mv(c), 0) < need) return `The chosen cards must have total mana value ${need} or more.`;
  costExileIds.push(...cards.map(c => c.instanceId));
  return null;
}

/** Whole-text readers, tried before the sentence-by-sentence compiler. */
export function wholeB209A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.replace(/\s*\([^()]*\)/g, '').toLowerCase().replace(/\.$/, '');
  const c = t => compileFn(t, { sourceName });
  let m;

  if (l === 'put a +1/+1 counter on this creature. it gains haste until end of turn if it exploited that creature') {
    const a = c('Put a +1/+1 counter on this creature.');
    return ok(a) ? done([...a.effects, { kind: 'b209A-exploit-haste' }]) : null;
  }
  if (l === 'until end of turn, if you would put one or more +1/+1 counters on a creature you control, put that many plus one +1/+1 counters on it instead')
    return done([{ kind: 'b209A-scales' }]);

  if ((m = l.match(/^(?:as an additional cost to cast this spell, you may reveal a dragon card from your hand\. )?(target player sacrifices a creature of their choice)\. if you revealed a dragon card or controlled a dragon as you cast this spell, you gain (\d+) life$/))) {
    const a = c('Target player sacrifices a creature of their choice.'), b = c(`You gain ${m[2]} life.`);
    return ok(a) && ok(b) ? done([...a.effects, { kind: 'b206B-if-beheld', skip: b.effects.length }, ...b.effects], a.requirements) : null;
  }
  if (l.replace(/\. draw a card$/, '') === 'until end of turn, whenever target creature deals damage, you gain that much life')
  {
    const draw = l.endsWith('draw a card') ? c('Draw a card.') : { effects: [] };
    return done([{ kind: 'b128C-watch', ev: 'b139A-deals', repeat: true, b209A: true, bind: 'target0', effects: [{ kind: 'life', scope: 'you', amount: { kind: 'binding', bind: 'eventAmount' }, deltaSign: 1 }] }, ...draw.effects],
      [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  }

  if (l === 'if enchanted creature has flying, this aura deals 2 damage to that creature and this aura gains "enchanted creature loses flying."' && sourceName === 'Earthbind')
    return done([{ kind: 'b209A-earthbind', sourceName }]);

  if (l === "sacrifice it unless you return three basic lands you control to their owner's hand")
    return done([{ kind: 'b148A-sac-unless', yn: 'sacUnlessYes', cards: 'sacUnlessCards', amount: 3, filter: 'basic land', how: 'hand', damage: 0 }],
      [{ kind: 'yes-no', bind: 'sacUnlessYes', label: `return 3 basic lands instead of sacrificing ${sourceName}?` },
        { kind: 'card-selection', bind: 'sacUnlessCards', scope: 'you', filter: 'basic land', amount: 3, notSource: true, label: 'basic lands to return' }]);

  if ((m = l.match(/^each opponent loses (\d+) life unless they discard a card or sacrifice a creature$/)))
    return done([{ kind: 'b157B-opp-unless', bind: 'unlessB157B', amount: Number(m[1]) }], [{ kind: 'b157B-opp-unless-choice', bind: 'unlessB157B', amount: Number(m[1]), creatureB209A: true }]);

  if (l === "draw a card. if you control a whale and haven't begun an extra turn this game, take an extra turn after this one") {
    const a = c('Draw a card.');
    return ok(a) ? done([...a.effects, { kind: 'b209A-bounty' }]) : null;
  }
  if (l === 'until end of turn, all creatures become black and all lands become swamps')
    return done([{ kind: 'b209A-nightcreep' }]);

  if (l === 'choose a card name. reveal cards from the top of your library until you reveal a card with that name, then put that card into your hand. exile all other cards revealed this way, and you lose 1 life for each of the exiled cards')
    return done([{ kind: 'b209A-spoils', bind: 'nameB209A' }], [{ kind: 'b200C-name', bind: 'nameB209A' }]);

  if (l.replace('exiled as a cost', 'exiled this way') === 'shuffle your library, then exile the top x cards, where x is one plus the number of spells cast this turn. until end of turn, you may play lands and cast spells from among cards exiled this way without paying their mana costs')
    return done([{ kind: 'b209A-magus' }]);
  return null;
}

/** Apply. */
export function applyB209A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = playerOf(game, controllerId);
  switch (effect.kind) {
    case 'b209A-exploit-haste': {
      const taken = (game.exploitedB209A || []).some(x => x.turn === game.turnNumber && x.by === bindings.sourceId && x.id === bindings.eventCard);
      const hit = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
      if (taken && hit?.zone === 'battlefield') applyFx([{ kind: 'grant-keyword', bind: 'sourceId', keyword: 'haste', expires: 'cleanup' }]);
      return;
    }
    case 'b209A-scales':
      game.scalesB209A = [...(game.scalesB209A || []).filter(x => x.turn === game.turnNumber), { playerId: controllerId, turn: game.turnNumber }];
      notes.push('This turn, +1/+1 counters put on your creatures are one greater.');
      return;
    case 'b209A-earthbind': {
      const aura = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
      const host = aura?.zone === 'battlefield' && aura.card.attachedTo && locateCardInGame(game, aura.card.attachedTo);
      if (!host || host.zone !== 'battlefield' || !cardHasKeyword(host.card, definitionFor(game, host.card), 'flying', game)) return;
      applyFx([{ kind: 'damage', targetId: host.card.instanceId, amount: 2, sourceName: effect.sourceName }]);
      aura.card.textB209A = 'Enchanted creature loses flying.';
      return;
    }
    case 'b209A-bounty': {
      const whale = (me?.deck?.battlefield || []).some(c => !c.phasedOut && /\bWhale\b/.test(tline(game, c)));
      if (whale && !me.begunExtraTurnB209A) applyFx([{ kind: 'extra-turn', playerBind: null }]);
      return;
    }
    case 'b209A-nightcreep': {
      for (const { c } of field(game)) {
        const t = tline(game, c);
        const add = [];
        if (/\bCreature\b/.test(t)) add.push({ kind: 'animate', power: null, toughness: null, addTypes: [], subtypes: [], keywords: [], colors: ['B'], expires: 'cleanup', sourceId: bindings.sourceId || null });
        if (/\bLand\b/.test(t)) add.push({ kind: 'land-type', types: ['Swamp'], set: true, expires: 'cleanup', sourceId: bindings.sourceId || null });
        if (add.length) c.temporaryEffects = [...(c.temporaryEffects || []), ...add];
      }
      notes.push('All creatures become black and all lands become Swamps until end of turn.');
      return;
    }
    case 'b209A-spoils': {
      const want = String(bindings[effect.bind] || '').trim().toLowerCase();
      if (!want) { notes.push('No card name was chosen.'); return; }
      let n = 0, found = false;
      while (me.deck.remainingLibrary.length) {
        const top = me.deck.remainingLibrary[0], name = cardName(game, top).toLowerCase();
        if (name === want || name.split(' // ').includes(want)) { moveCard(game, top.instanceId, 'hand', { onEvent: emit }); found = true; break; }
        moveCard(game, top.instanceId, 'exile', { onEvent: emit }); n++;
      }
      notes.push(`${me.displayName} names “${bindings[effect.bind]}”${found ? ' and finds it' : ' and does not find it'}; ${n} card${n === 1 ? ' is' : 's are'} exiled.`);
      if (n) applyFx([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }]);
      return;
    }
    case 'b209A-magus': {
      const lib = me.deck.remainingLibrary;
      for (let i = lib.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [lib[i], lib[j]] = [lib[j], lib[i]]; }
      emit({ type: 'library-shuffled', playerId: controllerId, controllerId });
      const n = 1 + (game.players || []).reduce((t, p) => t + (p.counters?.castThisTurn || []).length, 0);
      for (const id of lib.slice(0, n).map(c => c.instanceId)) {
        moveCard(game, id, 'exile', { onEvent: emit });
        const hit = locateCardInGame(game, id);
        if (hit?.zone === 'exile') hit.card.playPermission = { playerId: controllerId, until: 'turn', grantedTurn: game.turnNumber, castOnly: false, free: true };
      }
      notes.push(`${me.displayName} exiles the top cards and may play them free this turn.`);
      return;
    }
  }
}
