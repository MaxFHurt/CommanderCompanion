// Phase 14 batch 61 (agent C), third pass over by-hand cards (ranks ~12,350 and down). All code here; other files have only hook lines.
//  - Chandra, Bold Pyromancer: "<Name> deals N damage to target player and each creature (and planeswalker) they control."
//  - Soul Conduit, Axis of Mortality: "(You may have) two target players exchange life totals." (two different players; nothing happens if either life total can't change)
//  - Wand of Vertebrae: "Shuffle up to N target cards from your graveyard into your library."
//  - Tel-Jilad Stylus: "Put target <type> you own on the bottom of your library."
//  - Noble Benefactor, Boldwyr Heavyweights, Hired Giant: "each player / each opponent / each other player may search their library for a <type> card and
//    put it into their hand / onto the battlefield. Then each player who searched their library this way shuffles." (each asked about their OWN library;
//    a player who takes no card did not search, so does not shuffle)
import { definitionFor, moveCard } from './effects.js';
import { shuffleLibrary } from './deck.js';
import { lifeFixed } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const isSelfName = (name, sourceName) => { const full = String(sourceName || '').replace(/\u2019/g, "'"), short = full.split(',')[0].trim(); return !!name && (/^(?:this (?:creature|permanent|artifact|enchantment|card)|it)$/i.test(name) || name === full || name === short); };
const TYPES = ['creature', 'land', 'artifact', 'enchantment', 'instant', 'sorcery', 'planeswalker'];
const rotated = (game, controllerId) => { const all = (game.players || []).filter(x => !x.eliminated); const at = Math.max(0, all.findIndex(x => x.playerId === controllerId)); return [...all.slice(at), ...all.slice(0, at)]; };
const fitsType = (game, c, type) => type === 'card' || new RegExp(`\\b${type}\\b`, 'i').test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB171C(text, compileFn, sourceName) {
  const s = norm(text);
  let m;

  // ---- Chandra: damage to a target player and each creature (and planeswalker) THEY control.
  if ((m = s.match(/^(.+?) deals (\d+) damage to target (player|opponent) and each (creature|planeswalker|creature and planeswalker) they control\.?$/i)) && isSelfName(m[1], sourceName)) {
    const r = compileFn(`${m[1]} deals ${m[2]} damage to target ${m[3]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1 || r.requirements[0].bind !== r.effects[0].bind || !/^target (player|opponent)$/i.test(r.requirements[0].scope || '')) return null;
    const filter = /creature and planeswalker/i.test(m[4]) ? 'creature or planeswalker' : m[4].toLowerCase();
    return done([r.effects[0], { kind: 'damage-each', amount: Number(m[2]), filter, creatures: 'bound', creaturesBind: r.effects[0].bind, players: null, sourceName }], r.requirements);
  }

  // ---- Soul Conduit / Axis of Mortality: two (different) target players exchange life totals.
  if ((m = s.match(/^(you may have |have )?two target players exchange life totals\.?$/i))) {
    const may = !!m[1] && /may/i.test(m[1]);
    const req = [{ kind: 'player', bind: 'b171Cp0', scope: 'player', label: 'First target player' }, { kind: 'player', bind: 'b171Cp1', scope: 'player', label: 'Second target player', excludeBind: 'b171Cp0' }];
    const fx = [{ kind: 'b171C-swap-life', aBind: 'b171Cp0', bBind: 'b171Cp1' }];
    if (!may) return done(fx, req);
    return done([{ kind: 'condition', test: 'chosen', bind: 'b171Cmay', skip: 1 }, ...fx], [{ kind: 'yes-no', bind: 'b171Cmay', label: 'Have two target players exchange life totals?' }, ...req]);
  }

  // ---- Wand of Vertebrae: shuffle up to N target cards from your graveyard into your library.
  if ((m = s.match(/^shuffle up to (one|two|three|four|five|six|seven|\d+) target cards? from your graveyard into your library\.?$/i))) {
    const r = compileFn(`Return up to ${m[1]} target cards from your graveyard to your hand.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'graveyard-to-hand-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-multi' || r.requirements[0].filter) return null;
    return done([{ kind: 'b171C-shuffle-in', bind: r.effects[0].bind }], r.requirements);
  }

  // ---- Tel-Jilad Stylus: put target <permanent type> you own on the bottom of your library (it is yours, so "its owner's" = yours).
  if ((m = s.match(/^put target (permanent|creature|artifact|enchantment|land|nonland permanent) you own on the bottom of your library\.?$/i))) {
    const r = compileFn(`Put target ${m[1]} on the bottom of its owner's library.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'to-library' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.requirements[0].scope !== `target ${m[1].toLowerCase()}`) return null;
    return done(r.effects, [{ ...r.requirements[0], scope: `${r.requirements[0].scope} you own`, label: `${r.requirements[0].label} you own` }]);
  }

  // ---- each player / each opponent / each other player may search their library for a <type> card and put it into their hand / onto the battlefield.
  if ((m = s.match(/^(each player|each opponent|each other player) may search their library for an? (card|creature card|land card|artifact card|enchantment card) and put (?:that card|it) (into their hand|onto the battlefield)\. then each player who searched their library this way shuffles\.?$/i))) {
    const who = /player$/i.test(m[1]) && !/other/i.test(m[1]) ? 'all' : 'others', type = m[2].toLowerCase().replace(' card', '') || 'card', dest = /hand/i.test(m[3]) ? 'hand' : 'battlefield';
    const spec = { kind: 'b171C-each-search', bind: 'b171Csearch', who, type: type === 'card' ? 'card' : type, dest };
    if (!TYPES.includes(type) && type !== 'card') return null;
    return done([spec], [spec]);
  }
  return null;
}

export function applyB171C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (k === 'b171C-swap-life') {
    const a = game.players.find(p => p.playerId === bindings[effect.aBind]), b = game.players.find(p => p.playerId === bindings[effect.bBind]);
    if (!a || !b || a === b) { notes.push('Two different target players were not chosen: no life totals are exchanged.'); return true; }
    if (lifeFixed(game, a) || lifeFixed(game, b)) { notes.push("A life total can't change: no life totals are exchanged."); return true; }
    const la = Number(a.life || 0), lb = Number(b.life || 0);
    a.life = lb; b.life = la;
    notes.push(`${a.displayName} and ${b.displayName} exchange life totals.`);
    for (const [p, before] of [[a, la], [b, lb]]) {
      const d = Number(p.life || 0) - before;
      if (d) emit({ type: d > 0 ? 'life-gained' : 'life-lost', playerId: p.playerId, amount: Math.abs(d), sourceId: bindings.sourceId || null, controllerId });
    }
    return true;
  }
  if (k === 'b171C-shuffle-in') {
    const me = game.players.find(p => p.playerId === controllerId);
    let n = 0;
    for (const id of [].concat(bindings[effect.bind] || [])) {
      if (!(me?.deck?.graveyard || []).some(c => c.instanceId === id)) continue;
      moveCard(game, id, 'library', { onEvent: emit }); n++;
    }
    if (me) { shuffleLibrary(me.deck); emit({ type: 'library-shuffled', playerId: me.playerId, controllerId }); }
    notes.push(`${n} card${n === 1 ? '' : 's'} shuffled from the graveyard into the library.`);
    return true;
  }
  if (k === 'b171C-each-search') {
    const picks = bindings[effect.bind] || {};
    const searched = [];
    for (const q of rotated(game, controllerId)) {
      const id = picks[q.playerId], c = id && (q.deck?.remainingLibrary || []).find(x => x.instanceId === id);
      if (!c || !fitsType(game, c, effect.type)) continue;
      searched.push(q);
      if (effect.dest === 'hand') moveCard(game, id, 'hand', { onEvent: emit });
      else moveCard(game, id, 'battlefield', { controllerId: q.playerId, onEvent: emit });
      notes.push(`${q.displayName} takes ${definitionFor(game, c)?.name || 'a card'} from their library.`);
    }
    for (const q of searched) { shuffleLibrary(q.deck); emit({ type: 'library-shuffled', playerId: q.playerId, controllerId: q.playerId }); notes.push(`${q.displayName} shuffles their library.`); }
    if (!searched.length) notes.push('Nobody searched their library.');
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB171C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b171C-each-search') return false;
  const name = ctx?.sourceName || 'the ability', picks = {}, me = ctx?.player?.playerId;
  for (const q of rotated(game, me)) {
    if (req.who === 'others' && q.playerId === me) continue;
    const rows = (q.deck?.remainingLibrary || []).filter(c => fitsType(game, c, req.type));
    if (!rows.length) continue;
    const dest = req.dest === 'hand' ? 'into your hand' : 'onto the battlefield';
    const pick = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', private: true, title: `${name} — ${q.displayName}`,
      prompt: `${q.displayName}: you may search your library for ${req.type === 'card' ? 'a card' : `a ${req.type} card`} and put it ${dest}.`,
      options: rows.map(c => util.cardOption(game, c, q, 'In your library')), allowNone: true, noneLabel: 'None' }));
    if (rows.some(c => c.instanceId === pick)) picks[q.playerId] = pick;
  }
  bindings[req.bind] = picks;
  return true;
}
