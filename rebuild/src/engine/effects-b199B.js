// Card rules batch 89 (agent B). All code here; other files have only hook lines.
// Every reader matches one card's whole wording (keyed on the card's name), so none can take over another card's line.
import { definitionFor, locateCardInGame, moveCard, exiledWith } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s*\n\s*/g, ' ').replace(/[ \t]+/g, ' ').replace(/’/g, "'").trim().replace(/\.$/, '');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const sub = d => String(d?.typeLine || '').split('//')[0].split('—').slice(1).join(' ');
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(sub(d)) || /(?:^|\n)Changeling\b/.test(String(d?.oracleText || ''));
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const many = (bind, scope, min, max, label) => ({ kind: 'multi-target', bind, scope, min, max, label });
const ok = r => !!r && r.supported && !(r.unsupported || []).length;

const WHOLE = [
  ['Hypnox', /^if you cast it from your hand, exile all cards from target opponent's hand$/i, (c, name) => {
    const cond = c('if you cast it from your hand, draw a card.', { sourceName: name });
    if (!ok(cond) || cond.effects[0]?.kind !== 'condition') return null;
    return done([cond.effects[0], { kind: 'b199B-exile-hand', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]);
  }],
  ['Time to Feed', /^choose target creature an opponent controls\. when that creature dies this turn, you gain 3 life\. target creature you control fights that creature$/i, (c, name) => {
    const r = c('Choose target creature an opponent controls. When that creature dies this turn, you gain 3 life.', { sourceName: name });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].bind !== 'target0') return null;
    return done([...r.effects, { kind: 'fight', sourceBind: 'target1', targetBind: 'target0' }], [...r.requirements, target('target creature you control', 'target1')]);
  }],
  ['Burn Away', /^burn away deals 6 damage to target creature\. when that creature dies this turn, exile its controller's graveyard$/i, (c, name) => {
    const r = c('Burn Away deals 6 damage to target creature. When that creature dies this turn, you gain 3 life.', { sourceName: name });
    const at = ok(r) ? r.effects.findIndex(e => e.kind === 'b128C-watch') : -1;
    if (at < 0) return null;
    return done(r.effects.map((e, i) => (i === at ? { ...e, effects: [{ kind: 'b199B-exile-gy-of', playerBind: 'eventController' }] } : e)), r.requirements);
  }],
  ['Relic Crush', /^destroy target artifact or enchantment and up to one other target artifact or enchantment$/i, () =>
    done([{ kind: 'destroy-many', bind: 'multi0' }], [many('multi0', 'target artifacts or enchantments', 1, 2, 'Choose one or two artifacts and/or enchantments')])],
  ['Mana Seism', /^sacrifice any number of lands, then add that much \{C\}$/i, () =>
    done([{ kind: 'b199B-seism', bind: 'cards0' }], [{ kind: 'card-selection', bind: 'cards0', scope: 'you', filter: 'land', amount: 99, upTo: true, playerBind: null, label: 'sacrificed for {C} each' }])],
  ["Offspring's Revenge", /^exile target red, white, or black creature card from your graveyard\. create a token that's a copy of that card, except it's 1\/1\. it gains haste until your next turn$/i, (c, name) => {
    const r = c('Exile target red, white, or black creature card from your graveyard.', { sourceName: name });
    if (!ok(r) || r.requirements[0]?.bind !== 'grave0') return null;
    // requirements.js reads colour words split on spaces only, so "red, white, or black" offered black cards alone: spell it with "or".
    const reqs = r.requirements.map(q => ({ ...q, scope: q.scope.replace(/red, white, or black/i, 'red or white or black') }));
    return done([...r.effects, { kind: 'copy-token', bind: 'grave0', anyZone: true, setPower: 1, setToughness: 1 },
      { kind: 'b199B-made-haste' }], reqs);
  }],
  ['Soul Separator', /^exile target creature card from your graveyard\. create a token that's a copy of that card, except it's 1\/1, it's a spirit in addition to its other types, and it has flying\. create a black zombie creature token with power equal to that card's power and toughness equal to that card's toughness$/i, (c, name) => {
    const r = c('Exile target creature card from your graveyard.', { sourceName: name });
    if (!ok(r) || r.requirements[0]?.bind !== 'grave0') return null;
    return done([...r.effects, { kind: 'copy-token', bind: 'grave0', anyZone: true, setPower: 1, setToughness: 1, except: { b180Csubtype: 'Spirit', extraText: 'Flying' } },
      { kind: 'b199B-zombie', bind: 'grave0' }], r.requirements);
  }],
  ['Joust', /^choose target creature you control and target creature you don't control\. the creature you control gets \+2\/\+1 until end of turn if it's a knight\. then those creatures fight each other$/i, () =>
    done([{ kind: 'b199B-knight-pump', bind: 'target0' }, { kind: 'fight', sourceBind: 'target0', targetBind: 'target1' }],
      [target('target creature you control', 'target0'), target("target creature you don't control", 'target1', { excludeBind: 'target0' })])],
  ['Reward the Faithful', /^any number of target players each gain life equal to the greatest mana value among permanents you control$/i, () =>
    done([{ kind: 'b199B-reward', bind: 'multi0' }], [many('multi0', 'target player', 0, 99, 'Choose any number of players')])],
  ['Embolden', /^prevent the next 4 damage that would be dealt this turn to any number of targets, divided as you choose$/i, () => shields(4)],
  ['Pollen Remedy', /^prevent the next 3 damage that would be dealt this turn to any number of targets, divided as you choose$/i, () => shields(3)],
  // Kicked (ops.js castText keeps the "instead" sentence).
  ['Pollen Remedy', /^prevent the next 3 damage that would be dealt this turn to any number of targets, divided as you choose\. if this spell was kicked, prevent the next 6 damage this way instead$/i, () => shields(6)],
  ['Flatman', /^switch flatman's power and toughness until end of turn$/i, () => done([{ kind: 'switch-pt', bind: 'sourceId' }])],
  ['Iron Fist, Hero for Hire', /^iron fist deals 5 damage divided as you choose among up to five targets\. put five \+1\/\+1 counters on iron fist$/i, (c, name) =>
    done([{ kind: 'distribute', bind: 'divide1', what: 'damage', sourceName: name }, { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 5 }],
      [many('multi0', 'any target', 0, 5, 'Choose up to five targets (5 damage divided)'), { kind: 'distribute', bind: 'divide1', targetsBind: 'multi0', total: 5, what: 'damage' }])],
  ['Psychic Pickpocket', /^it connives\. when it connives this way, return up to one target nonland permanent to its owner's hand$/i, (c, name) => {
    const a = c('it connives.', { sourceName: name }), b = c("Return up to one target nonland permanent to its owner's hand.", { sourceName: name });
    return ok(a) && ok(b) ? done([...a.effects, ...b.effects], [...a.requirements, ...b.requirements]) : null;
  }],
  ['Chief Montgomery Scott', /^you may put a creature or spacecraft card from your hand onto the battlefield\. it enters with X additional \+1\/\+1 counters on it if it's a creature and X additional charge counters on it if it's a spacecraft, where X is the number of differently named lands you control$/i, (c, name) => {
    const r = c('You may put a creature or Spacecraft card from your hand onto the battlefield.', { sourceName: name });
    if (!ok(r) || r.requirements[0]?.kind !== 'hand-card') return null;
    return done([{ kind: 'b199B-scott', bind: r.requirements[0].bind }], r.requirements);
  }],
  ['Own the Day', /^(?:battlefront — )?(?:this spell costs \{1\} less to cast for each opponent you attacked this turn\. )?untap all creatures that attacked this turn\. after this main phase, there is an additional combat phase followed by an additional main phase$/i, () => done([{ kind: 'untap-each', scope: 'you', filter: 'creature|attacked' }, { kind: 'extra-combat' }])],
  ['Storm the Citadel', /^until end of turn, creatures you control get \+2\/\+2 and gain "whenever this creature deals combat damage to a player or planeswalker, destroy target artifact or enchantment defending player controls\."?$/i, (c, name) => {
    const a = c('Creatures you control get +2/+2 until end of turn.', { sourceName: name });
    const b = c('Creatures you control gain "Whenever this creature deals combat damage to a player or planeswalker, destroy target artifact or enchantment defending player controls" until end of turn.', { sourceName: name });
    return ok(a) && ok(b) ? done([...a.effects, ...b.effects]) : null;
  }],
  // Shriveling Rot: each mode is read on its own.
  ['Shriveling Rot', /^until end of turn, whenever a creature is dealt damage, destroy it$/i, () =>
    done([{ kind: 'b128C-watch', ev: 'b199B-dealt', repeat: true, effects: [{ kind: 'destroy', bind: 'damagedB188C' }] }])],
  ['Shriveling Rot', /^until end of turn, whenever a creature dies, that creature's controller loses life equal to its toughness$/i, () =>
    done([{ kind: 'b128C-watch', ev: 'dies', repeat: true, effects: [{ kind: 'b199B-rot-life' }] }])],
  ['Brilliance Unleashed', /^choose target artifact card in your graveyard\. return it to the battlefield if it's an artifact creature card\. otherwise, return it to the battlefield and it's a 3\/3 robot artifact creature with flying$/i, (c, name) => {
    const r = c('Return target artifact card from your graveyard to the battlefield.', { sourceName: name });
    if (!ok(r) || r.requirements[0]?.bind !== 'grave0') return null;
    return done([{ kind: 'b199B-brilliance', bind: 'grave0', back: r.effects }], r.requirements);
  }],
  ['Balefang the Unslayable', /^target opponent creates a tapped baneslayer angel token\. the token is goaded for the rest of the game$/i, () =>
    done([{ kind: 'b199B-balefang', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }])],
  ['Spiteful Hexmage', /^create a cursed role token attached to target creature you control$/i, () =>
    done([{ kind: 'b116B-role', role: 'cursed', hostBind: 'target0' }], [target('target creature you control')])],
  ["Eriette's Whisper", /^target opponent discards two cards\. create a wicked role token attached to up to one target creature you control$/i, (c, name) => {
    const r = c('Target opponent discards two cards.', { sourceName: name });
    if (!ok(r)) return null;
    return done([...r.effects, { kind: 'b116B-role', role: 'wicked', hostBind: 'target0' }], [...r.requirements, target('target creature you control', 'target0', { optional: true })]);
  }],
  ['Abandon Hope', /^look at target opponent's hand and choose X cards from it\. that player discards those cards$/i, () =>
    done([{ kind: 'b199B-hope', playerBind: 'player0', bind: 'hope199B' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }])],
  ['Negative Zone Portal', /^if there are four or more creature cards exiled with this artifact, flip a coin\. if you lose the flip, sacrifice this artifact and return a card exiled with it at random to its owner's hand$/i, () =>
    done([{ kind: 'b199B-portal' }])],
  ['Vile Requiem', /^destroy up to X target nonblack creatures, where X is the number of verse counters on this enchantment\. they can't be regenerated$/i, () =>
    done([{ kind: 'destroy-many', bind: 'multi0', noRegen: true }], [{ ...many('multi0', 'target nonblack creatures', 0, 'X', 'Choose nonblack creatures to destroy'), xExpr: { kind: 'binding', bind: 'verseB199B' } }])],
  ['Genju of the Cedars', /^enchanted forest becomes a 4\/4 green spirit creature until end of turn\. it's still a land$/i, () => done([{ kind: 'b199B-genju' }])],
  ['Genju of the Cedars', /^you may return this card from your graveyard to your hand$/i, () => done([{ kind: 'return-self-hand', fromGraveyard: true }])],
];

function shields(total) {
  return done([{ kind: 'b199B-shields', bind: 'divide1' }],
    [many('multi0', 'any target', 0, total, `Choose targets (${total} damage prevented, divided)`), { kind: 'distribute', bind: 'divide1', targetsBind: 'multi0', total, what: 'damage' }]);
}

export function wholeB199B(text, compileFn, sourceName = '') {
  if (!sourceName) return null;
  const s = norm(text);
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(compileFn, sourceName) || null;
  return null;
}

// --- Resolution -------------------------------------------------------------------------------------------------------------
export function applyB199B(game, controllerId, effect, bindings, notes, apply, emit) {
  const you = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { onEvent: emit, ...extra });
  const nameOf = c => definitionFor(game, c)?.name || 'a card';
  switch (effect.kind) {
    case 'b199B-exile-hand': {
      const them = playerOf(game, bindings[effect.playerBind]);
      if (!them) return;
      const cards = [...(them.deck.hand || [])];
      for (const c of cards) move(c.instanceId, 'exile');
      notes.push(`${cards.length} card${cards.length === 1 ? '' : 's'} from ${them.displayName}'s hand ${cards.length === 1 ? 'is' : 'are'} exiled.`);
      return;
    }
    case 'b199B-exile-gy-of': {
      const them = playerOf(game, bindings[effect.playerBind]);
      if (!them) return;
      const cards = [...(them.deck.graveyard || [])];
      for (const c of cards) move(c.instanceId, 'exile');
      notes.push(`${them.displayName}'s graveyard is exiled (${cards.length} card${cards.length === 1 ? '' : 's'}).`);
      return;
    }
    case 'b199B-seism': {
      let n = 0;
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const h = locateCardInGame(game, id);
        if (!h || h.zone !== 'battlefield' || (h.card.controllerId || h.player.playerId) !== controllerId) continue;
        notes.push(`${nameOf(h.card)} is sacrificed.`);
        move(id, 'graveyard', { moveReason: 'sacrifice' });
        n++;
      }
      if (n) apply([{ kind: 'add-mana', amount: n, color: 'C', colorBind: null }]);
      return;
    }
    case 'b199B-made-haste': {
      const id = [].concat(bindings.lastCreated || []).at(-1);
      if (id) apply([{ kind: 'grant-keyword', bind: 'made199B', keyword: 'haste', enabled: true, expires: 'your-next-turn' }], { made199B: id });
      return;
    }
    case 'b199B-zombie': {
      const h = locateCardInGame(game, bindings[effect.bind]);
      if (!h) return;
      const d = definitionFor(game, h.card);
      const power = Number(effectivePower(h.card, d, game)) || 0, toughness = Number(effectiveToughness(h.card, d, game)) || 0;
      apply([{ kind: 'create-token', amount: 1, power, toughness, name: 'Zombie', typeLine: 'Token Creature — Zombie', keywords: [], colors: ['B'] }]);
      return;
    }
    case 'b199B-knight-pump': {
      const h = locateCardInGame(game, bindings[effect.bind]);
      if (h?.zone === 'battlefield' && hasSub(definitionFor(game, h.card), 'Knight')) apply([{ kind: 'pump', bind: effect.bind, power: 2, toughness: 1, expires: 'cleanup' }]);
      return;
    }
    case 'b199B-reward': {
      const n = Math.max(0, ...(you?.deck.battlefield || []).map(c => Number(definitionFor(game, c)?.manaValue || 0)));
      for (const id of [].concat(bindings[effect.bind] || [])) if (playerOf(game, id) && n > 0) apply([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }], null, id);
      return;
    }
    case 'b199B-shields': {
      for (const [id, n] of Object.entries(bindings[effect.bind] || {})) {
        if (!(Number(n) > 0) || (!playerOf(game, id) && locateCardInGame(game, id)?.zone !== 'battlefield')) continue;
        apply([{ kind: 'prevent-damage', bind: `shield199B_${id}`, amount: Number(n), expires: 'cleanup' }], { [`shield199B_${id}`]: id });
      }
      return;
    }
    case 'b199B-scott': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      const h = id && locateCardInGame(game, id);
      if (!h || h.zone !== 'hand' || h.player.playerId !== controllerId) { notes.push('Nothing was put onto the battlefield.'); return; }
      const d = definitionFor(game, h.card);
      const creature = isType(d, 'Creature'), craft = hasSub(d, 'Spacecraft');
      if (!creature && !craft) return;
      const x = new Set((you.deck.battlefield || []).map(c => definitionFor(game, c)).filter(l => isType(l, 'Land')).map(l => l.name)).size;
      if (creature && x) h.card.entryCountersB185A = x;   // effects-b185A.js puts them on as it enters
      move(id, 'battlefield', { controllerId });
      const now = locateCardInGame(game, id);
      if (craft && x && now?.zone === 'battlefield') now.card.counters = { ...(now.card.counters || {}), charge: Number(now.card.counters?.charge || 0) + x };
      notes.push(`${nameOf(h.card)} is put onto the battlefield.`);
      bindings.lastMoved = [id];
      return;
    }
    case 'b199B-rot-life': {
      // the dies event: its controller, and its toughness as it last was
      const n = Number(bindings.eventLast?.toughness || 0), who = bindings.eventController;
      if (who && n > 0) apply([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }], null, who);
      return;
    }
    case 'b199B-brilliance': {
      const h = locateCardInGame(game, bindings[effect.bind]);
      if (!h || h.zone !== 'graveyard') return;
      const creature = isType(definitionFor(game, h.card), 'Creature');
      apply(effect.back);
      const now = locateCardInGame(game, bindings[effect.bind]);
      if (!creature && now?.zone === 'battlefield') apply([{ kind: 'animate', bind: effect.bind, power: 3, toughness: 3, addTypes: ['Creature', 'Artifact'], subtypes: ['Robot'], keywords: ['Flying'], colors: null, expires: null }]);
      return;
    }
    case 'b199B-balefang': {
      const them = playerOf(game, bindings[effect.playerBind]);
      if (!them) return;
      apply([{ kind: 'create-token', amount: 1, tapped: true, power: 5, toughness: 5, name: 'Baneslayer Angel', typeLine: 'Token Creature — Angel', colors: ['W'],
        keywords: ['Flying', 'First strike', 'Lifelink'], oracleText: 'Flying, first strike, lifelink, protection from Demons and from Dragons' }], null, them.playerId);
      const h = locateCardInGame(game, [].concat(bindings.lastCreated || []).at(-1));
      if (h?.zone !== 'battlefield') return;
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'goad', by: controllerId, expires: 'game' }];   // 'game': never pruned
      notes.push('The Angel is goaded for the rest of the game.');
      return;
    }
    case 'b199B-hope': {
      const them = playerOf(game, bindings[effect.playerBind]);
      if (!them) return;
      let n = 0;
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const h = locateCardInGame(game, id);
        if (!h || h.zone !== 'hand' || h.player.playerId !== them.playerId) continue;
        notes.push(`${them.displayName} discards ${nameOf(h.card)}.`);
        const owner = h.card.ownerId, typeLine = definitionFor(game, h.card)?.typeLine || '';
        move(id, 'graveyard', { moveReason: 'discard' });
        emit({ type: 'discard', playerId: them.playerId, sourceId: id, definitionId: h.card.definitionId, ownerId: owner, typeLine, byController: controllerId });
        n++;
      }
      if (!n) notes.push('No card is discarded.');
      return;
    }
    case 'b199B-genju': {
      const aura = locateCardInGame(game, bindings.sourceId), host = aura?.card?.attachedTo && locateCardInGame(game, aura.card.attachedTo);
      if (aura?.zone !== 'battlefield' || host?.zone !== 'battlefield') return;
      apply([{ kind: 'animate', bind: 'host199B', power: 4, toughness: 4, addTypes: ['Creature'], subtypes: ['Spirit'], keywords: [], colors: ['G'], expires: 'cleanup' }], { host199B: host.card.instanceId });
      return;
    }
    case 'b199B-portal': {
      const cards = exiledWith(game, bindings.sourceId);
      if (cards.filter(c => isType(definitionFor(game, c), 'Creature')).length < 4) return;
      apply([{ kind: 'flip-coin' }]);
      if (bindings.coinWon) return;
      const pick = cards[Math.floor(Math.random() * cards.length)];   // picked before the Portal leaves (it forgets what it exiled)
      const src = locateCardInGame(game, bindings.sourceId);
      if (src?.zone === 'battlefield' && (src.card.controllerId || src.player.playerId) === controllerId) { notes.push(`${nameOf(src.card)} is sacrificed.`); move(bindings.sourceId, 'graveyard', { moveReason: 'sacrifice' }); }
      if (locateCardInGame(game, pick.instanceId)?.zone === 'exile') { move(pick.instanceId, 'hand'); notes.push(`${nameOf(pick)} returns to its owner’s hand.`); }
      return;
    }
    default:
  }
}

// --- Choices made as it resolves (ops.js) ------------------------------------------------------------------------------------
export function gatherB199B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => x?.kind === 'b199B-hope')) {
    const them = playerOf(game, bindings[e.playerBind]);
    const rows = (them?.deck.hand || []).map(c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; });
    const n = Math.min(Math.max(0, Number(bindings.X) || 0), rows.length);
    bindings[e.bind] = !n ? [] : n === rows.length ? rows.map(r => r.id)
      : ask('b199B:hope', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-many', private: true, source: 'Abandon Hope', title: 'Abandon Hope', prompt: `${them.displayName}'s hand: choose ${n} card${n === 1 ? '' : 's'} to discard.`, options: rows, min: n, max: n }));
  }
}

// --- Other hooks -------------------------------------------------------------------------------------------------------------
/** effects-b128C.js fits: Shriveling Rot's "whenever a creature is dealt damage" (any creature; the damaged one is targetId). */
export function fitsB199B(w, ev, game) {
  if (w.ev !== 'b199B-dealt') return undefined;
  if (!['damage-permanent', 'combat-damage-creature'].includes(ev?.type) || !(Number(ev.amount || 0) > 0) || !ev.targetId) return false;
  const hit = locateCardInGame(game, ev.targetId);
  return !!hit && hit.zone === 'battlefield' && isType(definitionFor(game, hit.card), 'Creature');
}

/** triggers.js: Genju of the Cedars "When enchanted Forest is put into a graveyard" (the Aura is still attached as the land moves). */
export function triggerMatchB199B(game, trigger, row, event) {
  if (!/^When enchanted Forest is put into a graveyard$/i.test(String(trigger || ''))) return undefined;
  return event.type === 'leaves-battlefield' && event.destination === 'graveyard' && !!row.card?.attachedTo && event.sourceId === row.card.attachedTo;
}

/** triggers.js attackers-declared: which opponents each player attacked this turn (a planeswalker or battle is not its player). */
export function noteAttackB199B(game, event) {
  const who = event.controllerId;
  const was = game.attackedOppB199B?.[who];
  const ids = new Set(was?.turn === game.turnNumber ? was.ids : []);
  for (const a of event.attackers || []) if (a.defenderId && !a.targetId && a.defenderId !== who) ids.add(a.defenderId);
  game.attackedOppB199B = { ...(game.attackedOppB199B || {}), [who]: { turn: game.turnNumber, ids: [...ids] } };
}

/** casting.js: "This spell costs {1} less to cast for each opponent you attacked this turn" (Own the Day). */
export function costLessB199B(game, player, def) {
  if (!/This spell costs \{1\} less to cast for each opponent you attacked this turn\./i.test(String(def?.oracleText || ''))) return 0;
  const a = game.attackedOppB199B?.[player.playerId];
  return a && a.turn === game.turnNumber ? a.ids.length : 0;
}
