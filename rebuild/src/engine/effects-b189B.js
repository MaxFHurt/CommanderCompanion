// Card rules batch 79 (agent B): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - Processors (Wasteland Strangler, Ulamog's Reclaimer, Mind Raker), name searches (Eradicate, Lost Legacy, Ancient Vendetta,
//    Invasive Surgery), choices made as the spell resolves (Grave Consequences, Noxious Vapors, Stronghold Gambit, Animal
//    Magnetism, Bamboozle, Descent into Madness, Crypt Lurker, The Promise of Kahless, Ajani's Aid, Agency Outfitter).
//  - Sanity Grinding, Juxtapose, Powder Keg, Hellhole Flailer, Mannichi, Amplifire, Moonring Mirror, Wolf of Devil's Breach,
//    Seizures, Nature's Wrath, Sandstalker Moloch, Historian's Wisdom, Infectious Rage, Reins of the
//    Vinesteed, Zealot il-Vec.
import { definitionFor, locateCardInGame, moveCard, exiledWith, changeControl } from './effects.js';
import { counterCount } from './replacements.js';
import { protectedFrom } from '../game/requirements.js';
import { effectivePower, effectiveToughness } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subsOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const hasSub = (d, t) => subsOf(d).toLowerCase().split(/\s+/).includes(String(t).toLowerCase()) || /(?:^|\n)Changeling\b/.test(String(d?.oracleText || ''));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
/** Living players in turn order, starting with `first`. */
const inOrder = (game, first) => { const all = game.players || [], i = Math.max(0, all.findIndex(p => p.playerId === first)); return [...all.slice(i), ...all.slice(0, i)].filter(p => !p.eliminated); };
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const manaCostOf = d => String(d?.manaCost || (d?.cardFaces || []).map(f => f.manaCost || f.mana_cost || '').join('') || '');
const COLORS = ['W', 'U', 'B', 'R', 'G'];
const COLOR_WORD = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
/** Does a card have this name (either half of a split card, the front of a double-faced card)? */
const hasName = (d, name) => { const n = String(name || '').trim().toLowerCase(), full = String(d?.name || '').toLowerCase(); return !!n && (full === n || full.split(' // ').includes(n)); };

/** parseCondition additions (the answer is checked when the ability would be put on the stack, too: iv). */
export function parseConditionB189B(t) {
  if (/^an opponent cast a blue and\/or black spell this turn$/i.test(t)) return { test: 'b189B-opp-cast-ub', iv: true };
  if (/^enchanted permanent is a creature with the greatest power among creatures on the battlefield$/i.test(t)) return { test: 'b189B-host-greatest', iv: true };
  return null;
}
export function conditionHoldsB189B(game, controllerId, effect, bindings) {
  if (!String(effect.test || '').startsWith('b189B-')) return undefined;
  if (effect.test === 'b189B-opp-cast-ub') return (game.players || []).some(p => p.playerId !== controllerId && (p.counters?.castThisTurn || []).some(x => (x.colors || []).some(c => c === 'U' || c === 'B')));
  if (effect.test === 'b189B-host-greatest') {
    const src = locateCardInGame(game, bindings.sourceId);
    const hostId = src?.zone === 'battlefield' ? src.card.attachedTo : bindings.eventLast?.attachedTo;
    const host = hostId ? locateCardInGame(game, hostId) : null;
    if (!host || host.zone !== 'battlefield') return false;
    const creatures = (game.players || []).flatMap(p => p.deck.battlefield || []).filter(x => !x.phasedOut && isType(definitionFor(game, x), 'Creature'));
    const power = x => Number(effectivePower(x, definitionFor(game, x), game) || 0);
    return creatures.includes(host.card) && creatures.every(x => power(x) <= power(host.card));
  }
  return false;
}

/** combat.js: Historian's Wisdom, "As long as enchanted permanent is a creature, it gets +2/+1." (the attachment reader skips the conditional line, so it was never applied). */
export function hostCreatureBonusB189B(game, card) {
  let power = 0, toughness = 0;
  for (const p of game.players || []) for (const a of p.deck?.battlefield || []) {
    if (a.attachedTo !== card.instanceId || a.phasedOut) continue;
    const m = String(definitionFor(game, a)?.oracleText || '').match(/(?:^|\n)As long as enchanted permanent is a creature, it gets \+(\d+)\/\+(\d+)\./);
    if (m && isType(definitionFor(game, card), 'Creature')) { power += Number(m[1]); toughness += Number(m[2]); }
  }
  return { power, toughness };
}

/** Nature's Wrath: "Whenever a player puts an Island or blue permanent onto the battlefield". */
export function triggerMatchB189B(game, t, event) {
  const m = t.match(/^Whenever a player puts an? (Island|Swamp) or (blue|black) permanent onto the battlefield$/i);
  if (!m) return undefined;
  if (event.type !== 'enters-battlefield') return false;
  const hit = locateCardInGame(game, event.sourceId), d = hit ? definitionFor(game, hit.card) : game.cardDefinitions?.[event.definitionId];
  return !!d && (hasSub(d, m[1]) || (d.colors || []).includes(m[2].toLowerCase() === 'blue' ? 'U' : 'B'));
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB189B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const ask = (bind, mode, extra = {}) => ({ kind: 'b189B-ask', bind, mode, ...extra });
  const asked = (kind, mode, reqs = [], extra = {}) => done([{ kind, bind: `${mode}B189B`, ...extra }], [...reqs, ask(`${mode}B189B`, mode, extra)]);
  const playerReq = (scope = 'player') => ({ kind: 'player', bind: 'playerB189B', scope, label: scope === 'opponent' ? 'Target opponent' : 'Target player' });

  // --- Processors: the exiled card is picked as it resolves; "If you do" only when one was put into a graveyard.
  if ((m = s.match(/^(?:you may )?put a card an opponent owns from exile into that player's graveyard\. if you do, (target creature gets -3\/-3 until end of turn|return target instant or sorcery card from your graveyard to your hand|each opponent discards a card)$/i))) {
    const body = m[1].toLowerCase();
    if (body === 'each opponent discards a card') return asked('b189B-process', 'process', [], { discard: true });
    const r = c(`${m[1]}.`);
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || !/^(?:target|graveyard-target)$/.test(r.requirements[0].kind)) return null;
    return done([{ kind: 'b189B-process', bind: 'processB189B', then: r.effects }], [...r.requirements, ask('processB189B', 'process')]);
  }
  // --- Grave Consequences
  if (/^each player may exile any number of cards from their graveyard\. then each player loses 1 life for each card in their graveyard\. draw a card$/i.test(s))
    return done([{ kind: 'b189B-grave-consequences', bind: 'graveB189B' }, { kind: 'draw', scope: 'you', amount: 1 }], [ask('graveB189B', 'grave')]);
  // --- Noxious Vapors
  if (/^each player reveals their hand, chooses one card of each color from it, then discards all other nonland cards$/i.test(s)) return asked('b189B-vapors', 'vapors');
  // --- Stronghold Gambit
  if (/^each player chooses a card in their hand\. then each player reveals their chosen card\. the owner of each creature card revealed this way with the lowest mana value puts it onto the battlefield$/i.test(s)) return asked('b189B-gambit', 'gambit');
  // --- Animal Magnetism
  if (/^reveal the top five cards of your library\. an opponent chooses a creature card from among them\. put that card onto the battlefield and the rest into your graveyard$/i.test(s)) return asked('b189B-magnetism', 'magnetism');
  // --- Bamboozle
  if (/^target player reveals the top four cards of their library\. you choose two of those cards and put them into that player's graveyard\. put the rest on top of their library in any order$/i.test(s))
    return asked('b189B-bamboozle', 'bamboozle', [playerReq()], { playerBind: 'playerB189B' });
  // --- Sanity Grinding
  if (/^(?:chroma \u2014 )?reveal the top ten cards of your library\. for each blue mana symbol in the mana costs of the revealed cards, target opponent mills a card\. then put the cards you revealed this way on the bottom of your library in any order$/i.test(s))
    return done([{ kind: 'b189B-grinding', playerBind: 'playerB189B' }], [playerReq('opponent')]);
  // --- Descent into Madness
  if (/^put a despair counter on this enchantment, then each player exiles x permanents they control and\/or cards from their hand, where x is the number of despair counters on this enchantment$/i.test(s)) {
    const a = c('Put a despair counter on this enchantment.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'counter' ? done([a.effects[0], { kind: 'b189B-madness', bind: 'madnessB189B' }], [ask('madnessB189B', 'madness')]) : null;
  }
  // --- Juxtapose
  if (/^you and target player exchange control of the creature you each control with the greatest mana value\. then exchange control of artifacts the same way\. if two or more permanents a player controls are tied for greatest, their controller chooses one of them$/i.test(s))
    return asked('b189B-juxtapose', 'juxtapose', [playerReq()], { playerBind: 'playerB189B' });
  // --- Eradicate
  if ((m = s.match(/^exile target nonblack creature\. search its controller's graveyard, hand, and library for all cards with the same name as that creature and exile them\. then that player shuffles$/i))) {
    const r = c('Exile target nonblack creature.');
    return ok(r) && r.effects.length === 1 && r.requirements.length === 1
      ? done([{ kind: 'b189B-note-name', bind: r.requirements[0].bind }, r.effects[0], { kind: 'b189B-eradicate' }], r.requirements) : null;
  }
  // --- Lost Legacy / Ancient Vendetta
  if (/^choose a nonartifact, nonland card name\. search target player's graveyard, hand, and library for any number of cards with that name and exile them\. that player shuffles, then draws a card for each card exiled from their hand this way$/i.test(s))
    return asked('b189B-name-purge', 'purge', [playerReq()], { playerBind: 'playerB189B', nonland: true, redraw: true });
  if (/^choose a card name\. search target opponent's graveyard, hand, and library for up to four cards with that name and exile them\. then that player shuffles$/i.test(s))
    return asked('b189B-name-purge', 'purge', [playerReq('opponent')], { playerBind: 'playerB189B', max: 4 });
  if (/^choose an artifact card name\. search target opponent's graveyard, hand, and library for any number of cards with the chosen name and exile them\. then that player shuffles$/i.test(s))   // b209C: Dispossess
    return asked('b189B-name-purge', 'purge', [playerReq('opponent')], { playerBind: 'playerB189B', artifactOnly: true });
  // --- Invasive Surgery
  if (/^counter target sorcery spell\. delirium \u2014 if there are four or more card types among cards in your graveyard, search the graveyard, hand, and library of that spell's controller for any number of cards with the same name as that spell, exile those cards, then that player shuffles$/i.test(s)) {
    const r = c('Counter target sorcery spell.');
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'counter-spell' && r.requirements.length === 1
      ? done([r.effects[0], { kind: 'b189B-surgery', bind: 'surgeryB189B' }], [...r.requirements, ask('surgeryB189B', 'surgery', { stackBind: r.requirements[0].bind })]) : null;
  }
  // --- Powder Keg (the fuse counters are read as the cost is paid: ops.js sets X)
  if (/^destroy each artifact and creature with mana value equal to the number of fuse counters on this artifact$/i.test(s)) return done([{ kind: 'b189B-keg' }]);
  // --- Hellhole Flailer
  if (/^it deals damage equal to its power to target player or planeswalker$/i.test(s) && /^Hellhole Flailer$/.test(sourceName)) {
    const r = c('This creature deals damage equal to its power to target player or planeswalker.');
    return ok(r) ? r : null;
  }
  // --- Mannichi, the Fevered Dream
  if (/^switch each creature's power and toughness until end of turn$/i.test(s)) return done([{ kind: 'b189B-switch-all' }]);
  // --- Amplifire
  if (/^reveal cards from the top of your library until you reveal a creature card\. until your next turn, this creature's base power becomes twice that card's power and its base toughness becomes twice that card's toughness\. put the revealed cards on the bottom of your library in a random order$/i.test(s))
    return done([{ kind: 'b189B-amplifire' }]);
  // --- Moonring Mirror
  if (/^you may exile all cards from your hand face down\. if you do, put all other cards you own exiled with this artifact into your hand$/i.test(s)) return asked('b189B-moonring', 'moonring');
  // --- Crypt Lurker
  if (/^(?:you may )?sacrifice a creature or discard a creature card\. if you do, draw a card$/i.test(s)) return asked('b189B-lurker', 'lurker');
  // --- The Promise of Kahless
  if (/^you may sacrifice a klingon or warrior\. if you do, return all other klingon and warrior creature cards from your graveyard to the battlefield$/i.test(s)) return asked('b189B-kahless', 'kahless');
  // --- Wolf of Devil's Breach: the mana is offered first (only with a card to discard), then the card is picked.
  if (/^(?:you may )?pay \{1\}\{r\} and discard a card\. if you do, this creature deals damage to target creature or planeswalker equal to the discarded card's mana value$/i.test(s)) {
    const r = c('This creature deals 1 damage to target creature or planeswalker.');
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'damage' && r.requirements.length === 1
      ? done([{ kind: 'may-pay', cost: '{1}{R}', lifeCost: 0, skip: 1, b189Bcard: true }, { kind: 'b189B-wolf', bind: 'wolfB189B', damage: r.effects[0] }], r.requirements) : null;
  }
  // --- Seizures
  if (/^this aura deals 3 damage to that creature's controller unless that player pays \{3\}$/i.test(s)) {
    const r = c('This creature deals 3 damage to that player unless they pay {3}.');
    return ok(r) && r.effects.length === 2 && r.effects[0].kind === 'unless-pays' ? r : null;
  }
  // --- Nature's Wrath
  if ((m = s.match(/^that player sacrifices an? (island|swamp) or (blue|black) permanent of their choice$/i)))
    return asked('b189B-wrath', 'wrath', [], { land: m[1].toLowerCase(), color: m[2].toLowerCase() === 'blue' ? 'U' : 'B' });
  // --- Infectious Rage
  if (/^choose a creature at random this aura can enchant\. return this card to the battlefield attached to that creature$/i.test(s)) return done([{ kind: 'b189B-rage' }]);
  // --- Reins of the Vinesteed
  if (/^(?:you may )?return this card from your graveyard to the battlefield attached to a creature that shares a creature type with that creature$/i.test(s)) return asked('b189B-reins', 'reins');
  // --- Zealot il-Vec
  if (/^(?:you may )?have it deal 1 damage to target creature\. if you do, prevent all combat damage this creature would deal this turn$/i.test(s)) {
    const r = c('You may have it deal 1 damage to target creature.'), p = c('Prevent all combat damage that would be dealt by target creature this turn.');
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[0].skip !== 1 || !ok(p) || p.effects[0].kind !== 'prevent-combat') return null;
    return done([{ ...r.effects[0], skip: 2 }, r.effects[1], { ...p.effects[0], bind: 'sourceId' }], r.requirements);
  }
  // --- Ajani's Aid
  if (/^(?:you may )?search your library and\/or graveyard for a card named ajani, valiant protector, reveal it, and put it into your hand\. if you search your library this way, shuffle$/i.test(s))
    return asked('b189B-named', 'named', [], { names: ['Ajani, Valiant Protector'], zones: ['graveyard', 'library'], to: 'hand' });
  if (/^prevent all combat damage a creature of your choice would deal this turn$/i.test(s)) return asked('b189B-mute', 'mute');
  // --- Agency Outfitter
  if (/^(?:you may )?search your graveyard, hand and\/or library for a card named magnifying glass and\/or a card named thinking cap and put them onto the battlefield\. if you search your library this way, shuffle$/i.test(s))
    return asked('b189B-named', 'named', [], { names: ['Magnifying Glass', 'Thinking Cap'], zones: ['graveyard', 'hand', 'library'], to: 'battlefield' });
  return null;
}

/** Choices made as the spell or ability resolves (requirement kind b189B-ask). */
export function gatherB189B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b189B-ask') return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const def = x => definitionFor(game, x);
  const option = (x, q, where) => util.cardOption(game, x, q, where);
  const head = who => ({ ...base, playerId: who.playerId, cancellable: false, title: `${name} \u2014 ${who.displayName}` });
  const one = (k, who, prompt, rows, extra = {}) => {
    const v = ask(`${key}:${k}`, () => ({ ...head(who), kind: 'choose-one', prompt, options: rows, ...extra }));
    return rows.some(o => o.id === v) ? v : null;
  };
  const many = (k, who, prompt, rows, min, max, extra = {}) => (!rows.length || max <= 0 ? [] : [].concat(ask(`${key}:${k}`, () => ({ ...head(who), kind: 'choose-many', prompt, options: rows, min, max, ...extra })) || []).filter(id => rows.some(o => o.id === id)).slice(0, max));
  const exactly = (k, who, prompt, rows, n, extra = {}) => (n >= rows.length ? rows.map(o => o.id) : many(k, who, prompt, rows, n, n, extra));
  const none = { allowNone: true, noneLabel: 'None' };
  const order = inOrder(game, game.activePlayerId);
  const field = p => (p.deck.battlefield || []).filter(x => !x.phasedOut && (x.controllerId || p.playerId) === p.playerId);
  const hand = p => (p.deck.hand || []).filter(x => x.instanceId !== bindings.sourceId);
  const zoneRows = (q, zones, fits) => {
    const label = { graveyard: 'Graveyard', hand: 'Hand', library: 'Library' };
    return zones.flatMap(z => (z === 'library' ? q.deck.remainingLibrary : z === 'hand' ? hand(q) : q.deck.graveyard || []).filter(x => fits(def(x))).map(x => option(x, q, label[z])));
  };
  const seenNames = () => [...new Set((game.players || []).flatMap(p => [...(p.deck.battlefield || []), ...(p.deck.graveyard || []), ...(p.deck.exile || []), ...(p.deck.commandZone || [])]).filter(x => !x.faceDownKind).map(x => def(x)?.name).filter(Boolean))].sort();
  bindings[req.bind] = null;

  if (req.mode === 'process') {
    const rows = (game.players || []).filter(q => q.playerId !== me.playerId).flatMap(q => (q.deck.exile || []).filter(x => (x.ownerId || q.playerId) !== me.playerId).map(x => option(x, q, `${q.displayName}'s card in exile`)));
    const pick = rows.length ? one('process', me, 'You may put a card an opponent owns from exile into that player\u2019s graveyard.', rows, none) : null;
    const discards = [];
    if (pick && req.discard) for (const q of order) if (q.playerId !== me.playerId) discards.push(...exactly(`discard:${q.playerId}`, q, 'Discard a card.', hand(q).map(x => option(x, q, 'Your hand')), Math.min(1, hand(q).length), { private: true }));
    bindings[req.bind] = pick ? { pick, discards } : null;
    return true;
  }
  if (req.mode === 'grave') {
    bindings[req.bind] = order.flatMap(q => many(q.playerId, q, 'You may exile any number of cards from your graveyard. Then you lose 1 life for each card left in it.', (q.deck.graveyard || []).map(x => option(x, q, 'Your graveyard')), 0, (q.deck.graveyard || []).length));
    return true;
  }
  if (req.mode === 'vapors') {
    const discards = [];
    for (const q of order) {
      const cards = hand(q), keep = new Set();
      for (const color of COLORS) {
        const rows = cards.filter(x => (def(x)?.colors || []).includes(color)).map(x => option(x, q, 'Your hand'));
        if (rows.length) for (const id of exactly(`${q.playerId}:${color}`, q, `Choose a ${COLOR_WORD[color]} card to keep.`, rows, 1, { private: true })) keep.add(id);
      }
      discards.push(...cards.filter(x => !isType(def(x), 'Land') && !keep.has(x.instanceId)).map(x => x.instanceId));
    }
    bindings[req.bind] = discards;
    return true;
  }
  if (req.mode === 'gambit') {
    bindings[req.bind] = order.flatMap(q => exactly(q.playerId, q, 'Choose a card in your hand (it is revealed; a creature card with the lowest mana value is put onto the battlefield).', hand(q).map(x => option(x, q, 'Your hand')), Math.min(1, hand(q).length), { private: true }));
    return true;
  }
  if (req.mode === 'magnetism') {
    const top = (me.deck.remainingLibrary || []).slice(0, 5);
    const rows = top.filter(x => isType(def(x), 'Creature')).map(x => option(x, me, 'Revealed'));
    let pick = null;
    if (rows.length) {
      const opps = order.filter(q => q.playerId !== me.playerId);
      const who = opps.length > 1 ? playerOf(game, one('who', me, 'Which opponent chooses the creature card?', opps.map(q => ({ id: q.playerId, label: q.displayName })))) || opps[0] : opps[0];
      if (who) pick = exactly('pick', who, `${me.displayName} revealed ${top.map(x => def(x)?.name).join(', ')}. Choose a creature card to put onto the battlefield.`, rows, 1)[0] || null;
    }
    bindings[req.bind] = { seen: top.map(x => x.instanceId), pick };
    return true;
  }
  if (req.mode === 'bamboozle') {
    const q = playerOf(game, bindings[req.playerBind]);
    if (!q) return true;
    const top = (q.deck.remainingLibrary || []).slice(0, 4), rows = top.map(x => option(x, q, 'Revealed'));
    const gy = exactly('gy', me, `Choose two cards to put into ${q.displayName}'s graveyard.`, rows, Math.min(2, rows.length));
    const rest = rows.filter(o => !gy.includes(o.id));
    const first = rest.length > 1 ? one('first', me, 'Which card goes on top?', rest) || rest[0].id : rest[0]?.id || null;
    bindings[req.bind] = { gy, first };
    return true;
  }
  if (req.mode === 'madness') {
    const src = locateCardInGame(game, bindings.sourceId);
    // The counter is put on first: the number there will be once it is (Doubling Season and the like included).
    const x = src?.zone === 'battlefield' ? Number(src.card.counters?.despair || 0) + counterCount(game, me.playerId, 'despair', 1, { creature: false }) : Number(bindings.eventLast?.counters?.despair || 0);
    bindings[req.bind] = order.flatMap(q => {
      const rows = [...field(q).map(y => option(y, q, 'You control it')), ...hand(q).map(y => option(y, q, 'Your hand'))];
      return exactly(q.playerId, q, `Exile ${Math.min(x, rows.length)} permanents you control and/or cards from your hand.`, rows, Math.min(x, rows.length), { private: true });
    });
    return true;
  }
  if (req.mode === 'juxtapose') {
    const q = playerOf(game, bindings[req.playerBind]);
    if (!q || q.playerId === me.playerId) return true;
    const pickTop = (p, type) => {
      const all = field(p).filter(x => isType(def(x), type)), best = Math.max(-1, ...all.map(x => mv(def(x))));
      const rows = all.filter(x => mv(def(x)) === best).map(x => option(x, p, 'You control it'));
      return exactly(`${type}:${p.playerId}`, p, `Choose your ${type.toLowerCase()} with the greatest mana value.`, rows, Math.min(1, rows.length))[0] || null;
    };
    const creatures = [pickTop(me, 'Creature'), pickTop(q, 'Creature')];
    // The artifacts are chosen after the creatures have changed hands; a creature that is also an artifact moves with them.
    const after = p => {
      const mine = p === me ? 0 : 1, swap = creatures[0] && creatures[1];
      const all = [...field(p).filter(x => !(swap && x.instanceId === creatures[mine])), ...(swap ? [locateCardInGame(game, creatures[1 - mine])?.card].filter(Boolean) : [])].filter(x => isType(def(x), 'Artifact'));
      const best = Math.max(-1, ...all.map(x => mv(def(x))));
      const rows = all.filter(x => mv(def(x)) === best).map(x => option(x, p, 'You control it'));
      return exactly(`Artifact:${p.playerId}`, p, 'Choose your artifact with the greatest mana value.', rows, Math.min(1, rows.length))[0] || null;
    };
    bindings[req.bind] = { creatures, artifacts: [after(me), after(q)] };
    return true;
  }
  if (req.mode === 'purge') {
    const q = playerOf(game, bindings[req.playerBind]);
    if (!q) return true;
    const what = req.artifactOnly ? 'an artifact card name' : req.nonland ? 'a nonartifact, nonland card name' : 'a card name';
    const said = String(ask(`${key}:name`, () => ({ ...head(me), kind: 'text', prompt: `Choose ${what}.`, suggestions: seenNames(), private: true })) || '').trim();
    // Restriction on the NAME: a card with it that is an artifact or a land means it could not have been chosen.
    const fits = d => hasName(d, said) && !(req.nonland && (isType(d, 'Artifact') || isType(d, 'Land'))) && !(req.artifactOnly && !isType(d, 'Artifact'));   // b209C: artifactOnly
    const rows = zoneRows(q, ['graveyard', 'hand', 'library'], fits);
    const max = req.max ? Math.min(req.max, rows.length) : rows.length;
    bindings[req.bind] = { said, ids: many('cards', me, `Exile ${req.max ? `up to ${req.max}` : 'any number of'} cards named ${said} from ${q.displayName}'s graveyard, hand and library.`, rows, 0, max, { private: true }) };
    return true;
  }
  if (req.mode === 'surgery') {
    const obj = (game.stack || []).find(x => x.id === bindings[req.stackBind]);
    const q = obj && playerOf(game, obj.controllerId);
    const types = new Set((me.deck.graveyard || []).flatMap(x => headOf(def(x)).split(/\s+/)).filter(w => /^(?:Artifact|Battle|Creature|Enchantment|Instant|Land|Planeswalker|Sorcery|Kindred|Tribal)$/.test(w)));
    const card = obj?.card || (obj && locateCardInGame(game, obj.sourceId || obj.instanceId)?.card);
    const said = card ? def(card)?.name : null;
    if (!q || !said || types.size < 4) return true;
    const rows = zoneRows(q, ['graveyard', 'hand', 'library'], d => hasName(d, said));
    if (!obj.cantBeCountered) rows.push({ id: card.instanceId, label: said, sub: 'The countered spell' });
    bindings[req.bind] = { playerId: q.playerId, ids: many('cards', me, `Exile any number of cards named ${said}.`, rows, 0, rows.length, { private: true }) };
    return true;
  }
  if (req.mode === 'moonring') {
    const yes = ask(`${key}:yes`, () => ({ ...head(me), kind: 'choose-one', prompt: 'Exile all cards from your hand face down and take back the other cards exiled with this?', options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] }));
    bindings[req.bind] = yes === 'yes';
    return true;
  }
  if (req.mode === 'lurker') {
    const rows = [...field(me).filter(x => isType(def(x), 'Creature')).map(x => option(x, me, 'Sacrifice')), ...hand(me).filter(x => isType(def(x), 'Creature')).map(x => option(x, me, 'Discard'))];
    bindings[req.bind] = rows.length ? one('pick', me, 'You may sacrifice a creature or discard a creature card. If you do, draw a card.', rows, none) : null;
    return true;
  }
  if (req.mode === 'kahless') {
    const rows = field(me).filter(x => hasSub(def(x), 'Klingon') || hasSub(def(x), 'Warrior')).map(x => option(x, me, 'You control it'));
    bindings[req.bind] = rows.length ? one('pick', me, 'You may sacrifice a Klingon or Warrior. If you do, the other Klingon and Warrior creature cards return from your graveyard.', rows, none) : null;
    return true;
  }
  if (req.mode === 'wrath') {
    const q = playerOf(game, bindings.eventPlayer);
    if (!q) return true;
    const rows = field(q).filter(x => hasSub(def(x), req.land) || (def(x)?.colors || []).includes(req.color)).map(x => option(x, q, 'You control it'));
    bindings[req.bind] = exactly('pick', q, `Sacrifice ${req.land === 'island' ? 'an Island or blue' : 'a Swamp or black'} permanent.`, rows, Math.min(1, rows.length))[0] || null;
    return true;
  }
  if (req.mode === 'reins') {
    const dead = bindings.eventCard ? locateCardInGame(game, bindings.eventCard)?.card : null;
    const line = String(bindings.eventTypeLine || (dead ? def(dead)?.typeLine : '') || '');
    const types = subsOf({ typeLine: line }).toLowerCase().split(/\s+/).filter(Boolean);
    const every = dead && /(?:^|\n)Changeling\b/.test(String(def(dead)?.oracleText || ''));
    const src = locateCardInGame(game, bindings.sourceId)?.card;
    if (!src) return true;
    const rows = (game.players || []).flatMap(q => field(q).filter(x => {
      const d = def(x);
      if (!isType(d, 'Creature') || protectedFrom(game, x, { ...src, ...def(src) })) return false;
      const changes = /(?:^|\n)Changeling\b/.test(String(d.oracleText || ''));
      return (every && (changes || subsOf(d).trim())) || (changes && types.length) || types.some(t => hasSub(d, t));
    }).map(x => option(x, q, `${q.displayName} controls it`)));
    bindings[req.bind] = rows.length ? one('pick', me, 'You may return this card attached to a creature that shares a creature type with the one that died.', rows, none) : null;
    return true;
  }
  if (req.mode === 'named') {
    const picks = [];
    for (const [i, wanted] of req.names.entries()) {
      const rows = zoneRows(me, req.zones, d => hasName(d, wanted));
      if (!rows.length) continue;
      const pick = one(`name${i}`, me, `You may put a card named ${wanted} ${req.to === 'hand' ? 'into your hand' : 'onto the battlefield'}.`, rows, none);
      if (pick) picks.push(pick);
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.mode === 'mute') {
    const rows = (game.players || []).flatMap(q => field(q).filter(x => isType(def(x), 'Creature')).map(x => option(x, q, `${q.displayName} controls it`)));
    bindings[req.bind] = rows.length ? exactly('pick', me, 'Choose a creature: its combat damage is prevented this turn.', rows, 1)[0] : null;
    return true;
  }
  return true;
}

/** Apply a b189B-* effect. */
export function applyB189B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b189B-')) return false;
  const me = playerOf(game, controllerId);
  const def = x => definitionFor(game, x);
  const nameOf = x => (x?.faceDownKind ? 'a face-down creature' : def(x)?.name || 'a card');
  const zoneOf = id => (id ? locateCardInGame(game, id) : null);
  const inZone = (id, zone) => { const h = zoneOf(id); return h && h.zone === zone ? h : null; };
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emitFx });
  const field = () => (game.players || []).flatMap(p => (p.deck.battlefield || []).filter(x => !x.phasedOut));
  const sacrifice = id => {
    const h = inZone(id, 'battlefield');
    if (!h) return false;
    const n = nameOf(h.card), who = playerOf(game, h.card.controllerId || h.player.playerId);
    move(id, 'graveyard', { moveReason: 'sacrifice' });
    notes.push(`${who?.displayName || 'A player'} sacrifices ${n}.`);
    return true;
  };
  const discard = id => {
    const h = inZone(id, 'hand');
    if (!h) return false;
    const n = nameOf(h.card), pid = h.player.playerId, definitionId = h.card.definitionId;
    move(id, 'graveyard');
    emitFx({ type: 'discard', playerId: pid, sourceId: id, definitionId });
    notes.push(`${h.player.displayName} discards ${n}.`);
    return true;
  };
  const exile = id => {
    const h = zoneOf(id);
    if (!h || h.zone === 'exile') return false;
    notes.push(`${nameOf(h.card)} is exiled.`);
    move(id, 'exile');
    return true;
  };
  const got = effect.bind ? bindings[effect.bind] : null;
  const shuffle = pid => run([{ kind: 'shuffle', scope: 'you' }], {}, pid);
  const reveal = (who, cards) => notes.push(`${who.displayName} reveals ${cards.map(nameOf).join(', ') || 'no cards'}.`);
  const toBottomRandom = cards => {
    const lib = me.deck.remainingLibrary, moved = cards.filter(x => lib.includes(x));
    for (const x of moved) lib.splice(lib.indexOf(x), 1);
    for (let j = moved.length - 1; j > 0; j--) { const i = Math.floor(Math.random() * (j + 1)); [moved[i], moved[j]] = [moved[j], moved[i]]; }
    lib.push(...moved);
  };
  if (!me) return true;

  if (k === 'b189B-process') {
    if (!got || !inZone(got.pick, 'exile')) { notes.push('No card is put into a graveyard.'); return true; }
    notes.push(`${nameOf(zoneOf(got.pick).card)} is put into its owner\u2019s graveyard.`);
    move(got.pick, 'graveyard');
    if (effect.discard) for (const id of got.discards) discard(id);
    else run(effect.then);
    return true;
  }
  if (k === 'b189B-grave-consequences') {
    for (const id of got || []) if (inZone(id, 'graveyard')) exile(id);
    for (const p of inOrder(game, game.activePlayerId)) {
      const n = (p.deck.graveyard || []).length;
      if (n) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }], {}, p.playerId);
    }
    return true;
  }
  if (k === 'b189B-vapors') {
    for (const p of inOrder(game, game.activePlayerId)) reveal(p, (p.deck.hand || []));
    for (const id of got || []) discard(id);
    return true;
  }
  if (k === 'b189B-gambit') {
    const rows = (got || []).map(id => inZone(id, 'hand')).filter(Boolean);
    for (const h of rows) reveal(h.player, [h.card]);
    const creatures = rows.filter(h => isType(def(h.card), 'Creature'));
    const low = Math.min(...creatures.map(h => mv(def(h.card))));
    for (const h of creatures.filter(x => mv(def(x.card)) === low)) { notes.push(`${nameOf(h.card)} is put onto the battlefield.`); move(h.card.instanceId, 'battlefield', { controllerId: h.player.playerId }); }
    return true;
  }
  if (k === 'b189B-magnetism') {
    if (!got) return true;
    const cards = got.seen.map(id => inZone(id, 'remainingLibrary')?.card).filter(Boolean);
    reveal(me, cards);
    for (const x of cards) if (x.instanceId === got.pick) move(x.instanceId, 'battlefield', { controllerId }); else move(x.instanceId, 'graveyard');
    return true;
  }
  if (k === 'b189B-bamboozle') {
    const q = playerOf(game, bindings[effect.playerBind]);
    if (!got || !q) return true;
    reveal(q, (q.deck.remainingLibrary || []).slice(0, 4));
    for (const id of got.gy) if (inZone(id, 'remainingLibrary')) move(id, 'graveyard');
    const lib = q.deck.remainingLibrary, i = lib.findIndex(x => x.instanceId === got.first);
    if (i > 0) lib.unshift(...lib.splice(i, 1));
    return true;
  }
  if (k === 'b189B-grinding') {
    const q = playerOf(game, bindings[effect.playerBind]);
    const top = (me.deck.remainingLibrary || []).slice(0, 10);
    reveal(me, top);
    const n = top.reduce((sum, x) => sum + (manaCostOf(def(x)).match(/\{[^}]+\}/g) || []).filter(sym => sym.includes('U')).length, 0);
    notes.push(`${n} blue mana symbol${n === 1 ? '' : 's'} revealed.`);
    if (q && n) run([{ kind: 'mill', scope: 'you', amount: n }], {}, q.playerId);
    const lib = me.deck.remainingLibrary, moved = top.filter(x => lib.includes(x));
    for (const x of moved) lib.splice(lib.indexOf(x), 1);
    lib.push(...moved);
    return true;
  }
  if (k === 'b189B-madness') { for (const id of got || []) if (inZone(id, 'battlefield') || inZone(id, 'hand')) exile(id); return true; }
  if (k === 'b189B-juxtapose') {
    const q = playerOf(game, bindings[effect.playerBind]);
    if (!got || !q) return true;
    for (const [a, b] of [got.creatures, got.artifacts]) {
      const mine = a && inZone(a, 'battlefield'), theirs = b && inZone(b, 'battlefield');
      if (!mine || !theirs) continue;   // an exchange needs both permanents
      const x = mine.card.controllerId || mine.player.playerId, y = theirs.card.controllerId || theirs.player.playerId;
      if (x === y) continue;
      changeControl(game, a, y, { bindings }); changeControl(game, b, x, { bindings });
      notes.push(`${nameOf(mine.card)} and ${nameOf(theirs.card)} change controllers.`);
    }
    return true;
  }
  if (k === 'b189B-note-name') {
    const h = inZone(bindings[effect.bind], 'battlefield');
    bindings.__nameB189B = h && !h.card.faceDownKind ? { name: def(h.card)?.name, playerId: h.card.controllerId || h.player.playerId } : null;
    return true;
  }
  if (k === 'b189B-eradicate') {
    const seen = bindings.__nameB189B, q = seen && playerOf(game, seen.playerId);
    if (!q) return true;
    const ids = [...(q.deck.graveyard || []), ...(q.deck.hand || []), ...(q.deck.remainingLibrary || [])].filter(x => hasName(def(x), seen.name)).map(x => x.instanceId);
    for (const id of ids) exile(id);
    if (!ids.length) notes.push(`No other cards named ${seen.name}.`);
    shuffle(q.playerId);
    return true;
  }
  if (k === 'b189B-name-purge') {
    const q = playerOf(game, bindings[effect.playerBind]);
    if (!got || !q) return true;
    notes.push(`${got.said || 'No name'} is named.`);
    let fromHand = 0;
    for (const id of got.ids) { const inHand = !!inZone(id, 'hand'); if (exile(id) && inHand) fromHand++; }
    shuffle(q.playerId);
    if (effect.redraw && fromHand) run([{ kind: 'draw', scope: 'you', amount: fromHand }], {}, q.playerId);
    return true;
  }
  if (k === 'b189B-surgery') {
    const q = got && playerOf(game, got.playerId);
    if (!q) return true;
    for (const id of got.ids) { const h = zoneOf(id); if (h && ['graveyard', 'hand', 'remainingLibrary'].includes(h.zone)) exile(id); }
    shuffle(q.playerId);
    return true;
  }
  if (k === 'b189B-keg') {
    const n = Number(bindings.kegB189B || 0);
    const ids = field().filter(x => { const d = def(x); return (isType(d, 'Artifact') || isType(d, 'Creature')) && mv(d) === n; }).map(x => x.instanceId);
    if (ids.length) run([{ kind: 'destroy-many', bind: '__b189Bk' }], { __b189Bk: ids });
    else notes.push(`No artifact or creature has mana value ${n}.`);
    return true;
  }
  if (k === 'b189B-switch-all') {
    for (const x of field().filter(y => isType(def(y), 'Creature'))) x.temporaryEffects = [...(x.temporaryEffects || []), { kind: 'switch-pt', expires: 'cleanup' }];
    notes.push('Each creature has its power and toughness switched until end of turn.');
    return true;
  }
  if (k === 'b189B-amplifire') {
    const lib = me.deck.remainingLibrary || [], i = lib.findIndex(x => isType(def(x), 'Creature'));
    const shown = lib.slice(0, i < 0 ? lib.length : i + 1);
    reveal(me, shown);
    if (i >= 0 && inZone(bindings.sourceId, 'battlefield')) {
      const d = def(lib[i]);
      run([{ kind: 'animate', bind: 'sourceId', power: 2 * (Number(effectivePower(lib[i], d, game)) || 0), toughness: 2 * (Number(effectiveToughness(lib[i], d, game)) || 0), addTypes: [], subtypes: [], replaceSubtypes: false, keywords: [], colors: null, expires: `turn-start:${controllerId}` }]);
    }
    toBottomRandom(shown);
    return true;
  }
  if (k === 'b189B-moonring') {
    if (!got) return true;
    const before = exiledWith(game, bindings.sourceId).filter(x => (x.ownerId || controllerId) === controllerId).map(x => x.instanceId);
    const ids = (me.deck.hand || []).map(x => x.instanceId);
    for (const id of ids) move(id, 'exile');
    notes.push(`${me.displayName} exiles ${ids.length} card${ids.length === 1 ? '' : 's'} from their hand face down.`);
    for (const id of before) if (inZone(id, 'exile')) move(id, 'hand');
    notes.push(`${before.length} card${before.length === 1 ? '' : 's'} return${before.length === 1 ? 's' : ''} to ${me.displayName}'s hand.`);
    return true;
  }
  if (k === 'b189B-lurker') {
    const paid = got ? (inZone(got, 'battlefield') ? sacrifice(got) : discard(got)) : false;
    if (paid) run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    return true;
  }
  if (k === 'b189B-kahless') {
    if (!got || !sacrifice(got)) return true;
    const ids = (me.deck.graveyard || []).filter(x => x.instanceId !== got && isType(def(x), 'Creature') && (hasSub(def(x), 'Klingon') || hasSub(def(x), 'Warrior'))).map(x => x.instanceId);
    for (const id of ids) { notes.push(`${nameOf(zoneOf(id).card)} returns to the battlefield.`); move(id, 'battlefield', { controllerId }); }
    return true;
  }
  if (k === 'b189B-wolf') {
    // The mana has been paid (may-pay) and the card chosen right after (gatherPaidB189B).
    const pick = bindings[effect.bind];
    if (!pick || !inZone(pick, 'hand')) return true;
    const n = mv(def(zoneOf(pick).card));
    discard(pick);
    if (n > 0) run([{ ...effect.damage, amount: n }]);
    return true;
  }
  if (k === 'b189B-wrath') { if (got) sacrifice(got); return true; }
  if (k === 'b189B-rage') {
    const self = inZone(bindings.sourceId, 'graveyard');
    if (!self) { notes.push('This card is no longer in the graveyard.'); return true; }
    const source = { ...self.card, ...def(self.card) };
    const rows = field().filter(x => isType(def(x), 'Creature') && !protectedFrom(game, x, source));
    if (!rows.length) { notes.push('There is no creature it can enchant, so it stays in the graveyard.'); return true; }
    const host = rows[Math.floor(Math.random() * rows.length)];
    move(self.card.instanceId, 'battlefield', { controllerId });
    const now = inZone(bindings.sourceId, 'battlefield');
    if (now) { now.card.attachedTo = host.instanceId; notes.push(`${nameOf(now.card)} returns attached to ${nameOf(host)}.`); }
    return true;
  }
  if (k === 'b189B-reins') {
    const self = inZone(bindings.sourceId, 'graveyard'), host = got && inZone(got, 'battlefield');
    if (!self || !host) return true;
    move(self.card.instanceId, 'battlefield', { controllerId });
    const now = inZone(bindings.sourceId, 'battlefield');
    if (now) { now.card.attachedTo = host.card.instanceId; notes.push(`${nameOf(now.card)} returns attached to ${nameOf(host.card)}.`); }
    return true;
  }
  if (k === 'b189B-named') {
    for (const id of got || []) {
      const h = zoneOf(id);
      if (!h || !['graveyard', 'hand', 'remainingLibrary'].includes(h.zone)) continue;
      notes.push(`${nameOf(h.card)} is put ${effect.to === 'hand' ? 'into your hand' : 'onto the battlefield'}.`);
      move(id, effect.to, effect.to === 'battlefield' ? { controllerId } : {});
    }
    // "If you search your library this way, shuffle": the library was looked through, as it was one of the zones offered.
    shuffle(controllerId);
    return true;
  }
  if (k === 'b189B-mute') {
    if (got && inZone(got, 'battlefield')) run([{ kind: 'prevent-combat', scope: 'by-card', bind: '__b189Bm' }], { __b189Bm: got });
    return true;
  }
  return true;
}

/** ops.js: the card discarded as part of an optional cost (Wolf of Devil's Breach), asked once the mana is paid. */
export function gatherPaidB189B(game, top, player, bindings, ask, util) {
  const fx = (top.effects || []).find(e => e.kind === 'b189B-wolf');
  if (!fx || !bindings.mayPaid) return;
  const rows = (player.deck.hand || []).map(x => util.option(x));
  if (!rows.length) return;
  const v = ask('b189B:discard', () => ({ playerId: player.playerId, cancellable: false, kind: 'choose-one', source: top.name, title: `${top.name} \u2014 discard a card`, prompt: 'Discard a card; it deals damage equal to that card\u2019s mana value.', options: rows }));
  if (rows.some(o => o.id === v)) bindings[fx.bind] = v;
}
