// Card rules batch 82 (agent B, fifth pass): the most popular cards still by hand. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
import { definitionFor, locateCardInGame, moveCard, enterAttackingB130C, exiledWith, copyableDef } from './effects.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from './combat.js';
import { shuffleLibrary } from './deck.js';
import { attach } from '../game/attachments.js';

const playersOf = game => game.players || [];
const playerOf = (game, id) => playersOf(game).find(p => p.playerId === id) || null;
const alive = game => playersOf(game).filter(p => !p.eliminated);
/** Living players in turn order starting after (or with) `id`. */
const fromPlayer = (game, id, include) => { const all = playersOf(game), at = all.findIndex(p => p.playerId === id); return all.map((_, i) => all[(at + (include ? 0 : 1) + i) % all.length]).filter(p => p && !p.eliminated && (include || p.playerId !== id)); };
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const opt = (game, c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: nameOf(game, c), sub: sub ?? (d?.typeLine || ''), instanceId: c.instanceId, definitionId: c.definitionId }; };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const creatureTypes = d => new Set(String(d?.typeLine || '').split('\u2014')[1]?.trim().split(/\s+/).filter(Boolean) || []);
function sharesType(game, c, d) {
  if (c.faceDownKind) return false;
  const mine = definitionFor(game, c), every = x => /(?:^|\n)Changeling\b/i.test(x?.oracleText || '') || (x?.keywords || []).some(k => /changeling/i.test(k));
  const own = creatureTypes(mine), theirs = creatureTypes(d);
  for (const e of c.temporaryEffects || []) if (e?.kind === 'animate') for (const t of e.subtypes || []) own.add(t);
  if (every(mine)) return theirs.size > 0 || every(d);
  if (every(d)) return own.size > 0;
  return [...own].some(t => theirs.has(t));
}
const bottom = (lib, cards) => { const rest = [...cards]; for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; } for (const c of rest) { c.zone = 'library'; lib.push(c); } };

/** combat.js: "Legendary creatures you control get +X/+X, where X is the number of legendary creatures you control." (Jodah) */
const JODAH_ANTHEM = /(?:^|\n)Legendary creatures you control get \+X\/\+X, where X is the number of legendary creatures you control\./i;
export function anthemB192B(game, card, def, definitionOf) {
  if (!game || !card || card.faceDownKind || !/\bLegendary\b/.test(headOf(def)) || !isType(def, 'Creature')) return 0;
  const me = playerOf(game, card.controllerId);
  const mine = me?.deck?.battlefield || [];
  if (!mine.some(c => c.instanceId === card.instanceId)) return 0;
  const sources = mine.filter(c => !c.phasedOut && !c.faceDownKind && JODAH_ANTHEM.test(definitionOf(game, c)?.oracleText || '')).length;
  if (!sources) return 0;
  return sources * mine.filter(c => { if (c.phasedOut || c.faceDownKind) return false; const d = definitionOf(game, c); return /\bLegendary\b/.test(headOf(d)) && isType(d, 'Creature'); }).length;
}

export function wholeB192B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!s) return null;
  if (typeof process !== 'undefined' && process.env?.B192B_TRACE) console.log('TRACE', JSON.stringify(s), sourceName);
  const c = t => (compileFn ? compileFn(t, { sourceName }) : null);
  let m;

  // Urza's Bauble
  if (/^look at a card at random in target player's hand\. you draw a card at the beginning of the next turn's upkeep$/i.test(s)) {
    const d = c("You draw a card at the beginning of the next turn's upkeep.");
    return ok(d) && !d.requirements.length ? done([{ kind: 'b192B-peek-random', bind: 'peek192B' }, ...d.effects], [{ kind: 'player', bind: 'peek192B', scope: 'player', label: 'target player' }]) : null;
  }
  // Nine-Lives Familiar
  if (/^if it had a revival counter on it, return it to the battlefield with one fewer revival counter on it at the beginning of the next end step$/i.test(s))
    return done([{ kind: 'b192B-nine-lives' }]);
  // Court of Ambition
  if (/^each opponent loses 3 life unless they discard a card\. if you're the monarch, instead each opponent loses 6 life unless they discard two cards$/i.test(s))
    return done([{ kind: 'b192B-court-ambition', bind: 'court192B' }]);
  // Professor Onyx -8
  if (/^each opponent may discard a card\. if they don't, they lose 3 life\. repeat this process six more times$/i.test(s))
    return done([{ kind: 'b192B-onyx', bind: 'onyx192B', rounds: 7 }]);
  // Ral, Crackling Wit -10
  if ((m = s.match(/^draw three cards\. you get an emblem with "(instant and sorcery spells you cast have storm\.)"$/i)))
    return done([{ kind: 'draw', scope: 'you', amount: 3 }, { kind: 'emblem', text: 'Instant and sorcery spells you cast have storm.' }]);
  // Oblivion Sower (cast trigger)
  if (/^(?:when you cast this spell, )?target opponent exiles the top four cards of their library, then you may put any number of land cards that player owns from exile onto the battlefield under your control$/i.test(s))
    return done([{ kind: 'b115A-exile-top', playerBind: 'player0', amount: 4, half: null }, { kind: 'b192B-sower', playerBind: 'player0', bind: 'sow192B' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]);
  // Settle the Wreckage
  if (/^exile all attacking creatures target player controls\. that player may search their library for that many basic land cards, put those cards onto the battlefield tapped, then shuffle$/i.test(s)) {
    const a = c('Exile all attacking creatures target player controls.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'zone-each' && a.requirements.length === 1
      ? done([{ kind: 'b192B-settle-count', playerBind: a.requirements[0].bind }, a.effects[0], { kind: 'b192B-settle', playerBind: a.requirements[0].bind, bind: 'settle192B' }], a.requirements) : null;
  }
  // Druid of Purification
  if (/^starting with you, each player may choose an artifact or enchantment you don't control\. destroy each permanent chosen this way$/i.test(s))
    return done([{ kind: 'b192B-purify', bind: 'purify192B' }]);
  // Slaughter the Strong
  if (/^each player chooses any number of creatures they control with total power 4 or less, then sacrifices all other creatures they control$/i.test(s))
    return done([{ kind: 'b192B-slaughter', bind: 'slaughter192B', limit: 4 }]);
  // Agitator Ant
  if (/^each player may put two \+1\/\+1 counters on a creature they control\. goad each creature that had counters put on it this way$/i.test(s))
    return done([{ kind: 'b192B-ant', bind: 'ant192B' }]);
  // Descendants' Path
  if (/^reveal the top card of your library\. if it's a creature card that shares a creature type with a creature you control, you may cast it without paying its mana cost\. if you don't cast it, put it on the bottom of your library$/i.test(s))
    return done([{ kind: 'b192B-path', bind: 'path192B' }]);
  // Powerbalance
  if (/^you may reveal the top card of your library\. if you do, you may cast that card without paying its mana cost if the two spells have the same mana value$/i.test(s))
    return done([{ kind: 'b192B-balance', bind: 'balance192B' }]);
  // Planetarium of Wan Shi Tong
  if (/^look at the top card of your library\. you may cast that card without paying its mana cost(?:\. do this only once each turn)?$/i.test(s) && sourceName === 'Planetarium of Wan Shi Tong')
    return done([{ kind: 'b192B-planet', bind: 'planet192B' }]);
  // The Key to the Vault
  if (/^look at that many cards from the top of your library\. you may exile a nonland card from among them\. put the rest on the bottom of your library in a random order\. you may cast the exiled card without paying its mana cost$/i.test(s))
    return done([{ kind: 'b192B-key', bind: 'key192B' }]);
  // Jodah, the Unifier
  if (/^exile cards from the top of your library until you exile a legendary nonland card with lesser mana value\. you may cast that card without paying its mana cost\. put the rest on the bottom of your library in a random order$/i.test(s))
    return done([{ kind: 'b192B-jodah', bind: 'jodah192B' }]);
  // Dragonhawk, Fate's Tempest
  if (/^exile the top x cards of your library, where x is the number of creatures you control with power 4 or greater\. you may play those cards until your next end step\. at the beginning of your next end step, (?:dragonhawk|this creature) deals 2 damage to each opponent for each of those cards that are still exiled$/i.test(s))
    return done([{ kind: 'b192B-dragonhawk' }]);
  // Semester's End
  if (/^exile any number of target creatures and\/or planeswalkers you control\. at the beginning of the next end step, return each of them to the battlefield under its owner's control\. each of them enters with an additional \+1\/\+1 counter on it if it's a creature and an additional loyalty counter on it if it's a planeswalker$/i.test(s)) {
    const a = c('Exile any number of target creatures and/or planeswalkers you control.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'exile-many' && a.requirements.length === 1
      ? done([{ kind: 'b192B-semester', bind: a.requirements[0].bind }], a.requirements) : null;
  }
  // Mana Sculpt
  if (/^counter target spell\. if you control a wizard, add an amount of \{c\} equal to the amount of mana spent to cast that spell at the beginning of your next main phase$/i.test(s)) {
    const a = c('Counter target spell.');
    return ok(a) && a.effects.length === 1 && a.requirements.length === 1
      ? done([{ kind: 'b192B-sculpt', bind: a.requirements[0].bind }, a.effects[0]], a.requirements) : null;
  }
  // Ghoulish Impetus
  if (/^return this card to the battlefield at the beginning of the next end step$/i.test(s) && /^ghoulish impetus$/i.test(String(sourceName || '')))
    return done([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b192B-reaura', bind: 'reaura192B' }], requirements: [] }]);
  // Cloudstone Curio
  if (/^you may return another permanent you control that shares a permanent type with it to its owner's hand$/i.test(s))
    return done([{ kind: 'b192B-curio', bind: 'curio192B' }]);
  // Starfall Invocation (the gift sentence is added by ops.js when the gift was promised)
  if (/^destroy all creatures\. return a creature card put into your graveyard this way to the battlefield under your control$/i.test(s)) {
    const a = c('Destroy all creatures.');
    return ok(a) && !a.requirements.length ? done([{ kind: 'b192B-starfall-pick', bind: 'star192B' }, ...a.effects, { kind: 'b192B-starfall', bind: 'star192B' }]) : null;
  }
  // Court of Cunning
  if (/^any number of target players each mill two cards\. if you're the monarch, each of those players mills ten cards instead$/i.test(s))
    return done([{ kind: 'b192B-cunning', bind: 'cunning192B' }]);
  // Mimic Vat (the imprint: the dead card is in a graveyard, not on the battlefield)
  if (/^you may exile that card\. if you do, return each other card exiled with this artifact to its owner's graveyard$/i.test(s))
    return done([{ kind: 'b192B-imprint', bind: 'imprint192B' }]);
  if (/^create a token that's a copy of a card exiled with this artifact\. it gains haste\. exile it at the beginning of the next end step$/i.test(s))
    return done([{ kind: 'b192B-vat', bind: 'vat192B' }]);
  // Pantlaza, Sun-Favored
  if (/^you may discover x, where x is that creature's toughness(?:\. do this only once each turn)?$/i.test(s) && sourceName === 'Pantlaza, Sun-Favored')
    return done([{ kind: 'b192B-pantlaza', bind: 'pantlaza192B' }]);
  // Aerial Extortionist
  if (/^exile up to one target nonland permanent\. for as long as that card remains exiled, its owner may cast it$/i.test(s)) {
    const a = c('Exile up to one target nonland permanent.');
    return ok(a) && a.effects.length === 1 && a.requirements.length === 1
      ? done([a.effects[0], { kind: 'b192B-owner-casts', bind: a.requirements[0].bind }], a.requirements) : null;
  }
  // Thunderclap Drake
  if (/^when you next cast an instant or sorcery spell this turn, copy it for each time you've cast your commander from the command zone this game\. you may choose new targets for the copies$/i.test(s))
    return done([{ kind: 'b192B-thunderclap' }]);
  // Redoubled Stormsinger
  if (/^for each creature token you control that entered this turn, create a tapped and attacking token that's a copy of that token\. at the beginning of the next end step, sacrifice those tokens$/i.test(s))
    return done([{ kind: 'b192B-redouble' }]);
  return null;
}

/** ops.js: choices made as the spell or ability resolves. */
export function gatherB192B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b192B-'))) {
    const source = top.name || top.sourceName || 'Card';
    const head = who => ({ playerId: who.playerId, cancellable: false, source, title: `${source} — ${who.displayName}` });
    const one = (k, who, prompt, options, extra = {}) => { const v = ask(`b192B:${k}`, () => ({ ...head(who), kind: 'choose-one', prompt, options, ...extra })); return options.some(o => o.id === v) ? v : null; };
    const many = (k, who, prompt, options, min, max, extra = {}) => (!options.length || max <= 0 ? [] : [].concat(ask(`b192B:${k}`, () => ({ ...head(who), kind: 'choose-many', prompt, options, min, max, ...extra })) || []).filter(id => options.some(o => o.id === id)).slice(0, max));
    const creatures = p => (p.deck.battlefield || []).filter(c => !c.phasedOut && (c.faceDownKind || isType(definitionFor(game, c), 'Creature')));
    switch (e.kind) {
      case 'b192B-court-ambition': {
        const monarch = (you.statuses || []).includes('Monarch'), need = monarch ? 2 : 1, lose = monarch ? 6 : 3;
        const out = { lose, need, by: {} };
        for (const q of fromPlayer(game, you.playerId)) {
          const hand = q.deck.hand || [];
          if (hand.length < need) continue;
          const mode = one(`court:${q.playerId}`, q, `${q.displayName}: you lose ${lose} life unless you discard ${need === 1 ? 'a card' : 'two cards'}.`, [{ id: 'life', label: `Lose ${lose} life` }, { id: 'discard', label: need === 1 ? 'Discard a card' : 'Discard two cards' }]);
          if (mode !== 'discard') continue;
          const ids = hand.length === need ? hand.map(c => c.instanceId) : many(`court:${q.playerId}:cards`, q, `Choose ${need === 1 ? 'a card' : 'two cards'} to discard.`, hand.map(c => opt(game, c, 'Your hand')), need, need, { private: true });
          if (ids.length === need) out.by[q.playerId] = ids;
        }
        bindings[e.bind] = out;
        break;
      }
      case 'b192B-onyx': {
        const rounds = [], gone = new Set();
        for (let n = 0; n < e.rounds; n++) {
          const row = {};
          for (const q of fromPlayer(game, you.playerId)) {
            const hand = (q.deck.hand || []).filter(c => !gone.has(c.instanceId));
            if (!hand.length) continue;
            const v = one(`onyx:${n}:${q.playerId}`, q, `Round ${n + 1} of ${e.rounds}: discard a card, or lose 3 life.`, hand.map(c => opt(game, c, 'Discard this')), { private: true, allowNone: true, noneLabel: 'Lose 3 life' });
            if (v) { row[q.playerId] = v; gone.add(v); }
          }
          rounds.push(row);
        }
        bindings[e.bind] = rounds;
        break;
      }
      case 'b192B-sower': {
        const them = playerOf(game, bindings[e.playerBind]);
        if (!them) break;
        // What is in exile already, and the four that are about to be.
        const rows = [...playersOf(game).flatMap(p => p.deck.exile || []).filter(c => (c.ownerId || them.playerId) === them.playerId && !c.faceDownKind && !c.faceDown && isType(definitionFor(game, c), 'Land')),
          ...(them.deck.remainingLibrary || []).slice(0, 4).filter(c => isType(definitionFor(game, c), 'Land'))].map(c => opt(game, c, `${them.displayName}'s card`));
        bindings[e.bind] = many('sower', you, `Put any number of ${them.displayName}'s land cards from exile (including the four being exiled) onto the battlefield under your control.`, rows, 0, rows.length);
        break;
      }
      case 'b192B-settle': {
        const them = playerOf(game, bindings[e.playerBind]);
        if (!them) break;
        const n = creatures(them).filter(c => (game.combatState?.attackers || []).some(a => a.instanceId === c.instanceId)).length;
        const rows = (them.deck.remainingLibrary || []).filter(c => { const d = definitionFor(game, c); return /\bBasic\b/.test(headOf(d)) && isType(d, 'Land'); }).map(c => opt(game, c));
        bindings[e.bind] = n && rows.length ? many('settle', them, `${them.displayName}: you may search your library for up to ${n} basic land card${n === 1 ? '' : 's'}; they enter tapped.`, rows, 0, Math.min(n, rows.length), { private: true, searchable: true }) : [];
        break;
      }
      case 'b192B-purify': {
        const picks = [];
        for (const q of fromPlayer(game, you.playerId, true)) {
          const rows = alive(game).filter(p => p.playerId !== you.playerId).flatMap(p => (p.deck.battlefield || []).filter(c => { const d = definitionFor(game, c); return !c.phasedOut && !c.faceDownKind && (isType(d, 'Artifact') || isType(d, 'Enchantment')) && !picks.includes(c.instanceId); }).map(c => opt(game, c, p.displayName)));
          if (!rows.length) break;
          const v = one(`purify:${q.playerId}`, q, `${q.displayName}: you may choose an artifact or enchantment ${you.displayName} doesn't control; it is destroyed.`, rows, { allowNone: true, noneLabel: 'None' });
          if (v) picks.push(v);
        }
        bindings[e.bind] = picks;
        break;
      }
      case 'b192B-slaughter': {
        const keep = [];
        for (const q of fromPlayer(game, you.playerId, true)) {
          let left = e.limit; const mine = creatures(q).map(c => ({ c, power: effectivePower(c, definitionFor(game, c), game) }));
          for (let i = 0; i <= mine.length; i++) {
            const rows = mine.filter(x => !keep.includes(x.c.instanceId) && x.power <= left).map(x => opt(game, x.c, `Power ${x.power}`));
            if (!rows.length) break;
            const v = one(`slaughter:${q.playerId}:${i}`, q, `${q.displayName}: keep a creature (power ${left} left of ${e.limit}), or stop. Creatures you don't keep are sacrificed.`, rows, { allowNone: true, noneLabel: 'Stop' });
            if (!v) break;
            keep.push(v); left -= mine.find(x => x.c.instanceId === v).power;
          }
        }
        bindings[e.bind] = keep;
        break;
      }
      case 'b192B-path': case 'b192B-balance': case 'b192B-planet': case 'b192B-jodah': {
        const lib = you.deck.remainingLibrary || [];
        let hit = lib[0];
        const look = (card, prompt, yes, no) => { const v = ask(`b192B:${e.kind}`, () => ({ ...head(you), kind: 'choose-one', private: true, definitionId: card.definitionId, prompt, options: [{ id: 'yes', label: yes }, { id: 'no', label: no }] })); return v === 'yes'; };
        if (e.kind === 'b192B-jodah') {
          const limit = Number(bindings.eventManaValue || 0);
          hit = lib.find(c => { const d = definitionFor(game, c); return /\bLegendary\b/.test(headOf(d)) && !isType(d, 'Land') && mvOf(d) < limit; }) || null;
        }
        if (!hit) break;
        const d = definitionFor(game, hit), name = d?.name || 'the card';
        if (e.kind === 'b192B-path') {
          if (isType(d, 'Creature') && creatures(you).some(c => sharesType(game, c, d)))
            bindings[e.bind] = look(hit, `The top card is ${name}. Cast it without paying its mana cost? Otherwise it goes to the bottom.`, `Cast ${name} free`, 'Put it on the bottom');
        } else if (e.kind === 'b192B-balance') {
          if (look(hit, 'Reveal the top card of your library?', 'Reveal', 'Don\u2019t reveal'))
            bindings[e.bind] = { id: hit.instanceId, cast: !isType(d, 'Land') && mvOf(d) === Number(bindings.eventManaValue || 0) && ask(`b192B:${e.kind}:cast`, () => ({ ...head(you), kind: 'choose-one', private: true, definitionId: hit.definitionId, prompt: `You reveal ${name}: same mana value. Cast it without paying its mana cost?`, options: [{ id: 'yes', label: `Cast ${name} free` }, { id: 'no', label: 'Don\u2019t cast it' }] })) === 'yes' };
        } else if (e.kind === 'b192B-planet') {
          const src = onField(game, bindings.sourceId);
          if (src?.card.b192Bplanet === game.turnNumber && /Do this only once each turn/i.test(definitionFor(game, src.card)?.oracleText || '')) break;
          if (isType(d, 'Land')) { look(hit, `The top card of your library is ${name} (a land, so it can't be cast).`, 'OK', 'Close'); break; }
          bindings[e.bind] = look(hit, `The top card of your library is ${name}. Cast it without paying its mana cost?`, `Cast ${name} free`, 'Leave it on top');
        } else bindings[e.bind] = { id: hit.instanceId, cast: look(hit, `${you.displayName} exiles until a legendary card: ${name}. Cast it without paying its mana cost?`, `Cast ${name} free`, 'Don\u2019t cast it') };
        break;
      }
      case 'b192B-key': {
        const n = Math.max(0, Number(bindings.eventAmount || 0));
        const rows = (you.deck.remainingLibrary || []).slice(0, n);
        const nonland = rows.filter(c => !isType(definitionFor(game, c), 'Land')).map(c => opt(game, c));
        const id = nonland.length ? one('key', you, `You look at the top ${rows.length}: ${rows.map(c => nameOf(game, c)).join(', ')}. You may exile a nonland card.`, nonland, { private: true, allowNone: true, noneLabel: 'None' }) : null;
        const cast = id ? one('keycast', you, `Cast ${nonland.find(o => o.id === id)?.label} without paying its mana cost?`, [{ id: 'yes', label: 'Cast it free' }, { id: 'no', label: 'Leave it exiled' }], { private: true }) === 'yes' : false;
        bindings[e.bind] = { seen: rows.map(c => c.instanceId), id, cast };
        break;
      }
      case 'b192B-reaura': {
        const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
        if (src?.zone !== 'graveyard') break;
        const rows = alive(game).flatMap(p => creatures(p).filter(c => !/protection from (?:black|everything|all colors|each colou?r)/i.test(definitionFor(game, c)?.oracleText || '')).map(c => opt(game, c, p.displayName)));
        bindings[e.bind] = rows.length ? (rows.length === 1 ? rows[0].id : one('reaura', you, `Choose a creature for ${nameOf(game, src.card)} to enchant.`, rows)) : null;
        break;
      }
      case 'b192B-curio': {
        const here = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
        const line = String(here?.zone === 'battlefield' ? headOf(definitionFor(game, here.card)) : bindings.eventTypeLine || '');
        const types = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'].filter(t => new RegExp(`\\b${t}\\b`).test(line));
        const rows = (you.deck.battlefield || []).filter(c => !c.phasedOut && c.instanceId !== bindings.eventCard && !c.faceDownKind && types.some(t => isType(definitionFor(game, c), t))).map(c => opt(game, c));
        bindings[e.bind] = rows.length ? one('curio', you, 'You may return another permanent that shares a type with it to its owner\u2019s hand.', rows, { allowNone: true, noneLabel: 'Don\u2019t return' }) : null;
        break;
      }
      case 'b192B-starfall-pick': {
        const rows = creatures(you).filter(c => !c.token && !cardHasKeyword(c, definitionFor(game, c), 'Indestructible', game)).map(c => opt(game, c));
        bindings[e.bind] = rows.length ? (rows.length === 1 ? rows[0].id : one('star', you, 'Which of your creatures returns after it is destroyed?', rows)) : null;
        break;
      }
      case 'b192B-cunning': {
        const rows = fromPlayer(game, you.playerId, true).map(p => ({ id: p.playerId, label: p.displayName }));
        bindings[e.bind] = many('cunning', you, `Choose any number of players to mill ${(you.statuses || []).includes('Monarch') ? 'ten' : 'two'} cards.`, rows, 0, rows.length);
        break;
      }
      case 'b192B-imprint': {
        const at = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
        if (at?.zone !== 'graveyard') break;
        bindings[e.bind] = one('imprint', you, `Exile ${nameOf(game, at.card)} with this artifact? Any other card exiled with it goes to its owner\u2019s graveyard.`, [{ id: 'yes', label: 'Exile it' }, { id: 'no', label: 'No' }]) === 'yes';
        break;
      }
      case 'b192B-imprint': {
      const id = bindings.eventCard;
      if (!bindings[effect.bind] || !id || locateCardInGame(game, id)?.zone !== 'graveyard') return;
      const others = exiledWith(game, bindings.sourceId).map(c => c.instanceId);
      notes.push(`${nameOf(game, locateCardInGame(game, id).card)} is exiled with it.`);
      move(id, 'exile');
      for (const other of others) if (other !== id && locateCardInGame(game, other)?.zone === 'exile') move(other, 'graveyard');
      return;
    }
    case 'b192B-vat': {
        const rows = exiledWith(game, bindings.sourceId).map(c => opt(game, c, 'Exiled with this'));
        bindings[e.bind] = rows.length ? (rows.length === 1 ? rows[0].id : one('vat', you, 'Which exiled card do you copy?', rows)) : null;
        break;
      }
      case 'b192B-pantlaza': {
        const src = onField(game, bindings.sourceId);
        if (src?.card.b192Bpant === game.turnNumber) break;
        const here = bindings.eventCard && onField(game, bindings.eventCard);
        const x = here ? effectiveToughness(here.card, definitionFor(game, here.card), game) : null;
        if (x === null) break;
        const yes = one('pant', you, `Discover ${x}?`, [{ id: 'yes', label: `Discover ${x}` }, { id: 'no', label: 'Not now' }]) === 'yes';
        bindings[e.bind] = yes ? { x } : null;
        break;
      }
      case 'b192B-ant': {
        const picks = [];
        for (const q of fromPlayer(game, you.playerId, true)) {
          const rows = creatures(q).map(c => opt(game, c));
          if (!rows.length) continue;
          const v = one(`ant:${q.playerId}`, q, `${q.displayName}: you may put two +1/+1 counters on a creature you control (it becomes goaded).`, rows, { allowNone: true, noneLabel: 'None' });
          if (v) picks.push(v);
        }
        bindings[e.bind] = picks;
        break;
      }
    }
  }
}

/** effects.js: the effects. `run(effects, extra, who)` applies ordinary effects, `emit` sends events. */
export function applyB192B(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emit });
  const sacrifice = (p, id) => { const h = onField(game, id); if (!h) return; notes.push(`${p.displayName} sacrifices ${nameOf(game, h.card)}.`); move(id, 'graveyard', { moveReason: 'sacrifice' }); };
  const discard = (p, ids) => run([{ kind: 'discard', playerId: p.playerId, amount: ids.length, cardIds: ids }]);
  const lose = (p, n) => { run([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }], null, p.playerId); };
  switch (effect.kind) {
    case 'b192B-peek-random': {
      const p = playerOf(game, bindings[effect.bind]);
      if (!p) return;
      const hand = p.deck.hand || [];
      if (!hand.length) { notes.push(`${p.displayName} has no cards in hand.`); return; }
      notes.push(`${me.displayName} looks at a card at random in ${p.displayName}'s hand: ${nameOf(game, hand[Math.floor(Math.random() * hand.length)])}.`);
      return;
    }
    case 'b192B-nine-lives': {
      const n = Number(bindings.eventCounters?.revival || 0), id = bindings.eventCard;
      const at = id && locateCardInGame(game, id);
      if (n > 0 && at?.zone === 'graveyard') run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b192B-nine-lives-return', cardId: id, revival: n - 1 }], requirements: [] }]);
      return;
    }
    case 'b192B-nine-lives-return': {
      const at = locateCardInGame(game, effect.cardId);
      if (at?.zone !== 'graveyard') return;
      move(effect.cardId, 'battlefield');
      const now = onField(game, effect.cardId);
      if (!now) return;
      if (effect.revival > 0) now.card.counters = { ...(now.card.counters || {}), revival: effect.revival };
      notes.push(`${nameOf(game, now.card)} returns with ${effect.revival} revival counter${effect.revival === 1 ? '' : 's'}.`);
      return;
    }
    case 'b192B-court-ambition': {
      const a = bindings[effect.bind];
      if (!a) return;
      for (const p of fromPlayer(game, controllerId)) {
        const ids = (a.by?.[p.playerId] || []).filter(id => p.deck.hand.some(c => c.instanceId === id));
        if (ids.length === a.need) discard(p, ids); else lose(p, a.lose);
      }
      return;
    }
    case 'b192B-onyx': {
      for (const row of bindings[effect.bind] || []) for (const p of fromPlayer(game, controllerId)) {
        const id = row[p.playerId];
        if (id && p.deck.hand.some(c => c.instanceId === id)) discard(p, [id]); else lose(p, 3);
      }
      return;
    }
    case 'b192B-sower': {
      const them = playerOf(game, bindings[effect.playerBind]);
      for (const id of bindings[effect.bind] || []) {
        const at = locateCardInGame(game, id);
        if (at?.zone !== 'exile' || (at.card.ownerId && at.card.ownerId !== them?.playerId)) continue;
        notes.push(`${me.displayName} puts ${nameOf(game, at.card)} onto the battlefield.`);
        move(id, 'battlefield', { controllerId });
      }
      return;
    }
    case 'b192B-settle-count': return;
    case 'b192B-settle': {
      const them = playerOf(game, bindings[effect.playerBind]);
      const ids = (bindings[effect.bind] || []).filter(id => them?.deck.remainingLibrary.some(c => c.instanceId === id));
      if (!them || !ids.length) return;
      for (const id of ids) { move(id, 'battlefield', { controllerId: them.playerId, tapped: true }); }
      shuffleLibrary(them.deck);
      notes.push(`${them.displayName} searches for ${ids.length} basic land card${ids.length === 1 ? '' : 's'} and shuffles.`);
      return;
    }
    case 'b192B-purify': {
      for (const id of bindings[effect.bind] || []) if (onField(game, id)) run([{ kind: 'destroy', bind: '__purify192B' }], { __purify192B: id });
      return;
    }
    case 'b192B-slaughter': {
      const keep = new Set(bindings[effect.bind] || []);
      const rows = fromPlayer(game, controllerId, true).flatMap(p => (p.deck.battlefield || []).filter(c => !c.phasedOut && !keep.has(c.instanceId) && (c.faceDownKind || isType(definitionFor(game, c), 'Creature'))).map(c => ({ p, id: c.instanceId })));
      for (const x of rows) sacrifice(x.p, x.id);
      return;
    }
    case 'b192B-path': {
      const lib = me.deck.remainingLibrary, card = lib[0];
      if (!card) return;
      notes.push(`${me.displayName} reveals ${nameOf(game, card)}.`);
      lib.shift();
      if (bindings[effect.bind]) { card.zone = 'exile'; me.deck.exile.push(card); game.flow.freeCast = { playerId: controllerId, instanceId: card.instanceId }; return; }
      card.zone = 'library'; lib.push(card);
      return;
    }
    case 'b192B-balance': {
      const a = bindings[effect.bind], lib = me.deck.remainingLibrary;
      if (!a || lib[0]?.instanceId !== a.id) return;
      notes.push(`${me.displayName} reveals ${nameOf(game, lib[0])}.`);
      if (a.cast) { const card = lib.shift(); card.zone = 'exile'; me.deck.exile.push(card); game.flow.freeCast = { playerId: controllerId, instanceId: card.instanceId }; }
      return;
    }
    case 'b192B-planet': {
      const lib = me.deck.remainingLibrary, src = onField(game, bindings.sourceId);
      if (!bindings[effect.bind] || !lib[0]) return;
      const card = lib.shift(); card.zone = 'exile'; me.deck.exile.push(card);
      game.flow.freeCast = { playerId: controllerId, instanceId: card.instanceId };
      if (src) src.card.b192Bplanet = game.turnNumber;
      return;
    }
    case 'b192B-key': {
      const a = bindings[effect.bind], lib = me.deck.remainingLibrary;
      if (!a) return;
      const take = id => { const i = lib.findIndex(c => c.instanceId === id); return i >= 0 ? lib.splice(i, 1)[0] : null; };
      const cards = a.seen.map(take).filter(Boolean);
      const chosen = cards.find(c => c.instanceId === a.id);
      if (chosen) {
        chosen.zone = 'exile'; me.deck.exile.push(chosen); notes.push(`${me.displayName} exiles ${nameOf(game, chosen)}.`);
        if (a.cast) game.flow.freeCast = { playerId: controllerId, instanceId: chosen.instanceId };
      }
      bottom(lib, cards.filter(c => c !== chosen));
      return;
    }
    case 'b192B-jodah': {
      const lib = me.deck.remainingLibrary, a = bindings[effect.bind];
      const at = a ? lib.findIndex(c => c.instanceId === a.id) : -1;
      const cards = lib.splice(0, at >= 0 ? at + 1 : lib.length);
      const hit = at >= 0 ? cards[cards.length - 1] : null;
      notes.push(`${me.displayName} exiles ${cards.length} card${cards.length === 1 ? '' : 's'}${hit ? ` and finds ${nameOf(game, hit)}` : ''}.`);
      if (hit && a.cast) { cards.pop(); hit.zone = 'exile'; me.deck.exile.push(hit); game.flow.freeCast = { playerId: controllerId, instanceId: hit.instanceId }; }
      bottom(lib, cards);
      return;
    }
    case 'b192B-dragonhawk': {
      const x = (me.deck.battlefield || []).filter(c => !c.phasedOut && isType(definitionFor(game, c), 'Creature') && effectivePower(c, definitionFor(game, c), game) >= 4).length;
      const ids = me.deck.remainingLibrary.slice(0, x).map(c => c.instanceId), stamp = `${game.turnNumber}:${Math.random()}`;
      for (const id of ids) {
        move(id, 'exile');
        const at = locateCardInGame(game, id);
        if (at?.zone === 'exile') at.card.playPermission = { playerId: controllerId, until: 'your-next-end', grantedTurn: game.turnNumber, castOnly: false, free: false, b192B: stamp };
      }
      notes.push(`${me.displayName} exiles ${ids.length} card${ids.length === 1 ? '' : 's'} and may play ${ids.length === 1 ? 'it' : 'them'} until their next end step.`);
      if (ids.length) run([{ kind: 'delay', when: { event: 'end-step', whose: 'owner', sameTurn: true }, effects: [{ kind: 'b192B-dragonhawk-burn', ids, stamp }], requirements: [] }]);
      return;
    }
    case 'b192B-dragonhawk-burn': {
      const n = effect.ids.filter(id => { const at = locateCardInGame(game, id); return at?.zone === 'exile' && (!at.card.playPermission || at.card.playPermission.b192B === effect.stamp); }).length;
      if (n) run([{ kind: 'damage-each', amount: 2 * n, creatures: null, players: 'opponents', sourceName: "Dragonhawk, Fate's Tempest" }]);
      return;
    }
    case 'b192B-semester': {
      const ids = [];
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const h = onField(game, id);
        if (!h) continue;
        notes.push(`${nameOf(game, h.card)} is exiled.`);
        move(id, 'exile');
        if (locateCardInGame(game, id)?.zone === 'exile') ids.push(id);
      }
      if (ids.length) run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b192B-semester-return', ids }], requirements: [] }]);
      return;
    }
    case 'b192B-semester-return': {
      for (const id of effect.ids) {
        if (locateCardInGame(game, id)?.zone !== 'exile') continue;
        move(id, 'battlefield');
        const h = onField(game, id);
        if (!h) continue;
        const d = definitionFor(game, h.card);
        if (isType(d, 'Creature')) run([{ kind: 'counter', bind: '__sem192B', counter: '+1/+1', amount: 1 }], { __sem192B: id });
        if (isType(d, 'Planeswalker')) h.card.counters = { ...(h.card.counters || {}), loyalty: Number(h.card.counters?.loyalty ?? d.loyalty ?? 0) + 1 };
        notes.push(`${d?.name} returns.`);
      }
      return;
    }
    case 'b192B-sculpt': {
      const id = bindings[effect.bind];
      const spell = (game.stack || []).find(x => x.kind === 'spell' && (x.id === id || x.card?.instanceId === id));
      const n = Number(spell?.manaSpentCount || 0);
      const wizard = (me.deck.battlefield || []).some(c => !c.phasedOut && !c.faceDownKind && (/\bChangeling\b/i.test(definitionFor(game, c)?.oracleText || '') || /\bWizard\b/.test(String(definitionFor(game, c)?.typeLine || '').split('\u2014')[1] || '')));
      if (spell && wizard && n > 0) run([{ kind: 'delay', when: { event: 'precombat-main-start', whose: 'owner' }, effects: [{ kind: 'b192B-sculpt-mana', amount: n }], requirements: [] }]);
      return;
    }
    case 'b192B-sculpt-mana': { run([{ kind: 'mana', color: 'C', amount: effect.amount }]); return; }
    case 'b192B-reaura': {
      const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId), host = bindings[effect.bind];
      if (src?.zone !== 'graveyard' || !host || !onField(game, host)) return;
      move(bindings.sourceId, 'battlefield');
      const h = onField(game, bindings.sourceId);
      if (!h) return;
      attach(game, bindings.sourceId, host);
      notes.push(`${nameOf(game, h.card)} returns attached to ${nameOf(game, onField(game, host).card)}.`);
      return;
    }
    case 'b192B-redouble': {
      const rows = (me.deck.battlefield || []).filter(c => c.token && !c.phasedOut && c.enteredTurn === game.turnNumber && isType(definitionFor(game, c), 'Creature'));
      const made = [];
      for (const c of rows) {
        run([{ kind: 'copy-of', bind: '__rd192B', amount: 1, tapped: true }], { __rd192B: c.instanceId });
        const id = (bindings.lastCreated || []).slice(-1)[0], at = id && onField(game, id);
        if (at && id !== c.instanceId && !made.includes(id)) { made.push(id); enterAttackingB130C(game, controllerId, at.card, bindings); }
      }
      if (made.length) run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'sacrifice-ids', ids: made }], requirements: [] }]);
      return;
    }
    case 'b192B-curio': {
      const id = bindings[effect.bind], h = id && onField(game, id);
      if (h) { notes.push(`${nameOf(game, h.card)} returns to its owner's hand.`); move(id, 'hand'); }
      return;
    }
    case 'b192B-starfall-pick': return;
    case 'b192B-starfall': {
      const id = bindings[effect.bind], at = id && locateCardInGame(game, id);
      if (at?.zone !== 'graveyard') return;
      move(id, 'battlefield', { controllerId });
      notes.push(`${nameOf(game, at.card)} returns to the battlefield.`);
      return;
    }
    case 'b192B-cunning': {
      const n = (me.statuses || []).includes('Monarch') ? 10 : 2;
      for (const id of bindings[effect.bind] || []) if (playerOf(game, id)) run([{ kind: 'mill', scope: 'you', amount: n }], null, id);
      return;
    }
    case 'b192B-imprint': {
      const id = bindings.eventCard;
      if (!bindings[effect.bind] || !id || locateCardInGame(game, id)?.zone !== 'graveyard') return;
      const others = exiledWith(game, bindings.sourceId).map(c => c.instanceId);
      notes.push(`${nameOf(game, locateCardInGame(game, id).card)} is exiled with it.`);
      move(id, 'exile');
      for (const other of others) if (other !== id && locateCardInGame(game, other)?.zone === 'exile') move(other, 'graveyard');
      return;
    }
    case 'b192B-vat': {
      const id = bindings[effect.bind], at = id && locateCardInGame(game, id);
      const d = at?.zone === 'exile' ? copyableDef(game, at.card) : null;
      if (!d) { notes.push('There is no card exiled with it to copy.'); return; }
      run([{ kind: 'create-token', amount: 1, name: d.name, typeLine: `Token ${d.typeLine}`, oracleText: d.oracleText || '', power: d.power, toughness: d.toughness, keywords: d.keywords || [], colors: d.colors || [] }]);
      const made = (bindings.lastCreated || []).slice(-1)[0], t = made && onField(game, made);
      if (!t) return;
      t.card.temporaryEffects = [...(t.card.temporaryEffects || []), { kind: 'keyword', keyword: 'Haste', enabled: true }];
      run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'exile-ids', ids: [made] }], requirements: [] }]);
      return;
    }
    case 'b192B-pantlaza': {
      const a = bindings[effect.bind], src = onField(game, bindings.sourceId);
      if (!a) return;
      if (src) src.card.b192Bpant = game.turnNumber;
      run([{ kind: 'request-special', special: 'discover', amount: a.x }]);
      return;
    }
    case 'b192B-owner-casts': {
      const id = bindings[effect.bind], at = id && locateCardInGame(game, id);
      if (at?.zone !== 'exile') return;
      at.card.playPermission = { playerId: at.card.ownerId || at.player.playerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: true, free: false };
      return;
    }
    case 'b192B-thunderclap': {
      const x = (me.commanders || []).reduce((n, k) => n + Number(k.castCount || 0), 0);
      if (!x) { notes.push('You have not cast your commander: no copies.'); return; }
      me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b159A-next-copy', types: 'Instant|Sorcery', copies: x, expires: 'cleanup' }];
      notes.push(`The next instant or sorcery you cast this turn is copied ${x} time${x === 1 ? '' : 's'}.`);
      return;
    }
    case 'b192B-ant': {
      for (const id of bindings[effect.bind] || []) if (onField(game, id)) run([{ kind: 'counter', bind: '__ant192B', counter: '+1/+1', amount: 2 }, { kind: 'goad', bind: '__ant192B' }], { __ant192B: id });
      return;
    }
  }
}
