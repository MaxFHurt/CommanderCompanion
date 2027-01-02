// Card rules batch 106 (agent C, seventh pass): by-hand cards from the popularity list. All code here; other files have only hook
// lines. Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability
// resolves are asked by gatherB216C (hooked in ops.js).
//  Masked Bandits, Spara's Adjudicators, Kor Chant, Kor Dirge, Crime // Punishment, Soul Seizer, Demonic Hordes, Serum-Core
//  Chimera, Oath of Mages, Oath of Scholars, Flourishing Grapple, Pick Up the Pace (the attack trigger).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { askHosts, enterAll } from './effects-b192A.js';
import { attach } from '../game/attachments.js';
import { candidatesFor } from '../game/requirements.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.(?=["']?$)/, '').toLowerCase();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const front = d => String(d?.typeLine || '').split('//')[0];
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);

const LAND_GRANT = /^target land gains "(\{t\}: add \{[wubrg]\}, \{[wubrg]\}, or \{[wubrg]\})" until this card is cast from exile\. you may cast this card for as long as it remains exiled$/;
const DIRGE = 'all damage that would be dealt this turn to target creature you control by a source of your choice is dealt to another target creature instead';
const CRIME = 'put target creature or enchantment card from an opponent\'s graveyard onto the battlefield under your control';
const PUNISH = 'destroy each artifact, creature, and enchantment with mana value x';
const SEIZE = 'you may transform it. if you do, attach it to target creature that player controls';
const HORDES = 'unless you pay {b}{b}{b}, tap this creature and sacrifice a land of an opponent\'s choice';
const CHIMERA = 'draw a card. then you may discard a nonland card. when you discard a card this way, this creature deals 3 damage to target creature or planeswalker';
const OATH_MAGES = 'that player chooses target player who has more life than they do and is their opponent. the first player may have this enchantment deal 1 damage to the second player';
const OATH_SCHOLARS = 'that player chooses target player who has more cards in hand than they do and is their opponent. the first player may discard their hand and draw three cards';
const GRAPPLE = /^target creature or planeswalker an opponent controls that's red or white loses all abilities until end of turn\.\s*target creature you control deals damage equal to its power to that permanent$/;

/** Whole-text readers. Returns a compile result or null. */
export function wholeB216C(text, compileFn, sourceName = '') {
  const s = norm(text), name = String(sourceName || '');
  if (!s) return null;
  let m;
  // Masked Bandits, Spara's Adjudicators (the ability of the card in hand; the source is in exile when it resolves).
  if ((m = s.match(LAND_GRANT))) {
    const t = compileFn('Destroy target land.');
    return ok(t) && t.requirements.length === 1 && t.requirements[0].kind === 'target'
      ? done([{ kind: 'b216C-grant-land', bind: t.requirements[0].bind, text: m[1].toUpperCase().replace(/: ADD /, ': Add ').replace(/ OR /, ' or ') }], t.requirements) : null;
  }
  // Spara's Adjudicators: detain without the ability lock.
  if (s === 'target creature an opponent controls can\'t attack or block until your next turn') {
    const r = compileFn('Detain target creature an opponent controls.');
    return ok(r) && r.effects[0]?.kind === 'combat-restriction' && r.requirements.length === 1 ? done([r.effects[0]], r.requirements) : null;
  }
  // Kor Chant, Kor Dirge.
  if (s === DIRGE) {
    const a = compileFn('Destroy target creature you control.'), b = compileFn('Destroy target creature.');
    if (!ok(a) || !ok(b) || a.requirements.length !== 1 || b.requirements.length !== 1) return null;
    const mine = { ...a.requirements[0], bind: 'mineB216C' }, other = { ...b.requirements[0], bind: 'otherB216C', excludeBind: 'mineB216C', label: 'Another target creature (the damage goes there)' };
    return done([{ kind: 'b179B-redirect', bind: 'mineB216C', srcBind: 'srcB216C', amount: 99999, to: { bind: 'otherB216C' } }],
      [mine, other, { kind: 'b110-pick-source', bind: 'srcB216C', colors: [], label: 'a source of damage' }]);
  }
  // Crime // Punishment.
  if (s === CRIME) {
    const q = { kind: 'graveyard-target', bind: 'graveB216C', scope: 'target creature or enchantment card in an opponent\'s graveyard', label: 'target creature or enchantment card in an opponent\'s graveyard' };
    return done([{ kind: 'b216C-crime', bind: 'graveB216C' }], [q]);
  }
  if (s === PUNISH) {
    const r = compileFn('Destroy each creature with mana value X.');
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'b123B-mass' && r.effects[0].mvEquals === 'X'
      ? done([{ ...r.effects[0], types: ['artifact', 'creature', 'enchantment'] }], r.requirements) : null;
  }
  // Soul Seizer.
  if (name.startsWith('Soul Seizer') && s === SEIZE) {
    const q = { kind: 'target', bind: 'hostB216C', scope: 'target creature that player controls', label: 'target creature that player controls' };
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayB216C', skip: 2 }, { kind: 'transform', bind: 'sourceId' }, { kind: 'b216C-seize', bind: 'hostB216C' }],
      [q, { kind: 'yes-no', bind: 'mayB216C', label: 'Transform Soul Seizer and attach it to that creature?' }]);
  }
  // Demonic Hordes.
  if (s === HORDES) return done([{ kind: 'b216C-hordes', bind: 'landB216C' }]);
  // Serum-Core Chimera: the card is chosen (the one about to be drawn included) and then the target.
  if (name.startsWith('Serum-Core Chimera') && s.replace(/\. activate only as a sorcery$/, '') === CHIMERA) {
    const r = compileFn('Draw a card. Then you may discard a card. When you do, this creature deals 3 damage to target creature or planeswalker.');
    if (!ok(r)) return null;
    const draw = r.effects.find(e => e.kind === 'draw'), discard = r.effects.find(e => e.kind === 'discard'), hit = r.effects.find(e => e.kind === 'damage');
    return draw && discard && hit ? done([draw, { kind: 'b216C-chimera', bind: 'pickB216C', targetBind: 'hitB216C', discard: { ...discard, cardsBind: 'pickB216C' }, hit: { ...hit, bind: 'hitB216C' } }]) : null;
  }
  // Oath of Mages, Oath of Scholars.
  if (s === OATH_MAGES) return done([{ kind: 'b216C-oath', what: 'mages', bind: 'oathB216C' }]);
  if (s === OATH_SCHOLARS) return done([{ kind: 'b216C-oath', what: 'scholars', bind: 'oathB216C' }]);
  // Flourishing Grapple.
  if (GRAPPLE.test(s)) {
    const a = compileFn('Target creature or planeswalker an opponent controls that\'s red or white loses all abilities until end of turn.');
    const b = compileFn('Target creature you control deals damage equal to its power to target creature or planeswalker.');
    if (!ok(a) || !ok(b) || a.requirements.length !== 1 || b.requirements.length !== 2 || b.effects.length !== 1 || b.effects[0].kind !== 'damage-from-selected-creature') return null;
    const mine = { ...b.requirements[0], bind: 'mineB216C' };
    // requirements.js reads a colour only before the noun: "that's red or white" after it offered every creature.
    const theirs = { ...a.requirements[0], scope: 'target red or white creature or planeswalker an opponent controls' };
    return done([...a.effects, { ...b.effects[0], sourceBind: 'mineB216C', targetBind: theirs.bind }], [theirs, mine]);
  }
  return null;
}

/** ops.js: choices made as the ability resolves. */
export function gatherB216C(game, top, you, bindings, ask, pay) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b216C-'))) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b216C:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt, options, ...extra }));
    if (e.kind === 'b216C-crime') {
      const h = locateCardInGame(game, bindings[e.bind]);
      bindings.hostsB216C = h?.zone === 'graveyard' ? askHosts(game, [h.card], you.playerId, 'b216C-host', (key, p, prompt, rows, extra) => choose(key, p, prompt, rows, extra)) : {};
    } else if (e.kind === 'b216C-hordes') {
      bindings[e.bind] = null; bindings.paidB216C = false;
      if (!onField(game, bindings.sourceId) && !(you.deck.battlefield || []).length) continue;
      const plan = pay.plan(you, '{B}{B}{B}');
      if (plan.ok && choose('hordes-pay', you, `Pay {B}{B}{B}? If not, ${source} is tapped and you sacrifice a land of an opponent's choice.`, [{ id: 'pay', label: 'Pay {B}{B}{B}' }, { id: 'no', label: 'Don’t pay' }]) === 'pay') {
        pay.commit(you, pay.plan(you, '{B}{B}{B}'), `${you.displayName} pays {B}{B}{B} (${source}).`); bindings.paidB216C = true; continue;
      }
      const lands = (you.deck.battlefield || []).filter(c => /\bLand\b/.test(front(definitionFor(game, c))));
      const opps = living(game).filter(p => p.playerId !== you.playerId);
      if (!lands.length || !opps.length) continue;
      const pid = opps.length === 1 ? opps[0].playerId : choose('hordes-opp', you, 'Which opponent chooses the land?', opps.map(p => ({ id: p.playerId, label: p.displayName })));
      bindings[e.bind] = lands.length === 1 ? lands[0].instanceId : choose('hordes-land', playerOf(game, pid), `${playerOf(game, pid)?.displayName}: choose the land ${you.displayName} sacrifices.`, lands.map(opt));
    } else if (e.kind === 'b216C-chimera') {
      bindings[e.bind] = []; bindings[e.targetBind] = null;
      const coming = (you.deck.remainingLibrary || []).slice(0, 1);
      const cards = [...(you.deck.hand || []), ...coming].filter(c => !/\bLand\b/.test(front(definitionFor(game, c))));
      if (!cards.length) continue;
      const got = choose('chimera-discard', you, `Discard a nonland card? (${source} then deals 3 damage.)`, [...cards.map(c => ({ ...opt(c), sub: coming.includes(c) ? 'You draw this' : 'Your hand' })), { id: 'keep', label: 'Discard nothing' }], { private: true });
      if (!cards.some(c => c.instanceId === got)) continue;
      bindings[e.bind] = [got];
      const src = locateCardInGame(game, bindings.sourceId)?.card || null;
      const rows = candidatesFor(game, { kind: 'target', scope: 'target creature or planeswalker' }, you, src);
      if (rows.length) bindings[e.targetBind] = choose('chimera-target', you, `${source} deals 3 damage to which creature or planeswalker?`, rows);
    } else if (e.kind === 'b216C-oath') {
      bindings[e.bind] = null;
      const first = playerOf(game, bindings.eventPlayer); if (!first || first.eliminated) continue;
      const count = p => (e.what === 'mages' ? Number(p.life || 0) : (p.deck?.hand || []).length);
      const src = locateCardInGame(game, bindings.sourceId)?.card || null;
      const legal = new Set(candidatesFor(game, { kind: 'player', scope: 'opponent' }, first, src).map(r => r.id));
      const rows = living(game).filter(p => p.playerId !== first.playerId && legal.has(p.playerId) && count(p) > count(first));
      if (!rows.length) continue;
      const pid = rows.length === 1 ? rows[0].playerId : choose('oath-who', first, `${first.displayName}: choose an opponent with more ${e.what === 'mages' ? 'life' : 'cards in hand'}.`, rows.map(p => ({ id: p.playerId, label: p.displayName })));
      const yes = choose('oath-may', first, e.what === 'mages' ? `${first.displayName}: have ${source} deal 1 damage to ${playerOf(game, pid)?.displayName}?` : `${first.displayName}: discard your hand and draw three cards?`, [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }]);
      bindings[e.bind] = yes === 'yes' ? pid : null;
    }
  }
}

/** Effects. `apply(fx, extra, who)` runs plain effects (as `who` if given); `emit` sends an event. */
export function applyB216C(game, controllerId, effect, bindings, notes, apply, emit) {
  const me = playerOf(game, controllerId), nameOf = c => definitionFor(game, c)?.name || 'A card';
  switch (effect.kind) {
    case 'b216C-grant-land': {
      const land = onField(game, bindings[effect.bind]);
      const self = locateCardInGame(game, bindings.sourceId);
      if (!land) { notes.push('The land is no longer on the battlefield.'); return; }
      // "until this card is cast from exile": if the card has already left exile it can no longer be cast from there.
      const inExile = self?.zone === 'exile';
      land.card.temporaryGrants = [...(land.card.temporaryGrants || []), { text: effect.text, until: 'permanent', turn: game.turnNumber, ...(inExile ? { b216C: bindings.sourceId } : {}) }];
      land.card.grantedText = [...(land.card.grantedText || []), effect.text];
      notes.push(`${nameOf(land.card)} gains "${effect.text}".`);
      if (inExile) self.card.playPermission = { playerId: self.card.ownerId || controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: true, free: false };
      return;
    }
    case 'b216C-crime': {
      const h = locateCardInGame(game, bindings[effect.bind]);
      if (h?.zone !== 'graveyard') { notes.push('The card is no longer in that graveyard.'); return; }
      enterAll(game, [h.card.instanceId], () => controllerId, bindings.hostsB216C || {}, notes, { onEvent: emit });
      return;
    }
    case 'b216C-seize': {
      const self = onField(game, bindings.sourceId), host = onField(game, bindings[effect.bind]);
      if (!self || !host || !/\bAura\b/.test(String(definitionFor(game, self.card)?.typeLine || ''))) return;
      attach(game, self.card.instanceId, host.card.instanceId);
      notes.push(`${nameOf(self.card)} is attached to ${nameOf(host.card)}.`);
      return;
    }
    case 'b216C-hordes': {
      if (bindings.paidB216C) return;
      if (onField(game, bindings.sourceId)) apply([{ kind: 'tap', bind: 'sourceId' }]);
      const land = onField(game, bindings[effect.bind]);
      if (land && ctrlOf(land) === controllerId) apply([{ kind: 'sacrifice', bind: 'landB216C' }], { landB216C: land.card.instanceId });
      return;
    }
    case 'b216C-chimera': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      if (!id || !(me?.deck?.hand || []).some(c => c.instanceId === id)) return;   // "When you discard a card this way"
      apply([effect.discard]);
      if (bindings[effect.targetBind]) apply([effect.hit]);
      return;
    }
    case 'b216C-oath': {
      const first = playerOf(game, bindings.eventPlayer), second = playerOf(game, bindings[effect.bind]);
      if (!first || !second) return;
      if (effect.what === 'mages') apply([{ kind: 'damage', amount: 1, bind: 'oathTargetB216C', sourceName: 'Oath of Mages' }], { oathTargetB216C: second.playerId });
      else apply([{ kind: 'discard-hand', scope: 'you' }, { kind: 'draw', scope: 'you', amount: 3 }], {}, first.playerId);
      return;
    }
    default: notes.push(`${me?.displayName || 'A player'}: unknown effect ${effect.kind}.`);
  }
}

/** transactions.js: a card was just cast from exile, so the abilities that lasted until then end. */
export function castFromExileB216C(game, instanceId) {
  for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
    if (!(c.temporaryGrants || []).some(g => g.b216C === instanceId)) continue;
    c.temporaryGrants = c.temporaryGrants.filter(g => g.b216C !== instanceId);
    c.grantedText = c.temporaryGrants.map(g => g.text);
    if (!c.temporaryGrants.length) delete c.temporaryGrants;
  }
}

/** triggers.js: Pick Up the Pace "Whenever a creature you control that entered this turn attacks". */
export function triggerMatchB216C(game, trigger, row, event) {
  if (!/^Whenever a creature you control that entered this turn attacks$/i.test(String(trigger || ''))) return undefined;
  if (event.type !== 'attacks') return false;
  const c = locateCardInGame(game, event.sourceId)?.card;
  return !!c && (c.controllerId || event.controllerId) === row.player.playerId && Number(c.enteredTurn) === Number(game.turnNumber);
}
