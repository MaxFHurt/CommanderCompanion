// Card rules batch 80 (agent C, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices that depend on the game as the spell
// or ability resolves (including another player's "may pay") are custom requirement kinds (b190C-…); what they pay is paid as
// the effect resolves.
//  Martyr's Cry, Granulate, Dread Charge, Consuming Ferocity, Scrounge, Phyrexian Grimoire, Eye of Yawgmoth, Wild Might,
//  Rhystic Shield, Nakaya Shade, Cankerous Thirst, Barrin's Unmaking, Skullscorch, Crumble to Dust, Lobotomy, Revenant Patriarch,
//  Pillar Tombs of Aku, Parallax Nexus, Urza's Miter, Fold into Aether, Zombie Boa, Emberwilde Djinn, Crashing Boars,
//  Barreling Attack, Outbreak, Midnight Ritual, Tropical Storm, Glyph of Doom, Taunt, Foreshadow, Erhnam Djinn,
//  Desperate Research, Shower of Coals.
import { definitionFor, locateCardInGame, moveCard, changeControl } from './effects.js';
import { planMana, playerManaAvailability } from './rules.js';
import { effectivePower, cardHasKeyword } from './combat.js';
import { payMana } from './transactions.js';
import { shuffleLibrary } from './deck.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const head = d => String(d?.typeLine || '').split('—')[0];
const subs = d => String(d?.typeLine || '').split('—')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const changeling = d => /(?:^|\n)Changeling\b/i.test(String(d?.oracleText || '')) || (d?.keywords || []).some(k => /^changeling$/i.test(k));
const hasSub = (d, t) => subs(d).trim().toLowerCase().split(/\s+/).includes(String(t).toLowerCase()) || changeling(d);
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const allField = game => (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(card => ({ card, player: p, controller: card.controllerId || p.playerId })));
const inOrder = (game, firstId) => { const all = (game.players || []).filter(x => !x.eliminated); const at = Math.max(0, all.findIndex(x => x.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const colorsOf = (game, c) => (c?.faceDownKind ? [] : definitionFor(game, c)?.colors || []);
const WORD = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
const CODE = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const BASIC_NAMES = ['plains', 'island', 'swamp', 'mountain', 'forest', 'wastes', 'snow-covered plains', 'snow-covered island', 'snow-covered swamp', 'snow-covered mountain', 'snow-covered forest', 'snow-covered wastes'];
const isBasicLand = d => /\bBasic\b/.test(head(d)) && isType(d, 'Land');
const cardName = (game, c) => (c?.faceDownKind ? '' : String(definitionFor(game, c)?.name || ''));
const namedAs = (game, c, n) => { const full = cardName(game, c).toLowerCase(), want = String(n || '').trim().toLowerCase(); return !!want && !!full && (full === want || full.split(' // ').includes(want)); };
const lifePoints = p => Number(p?.life || 0);

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB190C(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/^Devoid /, '');
  if (!compileFn || !s) return null;
  const l = s.toLowerCase(), is = n => String(sourceName || '') === n;
  const c = t => compileFn(t, { sourceName });
  const one = (t, kind) => { const r = c(t); return ok(r) && r.effects.length === 1 && (!kind || r.effects[0].kind === kind) ? r : null; };
  const asked = (kind, extra = {}) => done([{ kind, bind: kind, ...extra }], [{ kind, bind: kind, ...extra }]);
  const playerReq = (opponent = false) => ({ kind: 'player', bind: 'player0', scope: opponent ? 'opponent' : 'player', label: opponent ? 'target opponent' : 'target player' });
  const targetedPlayer = (kind, opponent = false) => done([{ kind, bind: kind, playerBind: 'player0' }], [playerReq(opponent), { kind, bind: kind, playerBind: 'player0' }]);
  let m;

  if (l === 'exile all white creatures. for each creature exiled this way, its controller draws a card') return done([{ kind: 'b190C-martyr' }]);
  if (l === 'destroy each nonland artifact with mana value 4 or less') return done([{ kind: 'b190C-granulate' }]);
  if ((m = l.match(/^(white|blue|black|red|green) creatures you control can't be blocked this turn except by \1 creatures$/))) return done([{ kind: 'b190C-dread', color: CODE[m[1]] }]);
  if (l === 'put a +1/+0 counter on enchanted creature. if that creature has three or more +1/+0 counters on it, it deals damage equal to its power to its controller, then destroy that creature and it can\'t be regenerated') return done([{ kind: 'b190C-ferocity' }]);
  if (l === 'target opponent chooses an artifact card in their graveyard. put that card onto the battlefield under your control') return targetedPlayer('b190C-scrounge', true);
  if (l === 'target opponent chooses one of the top two cards of your graveyard. exile that card and put the other one into your hand') return targetedPlayer('b190C-grimoire', true);
  if (l === "reveal a number of cards from the top of your library equal to the sacrificed creature's power. put one into your hand and exile the rest") return asked('b190C-yawgmoth');

  // "… unless any player pays {2}": every player is asked in turn order as it resolves.
  if ((m = l.match(/^(target creature gets \+1\/\+1 until end of turn)\. that creature gets an additional (\+4\/\+4) until end of turn unless any player pays (\{2\})$/))) {
    const a = one('Target creature gets +1/+1 until end of turn.', 'pump'), b = one('Target creature gets +4/+4 until end of turn.', 'pump');
    if (!a || !b) return null;
    return done([a.effects[0], { kind: 'b190C-anypay', bind: 'b190C-anypay', cost: '{2}', skip: 1 }, { ...b.effects[0], bind: a.effects[0].bind }], [...a.requirements, { kind: 'b190C-anypay', bind: 'b190C-anypay', cost: '{2}' }]);
  }
  if (l === 'creatures you control get +0/+1 until end of turn. they get an additional +0/+2 until end of turn unless any player pays {2}') {
    const a = one('Creatures you control get +0/+1 until end of turn.', 'pump-each'), b = one('Creatures you control get +0/+2 until end of turn.', 'pump-each');
    return a && b ? done([a.effects[0], { kind: 'b190C-anypay', bind: 'b190C-anypay', cost: '{2}', skip: 1 }, b.effects[0]], [{ kind: 'b190C-anypay', bind: 'b190C-anypay', cost: '{2}' }]) : null;
  }
  if (l === 'this creature gets +1/+1 until end of turn unless any player pays {2}') {
    const a = one('This creature gets +1/+1 until end of turn.', 'pump');
    return a && !a.requirements.length ? done([{ kind: 'b190C-anypay', bind: 'b190C-anypay', cost: '{2}', skip: 1 }, a.effects[0]], [{ kind: 'b190C-anypay', bind: 'b190C-anypay', cost: '{2}' }]) : null;
  }

  if (l === 'if {b} was spent to cast this spell, you may have target creature get -3/-3 until end of turn. if {g} was spent to cast this spell, you may have target creature get +3/+3 until end of turn') {
    const t = bind => ({ kind: 'target', bind, scope: 'target creature', label: bind === 'target0' ? 'Target creature (-3/-3 if {B} was spent)' : 'Target creature (+3/+3 if {G} was spent)' });
    return done([{ kind: 'b190C-thirst', bind: 'b190C-thirst' }], [t('target0'), t('target1'), { kind: 'b190C-thirst', bind: 'b190C-thirst' }]);
  }
  if (l === "return target permanent to its owner's hand if that permanent shares a color with the most common color among all permanents or a color tied for most common") {
    const a = one("Return target permanent to its owner's hand.");
    return a && a.requirements.length === 1 ? done([{ kind: 'b190C-unmaking', bind: a.effects[0].bind, move: a.effects[0] }], a.requirements) : null;
  }
  if (is('Skullscorch') && l === 'target player discards two cards at random unless that player has skullscorch deal 4 damage to them') {
    const a = one('Target player discards two cards at random.');
    return a && a.requirements.length === 1 && a.requirements[0].bind === 'player0'
      ? done([{ kind: 'b190C-scorch', bind: 'b190C-scorch', discard: a.effects[0] }], [a.requirements[0], { kind: 'b190C-scorch', bind: 'b190C-scorch', playerBind: 'player0' }]) : null;
  }
  if (l === "exile target nonbasic land. search its controller's graveyard, hand, and library for any number of cards with the same name as that land and exile them. then that player shuffles") {
    const a = one('Exile target nonbasic land.', 'exile');
    return a && a.requirements.length === 1 ? done([{ kind: 'b190C-crumble', bind: a.effects[0].bind }], [a.requirements[0], { kind: 'b190C-crumblepick', bind: 'b190C-crumblepick', targetBind: a.effects[0].bind }]) : null;
  }
  if (l === "target player reveals their hand, then you choose a card other than a basic land card from it. search that player's graveyard, hand, and library for all cards with the same name as the chosen card and exile them. then that player shuffles") return targetedPlayer('b190C-lobotomy');
  if (l === 'target player skips their next combat phase') return done([{ kind: 'b190C-skipcombat', bind: 'player0' }], [playerReq()]);
  if (l === 'that player may sacrifice a creature of their choice. if that player doesn\'t, they lose 5 life and you sacrifice this enchantment') return asked('b190C-tombs');
  if (l === 'each player returns to their hand all cards they own exiled with it') {
    const a = one('Each player returns to the battlefield all cards they own exiled with this enchantment.', 'linked-move');
    return a && !a.requirements.length ? done([{ ...a.effects[0], to: 'hand' }]) : null;
  }
  // Urza's Miter: the "if it wasn't sacrificed" part is checked by the trigger match (triggerMatchB190C).
  if (is("Urza's Miter") && l === "if it wasn't sacrificed, you may pay {3}. if you do, draw a card") { const a = c('You may pay {3}. If you do, draw a card.'); return ok(a) ? a : null; }
  if (l === 'counter target spell. if that spell is countered this way, its controller may put a creature card from their hand onto the battlefield') {
    const a = one('Counter target spell.', 'counter-spell');
    return a && a.requirements.length === 1
      ? done([{ kind: 'b190C-foldremember', bind: a.effects[0].bind }, a.effects[0], { kind: 'b190C-fold', bind: 'b190C-fold' }], [a.requirements[0], { kind: 'b190C-fold', bind: 'b190C-fold', stackBind: a.effects[0].bind }]) : null;
  }
  if (l === 'choose a color. whenever this creature becomes blocked by a creature of that color this turn, destroy that creature. activate only as a sorcery' || l === 'choose a color. whenever this creature becomes blocked by a creature of that color this turn, destroy that creature')
    return done([{ kind: 'b190C-boa', colorBind: 'color0' }], [{ kind: 'color', bind: 'color0', includeColorless: false, label: 'Choose a color' }]);
  if (l === 'destroy the blockers of that color') return is('Zombie Boa') ? done([{ kind: 'b190C-boakill' }]) : null;
  if (l === 'that player may pay {r}{r} or 2 life. if the player does, they gain control of this creature') return asked('b190C-djinn');
  if (l === 'defending player chooses an untapped creature they control. that creature blocks this creature this turn if able') return asked('b190C-boars');
  if (l === 'target creature gains trample until end of turn. when that creature becomes blocked this turn, it gets +1/+1 until end of turn for each creature blocking it') {
    const a = one('Target creature gains trample until end of turn.', 'grant-keyword');
    return a && a.requirements.length === 1 ? done([a.effects[0], { kind: 'b190C-barrel', bind: a.effects[0].bind }], a.requirements) : null;
  }
  if (l === 'choose a creature type. all creatures of that type get -1/-1 until end of turn') {
    const a = c("Choose a creature type. Destroy all creatures that aren't of the chosen type.");
    return ok(a) && a.effects[0].kind === 'choose-creature-type' && a.requirements.length === 1 ? done([a.effects[0], { kind: 'b190C-outbreak' }], a.requirements) : null;
  }
  if (l === 'exile x target creature cards from your graveyard. for each creature card exiled this way, create a 2/2 black zombie creature token') {
    const a = one('Return X target creature cards from your graveyard to your hand.', 'graveyard-to-hand-many'), t = one('Create a 2/2 black Zombie creature token.', 'create-token');
    return a && t ? done([{ kind: 'b190C-ritual', bind: a.effects[0].bind, token: t.effects[0] }], a.requirements) : null;
  }
  if (is('Tropical Storm') && l === 'tropical storm deals x damage to each creature with flying and 1 additional damage to each blue creature') return done([{ kind: 'b190C-storm' }]);
  if (l === "choose target wall creature. at this turn's next end of combat, destroy all creatures that were blocked by that creature this turn") {
    const a = c('Choose target Wall creature.');
    return ok(a) && a.requirements.length === 1 ? done([{ kind: 'b190C-glyph', bind: a.requirements[0].bind }], a.requirements) : null;
  }
  if (l === 'destroy the creatures that wall blocked') return is('Glyph of Doom') ? done([{ kind: 'b190C-glyphkill' }]) : null;
  if (l === "during target player's next turn, creatures that player controls attack you if able") return done([{ kind: 'b190C-taunt', bind: 'player0' }], [playerReq()]);
  if ((m = s.match(/^Choose a card name, then target opponent mills a card\. If a card with the chosen name was milled this way, you draw a card\. (Draw a card at the beginning of the next turn's upkeep)$/i))) {
    const later = c(m[1] + '.'), mill = one('Target opponent mills a card.', 'mill');
    return ok(later) && !later.requirements.length && mill && mill.requirements.length === 1
      ? done([{ kind: 'b190C-foreshadow', bind: 'b190C-name', mill: mill.effects[0] }, ...later.effects], [mill.requirements[0], { kind: 'b190C-name', bind: 'b190C-name' }]) : null;
  }
  if (l === 'target non-wall creature an opponent controls gains forestwalk until your next upkeep') {
    const a = one('Target creature gains forestwalk until end of turn.', 'grant-keyword');
    return a && a.requirements.length === 1
      ? done([{ ...a.effects[0], expires: 'your-next-turn' }], [{ ...a.requirements[0], scope: 'target non-wall creature an opponent controls', label: 'target non-Wall creature an opponent controls' }]) : null;
  }
  if (l === 'choose a card name other than a basic land card name. reveal the top seven cards of your library and put all of them with that name into your hand. exile the rest') return asked('b190C-research');
  if (is('Shower of Coals') && l === 'shower of coals deals 2 damage to each of up to three targets. threshold — shower of coals deals 4 damage to each of those permanents and/or players instead if there are seven or more cards in your graveyard') {
    const a = one('Shower of Coals deals 2 damage to each of up to three targets.', 'b101-each-bound');
    return a ? done([{ kind: 'b190C-coals', each: a.effects[0] }], a.requirements) : null;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
/** triggers.js hook: Urza's Miter. Returns undefined when the wording is not this one. */
export const WORDING_B190C = /^Whenever an artifact you control is put into a graveyard from the battlefield$/i;
export function triggerMatchB190C(game, row, t, event) {
  if (row.definition?.name !== "Urza's Miter" || !WORDING_B190C.test(t)) return undefined;
  if (event.type !== 'leaves-battlefield' || event.destination !== 'graveyard') return false;
  if ((event.controllerId || null) !== row.player?.playerId || !isType({ typeLine: event.typeLine }, 'Artifact')) return false;
  return !(game.sacrificedB190C || []).includes(event.sourceId);
}
/** triggers.js tally hook: which cards left the battlefield by being sacrificed (the 'sacrificed' event comes first). */
export function tallyB190C(game, event) {
  if (event?.type === 'sacrificed' && event.sourceId) game.sacrificedB190C = [...(game.sacrificedB190C || []).filter(x => x !== event.sourceId), event.sourceId].slice(-200);
  else if (event?.type === 'enters-battlefield' && (game.sacrificedB190C || []).includes(event.sourceId)) game.sacrificedB190C = game.sacrificedB190C.filter(x => x !== event.sourceId);
}
/** triggers.js delayed-trigger hook: "When that creature becomes blocked this turn" (Barreling Attack, Zombie Boa). */
export function dueB190C(game, d, event) {
  const w = d.when || {};
  // "at this turn's next end of combat" (Glyph of Doom): once, and only this turn.
  if (w.event === 'end-combat' && w.turnB190C !== undefined) return Number(game.turnNumber || 0) !== w.turnB190C ? { due: false, keep: false } : { due: event.type === 'end-combat', keep: event.type !== 'end-combat' };
  if (w.event !== 'b190C-blocked') return null;
  if (Number(game.turnNumber || 0) !== w.turn) return { due: false, keep: false };
  return { due: event.type === 'b190C-blocked' && event.attackerId === w.attackerId, keep: true };
}
/** flow.js hook: blockers are declared; one 'b190C-blocked' event per blocked attacker. */
export function blockedEventsB190C(game, queue) {
  if (!(game.delayedTriggers || []).some(d => d.when?.event === 'b190C-blocked')) return;
  const blocked = new Set(Object.values(game.combatState?.blocks || {}).flatMap(b => (b?.assignments || []).map(x => x.attackerId)));
  for (const a of game.combatState?.attackers || []) if (blocked.has(a.instanceId)) queue({ type: 'b190C-blocked', attackerId: a.instanceId, sourceId: a.instanceId, controllerId: a.playerId });
}
const blockersOf = (game, attackerId) => [...new Set(Object.values(game.combatState?.blocks || {}).flatMap(b => (b?.assignments || []).filter(x => x.attackerId === attackerId).map(x => x.blockerId)))];

/** rules.js block hook: Dread Charge. Returns a reason, or ''. */
export function blockReasonB190C(game, attacker, blocker) {
  for (const r of game?.dreadB190C || []) {
    if (r.turn !== game.turnNumber) continue;
    if ((attacker?.controllerId || '') !== r.playerId || !colorsOf(game, attacker).includes(r.color)) continue;
    if (blocker && !colorsOf(game, blocker).includes(r.color)) return `This attacker can be blocked only by ${WORD[r.color]} creatures.`;
  }
  return '';
}
/** flow.js turn-start hook: Taunt covers the target player's next turn. */
export function turnStartB190C(game, player) {
  for (const p of game.players || []) if (p.tauntB190C?.active) delete p.tauntB190C;
  if (player?.tauntB190C) player.tauntB190C = { ...player.tauntB190C, active: true };
}
/** rules.js required-attacks hook: who this player's creatures must attack this turn (Taunt), or null. */
export function tauntedB190C(player) { return player?.tauntB190C?.active ? player.tauntB190C.by : null; }

// ---------------------------------------------------------------------------------------------
/** Questions asked as the spell or ability resolves (hooked from effects-catalog.js gatherRequirement). */
export function gatherB190C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (!String(req.kind).startsWith('b190C-')) return false;
  const me = ctx?.player, name = ctx?.sourceName || 'Effect';
  const opt = (c, p, sub) => util.cardOption(game, c, p, sub);
  const set = v => { bindings[req.bind] = v; return true; };
  const one = (k, player, options, prompt, { none = false, noneLabel = 'None' } = {}) => {
    if (!options.length) return null;
    const pick = ask(k, () => ({ ...base, playerId: player.playerId, cancellable: false, kind: 'choose-one', private: true, title: `${name} — ${player.displayName}`, prompt, options, ...(none ? { allowNone: true, noneLabel } : {}) }));
    if (options.some(o => o.id === pick)) return pick;
    return none ? null : options[0].id;
  };
  const many = (k, player, options, max, prompt) => {
    if (!options.length || max <= 0) return [];
    const got = [].concat(ask(k, () => ({ ...base, playerId: player.playerId, cancellable: false, kind: 'choose-many', private: true, title: `${name} — ${player.displayName}`, prompt, options, min: 0, max })) || []).filter(id => options.some(o => o.id === id));
    return [...new Set(got)].slice(0, max);
  };
  const askName = (k, prompt) => {
    const seen = [...new Set((game.players || []).flatMap(p => ['battlefield', 'graveyard', 'exile'].flatMap(z => p.deck?.[z] || [])).map(c => cardName(game, c)).filter(Boolean))];
    return String(ask(k, () => ({ ...base, playerId: me.playerId, cancellable: false, kind: 'text', title: `${name} — ${me.displayName}`, prompt, suggestions: seen, private: true })) || '').trim();
  };
  const them = req.playerBind ? playerOf(game, bindings[req.playerBind]) : null;
  const yesNo = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];

  if (req.kind === 'b190C-anypay') {
    for (const q of inOrder(game, game.activePlayerId)) {
      const plan = planMana(playerManaAvailability(q, game), req.cost, 0, { lifeAvailable: 0 });
      if (!plan.ok) continue;
      const pick = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — pay ${req.cost}?`, prompt: `If any player pays ${req.cost}, the extra bonus does not happen.`, options: [{ id: 'pay', label: `Pay ${req.cost}` }, { id: 'no', label: 'Don’t pay' }] }));
      if (pick === 'pay') return set({ playerId: q.playerId });
    }
    return set({ playerId: null });
  }
  if (req.kind === 'b190C-scrounge') {
    if (!them) return set(null);
    const rows = (them.deck?.graveyard || []).filter(c => isType(definitionFor(game, c), 'Artifact')).map(c => opt(c, them, 'In your graveyard'));
    return set({ id: one(key, them, rows, 'Choose an artifact card in your graveyard: it enters under the other player’s control.') });
  }
  if (req.kind === 'b190C-grimoire') {
    if (!them) return set(null);
    const ids = (me.deck?.graveyard || []).slice(-2);
    return set({ ids: ids.map(c => c.instanceId), pick: one(key, them, ids.map(c => opt(c, me, 'Top of that graveyard')), 'Choose a card: it is exiled, the other goes to its owner’s hand.') });
  }
  if (req.kind === 'b190C-yawgmoth') {
    const top = (me.deck?.remainingLibrary || []).slice(0, Math.max(0, Number(bindings.sacrificedPower || 0)));
    return set({ ids: top.map(c => c.instanceId), keep: one(key, me, top.map(c => opt(c, me, 'Revealed')), 'Put one into your hand. The rest are exiled.') });
  }
  if (req.kind === 'b190C-thirst') {
    const spent = (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.colorsSpent || [], out = {};
    const may = (color, bind, words) => {
      if (!spent.includes(color) || !onField(game, bindings[bind])) return false;
      return one(`${key}:${color}`, me, yesNo, `Give ${nameOf(game, onField(game, bindings[bind]).card)} ${words} until end of turn?`) === 'yes';
    };
    out.B = may('B', 'target0', '-3/-3'); out.G = may('G', 'target1', '+3/+3');
    return set(out);
  }
  if (req.kind === 'b190C-scorch') {
    if (!them) return set(null);
    return set({ take: one(key, them, [{ id: 'discard', label: 'Discard two cards at random' }, { id: 'damage', label: 'Take 4 damage' }], 'Discard two cards at random, or take 4 damage?') === 'damage' });
  }
  if (req.kind === 'b190C-crumblepick') {
    const h = onField(game, bindings[req.targetBind]);
    if (!h) return set(null);
    const who = playerOf(game, ctrlOf(h)), n = cardName(game, h.card);
    const rows = ['graveyard', 'hand', 'remainingLibrary'].flatMap(z => (who.deck?.[z] || []).filter(c => namedAs(game, c, n)).map(c => opt(c, who, z === 'remainingLibrary' ? 'In their library' : `In their ${z}`)));
    return set({ playerId: who.playerId, ids: many(key, me, rows, rows.length, `Exile any number of cards named ${n}.`) });
  }
  if (req.kind === 'b190C-lobotomy') {
    if (!them) return set(null);
    const rows = (them.deck?.hand || []).filter(c => !isBasicLand(definitionFor(game, c))).map(c => opt(c, them, 'In their hand'));
    const id = one(key, me, rows, `${them.displayName}’s hand: ${(them.deck?.hand || []).map(c => cardName(game, c)).join(', ') || 'empty'}. Choose a card other than a basic land card.`);
    return set({ playerId: them.playerId, id });
  }
  if (req.kind === 'b190C-tombs') {
    const q = playerOf(game, bindings.eventPlayer) || playerOf(game, game.activePlayerId);
    const rows = allField(game).filter(x => x.controller === q.playerId && isType(definitionFor(game, x.card), 'Creature')).map(x => opt(x.card, q, 'You control it'));
    return set({ playerId: q.playerId, pick: one(key, q, rows, 'You may sacrifice a creature. If you don’t, you lose 5 life.', { none: true, noneLabel: 'Lose 5 life' }) });
  }
  if (req.kind === 'b190C-fold') {
    const target = (game.stack || []).find(x => x.id === bindings[req.stackBind] || x.card?.instanceId === bindings[req.stackBind]);
    const q = target && playerOf(game, target.controllerId);
    if (!q) return set(null);
    const rows = (q.deck?.hand || []).filter(c => isType(definitionFor(game, c), 'Creature')).map(c => opt(c, q, 'In your hand'));
    return set({ playerId: q.playerId, pick: one(key, q, rows, 'If your spell is countered, you may put a creature card from your hand onto the battlefield.', { none: true }) });
  }
  if (req.kind === 'b190C-djinn') {
    const q = playerOf(game, bindings.eventPlayer) || playerOf(game, game.activePlayerId), h = onField(game, bindings.sourceId);
    if (!q || !h || ctrlOf(h) === q.playerId) return set(null);
    const plan = planMana(playerManaAvailability(q, game), '{R}{R}', 0, { lifeAvailable: 0 });
    const options = [...(plan.ok ? [{ id: 'mana', label: 'Pay {R}{R}' }] : []), ...(lifePoints(q) >= 2 ? [{ id: 'life', label: 'Pay 2 life' }] : []), { id: 'no', label: 'Don’t pay' }];
    return set({ playerId: q.playerId, how: one(key, q, options, `Pay to gain control of ${nameOf(game, h.card)}?`) });
  }
  if (req.kind === 'b190C-boars') {
    const q = playerOf(game, bindings.defendingPlayer);
    if (!q) return set(null);
    const rows = allField(game).filter(x => x.controller === q.playerId && !x.card.tapped && isType(definitionFor(game, x.card), 'Creature')).map(x => opt(x.card, q, 'You control it'));
    return set({ pick: one(key, q, rows, `Choose an untapped creature you control: it blocks ${name} this turn if able.`) });
  }
  if (req.kind === 'b190C-name') return set({ name: askName(key, 'Choose a card name.') });
  if (req.kind === 'b190C-research') {
    let n = askName(key, 'Choose a card name other than a basic land card name.');
    if (BASIC_NAMES.includes(n.toLowerCase())) n = '';
    return set({ name: n });
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
/** effects.js: applies a b190C effect. */
export function applyB190C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId), got = effect.bind ? bindings[effect.bind] : null;
  const move = (id, zone, opts = {}) => moveCard(game, id, zone, { onEvent: e => emit(e), ...opts });
  const sourceName = () => nameOf(game, locateCardInGame(game, bindings.sourceId)?.card || (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card);
  // A nested run that may change bindings it needs put back afterwards.
  const nested = (fx, extra, who) => { const before = Object.fromEntries(Object.keys(extra || {}).map(key => [key, bindings[key]])); run(fx, extra, who); Object.assign(bindings, before); };
  const destroy = (id, noRegen = false) => { if (onField(game, id)) nested([{ kind: 'destroy', bind: '__b190Cd', ...(noRegen ? { noRegen: true } : {}) }], { __b190Cd: id }); };
  const sacrifice = id => {
    const h = onField(game, id);
    if (!h) return false;
    const n = nameOf(game, h.card), who = playerOf(game, ctrlOf(h));
    move(id, 'graveyard', { moveReason: 'sacrifice' });
    notes.push(`${who?.displayName || 'A player'} sacrifices ${n}.`);
    return true;
  };
  const damageTo = (id, amount) => { if (amount > 0) nested([{ kind: 'damage', amount, bind: '__b190Cv', sourceName: sourceName() }], { __b190Cv: id }); };
  const exileAllNamed = (who, ids) => {
    for (const id of ids) { const h = locateCardInGame(game, id); if (!h || !['graveyard', 'hand', 'remainingLibrary'].includes(h.zone)) continue; const n = nameOf(game, h.card); move(id, 'exile'); notes.push(`${n} is exiled.`); }
    shuffleLibrary(who.deck);
    notes.push(`${who.displayName} shuffles.`);
  };
  const delayed = (when, effects) => {
    const src = locateCardInGame(game, bindings.sourceId)?.card || (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card;
    game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when, effects, requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName: sourceName() }];
  };

  if (k === 'b190C-martyr') {
    const hits = allField(game).filter(x => isType(definitionFor(game, x.card), 'Creature') && colorsOf(game, x.card).includes('W'));
    const draws = new Map();
    for (const x of hits) {
      const n = nameOf(game, x.card), token = !!x.card.token;
      move(x.card.instanceId, 'exile');
      const now = locateCardInGame(game, x.card.instanceId);
      if (now ? now.zone === 'exile' : token) { draws.set(x.controller, (draws.get(x.controller) || 0) + 1); notes.push(`${n} is exiled.`); }
    }
    for (const p of inOrder(game, game.activePlayerId)) if (draws.get(p.playerId)) run([{ kind: 'draw', scope: 'you', amount: draws.get(p.playerId) }], {}, p.playerId);
    return true;
  }
  if (k === 'b190C-granulate') {
    const ids = allField(game).filter(x => { const d = definitionFor(game, x.card); return !x.card.faceDownKind && isType(d, 'Artifact') && !isType(d, 'Land') && Number(d?.manaValue ?? d?.cmc ?? 0) <= 4; }).map(x => x.card.instanceId);
    for (const id of ids) destroy(id);
    return true;
  }
  if (k === 'b190C-dread') {
    game.dreadB190C = [...(game.dreadB190C || []).filter(r => r.turn === game.turnNumber), { turn: game.turnNumber, playerId: controllerId, color: effect.color }];
    notes.push(`${WORD[effect.color]} creatures you control can be blocked only by ${WORD[effect.color]} creatures this turn.`);
    return true;
  }
  if (k === 'b190C-ferocity') {
    const aura = onField(game, bindings.sourceId), host = aura && onField(game, aura.card.attachedTo);
    if (!host) return true;
    const id = host.card.instanceId;
    nested([{ kind: 'counter', bind: '__b190Ch', counter: '+1/+0', amount: 1 }], { __b190Ch: id });
    const now = onField(game, id);
    if (!now || Number(now.card.counters?.['+1/+0'] || 0) < 3) return true;
    const who = ctrlOf(now), power = Math.max(0, Number(effectivePower(now.card, definitionFor(game, now.card), game)) || 0);
    // the enchanted creature is the source of the damage
    nested([{ kind: 'damage', amount: power, bind: '__b190Cv', sourceName: nameOf(game, now.card) }], { __b190Cv: who, sourceId: id });
    destroy(id, true);
    return true;
  }
  if (k === 'b190C-scrounge') {
    const id = got?.id, h = id && locateCardInGame(game, id);
    if (h && h.zone === 'graveyard') { const n = nameOf(game, h.card); move(id, 'battlefield', { controllerId }); notes.push(`${n} enters the battlefield under ${me.displayName}’s control.`); }
    else notes.push('There is no artifact card to choose.');
    return true;
  }
  if (k === 'b190C-grimoire') {
    for (const id of got?.ids || []) {
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'graveyard') continue;
      const n = nameOf(game, h.card), to = id === got.pick ? 'exile' : 'hand';
      move(id, to);
      notes.push(`${n} ${to === 'exile' ? 'is exiled' : 'goes to hand'}.`);
    }
    return true;
  }
  if (k === 'b190C-yawgmoth') {
    for (const id of got?.ids || []) {
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'remainingLibrary') continue;
      const n = nameOf(game, h.card), to = id === got.keep ? 'hand' : 'exile';
      move(id, to);
      notes.push(`${n} ${to === 'exile' ? 'is exiled' : 'goes to hand'}.`);
    }
    return true;
  }
  if (k === 'b190C-anypay') {
    const q = got?.playerId && playerOf(game, got.playerId);
    if (!q) return true;
    const plan = planMana(playerManaAvailability(q, game), effect.cost, 0, { lifeAvailable: 0 });
    if (!plan.ok) return true;
    payMana(game, q, plan.chosen);
    notes.push(`${q.displayName} pays ${effect.cost}.`);
    bindings.skipEffects = effect.skip;
    return true;
  }
  if (k === 'b190C-thirst') {
    if (got?.B && onField(game, bindings.target0)) run([{ kind: 'pump', bind: 'target0', power: -3, toughness: -3, expires: 'cleanup' }]);
    if (got?.G && onField(game, bindings.target1)) run([{ kind: 'pump', bind: 'target1', power: 3, toughness: 3, expires: 'cleanup' }]);
    return true;
  }
  if (k === 'b190C-unmaking') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) return true;
    const count = {};
    for (const x of allField(game)) for (const col of colorsOf(game, x.card)) count[col] = (count[col] || 0) + 1;
    const top = Math.max(0, ...Object.values(count));
    if (top && colorsOf(game, h.card).some(col => count[col] === top)) run([effect.move]);
    else notes.push(`${nameOf(game, h.card)} does not share the most common color.`);
    return true;
  }
  if (k === 'b190C-scorch') {
    const q = playerOf(game, bindings.player0);
    if (!q || !got) return true;
    if (got.take) damageTo(q.playerId, 4);
    else run([effect.discard]);
    return true;
  }
  if (k === 'b190C-crumble') {
    const h = onField(game, bindings[effect.bind]), pick = bindings['b190C-crumblepick'];
    if (!h) return true;   // the target is gone: the whole spell does nothing
    const n = nameOf(game, h.card);
    move(h.card.instanceId, 'exile');
    notes.push(`${n} is exiled.`);
    const q = pick && playerOf(game, pick.playerId);
    if (q) exileAllNamed(q, pick.ids || []);
    return true;
  }
  if (k === 'b190C-lobotomy') {
    const q = playerOf(game, bindings.player0);
    if (!q) return true;
    notes.push(`${q.displayName} reveals: ${(q.deck?.hand || []).map(c => cardName(game, c)).join(', ') || 'an empty hand'}.`);
    const h = got?.id && locateCardInGame(game, got.id);
    const n = h && cardName(game, h.card);
    exileAllNamed(q, n ? ['graveyard', 'hand', 'remainingLibrary'].flatMap(z => (q.deck?.[z] || []).filter(c => namedAs(game, c, n)).map(c => c.instanceId)) : []);
    return true;
  }
  if (k === 'b190C-skipcombat') {
    const q = playerOf(game, bindings[effect.bind]);
    if (q) { q.skipNextCombatB183A = true; notes.push(`${q.displayName} skips their next combat phase.`); }
    return true;
  }
  if (k === 'b190C-tombs') {
    const q = got && playerOf(game, got.playerId);
    if (!q) return true;
    if (got.pick && sacrifice(got.pick)) return true;
    nested([{ kind: 'life', scope: 'you', amount: 5, deltaSign: -1 }], {}, q.playerId);
    notes.push(`${q.displayName} loses 5 life.`);
    sacrifice(bindings.sourceId);
    return true;
  }
  if (k === 'b190C-foldremember') { bindings.__b190Cfold = bindings[effect.bind]; return true; }
  if (k === 'b190C-fold') {
    const q = got && playerOf(game, got.playerId);
    if (!q || !got.pick) return true;
    if ((game.stack || []).some(x => x.id === bindings.__b190Cfold || x.card?.instanceId === bindings.__b190Cfold)) return true;   // not countered
    const h = locateCardInGame(game, got.pick);
    if (h && h.zone === 'hand') { const n = nameOf(game, h.card); move(got.pick, 'battlefield', { controllerId: q.playerId }); notes.push(`${q.displayName} puts ${n} onto the battlefield.`); }
    return true;
  }
  if (k === 'b190C-boa') {
    const h = onField(game, bindings.sourceId);
    const raw = String(bindings[effect.colorBind] || ''), color = CODE[raw.toLowerCase()] || raw.toUpperCase();
    if (!h || !WORD[color]) return true;
    delayed({ event: 'b190C-blocked', attackerId: h.card.instanceId, turn: game.turnNumber }, [{ kind: 'b190C-boakill', color }]);
    notes.push(`Whenever it becomes blocked by a ${WORD[color]} creature this turn, that creature is destroyed.`);
    return true;
  }
  if (k === 'b190C-boakill') {
    for (const id of blockersOf(game, bindings.sourceId)) { const h = onField(game, id); if (h && colorsOf(game, h.card).includes(effect.color)) destroy(id); }
    return true;
  }
  if (k === 'b190C-djinn') {
    const q = got && playerOf(game, got.playerId), h = onField(game, bindings.sourceId);
    if (!q || !h || !got.how || got.how === 'no') return true;
    if (got.how === 'mana') {
      const plan = planMana(playerManaAvailability(q, game), '{R}{R}', 0, { lifeAvailable: 0 });
      if (!plan.ok) return true;
      payMana(game, q, plan.chosen);
      notes.push(`${q.displayName} pays {R}{R}.`);
    } else {
      if (lifePoints(q) < 2) return true;
      nested([{ kind: 'life', scope: 'you', amount: 2, deltaSign: -1 }], {}, q.playerId);
      notes.push(`${q.displayName} pays 2 life.`);
    }
    changeControl(game, h.card.instanceId, q.playerId, { bindings });
    notes.push(`${q.displayName} gains control of ${nameOf(game, h.card)}.`);
    return true;
  }
  if (k === 'b190C-boars') {
    const h = got?.pick && onField(game, got.pick);
    if (h && onField(game, bindings.sourceId)) { h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'forced-block', attackerId: bindings.sourceId, expires: 'cleanup' }]; notes.push(`${nameOf(game, h.card)} must block it if able.`); }
    return true;
  }
  if (k === 'b190C-barrel') {
    if (effect.attackerId) {
      const n = blockersOf(game, effect.attackerId).length;
      if (n && onField(game, effect.attackerId)) nested([{ kind: 'pump', bind: '__b190Cb', power: n, toughness: n, expires: 'cleanup' }], { __b190Cb: effect.attackerId });
      return true;
    }
    const h = onField(game, bindings[effect.bind]);
    if (h) delayed({ event: 'b190C-blocked', attackerId: h.card.instanceId, turn: game.turnNumber }, [{ kind: 'b190C-barrel', attackerId: h.card.instanceId }]);
    return true;
  }
  if (k === 'b190C-outbreak') {
    const type = String(bindings.chosenCreatureType || '').trim();
    if (!type) return true;
    for (const x of allField(game)) {
      const d = definitionFor(game, x.card);
      if (x.card.faceDownKind || !isType(d, 'Creature') || !hasSub(d, type)) continue;
      nested([{ kind: 'pump', bind: '__b190Co', power: -1, toughness: -1, expires: 'cleanup' }], { __b190Co: x.card.instanceId });
    }
    return true;
  }
  if (k === 'b190C-ritual') {
    let n = 0;
    for (const id of [].concat(got || []).filter(Boolean)) {
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'graveyard' || !isType(definitionFor(game, h.card), 'Creature')) continue;
      move(id, 'exile'); n++;
      notes.push(`${nameOf(game, h.card)} is exiled.`);
    }
    if (n) run([{ ...effect.token, amount: n }]);
    return true;
  }
  if (k === 'b190C-storm') {
    const x = Math.max(0, Number(bindings.X || 0));
    const rows = allField(game).filter(r => isType(definitionFor(game, r.card), 'Creature'))
      .map(r => ({ id: r.card.instanceId, amount: (cardHasKeyword(r.card, definitionFor(game, r.card), 'Flying', game) ? x : 0) + (colorsOf(game, r.card).includes('U') ? 1 : 0) }));
    for (const r of rows) if (r.amount && onField(game, r.id)) damageTo(r.id, r.amount);
    return true;
  }
  if (k === 'b190C-glyph') {
    const h = onField(game, bindings[effect.bind]);
    if (h) delayed({ event: 'end-combat', turnB190C: game.turnNumber }, [{ kind: 'b190C-glyphkill', wallId: h.card.instanceId }]);
    return true;
  }
  if (k === 'b190C-glyphkill') {
    const ids = [...new Set(Object.values(game.combatState?.blocks || {}).flatMap(b => (b?.assignments || []).filter(x => x.blockerId === effect.wallId).map(x => x.attackerId)))];
    for (const id of ids) destroy(id);
    return true;
  }
  if (k === 'b190C-taunt') {
    const q = playerOf(game, bindings[effect.bind]);
    if (q) { q.tauntB190C = { by: controllerId }; notes.push(`During ${q.displayName}’s next turn, their creatures attack ${me.displayName} if able.`); }
    return true;
  }
  if (k === 'b190C-foreshadow') {
    const q = playerOf(game, bindings.player0);
    if (!q) return true;
    const top = (q.deck?.remainingLibrary || [])[0];
    const n = top ? cardName(game, top) : '';
    const named = top && got?.name && namedAs(game, top, got.name);
    run([effect.mill]);
    const now = top && locateCardInGame(game, top.instanceId);
    if (named && now && now.zone !== 'remainingLibrary') { notes.push(`${n} was the chosen name.`); run([{ kind: 'draw', scope: 'you', amount: 1 }]); }
    return true;
  }
  if (k === 'b190C-research') {
    const top = (me.deck?.remainingLibrary || []).slice(0, 7).map(c => c.instanceId);
    notes.push(`${me.displayName} reveals: ${top.map(id => nameOf(game, locateCardInGame(game, id).card)).join(', ') || 'nothing'}.`);
    for (const id of top) {
      const h = locateCardInGame(game, id);
      if (h?.zone === 'remainingLibrary') move(id, got?.name && namedAs(game, h.card, got.name) ? 'hand' : 'exile');
    }
    return true;
  }
  if (k === 'b190C-coals') {
    const full = (me.deck?.graveyard || []).length >= 7;
    run([full ? { ...effect.each, effects: effect.each.effects.map(e => ({ ...e, amount: 4 })) } : effect.each]);
    return true;
  }
  return false;
}
