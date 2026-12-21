// Phase 15 batch 51 (agent C): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Pyrewild Shaman / Blood Operative / Auntie's Snitch: "if this card is in your graveyard, you may pay {3}. If you do, return this card to your hand" (the card returns FROM the graveyard)
//  - Gigapede: "if this card is in your graveyard, you may discard a card. If you do, return this card to your hand"
//  - Woebringer Demon: "that player sacrifices a creature of their choice. If the player can't, sacrifice this creature."
//  - Sin Collector / Thought-Knot Seer / Castigate / Lifebane Zombie / Appetite for Brains ...: "You choose a <filter> card from it and exile that card."
//  - Lost in Space / Unlucky Drop / Run Out of Town ...: "<Target X>'s owner puts it on their choice of the top or bottom of their library" (the OWNER is asked)
//  - Argothian Wurm / Shivan Wumpus / Prowling Pangolin / Carrion Rats / Carrion Wurm: "any player may sacrifice … / exile … from their graveyard. If a player does, …"
//  - Accursed Horde / Unraveling Mummy / Ogre Errant: "target attacking <Type> gains <keyword> until end of turn"
//  - Glowspore Shaman / Sequestered Stash / Halo-Charged Skaab: "you may put a <type> card from your graveyard on top of your library"
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const cap = s => s.replace(/^\w/, c => c.toUpperCase());
const isSelf = (w, sourceName) => { const x = String(w || '').toLowerCase(), n = String(sourceName || '').toLowerCase(); return /^(?:this (?:creature|permanent|card|artifact|enchantment))$/.test(x) || (!!n && (x === n || x === n.split(',')[0].trim())); };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB161C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // ---- Pyrewild Shaman, Blood Operative, Auntie's Snitch: the card comes back FROM the graveyard ----
  if ((m = s.match(/^if this card is in your graveyard, (.*)return this card to your hand\.?$/i)) && !/directly above/i.test(s)) {
    if (/^you may discard a card\. if you do, $/i.test(m[1])) {   // Gigapede: the discard is a hand pick
      const bind = 'discB161C';
      return done([{ kind: 'condition', test: 'b113-src-zone', zone: 'graveyard', skip: 2 }, { kind: 'b160C-hand-pick', bind, mode: 'discard', skip: 1 }, { kind: 'return-self-hand', fromGraveyard: true }],
        [{ kind: 'hand-card', bind, filter: '', label: 'a card to discard (to return this card to your hand)' }]);
    }
    const r = compileFn(`If this card is in your graveyard, ${m[1]}return this card from your graveyard to your hand.`, { sourceName });
    const fx = r?.effects || [];
    if (!ok(r) || fx[0]?.kind !== 'condition' || fx[0].test !== 'b113-src-zone' || fx[fx.length - 1]?.kind !== 'return-self-hand' || !fx[fx.length - 1].fromGraveyard || r.requirements.length) return null;
    if (!/^(?:you may (?:pay (?:\{[^}]+\})+|pay \d+ life)\. if you do, |you may )$/i.test(m[1])) return null;
    return done(fx);
  }

  // ---- Woebringer Demon: that player sacrifices; if they can't, sacrifice this creature ----
  if ((m = s.match(/^that player sacrifices a creature of their choice\. if the player can'?t, sacrifice (this creature|[^.]+)\.?$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn('That player sacrifices a creature of their choice.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'sacrifice-many' || r.effects[0].playerBind !== 'eventPlayer' || r.effects[0].filter !== 'creature') return null;
    return done([{ kind: 'b161C-sac-or-self', playerBind: 'eventPlayer', filter: 'creature' }, ...r.effects], r.requirements);
  }

  // ---- "You choose a <filter> card from it and exile that card." (reveal-hand pick) ----
  if (/\byou choose (?:an? |one )?[a-z ,/'-]*?card from it(?: with mana value \d+ or (?:less|greater))? and exile that card\b/i.test(s)) {
    const t = s.replace(/\b(you choose (?:an? |one )?[a-z ,/'-]*?card from it(?: with mana value \d+ or (?:less|greater))?) and exile that card\b/i, '$1. Exile that card');
    const r = compileFn(t, { sourceName });
    const pick = (r?.effects || []).find(e => e.kind === 'hand-pick-move');
    if (!ok(r) || !pick || pick.to !== 'exile' || pick.untilLeaves) return null;
    return r;
  }

  // ---- "<Target>'s owner puts it on their choice of the top or bottom of their library." ----
  if ((m = s.match(/^(?:the owner of (target [a-z ,'-]+?)|(target [a-z ,'-]+?)'s owner) puts it on their choice of the top or bottom of their library\.?((?: surveil 1\.?)?)$/i))) {
    const tgt = m[1] || m[2];
    if (/\bspell\b|\bcard in a graveyard\b/i.test(tgt)) return null;
    const r = compileFn(`Return ${tgt} to its owner's hand.`, { sourceName });
    const b = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || b.kind !== 'bounce' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    let tail = { effects: [], requirements: [] };
    if (m[3]) { tail = compileFn('Surveil 1.', { sourceName }); if (!ok(tail)) return null; }
    return done([{ kind: 'b161C-owner-library', bind: b.bind, choiceBind: 'tbB161C' }, ...tail.effects],
      [...r.requirements, { kind: 'b161C-owner-top-bottom', bind: 'tbB161C', targetBind: b.bind, label: 'top or bottom of their library' }, ...tail.requirements]);
  }

  // ---- "Any player may sacrifice N <type> of their choice / exile N cards from their graveyard. If a player does, <effect>" ----
  if ((m = s.match(/^any player may (sacrifice (a|an|one|two|three) (creature|land)s? of their choice|exile (a|one|two|three) cards? from their graveyard)\. if a player does, (.+)$/i))) {
    const sac = /^sacrifice/i.test(m[1]);
    const n = NUMW[(sac ? m[2] : m[4]).toLowerCase()];
    const inner = compileFn(cap(m[5].replace(/\.?$/, '.')), { sourceName });
    const fx = inner?.effects || [];
    if (!ok(inner) || inner.requirements.length || fx.length !== 1 || !['source-to-library-top', 'sacrifice', 'no-combat-damage'].includes(fx[0].kind) || (fx[0].kind === 'sacrifice' && fx[0].bind !== 'sourceId')) return null;
    const bind = 'anyB161C';
    // (the older 'source-to-library-top' does not honour a skip, so this card gets its own kind)
    return done([{ kind: 'b161C-any-player', bind, skip: fx.length }, ...fx.map(e => e.kind === 'source-to-library-top' ? { kind: 'b161C-self-top' } : e)],
      [{ kind: 'b161C-any-player', bind, how: sac ? 'sacrifice' : 'exile', n, type: sac ? m[3].toLowerCase() : null, label: sac ? `sacrifice ${n} ${m[3].toLowerCase()}${n > 1 ? 's' : ''}` : `exile ${n} card${n > 1 ? 's' : ''} from your graveyard` }]);
  }

  // ---- "Target attacking <Type> gains <keyword> until end of turn" (the scope carries "attacking" AFTER the type, where requirements.js reads both) ----
  if ((m = s.match(/^(another )?target attacking ([a-z]+) (gains .+)$/i))) {
    const ty = cap(m[2].toLowerCase());
    if (!CREATURE_TYPES.includes(ty)) return null;
    const r = compileFn(`${m[1] ? 'Another target' : 'Target'} ${ty} creature ${m[3]}`, { sourceName });
    const rq = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || rq.kind !== 'target' || !/^(?:another )?target [a-z]+ creature$/i.test(rq.scope) || r.effects.length !== 1 || r.effects[0].kind !== 'grant-keyword') return null;
    return done(r.effects, [{ ...rq, scope: `${rq.scope} attacking`, label: `${m[1] ? 'another ' : ''}attacking ${ty}` }]);
  }

  // ---- "[Mill N cards.] You may put a <type> card from your graveyard on top of your library." (a pick as it resolves; cards about to be milled are offered too) ----
  if ((m = s.match(/^(?:((?:mill|each player mills) (a|one|two|three|four|five|\d+) cards?)\. then |((?:mill|each player mills) (a|one|two|three|four|five|\d+) cards?)\. )?you may put an? ([a-z, ]+?) card from your graveyard on top of your library\.?$/i))) {
    const pre = m[1] || m[3], nWord = (m[2] || m[4] || '').toLowerCase();
    const types = m[5].toLowerCase().split(/,? or |, /).map(x => x.trim()).filter(Boolean);
    if (!types.length || !types.every(t => ['artifact', 'creature', 'land', 'enchantment', 'instant', 'sorcery', 'planeswalker', 'battle'].includes(t))) return null;
    let mill = { effects: [], requirements: [] }, n = 0;
    if (pre) {
      mill = compileFn(`${cap(pre)}.`, { sourceName });
      n = NUMW[nWord] ?? Number(nWord);
      if (!ok(mill) || mill.effects.length !== 1 || mill.effects[0].kind !== 'mill' || mill.effects[0].amount !== n || mill.requirements.length) return null;
    }
    const bind = 'gyTopB161C';
    return done([...mill.effects, { kind: 'b161C-gy-top', bind }], [{ kind: 'b161C-gy-pick', bind, types, plusMill: n, label: `${types.join(', ')} card from your graveyard to put on top of your library` }]);
  }
  return null;
}

const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);

/** Applies a b161C-* effect. Returns true if handled. */
export function applyB161C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b161C-')) return false;
  if (k === 'b161C-sac-or-self') {
    const p = playerOf(game, bindings[effect.playerBind]);
    const can = !!p && (p.deck?.battlefield || []).some(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0]));
    if (!can) {   // "If the player can't": the sacrifice below does nothing
      const hit = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
      if (hit && hit.zone === 'battlefield') { moveCard(game, hit.card.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: emitFx }); notes.push(`${p?.displayName || 'The player'} can't, so ${nameOf(game, hit.card)} is sacrificed.`); }
    }
    return true;
  }
  if (k === 'b161C-owner-library') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
    const nm = nameOf(game, hit.card), pos = bindings[effect.choiceBind] === 'top' ? 'top' : 'bottom';
    moveCard(game, id, 'library', { position: pos, onEvent: emitFx });
    notes.push(`${nm} is put on the ${pos} of its owner's library.`);
    return true;
  }
  if (k === 'b161C-self-top') {
    const hit = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (hit && hit.zone === 'battlefield') { moveCard(game, hit.card.instanceId, 'library', { position: 'top', onEvent: emitFx }); notes.push(`${nameOf(game, hit.card)} goes on top of its owner's library.`); }
    return true;
  }
  if (k === 'b161C-gy-top') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'graveyard' || hit.player?.playerId !== controllerId) { bindings.__notDone = true; notes.push('No card was put on top of the library.'); return true; }
    moveCard(game, id, 'library', { position: 'top', onEvent: emitFx });
    bindings.__notDone = false;
    notes.push(`${nameOf(game, hit.card)} is put on top of your library.`);
    return true;
  }
  if (k === 'b161C-any-player') {
    const got = bindings[effect.bind];
    if (!got || !got.playerId) { bindings.skipEffects = effect.skip || 0; bindings.__notDone = true; notes.push('No player did it.'); return true; }
    const p = playerOf(game, got.playerId);
    for (const id of got.ids || []) {
      const hit = locateCardInGame(game, id);
      if (!hit) continue;
      if (got.how === 'sacrifice') { if (hit.zone === 'battlefield') { moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emitFx }); notes.push(`${p?.displayName} sacrifices ${nameOf(game, hit.card)}.`); } }
      else if (hit.zone === 'graveyard') { moveCard(game, id, 'exile', { onEvent: emitFx }); notes.push(`${p?.displayName} exiles ${nameOf(game, hit.card)} from their graveyard.`); }
    }
    bindings.__notDone = false;
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB161C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b161C-owner-top-bottom') {
    const id = bindings[req.targetBind], hit = id && locateCardInGame(game, id);
    const owner = hit && playerOf(game, hit.card.ownerId || hit.player?.playerId);
    if (!hit || !owner) { bindings[req.bind] = 'bottom'; return true; }
    const nm = nameOf(game, hit.card);
    const pick = ask(key, () => ({ ...base, playerId: owner.playerId, cancellable: false, kind: 'choose-one', title: `${ctx?.sourceName || 'The spell'} — ${owner.displayName}`, prompt: `Put ${nm} on the top or the bottom of your library?`,
      options: [{ id: 'top', label: 'Top of your library' }, { id: 'bottom', label: 'Bottom of your library' }] }));
    bindings[req.bind] = pick === 'top' ? 'top' : 'bottom';
    return true;
  }
  if (req.kind === 'b161C-gy-pick') {
    const me = ctx?.player;
    const fits = c => { const tl = String(util.defOf(game, c)?.typeLine || '').split('\u2014')[0].toLowerCase(); return req.types.some(t => tl.includes(t)); };
    const rows = [...(me?.deck?.graveyard || []).filter(fits).map(c => util.cardOption(game, c, me, 'In your graveyard')),
      ...(req.plusMill ? (me?.deck?.remainingLibrary || []).slice(0, req.plusMill).filter(fits).map(c => util.cardOption(game, c, me, 'You mill this')) : [])];
    if (!rows.length) { bindings[req.bind] = null; return true; }
    bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: `You may choose a ${req.label}.`, options: rows, allowNone: true, noneLabel: 'None' }));
    return true;
  }
  if (req.kind === 'b161C-any-player') {
    const me = ctx?.player, order = game.players || [], at = Math.max(0, order.findIndex(p => p.playerId === me?.playerId));
    const ring = order.map((_, i) => order[(at + i) % order.length]).filter(p => p && !p.eliminated);   // turn order, starting with you
    const name = ctx?.sourceName || 'the spell';
    const src = bindings.sourceId;
    bindings[req.bind] = null;
    for (const q of ring) {
      const pool = req.how === 'sacrifice'
        ? (q.deck?.battlefield || []).filter(c => new RegExp(`\\b${req.type}\\b`, 'i').test(String(util.defOf(game, c)?.typeLine || '').split('\u2014')[0]))
        : (q.deck?.graveyard || []);
      if (pool.length < req.n) continue;   // can't
      const yes = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `Do you want to ${req.label}? If you do, ${name}'s effect happens.`,
        options: [{ id: 'do', label: `Yes: ${req.label}` }, { id: 'no', label: 'No' }] }));
      if (yes !== 'do') continue;
      let ids;
      if (pool.length === req.n) ids = pool.map(c => c.instanceId);
      else {
        const opt = c => util.cardOption(game, c, q, req.how === 'sacrifice' ? 'Sacrifice this' : 'Exile this');
        ids = req.n === 1 ? [ask(`${key}:${q.playerId}:pick`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `Choose a card to ${req.how}.`, options: pool.map(opt) }))]
          : [].concat(ask(`${key}:${q.playerId}:pick`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: `${name} — ${q.displayName}`, prompt: `Choose ${req.n} cards to ${req.how}.`, options: pool.map(opt), min: req.n, max: req.n })));
      }
      bindings[req.bind] = { playerId: q.playerId, how: req.how, ids: ids.filter(Boolean) };
      break;
    }
    void src;
    return true;
  }
  return false;
}
