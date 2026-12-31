// Phase 14 batch 93 (agent C: sixth pass, popular by-hand cards). All code here; other files have only hook lines.
//  - Vincent's Limit Break (tiered base power/toughness), Fork (red copy), Dromoka's Command (stop a spell's damage).
//  - Davros, Dalek Creator; Yuna's Decision; Cemetery Gatekeeper; Radagast the Brown; Basri Ket (−2 and −6).
//  - Kamahl's Will (lands mode), Golden Guardian, Dragon's Fire, Wastescape Battlemage (the two-kicker line).
import { definitionFor, locateCardInGame, moveCard, copyableDef, enterAttackingB130C } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/[\u201c\u201d]/g, '"').trim();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const opponents = (game, id) => (game.players || []).filter(p => p.playerId !== id && !p.eliminated && !p.lost);
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const defOfCard = (game, c) => definitionFor(game, c) || {};
const nameOf = (game, c) => defOfCard(game, c).name || 'Card';
const typeLine = (game, c) => String(defOfCard(game, c).typeLine || '');
const isType = (game, c, t) => new RegExp(`\\b${t}\\b`).test(typeLine(game, c).split('\u2014')[0]);
const subtypes = (game, c) => (typeLine(game, c).split('//')[0].split('\u2014')[1] || '').trim().split(/\s+/).filter(Boolean);
const changeling = (game, c) => /\bChangeling\b/.test(String(defOfCard(game, c).oracleText || ''));
const row = (game, c, sub = '') => ({ id: c.instanceId, label: nameOf(game, c), sub: sub || typeLine(game, c), instanceId: c.instanceId, definitionId: c.definitionId });
const lostThisTurn = (game, id) => { const l = game.lifeLostAmountTurn?.[id]; return l?.turn === game.turnNumber ? Number(l.n || 0) : 0; };

export const TIER_BODY_B203C = 'Until end of turn, target creature you control gains "When this creature dies, return it to the battlefield tapped under its owner\'s control" and has the chosen base power and toughness.';

/** abilities.js, Tiered spells: a mode that is only "3/2." fills the shared sentence above the list (Vincent's Limit Break). */
export function tierModeB203C(text, mode) {
  const m = String(mode || '').trim().match(/^(\d+)\/(\d+)\.?$/);
  if (!m || !norm(text).includes(TIER_BODY_B203C)) return mode;
  return TIER_BODY_B203C.replace('the chosen base power and toughness', `base power and toughness ${m[1]}/${m[2]}`);
}

const BASRI_EMBLEM = 'At the beginning of combat on your turn, create a 1/1 white Soldier creature token, then put a +1/+1 counter on each creature you control.';

/** Whole-text reader: a compiled result or null. Every wording belongs to the named card only. */
export function wholeB203C(text, compileFn, sourceName = 'This card') {
  const l = norm(text).replace(/\.$/, '').toLowerCase();
  if (!compileFn || !l) return null;
  const is = n => String(sourceName || '') === n;
  const c = t => compileFn(t, { sourceName });

  if (is("Vincent's Limit Break")) {
    const m = l.match(/^until end of turn, target creature you control gains "when this creature dies, return it to the battlefield tapped under its owner's control" and has base power and toughness (\d+)\/(\d+)$/);
    if (m) {
      const a = c('Until end of turn, target creature you control gains "When this creature dies, return it to the battlefield tapped under its owner\'s control."');
      const b = c(`Target creature has base power and toughness ${m[1]}/${m[2]} until end of turn.`);
      if (!ok(a) || !ok(b) || a.requirements.length !== 1) return null;
      return done([...a.effects, ...b.effects.map(e => ({ ...e, bind: a.requirements[0].bind }))], a.requirements);
    }
  }

  if (is('Fork') && l === 'copy target instant or sorcery spell, except that the copy is red. you may choose new targets for the copy') {
    const r = c('Copy target instant or sorcery spell. You may choose new targets for the copy.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'copy-stack') return null;
    return done([{ kind: 'b203C-red-copy', copy: r.effects[0] }], r.requirements);
  }

  if (is("Dromoka's Command") && l === 'prevent all damage target instant or sorcery spell would deal this turn')
    return done([{ kind: 'b203C-mute-spell', bind: 'stack0' }], [{ kind: 'stack-target', bind: 'stack0', scope: 'spell', label: 'target instant or sorcery spell', spellFilter: 'instant|sorcery' }]);

  if (is('Davros, Dalek Creator') && l === 'create a 3/3 black dalek artifact creature token with menace if an opponent lost 3 or more life this turn. then each opponent who lost 3 or more life this turn faces a villainous choice \u2014 you draw a card, or that player discards a card') {
    const r = c('Create a 3/3 black Dalek artifact creature token with menace.');
    if (!ok(r) || r.requirements.length) return null;
    return done([{ kind: 'b203C-davros', token: r.effects }]);
  }

  if (is("Yuna's Decision") && /^(?:continue the pilgrimage \u2014 )?sacrifice a creature\. if you do, draw a card, then you may put a creature card and\/or a land card from your hand onto the battlefield$/.test(l))
    return done([{ kind: 'b203C-yuna' }]);

  if (is('Cemetery Gatekeeper')) {
    if (l === 'exile a card from a graveyard') return done([{ kind: 'b203C-gate-exile' }]);
    if (l === 'if it shares a card type with the exiled card, this creature deals 2 damage to that player') {
      const r = c('This creature deals 2 damage to that player.');
      if (!ok(r) || r.requirements.length) return null;
      return done([{ kind: 'b203C-gate-hit', hit: r.effects }]);
    }
  }

  if (is('Radagast the Brown') && l === "look at the top x cards of your library, where x is that creature's mana value. you may reveal a creature card that doesn't share a creature type with a creature you control from among those cards and put it into your hand. put the rest on the bottom of your library in a random order")
    return done([{ kind: 'b203C-radagast' }]);

  if (is('Basri Ket')) {
    if (l === 'whenever one or more nontoken creatures attack this turn, create that many 1/1 white soldier creature tokens that are tapped and attacking') {
      const r = c("Create a 1/1 white Soldier creature token that's tapped and attacking.");
      if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token') return null;
      return done([{ kind: 'b203C-basri-watch', token: r.effects[0] }]);
    }
    if (l === `you get an emblem with "${BASRI_EMBLEM.toLowerCase()}"`) return done([{ kind: 'emblem', text: BASRI_EMBLEM }]);
  }

  if (is("Kamahl's Will") && /^until end of turn, any number of target lands you control become 1\/1 elemental creatures with vigilance, indestructible, and haste\. they're still lands$/.test(l)) {
    const r = c("Until end of turn, target land you control becomes a 1/1 Elemental creature with vigilance, indestructible, and haste. It's still a land.");
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'animate') return null;
    return done([{ kind: 'b203C-each-target', bind: 'multi0', effect: r.effects[0] }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target land you control', min: 0, max: 99, label: 'any number of target lands you control' }]);
  }

  if (is('Golden Guardian // Gold-Forge Garrison') || is('Golden Guardian')) {
    if (/^(?:this creature|golden guardian) fights another target creature you control\. when (?:this creature|golden guardian) dies this turn, return it to the battlefield transformed under your control$/.test(l)) {
      const back = c('Return it to the battlefield transformed under your control.');
      if (!ok(back)) return null;
      return done([{ kind: 'b203C-golden-watch', back: back.effects }, { kind: 'fight', sourceBind: 'sourceId', targetBind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'another target creature you control', label: 'another target creature you control', notSource: true }]);
    }
  }

  if (is("Dragon's Fire") && l === "dragon's fire deals 3 damage to target creature or planeswalker. if you revealed a dragon card or chose a dragon as you cast this spell, dragon's fire deals damage equal to the power of that card or creature instead") {
    const r = c("Dragon's Fire deals 3 damage to target creature or planeswalker.");
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b203C-dragonfire', hit: r.effects[0] }], r.requirements);
  }
  if (is('Linvala, Shield of Sea Gate')) {
    if (l === "if you have a full party, choose target nonland permanent an opponent controls. until your next turn, it can't attack or block, and its activated abilities can't be activated") {
      const r = c('If you have a full party, detain target nonland permanent an opponent controls.');
      return ok(r) && r.effects[0].test === 'b114-full-party' ? r : null;
    }
    if (l === 'choose hexproof or indestructible. creatures you control gain that ability until end of turn') {
      const a = c('Creatures you control gain hexproof until end of turn.'), b = c('Creatures you control gain indestructible until end of turn.');
      return ok(a) && ok(b) ? done([{ kind: 'b203C-linvala', hexproof: a.effects, indestructible: b.effects }]) : null;
    }
  }

  const may = l.replace(/^you may /, '');
  if (is('Lazav, Dimir Mastermind') && may === "have lazav become a copy of that card, except its name is lazav, dimir mastermind, it's legendary in addition to its other types, and it has hexproof and this ability")
    return done([{ kind: 'b203C-lazav' }]);
  if (is('Cephalid Facetaker') && may === `have this creature become a copy of another target creature until end of turn, except it's 1/4 and has "this creature can't be blocked."`)
    return done([{ kind: 'b203C-facetaker', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'another target creature', label: 'another target creature', notSource: true }]);

  if (is('Rakshasa Debaser') && l === "put target creature card from defending player's graveyard onto the battlefield under your control") {
    const r = c('Put target creature card from a graveyard onto the battlefield under your control.');
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target') return null;
    return done(r.effects, [{ ...r.requirements[0], scope: "target creature card in defending player's graveyard", label: "creature card in defending player's graveyard" }]);
  }

  if (is("Eventide's Shadow") && l === 'remove any number of counters from among permanents on the battlefield. you draw cards and lose life equal to the number of counters removed this way')
    return done([{ kind: 'b203C-eventide' }]);

  if (is('Sin Prodder') && l === "reveal the top card of your library. any opponent may have you put that card into your graveyard. if a player does, this creature deals damage to that player equal to that card's mana value. otherwise, put that card into your hand")
    return done([{ kind: 'b203C-prodder' }]);

  if (is('Shaun, Father of Synths') && may === "create a tapped and attacking token that's a copy of target attacking legendary creature you control other than shaun, except it's not legendary and it's a synth artifact creature in addition to its other types")
    return done([{ kind: 'b203C-shaun', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target attacking legendary creature you control', label: 'another attacking legendary creature you control', notSource: true }]);

  if (is("Altaïr Ibn-La'Ahad") && l === "exile up to one target assassin creature card from your graveyard with a memory counter on it. then for each creature card you own in exile with a memory counter on it, create a tapped and attacking token that's a copy of it. exile those tokens at end of combat")
    return done([{ kind: 'b203C-altair', bind: 'grave0' }], [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target assassin creature card in your graveyard', label: 'up to one Assassin creature card in your graveyard', optional: true }]);
  return null;
}

/** abilities.js staticAbilitySupport: "Kicker {G} and/or {1}{U}" (casting.js extraCosts asks for each). */
export const kickerPairB203C = line => /^Kicker (?:\{[^}]+\})+ and\/or (?:\{[^}]+\})+(?: \([^()]*\))?$/.test(line);

/** ops.js casting: Dragon's Fire, "you may reveal a Dragon card from your hand or choose a Dragon you control". */
export function chooseDragonB203C(game, player, card, def, ask) {
  if (!/you may reveal a Dragon card from your hand or choose a Dragon you control/i.test(String(def.oracleText || ''))) return null;
  const dragon = c => subtypes(game, c).includes('Dragon') || changeling(game, c);
  const power = c => Number(defOfCard(game, c).power) || 0;
  const rows = [
    ...(player.deck.battlefield || []).filter(c => !c.phasedOut && isType(game, c, 'Creature') && dragon(c)).map(c => row(game, c, 'Your Dragon')),
    ...(player.deck.hand || []).filter(c => c.instanceId !== card.instanceId && dragon(c)).map(c => row(game, c, 'Reveal from your hand'))
  ];
  if (!rows.length) return null;
  const pick = ask('cost:dragon-power', () => ({ playerId: player.playerId, cancellable: true, private: true, kind: 'choose-one', source: def.name, title: `${def.name} \u2014 additional cost`, prompt: 'You may reveal or choose a Dragon; the damage is then equal to its power.', options: [{ id: 'none', label: 'No Dragon' }, ...rows] }));
  if (!rows.some(r => r.id === pick)) return null;
  const hit = locateCardInGame(game, pick);
  return { id: pick, onField: hit.zone === 'battlefield', power: power(hit.card) };
}

/** ops.js, as the spell or ability resolves: the choices made during resolution. */
export function gatherB203C(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b203C-'))) {
    const source = top.name || top.sourceName || 'Card';
    const one = (key, who, prompt, options, extra = {}) => ask(`b203C:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    if (e.kind === 'b203C-davros') {
      bindings.b203Cchoices = opponents(game, you.playerId).filter(p => lostThisTurn(game, p.playerId) >= 3).map(p => {
        const draw = one(`davros:${p.playerId}`, p, `${p.displayName}: let ${you.displayName} draw a card, or discard a card?`, [{ id: 'draw', label: `${you.displayName} draws a card` }, { id: 'discard', label: 'I discard a card' }], { private: false }) === 'draw';
        if (draw) return { playerId: p.playerId, draw: true };
        const rows = (p.deck.hand || []).map(x => row(game, x, 'Your hand'));
        return { playerId: p.playerId, discard: rows.length > 1 ? one(`davros-card:${p.playerId}`, p, 'Discard which card?', rows) : rows[0]?.id || null };
      });
    }
    if (e.kind === 'b203C-yuna') {
      const creatures = (you.deck.battlefield || []).filter(c => !c.phasedOut && isType(game, c, 'Creature'));
      if (!creatures.length) { bindings.b203Cyuna = {}; continue; }
      const rows = creatures.map(c => row(game, c));
      const sacrifice = rows.length > 1 ? one('yuna-sacrifice', you, 'Sacrifice which creature?', rows, { private: false }) : rows[0].id;
      // The card about to be drawn is offered too.
      const seen = [...(you.deck.hand || []), ...(you.deck.remainingLibrary || []).slice(0, 1)];
      const pick = (key, type, taken) => {
        const list = seen.filter(c => isType(game, c, type) && c.instanceId !== taken).map(c => row(game, c, 'Your hand'));
        const got = list.length ? one(key, you, `You may put a ${type.toLowerCase()} card onto the battlefield.`, list, { allowNone: true, noneLabel: 'None' }) : null;
        return list.some(r => r.id === got) ? got : null;
      };
      const creature = pick('yuna-creature', 'Creature', null);
      bindings.b203Cyuna = { sacrifice, creature, land: pick('yuna-land', 'Land', creature) };
    }
    if (e.kind === 'b203C-gate-exile') {
      const rows = (game.players || []).flatMap(p => (p.deck.graveyard || []).map(c => row(game, c, `${p.displayName}'s graveyard`)));
      bindings.b203Cgate = rows.length > 1 ? one('gate', you, 'Exile which card from a graveyard?', rows, { private: false }) : rows[0]?.id || null;
    }
    if (e.kind === 'b203C-linvala') bindings.b203Clinvala = one('linvala', you, 'Which ability do your creatures gain?', [{ id: 'hexproof', label: 'Hexproof' }, { id: 'indestructible', label: 'Indestructible' }], { private: false });
    if (e.kind === 'b203C-lazav' || e.kind === 'b203C-facetaker') bindings.b203Cmay = one('copy-may', you, e.kind === 'b203C-lazav' ? 'Have Lazav become a copy of that card?' : 'Have this creature become a copy of the target?', [{ id: 'yes', label: 'Become the copy' }, { id: 'no', label: 'Don\u2019t' }], { private: false }) === 'yes';
    if (e.kind === 'b203C-shaun') bindings.b203Cmay = one('shaun-may', you, 'Create a token copy of the target, tapped and attacking?', [{ id: 'yes', label: 'Create the token' }, { id: 'no', label: 'Don\u2019t' }], { private: false }) === 'yes';
    if (e.kind === 'b203C-eventide') {
      const picks = [];
      for (const p of game.players || []) for (const c of p.deck.battlefield || []) {
        if (c.phasedOut) continue;
        for (const [counter, n] of Object.entries(c.counters || {})) {
          if (!(Number(n) > 0)) continue;
          const take = ask(`b203C:eventide:${c.instanceId}:${counter}`, () => ({ playerId: you.playerId, cancellable: false, kind: 'number', source, title: source, prompt: `Remove how many ${counter} counters from ${nameOf(game, c)} (${p.displayName})?`, min: 0, max: Number(n) }));
          if (take > 0) picks.push({ id: c.instanceId, counter, n: take });
        }
      }
      bindings.b203Cevent = picks;
    }
    if (e.kind === 'b203C-prodder') {
      const card = you.deck.remainingLibrary?.[0];
      if (!card) continue;
      const taker = opponents(game, you.playerId).find(p => one(`prodder:${p.playerId}`, p, `${you.displayName} reveals ${nameOf(game, card)}. Have them put it into their graveyard (you take damage equal to its mana value)?`, [{ id: 'yes', label: 'Put it into the graveyard' }, { id: 'no', label: 'No' }], { private: false }) === 'yes');
      bindings.b203Cprodder = { card: card.instanceId, taker: taker?.playerId || null };
    }
    if (e.kind === 'b203C-radagast') {
      const entered = locateCardInGame(game, bindings.eventCard)?.card;
      const x = Number(entered ? defOfCard(game, entered).manaValue ?? defOfCard(game, entered).cmc ?? 0 : bindings.eventManaValue || 0);
      const seen = (you.deck.remainingLibrary || []).slice(0, x);
      const mine = (you.deck.battlefield || []).filter(c => !c.phasedOut && isType(game, c, 'Creature'));
      const shares = card => mine.some(m => (changeling(game, card) && (changeling(game, m) || subtypes(game, m).length)) || (changeling(game, m) && subtypes(game, card).length) || subtypes(game, card).some(s => subtypes(game, m).includes(s)));
      const rows = seen.filter(card => isType(game, card, 'Creature') && !shares(card)).map(card => row(game, card));
      const got = rows.length ? one('radagast', you, `The top ${x} card${x === 1 ? '' : 's'}: you may reveal a creature card and put it into your hand.`, rows, { allowNone: true, noneLabel: 'None' }) : null;
      bindings.b203Cradagast = { seen: seen.map(card => card.instanceId), take: rows.some(r => r.id === got) ? got : null };
    }
  }
}

/** effects.js dispatch. run(effects, extraBindings, controllerId) plays ordinary effects. */
export function applyB203C(game, controllerId, effect, bindings, notes, run) {
  const me = playerOf(game, controllerId);
  const source = () => { const h = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null; return h?.card || null; };
  const watch = (when, effects) => {
    const card = source();
    game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:b203C:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { ...when, turn: game.turnNumber }, effects, requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: card?.definitionId || null, sourceName: (card && nameOf(game, card)) || 'Delayed effect' }];
  };
  switch (effect.kind) {
    case 'b203C-red-copy': {
      const before = (game.stack || []).length;
      run([effect.copy]);
      for (const copy of game.stack.slice(before)) {
        if (!copy.card) continue;
        const def = defOfCard(game, copy.card), id = `${copy.card.definitionId}:b203C-red`;
        game.cardDefinitions[id] = { ...def, definitionId: id, colors: ['R'] };
        copy.card = { ...copy.card, definitionId: id };
      }
      return;
    }
    case 'b203C-mute-spell': {
      const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
      const id = obj?.effectBindings?.sourceId || obj?.card?.instanceId;
      if (!id) { notes.push('That spell is no longer on the stack.'); return; }
      game.damagePrevention = [...(game.damagePrevention || []), { anyTarget: true, sourceId: id, amount: 99999, expires: 'cleanup' }];
      notes.push('All damage that spell would deal is prevented.');
      return;
    }
    case 'b203C-davros': {
      if (opponents(game, controllerId).some(p => lostThisTurn(game, p.playerId) >= 3)) run(effect.token);
      for (const step of bindings.b203Cchoices || []) {
        if (step.draw) run([{ kind: 'draw', scope: 'you', amount: 1 }]);
        else if (step.discard && (playerOf(game, step.playerId)?.deck.hand || []).some(c => c.instanceId === step.discard))
          run([{ kind: 'discard', scope: 'you', amount: 1, cardsBind: 'd203C' }], { d203C: [step.discard] }, step.playerId);
      }
      return;
    }
    case 'b203C-yuna': {
      const pick = bindings.b203Cyuna || {};
      if (!onField(game, pick.sacrifice)) { notes.push('No creature was sacrificed.'); return; }
      run([{ kind: 'sacrifice-many', scope: 'you', amount: 1, filter: 'creature', bind: 's203C' }], { s203C: [pick.sacrifice] });
      if (onField(game, pick.sacrifice)) return;
      run([{ kind: 'draw', scope: 'you', amount: 1 }]);
      for (const id of [pick.creature, pick.land]) {
        if (!id || !(me.deck.hand || []).some(c => c.instanceId === id)) continue;
        moveCard(game, id, 'battlefield', { controllerId, onEvent: e => run.emit(e) });
        notes.push(`${nameOf(game, locateCardInGame(game, id).card)} is put onto the battlefield.`);
      }
      return;
    }
    case 'b203C-gate-exile': {
      const card = source(), hit = bindings.b203Cgate ? locateCardInGame(game, bindings.b203Cgate) : null;
      if (!hit || hit.zone !== 'graveyard') { notes.push('No card is exiled.'); return; }
      moveCard(game, hit.card.instanceId, 'exile', { onEvent: e => run.emit(e) });
      if (card && onField(game, card.instanceId)) card.gateB203C = hit.card.instanceId;
      notes.push(`${nameOf(game, hit.card)} is exiled.`);
      return;
    }
    case 'b203C-gate-hit': {
      if (!gateShares(game, source(), bindings.eventCard)) { notes.push('No card type is shared.'); return; }
      run(effect.hit);
      return;
    }
    case 'b203C-radagast': {
      const got = bindings.b203Cradagast || { seen: [], take: null };
      const lib = me.deck.remainingLibrary;
      if (got.take && lib.some(c => c.instanceId === got.take)) {
        const name = nameOf(game, locateCardInGame(game, got.take).card);
        moveCard(game, got.take, 'hand', { onEvent: e => run.emit(e) });
        notes.push(`${name} is revealed and put into your hand.`);
      }
      const rest = lib.filter(c => got.seen.includes(c.instanceId));
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      me.deck.remainingLibrary = [...lib.filter(c => !got.seen.includes(c.instanceId)), ...rest];
      return;
    }
    case 'b203C-basri-watch': watch({ b203C: 'attack' }, [{ kind: 'b203C-basri-tokens', token: effect.token }]); notes.push('Basri watches for attackers this turn.'); return;
    case 'b203C-basri-tokens': run([{ ...effect.token, amount: effect.count }]); return;
    case 'b203C-each-target': {
      for (const id of bindings[effect.bind] || []) if (onField(game, id)) run([{ ...effect.effect, bind: 't203C' }], { t203C: id });
      return;
    }
    case 'b203C-golden-watch': {
      const card = source();
      if (card && onField(game, card.instanceId)) watch({ b203C: 'dies', card: card.instanceId }, effect.back);
      return;
    }
    case 'b203C-dragonfire': {
      const d = bindings.dragonB203C;
      if (!d) { run([effect.hit]); return; }
      const h = d.onField ? onField(game, d.id) : null;
      run([{ ...effect.hit, amount: Math.max(0, h ? run.power(h.card) : d.power) }]);
      return;
    }
    case 'b203C-linvala': run(bindings.b203Clinvala === 'indestructible' ? effect.indestructible : effect.hexproof); return;
    case 'b203C-lazav': case 'b203C-facetaker': {
      const lazav = effect.kind === 'b203C-lazav';
      const card = source(), other = locateCardInGame(game, lazav ? bindings.eventCard : bindings[effect.bind]);
      if (!bindings.b203Cmay || !card || !onField(game, card.instanceId) || !other || other.zone !== (lazav ? 'graveyard' : 'battlefield')) { notes.push('Nothing is copied.'); return; }
      const mine = game.cardDefinitions?.[card.definitionId] || {}, base = copyableDef(game, other.card);
      let copy;
      if (lazav) {
        const own = String(mine.oracleText || '').split('\n').find(line => /become a copy of that card/i.test(line)) || '';
        let tl = String(base.typeLine || '');
        if (!/\bLegendary\b/.test(tl)) tl = `Legendary ${tl}`;
        copy = { ...base, name: 'Lazav, Dimir Mastermind', typeLine: tl, keywords: [...new Set([...(base.keywords || []), 'Hexproof'])], oracleText: [base.oracleText, 'Hexproof', own].filter(Boolean).join('\n') };
        delete card.copyUntilTurn;
      } else {
        copy = { ...base, power: '1', toughness: '4', oracleText: [base.oracleText, "This creature can't be blocked."].filter(Boolean).join('\n') };
        card.copyUntilTurn = game.turnNumber;
      }
      card.copyDef = { ...copy, definitionId: card.definitionId };
      notes.push(`${mine.name} becomes a copy of ${nameOf(game, other.card)}.`);
      return;
    }
    case 'b203C-eventide': {
      let total = 0;
      for (const pick of bindings.b203Cevent || []) {
        const h = onField(game, pick.id);
        if (!h) continue;
        const have = Number(h.card.counters?.[pick.counter] || 0), n = Math.min(have, pick.n);
        if (have - n > 0) h.card.counters[pick.counter] = have - n; else delete h.card.counters[pick.counter];
        total += n;
      }
      notes.push(`${total} counter${total === 1 ? ' is' : 's are'} removed.`);
      if (total > 0) run([{ kind: 'draw', scope: 'you', amount: total }, { kind: 'life', scope: 'you', amount: total, deltaSign: -1 }]);
      return;
    }
    case 'b203C-prodder': {
      const pick = bindings.b203Cprodder, top = me.deck.remainingLibrary?.[0];
      if (!pick || top?.instanceId !== pick.card) { notes.push('No card is revealed.'); return; }
      const def = defOfCard(game, top), name = def.name || 'the card';
      moveCard(game, top.instanceId, pick.taker ? 'graveyard' : 'hand', { onEvent: e => run.emit(e) });
      if (!pick.taker) { notes.push(`${name} is put into your hand.`); return; }
      notes.push(`${name} is put into your graveyard.`);
      const n = Number(def.manaValue ?? def.cmc ?? 0);
      if (n > 0) run([{ kind: 'damage', bind: 'p203C', amount: n }], { p203C: pick.taker });
      return;
    }
    case 'b203C-shaun': {
      if (!bindings.b203Cmay || !onField(game, bindings[effect.bind])) return;
      attackCopy(game, controllerId, { bind: effect.bind, except: { nonlegendary: true, artifact: true, b180Csubtype: 'Synth' } }, bindings, run);
      return;
    }
    case 'b203C-altair': {
      const chosen = bindings[effect.bind] ? locateCardInGame(game, bindings[effect.bind]) : null;
      if (chosen?.zone === 'graveyard') {
        const id = chosen.card.instanceId;
        moveCard(game, id, 'exile', { onEvent: e => run.emit(e) });
        const now = locateCardInGame(game, id);
        if (now?.zone === 'exile') now.card.counters = { ...(now.card.counters || {}), memory: 1 };
      }
      const made = [];
      for (const card of (game.players || []).flatMap(p => (p.deck.exile || []).filter(x => (x.ownerId || p.playerId) === controllerId && Number(x.counters?.memory) > 0 && isType(game, x, 'Creature'))))
        made.push(...attackCopy(game, controllerId, { bind: 'm203C', anyZone: true }, Object.assign(bindings, { m203C: card.instanceId }), run));
      if (made.length) run([{ kind: 'delay', when: { event: 'end-combat' }, effects: made.map(id => ({ kind: 'b203C-exile-token', id })) }]);
      return;
    }
    case 'b203C-exile-token': if (onField(game, effect.id)) moveCard(game, effect.id, 'exile', { onEvent: e => run.emit(e) }); return;
    default: throw new Error(`Unknown effect ${effect.kind}`);
  }
}

/** A token copy that enters tapped and attacking. Returns the new token ids. */
function attackCopy(game, controllerId, more, bindings, run) {
  const before = new Set((playerOf(game, controllerId).deck.battlefield || []).map(c => c.instanceId));
  run([{ kind: 'copy-token', tapped: true, ...more }]);
  const made = (playerOf(game, controllerId).deck.battlefield || []).filter(c => c.token && !before.has(c.instanceId));
  for (const token of made) enterAttackingB130C(game, controllerId, token, bindings);
  return made.map(c => c.instanceId);
}

const cardTypes = (game, c) => typeLine(game, c).split('//')[0].split('\u2014')[0].split(/\s+/).filter(t => /^(?:Artifact|Battle|Creature|Enchantment|Instant|Kindred|Land|Planeswalker|Sorcery)$/.test(t));
function gateShares(game, gate, eventCardId) {
  const linked = gate?.gateB203C ? locateCardInGame(game, gate.gateB203C) : null;
  const other = eventCardId ? locateCardInGame(game, eventCardId)?.card || (game.stack || []).find(x => x.card?.instanceId === eventCardId)?.card : null;
  if (!linked || linked.zone !== 'exile' || !other) return false;
  const mine = cardTypes(game, linked.card);
  return cardTypes(game, other).some(t => mine.includes(t));
}

/** triggers.js: Cemetery Gatekeeper, "Whenever a player plays a land or casts a spell" with the shared-type condition. */
export function triggerMatchB203C(game, row, t, event) {
  if (!/^Whenever a player plays a land or casts a spell$/i.test(t) || row.definition?.name !== 'Cemetery Gatekeeper') return undefined;
  const play = (event.type === 'spell-cast') || (event.type === 'enters-battlefield' && !!event.played);
  return play && gateShares(game, row.card, event.sourceId || event.cardId);
}

/** triggers.js dueDelayedTriggers: the "this turn" watchers above. */
export function dueB203C(game, d, event) {
  const w = d.when || {};
  if (!w.b203C) return null;
  if (w.turn !== game.turnNumber) return { due: null, keep: false };
  if (w.b203C === 'attack') {
    if (event.type !== 'attackers-declared') return { due: null, keep: true };
    const count = (event.attackers || []).filter(id => { const h = locateCardInGame(game, id); return h && !h.card.token; }).length;
    return { due: count ? { ...d, effects: d.effects.map(e => ({ ...e, count })) } : null, keep: true };
  }
  const died = event.type === 'dies' && (event.sourceId === w.card || event.cardId === w.card);
  return { due: died ? d : null, keep: !died };
}
