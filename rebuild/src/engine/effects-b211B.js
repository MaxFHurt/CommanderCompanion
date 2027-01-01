// Card rules batch 101 (agent B): single cards from the seventh pass (tests/node/b406.mjs).
// Singularity Rupture, Priest of Forgotten Gods, Sepulchral Primordial, Ugin the Spirit Dragon, Zack Fair, Party Thrasher,
// Pain for All, Halvar God of Battle, Armored Skyhunter, Aven Interrupter, Forge of Heroes, Siren Stormtamer, Lithoform Engine,
// Invert Polarity, Ruthless Technomancer, Worldsoul's Rage.
// Every reader names its card and matches the whole wording, so none can take over another card's line.
import { moveCard, locateCardInGame, definitionFor } from './effects.js';
import { attach, enchantTarget } from '../game/attachments.js';
import { candidatesFor, protectedFrom, NoLegalChoice } from '../game/requirements.js';
import { effectivePower } from './combat.js';

const norm = t => String(t || '').replace(/\u2019/g, "'").replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const living = game => (game.players || []).filter(p => !p.eliminated);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const defn = (game, c) => (c?.faceDownKind ? { typeLine: 'Creature', colors: [], manaValue: 0, name: 'a face-down creature' } : definitionFor(game, c));
const typeHead = d => String(d?.typeLine || '').split(' // ')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`).test(typeHead(d).split('—')[0]);
const isAura = d => /\bAura\b/.test(typeHead(d));
const isEquipment = d => /\bEquipment\b/.test(typeHead(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const fieldOf = game => (game.players || []).flatMap(p => (p.deck.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p, ctrl: c.controllerId || p.playerId, d: defn(game, c) })));
const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);

/** Card text the engine reads, one entry per wording. */
export function wholeB211B(text, compileFn, sourceName = '') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const name = String(sourceName || '');
  const c = t => compileFn(t, { sourceName: name });
  let m;

  if (name === 'Singularity Rupture' && l === 'destroy all creatures, then any number of target players each mill half their library, rounded down') {
    const first = c('Destroy all creatures.');
    if (!ok(first) || first.requirements.length) return null;
    return done([...first.effects, { kind: 'b211B-mill-half', bind: 'b211Bplayers' }],
      [{ kind: 'multi-target', bind: 'b211Bplayers', scope: 'target player', min: 0, max: 99, label: 'Choose any number of target players' }]);
  }
  if (name === 'Priest of Forgotten Gods' && l === 'any number of target players each lose 2 life and sacrifice a creature of their choice. you add {b}{b} and draw a card') {
    const rest = [c('Add {B}{B}.'), c('Draw a card.')];
    if (!rest.every(r => ok(r) && !r.requirements.length)) return null;
    return done([{ kind: 'b211B-forgotten', bind: 'b211Bplayers', pickBind: 'b211Bsacs' }, ...rest.flatMap(r => r.effects)], [
      { kind: 'multi-target', bind: 'b211Bplayers', scope: 'target player', min: 0, max: 99, label: 'Choose any number of target players' },
      { kind: 'b211B-pick', mode: 'sacrifice-each', from: 'b211Bplayers', bind: 'b211Bsacs' }]);
  }
  if (name === 'Sepulchral Primordial' && /^for each opponent, (?:you may )?put up to one target creature card from that player's graveyard onto the battlefield under your control$/.test(l))
    return done([{ kind: 'b211B-sepulchral', bind: 'b211Bgy' }], [{ kind: 'b101-gy-cards', b211B: 'each-opponent-creature', bind: 'b211Bgy', label: "up to one creature card from each opponent's graveyard" }]);

  if (name === 'Ugin, the Spirit Dragon') {
    if (l === "exile each permanent with mana value x or less that's one or more colors") return done([{ kind: 'b211B-exile-coloured' }]);
    if (l === 'you gain 7 life, draw seven cards, then put up to seven permanent cards from your hand onto the battlefield') {
      const lead = c('You gain 7 life, draw seven cards.');
      if (!ok(lead) || lead.requirements.length) return null;
      return done([...lead.effects, { kind: 'b211B-put-hand', bind: 'b211Bput' }], [{ kind: 'b211B-pick', mode: 'hand-permanents', draws: 7, max: 7, bind: 'b211Bput' }]);
    }
  }
  if (name === 'Zack Fair' && l === "target creature you control gains indestructible until end of turn. put zack fair's counters on that creature and attach an equipment that was attached to zack fair to that creature") {
    const lead = c('Target creature you control gains indestructible until end of turn.');
    if (!ok(lead) || lead.requirements.length !== 1 || lead.requirements[0].kind !== 'target') return null;
    const bind = lead.requirements[0].bind;
    return done([...lead.effects, { kind: 'b211B-zack', bind, pickBind: 'b211Bzack' }], [...lead.requirements, { kind: 'b101-gy-cards', b211B: 'zack', bind: 'b211Bzack', label: 'an Equipment attached to Zack Fair' }]);
  }
  if (name === 'Party Thrasher' && (m = l.match(/^(you may )?discard a card\. if you do, exile the top two cards of your library, then choose one of them\. you may play that card this turn$/))) {
    const chain = c('You may discard a card. If you do, draw a card.');
    const impulse = c('Exile the top two cards of your library, then choose one of them. You may play that card this turn.');
    if (!ok(chain) || !ok(impulse) || chain.effects.at(-1).kind !== 'draw' || impulse.effects.length !== 1 || impulse.requirements.length !== 1) return null;
    const may = chain.requirements.find(r => r.kind === 'yes-no');
    if (!may) return null;
    return done([...chain.effects.slice(0, -1), ...impulse.effects], [...chain.requirements, { ...impulse.requirements[0], onlyIf: { kind: 'condition', test: 'chosen', bind: may.bind } }]);
  }
  if (name === 'Pain for All' && l === 'enchanted creature deals damage equal to its power to any other target')
    return done([{ kind: 'b211B-pain', bind: 'b211Bpain', sourceName: name }], [{ kind: 'b101-gy-cards', b211B: 'pain', b211Btargets: true, bind: 'b211Bpain', label: 'any other target' }]);

  if (name.startsWith('Halvar, God of Battle') && /^(?:you may )?attach target aura or equipment attached to a creature you control to target creature you control$/.test(l))
    return done([{ kind: 'b211B-halvar', bind: 'b211Bgear', hostBind: 'b211Bhost' }], [
      { kind: 'b101-gy-cards', b211B: 'attached-gear', b211Btargets: true, bind: 'b211Bgear', label: 'an Aura or Equipment attached to a creature you control' },
      { kind: 'target', bind: 'b211Bhost', scope: 'target creature you control', label: 'target creature you control' }]);

  if (name === 'Armored Skyhunter' && l === 'look at the top six cards of your library. you may put an aura or equipment card from among them onto the battlefield. if an equipment is put onto the battlefield this way, you may attach it to a creature you control. put the rest of those cards on the bottom of your library in a random order')
    return done([{ kind: 'b211B-skyhunter', bind: 'b211Bsky' }], [{ kind: 'b211B-pick', mode: 'skyhunter', bind: 'b211Bsky' }]);

  if (name === 'Aven Interrupter' && l === 'exile target spell. it becomes plotted')
    return done([{ kind: 'b211B-plot-spell', bind: 'b211Bspell' }], [{ kind: 'b101-gy-cards', b211B: 'spell', b211Btargets: true, bind: 'b211Bspell', label: 'target spell' }]);

  if (name === 'Forge of Heroes' && l === "choose target commander that entered this turn. put a +1/+1 counter on it if it's a creature and a loyalty counter on it if it's a planeswalker")
    return done([{ kind: 'b211B-forge', bind: 'b211Bcmd' }], [{ kind: 'b101-gy-cards', b211B: 'new-commander', b211Btargets: true, bind: 'b211Bcmd', label: 'target commander that entered this turn' }]);

  if (name === 'Siren Stormtamer' && l === 'counter target spell or ability that targets you or a creature you control')
    return done([{ kind: 'b211B-counter-stack', bind: 'b211Bstack' }], [{ kind: 'b101-gy-cards', b211B: 'targets-mine', b211Btargets: true, bind: 'b211Bstack', label: 'target spell or ability that targets you or a creature you control' }]);

  if (name === 'Lithoform Engine' && l === 'copy target permanent spell you control')
    return done([{ kind: 'copy-stack', bind: 'stack0', retarget: false }], [{ kind: 'stack-target', bind: 'stack0', scope: 'spell', label: 'target permanent spell you control', spellFilter: 'artifact|creature|enchantment|planeswalker|battle', yours: true, notYours: false }]);

  if (name === 'Invert Polarity' && l === 'choose target spell, then flip a coin. if you win the flip, gain control of that spell and you may choose new targets for it. if you lose the flip, counter that spell')
    return done([{ kind: 'flip-coin' }, { kind: 'condition', test: 'coin', won: true, skip: 1 }, { kind: 'b211B-take-spell', bind: 'stack0' }, { kind: 'condition', test: 'coin', won: false, skip: 1 }, { kind: 'counter-spell', bind: 'stack0' }],
      [{ kind: 'stack-target', bind: 'stack0', scope: 'spell', label: 'target spell', spellFilter: null }]);

  if (name === 'Ruthless Technomancer') {
    if (/^(?:you may )?sacrifice another creature you control\. if you do, create a number of treasure tokens equal to that creature's power$/.test(l))
      return done([{ kind: 'b211B-technomancer', bind: 'b211Bfodder' }], [{ kind: 'b211B-pick', mode: 'other-creature', bind: 'b211Bfodder' }]);
    if (l === "return target creature card with power x or less from your graveyard to the battlefield. x can't be 0")
      return done([{ kind: 'b211B-reanimate-x', bind: 'b211Bgy' }], [{ kind: 'b101-gy-cards', b211B: 'power-x', bind: 'b211Bgy', label: 'target creature card with power X or less in your graveyard' }]);
  }
  if (name === "Worldsoul's Rage" && (m = l.match(/^worldsoul's rage deals x damage to any target\. put up to x land cards from your hand and\/or graveyard onto the battlefield tapped$/))) {
    const first = c('This spell deals X damage to any target.');
    if (!ok(first) || first.effects.length !== 1 || first.effects[0].kind !== 'damage') return null;
    return done([{ ...first.effects[0], sourceName: name }, { kind: 'b211B-lands', bind: 'b211Blands' }], [...first.requirements, { kind: 'b211B-pick', mode: 'lands', bind: 'b211Blands' }]);
  }
  return null;
}

// --- Choices ---------------------------------------------------------------------------------------------------------------------
const stackName = (game, x) => x.name || (x.card ? definitionFor(game, x.card)?.name : '') || x.label || 'Stack object';
/** Ids a spell or ability on the stack targets (its cast-time choices, and an Aura spell's host). */
function targetsOfStack(x) {
  const kinds = ['target', 'player', 'multi-target', 'b101-gy-cards'];
  const ids = (x.castReqs || []).filter(r => kinds.includes(r.kind) && !r.noAnnounceB210A && (r.kind !== 'b101-gy-cards' || r.b211Btargets)).flatMap(r => [].concat(x.effectBindings?.[r.bind] || []));
  if (x.attachTo) ids.push(x.attachTo);
  return ids;
}
const commanderIdsOf = game => new Set((game.players || []).flatMap(p => (p.commanders || []).map(x => x.cardId)));
const canHost = (game, gearCard, gearPlayer, hostId) => {
  const host = onField(game, hostId), d = definitionFor(game, gearCard);
  if (!host || hostId === gearCard.instanceId) return false;
  if (protectedFrom(game, host.card, { ...gearCard, ...d })) return false;
  if (isEquipment(d)) return isType(defn(game, host.card), 'Creature');
  if (!isAura(d)) return false;
  const phrase = enchantTarget(d);
  return !!phrase && !/player|opponent|graveyard/.test(phrase) && candidatesFor(game, { kind: 'choose-permanent', scope: `target ${phrase}` }, gearPlayer, gearCard).some(r => r.id === hostId);
};

/** Cast-time picks (requirement kind b101-gy-cards with b211B; effects-b101.js hands them on). */
export function gatherCastB211B(game, ctx, req, bindings, ask, key, title, base, util) {
  const me = ctx.player, mode = req.b211B, source = ctx.source || null;
  const option = (c, q, where) => util.cardOption(game, c, q, where);
  const choose = (rows, prompt, extra = {}, k = key) => (rows.length ? ask(k, () => ({ ...base, kind: 'choose-one', title, prompt, options: rows, ...extra })) : null);
  const set = v => { bindings[req.bind] = v; return true; };
  const must = (rows, what) => { if (!rows.length) throw new NoLegalChoice(`No legal choice is available for "${what}".`); return rows; };   // a required target: the ability can't be used without one
  const mine = fieldOf(game).filter(x => x.ctrl === me.playerId);

  if (mode === 'each-opponent-creature') {
    const picks = [];
    for (const q of living(game).filter(p => p.playerId !== me.playerId)) {
      const rows = (q.deck.graveyard || []).filter(x => isType(definitionFor(game, x), 'Creature')).map(x => option(x, q, `${q.displayName}'s graveyard`));
      const got = choose(rows, `Put up to one creature card from ${q.displayName}'s graveyard onto the battlefield.`, { targeting: true, allowNone: true, noneLabel: 'No target' }, `${key}:${q.playerId}`);
      if (got) picks.push(got);
    }
    return set(picks);
  }
  if (mode === 'zack') {
    const id = bindings.sourceId || source?.instanceId, at = onField(game, id);
    bindings[`${req.bind}Counters`] = { ...(at?.card.counters || {}) };
    const rows = fieldOf(game).filter(x => x.c.attachedTo === id && isEquipment(x.d)).map(x => option(x.c, x.p, 'Attached to Zack Fair'));
    return set(rows.length === 1 ? rows[0].id : choose(rows, 'Which Equipment moves to the target creature?'));
  }
  if (mode === 'pain') {
    const aura = onField(game, bindings.sourceId || source?.instanceId);
    const host = aura?.card.attachedTo;
    bindings[`${req.bind}Host`] = host || null;
    const rows = candidatesFor(game, { kind: 'target', scope: 'any target' }, me, source).filter(r => r.id !== host);
    return set(choose(rows, 'Choose any other target.', { targeting: true }));
  }
  if (mode === 'attached-gear') {
    const creatures = new Set(mine.filter(x => isType(x.d, 'Creature')).map(x => x.c.instanceId));
    const rows = fieldOf(game).filter(x => (isAura(x.d) || isEquipment(x.d)) && creatures.has(x.c.attachedTo))
      .filter(x => x.ctrl === me.playerId || !/\b(?:Hexproof|Shroud)\b/.test(String(x.d?.oracleText || ''))).map(x => option(x.c, x.p, `Attached to ${nameOf(game, onField(game, x.c.attachedTo).card)}`));
    return set(choose(rows, 'You may move an Aura or Equipment.', { targeting: true, allowNone: true, noneLabel: 'None' }));
  }
  if (mode === 'spell') {
    const self = bindings.sourceId || source?.instanceId;
    const rows = (game.stack || []).filter(x => (x.kind === 'spell' || x.kind === 'spell-copy') && x.card && x.card.instanceId !== self)
      .map(x => ({ id: x.id, label: stackName(game, x), sub: `${playerOf(game, x.controllerId)?.displayName || ''} — spell on the stack`, definitionId: x.card.definitionId }));
    return set(choose(must(rows, req.label), 'Choose a spell to exile; it becomes plotted.', { targeting: true }));
  }
  if (mode === 'new-commander') {
    const ids = commanderIdsOf(game);
    const rows = candidatesFor(game, { kind: 'target', scope: 'target permanent' }, me, source).filter(r => {
      const h = onField(game, r.id);
      return h && (h.card.isCommander || ids.has(h.card.definitionId)) && Number(h.card.enteredTurn ?? -1) === Number(game.turnNumber);
    });
    return set(choose(must(rows, req.label), 'Choose a commander that entered this turn.', { targeting: true }));
  }
  if (mode === 'targets-mine') {
    const creatures = new Set(fieldOf(game).filter(x => x.ctrl === me.playerId && isType(x.d, 'Creature')).map(x => x.c.instanceId));
    const self = bindings.sourceId || source?.instanceId;
    const rows = (game.stack || []).filter(x => !(x.kind === 'spell' && x.card?.instanceId === self) && targetsOfStack(x).some(id => id === me.playerId || creatures.has(id)))
      .map(x => ({ id: x.id, label: stackName(game, x), sub: `${playerOf(game, x.controllerId)?.displayName || ''} — on the stack` }));
    return set(choose(must(rows, req.label), 'Choose a spell or ability to counter.', { targeting: true }));
  }
  if (mode === 'power-x') {
    const x = Number(bindings.X || 0);
    const rows = x < 1 ? [] : (me.deck.graveyard || []).filter(g => { const d = definitionFor(game, g); return isType(d, 'Creature') && Number(d?.power ?? 0) <= x; })   // a "*" power is not offered
      .map(g => option(g, me, 'Your graveyard'));
    return set(choose(must(rows, req.label), `Return a creature card with power ${x} or less.`, { targeting: true }));
  }
  return set(null);
}

/** Resolution-time picks (requirement kind b211B-pick; effects-catalog.js hands them on). */
export function gatherB211B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b211B-pick') return false;
  const me = ctx.player;
  const option = (c, q, where) => util.cardOption(game, c, q, where);
  const set = v => { bindings[req.bind] = v; return true; };
  const one = (who, sub, rows, prompt, extra = {}) => (rows.length ? ask(`${key}:${sub}`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'choose-one', title, prompt, options: rows, ...extra })) : null);
  const many = (sub, rows, max, prompt) => (rows.length && max > 0 ? [].concat(ask(`${key}:${sub}`, () => ({ ...base, cancellable: false, kind: 'choose-many', private: true, title, prompt, options: rows, min: 0, max: Math.min(max, rows.length) })) || []) : []);
  const none = { allowNone: true, noneLabel: 'None' };
  const creaturesOf = (q, not) => fieldOf(game).filter(x => x.ctrl === q.playerId && isType(x.d, 'Creature') && x.c.instanceId !== not);

  if (req.mode === 'sacrifice-each') {
    const picks = {};
    for (const id of [].concat(bindings[req.from] || [])) {
      const q = playerOf(game, id);
      if (!q) continue;
      const rows = creaturesOf(q).map(x => option(x.c, x.p, `Power ${effectivePower(x.c, x.d, game)}`));
      picks[id] = rows.length === 1 ? rows[0].id : one(q, id, rows, `${q.displayName}: sacrifice a creature.`);
    }
    return set(picks);
  }
  if (req.mode === 'other-creature') {
    const rows = creaturesOf(me, bindings.sourceId).map(x => option(x.c, x.p, `Power ${effectivePower(x.c, x.d, game)}`));
    return set(one(me, 'fodder', rows, 'You may sacrifice another creature.', none));
  }
  if (req.mode === 'hand-permanents') {
    const coming = (me.deck.remainingLibrary || []).slice(0, Number(req.draws || 0));
    const pool = [...(me.deck.hand || []), ...coming].filter(x => x.instanceId !== bindings.sourceId && /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/.test(typeHead(definitionFor(game, x)).split('—')[0]));
    const rows = pool.map(x => option(x, me, coming.includes(x) ? 'You draw this' : 'Your hand'));
    const picked = many('put', rows, req.max, 'Put up to seven permanent cards onto the battlefield.');
    const hosts = {};
    for (const id of picked) {
      const card = pool.find(x => x.instanceId === id);
      if (!card || !isAura(definitionFor(game, card))) continue;
      const opts = fieldOf(game).filter(x => canHost(game, card, me, x.c.instanceId)).map(x => option(x.c, x.p, x.p.displayName));
      hosts[id] = opts.length === 1 ? opts[0].id : one(me, `host:${id}`, opts, `What does ${nameOf(game, card)} enchant?`);
    }
    return set({ picked, hosts });
  }
  if (req.mode === 'lands') {
    const rows = [...(me.deck.hand || []).map(x => [x, 'Your hand']), ...(me.deck.graveyard || []).map(x => [x, 'Your graveyard'])]
      .filter(([x]) => x.instanceId !== bindings.sourceId && isType(definitionFor(game, x), 'Land')).map(([x, where]) => option(x, me, where));
    return set(many('lands', rows, Math.max(0, Number(bindings.X || 0)), 'Put up to X land cards onto the battlefield tapped.'));
  }
  if (req.mode === 'skyhunter') {
    const top = (me.deck.remainingLibrary || []).slice(0, 6);
    const creatures = creaturesOf(me);
    const gear = top.filter(x => { const d = definitionFor(game, x); return isEquipment(d) || (isAura(d) && fieldOf(game).some(h => canHost(game, x, me, h.c.instanceId))); });
    const seen = top.map(x => nameOf(game, x)).join(', ') || 'no cards';
    const card = one(me, 'card', gear.map(x => option(x, me, 'Top six')), `Top six cards: ${seen}. You may put an Aura or Equipment onto the battlefield.`, { private: true, ...none });
    let host = null;
    const got = gear.find(x => x.instanceId === card);
    if (got && isEquipment(definitionFor(game, got))) host = one(me, 'host', creatures.filter(x => canHost(game, got, me, x.c.instanceId)).map(x => option(x.c, x.p, 'Your creature')), 'You may attach it to a creature you control.', none);
    else if (got) {
      const opts = fieldOf(game).filter(x => canHost(game, got, me, x.c.instanceId)).map(x => option(x.c, x.p, x.p.displayName));
      host = opts.length === 1 ? opts[0].id : one(me, 'host', opts, 'What does it enchant?');
    }
    return set({ card: got ? card : null, host, seen: top.map(x => x.instanceId) });
  }
  return set(null);
}

// --- Effects ----------------------------------------------------------------------------------------------------------------------
/** `run(effects, bindings, playerId)` resolves ordinary effects; `emit` passes events on. */
export function applyB211B(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { onEvent: emit, ...extra });
  const sacrifice = id => { const h = onField(game, id); if (!h) return false; const n = nameOf(game, h.card); move(id, 'graveyard', { moveReason: 'sacrifice' }); notes.push(`${n} is sacrificed.`); return true; };
  const picked = bindings[effect.bind];

  switch (effect.kind) {
    case 'b211B-mill-half':
      for (const id of [].concat(picked || [])) {
        const q = playerOf(game, id), n = Math.floor((q?.deck.remainingLibrary || []).length / 2);
        if (q && !q.eliminated && n > 0) run([{ kind: 'mill', scope: 'you', amount: n }], null, id);
      }
      return;
    case 'b211B-forgotten': {
      const ids = [].concat(picked || []).filter(id => { const q = playerOf(game, id); return q && !q.eliminated; });
      for (const id of ids) run([{ kind: 'life', scope: 'you', amount: 2, deltaSign: -1 }], null, id);
      for (const id of ids) { const c = bindings[effect.pickBind]?.[id], h = onField(game, c); if (h && ctrlOf(h) === id) sacrifice(c); }
      return;
    }
    case 'b211B-sepulchral':
      for (const id of [].concat(picked || [])) {
        const h = locateCardInGame(game, id);
        if (!h || h.zone !== 'graveyard' || h.player.playerId === controllerId) continue;
        const n = nameOf(game, h.card);
        move(id, 'battlefield', { controllerId });
        notes.push(`${n} returns to the battlefield under ${me?.displayName}'s control.`);
      }
      return;
    case 'b211B-exile-coloured': {
      const x = Math.max(0, Number(bindings.X || 0));
      const ids = fieldOf(game).filter(r => (r.d?.colors || []).length && mvOf(r.d) <= x).map(r => r.c.instanceId);
      for (const id of ids) { const h = onField(game, id); if (h) { notes.push(`${nameOf(game, h.card)} is exiled.`); move(id, 'exile'); } }
      return;
    }
    case 'b211B-put-hand': {
      const hosts = picked?.hosts || {};
      for (const id of picked?.picked || []) {
        const h = locateCardInGame(game, id);
        if (!h || h.zone !== 'hand' || h.player.playerId !== controllerId) continue;
        const d = definitionFor(game, h.card);
        if (isAura(d) && !(hosts[id] && canHost(game, h.card, me, hosts[id]))) continue;   // an Aura with nothing to enchant stays where it is
        const aura = isAura(d);
        move(id, 'battlefield', { controllerId });
        if (aura) attach(game, id, hosts[id]);
        notes.push(`${d?.name || 'A card'} enters the battlefield.`);
      }
      return;
    }
    case 'b211B-zack': {
      const host = onField(game, picked);
      if (!host) return;
      for (const [k, v] of Object.entries(bindings[`${effect.pickBind}Counters`] || {})) {
        if (!(Number(v) > 0)) continue;
        run([{ kind: 'counter', bind: 'b211Bon', counter: k, amount: Number(v) }], { b211Bon: picked });
      }
      const eq = onField(game, bindings[effect.pickBind]);
      if (eq && canHost(game, eq.card, playerOf(game, ctrlOf(eq)), picked)) { attach(game, eq.card.instanceId, picked); notes.push(`${nameOf(game, eq.card)} is attached to ${nameOf(game, host.card)}.`); }
      return;
    }
    case 'b211B-pain': {
      const aura = locateCardInGame(game, bindings.sourceId), hostId = aura?.card.attachedTo || bindings[`${effect.bind}Host`];
      const host = onField(game, hostId);
      if (!host || !picked || picked === hostId) return;
      const power = Math.max(0, effectivePower(host.card, defn(game, host.card), game));
      if (power > 0) run([{ kind: 'damage', amount: power, bind: 'b211Bt', sourceName: nameOf(game, host.card) }], { b211Bt: picked, sourceId: hostId });
      return;
    }
    case 'b211B-halvar': {
      const gear = onField(game, picked), hostId = bindings[effect.hostBind], host = onField(game, hostId);
      if (!gear || !host || ctrlOf(host) !== controllerId) return;
      const on = onField(game, gear.card.attachedTo);
      if (!on || ctrlOf(on) !== controllerId || !canHost(game, gear.card, playerOf(game, ctrlOf(gear)), hostId)) return;
      attach(game, picked, hostId);
      notes.push(`${nameOf(game, gear.card)} is attached to ${nameOf(game, host.card)}.`);
      return;
    }
    case 'b211B-skyhunter': {
      const { card, host, seen = [] } = picked || {};
      const top = () => new Set((me.deck.remainingLibrary || []).map(c => c.instanceId));
      if (card && top().has(card)) {
        const h = locateCardInGame(game, card), d = definitionFor(game, h.card);
        if (!isAura(d) || (host && canHost(game, h.card, me, host))) {
          move(card, 'battlefield', { controllerId });
          notes.push(`${d?.name || 'A card'} enters the battlefield.`);
          const now = onField(game, card);
          if (host && now && canHost(game, now.card, me, host)) attach(game, card, host);
        }
      }
      const lib = me.deck.remainingLibrary, rest = seen.filter(id => top().has(id)).map(id => lib.splice(lib.findIndex(c => c.instanceId === id), 1)[0]);
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      lib.push(...rest);
      return;
    }
    case 'b211B-plot-spell': {
      const at = (game.stack || []).findIndex(x => x.id === picked);
      if (at < 0) { bindings.__notDone = true; return; }
      const [obj] = game.stack.splice(at, 1);
      const n = stackName(game, obj);
      if (obj.isCopy || obj.kind === 'spell-copy' || obj.card?.token) { notes.push(`${n} is exiled and the copy ceases to exist.`); return; }
      const owner = playerOf(game, obj.card.ownerId) || playerOf(game, obj.controllerId);
      const card = obj.card;
      card.zone = 'exile'; delete card.controllerId; card.plotted = true; card.plottedTurn = game.turnNumber;
      (owner.deck.exile ||= []).push(card);
      emit({ type: 'plotted', sourceId: card.instanceId, controllerId: owner.playerId, playerId: owner.playerId });
      notes.push(`${n} is exiled and becomes plotted.`);
      return;
    }
    case 'b211B-forge': {
      const h = onField(game, picked);
      if (!h || Number(h.card.enteredTurn ?? -1) !== Number(game.turnNumber)) return;
      const d = defn(game, h.card);
      if (isType(d, 'Creature')) run([{ kind: 'counter', bind: 'b211Bon', counter: '+1/+1', amount: 1 }], { b211Bon: picked });
      if (isType(d, 'Planeswalker')) run([{ kind: 'counter', bind: 'b211Bon', counter: 'loyalty', amount: 1 }], { b211Bon: picked });
      return;
    }
    case 'b211B-counter-stack': {
      const obj = (game.stack || []).find(x => x.id === picked);
      const mine = obj && targetsOfStack(obj).some(id => { if (id === controllerId) return true; const h = onField(game, id); return h && ctrlOf(h) === controllerId && isType(defn(game, h.card), 'Creature'); });
      if (!mine) { notes.push('There is nothing legal to counter.'); return; }
      run([{ kind: obj.kind === 'spell' || obj.kind === 'spell-copy' ? 'counter-spell' : 'counter-ability', bind: 'b211Bx' }], { b211Bx: picked });
      return;
    }
    case 'b211B-take-spell': {
      const obj = (game.stack || []).find(x => x.id === (bindings[effect.bind]));
      if (!obj) return;
      obj.controllerId = controllerId;
      obj.retarget = true;
      notes.push(`${me?.displayName} gains control of ${stackName(game, obj)}.`);
      return;
    }
    case 'b211B-technomancer': {
      const h = onField(game, picked);
      if (!h || ctrlOf(h) !== controllerId || picked === bindings.sourceId) return;
      const power = Math.max(0, effectivePower(h.card, defn(game, h.card), game));
      if (sacrifice(picked) && power > 0) run([{ kind: 'create-token', amount: power, name: 'Treasure', typeLine: 'Token Artifact — Treasure', oracleText: '{T}, Sacrifice this artifact: Add one mana of any color.', colors: [] }]);
      return;
    }
    case 'b211B-reanimate-x': {
      const h = locateCardInGame(game, picked);
      if (!h || h.zone !== 'graveyard' || h.player.playerId !== controllerId) return;
      const n = nameOf(game, h.card);
      move(picked, 'battlefield', { controllerId });
      notes.push(`${n} returns to the battlefield.`);
      return;
    }
    case 'b211B-lands':
      for (const id of picked || []) {
        const h = locateCardInGame(game, id);
        if (!h || !['hand', 'graveyard'].includes(h.zone) || h.player.playerId !== controllerId) continue;
        move(id, 'battlefield', { controllerId, tapped: true });
      }
      return;
    default:
      return;
  }
}
