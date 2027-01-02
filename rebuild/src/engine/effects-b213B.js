// Card rules batch 103 (agent B, seventh pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves
// are asked by gatherB213B (hooked in ops.js).
//  Dispelling Exhale, Swallowed by Leviathan, Burning Curiosity, Confounding Conundrum, Aurora Awakener,
//  Rejoin the Fight, Grave Endeavor, Thorin, Kellan Joins Up, Eumidian Wastewaker, Círdan the Shipwright, Trap the Trespassers,
//  Master of the Wild Hunt, Myojin of Cryptic Dreams, Azor's Gateway, Ebony Fly, Contact Other Plane, Netherese Puzzle-Ward,
//  Danse Macabre.
import { definitionFor, locateCardInGame, moveCard, exiledWith } from './effects.js';
import { attach } from '../game/attachments.js';
import { effectivePower, effectiveToughness } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '').toLowerCase();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const headOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const isPermanentCard = d => /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/.test(headOf(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const living = game => (game.players || []).filter(p => !p.eliminated);
/** The players still in the game in turn order, starting after `id`; `withSelf` puts `id` first. */
const inOrder = (game, id, withSelf = false) => {
  const all = game.players || [], at = all.findIndex(p => p.playerId === id);
  const rows = all.map((_, i) => all[(at + i) % all.length]);
  return (withSelf ? rows : rows.slice(1)).filter(p => p && !p.eliminated);
};

/** Whole-text readers. Returns a compile result or null. */
export function wholeB213B(text, compileFn, sourceName = '') {
  const s = norm(text);
  if (!s) return null;
  const me = String(sourceName || '');
  const c = t => compileFn(t, { sourceName });

  // --- Dispelling Exhale (the cost line is read by effects-b198B.js revealDragonB198B; the cast text may or may not still hold it)
  const exhale = 'counter target spell unless its controller pays {2}. if a dragon was beheld, counter that spell unless its controller pays {4} instead';
  if (s === exhale || s === `as an additional cost to cast this spell, you may behold a dragon.\n${exhale}`) {
    const a = c('Counter target spell unless its controller pays {2}.');
    return ok(a) && a.effects[0].kind === 'unless-pays' ? done([{ ...a.effects[0], b213Bdragon: '{4}' }, ...a.effects.slice(1)], a.requirements) : null;
  }

  // --- Swallowed by Leviathan: surveil first, then the payment counts the graveyard as it stands then
  if (s === 'choose target spell. surveil 2, then counter the chosen spell unless its controller pays {1} for each card in your graveyard') {
    const a = c('Surveil 2.'), b = c('Counter target spell unless its controller pays {2}.');
    return ok(a) && ok(b) && b.effects[0].kind === 'unless-pays'
      ? done([...a.effects, { ...b.effects[0], cost: 'X', b213Bgraveyard: a.requirements[0].bind }, ...b.effects.slice(1)], [...a.requirements, ...b.requirements]) : null;
  }

  // --- Burning Curiosity
  const curiosity = "exile the top two cards of your library. if this spell's additional cost was paid, exile the top three cards instead. until the end of your next turn, you may play those cards";
  if (s === curiosity || s === `as an additional cost to cast this spell, you may blight 1.\n${curiosity}`) {
    const two = c('Exile the top two cards of your library. Until the end of your next turn, you may play those cards.');
    const three = c('Exile the top three cards of your library. Until the end of your next turn, you may play those cards.');
    return ok(two) && ok(three) ? done([{ kind: 'b213B-curiosity', plain: two.effects, paid: three.effects }]) : null;
  }

  // --- Confounding Conundrum
  if (s === "if that player had another land enter the battlefield under their control this turn, they return a land they control to its owner's hand" && me === 'Confounding Conundrum')
    return done([{ kind: 'b213B-conundrum', bind: 'landB213B' }]);

  // --- Aurora Awakener
  if (s === 'reveal cards from the top of your library until you reveal x permanent cards, where x is the number of colors among permanents you control. put any number of those permanent cards onto the battlefield, then put the rest of the revealed cards on the bottom of your library in a random order')
    return done([{ kind: 'b213B-awaken', bind: 'pickB213B' }]);

  // --- Rejoin the Fight
  if (s === "mill three cards. then starting with the next opponent in turn order, each opponent chooses a creature card in your graveyard that hasn't been chosen. return each card chosen this way to the battlefield under your control") {
    const a = c('Mill three cards.');
    return ok(a) ? done([...a.effects, { kind: 'b213B-rejoin', bind: 'pickB213B' }]) : null;
  }

  // --- Grave Endeavor
  if (s === 'roll two d10 and choose one result. return a creature card from your graveyard to the battlefield with a number of +1/+1 counters on it equal to that result. then each opponent loses x life and you gain x life, where x is the other result')
    return done([{ kind: 'b213B-endeavor', bind: 'pickB213B' }]);

  // --- Thorin, Mountain-king
  if (s === 'attach any number of target equipment you control to target creature you control. when one or more equipment become attached to that creature this way, that creature deals damage equal to its power to up to one target creature' && me === 'Thorin, Mountain-king')
    return done([{ kind: 'b213B-arm', equipBind: 'equipB213B', hostBind: 'target0', hitBind: 'target1' }], [
      { kind: 'multi-target', bind: 'equipB213B', scope: 'target equipment you control', min: 0, max: 99, label: 'Any number of Equipment you control' },
      { kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' },
      { kind: 'target', bind: 'target1', scope: 'target creature', label: 'up to one target creature to damage', optional: true }]);

  // --- Kellan Joins Up
  if (s === 'you may exile a nonland card with mana value 3 or less from your hand. if you do, it becomes plotted' && me === 'Kellan Joins Up')
    return done([{ kind: 'b213B-plot', bind: 'pickB213B' }]);

  // --- Eumidian Wastewaker
  if (s === 'you and defending player each discard a card or sacrifice a permanent. you draw a card for each land card put into a graveyard this way')
    return done([{ kind: 'b213B-waste', bind: 'pickB213B' }]);

  // --- Círdan the Shipwright
  if (s === 'each player secretly votes for a player, then those votes are revealed. each player draws a card for each vote they received. each player who received no votes may put a permanent card from their hand onto the battlefield' && me === 'C\u00edrdan the Shipwright')
    return done([{ kind: 'b213B-council', bind: 'voteB213B' }]);

  // --- Trap the Trespassers
  const trap = "each player secretly votes for a creature you don't control, then those votes are revealed. for each creature with one or more votes, put that many stun counters on it, then tap it";
  if (s === trap || s === `secret council \u2014 ${trap}`) return done([{ kind: 'b213B-trap', bind: 'voteB213B' }]);

  // --- Master of the Wild Hunt
  if (s === 'tap all untapped wolf creatures you control. each wolf tapped this way deals damage equal to its power to target creature. that creature deals damage equal to its power divided as its controller chooses among any number of those wolves')
    return done([{ kind: 'b213B-hunt', bind: 'target0', split: 'splitB213B' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);

  // --- Myojin of Cryptic Dreams
  if (s === 'copy target permanent spell you control three times') {
    const copy = { kind: 'copy-stack', bind: 'stack0', retarget: false };
    return done([copy, { ...copy }, { ...copy }], [{ kind: 'stack-target', bind: 'stack0', scope: 'spell', label: 'target permanent spell you control', spellFilter: 'artifact|creature|enchantment|planeswalker|battle', yours: true, notYours: false }]);
  }

  // --- Azor's Gateway
  if (s === "draw a card, then exile a card from your hand. if cards with five or more different mana values are exiled with azor's gateway, you gain 5 life, untap azor's gateway, and transform it" && me.startsWith("Azor's Gateway"))
    return done([{ kind: 'draw', scope: 'you', amount: 1 }, { kind: 'b213B-gateway', bind: 'pickB213B' }]);

  // --- Ebony Fly
  if (s === 'roll a d6. until end of turn, you may have this artifact become an x/x insect artifact creature with flying, where x is the result') {
    const a = c('This artifact becomes a 3/3 Insect artifact creature with flying until end of turn.');
    return ok(a) && a.effects[0].kind === 'animate' ? done([{ kind: 'b213B-fly', bind: 'rollB213B', become: a.effects[0] }]) : null;
  }

  // --- Contact Other Plane (the d20 table)
  if (s === 'roll a d20.\u00a61-9\u00a6draw two cards.\u00a610-19\u00a6scry 2, then draw two cards.\u00a620-20\u00a6scry 3, then draw three cards')
    return done([{ kind: 'b213B-contact', bind: 'scryB213B' }]);

  // --- Netherese Puzzle-Ward
  if (s === 'roll a d4. scry x, where x is the result') return done([{ kind: 'b213B-focus', bind: 'scryB213B' }]);

  // --- Danse Macabre
  if (s === 'each player sacrifices a nontoken creature of their choice. roll a d20 and add the toughness of the creature you sacrificed this way.\n1\u201414 | return a creature card put into a graveyard this way to the battlefield under your control.\n15+ | return up to two creature cards put into graveyards this way to the battlefield under your control')
    return done([{ kind: 'b213B-danse', bind: 'danseB213B' }]);

  return null;
}

// ---- lands that entered this turn, by controller (effects-b114.js tallyB114 calls this for every event) ----
export function tallyB213B(game, event) {
  if (event?.type !== 'enters-battlefield' || !event.controllerId || !/\bLand\b/.test(String(event.typeLine || ''))) return;
  const turn = game.turnNumber;
  if (game.landsB213B?.turn !== turn) game.landsB213B = { turn, by: {} };
  game.landsB213B.by[event.controllerId] = Number(game.landsB213B.by[event.controllerId] || 0) + 1;
}
const landsEntered = (game, id) => (game.landsB213B?.turn === game.turnNumber ? Number(game.landsB213B.by[id] || 0) : 0);

/** The mana a b213B "unless its controller pays" asks for (ops.js). */
export function costB213B(game, unless, bindings, controllerId) {
  if (unless.b213Bdragon) return bindings.revealedDragonB198B || bindings.dragonB206B ? unless.b213Bdragon : unless.cost;
  const surveilled = bindings[unless.b213Bgraveyard]?.graveyard?.length || 0;
  return `{${(playerOf(game, controllerId)?.deck.graveyard || []).length + surveilled}}`;
}

// ---- choices made as it resolves (ops.js) ----
const isCreature = (game, c) => isType(definitionFor(game, c), 'Creature');
const creaturesOf = (game, id) => permanentsOf(game, id).filter(c => isCreature(game, c));
const powerOf = (game, c) => Math.max(0, Number(effectivePower(c, definitionFor(game, c), game)) || 0);
const untappedWolves = (game, id) => creaturesOf(game, id).filter(c => { const d = definitionFor(game, c); return !c.tapped && (/\bWolf\b/.test(String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '') || /(?:^|\n)\s*Changeling\b/.test(String(d?.oracleText || ''))); });
const isAura = (game, c) => /\bAura\b/.test(definitionFor(game, c)?.typeLine || '');
const landsOf = (game, id) => (game.players || []).flatMap(p => p.deck.battlefield || []).filter(c => {
  const h = onField(game, c.instanceId);
  return h && ctrlOf(h) === id && !c.phasedOut && isType(definitionFor(game, c), 'Land');
});
const permanentsOf = (game, id) => (game.players || []).flatMap(p => p.deck.battlefield || []).filter(c => { const h = onField(game, c.instanceId); return h && ctrlOf(h) === id && !c.phasedOut; });
/** Aurora Awakener: the cards revealed (up to the Xth permanent card) and the permanent cards among them. */
function revealB213B(game, you) {
  const colors = new Set(permanentsOf(game, you.playerId).flatMap(c => definitionFor(game, c)?.colors || []));
  const shown = [], found = [];
  for (const card of you.deck.remainingLibrary || []) {
    if (found.length >= colors.size) break;
    shown.push(card);
    if (isPermanentCard(definitionFor(game, card))) found.push(card);
  }
  return { x: colors.size, shown, found };
}
// The dice are not Math.random: the choices replay this step, so the rolls are taken from the stack object's own id.
function rollB213B(game, top, salt, sides = 10) {
  const s = `${salt}|${top.id || ''}|${top.card?.instanceId || ''}|${game.turnNumber}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return 1 + ((h >>> 0) % sides);
}

export function gatherB213B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b213B-'))) {
    const source = top.name || top.sourceName || 'Card', me = you.playerId;
    const opt = (c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: sub || d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b213B:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt, options, ...extra }));

    if (e.kind === 'b213B-conundrum') {
      const who = playerOf(game, bindings.eventPlayer);
      if (!who || landsEntered(game, who.playerId) < 2) { bindings[e.bind] = null; continue; }
      const rows = landsOf(game, who.playerId).map(c => opt(c));
      bindings[e.bind] = rows.length > 1 ? choose('land', who, `${who.displayName}: return a land you control to its owner's hand.`, rows) : rows[0]?.id || null;
    } else if (e.kind === 'b213B-awaken') {
      const { shown, found } = revealB213B(game, you);
      const rows = found.map(c => opt(c, 'Revealed'));
      bindings[e.bind] = rows.length ? ask('b213B:awaken', () => ({ playerId: me, cancellable: false, kind: 'choose-many', source, title: source, prompt: `Revealed: ${shown.map(c => nameOf(game, c)).join(', ')}. Put any number of the permanent cards onto the battlefield.`, options: rows, min: 0, max: rows.length })) : [];
    } else if (e.kind === 'b213B-rejoin') {
      // The three cards about to be milled are among the choices.
      const mine = [...(you.deck.graveyard || []), ...(you.deck.remainingLibrary || []).slice(0, 3)].filter(c => isType(definitionFor(game, c), 'Creature'));
      const picks = [];
      for (const p of inOrder(game, me)) {
        const rows = mine.filter(c => !picks.includes(c.instanceId)).map(c => opt(c, `${you.displayName}'s graveyard`));
        if (!rows.length) break;
        picks.push(rows.length > 1 ? choose(`rejoin:${p.playerId}`, p, `${p.displayName}: choose a creature card in ${you.displayName}'s graveyard. It returns under their control.`, rows) : rows[0].id);
      }
      bindings[e.bind] = picks;
    } else if (e.kind === 'b213B-endeavor') {
      const a = rollB213B(game, top, 'a'), b = rollB213B(game, top, 'b');
      const first = a === b || choose('roll', you, `You rolled ${a} and ${b}. Choose the number of +1/+1 counters; each opponent loses the other result.`,
        [{ id: 'a', label: `${a} counters, ${b} life` }, { id: 'b', label: `${b} counters, ${a} life` }]) === 'a';
      const rows = (you.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature')).map(c => opt(c, 'Your graveyard'));
      const card = rows.length > 1 ? choose('return', you, 'Return a creature card from your graveyard to the battlefield.', rows) : rows[0]?.id || null;
      bindings[e.bind] = { rolls: [a, b], counters: first ? a : b, drain: first ? b : a, card };
    } else if (e.kind === 'b213B-plot') {
      const rows = (you.deck.hand || []).filter(c => { const d = definitionFor(game, c); return !isType(d, 'Land') && mvOf(d) <= 3; }).map(c => opt(c, 'Your hand'));
      bindings[e.bind] = rows.length ? choose('plot', you, 'You may exile a nonland card with mana value 3 or less from your hand. It becomes plotted.', rows, { private: true, allowNone: true, noneLabel: 'None' }) : null;
    } else if (e.kind === 'b213B-waste') {
      const picks = {};
      const defender = playerOf(game, bindings.defendingPlayer);
      for (const p of [you, defender].filter(q => q && !q.eliminated)) {
        const rows = [...(p.deck.hand || []).map(c => opt(c, `Discard: ${definitionFor(game, c)?.typeLine || ''}`)), ...permanentsOf(game, p.playerId).map(c => opt(c, `Sacrifice: ${definitionFor(game, c)?.typeLine || ''}`))];
        picks[p.playerId] = rows.length > 1 ? choose(`waste:${p.playerId}`, p, `${p.displayName}: discard a card or sacrifice a permanent.`, rows, { private: true }) : rows[0]?.id || null;
      }
      bindings[e.bind] = picks;
    } else if (e.kind === 'b213B-council') {
      const players = inOrder(game, me, true), votes = {};
      for (const p of players) votes[p.playerId] = choose(`vote:${p.playerId}`, p, `${p.displayName}: secretly vote for a player.`, players.map(q => ({ id: q.playerId, label: q.displayName })), { private: true });
      const puts = {};
      for (const p of players.filter(q => !Object.values(votes).includes(q.playerId))) {
        const rows = (p.deck.hand || []).filter(c => isPermanentCard(definitionFor(game, c)) && !isAura(game, c)).map(c => opt(c, 'Your hand'));
        puts[p.playerId] = rows.length ? choose(`put:${p.playerId}`, p, `${p.displayName}: you received no votes. You may put a permanent card from your hand onto the battlefield.`, rows, { private: true, allowNone: true, noneLabel: 'None' }) : null;
      }
      bindings[e.bind] = { votes, puts };
    } else if (e.kind === 'b213B-trap') {
      const players = inOrder(game, me, true), votes = {};
      const rows = players.filter(p => p.playerId !== me).flatMap(p => creaturesOf(game, p.playerId).map(c => opt(c, p.displayName)));
      if (rows.length) for (const p of players) votes[p.playerId] = choose(`vote:${p.playerId}`, p, `${p.displayName}: secretly vote for a creature ${you.displayName} doesn't control.`, rows, { private: true });
      bindings[e.bind] = votes;
    } else if (e.kind === 'b213B-hunt') {
      const target = onField(game, bindings[e.bind]);
      const wolves = untappedWolves(game, me);
      const split = {};
      if (target && wolves.length) {
        const who = playerOf(game, ctrlOf(target));
        let left = powerOf(game, target.card);
        for (const [i, w] of wolves.entries()) {
          if (i === wolves.length - 1) { split[w.instanceId] = left; break; }
          const n = left ? Number(ask(`b213B:split:${w.instanceId}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'number', source, title: source, prompt: `${who.displayName}: ${nameOf(game, target.card)} has ${left} damage left to divide. How much to ${nameOf(game, w)} (${i + 1} of ${wolves.length})?`, min: 0, max: left }))) || 0 : 0;
          split[w.instanceId] = Math.max(0, Math.min(left, n)); left -= split[w.instanceId];
        }
      }
      bindings[e.split] = split;
    } else if (e.kind === 'b213B-gateway') {
      // The card about to be drawn can be the one exiled.
      const coming = (you.deck.remainingLibrary || []).slice(0, 1);
      const rows = [...(you.deck.hand || []), ...coming].map(c => opt(c, coming.includes(c) ? 'You draw this' : 'Your hand'));
      bindings[e.bind] = rows.length > 1 ? choose('gateway', you, 'Exile a card from your hand.', rows, { private: true }) : rows[0]?.id || null;
    } else if (e.kind === 'b213B-fly') {
      const n = rollB213B(game, top, 'fly', 6);
      const yes = ask('b213B:fly', () => ({ playerId: me, cancellable: false, kind: 'confirm', source, title: source, prompt: `You rolled ${n}. Have ${source} become a ${n}/${n} Insect artifact creature with flying until end of turn?`, yesLabel: 'Yes', noLabel: 'No' }));
      bindings[e.bind] = { roll: n, yes: !!yes };
    } else if (e.kind === 'b213B-contact' || e.kind === 'b213B-focus') {
      const sides = e.kind === 'b213B-contact' ? 20 : 4, n = rollB213B(game, top, 'scry', sides);
      const amount = e.kind === 'b213B-focus' ? n : n === 20 ? 3 : n >= 10 ? 2 : 0;
      const cards = (you.deck.remainingLibrary || []).slice(0, amount);
      const answer = cards.length ? ask('b213B:scry', () => ({ playerId: me, cancellable: false, kind: 'arrange', private: true, source, title: `${source} \u2014 Scry ${amount}`, prompt: `You rolled ${n}. Look at the top ${amount === 1 ? 'card' : `${amount} cards`} of your library. Keep cards on top in the order shown, or send them to the bottom.`, cards: cards.map(c => opt(c, 'Top of library')), otherLabel: 'Bottom of library' })) : null;
      bindings[e.bind] = { roll: n, amount, top: answer?.top || [], bottom: answer?.other || [] };
    } else if (e.kind === 'b213B-danse') {
      const gone = [];
      for (const p of inOrder(game, me, true)) {
        const rows = creaturesOf(game, p.playerId).filter(c => !c.token).map(c => opt(c));
        const id = rows.length > 1 ? choose(`sac:${p.playerId}`, p, `${p.displayName}: sacrifice a nontoken creature.`, rows) : rows[0]?.id || null;
        if (id) gone.push({ pid: p.playerId, id });
      }
      const mine = gone.find(g => g.pid === me), card = mine && onField(game, mine.id)?.card;
      const tough = card ? Math.max(0, Number(effectiveToughness(card, definitionFor(game, card), game)) || 0) : 0;
      const roll = rollB213B(game, top, 'danse', 20), total = roll + tough, count = total >= 15 ? 2 : 1;
      let rows = gone.map(g => opt(onField(game, g.id).card, 'Sacrificed this way'));
      const picks = [];
      for (let i = 0; i < count && rows.length; i++) {
        const extra = i === 0 ? {} : { allowNone: true, noneLabel: 'None' };
        const id = rows.length > 1 || i > 0 ? choose(`return:${i}`, you, `You rolled ${roll} + ${tough} = ${total}. Return ${count === 2 ? 'up to two creature cards' : 'a creature card'} to the battlefield under your control.`, rows, extra) : rows[0].id;
        if (!id || !rows.some(r => r.id === id)) break;
        picks.push(id); rows = rows.filter(r => r.id !== id);
      }
      bindings[e.bind] = { roll, sacrifices: gone, picks };
    }
  }
}

// ---- effects ----
/** Applies a b213B-* effect. `run(effects, extraBindings, controllerId)` applies further effects; `emitFx` emits events. */
export function applyB213B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const me = playerOf(game, controllerId), opts = { onEvent: emitFx };
  const inZone = (id, zone) => { const h = id && locateCardInGame(game, id); return h && h.zone === zone ? h : null; };
  const k = effect.kind;

  if (k === 'b213B-curiosity') { run(bindings.blightedB207B ? effect.paid : effect.plain); return; }

  if (k === 'b213B-conundrum') {
    const who = playerOf(game, bindings.eventPlayer);
    if (!who || landsEntered(game, who.playerId) < 2) { notes.push('That player had no other land enter this turn.'); return; }
    const lands = landsOf(game, who.playerId), land = lands.find(c => c.instanceId === bindings[effect.bind]) || lands[0];
    if (!land) return;
    const n = nameOf(game, land);
    moveCard(game, land.instanceId, 'hand', opts);
    notes.push(`${who.displayName} returns ${n} to its owner's hand.`);
    return;
  }

  if (k === 'b213B-awaken') {
    const { x, shown } = revealB213B(game, me);
    notes.push(shown.length ? `${me.displayName} reveals ${shown.map(c => nameOf(game, c)).join(', ')}.` : `${me.displayName} reveals no cards (X is ${x}).`);
    const picked = new Set(bindings[effect.bind] || []), rest = [];
    const going = shown.filter(c => picked.has(c.instanceId) && isPermanentCard(definitionFor(game, c)));
    for (const card of shown) if (!going.includes(card)) rest.push(card.instanceId);
    for (const card of going) { const n = nameOf(game, card); moveCard(game, card.instanceId, 'battlefield', { controllerId, ...opts }); notes.push(`${n} enters the battlefield.`); }
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    for (const id of rest) moveCard(game, id, 'library', { position: 'bottom', ...opts });
    return;
  }

  if (k === 'b213B-rejoin') {
    // only creature cards that are in your graveyard now (a milled card may have gone elsewhere)
    for (const id of bindings[effect.bind] || []) {
      const h = inZone(id, 'graveyard');
      if (!h || !me.deck.graveyard.some(c => c.instanceId === id)) continue;
      const n = nameOf(game, h.card);
      moveCard(game, id, 'battlefield', { controllerId, ...opts });
      notes.push(`${n} returns to the battlefield under your control.`);
    }
    return;
  }

  if (k === 'b213B-endeavor') {
    const pick = bindings[effect.bind];
    if (!pick) return;
    for (const r of pick.rolls) emitFx({ type: 'die-rolled', playerId: controllerId, controllerId, result: r, amount: r, sides: 10 });
    notes.push(`${me.displayName} rolls ${pick.rolls.join(' and ')}.`);
    if (pick.card && me.deck.graveyard.some(c => c.instanceId === pick.card)) {
      const n = nameOf(game, locateCardInGame(game, pick.card).card);
      moveCard(game, pick.card, 'battlefield', { controllerId, ...opts });
      if (onField(game, pick.card)) run([{ kind: 'counter', bind: 'backB213B', counter: '+1/+1', amount: pick.counters }], { backB213B: pick.card });
      notes.push(`${n} returns with ${pick.counters} +1/+1 counter${pick.counters === 1 ? '' : 's'}.`);
    }
    run([{ kind: 'life', scope: 'each-opponent', amount: pick.drain, deltaSign: -1 }, { kind: 'life', scope: 'you', amount: pick.drain, deltaSign: 1 }]);
    return;
  }

  if (k === 'b213B-arm') {
    const host = onField(game, bindings[effect.hostBind]);
    if (!host || !isType(definitionFor(game, host.card), 'Creature') || ctrlOf(host) !== controllerId) { notes.push('No creature to attach to.'); return; }
    let attached = 0;
    for (const id of bindings[effect.equipBind] || []) {
      const h = onField(game, id);
      if (!h || ctrlOf(h) !== controllerId || !/\bEquipment\b/.test(definitionFor(game, h.card)?.typeLine || '') || h.card.attachedTo === host.card.instanceId || id === host.card.instanceId) continue;
      attach(game, id, host.card.instanceId);
      if (onField(game, id)?.card.attachedTo !== host.card.instanceId) continue;
      attached++;
      emitFx({ type: 'attached', sourceId: id, targetId: host.card.instanceId, controllerId });
      notes.push(`${nameOf(game, h.card)} is attached to ${nameOf(game, host.card)}.`);
    }
    const hit = bindings[effect.hitBind];
    if (attached && hit && onField(game, hit)) run([{ kind: 'damage-from-selected-creature', sourceBind: 'hostB213B', targetBind: 'hitB213B', amount: { kind: 'source-power' } }], { hostB213B: host.card.instanceId, hitB213B: hit });
    return;
  }

  if (k === 'b213B-plot') {
    const id = bindings[effect.bind];
    if (!id || !me.deck.hand.some(c => c.instanceId === id)) return;
    const n = nameOf(game, locateCardInGame(game, id).card);
    moveCard(game, id, 'exile', opts);
    const h = inZone(id, 'exile');
    if (!h) return;
    h.card.plotted = true; h.card.plottedTurn = game.turnNumber;
    emitFx({ type: 'plotted', sourceId: id, controllerId: h.player.playerId, playerId: h.player.playerId });
    notes.push(`${n} is exiled and becomes plotted.`);
    return;
  }

  if (k === 'b213B-waste') {
    const picks = bindings[effect.bind] || {};
    // both choices are made first, then the cards move
    let lands = 0;
    for (const [pid, id] of Object.entries(picks)) {
      const p = playerOf(game, pid), inHand = p?.deck.hand.some(c => c.instanceId === id), fielded = onField(game, id);
      if (!id || !p || (!inHand && !(fielded && ctrlOf(fielded) === pid))) continue;
      const card = locateCardInGame(game, id).card, n = nameOf(game, card), land = !card.token && isType(definitionFor(game, card), 'Land');
      moveCard(game, id, 'graveyard', { moveReason: inHand ? 'discard' : 'sacrifice', ...opts });
      notes.push(`${p.displayName} ${inHand ? 'discards' : 'sacrifices'} ${n}.`);
      if (land && inZone(id, 'graveyard')) lands++;
    }
    if (lands) run([{ kind: 'draw', scope: 'you', amount: lands }]);
    return;
  }

  const draw = (pid, n) => run([{ kind: 'draw', scope: 'you', amount: n }], undefined, pid);
  const nameIt = id => nameOf(game, locateCardInGame(game, id).card);

  if (k === 'b213B-council') {
    const { votes = {}, puts = {} } = bindings[effect.bind] || {};
    const label = id => playerOf(game, id)?.displayName || 'a player';
    for (const [voter, who] of Object.entries(votes)) notes.push(`${label(voter)} votes for ${label(who)}.`);
    for (const p of inOrder(game, controllerId, true)) { const n = Object.values(votes).filter(v => v === p.playerId).length; if (n) draw(p.playerId, n); }
    for (const [pid, id] of Object.entries(puts)) {
      if (!id || !playerOf(game, pid)?.deck.hand.some(c => c.instanceId === id)) continue;
      const n = nameIt(id);
      moveCard(game, id, 'battlefield', { controllerId: pid, ...opts });
      notes.push(`${label(pid)} puts ${n} onto the battlefield.`);
    }
    return;
  }

  if (k === 'b213B-trap') {
    const count = {};
    for (const id of Object.values(bindings[effect.bind] || {})) if (id) count[id] = (count[id] || 0) + 1;
    for (const [id, n] of Object.entries(count)) {
      const h = onField(game, id);
      if (!h || ctrlOf(h) === controllerId) continue;
      run([{ kind: 'counter', bind: 'votedB213B', counter: 'stun', amount: n }, { kind: 'tap', bind: 'votedB213B' }], { votedB213B: id });
    }
    return;
  }

  if (k === 'b213B-hunt') {
    // "Tap all untapped Wolf creatures you control" happens whether or not the target is still there (the target is the only one,
    // so with an illegal target the whole ability does nothing).
    const target = bindings[effect.bind];
    if (!onField(game, target)) { notes.push('The target is gone.'); return; }
    const wolves = untappedWolves(game, controllerId).map(c => c.instanceId);
    if (!wolves.length) { notes.push('No untapped Wolves.'); return; }
    run(wolves.map((id, i) => ({ kind: 'tap', bind: `wolf${i}B213B` })), Object.fromEntries(wolves.map((id, i) => [`wolf${i}B213B`, id])));
    // A creature dies as soon as it has lethal damage here, but both halves happen: the damage keeps its source (last known).
    const powers = wolves.map(id => { const w = onField(game, id); return w ? powerOf(game, w.card) : 0; });
    wolves.forEach((id, i) => { if (powers[i] && onField(game, target)) run([{ kind: 'damage', amount: powers[i], bind: 'toB213B' }], { sourceId: id, toB213B: target }); });
    const split = bindings[effect.split] || {};
    for (const id of wolves) if (split[id] > 0 && onField(game, id)) run([{ kind: 'damage', amount: split[id], bind: 'toB213B' }], { sourceId: target, toB213B: id });
    return;
  }

  if (k === 'b213B-gateway') {
    const id = bindings[effect.bind];
    if (id && me.deck.hand.some(c => c.instanceId === id)) { const n = nameIt(id); moveCard(game, id, 'exile', opts); notes.push(`${n} is exiled.`); }
    const values = new Set(exiledWith(game, bindings.sourceId).map(c => mvOf(definitionFor(game, c))));
    if (values.size >= 5) run([{ kind: 'life', scope: 'you', amount: 5, deltaSign: 1 }, { kind: 'untap', bind: 'sourceId' }, { kind: 'transform', bind: 'sourceId' }]);
    return;
  }

  if (k === 'b213B-fly') {
    const pick = bindings[effect.bind];
    if (!pick) return;
    emitFx({ type: 'die-rolled', playerId: controllerId, controllerId, result: pick.roll, amount: pick.roll, sides: 6 });
    notes.push(`${me.displayName} rolls ${pick.roll}.`);
    if (pick.yes && onField(game, bindings.sourceId)) run([{ ...effect.become, power: String(pick.roll), toughness: String(pick.roll) }]);
    return;
  }

  if (k === 'b213B-contact' || k === 'b213B-focus') {
    const pick = bindings[effect.bind];
    if (!pick) return;
    const sides = k === 'b213B-contact' ? 20 : 4;
    emitFx({ type: 'die-rolled', playerId: controllerId, controllerId, result: pick.roll, amount: pick.roll, sides });
    notes.push(`${me.displayName} rolls ${pick.roll}.`);
    if (pick.amount) run([{ kind: 'scry', scope: 'you', amount: pick.amount, bind: 'lookB213B' }], { lookB213B: { top: pick.top, bottom: pick.bottom } });
    if (k === 'b213B-contact') draw(controllerId, pick.roll === 20 ? 3 : 2);
    return;
  }

  if (k === 'b213B-danse') {
    const pick = bindings[effect.bind];
    if (!pick) return;
    const went = [];
    for (const g of pick.sacrifices) {
      const h = onField(game, g.id);
      if (!h || ctrlOf(h) !== g.pid) continue;
      const n = nameOf(game, h.card);
      moveCard(game, g.id, 'graveyard', { moveReason: 'sacrifice', ...opts });
      notes.push(`${playerOf(game, g.pid).displayName} sacrifices ${n}.`);
      if (inZone(g.id, 'graveyard')) went.push(g.id);
    }
    emitFx({ type: 'die-rolled', playerId: controllerId, controllerId, result: pick.roll, amount: pick.roll, sides: 20 });
    for (const id of pick.picks) {
      if (!went.includes(id) || !inZone(id, 'graveyard')) continue;
      const n = nameIt(id);
      moveCard(game, id, 'battlefield', { controllerId, ...opts });
      notes.push(`${n} returns to the battlefield under your control.`);
    }
    return;
  }
}

/** triggers.js: "Whenever you roll a die's highest natural result" (Netherese Puzzle-Ward). */
export const highestRollB213B = (event, controllerId) => event?.type === 'die-rolled' && event.playerId === controllerId && Number(event.sides) > 0 && Number(event.result) === Number(event.sides);
