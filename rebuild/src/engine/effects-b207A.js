// Phase 14 batch 97, agent A: single cards from the sixth pass (tests/node/b394.mjs).
//  - Drain Life: the life gained is capped by what the target had before the damage.
//  - Together as One (converge), Awe Strike, Cabal Therapy, Time Lord Regeneration, Abuelo's Awakening.
//  - Summoner's Egg, Diabolic Servitude (a remembered card), Sigardian Zealot, Kathril, Glimpse the Cosmos.
import { moveCard, locateCardInGame, definitionFor } from './effects.js';
import { effectivePower, effectiveToughness, cardHasKeyword, lifeFixed } from './combat.js';
import { lifeGainAmount } from './replacements.js';

const norm = t => String(t || '').replace(/[\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const ok = r => r && r.supported && !r.unsupported.length && r.effects.length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const fieldHit = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const tline = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const cardName = (game, c) => definitionFor(game, c)?.name || 'a card';

const KATHRIL_WORDS = ['flying', 'first strike', 'double strike', 'deathtouch', 'hexproof', 'indestructible', 'lifelink', 'menace', 'reach', 'trample', 'vigilance'];

/** Whole-text readers, tried before the sentence-by-sentence compiler. */
export function wholeB207A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  if (/^spend only black mana on x\. (?:drain life|this spell) deals x damage to any target\. you gain life equal to the damage dealt, but not more life than the player's life total before the damage was dealt, the planeswalker's loyalty before the damage was dealt, or the creature's toughness\.?$/i.test(s)) {
    const r = c('Test deals X damage to any target.');
    const d = ok(r) ? r.effects.find(e => e.kind === 'damage') : null;
    if (!d) return null;
    return done([{ kind: 'b207A-drain', bind: d.bind, damage: { ...d, sourceName } }], r.requirements);
  }
  if (/^(?:converge — )?target player draws x cards, (?:together as one|this spell) deals x damage to any target, and you gain x life, where x is the number of colors of mana spent to cast this spell\.?$/i.test(s)) {
    const x = c('Draw X cards, where X is the number of colors of mana spent to cast this spell.');
    const draw = c('Target player draws X cards.'), dmg = c('Test deals X damage to any target.'), life = c('You gain X life.');
    if (![x, draw, dmg, life].every(ok) || x.effects[0].kind !== 'set-x') return null;
    const rq = [...draw.requirements, ...dmg.requirements].filter(q => q.kind !== 'number');
    return done([x.effects[0], ...draw.effects, ...dmg.effects.map(e => ({ ...e, sourceName })), ...life.effects], rq);
  }
  if (/^the next time target creature would deal damage this turn, prevent that damage\. you gain life equal to the damage prevented this way\.?$/i.test(s))
    return done([{ kind: 'b207A-awe', bind: 'target0', source: sourceName }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  if (/^choose a nonland card name\. target player reveals their hand and discards all cards with that name\.?$/i.test(s))
    return done([{ kind: 'b207A-name-discard', bind: 'nameB207A', playerBind: 'player0' }],
      [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }, { kind: 'b200C-name', bind: 'nameB207A' }]);
  if (/^until end of turn, target time lord you control gains "when this creature dies, reveal cards from the top of your library until you reveal a time lord creature card\. put that card onto the battlefield and the rest on the bottom of your library in a random order\."$/i.test(s)) {
    const r = c('Until end of turn, target creature you control gains "When this creature dies, draw a card."');
    if (!ok(r) || r.effects[0].kind !== 'grant-text') return null;
    const granted = 'When this creature dies, reveal cards from the top of your library until you reveal a Time Lord creature card. Put that card onto the battlefield and the rest on the bottom of your library in a random order.';
    return done([{ ...r.effects[0], texts: [granted] }], r.requirements.map(q => ({ ...q, scope: 'target Lord creature you control' /* requirements.js reads one subtype word; only Time Lords are "Lord" */, label: 'target Time Lord you control' })));
  }
  if (/^return target artifact or non-aura enchantment card from your graveyard to the battlefield with x additional \+1\/\+1 counters on it\. it's a 1\/1 spirit creature with flying in addition to its other types\.?$/i.test(s)) {
    const r = c('Return target artifact or non-Aura enchantment card from your graveyard to the battlefield.');
    const a = c('Target artifact becomes a 1/1 Spirit artifact creature with flying.');
    if (!ok(r) || !ok(a) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || a.effects[0].kind !== 'animate') return null;
    const bind = r.effects[0].bind;
    return done([...r.effects, { kind: 'counter', bind, counter: '+1/+1', amount: 'X' }, { ...a.effects[0], bind, addTypes: ['Creature'] }],
      // requirements.js reads "non-Aura" only before the first type word, so the two types are named in that order
      [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }, ...r.requirements.map(q => ({ ...q, scope: 'target non-Aura enchantment or artifact card in your graveyard' }))]);
  }
  if (sourceName === "Summoner's Egg" && /^(?:you may )?exile a card from your hand face down\.?$/i.test(s))
    return done([{ kind: 'b207A-egg-hide', bind: 'handCardB207A' }], [{ kind: 'hand-card', bind: 'handCardB207A', filter: '', label: 'a card to exile face down' }]);
  if (sourceName === "Summoner's Egg" && /^turn the exiled card face up\. if it's a creature card, put it onto the battlefield under your control\.?$/i.test(s))
    return done([{ kind: 'b207A-egg-open' }]);
  if (sourceName === 'Diabolic Servitude') {
    if (/^return target creature card from your graveyard to the battlefield\.?$/i.test(s)) {
      const r = c('Return target creature card from your graveyard onto the battlefield.');
      if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard') return null;
      return done([...r.effects, { kind: 'b207A-servant', bind: r.effects[0].bind }], r.requirements);
    }
    if (/^exile the creature put onto the battlefield with this enchantment\.?$/i.test(s))
      return done([{ kind: 'b207A-servant-exile' }]);
  }
  if (/^choose any number of creatures with different powers\. each of them gets \+x\/\+x and gains vigilance until end of turn, where x is this creature's power\.?$/i.test(s))
    return done([{ kind: 'b207A-zealot', bind: 'picksB207A' }], [{ kind: 'b207A-distinct-power', bind: 'picksB207A' }]);
  const kathril = `put a flying counter on any creature you control if a creature card in your graveyard has flying. repeat this process for ${KATHRIL_WORDS.slice(1, -1).join(', ')}, and ${KATHRIL_WORDS.at(-1)}. then put a +1/+1 counter on`;
  if (s.toLowerCase().startsWith(kathril) && /^ (?:kathril|this creature) for each counter put on a creature this way\.?$/.test(s.toLowerCase().slice(kathril.length)))
    return done([{ kind: 'b207A-kathril', bind: 'kathrilB207A' }], [{ kind: 'b207A-kathril-pick', bind: 'kathrilB207A' }]);
  return null;
}

/** effects-catalog.js gather hook: choices made as the ability resolves. */
export function gatherB207A(game, ctx, req, bindings, ask, key, title, base) {
  if (typeof req.kind !== 'string' || !req.kind.startsWith('b207A-')) return false;
  const me = ctx.player;
  const name = ctx.source ? cardName(game, ctx.source) : 'Card';
  const creatures = players => players.flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut && /\bCreature\b/.test(tline(game, c))));
  const row = (c, sub) => ({ id: c.instanceId, label: cardName(game, c), sub, instanceId: c.instanceId, definitionId: c.definitionId });
  if (req.kind === 'b207A-distinct-power') {
    const groups = new Map();
    for (const c of creatures(game.players)) { const n = effectivePower(c, definitionFor(game, c), game); groups.set(n, [...(groups.get(n) || []), c]); }
    const picks = [];
    for (const [power, list] of [...groups].sort((a, b) => b[0] - a[0])) {
      const id = ask(`${key}:${power}`, () => ({ ...base, cancellable: false, kind: 'choose-one', title: name, prompt: `You may choose a creature with power ${power}.`, options: list.map(c => row(c, playerOf(game, c.controllerId)?.displayName || '')), allowNone: true, noneLabel: 'None' }));
      if (id) picks.push(id);
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.kind === 'b207A-kathril-pick') {
    const yard = (me.deck?.graveyard || []).filter(c => /\bCreature\b/.test(tline(game, c)));
    const mine = creatures(game.players).filter(c => (c.controllerId || me.playerId) === me.playerId);
    const picks = [];
    if (mine.length) for (const word of KATHRIL_WORDS) {
      if (!yard.some(c => cardHasKeyword(c, definitionFor(game, c), word))) continue;
      const id = mine.length === 1 ? mine[0].instanceId : ask(`${key}:${word}`, () => ({ ...base, cancellable: false, kind: 'choose-one', title: name, prompt: `Choose a creature you control to get a ${word} counter.`, options: mine.map(c => row(c, '')) }));
      if (id) picks.push([word, id]);
    }
    bindings[req.bind] = picks;
    return true;
  }
  return false;
}

/** moveCard hook: what a card remembers here is forgotten when it becomes a new object. */
export function zoneChangeB207A(game, card, to) {
  delete card.eggB207A;
  if (to !== 'battlefield') return;
  delete card.servedB207A;
  for (const p of game.players || []) for (const c of p.deck?.exile || []) if (c.eggB207A === card.instanceId) delete c.eggB207A;
}

export function triggerMatchB207A(game, row, t, event) {
  if (!/^When the creature put onto the battlefield with this enchantment dies$/i.test(t)) return undefined;
  if (event.type !== 'dies') return false;
  const id = event.sourceId || event.cardId;
  const hit = id ? locateCardInGame(game, id) : null;
  return !!hit && hit.card.servedB207A === row.card.instanceId;
}
export const triggerKnownB207A = t => /^When the creature put onto the battlefield with this enchantment dies$/i.test(String(t || ''));

/** effects.js preventDamage / combat.js: Awe Strike's controller gains the damage it prevented. */
export function preventedB207A(game, shield, used, queue) {
  const x = shield.b207A;
  if (!x || used <= 0) return;
  const p = playerOf(game, x.playerId);
  if (!p || p.eliminated || lifeFixed(game, p)) return;
  const n = lifeGainAmount(game, p.playerId, used);
  if (!(n > 0)) return;
  p.life = Number(p.life || 0) + n;
  game.log?.unshift?.({ text: `${p.displayName} gains ${n} life (${x.source}).`, turn: game.turnNumber, at: new Date().toISOString() });
  queue(game, { type: 'life-gained', playerId: p.playerId, amount: n, controllerId: p.playerId });
}

/** Glimpse the Cosmos: "As long as you control a Giant, you may cast this card from your graveyard by paying {U} …" */
export const GIANT_CAST_B207A = /(?:^|\n)As long as you control an? ([A-Z][a-z]+), you may cast this card from your graveyard by paying ((?:\{[^}]+\})+) rather than paying its mana cost\. If you cast this card this way and it would be put into your graveyard, exile it instead\./;
export function graveyardModeB207A(game, player, card, def) {
  const m = String(def?.oracleText || '').match(GIANT_CAST_B207A);
  if (!m) return null;
  const has = (game.players || []).some(p => (p.deck?.battlefield || []).some(c => !c.phasedOut && (c.controllerId || p.playerId) === player.playerId && new RegExp(`\\b${m[1]}\\b`).test(tline(game, c))));
  return has ? { id: 'flashback', cost: m[2], exileAfter: true } : null;
}

export function applyB207A(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind, me = playerOf(game, controllerId);
  if (k === 'b207A-drain') {
    const id = [].concat(bindings[effect.bind] || [])[0] || bindings[effect.bind];
    const p = playerOf(game, id), hit = p ? null : fieldHit(game, id);
    let cap = Infinity;
    if (p) cap = Math.max(0, Number(p.life || 0));
    else if (hit) {
      const def = definitionFor(game, hit.card), type = tline(game, hit.card);
      if (/\bPlaneswalker\b/.test(type)) cap = Math.max(0, Number(hit.card.counters?.loyalty || 0));
      if (/\bCreature\b/.test(type)) cap = Math.min(cap, Math.max(0, effectiveToughness(hit.card, def, game)));
    }
    bindings.damageDealt = 0;
    run([effect.damage]);
    const n = Math.min(Number(bindings.damageDealt || 0), cap);
    if (n > 0) run([{ kind: 'life', deltaSign: 1, scope: 'you', amount: n }]);
    return;
  }
  if (k === 'b207A-awe') {
    const id = bindings[effect.bind];
    if (!fieldHit(game, id)) return;
    game.damagePrevention = game.damagePrevention || [];
    game.damagePrevention.push({ anyTarget: true, sourceId: id, amount: 99999, oneShot: true, expires: 'cleanup', b207A: { playerId: controllerId, source: effect.source } });
    notes.push(`The next damage ${cardName(game, fieldHit(game, id).card)} would deal this turn is prevented.`);
    return;
  }
  if (k === 'b207A-name-discard') {
    const p = playerOf(game, bindings[effect.playerBind]);
    if (!p) return;
    const want = String(bindings[effect.bind] || '').toLowerCase();
    const named = c => { const n = String(cardName(game, c)).toLowerCase(); return !!want && !/\bLand\b/.test(tline(game, c)) && (n === want || n.split(' // ').includes(want)); };
    const hand = [...(p.deck.hand || [])];
    notes.push(`${me.displayName} names “${bindings[effect.bind]}”. ${p.displayName} reveals ${hand.length ? hand.map(c => cardName(game, c)).join(', ') : 'an empty hand'}.`);
    for (const card of hand.filter(named)) {
      const typeLine = tline(game, card), definitionId = card.definitionId;
      moveCard(game, card.instanceId, 'graveyard', { onEvent: emit });
      emit({ type: 'discard', playerId: p.playerId, sourceId: card.instanceId, definitionId, typeLine });
      notes.push(`${p.displayName} discards ${cardName(game, card)}.`);
    }
    return;
  }
  if (k === 'b207A-egg-hide') {
    const card = (me?.deck?.hand || []).find(c => c.instanceId === bindings[effect.bind]);
    if (!card) return;
    card.faceDownExile = true;
    moveCard(game, card.instanceId, 'exile', { onEvent: emit });
    const hit = locateCardInGame(game, card.instanceId);
    if (hit?.zone === 'exile') hit.card.eggB207A = bindings.sourceId;
    notes.push(`${me.displayName} exiles a card face down.`);
    return;
  }
  if (k === 'b207A-egg-open') {
    for (const p of game.players) for (const card of [...(p.deck?.exile || [])]) {
      if (!bindings.sourceId || card.eggB207A !== bindings.sourceId) continue;
      card.faceDownExile = false;
      delete card.eggB207A;
      notes.push(`${cardName(game, card)} is turned face up.`);
      if (/\bCreature\b/.test(tline(game, card))) moveCard(game, card.instanceId, 'battlefield', { controllerId, onEvent: emit });
    }
    return;
  }
  if (k === 'b207A-servant') {
    const hit = fieldHit(game, bindings[effect.bind]);
    if (hit && bindings.sourceId) hit.card.servedB207A = bindings.sourceId;
    return;
  }
  if (k === 'b207A-servant-exile') {
    for (const p of game.players) for (const card of [...(p.deck?.battlefield || [])]) {
      if (!bindings.sourceId || card.servedB207A !== bindings.sourceId) continue;
      notes.push(`${cardName(game, card)} is exiled.`);
      moveCard(game, card.instanceId, 'exile', { onEvent: emit });
    }
    return;
  }
  if (k === 'b207A-zealot') {
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    if (!src) return;
    const x = src.zone === 'battlefield' ? effectivePower(src.card, definitionFor(game, src.card), game) : Number(src.card.lkiPowerB197A || 0);
    const picks = [].concat(bindings[effect.bind] || []).filter(id => fieldHit(game, id));
    for (const id of picks) {
      bindings.b207Apick = id;
      run([{ kind: 'pump', bind: 'b207Apick', power: x, toughness: x }, { kind: 'grant-keyword', bind: 'b207Apick', keyword: 'vigilance' }]);
    }
    delete bindings.b207Apick;
    return;
  }
  if (k === 'b207A-kathril') {
    let put = 0;
    for (const [word, id] of bindings[effect.bind] || []) {
      const hit = fieldHit(game, id);
      if (!hit) continue;
      hit.card.counters = hit.card.counters || {};
      const before = Number(hit.card.counters[word] || 0);
      run([{ kind: 'counter', bind: (bindings.b207Apick = id, 'b207Apick'), counter: word, amount: 1 }]);
      if (Number(hit.card.counters?.[word] || 0) > before) put += 1;
    }
    delete bindings.b207Apick;
    if (put && fieldHit(game, bindings.sourceId)) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: put }]);
  }
}
