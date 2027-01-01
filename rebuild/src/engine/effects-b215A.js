// Phase 14 batch 105 (agent A): seventh-pass cards. Every reader takes ONE card's whole wording (never an optional name or
// condition), otherwise null and the card stays by hand.
//  - Boldwyr Intimidator: "becomes a Coward / Warrior until end of turn", "Cowards can't block Warriors."
//  - Glorfindel, Dauntless Rescuer: the scry trigger (+1/+1 and one of two modes).
//  - Chandra Ablaze −7: cast any number of red instants and sorceries from your graveyard.
//  - Jace's Mindseeker: mill five, may cast an instant or sorcery from among them.
//  - Systems Override: steal, and the Spacecraft's ten charge counters until the next end step.
//  - Triarch Stalker: choose an opponent each combat; creatures attacking them have menace.
//  - Monument to Perfection: the 9/9 Phyrexian Construct.
//  - Moira Brown, Guide Author: the Wasteland Survival Guide Equipment token.
//  - Fell Beast's Shriek, Manifold Insights, Fortune's Favor: the opponents' choices.
//  - Portent Tracker: a defense counter off or on a battle. Ghostly Keybearer: unlock a door.
//  - Confession Dial: escape for one graveyard card this turn. Land Grant: reveal your hand instead of paying (casting.js).
//  - Martyr of Sands: reveal X white cards (ops.js). Three Bowls of Porridge: each mode once (ops.js).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, card) => definitionFor(game, card)?.name || 'The card';
const isType = (d, t) => new RegExp(`\\b${t}\\b`).test(String(d?.typeLine || '').split('//')[0]);
const norm = t => String(t || '').replace(/[\u2019]/g, "'").replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+\n/g, '\n').trim().replace(/\.$/, '').toLowerCase();

const CHANDRA = 'Cast any number of red instant and/or sorcery cards from your graveyard without paying their mana costs.';
const MINDSEEKER = 'target opponent mills five cards. You may cast an instant or sorcery spell from among them without paying its mana cost.';
const OVERRIDE = "Gain control of target artifact or creature until end of turn. Untap that permanent. It gains haste until end of turn. If it's a Spacecraft, put ten charge counters on it. If you do, remove ten charge counters from it at the beginning of the next end step.";
const MONUMENT = 'This artifact becomes a 9/9 Phyrexian Construct artifact creature, loses all abilities, and gains indestructible and toxic 9.';
const MONUMENT_ONLY = 'Activate only if there are nine or more lands with different names among the basic, Sphere, and Locus lands you control.';
const MOIRA = 'create a colorless Book Equipment artifact token named Wasteland Survival Guide with "Equipped creature gets +1/+1 for each quest counter among permanents you control" and equip {1}.';

/** ops.js: Glorfindel's modes are asked by the game, but the "and Glorfindel gets +1/+1" before the bullets was dropped. */
export function withModalRiderB215A(name, trigger, compiled, compileFor) {
  if (name !== 'Glorfindel, Dauntless Rescuer' || !compiled?.supported || !/^choose one and Glorfindel gets \+1\/\+1 until end of turn\./i.test(String(trigger?.effectText || ''))) return compiled;
  const pump = compileFor('Glorfindel gets +1/+1 until end of turn.', name).compiled;
  return pump.supported ? { ...compiled, effects: [...pump.effects, ...compiled.effects] } : { ...compiled, supported: false };
}

/** effects.js compileEffectText: whole-text readings. */
export function wholeB215A(text, compileFn, sourceName) {
  const s = norm(text);
  const is = (name, wording) => sourceName === name && s === norm(wording);

  if (is('Boldwyr Intimidator', 'Target creature becomes a Coward until end of turn.') || is('Boldwyr Intimidator', 'Target creature becomes a Warrior until end of turn.'))
    return done([{ kind: 'b215A-become', bind: 'target0', subtype: /coward$|coward until/.test(s) ? 'Coward' : 'Warrior' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);

  if (is('Glorfindel, Dauntless Rescuer', "Glorfindel can't be blocked by more than one creature each combat this turn."))
    return done([{ kind: 'b101-temp', bind: 'sourceId', fx: { kind: 'one-blocker-b215A', expires: 'cleanup' }, note: "can't be blocked by more than one creature this turn" }]);

  if (is('Chandra Ablaze', CHANDRA))
    return done([{ kind: 'b215A-gy-cast', bind: 'b215Acast' }], [{ kind: 'b181C-pick', bind: 'b215Acast', mode: 'b215A-chandra' }]);

  if (is("Jace's Mindseeker", MINDSEEKER))
    return done([{ kind: 'mill', scope: 'you', amount: 5, bind: 'player0' }, { kind: 'b215A-mindseek', bind: 'b215Amind' }],
      [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }, { kind: 'b181C-pick', bind: 'b215Amind', mode: 'b215A-mindseek' }]);

  if (is('Systems Override', OVERRIDE)) {
    const a = compileFn('Gain control of target artifact or creature until end of turn. Untap that permanent. It gains haste until end of turn.', { sourceName });
    if (!a?.supported || a.effects.length !== 3 || a.requirements.length !== 1) return null;
    return done([...a.effects, { kind: 'b215A-override', bind: a.requirements[0].bind }], a.requirements);
  }

  if (is('Triarch Stalker', 'choose an opponent.'))
    return done([{ kind: 'b215A-choose-opponent', bind: 'b215Aopp' }], [{ kind: 'b181C-pick', bind: 'b215Aopp', mode: 'b215A-opponent' }]);

  if (is('Monument to Perfection', MONUMENT) || is('Monument to Perfection', `${MONUMENT} ${MONUMENT_ONLY}`))
    return done([{ kind: 'b215A-monument' }]);

  if (is('Moira Brown, Guide Author', MOIRA))
    return done([{ kind: 'create-token', amount: 1, name: 'Wasteland Survival Guide', typeLine: 'Token Artifact \u2014 Book Equipment', colors: [], oracleText: 'Equipped creature gets +1/+1 for each quest counter among permanents you control.\nEquip {1}' }]);

  if (is("Fell Beast's Shriek", 'Each opponent chooses a creature they control. Tap and goad the chosen creatures.')
    || is("Fell Beast's Shriek", 'Each opponent chooses a creature they control. Tap and goad the chosen creatures.\nSplice onto instant or sorcery {2}{U}{R}'))
    return done([{ kind: 'b215A-shriek', bind: 'b215Ashriek' }], [{ kind: 'b181C-pick', bind: 'b215Ashriek', mode: 'b215A-shriek' }]);

  if (is('Manifold Insights', 'Reveal the top ten cards of your library. Starting with the next opponent in turn order, each opponent chooses a different nonland card from among them. Put the chosen cards into your hand and the rest on the bottom of your library in a random order.'))
    return done([{ kind: 'b215A-insights', bind: 'b215Ainsights' }], [{ kind: 'b181C-pick', bind: 'b215Ainsights', mode: 'b215A-insights' }]);

  if (is("Fortune's Favor", 'Target opponent looks at the top four cards of your library and separates them into a face-down pile and a face-up pile. Put one pile into your hand and the other into your graveyard.'))
    return done([{ kind: 'b215A-favor', bind: 'b215Afavor' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }, { kind: 'b181C-pick', bind: 'b215Afavor', mode: 'b215A-favor' }]);

  if (is('Portent Tracker', 'Choose target battle. If an opponent protects it, remove a defense counter from it. Otherwise, put a defense counter on it.')
    || is('Portent Tracker', 'Choose target battle. If an opponent protects it, remove a defense counter from it. Otherwise, put a defense counter on it. Activate only as a sorcery.'))
    return done([{ kind: 'b215A-portent', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target battle', label: 'target battle' }]);

  if (is('Ghostly Keybearer', 'unlock a locked door of up to one target Room you control.'))
    return done([{ kind: 'b215A-unlock', bind: 'b215Adoor' }], [{ kind: 'b181C-pick', bind: 'b215Adoor', mode: 'b215A-door' }]);

  if (is('Confession Dial', 'Target legendary creature card in your graveyard gains escape until end of turn. The escape cost is equal to its mana cost plus exile three other cards from your graveyard.')) {
    const a = compileFn('Return target legendary creature card from your graveyard to your hand.', { sourceName });
    const r = a?.requirements?.[0];
    if (!a?.supported || a.requirements.length !== 1 || r.kind !== 'graveyard-target') return null;
    return done([{ kind: 'b215A-escape', bind: r.bind }], a.requirements);
  }

  if (is('Land Grant', "If you have no land cards in hand, you may reveal your hand rather than pay this spell's mana cost.\nSearch your library for a Forest card, reveal that card, put it into your hand, then shuffle.")) {
    const a = compileFn('Search your library for a Forest card, reveal that card, put it into your hand, then shuffle.', { sourceName });
    return a?.supported ? a : null;
  }

  if (is('Martyr of Sands', 'You gain three times X life.'))
    return done([{ kind: 'b215A-martyr' }]);

  return null;
}

/** casting.js: Confession Dial's escape, granted until end of turn (escape cost: its mana cost and three other cards). */
export function escapeB215A(game, card, def) {
  return card?.escapeB215A === game.turnNumber && def?.manaCost ? { cost: def.manaCost, exile: 3 } : null;
}
const LAND_GRANT = /^If you have no land cards in hand, you may reveal your hand rather than pay this spell's mana cost\.$/m;
/** casting.js: Land Grant's alternative cost. */
export function revealHandModeB215A(game, player, card, def) {
  if (def?.name !== 'Land Grant' || !LAND_GRANT.test(String(def.oracleText || '').replace(/\u2019/g, "'"))) return null;
  const land = (player.deck.hand || []).some(c => c.instanceId !== card.instanceId && isType(definitionFor(game, c), 'Land'));
  return land ? null : { id: 'alt-cost', cost: '', altLabel: 'Reveal your hand instead of paying' };
}

/** ops.js: Martyr of Sands' "Reveal X white cards from your hand": the most X can be, or null for other cards. */
export function revealXB215A(game, player, def, ability) {
  if (def?.name !== 'Martyr of Sands' || !/\bReveal X white cards from your hand\b/.test(String(ability?.cost || ''))) return null;
  return (player.deck.hand || []).filter(c => (definitionFor(game, c)?.colors || []).includes('W')).length;
}
/** ops.js: Three Bowls of Porridge "Choose one that hasn't been chosen": the mode indexes still open, or null for other cards. */
export function openModesB215A(def, card, ability) {
  if (def?.name !== 'Three Bowls of Porridge' || !/Choose one that hasn't been chosen/i.test(String(ability?.effect || '').replace(/\u2019/g, "'"))) return null;
  return (ability.modes || []).map((_, i) => i).filter(i => !(card.chosenModesB215A || []).includes(i));
}

/** abilities.js staticAbilitySupport: lines these readers (or rules.js) carry out, each for one card only. */
export function staticB215A(definition, line) {
  const l = String(line || '').replace(/[\u2019]/g, "'");
  switch (definition?.name) {
    case 'Boldwyr Intimidator': return l === "Cowards can't block Warriors.";
    case 'Glorfindel, Dauntless Rescuer': return l === "\u2022 Glorfindel must be blocked this turn if able." || l === "\u2022 Glorfindel can't be blocked by more than one creature each combat this turn.";
    case 'Confession Dial': return l.startsWith('{T}: Target legendary creature card in your graveyard gains escape until end of turn.');
    case 'Triarch Stalker': return /^(?:Targeting Relay \u2014 )?Creatures attacking the last chosen player have menace\.$/.test(l);
    default: return false;
  }
}

const COWARD_LINE = /^Cowards can['\u2019]t block Warriors\.$/m;
/** rules.js: the Intimidator's own "can't block" line is about Cowards, not about itself. */
export const withoutCowardLineB215A = text => String(text || '').replace(new RegExp(COWARD_LINE.source, 'gm'), '');
const hasSub = (d, sub) => new RegExp(`\\b${sub}\\b`).test(String(d?.typeLine || '').split('\u2014').slice(1).join(' ')) || /(?:^|\n)Changeling\b/i.test(String(d?.oracleText || ''));
/** rules.js validateBlock: while a Boldwyr Intimidator is on the battlefield, Cowards can't block Warriors. */
export function cowardBlockReasonB215A(game, blockerDef, attackerDef) {
  if (!game || !hasSub(blockerDef, 'Coward') || !hasSub(attackerDef, 'Warrior')) return null;
  const on = (game.players || []).some(p => (p.deck?.battlefield || []).some(c => !c.phasedOut && !c.faceDown && COWARD_LINE.test(String(definitionFor(game, c)?.oracleText || ''))));
  return on ? "Cowards can't block Warriors." : null;
}
/** rules.js validateBlockAssignments: creatures attacking a player a Triarch Stalker last chose have menace. */
export function menaceB215A(game, attack) {
  if (!game || !attack || attack.targetId) return false;   // attacking a planeswalker or battle isn't attacking the player
  return (game.players || []).some(p => (p.deck?.battlefield || []).some(c => !c.phasedOut && !c.faceDown && c.chosenPlayerId === attack.defenderId
    && /Creatures attacking the last chosen player have menace\./.test(String(definitionFor(game, c)?.oracleText || ''))));
}

/** effects-b181C.js gatherB181C: the picks of these readers, asked as the ability resolves. */
export function gatherB215A(game, ctx, req, bindings, ask, key, title, base, util) {
  const { player } = ctx, name = ctx.sourceName || 'Effect';
  const option = (c, q, where) => util.cardOption(game, c, q, where);
  const spell = d => isType(d, 'Instant') || isType(d, 'Sorcery');
  if (req.mode === 'b215A-chandra') {
    const rows = (player.deck.graveyard || []).filter(c => { const d = definitionFor(game, c); return spell(d) && (d?.colors || []).includes('R'); }).map(c => option(c, player, 'Your graveyard'));
    const got = rows.length ? [].concat(ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', title: name, prompt: 'Cast any number of these without paying their mana costs. They are cast in the order shown.', options: rows, min: 0, max: rows.length })) || []) : [];
    bindings[req.bind] = got.filter(id => rows.some(r => r.id === id || r.instanceId === id));
    return true;
  }
  if (req.mode === 'b215A-mindseek') {
    const who = playerOf(game, bindings.player0);
    const rows = (who?.deck?.remainingLibrary || []).slice(0, 5).filter(c => spell(definitionFor(game, c))).map(c => option(c, who, `${who.displayName} mills this`));
    const got = rows.length ? ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: name, prompt: 'You may cast one instant or sorcery card from among the milled cards without paying its mana cost.', options: rows, allowNone: true, noneLabel: 'None' })) : null;
    bindings[req.bind] = rows.some(r => r.id === got || r.instanceId === got) ? got : null;
    return true;
  }
  if (req.mode === 'b215A-opponent') {
    const opps = (game.players || []).filter(p => !p.eliminated && p.playerId !== player.playerId);
    const got = opps.length === 1 ? opps[0].playerId : opps.length ? ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: name, prompt: 'Choose an opponent.', options: opps.map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId })) })) : null;
    bindings[req.bind] = got;
    return true;
  }
  if (req.mode === 'b215A-shriek') {
    const picks = [];
    for (const q of opponentsInOrder(game, player.playerId)) {
      const mine = (q.deck.battlefield || []).filter(c => !c.phasedOut && isType(definitionFor(game, c), 'Creature'));
      if (!mine.length) continue;
      const got = mine.length === 1 ? mine[0].instanceId : ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} \u2014 ${q.displayName}`, prompt: `${q.displayName}: choose a creature you control. It is tapped and goaded.`, options: mine.map(c => option(c, q)) }));
      if (mine.some(c => c.instanceId === got)) picks.push(got);
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.mode === 'b215A-insights') {
    const top = (player.deck.remainingLibrary || []).slice(0, 10), picks = [];
    const shown = top.map(c => definitionFor(game, c)?.name || 'a card').join(', ');
    for (const q of opponentsInOrder(game, player.playerId)) {
      const rows = top.filter(c => !picks.includes(c.instanceId) && !isType(definitionFor(game, c), 'Land')).map(c => option(c, player, 'Revealed'));
      if (!rows.length) break;
      const got = rows.length === 1 ? rows[0].id : ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} \u2014 ${q.displayName}`, prompt: `${q.displayName}: choose a nonland card for ${player.displayName} to put into their hand. Revealed: ${shown}.`, options: rows }));
      if (rows.some(r => r.id === got)) picks.push(got);
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.mode === 'b215A-favor') {
    const who = playerOf(game, bindings.player0), top = (player.deck.remainingLibrary || []).slice(0, 4);
    if (!who || !top.length) { bindings[req.bind] = null; return true; }
    const rows = top.map(c => option(c, player, `${player.displayName}'s library`));
    const picked = [].concat(ask(`${key}:split`, () => ({ ...base, playerId: who.playerId, cancellable: false, private: true, kind: 'choose-many', title: `${name} \u2014 ${who.displayName}`, prompt: `Choose the cards for the face-down pile; the others are face up.`, options: rows, min: 0, max: rows.length })) || []);
    const down = top.filter(c => picked.includes(c.instanceId)).map(c => c.instanceId), up = top.filter(c => !down.includes(c.instanceId)).map(c => c.instanceId);
    const names = top.filter(c => up.includes(c.instanceId)).map(c => definitionFor(game, c)?.name || 'a card').join(', ') || 'no cards';
    const take = ask(`${key}:take`, () => ({ ...base, cancellable: false, kind: 'choose-one', title: name, prompt: 'Put one pile into your hand; the other goes to your graveyard.', options: [{ id: 'down', label: `The face-down pile (${down.length} card${down.length === 1 ? '' : 's'})` }, { id: 'up', label: `The face-up pile: ${names}` }] }));
    bindings[req.bind] = { hand: take === 'down' ? down : up, gy: take === 'down' ? up : down };
    return true;
  }
  if (req.mode === 'b215A-door') {
    const rows = [];
    for (const c of player.deck.battlefield || []) {
      const def = game.cardDefinitions?.[c.definitionId];
      if (c.phasedOut || c.faceDown || !/\bRoom\b/.test(String(definitionFor(game, c)?.typeLine || '')) || (def?.cardFaces || []).length < 2) continue;
      const open = openDoors(c);
      for (const face of [0, 1]) if (!open.includes(face)) rows.push({ ...option(c, player), id: `${c.instanceId}|${face}`, label: `${def.cardFaces[face].name} (${def.name})` });
    }
    const got = rows.length ? ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: name, prompt: 'Unlock a locked door of up to one Room you control.', options: rows, allowNone: true, noneLabel: 'None' })) : null;
    bindings[req.bind] = rows.some(r => r.id === got) ? got : null;
    return true;
  }
  return false;
}

const openDoors = c => c.unlockedFaces || (Number.isInteger(c.activeFaceIndex) ? [c.activeFaceIndex] : []);
function opponentsInOrder(game, me) {
  const all = game.players || [], at = all.findIndex(p => p.playerId === me);
  return [...all.slice(at + 1), ...all.slice(0, at)].filter(p => !p.eliminated);
}

function queueCast(game, playerId, id) {
  game.flow = game.flow || {};
  game.flow.freeCastQueue = [...(game.flow.freeCastQueue || []), { playerId, instanceId: id }];
}

/** effects.js applyEffectsUnsafe: every b215A-… kind. */
export function applyB215A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const permanent = id => { const h = id ? locateCardInGame(game, id) : null; return h?.zone === 'battlefield' ? h : null; };
  switch (effect.kind) {
    case 'b215A-become': {
      const hit = permanent(bindings[effect.bind]);
      if (!hit) { notes.push('It is no longer on the battlefield.'); return; }
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', subtypes: [effect.subtype], replaceSubtypes: true, expires: 'cleanup' }];
      notes.push(`${nameOf(game, hit.card)} becomes a ${effect.subtype} until end of turn.`);
      return;
    }
    case 'b215A-gy-cast': {
      const names = [];
      for (const id of bindings[effect.bind] || []) {
        const hit = locateCardInGame(game, id);
        if (hit?.zone !== 'graveyard' || hit.player?.playerId !== controllerId) continue;
        names.push(nameOf(game, hit.card));
        queueCast(game, controllerId, id);
      }
      notes.push(names.length ? `${me.displayName} casts ${names.join(', ')} without paying their mana costs.` : `${me.displayName} casts nothing.`);
      return;
    }
    case 'b215A-mindseek': {
      const id = bindings[effect.bind];
      const hit = id ? locateCardInGame(game, id) : null;
      if (!hit || (hit.zone !== 'graveyard' && hit.zone !== 'exile')) return;
      // Another player's card is kept with your exiled cards while you cast it (it still belongs to its owner).
      const at = hit.array.indexOf(hit.card);
      if (hit.player.playerId !== controllerId || hit.zone !== 'exile') {
        if (at >= 0) hit.array.splice(at, 1);
        hit.card.ownerId = hit.card.ownerId || hit.player.playerId;
        hit.card.zone = 'exile'; me.deck.exile.push(hit.card);
      }
      queueCast(game, controllerId, id);
      notes.push(`${me.displayName} casts ${nameOf(game, hit.card)} without paying its mana cost.`);
      return;
    }
    case 'b215A-override': {
      const hit = permanent(bindings[effect.bind]);
      if (!hit || !/\bSpacecraft\b/.test(String(definitionFor(game, hit.card)?.typeLine || ''))) return;
      run([{ kind: 'counter', bind: 'b215Acraft', counter: 'charge', amount: 10 }, { kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b215A-unload', bind: 'b215Acraft' }], requirements: [] }], { b215Acraft: hit.card.instanceId });
      return;
    }
    case 'b215A-unload': {
      const hit = permanent(effect.targetId || bindings[effect.bind]);
      if (!hit) return;
      const n = Math.min(10, Number(hit.card.counters?.charge || 0));
      if (!n) return;
      hit.card.counters.charge -= n;
      if (!hit.card.counters.charge) delete hit.card.counters.charge;
      notes.push(`${n} charge counters are removed from ${nameOf(game, hit.card)}.`);
      return;
    }
    case 'b215A-choose-opponent': {
      const hit = permanent(bindings.sourceId), who = playerOf(game, bindings[effect.bind]);
      if (!hit || !who) return;
      hit.card.chosenPlayerId = who.playerId;
      notes.push(`${nameOf(game, hit.card)}: ${me.displayName} chooses ${who.displayName}.`);
      return;
    }
    case 'b215A-monument': {
      const hit = permanent(bindings.sourceId);
      if (!hit) { notes.push('It is no longer on the battlefield.'); return; }
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []),
        { kind: 'animate', addTypes: ['Artifact', 'Creature'], subtypes: ['Phyrexian', 'Construct'], replaceSubtypes: true, power: 9, toughness: 9, loseAbilities: true, keywords: ['Indestructible'] },
        { kind: 'b197A-toxic', amount: 9 }];
      notes.push('Monument to Perfection becomes a 9/9 Phyrexian Construct with indestructible and toxic 9.');
      return;
    }
    case 'b215A-shriek': {
      for (const id of bindings[effect.bind] || []) if (permanent(id)) run([{ kind: 'tap', bind: 'b215Acreature' }, { kind: 'goad', bind: 'b215Acreature' }], { b215Acreature: id });
      return;
    }
    case 'b215A-insights': {
      const picks = bindings[effect.bind] || [];
      const top = (me.deck.remainingLibrary || []).slice(0, 10);
      for (const c of top.filter(c => picks.includes(c.instanceId))) { notes.push(`${me.displayName} puts ${nameOf(game, c)} into their hand.`); moveCard(game, c.instanceId, 'hand', { onEvent: emit }); }
      const rest = top.filter(c => !picks.includes(c.instanceId));
      const lib = me.deck.remainingLibrary;
      for (const c of rest) lib.splice(lib.indexOf(c), 1);
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      lib.push(...rest);
      notes.push(`The other ${rest.length} go to the bottom of the library in a random order.`);
      return;
    }
    case 'b215A-favor': {
      const piles = bindings[effect.bind];
      if (!piles) return;
      for (const id of piles.hand) if ((me.deck.remainingLibrary || []).some(c => c.instanceId === id)) moveCard(game, id, 'hand', { onEvent: emit });
      for (const id of piles.gy) if ((me.deck.remainingLibrary || []).some(c => c.instanceId === id)) moveCard(game, id, 'graveyard', { onEvent: emit });
      notes.push(`${me.displayName} puts ${piles.hand.length} card(s) into their hand and ${piles.gy.length} into their graveyard.`);
      return;
    }
    case 'b215A-portent': {
      const hit = permanent(bindings[effect.bind]);
      if (!hit || !/\bBattle\b/.test(String(definitionFor(game, hit.card)?.typeLine || ''))) { notes.push('It is no longer a battle on the battlefield.'); return; }
      if (hit.card.protectorId && hit.card.protectorId !== controllerId) {
        if (Number(hit.card.counters?.defense || 0) > 0) { hit.card.counters.defense -= 1; notes.push(`A defense counter is removed from ${nameOf(game, hit.card)}.`); }
      } else run([{ kind: 'counter', bind: 'b215Abattle', counter: 'defense', amount: 1 }], { b215Abattle: hit.card.instanceId });
      return;
    }
    case 'b215A-unlock': {
      const [id, face] = String(bindings[effect.bind] || '').split('|');
      const hit = permanent(id), n = Number(face);
      if (!hit || openDoors(hit.card).includes(n)) return;
      hit.card.unlockedFaces = [...openDoors(hit.card), n];
      emit({ type: 'door-unlocked', sourceId: hit.card.instanceId, definitionId: hit.card.definitionId, controllerId, playerId: controllerId, face: n, fully: hit.card.unlockedFaces.length >= 2 });
      notes.push(`${me.displayName} unlocks a door of ${nameOf(game, hit.card)}.`);
      return;
    }
    case 'b215A-escape': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (hit?.zone !== 'graveyard') { notes.push('It is no longer in your graveyard.'); return; }
      hit.card.escapeB215A = game.turnNumber;
      notes.push(`${nameOf(game, hit.card)} gains escape until end of turn.`);
      return;
    }
    case 'b215A-martyr': {
      const n = 3 * Math.max(0, Number(bindings.X || 0));
      if (n) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]);
      return;
    }
    default:
  }
}
