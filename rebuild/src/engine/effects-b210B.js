// Card rules batch 100 (agent B): single cards from the sixth pass (tests/node/b404.mjs).
// Kruge, Break Open, Smoke Teller, Aven Soulgazer, Rysorian Badger, Shadowbane, Bone Mask, Reverberation, Reverse Polarity,
// Suffocation, Samite Alchemist, Balduvian Hydra, Quenchable Fire, Giant Albatross, Search the City.
// Every reader matches its whole wording, so none can take over another card's line.
import { moveCard, locateCardInGame, definitionFor, exiledWith, preventDamage } from './effects.js';
import { planMana, playerManaAvailability } from './rules.js';
import { payMana } from './transactions.js';
import { lifeGainAmount } from './replacements.js';

const norm = t => String(t || '').replace(/\u2019/g, "'").replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const headOf = d => String(d?.typeLine || '').split(' // ')[0].split('—')[0];
const say = (game, text) => game.log?.unshift?.({ text, turn: game.turnNumber, at: new Date().toISOString() });
const lifeLocked = p => Boolean(p?.lifeTotalCantChange || p?.protectionFromEverything);

// --- What dealt damage this turn ---------------------------------------------------------------------------------------------------
const tally = game => {
  if (game.damageB210B?.turn !== game.turnNumber) game.damageB210B = { turn: game.turnNumber, artifact: {}, red: {}, by: {} };
  return game.damageB210B;
};
// A spell on the stack, or the one resolving now (transactions.js keeps it in __resolvingFull: it is in no zone while it resolves).
const spellObj = (game, id) => (game.stack || []).find(s => s.card?.instanceId === id) || (game.__resolvingFull?.card?.instanceId === id ? game.__resolvingFull : null);
const sourceCard = (game, id) => (id ? spellObj(game, id)?.card || locateCardInGame(game, id)?.card : null);
const sourceController = (game, id) => {
  const spell = spellObj(game, id);
  if (spell) return spell.controllerId;
  const h = id && locateCardInGame(game, id);
  return h ? (h.card.controllerId || h.player?.playerId) : null;
};
/** effects.js preventDamage and combat.js: `amount` damage from this source is really dealt to this player or permanent. */
export function noteDamageB210B(game, targetId, sourceId, amount) {
  const card = amount > 0 && sourceCard(game, sourceId);
  if (!card) return;
  const t = tally(game), def = definitionFor(game, card);
  if (playerOf(game, targetId)) {
    if (/\bArtifact\b/.test(headOf(def))) t.artifact[targetId] = Number(t.artifact[targetId] || 0) + amount;
    if (/\b(?:Instant|Sorcery)\b/.test(headOf(def)) && (def?.colors || []).includes('R')) t.red[targetId] = { controllerId: sourceController(game, sourceId) || card.controllerId || card.ownerId };
  }
  else if (!(t.by[targetId] || []).includes(sourceId)) (t.by[targetId] = t.by[targetId] || []).push(sourceId);
}
/** rules.js: "Cast this spell only if you were dealt damage this turn by a red instant or sorcery spell." */
export function redSpellHitB210B(game, playerId) { return game?.damageB210B?.turn === game?.turnNumber && !!game.damageB210B.red[playerId]; }

// --- Shields from a chosen source (game.damagePrevention) ---------------------------------------------------------------------------
const eventKey = game => `${game.turnNumber}:${Number(game.damageSeqB210B || 0)}`;
/** effects.js (each instruction) and combat.js (each damage step): a new damage event. Counted only while such a shield exists. */
export function tickB210B(game) { if (game.damagePrevention?.some(s => s.b210B?.kind === 'bane')) game.damageSeqB210B = Number(game.damageSeqB210B || 0) + 1; }
/** effects-b111.js shieldFitsB111: does this shield cover damage to `targetId` now? */
export function shieldFitsB210B(game, shield, targetId) {
  const x = shield.b210B;
  if (x.kind === 'reverb') { const to = sourceController(game, shield.sourceId) || x.controllerId; return !!to && to !== targetId && !playerOf(game, to)?.eliminated; }
  // Shadowbane is "the next time": everything that source deals at once (one instruction, or one combat damage step) and no more.
  if (x.used && x.used !== eventKey(game)) { shield.amount = 0; return false; }
  if (targetId === x.playerId) return true;
  const h = onField(game, targetId);
  return !!h && ctrlOf(h) === x.playerId && /\bCreature\b/.test(headOf(definitionFor(game, h.card)));
}
/** preventDamage / combat damage: what happens with the damage a b210B shield stopped. */
export function preventedB210B(game, shield, sourceId, used) {
  const x = shield.b210B;
  if (!x || used <= 0) return;
  if (x.kind === 'reverb') {
    const to = playerOf(game, sourceController(game, sourceId) || x.controllerId);
    const dealt = to ? preventDamage(game, to.playerId, used, sourceId) : 0;
    if (dealt && !lifeLocked(to)) { to.life = Math.max(0, Number(to.life || 0) - dealt); say(game, `${dealt} damage is dealt to ${to.displayName} instead (${x.source}).`); }
    return;
  }
  const p = playerOf(game, x.playerId);
  if (x.kind === 'bane') {
    x.used = eventKey(game);
    const black = (definitionFor(game, sourceCard(game, sourceId))?.colors || []).includes('B');
    if (black && p) { const n = lifeGainAmount(game, x.playerId, used); if (n > 0) { p.life = Number(p.life || 0) + n; say(game, `${p.displayName} gains ${n} life (${x.source}).`); } }
  }
  if (x.kind === 'mask' && p) {
    const top = (p.deck?.remainingLibrary || []).slice(0, used).map(c => c.instanceId);
    for (const id of top) moveCard(game, id, 'exile');
    if (top.length) say(game, `${p.displayName} exiles ${top.length} card${top.length === 1 ? '' : 's'} from the top of their library (${x.source}).`);
  }
}

// --- Readers --------------------------------------------------------------------------------------------------------------------
/** Whole-text readers, tried before the sentence-by-sentence compiler. */
export function wholeB210B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const me = sourceName.toLowerCase();
  const l = s.toLowerCase().replace(/\bself\b/g, me);
  const is = n => me === n.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  const target = (scope, label = scope) => ({ kind: 'target', bind: 'target0', scope, label });
  const source = { kind: 'b110-pick-source', bind: 'sourceB210B', colors: [], label: 'a source of damage' };

  if (l === 'attacking klingons you control get +1/+1 until end of turn')
    return done([{ kind: 'pump-each', scope: 'you', filter: 'b120B:Klingons~att', power: 1, toughness: 1, expires: 'cleanup' }]);
  if (l === 'turn target face-down creature an opponent controls face up')
    return done([{ kind: 'b157B-turn-face-up', bind: 'target0' }], [target('target face-down creature an opponent controls')]);
  if (l === 'look at target face-down creature')
    return done([{ kind: 'b210B-look', bind: 'target0', pickBind: 'lookB210B' }], [target('target face-down creature')]);
  if (/^(?:you may )?exile up to two target creature cards from defending player's graveyard\. if you do, you gain 1 life for each card exiled this way and this creature assigns no combat damage this turn$/.test(l)) {
    // Two "up to one" graveyard targets (the generic "up to two … cards from a graveyard" reading offers permanents instead).
    const pick = (bind, label, excludeBind) => ({ kind: 'graveyard-target', bind, scope: "target creature card from defending player's graveyard", optional: true, label, ...(excludeBind ? { excludeBind } : {}) });
    return done([{ kind: 'b210B-badger', binds: ['target0', 'target1'] }], [pick('target0', "a creature card in defending player's graveyard (up to two)"), pick('target1', 'a second creature card', 'target0')]);
  }
  if (l === 'the next time a source of your choice would deal damage to you and/or creatures you control this turn, prevent that damage. if damage from a black source is prevented this way, you gain that much life')
    return done([{ kind: 'b210B-shield', shield: 'bane', pickBind: null, sourceName }], [source]);
  if (l === 'the next time a source of your choice would deal damage to you this turn, prevent that damage. exile cards from the top of your library equal to the damage prevented this way')
    return done([{ kind: 'b210B-shield', shield: 'mask', sourceName }], [source]);
  if (l === "all damage that would be dealt this turn by target sorcery spell is dealt to that spell's controller instead")
    return done([{ kind: 'b210B-reverb', bind: 'target0', sourceName }], [{ kind: 'stack-target', bind: 'target0', scope: 'spell', spellFilter: 'sorcery', label: 'target sorcery spell' }]);
  if (l === 'you gain x life, where x is twice the damage dealt to you so far this turn by artifacts')
    return done([{ kind: 'b210B-polarity' }]);
  if (is('Suffocation') && /^(?:cast this spell only if you were dealt damage this turn by a red instant or sorcery spell\. )?(?:suffocation|this spell) deals 4 damage to the controller of the last red instant or sorcery spell that dealt damage to you this turn\. draw a card at the beginning of the next turn's upkeep$/.test(l)) {
    const draw = c("Draw a card at the beginning of the next turn's upkeep.");
    return ok(draw) && !draw.requirements.length ? done([{ kind: 'b210B-suffocate', sourceName }, ...draw.effects]) : null;
  }
  if (l === "prevent the next 4 damage that would be dealt this turn to target creature you control. tap that creature. it doesn't untap during your next untap step")
    return done([{ kind: 'prevent-damage', bind: 'target0', amount: 4, expires: 'cleanup' }, { kind: 'tap', bind: 'target0' }, { kind: 'skip-untap', bind: 'target0' }], [target('target creature you control')]);
  if (is('Balduvian Hydra') && l === 'prevent the next 1 damage that would be dealt to it this turn')
    return done([{ kind: 'prevent-damage', bind: 'sourceId', amount: 1, expires: 'cleanup' }]);
  if (is('Quenchable Fire') && /^(?:quenchable fire|this spell) deals 3 damage to target player or planeswalker\. it deals an additional 3 damage to that player or planeswalker at the beginning of your next upkeep step unless that player or that planeswalker's controller pays \{u\} before that step$/.test(l))
    return done([{ kind: 'damage', amount: 3, bind: 'target0', sourceName }, { kind: 'b210B-quench-arm', bind: 'target0', sourceName }], [target('target player or planeswalker')]);
  if (/^you may pay \{1\}\{u\}\. if you do, for each creature that dealt damage to this creature this turn, destroy that creature unless its controller pays 2 life\. a creature destroyed this way can't be regenerated$/.test(l))
    return done([{ kind: 'b210B-albatross', pickBind: 'albatrossB210B' }]);
  if (/^(?:you may )?put one of those cards with that name into its owner's hand\. then if there are no cards exiled with this enchantment, sacrifice it\. if you do, take an extra turn after this one$/.test(l))
    return done([{ kind: 'b210B-city', pickBind: 'cityB210B' }]);
  return null;
}

// --- Search the City -------------------------------------------------------------------------------------------------------------
const CITY = /^Whenever you play a card with the same name as one of the exiled cards$/i;
const cardName = (game, c) => String((c && definitionFor(game, c)?.name) || '').toLowerCase();
const exiledNamed = (game, sourceId, name) => (name ? exiledWith(game, sourceId).filter(c => cardName(game, c) === name) : []);
/** triggers.js hook. Returns undefined when the wording is not this one. */
export function triggerMatchB210B(game, row, t, event) {
  if (!CITY.test(t)) return undefined;
  const played = (event.type === 'spell-cast') || (event.type === 'enters-battlefield' && event.played === true && /\bLand\b/.test(event.typeLine || ''));
  if (!played || event.controllerId !== (row.card.controllerId || row.player?.playerId)) return false;
  const card = locateCardInGame(game, event.sourceId)?.card || (game.stack || []).find(s => s.card?.instanceId === event.sourceId)?.card || (event.definitionId ? { definitionId: event.definitionId } : null);
  return exiledNamed(game, row.card.instanceId, cardName(game, card)).length > 0;
}

// --- ops.js: choices made as the spell or ability resolves -------------------------------------------------------------------------
export function gatherB210B(game, top, you, bindings, ask) {
  for (const e of top.effects || []) {
    if (typeof e?.kind !== 'string' || !e.kind.startsWith('b210B-') || !e.pickBind) continue;
    const source = top.name || top.sourceName || 'Card';
    const choose = (key, who, prompt, options, extra = {}) => ask(`b210B:${key}`, () => ({ playerId: who.playerId, cancellable: false, source, title: `${source} — ${who.displayName}`, kind: 'choose-one', prompt, options, ...extra }));
    if (e.kind === 'b210B-look') {
      const h = onField(game, bindings[e.bind]);
      const real = h && definitionFor(game, { definitionId: h.card.realDefinitionId || h.card.definitionId });
      if (h) bindings[e.pickBind] = choose('look', you, `The face-down creature is ${real?.name || 'unknown'}${real?.typeLine ? ` (${real.typeLine})` : ''}.`, [{ id: 'ok', label: 'OK' }], { private: true });
    }
    else if (e.kind === 'b210B-quench') {
      const h = onField(game, e.targetId), who = playerOf(game, h ? ctrlOf(h) : e.targetId);
      if (who && !who.eliminated && planMana(playerManaAvailability(who, game), '{U}', 0, { lifeAvailable: 0 }).ok)
        bindings[e.pickBind] = choose('quench', who, `Pay {U}, or ${source} deals 3 more damage.`, [{ id: 'pay', label: 'Pay {U}' }, { id: 'no', label: 'Don’t pay' }]);
    }
    else if (e.kind === 'b210B-albatross') {
      const rows = damagersOf(game, bindings.sourceId);
      const cost = planMana(playerManaAvailability(you, game), '{1}{U}', 0, { lifeAvailable: 0 });
      if (!cost.ok) continue;
      const pay = choose('albatross', you, 'Pay {1}{U}? Each creature that damaged it this turn is destroyed unless its controller pays 2 life.', [{ id: 'pay', label: 'Pay {1}{U}' }, { id: 'no', label: 'Don’t pay' }]);
      if (pay !== 'pay') continue;
      const spared = [], life = {};
      for (const h of rows) {
        const who = playerOf(game, ctrlOf(h));
        const left = life[who.playerId] ?? Number(who.life || 0);
        if (left < 2 || lifeLocked(who)) continue;
        if (choose(`albatross:${h.card.instanceId}`, who, `Pay 2 life to keep ${nameOf(game, h.card)}? (life: ${left})`, [{ id: 'pay', label: 'Pay 2 life' }, { id: 'no', label: 'Let it be destroyed' }]) === 'pay') { spared.push(h.card.instanceId); life[who.playerId] = left - 2; }
      }
      bindings[e.pickBind] = { spared };
    }
    else if (e.kind === 'b210B-city') {
      const rows = exiledNamed(game, bindings.sourceId, cardName(game, sourceCard(game, bindings.eventCard?.instanceId || bindings.eventCard)));
      if (rows.length) bindings[e.pickBind] = choose('city', you, 'Put an exiled card with that name into its owner’s hand?', [{ id: rows[0].instanceId, label: nameOf(game, rows[0]), instanceId: rows[0].instanceId, definitionId: rows[0].definitionId }, { id: 'no', label: 'Don’t' }]);
    }
  }
}
function damagersOf(game, id) {
  const ids = game.damageB210B?.turn === game.turnNumber ? game.damageB210B.by[id] || [] : [];
  return ids.map(x => onField(game, x)).filter(h => h && /\bCreature\b/.test(headOf(definitionFor(game, h.card))));
}

// --- effects.js ------------------------------------------------------------------------------------------------------------------
export function applyB210B(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId), got = bindings[effect.pickBind];
  if (k === 'b210B-look') { notes.push(`${me.displayName} looks at a face-down creature.`); return; }
  if (k === 'b210B-badger') {
    const ids = [...new Set(effect.binds.map(b => bindings[b]).filter(Boolean))].filter(id => locateCardInGame(game, id)?.zone === 'graveyard');
    if (!ids.length) { notes.push('No cards are exiled.'); return; }
    for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
    run([{ kind: 'life', scope: 'you', amount: ids.length, deltaSign: 1 }, { kind: 'no-combat-damage' }]);
    return;
  }
  if (k === 'b210B-shield') {
    const id = bindings.sourceB210B;
    if (!id) { notes.push('There is no source to choose.'); return; }
    const x = { kind: effect.shield, playerId: controllerId, source: effect.sourceName };
    (game.damagePrevention = game.damagePrevention || []).push({ targetId: controllerId, ...(effect.shield === 'bane' ? { anyTarget: true } : { oneShot: true }), sourceId: id, amount: 99999, expires: 'cleanup', b210B: x });
    notes.push('The next damage that source would deal is prevented.');
    return;
  }
  if (k === 'b210B-reverb') {
    const spell = (game.stack || []).find(x => x.id === bindings[effect.bind]);
    if (!spell?.card) { notes.push('The spell is gone.'); return; }
    (game.damagePrevention = game.damagePrevention || []).push({ targetId: spell.controllerId, anyTarget: true, sourceId: spell.card.instanceId, amount: 99999, expires: 'cleanup', b210B: { kind: 'reverb', controllerId: spell.controllerId, source: effect.sourceName } });
    notes.push('Its damage will be dealt to its controller instead.');
    return;
  }
  if (k === 'b210B-polarity') {
    const n = game.damageB210B?.turn === game.turnNumber ? 2 * Number(game.damageB210B.artifact[controllerId] || 0) : 0;
    if (n > 0) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]); else notes.push('No artifact has dealt damage to you this turn.');
    return;
  }
  if (k === 'b210B-suffocate') {
    const who = game.damageB210B?.turn === game.turnNumber ? game.damageB210B.red[controllerId]?.controllerId : null;
    if (!who) { notes.push('No red instant or sorcery has dealt damage to you this turn.'); return; }
    bindings.b210Bwho = who;
    run([{ kind: 'damage', amount: 4, bind: 'b210Bwho', sourceName: effect.sourceName }]);
    return;
  }
  if (k === 'b210B-quench-arm') {
    const id = bindings[effect.bind];
    if (!id || !(playerOf(game, id) || onField(game, id))) return;
    run([{ kind: 'delay', when: { event: 'upkeep', whose: 'owner' }, effects: [{ kind: 'b210B-quench', targetId: id, pickBind: 'quenchB210B', sourceName: effect.sourceName }] }]);
    return;
  }
  if (k === 'b210B-quench') {
    const h = onField(game, effect.targetId), who = playerOf(game, h ? ctrlOf(h) : effect.targetId);
    if (!who || who.eliminated) { notes.push('Its target is gone.'); return; }
    if (got === 'pay') {
      const plan = planMana(playerManaAvailability(who, game), '{U}', 0, { lifeAvailable: 0 });
      if (plan.ok) { payMana(game, who, plan.chosen); notes.push(`${who.displayName} pays {U}.`); return; }
    }
    run([{ kind: 'damage', amount: 3, targetId: effect.targetId, sourceName: effect.sourceName }]);
    return;
  }
  if (k === 'b210B-albatross') {
    if (!got) return;
    const plan = planMana(playerManaAvailability(me, game), '{1}{U}', 0, { lifeAvailable: 0 });
    if (!plan.ok) return;
    payMana(game, me, plan.chosen);
    notes.push(`${me.displayName} pays {1}{U}.`);
    for (const h of damagersOf(game, bindings.sourceId)) {
      if (got.spared.includes(h.card.instanceId)) { const who = playerOf(game, ctrlOf(h)); run([{ kind: 'life', scope: 'you', amount: 2, deltaSign: -1 }], null, who.playerId); continue; }
      run([{ kind: 'destroy', targetId: h.card.instanceId, noRegen: true }]);
    }
    return;
  }
  if (k === 'b210B-city') {
    const card = got && got !== 'no' ? exiledWith(game, bindings.sourceId).find(x => x.instanceId === got) : null;
    if (card) { notes.push(`${nameOf(game, card)} is put into its owner’s hand.`); moveCard(game, card.instanceId, 'hand', { onEvent: emit }); }
    const src = onField(game, bindings.sourceId);
    if (!src || exiledWith(game, bindings.sourceId).length || ctrlOf(src) !== controllerId) return;
    run([{ kind: 'sacrifice', targetId: bindings.sourceId }]);
    if (!onField(game, bindings.sourceId)) run([{ kind: 'extra-turn', playerBind: null }]);
  }
}
