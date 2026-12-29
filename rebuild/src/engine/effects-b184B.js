// Card rules batch 74 (agent B): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line; readers whose "it"/"that
// creature" depends on the card are also limited to that card by name. Choices made as the spell or ability resolves (by any
// player) are custom requirement kinds (b184B-…), gathered just before it resolves.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { candidatesFor } from '../game/requirements.js';
import { attach, enchantTarget, enchantSupported } from '../game/attachments.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const alive = game => (game.players || []).filter(p => !p.eliminated);
// Turn order starting with the active player.
const inOrder = game => { const l = alive(game); const i = Math.max(0, l.findIndex(p => p.playerId === game.activePlayerId)); return [...l.slice(i), ...l.slice(0, i)]; };
const oppsOf = (game, id) => inOrder(game).filter(p => p.playerId !== id);
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const creaturesOf = (game, p) => (p?.deck?.battlefield || []).filter(c => isType(definitionFor(game, c), 'Creature'));
const landsOf = (game, p) => (p?.deck?.battlefield || []).filter(c => isType(definitionFor(game, c), 'Land'));
// The creature types of one card (front face); a changeling has every one of them.
const typesOf = d => {
  if (!d || !/\b(?:Creature|Kindred|Tribal)\b/.test(headOf(d))) return [];
  if (/(?:^|\n)Changeling\b/i.test(String(d.oracleText || ''))) return CREATURE_TYPES;
  return CREATURE_TYPES.filter(t => new RegExp(`(?:^| )${t}(?= |$)`, 'i').test(subOf(d).trim()));
};

// The spell that targeted this permanent (a 'becomes-target' event names the targeting card, not the stack object).
const targetingSpell = (game, b) => (game.stack || []).find(x => x.kind === 'spell' && (x.id === b.eventStackId || (b.eventBySourceId && x.card?.instanceId === b.eventBySourceId)));

/** Bring the Ending: is the targeted spell's controller corrupted (so it is countered and no payment is asked)? */
export function corruptedB184(game, spellStackId) {
  const spell = (game.stack || []).find(x => x.id === spellStackId);
  return !!spell && Number(playerOf(game, spell.controllerId)?.poison || 0) >= 3;
}

/** "During your next turn, you may play that card." / "Until end of combat on your next turn, …": may the permission be used now? */
export function laterPermitOpenB184(game, p) {
  if (p.until !== 'b184B-next-turn' && p.until !== 'b184B-combat') return true;
  const yourNext = game.activePlayerId === p.playerId && Number(game.turnNumber) > Number(p.grantedTurn);
  if (p.until === 'b184B-next-turn') return yourNext;
  return !(yourNext && ['postcombat-main', 'end', 'cleanup'].includes(game.phase));
}
/** At cleanup: both end with your next turn. */
export function laterPermitOverB184(game, p) {
  return (p.until === 'b184B-next-turn' || p.until === 'b184B-combat') && game.activePlayerId === p.playerId && Number(game.turnNumber) > Number(p.grantedTurn);
}

// ---------------------------------------------------------------- readers

/** Whole-text reader: returns a compiled result or null. */
export function wholeB184B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const name = String(sourceName || '').split(' // ')[0];
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const SELF = `(?:this creature|this artifact|this enchantment|${esc(name)}|${esc(name.split(',')[0])})`;
  const named = n => name === n;
  // One effect whose choices are gathered as it resolves.
  const asked = (kind, extra = {}) => done([{ kind, bind: `${kind}0`, ...extra }], [{ kind, bind: `${kind}0`, label: 'choose', ...extra }]);
  let m;

  // Dwarven Scorcher
  if ((m = s.match(new RegExp(`^${SELF} deals (\\d+) damage to target creature unless that creature's controller has ${SELF} deal (\\d+) damage to them$`, 'i')))) {
    const a = c(`${name} deals ${m[1]} damage to target creature.`), b = c(`${name} deals ${m[2]} damage to target player.`);
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'damage' || b.effects[0].kind !== 'damage' || a.requirements.length !== 1) return null;
    const bind = a.requirements[0].bind;
    return done([{ kind: 'b184B-scorch', fx: a.effects[0], self: { ...b.effects[0], bind: 'them184B' }, bind: 'take184B', targetBind: bind }],
      [...a.requirements, { kind: 'b184B-scorch', bind: 'take184B', targetBind: bind, amount: Number(m[2]), creature: Number(m[1]), label: 'damage?' }]);
  }
  // Phyrexian Negator
  if (named('Phyrexian Negator') && /^sacrifice that many permanents$/i.test(s)) return asked('b184B-negator');
  // Grave Sifter
  if (/^each player chooses a creature type and returns any number of cards of that type from their graveyard to their hand$/i.test(s)) return asked('b184B-sifter');
  // Death Cloud
  if (/^each player loses x life, discards x cards, sacrifices x creatures of their choice, then sacrifices x lands of their choice$/i.test(s)) return asked('b184B-cloud');
  // Yosei, the Morning Star
  if (/^target player skips their next untap step\. tap up to five target permanents that player controls$/i.test(s))
    return done([{ kind: 'b160C-skip-untap', playerBind: 'player0' }, { kind: 'b184B-tap', bind: 'multi0', playerBind: 'player0' }],
      [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }, { kind: 'multi-target', bind: 'multi0', scope: 'target permanent that player controls', min: 0, max: 5, label: 'up to five target permanents that player controls' }]);
  // Jhoira, Ageless Innovator
  if (new RegExp(`^put two ingenuity counters on ${SELF}, then you may put an artifact card with mana value x or less from your hand onto the battlefield, where x is the number of ingenuity counters on ${SELF}$`, 'i').test(s)) {
    const a = asked('b184B-jhoira');
    return done([{ kind: 'counter', bind: 'sourceId', counter: 'ingenuity', amount: 2 }, ...a.effects], a.requirements);
  }
  // Tam, the Possibility
  if (/^proliferate x times, where x is the number of planeswalker types among planeswalkers you control$/i.test(s)) return asked('b184B-tam');
  // Zimone and Dina
  if (/^draw a card\. you may put a land card from your hand onto the battlefield tapped\. if you control eight or more lands, repeat this process once$/i.test(s)) return asked('b184B-zimone');
  // Enchanter's Bane
  if (/^target enchantment deals damage equal to its mana value to its controller unless that player sacrifices it$/i.test(s))
    return done([{ kind: 'b184B-bane', targetBind: 'target0', bind: 'sac184B' }],
      [{ kind: 'target', bind: 'target0', scope: 'target enchantment', label: 'target enchantment' }, { kind: 'b184B-bane', bind: 'sac184B', targetBind: 'target0', label: 'sacrifice?' }]);
  // Nexus Mentality (both modes)
  if (/^move all counters from target nonland permanent you control onto another target nonland permanent you control$/i.test(s))
    return done([{ kind: 'b184B-move-counters', from: 'target0', to: 'target1' }], [
      { kind: 'target', bind: 'target0', scope: 'target nonland permanent you control', label: 'permanent to take counters from' },
      { kind: 'target', bind: 'target1', scope: 'target nonland permanent you control', label: 'another permanent to move them onto', excludeBind: 'target0' }]);
  if (/^remove all counters from target nonland permanent you control\. draw a card for each counter removed this way$/i.test(s))
    return done([{ kind: 'b184B-strip-counters', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target nonland permanent you control', label: 'target nonland permanent you control' }]);
  // Holy Avenger: "it" is the equipped creature (the one that dealt the damage)
  if (named('Holy Avenger') && /^(?:you may )?put an aura card from your hand onto the battlefield attached to it$/i.test(s)) return asked('b184B-avenger');
  // "When you next cast … this turn, copy it" with "copy it" wording, a subtype (Lesson) or a mana value limit (Jeong Jeong, Rimefire Torque)
  if ((m = s.match(/^(.+?\. )?when you next cast (an instant or sorcery|a lesson) spell( with mana value (\d+) or less)? this turn, copy (?:it|that spell)(?:\.| and) (you may choose new targets for the copy)$/i))
    && (m[2].toLowerCase() === 'a lesson' || m[3] || /copy it/i.test(s))) {
    const copy = c('When you next cast an instant or sorcery spell this turn, copy that spell. You may choose new targets for the copy.');
    if (!ok(copy) || copy.effects.length !== 1 || copy.effects[0].kind !== 'delay') return null;
    const fx = structuredClone(copy.effects[0]);
    if (m[2].toLowerCase() === 'a lesson') fx.when.spell = 'lesson';
    if (m[3]) fx.when.maxMvB184 = Number(m[4]);
    if (!m[1]) return done([fx]);
    const first = c(m[1].trim());
    return ok(first) && !first.requirements.length ? done([...first.effects, fx]) : null;
  }
  // Galvanic Relay / Brazen Cannonade: the exiled card can be played only later
  if (/^exile the top card of your library\. during your next turn, you may play that card$/i.test(s)) return done([{ kind: 'b184B-exile-later', until: 'b184B-next-turn' }]);
  if ((m = s.match(/^(if you attacked this turn, )?exile the top card of your library\. until end of combat on your next turn, you may play that card$/i))) {
    const fx = { kind: 'b184B-exile-later', until: 'b184B-combat' };
    return done(m[1] ? [{ kind: 'condition', test: 'b110-amount', expr: { kind: 'b101-tally', what: 'attacked' }, min: 1, skip: 1 }, fx] : [fx]);
  }
  // Fireglass Mentor
  if ((m = s.match(/^(?:if an opponent lost life this turn, )(exile the top two cards of your library\. choose one of them\. until end of turn, you may play that card)$/i))) {
    const r = c(`${m[1]}.`);
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'impulse' ? done([{ kind: 'condition', test: 'opponent-lost-life', skip: 1 }, ...r.effects], r.requirements) : null;
  }
  // Blizzard Brawl
  if (/^choose target creature you control and target creature you don't control\. if you control three or more snow permanents, the creature you control gets \+1\/\+0 and gains indestructible until end of turn\. then those creatures fight each other$/i.test(s)) {
    const f = c("Target creature you control fights target creature you don't control.");
    if (!ok(f) || f.effects.length !== 1 || f.effects[0].kind !== 'fight') return null;
    const mine = f.effects[0].sourceBind;
    return done([{ kind: 'condition', test: 'control', subject: 'snow permanent', min: 3, skip: 2 }, { kind: 'pump', bind: mine, power: 1, toughness: 0, expires: 'cleanup' },
      { kind: 'grant-keyword', bind: mine, keyword: 'indestructible', enabled: true, expires: 'cleanup' }, ...f.effects], f.requirements);
  }
  // Fight as One (second mode)
  if ((m = s.match(/^target non-human creature you control (gets \+\d+\/\+\d+ and gains indestructible until end of turn)$/i))) {
    const r = c(`Target creature you control ${m[1]}.`);
    return ok(r) && r.requirements.length === 1 && r.requirements[0].scope === 'target creature you control'
      ? done(r.effects, [{ ...r.requirements[0], scope: 'target non-human creature you control', label: 'target non-Human creature you control' }]) : null;
  }
  // Tuktuk Scrapper
  if (new RegExp(`^(you may )?destroy target artifact\\. if that artifact is put into a graveyard this way, ${SELF} deals damage to that artifact's controller equal to the number of allies you control$`, 'i').test(s)) {
    const r = c('Destroy target artifact.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1) return null;
    const mayBind = /^you may /i.test(s) ? 'may184B' : null;
    return done([{ kind: 'b184B-scrap', fx: r.effects[0], mayBind }], [...(mayBind ? [{ kind: 'yes-no', bind: mayBind, label: 'Destroy target artifact?' }] : []), ...r.requirements]);
  }
  // Sycorax Commander
  if (new RegExp(`^each opponent faces a villainous choice \\u2014 that opponent discards all the cards in their hand, then draws that many cards minus one, or ${SELF} deals damage to that player equal to the number of cards in their hand$`, 'i').test(s))
    return asked('b184B-sycorax');
  // Reality Smasher
  if (named('Reality Smasher') && /^counter that spell unless its controller discards a card$/i.test(s)) return asked('b184B-smasher');
  // Dash Hopes
  if (/^any player may pay 5 life\. if a player does, counter dash hopes$/i.test(s) && named('Dash Hopes')) return asked('b184B-dash');
  // Bring the Ending
  if (/^counter target spell unless its controller pays \{2\}\. (?:corrupted \u2014 )?counter that spell instead if its controller has three or more poison counters$/i.test(s)) {
    const r = c('Counter target spell unless its controller pays {2}.');
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'unless-pays' || r.effects[1].kind !== 'counter-spell') return null;
    return done([{ kind: 'b184B-corrupted', bind: r.effects[1].bind }, { ...r.effects[0], b184BCorrupt: r.effects[1].bind }, r.effects[1]], r.requirements);
  }
  // Aloy: "them" is the attacking artifact creatures
  if (named('Aloy, Savior of Meridian') && /^discover x, where x is the greatest power among them$/i.test(s)) return done([{ kind: 'b184B-aloy' }]);
  // Cemetery Protector
  if (named('Cemetery Protector')) {
    if (/^exile a card from a graveyard$/i.test(s)) return asked('b184B-protector');
    if (/^(?:if it shares a card type with the exiled card, )create a 1\/1 white human creature token$/i.test(s)) {
      const r = c('Create a 1/1 white Human creature token.');
      return ok(r) && r.effects.length === 1 && !r.requirements.length ? done([{ kind: 'b184B-shares-type', skip: 1 }, ...r.effects]) : null;
    }
  }
  return null;
}

// ---------------------------------------------------------------- choices (gathered just before it resolves)

export function gatherB184B(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b184B-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const row = (card, p, sub) => util.cardOption(game, card, p, sub);
  const one = (sub, who, rows, prompt, extra = {}) => ask(`${key}:${sub}`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'choose-one', title: `${name} \u2014 ${who.displayName}`, prompt, options: rows, ...extra }));
  const many = (sub, who, rows, min, max, prompt) => [].concat(ask(`${key}:${sub}`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'choose-many', title: `${name} \u2014 ${who.displayName}`, prompt, options: rows, min, max })) || []).filter(id => rows.some(r => r.id === id));
  const exactly = (sub, who, rows, n, prompt) => {
    const k2 = Math.max(0, Math.min(n, rows.length));
    if (!k2) return [];
    return k2 === rows.length ? rows.map(r => r.id) : many(sub, who, rows, k2, k2, prompt);
  };
  const confirm = (sub, who, prompt, yesLabel, noLabel) => !!ask(`${key}:${sub}`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'confirm', title: `${name} \u2014 ${who.displayName}`, prompt, yesLabel, noLabel }));
  const set = v => { bindings[req.bind] = v; return true; };
  const controllerOf = id => { const h = onField(game, id); return h ? playerOf(game, h.card.controllerId || h.player.playerId) : null; };

  if (k === 'b184B-scorch') {
    const who = controllerOf(bindings[req.targetBind]);
    if (!who) return set(false);
    return set(confirm('may', who, `${name} is about to deal ${req.creature} damage to ${nameOf(game, onField(game, bindings[req.targetBind]).card)}. Have it deal ${req.amount} damage to you instead?`, `Take ${req.amount} damage`, 'No'));
  }
  if (k === 'b184B-negator') {
    const who = controllerOf(bindings.sourceId) || me;
    const rows = (who.deck.battlefield || []).map(x => row(x, who));
    return set(exactly('sac', who, rows, Number(bindings.eventAmount || 0), `Sacrifice ${Math.min(Number(bindings.eventAmount || 0), rows.length)} permanents.`));
  }
  if (k === 'b184B-sifter') {
    const picks = {};
    for (const p of inOrder(game)) {
      const gy = p.deck.graveyard || [];
      const types = CREATURE_TYPES.map(t => ({ t, n: gy.filter(x => typesOf(definitionFor(game, x)).includes(t)).length })).filter(x => x.n);
      if (!types.length) continue;
      types.sort((a, b) => b.n - a.n || a.t.localeCompare(b.t));
      const type = one(`type:${p.playerId}`, p, types.map(x => ({ id: x.t, label: x.t, sub: `${x.n} card${x.n === 1 ? '' : 's'} in your graveyard` })), 'Choose a creature type.');
      const rows = gy.filter(x => typesOf(definitionFor(game, x)).includes(type)).map(x => row(x, p, 'Your graveyard'));
      if (rows.length) picks[p.playerId] = many(`cards:${p.playerId}`, p, rows, 0, rows.length, `Return any number of ${type} cards to your hand.`);
    }
    return set(picks);
  }
  if (k === 'b184B-cloud') {
    const x = Math.max(0, Number(bindings.X || 0)), out = {};
    for (const p of inOrder(game)) out[p.playerId] = { discard: exactly(`discard:${p.playerId}`, p, (p.deck.hand || []).map(y => row(y, p)), x, `Discard ${x} card${x === 1 ? '' : 's'}.`) };
    for (const p of inOrder(game)) out[p.playerId].creatures = exactly(`creatures:${p.playerId}`, p, creaturesOf(game, p).map(y => row(y, p)), x, `Sacrifice ${x} creature${x === 1 ? '' : 's'}.`);
    for (const p of inOrder(game)) {
      const gone = new Set(out[p.playerId].creatures);
      out[p.playerId].lands = exactly(`lands:${p.playerId}`, p, landsOf(game, p).filter(y => !gone.has(y.instanceId)).map(y => row(y, p)), x, `Sacrifice ${x} land${x === 1 ? '' : 's'}.`);
    }
    return set(out);
  }
  if (k === 'b184B-jhoira') {
    const src = onField(game, bindings.sourceId);
    const x = src ? Number(src.card.counters?.ingenuity || 0) + 2 : 0;   // the two counters are put on first
    const rows = (me.deck.hand || []).filter(y => { const d = definitionFor(game, y); return isType(d, 'Artifact') && !/\bAura\b/.test(subOf(d)) && mv(d) <= x; }).map(y => row(y, me, `Mana value ${mv(definitionFor(game, y))}`));
    return set(rows.length ? one('put', me, rows, `You may put an artifact card with mana value ${x} or less onto the battlefield.`, { allowNone: true, noneLabel: 'None' }) : null);
  }
  if (k === 'b184B-tam') {
    const types = new Set();
    for (const y of me.deck.battlefield || []) { const d = definitionFor(game, y); if (isType(d, 'Planeswalker')) for (const t of subOf(d).trim().split(/\s+/).filter(Boolean)) types.add(t); }
    const times = [];
    for (let i = 0; i < types.size; i++) {
      util.gather(game, ctx, [{ kind: 'proliferate', bind: `tam184B${i}`, label: 'proliferate' }], bindings, ask, `${key}:p${i}`);
      times.push(`tam184B${i}`);
    }
    return set(times);
  }
  if (k === 'b184B-zimone') {
    const lib = me.deck.remainingLibrary || [], hand = me.deck.hand || [], picks = [];
    let lands = landsOf(game, me).length;
    for (let i = 0; i < 2; i++) {
      if (i === 1 && lands < 8) break;
      const rows = [...hand, ...lib.slice(0, i + 1)].filter(y => isType(definitionFor(game, y), 'Land') && !picks.includes(y.instanceId))
        .map(y => row(y, me, hand.includes(y) ? 'In your hand' : 'About to be drawn'));
      const pick = rows.length ? one(`land${i}`, me, rows, i ? 'You control eight or more lands: draw again, and you may put another land onto the battlefield tapped.' : 'Draw a card. You may put a land card onto the battlefield tapped.', { allowNone: true, noneLabel: 'None' }) : null;
      picks.push(pick || null);
      if (pick) lands++;
    }
    return set({ picks });
  }
  if (k === 'b184B-bane') {
    const who = controllerOf(bindings[req.targetBind]);
    if (!who) return set(false);
    const h = onField(game, bindings[req.targetBind]);
    return set(confirm('sac', who, `Sacrifice ${nameOf(game, h.card)}? If you don't, it deals ${mv(definitionFor(game, h.card))} damage to you.`, 'Sacrifice it', 'Take the damage'));
  }
  if (k === 'b184B-avenger') {
    const host = onField(game, bindings.eventCard);
    if (!host) return set(null);
    const rows = (me.deck.hand || []).filter(y => {
      const d = definitionFor(game, y);
      if (!/\bAura\b/.test(subOf(d))) return false;
      const phrase = enchantTarget(d);
      return !!phrase && enchantSupported(phrase) && !/player|opponent|graveyard/.test(phrase)
        && candidatesFor(game, { kind: 'target', scope: `target ${phrase}`, attachOnly: true }, me).some(r => r.id === host.card.instanceId);
    }).map(y => row(y, me, 'In your hand'));
    return set(rows.length ? one('aura', me, rows, `You may put an Aura onto ${nameOf(game, host.card)}.`, { allowNone: true, noneLabel: 'None' }) : null);
  }
  if (k === 'b184B-sycorax') {
    const out = {};
    for (const p of oppsOf(game, me.playerId)) {
      const n = (p.deck.hand || []).length;
      out[p.playerId] = confirm(`pick:${p.playerId}`, p, `Discard your hand (${n}) and draw ${Math.max(0, n - 1)}, or take ${n} damage?`, 'Discard and draw', `Take ${n} damage`);
    }
    return set(out);
  }
  if (k === 'b184B-smasher') {
    const spell = targetingSpell(game, bindings);
    const who = spell && playerOf(game, spell.controllerId);
    const rows = who ? (who.deck.hand || []).map(y => row(y, who)) : [];
    return set(rows.length ? one('discard', who, rows, `Discard a card, or your spell is countered.`, { allowNone: true, noneLabel: 'Don\u2019t discard' }) || null : null);
  }
  if (k === 'b184B-dash') {
    for (const p of inOrder(game)) {
      if (Number(p.life || 0) < 5) continue;
      if (confirm(`pay:${p.playerId}`, p, `Pay 5 life to counter ${name}?`, 'Pay 5 life', 'No')) return set(p.playerId);
    }
    return set(null);
  }
  if (k === 'b184B-protector') {
    const rows = alive(game).flatMap(p => (p.deck.graveyard || []).map(y => row(y, p, `${p.displayName}'s graveyard`)));
    return set(rows.length ? one('card', me, rows, 'Exile a card from a graveyard.') : null);
  }
  return false;
}

// ---------------------------------------------------------------- resolution

export function applyB184B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b184B-')) return false;
  const me = playerOf(game, controllerId);
  const chosen = bindings[effect.bind];
  const toZone = (id, zone, opts = {}) => moveCard(game, id, zone, { ...opts, onEvent: emitFx });
  const inZone = (id, zone) => { const z = locateCardInGame(game, id)?.zone; return z === zone || (zone === 'library' && z === 'remainingLibrary'); };
  const controls = (id, p) => { const h = onField(game, id); return !!h && (h.card.controllerId || h.player.playerId) === p.playerId; };
  const sacrifice = (id, p) => {
    if (!controls(id, p)) return false;
    const n = nameOf(game, onField(game, id).card);
    toZone(id, 'graveyard', { moveReason: 'sacrifice' });
    notes.push(`${p.displayName} sacrifices ${n}.`);
    return true;
  };
  const discard = (id, p) => { if (!inZone(id, 'hand')) return false; bindings.d184Bp = p.playerId; bindings.d184Bc = [id]; run([{ kind: 'discard', scope: 'you', amount: 1, bind: 'd184Bp', cardsBind: 'd184Bc' }]); return true; };

  if (k === 'b184B-scorch') {
    const h = onField(game, bindings[effect.targetBind]);
    if (!h) return true;
    if (chosen) { bindings.them184B = h.card.controllerId || h.player.playerId; run([effect.self]); }
    else run([effect.fx]);
    return true;
  }
  if (k === 'b184B-negator') {
    const who = alive(game).find(p => (chosen || []).some(id => controls(id, p)));
    if (who) for (const id of chosen || []) sacrifice(id, who);
    return true;
  }
  if (k === 'b184B-sifter') {
    for (const p of inOrder(game)) for (const id of chosen?.[p.playerId] || []) if (inZone(id, 'graveyard')) {
      const n = nameOf(game, locateCardInGame(game, id).card);
      toZone(id, 'hand');
      notes.push(`${p.displayName} returns ${n} to their hand.`);
    }
    return true;
  }
  if (k === 'b184B-cloud') {
    const x = Math.max(0, Number(bindings.X || 0)), order = inOrder(game);
    if (!x) return true;
    for (const p of order) run([{ kind: 'life', scope: 'you', amount: x, deltaSign: -1 }], null, p.playerId);
    for (const p of order) for (const id of chosen?.[p.playerId]?.discard || []) discard(id, p);
    for (const p of order) for (const id of chosen?.[p.playerId]?.creatures || []) sacrifice(id, p);
    for (const p of order) for (const id of chosen?.[p.playerId]?.lands || []) sacrifice(id, p);
    return true;
  }
  if (k === 'b184B-tap') {
    const who = bindings[effect.playerBind];
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const h = onField(game, id);
      if (h && (h.card.controllerId || h.player.playerId) === who) run([{ kind: 'tap', bind: 'tap184B' }], { tap184B: id });
    }
    return true;
  }
  if (k === 'b184B-jhoira') {
    if (chosen && inZone(chosen, 'hand')) {
      const n = nameOf(game, locateCardInGame(game, chosen).card);
      toZone(chosen, 'battlefield', { controllerId });
      notes.push(`${n} enters the battlefield.`);
    }
    return true;
  }
  if (k === 'b184B-tam') {
    for (const bind of chosen || []) run([{ kind: 'proliferate', bind }]);
    return true;
  }
  if (k === 'b184B-zimone') {
    for (const id of chosen?.picks || []) {
      run([{ kind: 'draw', scope: 'you', amount: 1 }]);
      if (id && inZone(id, 'hand')) {
        const n = nameOf(game, locateCardInGame(game, id).card);
        toZone(id, 'battlefield', { controllerId, tapped: true });
        notes.push(`${n} enters the battlefield tapped.`);
      }
    }
    return true;
  }
  if (k === 'b184B-bane') {
    const id = bindings[effect.targetBind], h = onField(game, id);
    if (!h) { notes.push('The enchantment is no longer there.'); return true; }
    const who = playerOf(game, h.card.controllerId || h.player.playerId), amount = mv(definitionFor(game, h.card));
    if (chosen) sacrifice(id, who);
    else if (amount) run([{ kind: 'damage', bind: 'bane184B', amount }], { bane184B: who.playerId, sourceId: id });
    return true;
  }
  if (k === 'b184B-move-counters') {
    const a = onField(game, bindings[effect.from]), b = onField(game, bindings[effect.to]);
    if (!a || !b || a.card === b.card) return true;   // one of them gone: nothing moves
    for (const [counter, n] of Object.entries({ ...(a.card.counters || {}) })) {
      if (!(Number(n) > 0)) continue;
      run([{ kind: 'counter', bind: 'to184B', counter, amount: Number(n) }], { to184B: b.card.instanceId });
      delete a.card.counters[counter];
    }
    notes.push(`The counters move from ${nameOf(game, a.card)} to ${nameOf(game, b.card)}.`);
    return true;
  }
  if (k === 'b184B-strip-counters') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) return true;
    let total = 0;
    for (const [counter, n] of Object.entries({ ...(h.card.counters || {}) })) if (Number(n) > 0) { total += Number(n); delete h.card.counters[counter]; }
    notes.push(`${total} counter${total === 1 ? ' is' : 's are'} removed from ${nameOf(game, h.card)}.`);
    if (total) run([{ kind: 'draw', scope: 'you', amount: total }]);
    return true;
  }
  if (k === 'b184B-avenger') {
    const host = onField(game, bindings.eventCard);
    if (chosen && host && inZone(chosen, 'hand')) {
      const n = nameOf(game, locateCardInGame(game, chosen).card);
      toZone(chosen, 'battlefield', { controllerId });
      attach(game, chosen, host.card.instanceId);
      notes.push(`${n} enters attached to ${nameOf(game, host.card)}.`);
    }
    return true;
  }
  if (k === 'b184B-exile-later') {
    const card = me?.deck?.remainingLibrary?.[0];
    if (!card) return true;
    const id = card.instanceId, n = nameOf(game, card);
    toZone(id, 'exile');
    const h = locateCardInGame(game, id);
    if (h?.zone === 'exile') h.card.playPermission = { playerId: controllerId, until: effect.until, grantedTurn: game.turnNumber };
    notes.push(`${me.displayName} exiles ${n} and may play it ${effect.until === 'b184B-next-turn' ? 'during their next turn' : 'until the end of combat on their next turn'}.`);
    return true;
  }
  if (k === 'b184B-scrap') {
    if (effect.mayBind && !bindings[effect.mayBind]) return true;
    const id = bindings[effect.fx.bind], h = onField(game, id);
    if (!h) return true;
    const who = h.card.controllerId || h.player.playerId;
    const allies = () => (me.deck.battlefield || []).filter(y => (/(?:^| )Ally(?= |$)/.test(subOf(definitionFor(game, y)).trim()) || /(?:^|\n)Changeling\b/i.test(definitionFor(game, y)?.oracleText || ''))).length;
    run([effect.fx]);
    if (!inZone(id, 'graveyard')) return true;
    const amount = allies();
    if (amount) run([{ kind: 'damage', bind: 'scrap184B', amount }], { scrap184B: who });
    return true;
  }
  if (k === 'b184B-sycorax') {
    for (const p of oppsOf(game, controllerId)) {
      if (chosen?.[p.playerId] === undefined) continue;
      const hand = (p.deck.hand || []).map(y => y.instanceId);
      if (chosen[p.playerId]) {
        for (const id of hand) discard(id, p);
        if (hand.length > 1) run([{ kind: 'draw', scope: 'you', amount: hand.length - 1 }], null, p.playerId);
      } else if (hand.length) run([{ kind: 'damage', bind: 'syc184B', amount: hand.length }], { syc184B: p.playerId });
    }
    return true;
  }
  if (k === 'b184B-smasher') {
    const spell = targetingSpell(game, bindings);
    if (!spell) return true;
    const who = playerOf(game, spell.controllerId);
    if (!(chosen && who && discard(chosen, who))) run([{ kind: 'counter-spell', bind: 'spell184B' }], { spell184B: spell.id });
    return true;
  }
  if (k === 'b184B-dash') {
    const who = playerOf(game, chosen);
    if (!who) return true;
    run([{ kind: 'life', scope: 'you', amount: 5, deltaSign: -1 }], null, who.playerId);
    run([{ kind: 'counter-spell', bind: 'eventStackId' }]);
    return true;
  }
  if (k === 'b184B-corrupted') {
    if (corruptedB184(game, bindings[effect.bind])) {   // counter it outright; no payment is offered
      run([{ kind: 'counter-spell', bind: effect.bind }]);
      bindings.skipEffects = 2;
    }
    return true;
  }
  if (k === 'b184B-aloy') {
    const attacking = new Set((game.combatState?.attackers || []).map(a => a.instanceId));
    const powers = (me.deck.battlefield || []).filter(y => attacking.has(y.instanceId) && (y.controllerId || me.playerId) === controllerId)
      .map(y => ({ y, d: definitionFor(game, y) })).filter(o => isType(o.d, 'Artifact') && isType(o.d, 'Creature')).map(o => Number(effectivePower(o.y, o.d, game)) || 0);
    if (powers.length) run([{ kind: 'request-special', special: 'discover', amount: Math.max(0, ...powers) }]);
    return true;
  }
  if (k === 'b184B-protector') {
    if (!chosen || !inZone(chosen, 'graveyard')) return true;
    const n = nameOf(game, locateCardInGame(game, chosen).card);
    toZone(chosen, 'exile');
    const src = onField(game, bindings.sourceId);
    if (src && inZone(chosen, 'exile')) src.card.exiledB184 = [...(src.card.exiledB184 || []), chosen];
    notes.push(`${me.displayName} exiles ${n}.`);
    return true;
  }
  if (k === 'b184B-shares-type') {
    const src = onField(game, bindings.sourceId), it = locateCardInGame(game, bindings.eventCard);
    const types = d => ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Land', 'Planeswalker', 'Sorcery', 'Kindred', 'Tribal'].filter(t => isType(d, t));
    const mine = it ? types(definitionFor(game, it.card)) : [];
    const shares = (src?.card.exiledB184 || []).some(id => { const h = locateCardInGame(game, id); return h?.zone === 'exile' && types(definitionFor(game, h.card)).some(t => mine.includes(t)); });
    if (!shares) bindings.skipEffects = effect.skip;
    return true;
  }
  return true;
}
