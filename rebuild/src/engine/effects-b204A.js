// Phase 14 batch 94 (agent A: popular by-hand cards). All code here; other files have only hook lines.
//  - Thancred Waters, Torment of Scarabs, Deep-Cavern Bat, Twisted Fealty, Faerie Fencing, Revivify, Sandman,
//    Mordenkainen, Synthetic Destiny, Asinine Antics, Chance for Glory, Nettling Nuisance, Puppet Master,
//    Iron Man (Bleeding Edge), Runadi, You Look Upon the Tarrasque.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { applyRoleB116B } from './effects-b116B.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").trim();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const opponents = (game, id) => (game.players || []).filter(p => p.playerId !== id && !p.eliminated && !p.lost);
const head = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0];
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const controllerOf = (hit) => hit.card.controllerId || hit.player?.playerId;

const TARRASQUE_HIDE = 'prevent all combat damage that would be dealt to you and creatures you control this turn';
const TARRASQUE_LURE = 'target creature gets +5/+5 and gains indestructible until end of turn. all creatures your opponents control able to block that creature this turn do so';

/** Whole-text reader: a compiled result or null. Every reading is kept to the one card it was checked for. */
export function wholeB204A(text, compileFn, sourceName = 'This card') {
  const l = norm(text).replace(/\.$/, '').toLowerCase();
  if (!compileFn || !l) return null;
  const is = n => String(sourceName || '') === n;
  const c = t => compileFn(t, { sourceName });

  if (is('Thancred Waters') && l === 'another target legendary permanent you control gains indestructible for as long as you control thancred waters') {
    const r = c('Another target legendary permanent you control gains indestructible until end of turn.');
    const g = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || g.kind !== 'grant-keyword' || r.requirements.length !== 1 || !r.requirements[0].notSource) return null;
    return done([{ kind: 'b156C-grant-while', bind: g.bind, keyword: 'indestructible' }], r.requirements);
  }
  if (is('Torment of Scarabs') && l === 'that player loses 3 life unless they sacrifice a nonland permanent of their choice or discard a card') {
    const choice = { kind: 'b171A-unless-choice', bind: 'unlessB171A', playerBind: 'eventPlayer', amount: 3 };
    return done([{ ...choice }], [{ ...choice }]);
  }
  if (is('Deep-Cavern Bat') && /^look at target opponent's hand\. (?:you may )?exile a nonland card from it until this creature leaves the battlefield$/.test(l))
    return done([{ kind: 'b204A-bat', playerBind: 'player0', cardsBind: 'handPick0' }], [
      { kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' },
      { kind: 'hand-pick', bind: 'handPick0', playerBind: 'player0', filter: 'nonland', min: 0, max: 1, label: 'a nonland card from their hand (or none)' },
    ]);
  if (is('Twisted Fealty') && l === 'gain control of target creature until end of turn. untap that creature. it gains haste until end of turn. create a wicked role token attached to up to one target creature') {
    const r = c('Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn.');
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].bind !== 'target0') return null;
    return done([...r.effects, { kind: 'b204A-role', role: 'wicked', hostBind: 'target1' }], [...r.requirements, { kind: 'target', bind: 'target1', scope: 'target creature', label: 'up to one target creature (Wicked Role)', optional: true }]);
  }
  if (is('Faerie Fencing') && l === 'target creature gets -x/-x until end of turn. that creature gets an additional -3/-3 until end of turn if you controlled a faerie as you cast this spell') {
    const r = c('Target creature gets -X/-X until end of turn.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.requirements.length !== 1) return null;
    return done([r.effects[0], { kind: 'b204A-fencing', bind: r.effects[0].bind }], r.requirements);
  }
  if (is('Revivify') && /^roll a d20 and add the number of creature cards in your graveyard that were put there from the battlefield this turn\. 1[\u2014-]14 \| return all creature cards in your graveyard that were put there from the battlefield this turn to your hand\. 15\+ \| return those cards from your graveyard to the battlefield$/.test(l))
    return done([{ kind: 'roll-die', sides: 20 }, { kind: 'b204A-revivify' }]);
  if (is('Sandman, Shifting Scoundrel') && l === 'return this card from your graveyard and target land card from your graveyard to the battlefield tapped')
    return done([{ kind: 'b204A-sandman', bind: 'grave0' }], [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target land card in your graveyard', label: 'target land card from your graveyard' }]);
  if (is('Mordenkainen')) {
    if (l === 'create a blue dog illusion creature token with "this token\'s power and toughness are each equal to twice the number of cards in your hand."' || l === 'create a blue dog illusion creature token with "this token\'s power and toughness are each equal to twice the number of cards in your hand"')
      return done([{ kind: 'create-token', amount: 1, power: 0, toughness: 0, name: 'Dog Illusion', typeLine: 'Token Creature \u2014 Dog Illusion', colors: ['U'], keywords: [], oracleText: "This token's power and toughness are each equal to twice the number of cards in your hand." }]);
    if (/^exchange your hand and library, then shuffle\. you get an emblem with "you have no maximum hand size\.?"$/.test(l))
      return done([{ kind: 'b204A-exchange' }]);
  }
  if (is('Synthetic Destiny') && l === 'exile all creatures you control. at the beginning of the next end step, reveal cards from the top of your library until you reveal that many creature cards, put all creature cards revealed this way onto the battlefield, then shuffle the rest of the revealed cards into your library')
    return done([{ kind: 'b204A-destiny' }]);
  if (is('Asinine Antics') && l.replace(/^you may cast this spell as though it had flash if you pay \{2\} more to cast it\. /, '') === 'for each creature your opponents control, create a cursed role token attached to that creature')
    return done([{ kind: 'b204A-antics' }]);
  if (is('Chance for Glory') && l === "creatures you control gain indestructible. take an extra turn after this one. at the beginning of that turn's end step, you lose the game")
    return done([{ kind: 'b204A-glory' }, { kind: 'extra-turn', playerBind: null }, { kind: 'delay', when: { event: 'end-step', whose: 'owner' }, effects: [{ kind: 'game-result', win: false }], requirements: [] }]);
  if (is('Nettling Nuisance') && l === 'that player creates a 4/2 red pirate creature token with "this token can\'t block." the token is goaded for the rest of the game')
    return done([{ kind: 'b204A-nuisance' }]);
  if (is('Puppet Master, String Puller') && l === "goad target creature an opponent controls. it can't block this turn") {
    const r = c('Goad target creature an opponent controls.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'goad' || r.requirements.length !== 1) return null;
    return done([r.effects[0], { kind: 'combat-restriction', bind: r.effects[0].bind, restriction: 'cant-block', expires: 'cleanup' }], r.requirements);
  }
  if (is('Puppet Master, String Puller') && l === 'create a treasure token') return null;
  if (is('Iron Man, Bleeding Edge') && /^(?:you may )?copy it, except the copy isn't legendary(?:\. do this only once each turn)?$/.test(l))
    return done([{ kind: 'b204A-iron', bind: 'b204Airon' }], [{ kind: 'b204A-iron-may', bind: 'b204Airon' }]);
  if (is('Runadi, Behemoth Caller') && l === 'that creature enters with x additional +1/+1 counters on it, where x is its mana value minus 4')
    return done([{ kind: 'b204A-runadi' }]);
  if (is('You Look Upon the Tarrasque')) {
    const mode = l.replace(/^(?:run and hide|gather your courage) \u2014 /, '');
    if (mode === TARRASQUE_HIDE) return done([{ kind: 'b204A-hide' }]);
    if (mode === TARRASQUE_LURE) {
      const r = c('Target creature gets +5/+5 and gains indestructible until end of turn. All creatures able to block it this turn do so.');
      return ok(r) && r.requirements.length === 1 && r.effects.some(e => e.kind === 'b101-temp' && e.fx?.kind === 'lure-turn' && e.bind === r.requirements[0].bind) ? r : null;
    }
  }
  return null;
}

/** Sandman: the graveyard ability names two cards; said twice so legal.js offers it from the graveyard. */
export function abilityTextB204A(definition, effect) {
  if (definition?.name !== 'Sandman, Shifting Scoundrel') return effect;
  return String(effect).replace(/^Return this card and target land card from your graveyard to the battlefield tapped\.$/, 'Return this card from your graveyard and target land card from your graveyard to the battlefield tapped.');
}

/** abilities.js: Revivify's two-row table is read whole above (b118C leaves a table with a modified roll by hand). */
export const dieTableReadB204A = definition => definition?.name === 'Revivify';

/** Questions asked as the ability resolves (effects-catalog.js gatherCatalogRequirement). */
export function gatherB204A(game, ctx, req, bindings, ask, key, title, base) {
  if (req.kind !== 'b204A-iron-may') return false;
  const card = locateCardInGame(game, bindings.sourceId)?.card;
  // "Do this only once each turn": once the copy has been made this turn, nothing more is asked.
  if (card?.b204AIronTurn === Number(game.turnNumber || 0)) { bindings[req.bind] = false; return true; }
  bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'confirm', title: `${ctx?.sourceName || 'Iron Man'}`, prompt: "Copy that artifact spell? The copy isn't legendary. (Only once each turn.)", yesLabel: 'Copy it', noLabel: 'No' }));
  return true;
}

/** Applies a b204A-* effect. run(effects, who) resolves ordinary effects; emit sends an event. */
export function applyB204A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const turn = Number(game.turnNumber || 0);
  switch (effect.kind) {
    case 'b204A-bat': {
      const p = playerOf(game, bindings[effect.playerBind]);
      if (!p) return true;
      const src = locateCardInGame(game, bindings.sourceId);
      // "until this creature leaves the battlefield": if it already left, nothing is exiled.
      if (src?.zone !== 'battlefield') { notes.push('Deep-Cavern Bat is no longer on the battlefield, so nothing is exiled.'); return true; }
      const id = [].concat(bindings[effect.cardsBind] || [])[0];
      const card = (p.deck.hand || []).find(x => x.instanceId === id);
      if (!card || /\bLand\b/.test(head(game, card))) { notes.push(`Nothing is exiled from ${p.displayName}'s hand.`); return true; }
      const n = nameOf(game, card);
      moveCard(game, id, 'exile', { onEvent: emit });
      src.card.untilLeavesExileHand = [...(src.card.untilLeavesExileHand || []), id];
      notes.push(`${n} is exiled until Deep-Cavern Bat leaves the battlefield.`);
      return true;
    }
    case 'b204A-role': {
      if (!bindings[effect.hostBind]) { notes.push('No creature was chosen for the Role.'); return true; }
      applyRoleB116B(game, controllerId, effect, bindings, notes, emit);
      return true;
    }
    case 'b204A-fencing': {
      if (!bindings.faerieB204A) return true;
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (hit?.zone === 'battlefield') run([{ kind: 'pump', bind: effect.bind, power: -3, toughness: -3, expires: 'cleanup' }]);
      return true;
    }
    case 'b204A-revivify': {
      if (!me) return true;
      const T = game.b114Tally?.turn === turn ? game.b114Tally : {};
      const last = new Map();
      for (const r of T.toGraveyard || []) if (r.id) last.set(r.id, r);
      const cards = (me.deck.graveyard || []).filter(c => last.get(c.instanceId)?.from === 'battlefield' && /\bCreature\b/.test(head(game, c)));
      const total = Number(bindings.dieResult || 0) + cards.length;
      const names = cards.map(c => nameOf(game, c)).join(', ');
      const to = total >= 15 ? 'battlefield' : 'hand';
      for (const c of cards) moveCard(game, c.instanceId, to, { onEvent: emit });
      notes.push(`Total ${total}: ${cards.length ? `${names} return${cards.length === 1 ? 's' : ''} to ${to === 'hand' ? 'your hand' : 'the battlefield'}.` : 'no creature card to return.'}`);
      return true;
    }
    case 'b204A-sandman': {
      // one target: if the land card is gone, the whole ability does nothing
      const land = (me?.deck?.graveyard || []).find(c => c.instanceId === bindings[effect.bind]);
      if (!land) { notes.push('The land card is no longer in your graveyard, so nothing returns.'); return true; }
      const ids = [land.instanceId, ...((me.deck.graveyard || []).some(c => c.instanceId === bindings.sourceId) ? [bindings.sourceId] : [])];
      for (const id of ids) {
        const moved = moveCard(game, id, 'battlefield', { controllerId, tapped: true, onEvent: emit });
        notes.push(`${nameOf(game, moved?.card || locateCardInGame(game, id)?.card)} returns to the battlefield tapped.`);
      }
      return true;
    }
    case 'b204A-exchange': {
      if (!me) return true;
      const hand = me.deck.hand.splice(0), lib = me.deck.remainingLibrary.splice(0);
      for (const c of hand) c.zone = 'library';
      for (const c of lib) c.zone = 'hand';
      me.deck.hand.push(...lib);
      me.deck.remainingLibrary.push(...hand);
      run([{ kind: 'shuffle' }]);
      me.noMaxHandSize = true;
      notes.push(`${me.displayName} exchanges their hand and library (${lib.length} cards in hand), then shuffles, and has no maximum hand size.`);
      return true;
    }
    case 'b204A-destiny': {
      const mine = (me?.deck?.battlefield || []).filter(c => /\bCreature\b/.test(head(game, c)));
      for (const c of mine) moveCard(game, c.instanceId, 'exile', { onEvent: emit });
      notes.push(`${mine.length} creature${mine.length === 1 ? ' is' : 's are'} exiled.`);
      run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b204A-destiny-reveal', count: mine.length }], requirements: [] }]);
      return true;
    }
    case 'b204A-destiny-reveal': {
      if (!me || !(effect.count > 0)) return true;
      const lib = me.deck.remainingLibrary || [], found = [], rest = [];
      for (const c of lib) {
        if (found.length >= effect.count) break;
        (/\bCreature\b/.test(head(game, c)) ? found : rest).push(c);
      }
      notes.push(`${me.displayName} reveals ${[...rest, ...found].length} cards; ${found.length ? found.map(c => nameOf(game, c)).join(', ') : 'no creature card'} enter${found.length === 1 ? 's' : ''} the battlefield.`);
      for (const c of found) moveCard(game, c.instanceId, 'battlefield', { controllerId, onEvent: emit });
      if (rest.length) run([{ kind: 'shuffle' }]);
      return true;
    }
    case 'b204A-antics': {
      const hosts = opponents(game, controllerId).flatMap(p => (p.deck.battlefield || []).filter(c => /\bCreature\b/.test(head(game, c))).map(c => c.instanceId));
      for (const id of hosts) { bindings.__b204Ahost = id; applyRoleB116B(game, controllerId, { kind: 'b116B-role', role: 'cursed', hostBind: '__b204Ahost' }, bindings, notes, emit); }
      delete bindings.__b204Ahost;
      if (!hosts.length) notes.push('Your opponents control no creatures.');
      return true;
    }
    case 'b204A-glory': {
      for (const c of me?.deck?.battlefield || []) if (/\bCreature\b/.test(head(game, c))) c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'keyword', keyword: 'indestructible', enabled: true }];
      notes.push('Your creatures gain indestructible.');
      return true;
    }
    case 'b204A-nuisance': {
      const who = playerOf(game, bindings.eventPlayer);
      if (!who || who.playerId === undefined) return true;
      const before = new Set((who.deck.battlefield || []).map(c => c.instanceId));
      run([{ kind: 'create-token', amount: 1, power: 4, toughness: 2, name: 'Pirate', typeLine: 'Token Creature \u2014 Pirate', colors: ['R'], keywords: [], oracleText: "This token can't block." }], who.playerId);
      for (const t of (who.deck.battlefield || []).filter(c => !before.has(c.instanceId) && c.token)) {
        t.temporaryEffects = [...(t.temporaryEffects || []), { kind: 'goad', by: controllerId }];
        notes.push('The Pirate token is goaded for the rest of the game.');
      }
      return true;
    }
    case 'b204A-iron': {
      const yes = bindings[effect.bind] === true || bindings[effect.bind] === 'yes';
      const src = locateCardInGame(game, bindings.sourceId)?.card;
      if (!yes || (src && src.b204AIronTurn === turn)) return true;
      const obj = (game.stack || []).find(x => x.id === bindings.eventStackId);
      if (!obj) { notes.push('That spell is no longer on the stack.'); return true; }
      const n = (game.stack || []).length;
      run([{ kind: 'copy-stack', bind: 'eventStackId', soft: true }]);
      if (src) src.b204AIronTurn = turn;
      const copy = (game.stack || []).length > n ? game.stack[game.stack.length - 1] : null;
      const def = copy?.card && definitionFor(game, copy.card);
      if (def && /\bLegendary\b/.test(def.typeLine || '')) {
        const id = `${copy.card.definitionId}:b204A-nonlegendary`;
        game.cardDefinitions[id] = { ...def, definitionId: id, typeLine: def.typeLine.replace(/\bLegendary\s+/g, '') };
        copy.card.definitionId = id;
        copy.sourceDefinitionId = id;
      }
      return true;
    }
    case 'b204A-runadi': {
      const obj = (game.stack || []).find(x => x.id === bindings.eventStackId);
      const id = obj?.card?.instanceId;
      if (!id) { notes.push('That creature spell is no longer on the stack.'); return true; }
      const def = definitionFor(game, obj.card);
      const n = Math.max(0, Number(def?.manaValue ?? def?.cmc ?? 0) + Number(obj.effectBindings?.X || 0) - 4);
      // kept by spell until it enters; a countered or fizzled spell's entry is dropped when the turn ends
      game.entryCountersB204A = [...(game.entryCountersB204A || []).filter(x => x.turn === turn), { id, n, turn }];
      notes.push(`${def?.name || 'That creature'} will enter with ${n} additional +1/+1 counter${n === 1 ? '' : 's'}.`);
      return true;
    }
    case 'b204A-hide': {
      game.combatPrevention = (game.combatPrevention || []).filter(x => x.turn === turn);
      game.combatPrevention.push({ turn, scope: 'b204A-mine', playerId: controllerId });
      notes.push('Combat damage to you and creatures you control is prevented this turn.');
      return true;
    }
    default: return false;
  }
}

/** combat.js hook: "prevent all combat damage that would be dealt to you and creatures you control". */
export function combatPreventsB204A(game, x, hit) {
  if (x.scope !== 'b204A-mine') return false;
  if (hit.kind === 'player') return hit.targetPlayer?.playerId === x.playerId;
  const h = locateCardInGame(game, hit.target?.instanceId);
  return !!h && controllerOf(h) === x.playerId;
}

/** triggers.js hook: "Whenever one or more goaded creatures deal combat damage to one of your opponents". */
export function triggerMatchB204A(game, row, t, event) {
  if (!/^Whenever one or more goaded creatures deal combat damage to one of your opponents$/i.test(t)) return undefined;
  if (event.type !== 'combat-damage-player' || event.playerId === row.player.playerId) return false;
  const h = locateCardInGame(game, event.sourceId);
  if (!h || !(h.card.temporaryEffects || []).some(e => e?.kind === 'goad')) return false;
  // once for each opponent in each combat damage step
  const stamp = `${game.turnNumber}:${game.combatState?.damageSteps || 0}:${game.combatNumber || 0}`;
  const seen = row.card.goadHitsB204A?.stamp === stamp ? row.card.goadHitsB204A.ids : [];
  if (seen.includes(event.playerId)) return false;
  row.card.goadHitsB204A = { stamp, ids: [...seen, event.playerId] };
  return true;
}

/** triggers.js hook (as a permanent enters): Runadi's additional counters. */
export function entryCountersB204A(game, event) {
  if (event?.type !== 'enters-battlefield' || !(game.entryCountersB204A || []).length) return;
  const i = game.entryCountersB204A.findIndex(x => x.id === event.sourceId && x.turn === Number(game.turnNumber || 0));
  if (i < 0) return;
  const [row] = game.entryCountersB204A.splice(i, 1);
  const h = locateCardInGame(game, event.sourceId);
  if (h?.zone === 'battlefield' && row.n > 0) h.card.counters = { ...(h.card.counters || {}), '+1/+1': Number(h.card.counters?.['+1/+1'] || 0) + row.n };
}

/**
 * "<This creature> can't be blocked by creatures with power N or less / greater." printed on the creature (Sandman). rules.js
 * validateBlock read any "can't be blocked" line as "can't be blocked at all": these lines are taken out of that check and
 * their limit is applied instead.
 */
const POWER_BLOCK = /^(?:this creature|[A-Z][^.:"]*?) can['\u2019]t be blocked by creatures with power (\d+) or (less|greater)\.?$/i;
const bareLine = l => String(l || '').replace(/\([^()]*\)/g, '').trim();
export function powerBlockLinesB204A(def, text) {
  const own = new Set([String(def?.name || ''), String(def?.name || '').split(',')[0], 'This creature'].map(x => x.toLowerCase()));
  const limits = [], keep = [];
  for (const line of String(text || '').split('\n')) {
    const b = bareLine(line), m = b.match(POWER_BLOCK);
    if (m && own.has(b.slice(0, b.search(/ can['\u2019]t /i)).toLowerCase())) limits.push({ n: Number(m[1]), less: m[2].toLowerCase() === 'less' });
    else keep.push(line);
  }
  return { limits, text: keep.join('\n') };
}
