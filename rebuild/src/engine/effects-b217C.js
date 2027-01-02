// Card rules batch 107 (agent C, seventh pass): the last by-hand rows of the popularity list. All code here; other files have only
// hook lines. Every reader matches its whole wording, so none can take over another card's line.
//  Harm's Way, Refraction Trap, Personal Incarnation, Siege of Towers, Muse Vessel, Arcum's Weathervane, Halfdane,
//  Ertai's Familiar, Winter's Night, Barbarian Guides, Giant Slug.
import { definitionFor, locateCardInGame, exiledWith } from './effects.js';
import { applyPermitB114 } from './effects-b114.js';
import { effectivePower, effectiveToughness } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.(?=["']?$)/, '').toLowerCase();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const LAND_TYPE_OPTIONS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Cave', 'Desert', 'Gate', 'Lair', 'Locus', 'Mine', 'Planet', 'Power-Plant', 'Sphere', 'Tower', 'Town', "Urza's"];
const BASIC_TYPES = LAND_TYPE_OPTIONS.slice(0, 5);

const HARM = 'the next 2 damage that a source of your choice would deal to you and/or permanents you control this turn is dealt to any target instead';
const TRAP = /^prevent the next 3 damage that a source of your choice would deal to you and\/or permanents you control this turn\. if damage is prevented this way, refraction trap deals that much damage to any target$/;
const INCARNATION = 'the next 1 damage that would be dealt to this creature this turn is dealt to its owner instead. only this creature\'s owner may activate this ability';
const SIEGE = /^target mountain becomes a 3\/1 creature\. it's still a land$/;
const MUSE = 'choose a card exiled with this artifact. you may play that card this turn';
const HALFDANE = /^(?:halfdane|this creature|test card)'s base power and toughness become equal to the power and toughness of target creature other than (?:halfdane|this creature|test card) until the end of your next upkeep$/;
const FAMILIAR = /^until your next upkeep, (?:this creature|ertai's familiar|test card) can't phase out$/;
const GUIDES = 'choose a land type. target creature you control gains snow landwalk of the chosen type until end of turn. return that creature to its owner\'s hand at the beginning of the next end step';
const SLUG = /^at the beginning of your next upkeep, choose a basic land type\. (?:this creature|giant slug|test card) gains landwalk of the chosen type until the end of that turn$/;

/** Whole-text readers. Returns a compile result or null. */
export function wholeB217C(text, compileFn, sourceName = '') {
  const s = norm(text), name = String(sourceName || '');
  if (!s) return null;
  // Harm's Way, Refraction Trap: one shield of N over you and your permanents, against one chosen source.
  if (s === HARM || TRAP.test(s)) {
    const t = compileFn('Test Card deals 1 damage to any target.');
    if (!ok(t) || t.requirements.length !== 1) return null;
    const q = t.requirements[0];
    return done([{ kind: 'b217C-redirect-mine', srcBind: 'srcB217C', toBind: q.bind, amount: TRAP.test(s) ? 3 : 2, trap: TRAP.test(s) }],
      [{ ...q, label: 'any target (the damage goes there)' }, { kind: 'b110-pick-source', bind: 'srcB217C', colors: [], label: 'a source of damage' }]);
  }
  if (s === INCARNATION && name === 'Personal Incarnation') return done([{ kind: 'b217C-to-owner' }]);
  if (s === 'its owner loses half their life, rounded up' && name === 'Personal Incarnation') {
    const r = compileFn('Target player loses half their life, rounded up.');
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'life' && r.requirements.length === 1
      ? done([{ kind: 'b217C-owner-half', fx: r.effects[0], playerBind: r.requirements[0].bind }]) : null;
  }
  // Siege of Towers.
  if (SIEGE.test(s)) {
    const r = compileFn('Target land becomes a 3/1 creature. It\'s still a land.');
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'animate' && r.requirements.length === 1
      ? done(r.effects, [{ ...r.requirements[0], scope: 'target mountain', label: 'target Mountain' }]) : null;
  }
  // Muse Vessel.
  if (s === MUSE && name === 'Muse Vessel') return done([{ kind: 'b217C-muse', bind: 'museB217C' }], [{ kind: 'linked-target', bind: 'museB217C', label: 'a card exiled with this artifact' }]);
  // Arcum's Weathervane.
  if (s === 'target snow land is no longer snow' || s === 'target nonsnow basic land becomes snow') {
    const on = s.endsWith('becomes snow');
    const r = compileFn(on ? 'Destroy target nonsnow basic land.' : 'Destroy target snow land.');
    return ok(r) && r.requirements.length === 1 ? done([{ kind: 'b217C-snow', bind: r.requirements[0].bind, on }], r.requirements) : null;
  }
  // Halfdane.
  if (HALFDANE.test(s)) {
    const r = compileFn('Destroy another target creature.');
    return ok(r) && r.requirements.length === 1 && r.requirements[0].notSource
      ? done([{ kind: 'b217C-copy-pt', bind: r.requirements[0].bind }], [{ ...r.requirements[0], label: 'target creature other than this one' }]) : null;
  }
  // Ertai's Familiar.
  if (FAMILIAR.test(s)) return done([{ kind: 'b217C-no-phase' }]);
  // Barbarian Guides.
  if (s === GUIDES) {
    const r = compileFn('Target creature you control gains flying until end of turn. Return that creature to its owner\'s hand at the beginning of the next end step.');
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'grant-keyword' || r.effects[1].kind !== 'delay' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b217C-snowwalk', bind: r.effects[0].bind, choiceBind: 'walkB217C' }, r.effects[1]],
      [...r.requirements, { kind: 'choose-text', bind: 'walkB217C', options: LAND_TYPE_OPTIONS, label: 'Choose a land type' }]);
  }
  // Giant Slug: the type is chosen when the delayed ability resolves.
  if (SLUG.test(s)) {
    const r = compileFn('At the beginning of your next upkeep, draw a card.');
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'delay'
      ? done([{ ...r.effects[0], effects: [{ kind: 'b217C-slug', bind: 'slugB217C' }] }]) : null;
  }
  return null;
}

/** ops.js: choices made as the ability resolves. */
export function gatherB217C(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => x?.kind === 'b217C-slug')) {
    bindings[e.bind] = null;
    if (!onField(game, bindings.sourceId)) continue;
    const source = top.name || top.sourceName || 'Giant Slug';
    bindings[e.bind] = ask('b217C:slug', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: 'Choose a basic land type.', options: BASIC_TYPES.map(t => ({ id: t, label: t })) }));
  }
}

const giveWalk = (h, keyword) => { h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'keyword', keyword, enabled: true, expires: 'cleanup' }]; };

/** Apply a b217C-* effect. */
export function applyB217C(game, controllerId, effect, bindings, notes, run) {
  const me = playerOf(game, controllerId);
  const nameOf = c => definitionFor(game, c)?.name || 'The permanent';
  switch (effect.kind) {
    case 'b217C-redirect-mine': {
      const src = bindings[effect.srcBind], to = bindings[effect.toBind];
      if (!src || !to) { notes.push('No source or no target was chosen, so nothing is redirected.'); return; }
      // The Trap deals the prevented damage itself (and prevents it even if its target is gone); Harm's Way moves the same damage.
      const b179B = effect.trap ? { to, controllerId, keep: true, dealer: bindings.sourceId || bindings.spellCardId || null } : { to, controllerId };
      game.damagePrevention = [...(game.damagePrevention || []), { expires: 'cleanup', anyTarget: true, amount: effect.amount, sourceId: src, b127A: { ownerId: controllerId }, b179B }];
      notes.push(`The next ${effect.amount} damage that source would deal to you or your permanents this turn is ${effect.trap ? 'prevented and dealt to the target by Refraction Trap' : 'dealt to the target instead'}.`);
      return;
    }
    case 'b217C-to-owner': {
      const h = onField(game, bindings.sourceId);
      if (!h) return;
      if (h.card.ownerId !== controllerId) { notes.push('Only this creature’s owner may activate this ability.'); return; }
      game.damagePrevention = [...(game.damagePrevention || []), { expires: 'cleanup', targetId: h.card.instanceId, amount: 1, b179B: { to: h.card.ownerId, controllerId } }];
      notes.push(`The next 1 damage to ${nameOf(h.card)} this turn is dealt to its owner instead.`);
      return;
    }
    case 'b217C-owner-half': {
      const card = locateCardInGame(game, bindings.sourceId)?.card;
      if (card?.ownerId) run([effect.fx], { [effect.playerBind]: card.ownerId });
      return;
    }
    case 'b217C-muse': {
      const id = bindings[effect.bind];
      if (!id || !exiledWith(game, bindings.sourceId).some(c => c.instanceId === id)) { notes.push('There is no card exiled with this artifact.'); return; }
      applyPermitB114(game, controllerId, { kind: 'b114-permit', until: 'turn', castOnly: false, free: false, anyMana: false }, { sourceId: bindings.sourceId, lastMoved: [id] }, notes);
      return;
    }
    case 'b217C-snow': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) { notes.push('The target is no longer on the battlefield.'); return; }
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []).filter(e => e?.kind !== 'b217C-snow'), { kind: 'b217C-snow', on: !!effect.on, expires: null }];
      notes.push(`${nameOf(h.card)} ${effect.on ? 'becomes snow' : 'is no longer snow'}.`);
      return;
    }
    case 'b217C-copy-pt': {
      const me2 = onField(game, bindings.sourceId), it = onField(game, bindings[effect.bind]);
      if (!me2 || !it) return;
      const d = definitionFor(game, it.card);
      const power = Number(effectivePower(it.card, d, game)), toughness = Number(effectiveToughness(it.card, d, game));
      me2.card.temporaryEffects = [...(me2.card.temporaryEffects || []), { kind: 'animate', power: String(power), toughness: String(toughness), addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'b217C-upkeep-end', b217C: { by: controllerId, since: game.turnNumber } }];
      notes.push(`${nameOf(me2.card)} has base power and toughness ${power}/${toughness} until the end of your next upkeep.`);
      return;
    }
    case 'b217C-no-phase': {
      const h = onField(game, bindings.sourceId);
      if (!h) return;
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'b217C-no-phase', expires: 'b217C-upkeep-start', b217C: { by: controllerId, since: game.turnNumber } }];
      notes.push(`${nameOf(h.card)} can’t phase out until your next upkeep.`);
      return;
    }
    case 'b217C-snowwalk': {
      const h = onField(game, bindings[effect.bind]), type = bindings[effect.choiceBind];
      if (!h || !type) return;
      giveWalk(h, `snow ${String(type).toLowerCase()}walk`);
      notes.push(`${nameOf(h.card)} gains snow ${String(type).toLowerCase()}walk until end of turn.`);
      return;
    }
    case 'b217C-slug': {
      const h = onField(game, bindings.sourceId), type = bindings[effect.bind];
      if (!h || !BASIC_TYPES.includes(type) || !me) return;
      giveWalk(h, `${type.toLowerCase()}walk`);
      notes.push(`${nameOf(h.card)} gains ${type.toLowerCase()}walk until end of turn.`);
      return;
    }
    default:
  }
}

/** flow.js setPhase: "until your next upkeep" ends as that upkeep begins, "until the end of your next upkeep" as it ends. */
export function phaseB217C(game, from, to) {
  const ends = to === 'upkeep' ? 'b217C-upkeep-start' : from === 'upkeep' ? 'b217C-upkeep-end' : null;
  if (!ends) return;
  for (const p of game.players || []) for (const c of [...(p.deck?.battlefield || []), ...(p.deck?.phasedOut || [])]) {
    if (!c.temporaryEffects?.some(e => e?.expires === ends)) continue;
    c.temporaryEffects = c.temporaryEffects.filter(e => !(e?.expires === ends && e.b217C.by === game.activePlayerId && game.turnNumber > e.b217C.since));
  }
}

/** flow.js / effects-catalog.js: Ertai's Familiar after "{U}: … can't phase out". */
export function noPhaseOutB217C(card) { return !!card?.temporaryEffects?.some(e => e?.kind === 'b217C-no-phase'); }

/** overlay.js: Arcum's Weathervane adds or removes the Snow supertype. */
export function snowB217C(def, card) {
  const e = def && card?.temporaryEffects?.find(x => x?.kind === 'b217C-snow');
  if (!e) return def;
  const [left, ...right] = String(def.typeLine || '').split('—');
  const words = left.trim().split(/\s+/).filter(w => w && w !== 'Snow');
  if (e.on) words.splice(words[0] === 'Basic' || words[0] === 'Legendary' ? 1 : 0, 0, 'Snow');
  return { ...def, typeLine: [words.join(' '), ...right.map(r => r.trim())].join(' — ') };
}

/** transactions.js, every tap for mana: Winter's Night keeps a snow land tapped through its controller's next untap step.
 *  (The extra mana is a mana-extras.js pattern.) */
export function snowTapB217C(game, card) {
  const d = definitionFor(game, card), type = String(d?.typeLine || '').split('//')[0];
  if (!/\bLand\b/.test(type) || !/\bSnow\b/.test(type)) return;
  if (!(game.players || []).some(p => (p.deck?.battlefield || []).some(c => /Whenever a player taps a snow land for mana, [^\n]*That land doesn't untap during its controller's next untap step/i.test(String(definitionFor(game, c)?.oracleText || '').replace(/\u2019/g, "'"))))) return;
  if (card.temporaryEffects?.some(e => e?.kind === 'skip-next-untap')) return;
  card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'skip-next-untap' }];
}

/** casting.js: Refraction Trap's "If an opponent cast a red instant or sorcery spell this turn, you may pay {W} …". Returns
 *  true / false for that condition, null for any other. */
export function trapB217C(game, playerId, cond) {
  if (!/^an opponent cast a red instant or sorcery spell this turn$/i.test(String(cond || '').trim())) return null;
  return (game.players || []).some(p => p.playerId !== playerId && (p.counters?.castThisTurn || []).some(x => (x.colors || []).includes('R') && /\b(?:Instant|Sorcery)\b/.test(String(x.typeLine || ''))));
}
