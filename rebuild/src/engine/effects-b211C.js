// Card rules batch 101 (agent C): by-hand cards from the popularity list (tests/node/b407.mjs).
// Atraxa, Retether, Resurgent Belief, Primevals' Glorious Rebirth, Lathiel, Lost Monarch of Ifnir, Hope of Ghirapur,
// Comeuppance, Inventory Management, Chain of Smog, Titan's Presence, Reckless Endeavor, Rose Room Treasurer,
// Songbirds' Blessing, Rottenmouth Viper.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability
// resolves are asked by gatherB211C (hooked in ops.js).
import { definitionFor, locateCardInGame, moveCard, preventDamage } from './effects.js';
import { effectivePower } from './combat.js';
import { askHosts, enterAll, canAttach, auraHosts } from './effects-b192A.js';
import { attach } from '../game/attachments.js';
import { counterCount } from './replacements.js';
import { candidatesFor } from '../game/requirements.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\u2019/g, "'").replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const head = d => String(d?.typeLine || '').split(' // ')[0].split('\u2014')[0];
const subLine = d => String(d?.typeLine || '').split(' // ')[0].split('\u2014').slice(1).join(' ');
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const isAura = d => /\bAura\b/.test(subLine(d));
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const say = (game, text) => game.log?.unshift?.({ text, turn: game.turnNumber, at: new Date().toISOString() });
const gained = (game, id) => { const g = game.gainedLifeTurn?.[id]; return g && g.turn === game.turnNumber ? Number(g.n || 0) : 0; };
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const CARD_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];

// --- What happened this turn -----------------------------------------------------------------------------------------
/** effects-b114.js countLogB114: who was dealt combat damage this turn, and by what (its types at that moment). */
export function noteCombatB211C(game, event) {
  if (event?.type !== 'combat-damage-player' || !(Number(event.amount) > 0) || !event.sourceId) return;
  if (game.combatB211C?.turn !== game.turnNumber) game.combatB211C = { turn: game.turnNumber, hits: [] };
  const card = locateCardInGame(game, event.sourceId)?.card;
  const def = definitionFor(game, card || { definitionId: event.definitionId });
  const temp = (card?.temporaryEffects || []).flatMap(e => (e?.kind === 'animate' && e.subtypes) || []);
  game.combatB211C.hits.push({ playerId: event.playerId, sourceId: event.sourceId, subtypes: [...subLine(def).split(/\s+/), ...temp].filter(Boolean), every: /\bChangeling\b/.test(def?.oracleText || '') });
}
const hits = game => (game.combatB211C?.turn === game.turnNumber ? game.combatB211C.hits : []);

// --- Hope of Ghirapur's lock ------------------------------------------------------------------------------------------
/** casting.js castModes: "can't cast noncreature spells" until the locking player's next turn. */
export function castLockB211C(game, player, def) {
  if (/\bCreature\b/.test(head(def))) return null;
  const live = (game.hopeLocksB211C || []).some(l => l.playerId === player.playerId && !(game.activePlayerId === l.controllerId && Number(game.turnNumber) > l.since));
  if (live) return "Hope of Ghirapur: you can't cast noncreature spells.";
  return null;
}

// --- Comeuppance ------------------------------------------------------------------------------------------------------
const sourceInfo = (game, id) => {
  const spell = (game.stack || []).find(s => s.card?.instanceId === id) || (game.__resolvingFull?.card?.instanceId === id ? game.__resolvingFull : null);
  if (spell) return { card: spell.card, controllerId: spell.controllerId };
  const h = id && locateCardInGame(game, id);
  return h ? { card: h.card, controllerId: h.card.controllerId || h.player?.playerId, zone: h.zone } : null;
};
/** effects-b111.js shieldFitsB111: you and your planeswalkers, from sources you don't control. */
export function shieldFitsB211C(game, shield, targetId, sourceId) {
  const me = shield.b211C.controllerId, src = sourceInfo(game, sourceId);
  if (!src || src.controllerId === me) return false;
  if (targetId === me) return true;
  const h = onField(game, targetId);
  return !!h && (h.card.controllerId || h.player.playerId) === me && isType(definitionFor(game, h.card), 'Planeswalker');
}
/** preventDamage (effects.js) and combat damage (combat.js): Comeuppance hits back for what it prevented. */
export function preventedB211C(game, shield, sourceId, used) {
  const x = shield.b211C;
  if (!x || used <= 0) return;
  const src = sourceInfo(game, sourceId);
  if (!src) return;
  const creature = isType(definitionFor(game, src.card), 'Creature');
  if (creature) {
    const h = onField(game, sourceId);
    if (!h) return;
    const dealt = preventDamage(game, sourceId, used, x.sourceId);
    if (dealt) { h.card.damageMarked = Number(h.card.damageMarked || 0) + dealt; say(game, `${x.name} deals ${dealt} damage to ${nameOf(game, h.card)}.`); }
    return;
  }
  const who = playerOf(game, src.controllerId);
  if (!who || who.eliminated) return;
  const dealt = preventDamage(game, who.playerId, used, x.sourceId);
  if (dealt && !who.lifeTotalCantChange && !who.protectionFromEverything) { who.life = Math.max(0, Number(who.life || 0) - dealt); say(game, `${x.name} deals ${dealt} damage to ${who.displayName}.`); }
}

// --- Readers ----------------------------------------------------------------------------------------------------------
/** Whole-text readers, tried before the sentence-by-sentence compiler. */
export function wholeB211C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const me = String(sourceName || '').split(' // ')[0];
  const self = w => /^(?:SELF|SELFNAME|this (?:creature|spell|permanent))$/i.test(w) || [me, me.split(',')[0]].some(n => n && n.toLowerCase() === w.toLowerCase());
  const c = t => compileFn(t, { sourceName });
  let m;

  if (/^reveal the top ten cards of your library\. for each card type, you may put a card of that type from among the revealed cards into your hand\. put the rest on the bottom of your library in a random order$/i.test(s))
    return done([{ kind: 'b211C-atraxa', bind: 'atraxa211C' }]);
  if (/^return each aura card from your graveyard to the battlefield\. only creatures can be enchanted this way$/i.test(s))
    return done([{ kind: 'b211C-rise', what: 'aura', creaturesOnly: true, bind: 'rise211C' }]);
  if (/^return all enchantment cards from your graveyard to the battlefield$/i.test(s))
    return done([{ kind: 'b211C-rise', what: 'enchantment', bind: 'rise211C' }]);
  if (/^return all legendary permanent cards from your graveyard to the battlefield$/i.test(s))
    return done([{ kind: 'b211C-rise', what: 'legendary', bind: 'rise211C' }]);
  if (/^(?:if you gained life this turn, )?distribute up to that many \+1\/\+1 counters among any number of other target creatures$/i.test(s))
    return done([{ kind: 'b211C-lathiel', bind: 'spread211C', targetBind: 'many211C' }], [{ kind: 'multi-target', bind: 'many211C', scope: 'target creature', excludeBind: 'sourceId', min: 0, max: 99, label: 'other creatures that get +1/+1 counters' }]);
  // batch 101 review: the Zombie condition is required; without it this caught plain "Mill three cards, then you may return a creature card …" (Corpse Churn).
  if ((m = s.match(/^(?:if a player was dealt combat damage by a Zombie this turn, )mill (three) cards, then you may return a creature card from your graveyard to your hand$/i)))
    return done([{ kind: 'b211C-monarch', amount: 3, type: 'Zombie', bind: 'monarch211C' }]);
  if ((m = s.match(/^until your next turn, target player who was dealt combat damage by (.+?) this turn can't cast noncreature spells$/i)) && self(m[1]))
    return done([{ kind: 'b211C-hope', bind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: `target player ${me} dealt combat damage this turn` }]);
  if ((m = s.match(/^prevent all damage that would be dealt to you and planeswalkers you control this turn by sources you don't control\. if damage from a creature source is prevented this way, (.+?) deals that much damage to that creature\. if damage from a noncreature source is prevented this way, \1 deals that much damage to the source's controller$/i)) && self(m[1]))
    return done([{ kind: 'b211C-comeuppance' }]);
  if (/^for each aura and equipment you control, you may attach it to a creature you control$/i.test(s))
    return done([{ kind: 'b211C-inventory', bind: 'inventory211C' }]);
  if (/^target player discards two cards\. that player may copy this spell and may choose a new target for that copy$/i.test(s)) {
    const a = c('Target player discards two cards.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'discard' && a.requirements.some(r => r.kind === 'player')
      ? done([...a.effects, { kind: 'b211C-smog', bind: 'smog211C', playerBind: a.requirements.find(r => r.kind === 'player').bind }], a.requirements) : null;
  }
  if (/^exile target creature if its power is less than or equal to the revealed card's power$/i.test(s))
    return done([{ kind: 'b211C-presence', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  if ((m = s.match(/^roll two d12 and choose one result\. (.+?) deals damage equal to that result to each creature\. then create a number of Treasure tokens equal to the other result$/i)) && self(m[1])) {
    const t = c('Create a Treasure token.');
    return ok(t) && t.effects.length === 1 && t.effects[0].kind === 'create-token' ? done([{ kind: 'b211C-endeavor', bind: 'dice211C', token: t.effects[0], sourceName: me }]) : null;
  }
  if (/^create a Treasure token if this is the first or second time this ability has resolved this turn\. otherwise, you may pay \{X\}\. when you do, (?:this creature|SELF|SELFNAME) deals X damage to any target$/i.test(s)) {
    const t = c('Create a Treasure token.');
    return ok(t) && t.effects.length === 1 && t.effects[0].kind === 'create-token' ? done([{ kind: 'b211C-treasurer', bind: 'pay211C', token: t.effects[0], sourceName: me }]) : null;
  }
  if (/^reveal cards from the top of your library until you reveal an Aura card\. you may put that card onto the battlefield\. if you don't, put it into your hand\. put the rest on the bottom of your library in a random order$/i.test(s))
    return done([{ kind: 'b211C-songbirds', bind: 'songs211C' }]);
  if (/^put a blight counter on it\. then for each blight counter on it, each opponent loses 4 life unless that player sacrifices a nonland permanent of their choice or discards a card$/i.test(s))
    return done([{ kind: 'b211C-viper', bind: 'viper211C' }]);
  return null;
}

// --- Questions asked as it resolves -------------------------------------------------------------------------------------
const treasurerKey = (game, id) => `${id}|${game.turnNumber}|${onField(game, id)?.card.enteredTurn ?? ''}`;
export function gatherB211C(game, top, you, bindings, ask, pay) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b211C-'))) {
    const source = top.name || top.sourceName || e.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b211C:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    switch (e.kind) {
      case 'b211C-atraxa': {
        const top10 = (you.deck.remainingLibrary || []).slice(0, 10), picks = [];
        for (const type of CARD_TYPES) {
          const rows = top10.filter(c => !picks.includes(c.instanceId) && isType(definitionFor(game, c), type));
          if (!rows.length) continue;
          const got = choose(`atraxa:${type}`, you, `You may put ${/^[AEIOU]/.test(type) ? 'an' : 'a'} ${type.toLowerCase()} card into your hand. Revealed: ${top10.map(c => nameOf(game, c)).join(', ')}.`, rows.map(opt), { allowNone: true, noneLabel: 'None' });
          if (rows.some(c => c.instanceId === got)) picks.push(got);
        }
        bindings[e.bind] = picks;
        break;
      }
      case 'b211C-rise': {
        const cards = riseCards(game, you, e);
        const aura = cards.filter(c => isAura(definitionFor(game, c)));
        const hosts = {};
        if (e.creaturesOnly) {
          for (const card of aura) {
            const rows = auraHosts(game, card, you.playerId).filter(r => { const h = onField(game, r.id); return h && isType(definitionFor(game, h.card), 'Creature'); });
            if (rows.length) hosts[card.instanceId] = rows.length === 1 ? rows[0].id : choose(`rise:${card.instanceId}`, you, `Attach ${nameOf(game, card)} to which creature?`, rows, { private: false });
          }
        } else {
          // "Enchant player" / "Enchant opponent" (Curses) attach to a player.
          const who = aura.filter(c => /^(?:player|opponent)$/i.test(enchantWords(game, c)));
          for (const card of who) {
            const rows = (game.players || []).filter(p => !p.eliminated && (/^player$/i.test(enchantWords(game, card)) || p.playerId !== you.playerId)).map(p => ({ id: p.playerId, label: p.displayName }));
            if (rows.length) hosts[card.instanceId] = rows.length === 1 ? rows[0].id : choose(`rise:${card.instanceId}`, you, `Which player does ${nameOf(game, card)} enchant?`, rows, { private: false });
          }
          Object.assign(hosts, askHosts(game, aura.filter(c => !who.includes(c)), you.playerId, 'rise', (key, p, prompt, rows, extra) => choose(key, p, prompt, rows, extra)));
        }
        bindings[e.bind] = hosts;
        break;
      }
      case 'b211C-lathiel': {
        let left = gained(game, you.playerId);
        const chosen = [].concat(bindings[e.targetBind] || []).filter(id => onField(game, id) && id !== bindings.sourceId);
        const plan = {};
        chosen.forEach((id, i) => {
          if (left <= 0) return;
          // Each later creature still gets at least one.
          const reserve = Math.min(chosen.length - i - 1, left - 1), max = left - reserve;
          const n = max <= 1 ? 1 : Number(choose(`spread:${id}`, you, `How many +1/+1 counters on ${nameOf(game, onField(game, id).card)}? ${left} left.`, Array.from({ length: max }, (_, k) => ({ id: String(k + 1), label: String(k + 1) })), { private: false }));
          plan[id] = Math.max(1, Math.min(max, n || 1));
          left -= plan[id];
        });
        bindings[e.bind] = plan;
        break;
      }
      case 'b211C-monarch': {
        const rows = [...(you.deck.graveyard || []), ...(you.deck.remainingLibrary || []).slice(0, e.amount)].filter(c => isType(definitionFor(game, c), 'Creature'));
        if (hits(game).some(h => h.every || h.subtypes.includes(e.type)) && rows.length)
          bindings[e.bind] = choose('monarch', you, `Mill ${e.amount} (${(you.deck.remainingLibrary || []).slice(0, e.amount).map(c => nameOf(game, c)).join(', ')}). You may return a creature card from your graveyard to your hand.`, rows.map(opt), { allowNone: true, noneLabel: 'None' });
        break;
      }
      case 'b211C-inventory': {
        const mine = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => (c.controllerId || p.playerId) === you.playerId));
        const creatures = mine.filter(c => isType(definitionFor(game, c), 'Creature'));
        const plan = {};
        for (const item of mine.filter(c => /\b(?:Aura|Equipment)\b/.test(subLine(definitionFor(game, c))))) {
          const rows = creatures.filter(c => c.instanceId !== item.instanceId && c.instanceId !== item.attachedTo && canAttach(game, item, c.instanceId));
          if (!rows.length) continue;
          const got = choose(`inventory:${item.instanceId}`, you, `You may attach ${nameOf(game, item)} to a creature you control.`, rows.map(opt), { allowNone: true, noneLabel: 'Leave it', private: false });
          if (rows.some(c => c.instanceId === got)) plan[item.instanceId] = got;
        }
        bindings[e.bind] = plan;
        break;
      }
      case 'b211C-smog': {
        const who = playerOf(game, bindings[e.playerBind]);
        if (who && !who.eliminated) bindings[e.bind] = choose('smog', who, `${who.displayName}: copy this spell? You choose the copy's target.`, [{ id: 'yes', label: 'Copy it' }, { id: 'no', label: "Don't copy" }], { private: false }) === 'yes';
        break;
      }
      case 'b211C-endeavor': {
        // The two dice are rolled once; the answer carries both results ("kept/other"), so a replay reads the same roll.
        const got = ask('b211C:dice', () => {
          const a = 1 + Math.floor(Math.random() * 12), b = 1 + Math.floor(Math.random() * 12);
          const row = (x, y) => ({ id: `${x}/${y}`, label: `${x} damage to each creature, ${y} Treasure${y === 1 ? '' : 's'}` });
          return { playerId: you.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: `You rolled ${a} and ${b}. Choose the damage result.`, options: a === b ? [row(a, b)] : [row(a, b), row(b, a)] };
        });
        bindings[e.bind] = String(got || '');
        break;
      }
      case 'b211C-treasurer': {
        const n = Number(game.resolvedB211C?.[treasurerKey(game, bindings.sourceId)] || 0) + 1;
        if (n <= 2 || !pay) break;
        let max = 0; while (max < 99 && pay.plan(you, `{${max + 1}}`).ok) max++;
        if (!max) break;
        const x = Math.max(0, Math.min(max, Number(ask('b211C:pay-x', () => ({ playerId: you.playerId, cancellable: false, kind: 'number', source, title: source, prompt: 'You may pay {X}: this creature deals X damage to any target. Choose X (0 = don\u2019t pay).', min: 0, max }))) || 0));
        if (!x) break;
        const src = onField(game, bindings.sourceId)?.card || locateCardInGame(game, bindings.sourceId)?.card || null;
        const rows = candidatesFor(game, { kind: 'target', bind: 'any211C', scope: 'any target' }, you, src);
        if (!rows.length) break;
        const target = choose('pay-target', you, `${source} deals ${x} damage to any target.`, rows, { private: false });
        if (!rows.some(r => r.id === target)) break;
        pay.commit(you, pay.plan(you, `{${x}}`), `${you.displayName} pays {${x}} (${source}).`);
        bindings[e.bind] = { x, target };
        break;
      }
      case 'b211C-songbirds': {
        const aura = (you.deck.remainingLibrary || []).find(c => isAura(definitionFor(game, c)));
        if (!aura) break;
        const rows = auraHosts(game, aura, you.playerId);
        if (!rows.length) break;
        const n = nameOf(game, aura);
        const got = choose('songbirds', you, `You reveal ${n}. Put it onto the battlefield attached to one of these, or put it into your hand.`, rows, { allowNone: true, noneLabel: 'Into my hand', private: false });
        if (rows.some(r => r.id === got)) bindings[e.bind] = { card: aura.instanceId, host: got };
        break;
      }
      case 'b211C-viper': {
        const h = onField(game, bindings.sourceId), gone = locateCardInGame(game, bindings.sourceId)?.card;
        const times = h ? Number(h.card.counters?.blight || 0) + counterCount(game, h.card.controllerId || h.player.playerId, 'blight', 1, { creature: true }) : Number(gone?.lkiBlightB211C || 0);
        const order = game.players || [], from = Math.max(0, order.findIndex(p => p.playerId === game.activePlayerId));
        const opps = [...order.slice(from), ...order.slice(0, from)].filter(p => p.playerId !== you.playerId && !p.eliminated);
        const used = new Set(), plan = [];
        for (let i = 0; i < times; i++) for (const p of opps) {
          const perms = (game.players || []).flatMap(q => (q.deck?.battlefield || []).filter(c => (c.controllerId || q.playerId) === p.playerId && !c.phasedOut && !isType(definitionFor(game, c), 'Land') && !used.has(c.instanceId)));
          const hand = (p.deck?.hand || []).filter(c => !used.has(c.instanceId));
          const rows = [{ id: 'life', label: 'Lose 4 life' }, ...perms.map(c => ({ ...opt(c), label: `Sacrifice ${nameOf(game, c)}` })), ...hand.map(c => ({ ...opt(c), label: `Discard ${nameOf(game, c)}` }))];
          const got = rows.length > 1 ? choose(`viper:${i}:${p.playerId}`, p, `${p.displayName}: lose 4 life, unless you sacrifice a nonland permanent or discard a card (${i + 1} of ${times}).`, rows) : 'life';
          if (got !== 'life') used.add(got);
          plan.push({ playerId: p.playerId, pick: got });
        }
        bindings[e.bind] = plan;
        break;
      }
      default: break;
    }
  }
}
const enchantWords = (game, card) => String(definitionFor(game, card)?.oracleText || '').match(/^Enchant ([a-z0-9' -]+?)(?:\s*\(|$)/im)?.[1]?.trim() || '';
const riseCards = (game, you, e) => (you.deck.graveyard || []).filter(c => {
  const d = definitionFor(game, c);
  if (e.what === 'aura') return isType(d, 'Enchantment') && isAura(d);
  if (e.what === 'enchantment') return isType(d, 'Enchantment');
  return /\bLegendary\b/.test(head(d)) && /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/.test(head(d));
});

// --- Resolution ------------------------------------------------------------------------------------------------------
export function applyB211C(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const events = { onEvent: emit };
  switch (effect.kind) {
    case 'b211C-atraxa': {
      const top10 = (me.deck.remainingLibrary || []).slice(0, 10).map(c => c.instanceId);
      if (!top10.length) return true;
      notes.push(`${me.displayName} reveals ${top10.map(id => nameOf(game, locateCardInGame(game, id).card)).join(', ')}.`);
      const picks = [].concat(bindings[effect.bind] || []).filter(id => top10.includes(id));
      for (const id of picks) { notes.push(`${me.displayName} puts ${nameOf(game, locateCardInGame(game, id).card)} into their hand.`); moveCard(game, id, 'hand', events); }
      const rest = top10.filter(id => !picks.includes(id));
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      for (const id of rest) moveCard(game, id, 'library', { ...events, position: 'bottom' });
      return true;
    }
    case 'b211C-rise': {
      const hosts = bindings[effect.bind] || {};
      const cards = riseCards(game, me, effect);
      // An Aura with nothing it can enchant stays in the graveyard; one enchanting a player is attached here.
      const ids = [];
      for (const c of cards) {
        const d = definitionFor(game, c);
        if (!isAura(d)) { ids.push(c.instanceId); continue; }
        const dest = hosts[c.instanceId];
        if (dest && (onField(game, dest) || playerOf(game, dest))) ids.push(c.instanceId);
        else notes.push(`${d?.name || 'An Aura'} has nothing to enchant and stays in the graveyard.`);
      }
      const toPlayers = ids.filter(id => playerOf(game, hosts[id]));
      // Everything returns at once; the hosts were chosen among what was already on the battlefield.
      const moved = enterAll(game, ids.filter(id => !toPlayers.includes(id)), () => controllerId, hosts, notes, events);
      for (const id of toPlayers) { const n = nameOf(game, locateCardInGame(game, id).card); moveCard(game, id, 'battlefield', { controllerId, ...events }); attach(game, id, hosts[id]); moved.push(id); notes.push(`${n} enters the battlefield.`); }
      // moveCard puts no loyalty or defense counters on what it puts onto the battlefield.
      for (const id of moved) {
        const h = onField(game, id), d = h && definitionFor(game, h.card);
        if (d && isType(d, 'Planeswalker') && Number(d.loyalty) > 0) h.card.counters = { ...(h.card.counters || {}), loyalty: Number(d.loyalty) };
        if (d && isType(d, 'Battle') && Number(d.defense) > 0) h.card.counters = { ...(h.card.counters || {}), defense: Number(d.defense) };
      }
      return true;
    }
    case 'b211C-lathiel': {
      for (const [id, n] of Object.entries(bindings[effect.bind] || {}))
        if (onField(game, id)) run([{ kind: 'counter', bind: 'one211C', counter: '+1/+1', amount: n }], { one211C: id });
      return true;
    }
    case 'b211C-monarch': {
      // "if a player was dealt combat damage by a Zombie this turn" is checked again as it resolves.
      if (!hits(game).some(h => h.every || h.subtypes.includes(effect.type))) return true;
      run([{ kind: 'mill', scope: 'you', amount: effect.amount }]);
      const id = bindings[effect.bind];
      if (id && (me.deck.graveyard || []).some(c => c.instanceId === id)) { notes.push(`${me.displayName} returns ${nameOf(game, locateCardInGame(game, id).card)} to their hand.`); moveCard(game, id, 'hand', events); }
      return true;
    }
    case 'b211C-hope': {
      const who = playerOf(game, bindings[effect.bind]);
      if (!who || !hits(game).some(h => h.sourceId === bindings.sourceId && h.playerId === who.playerId)) { notes.push(`${who?.displayName || 'That player'} wasn't dealt combat damage by it this turn: nothing happens.`); return true; }
      (game.hopeLocksB211C = game.hopeLocksB211C || []).push({ playerId: who.playerId, controllerId, since: Number(game.turnNumber || 0) });
      notes.push(`${who.displayName} can't cast noncreature spells until ${me.displayName}'s next turn.`);
      return true;
    }
    case 'b211C-comeuppance': {
      (game.damagePrevention = game.damagePrevention || []).push({ anyTarget: true, targetId: controllerId, amount: 1e9, expires: 'cleanup', b211C: { controllerId, sourceId: bindings.sourceId || null, name: 'Comeuppance' } });
      notes.push(`All damage sources ${me.displayName} doesn't control would deal to them or their planeswalkers this turn is prevented.`);
      return true;
    }
    case 'b211C-inventory': {
      for (const [item, dest] of Object.entries(bindings[effect.bind] || {})) {
        const h = onField(game, item);
        if (!h || !onField(game, dest) || !canAttach(game, h.card, dest)) continue;
        attach(game, item, dest);
        notes.push(`${nameOf(game, h.card)} is attached to ${nameOf(game, onField(game, dest).card)}.`);
      }
      return true;
    }
    case 'b211C-smog': {
      const who = playerOf(game, bindings[effect.playerBind]);
      if (bindings[effect.bind] && who && !who.eliminated) run([{ kind: 'copy-self', retarget: true }], null, who.playerId);
      return true;
    }
    case 'b211C-presence': {
      const h = onField(game, bindings[effect.bind]);
      if (!h || bindings.revealedPowerB211C === undefined) return true;
      const p = effectivePower(h.card, definitionFor(game, h.card), game);
      if (p <= Number(bindings.revealedPowerB211C)) run([{ kind: 'exile', bind: effect.bind }]);
      else notes.push(`${nameOf(game, h.card)}'s power (${p}) is greater than the revealed card's: nothing happens.`);
      return true;
    }
    case 'b211C-endeavor': {
      const [x, y] = String(bindings[effect.bind] || '').split('/').map(Number);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return true;
      for (const r of [x, y]) emit({ type: 'die-rolled', playerId: controllerId, controllerId, result: r, amount: r, sides: 12 });
      notes.push(`${me.displayName} rolls ${x} and ${y}; ${x} is the damage.`);
      run([{ kind: 'damage-each', amount: x, filter: 'creature', creatures: 'all', players: null, sourceName: effect.sourceName }, { ...effect.token, amount: y }]);
      return true;
    }
    case 'b211C-treasurer': {
      const key = treasurerKey(game, bindings.sourceId);
      const n = Number(game.resolvedB211C?.[key] || 0) + 1;
      game.resolvedB211C = { ...(game.resolvedB211C || {}), [key]: n };
      if (n <= 2) { run([effect.token]); return true; }
      const paid = bindings[effect.bind];
      if (paid?.x) run([{ kind: 'damage', amount: paid.x, bind: 'any211C', sourceName: effect.sourceName }], { any211C: paid.target });
      return true;
    }
    case 'b211C-songbirds': {
      const lib = me.deck.remainingLibrary || [], at = lib.findIndex(c => isAura(definitionFor(game, c)));
      const shown = (at < 0 ? lib : lib.slice(0, at + 1)).map(c => c.instanceId);
      if (!shown.length) return true;
      notes.push(`${me.displayName} reveals ${shown.map(id => nameOf(game, locateCardInGame(game, id).card)).join(', ')}.`);
      const aura = at < 0 ? null : shown[at], pick = bindings[effect.bind];
      if (aura) {
        const n = nameOf(game, locateCardInGame(game, aura).card);
        if (pick?.card === aura && (onField(game, pick.host) || playerOf(game, pick.host))) { moveCard(game, aura, 'battlefield', { controllerId, ...events }); attach(game, aura, pick.host); notes.push(`${n} enters the battlefield.`); }
        else { moveCard(game, aura, 'hand', events); notes.push(`${n} goes to ${me.displayName}'s hand.`); }
      }
      const rest = shown.filter(id => id !== aura);
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      for (const id of rest) moveCard(game, id, 'library', { ...events, position: 'bottom' });
      return true;
    }
    case 'b211C-viper': {
      if (onField(game, bindings.sourceId)) run([{ kind: 'counter', bind: 'sourceId', counter: 'blight', amount: 1 }]);
      for (const row of bindings[effect.bind] || []) {
        const who = playerOf(game, row.playerId);
        if (!who || who.eliminated) continue;
        const h = row.pick === 'life' ? null : locateCardInGame(game, row.pick);
        if (row.pick === 'life') run([{ kind: 'life', scope: 'you', amount: 4, deltaSign: -1 }], null, who.playerId);
        else if (h?.zone === 'battlefield') { notes.push(`${who.displayName} sacrifices ${nameOf(game, h.card)}.`); moveCard(game, row.pick, 'graveyard', { ...events, moveReason: 'sacrifice' }); }
        else if (h?.zone === 'hand') {
          const c = h.card;
          notes.push(`${who.displayName} discards ${nameOf(game, c)}.`);
          moveCard(game, c.instanceId, 'graveyard', events);
          emit({ type: 'discard', playerId: who.playerId, sourceId: c.instanceId, definitionId: c.definitionId, typeLine: definitionFor(game, c)?.typeLine || '' });
        }
      }
      return true;
    }
    default: return false;
  }
}
