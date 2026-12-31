// Phase 14 batch 97, agent B (sixth pass). Every reader matches its whole wording.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\u2019/g, "'").replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const KEYWORDS = 'flying|trample|first strike|double strike|vigilance|lifelink|deathtouch|haste|reach|menace';
const ifChosen = (bind, effects) => [{ kind: 'condition', test: 'chosen', bind, skip: effects.length }, ...effects];

/** "{U/R}{U/R}, Discard this card: Create a Treasure token." is an ability of the card in hand (legal.js abilityZone), not part of the spell. */
export const stripHandAbilityB207B = t => String(t || '').replace(/(^|\n)(?:\{[^}\n]+\})+, Discard this card: [^\n]*/g, '$1').replace(/\n+$/, '');

/** Whole-text reader: returns a compiled result or null. */
export function wholeB207B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase(), me = String(sourceName).toLowerCase(), short = me.split(',')[0];
  const isSelf = w => ['this creature', 'this enchantment', 'this vehicle', 'it', me, short].includes(w);
  const c = t => compileFn(t, { sourceName });
  let m;

  // Shuttlecraft Galileo: "up to seven target attacking creatures gain flying until end of turn"
  if ((m = l.match(new RegExp(`^up to (${Object.keys(WORDS).join('|')}) target attacking creatures gain (${KEYWORDS}) until end of turn$`)))) {
    const r = c(`Up to two target creatures gain ${m[2]} until end of turn.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b101-each-bound' || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target') return null;
    return done(r.effects, [{ ...r.requirements[0], scope: 'target attacking creature', max: WORDS[m[1]], label: `Choose up to ${m[1]} attacking creatures` }]);
  }
  // Turntimber Basilisk
  if ((m = l.match(/^(you may have )?target creature blocks? (.+?) this turn if able$/)) && m[1] && m[2] !== 'it' /* batch 98 fix: "block it" is the attacker or the entering creature (b129) */ && isSelf(m[2])) {
    const r = c('Target creature blocks this creature this turn if able.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'force-block' || r.effects[0].attackerBind !== 'sourceId') return null;
    return done(ifChosen('mayB207B', r.effects), [{ kind: 'yes-no', bind: 'mayB207B', label: 'Make the creature block this creature this turn?' }, ...r.requirements]);
  }
  // Tamiyo's Compleation
  if (/^tap enchanted permanent\. if it's an equipment, unattach it$/.test(l))
    return done([{ kind: 'tap', bind: '__attached' }, { kind: 'b207B-unattach' }]);
  // Volcano Hellion
  if ((m = l.match(/^(.+?) deals an amount of damage of your choice to you and target creature\. the damage can't be prevented$/)) && isSelf(m[1]))
    return done([{ kind: 'b207B-volcano', bind: 'b207Btarget', amountBind: 'b207Bamount' }],
      [{ kind: 'number', bind: 'b207Bamount', min: 0, max: 99, label: 'How much damage (to you and to the target creature)?' },
        { kind: 'target', bind: 'b207Btarget', scope: 'target creature', label: 'target creature' }]);
  // Lumbering Battlement
  if ((m = l.match(/^exile any number of other nontoken creatures you control until (.+?) leaves the battlefield$/)) && isSelf(m[1]))
    return done([{ kind: 'b207B-exile-own', bind: 'b207Bown' }],
      [{ kind: 'card-selection', bind: 'b207Bown', scope: 'you', filter: 'creature|nontoken', amount: 99, upTo: true, notSource: true, label: 'other nontoken creatures to exile until this leaves' }]);
  // Dance of Many (only this card: its "enters" ability makes the one token; the game marks what each source made).
  if (me === 'dance of many' && l === 'exile the token') return done([{ kind: 'b207B-exile-made' }]);
  // The Fifteenth Doctor and similar: "mill N cards. you may put a <type> card with mana value A or B from among them into your hand"
  if ((m = s.match(/^(Mill \w+ cards)\. You may put (an? \w+ card) (with mana value (?:\d+ or \d+|\d+ or less|\d+ or greater)) from among them into your hand$/i))) {
    const r = c(`${m[1]}. You may put ${m[2]} from among them into your hand.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'dig' || r.requirements.length !== 1 || r.effects[0].picks.length !== 1) return null;
    const fix = x => ({ ...x, picks: x.picks.map(p => ({ ...p, filter: `${p.filter} ${m[3].toLowerCase()}` })) });
    return done([fix(r.effects[0])], [fix(r.requirements[0])]);
  }
  // Gravestorm
  if (l === "target opponent may exile a card from their graveyard. if that player doesn't, you may draw a card")
    return done([{ kind: 'b207B-gravestorm', bind: 'b207Bopp' }], [{ kind: 'player', bind: 'b207Bopp', scope: 'opponent', label: 'target opponent' }]);
  // Lucius the Eternal
  if ((m = l.match(/^exile (.+?) and choose target creature an opponent controls\. when that creature leaves the battlefield, return this card from exile to the battlefield under its owner's control$/)) && isSelf(m[1]))
    return done([{ kind: 'b207B-lucius', bind: 'b207Btarget' }], [{ kind: 'target', bind: 'b207Btarget', scope: 'target creature an opponent controls', label: 'target creature an opponent controls' }]);
  // Kitsune, Dragon's Daughter
  if (l === 'you may exchange control of two other target creatures controlled by different players') {
    const r = c('Exchange control of two target creatures.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b139B-exchange-control' || r.requirements.length !== 1) return null;
    return done(r.effects, [{ ...r.requirements[0], scope: 'target creature controlled by different players', excludeBind: 'sourceId', min: 0, label: 'You may exchange control of two other creatures (two different players)' }]);
  }
  // Blue Dragon
  if ((m = l.match(/^until your next turn, target creature an opponent controls gets -(\d+)\/-0, up to one other target creature gets -(\d+)\/-0, and up to one other target creature gets -(\d+)\/-0$/))) {
    const req = (bind, scope, extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
    return done([{ kind: 'b207B-shrink', binds: ['b207Ba', 'b207Bb', 'b207Bc'], by: [Number(m[1]), Number(m[2]), Number(m[3])] }],
      [req('b207Ba', 'target creature an opponent controls'), req('b207Bb', 'target creature', { optional: true, excludeBind: 'b207Ba' }), req('b207Bc', 'target creature', { optional: true, excludeBind: 'b207Bb' })]);
  }
  // Osseous Exhale and similar: "… . If a Dragon was beheld, <more>." (effects-b206B.js tests the beholding)
  if ((m = s.match(/^([^.]+ deals \d+ damage to target (?:attacking or blocking )?creature)\. If a Dragon was beheld, (you gain \d+ life)$/i))) {
    const a = c(`${m[1]}.`), b = c(`${m[2][0].toUpperCase()}${m[2].slice(1)}.`);
    return ok(a) && ok(b) && !b.requirements.length ? done([...a.effects, { kind: 'b206B-if-beheld', skip: b.effects.length }, ...b.effects], a.requirements) : null;
  }
  // Lethal Throwdown
  if (l === 'destroy target creature or planeswalker. if the modified creature was sacrificed, draw a card') {
    const a = c('Destroy target creature or planeswalker.'), b = c('Draw a card.');
    return ok(a) && ok(b) ? done([...a.effects, { kind: 'b207B-if-sac-modified', skip: b.effects.length }, ...b.effects], a.requirements) : null;
  }
  // Aisha of Sparks and Smoke (the damage dealt is the trigger's amount)
  if (/^you may cast a sorcery spell from your hand with mana value less than or equal to that damage without paying its mana cost$/i.test(s)) {
    const r = c('You may cast a spell with mana value 3 or less from your hand without paying its mana cost.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'free-cast-hand' || r.requirements.length !== 1 || r.requirements[0].kind !== 'hand-card') return null;
    return done(r.effects, [{ ...r.requirements[0], fitsWords: 'sorcery with mana value EVENTAMOUNT or less', label: 'a sorcery with mana value up to that damage to cast free' }]);
  }
  // Cinder Strike
  if ((m = s.match(/^(.+ deals (\d+) damage to target creature)\. It deals (\d+) damage to that creature instead if this spell's additional cost was paid$/i))) {
    const r = c(`${m[1]}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b207B-blight-damage', damage: r.effects[0], paid: Number(m[3]) }], r.requirements);
  }
  return null;
}

/** "As an additional cost to cast this spell, you may blight N." (a -1/-1 counters on a creature you control): { id, amount } or null. */
export function askBlightB207B(game, player, card, def, ask) {
  const m = String(def?.oracleText || '').match(/As an additional cost to cast this spell, you may blight (\d+)\./i);
  if (!m) return null;
  const rows = (player.deck.battlefield || []).filter(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0]));
  if (!rows.length) return null;
  const pick = ask('cost:blight', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} \u2014 additional cost`, prompt: `You may blight ${m[1]}: put that many -1/-1 counters on a creature you control.`,
    options: [{ id: 'none', label: 'Don\u2019t blight' }, ...rows.map(c => ({ id: c.instanceId, label: nameOf(game, c), instanceId: c.instanceId, definitionId: c.definitionId }))] }));
  return rows.some(c => c.instanceId === pick) ? { id: pick, amount: Number(m[1]) } : null;
}

// ---- choices made as the ability resolves (ops.js) ----
export function gatherB207B(game, top, player, bindings, ask) {
  for (const e of top.effects || []) {
    if (e?.kind !== 'b207B-gravestorm') continue;
    const opp = playerOf(game, bindings[e.bind]), source = top.label || 'Gravestorm';
    if (!opp || opp.eliminated) continue;
    const rows = (opp.deck.graveyard || []).map(c => ({ id: c.instanceId, label: nameOf(game, c), instanceId: c.instanceId, definitionId: c.definitionId }));
    const pick = rows.length ? ask('b207B-exile', () => ({ playerId: opp.playerId, cancellable: false, kind: 'choose-one', source, title: `${source} \u2014 ${opp.displayName}`,
      prompt: 'You may exile a card from your graveyard. If you do not, they may draw a card.', options: [{ id: 'none', label: 'Exile nothing' }, ...rows] })) : 'none';
    bindings.b207Bexiled = pick;
    if (pick === 'none') bindings.b207Bdraw = ask('b207B-draw', () => ({ playerId: player.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: 'Draw a card?', options: [{ id: 'yes', label: 'Draw a card' }, { id: 'no', label: 'Don\u2019t draw' }] }));
  }
}

// ---- resolution ----
export function applyB207B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b207B-unattach': {
      const h = onField(game, bindings.__attached || onField(game, bindings.sourceId)?.card?.attachedTo);
      if (!h || !/\bEquipment\b/.test(definitionFor(game, h.card)?.typeLine || '') || !h.card.attachedTo) return;
      const host = h.card.attachedTo; h.card.attachedTo = null;
      emit({ type: 'unattached', sourceId: h.card.instanceId, hostId: host, attackerId: host, controllerId: h.card.controllerId });
      notes.push(`${nameOf(game, h.card)} is unattached.`);
      return;
    }
    case 'b207B-volcano': {
      const n = Math.max(0, Number(bindings[effect.amountBind] || 0));
      if (!onField(game, bindings[effect.bind])) { notes.push('The target is gone, so no damage is dealt.'); return; }   // its only target: the ability does not resolve
      const was = game.unpreventableTurn;
      game.unpreventableTurn = game.turnNumber;
      try {
        applyFx([{ kind: 'damage', amount: n, toController: true, sourceName: 'This creature' }]);
        applyFx([{ kind: 'damage', bind: effect.bind, amount: n }]);
      } finally { game.unpreventableTurn = was; }
      return;
    }
    case 'b207B-exile-own': {
      if (!onField(game, bindings.sourceId)) { notes.push('It has already left, so nothing is exiled.'); return; }
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const h = onField(game, id);
        if (h && id !== bindings.sourceId && !h.card.token && (h.card.controllerId || h.player.playerId) === controllerId) applyFx([{ kind: 'exile', bind: 'b207Bone', untilLeaves: true }], { b207Bone: id });
      }
      return;
    }
    case 'b207B-exile-made': {
      const made = (game.players || []).flatMap(p => p.deck.battlefield || []).filter(c => c.token && c.madeByB207B === bindings.sourceId);
      for (const c of made) { notes.push(`${nameOf(game, c)} token is exiled.`); moveCard(game, c.instanceId, 'exile', { onEvent: emit }); }
      return;
    }
    case 'b207B-gravestorm': {
      const pick = bindings.b207Bexiled;
      if (pick && pick !== 'none') { const h = locateCardInGame(game, pick); if (h?.zone === 'graveyard') { notes.push(`${nameOf(game, h.card)} is exiled.`); moveCard(game, pick, 'exile', { onEvent: emit }); return; } }
      if (playerOf(game, bindings[effect.bind]) && bindings.b207Bdraw === 'yes') applyFx([{ kind: 'draw', scope: 'you', amount: 1 }]);
      return;
    }
    case 'b207B-lucius': {
      const t = onField(game, bindings[effect.bind]), self = locateCardInGame(game, bindings.sourceId);
      if (!t) { notes.push('The target is gone.'); return; }
      if (!self || self.zone !== 'graveyard') return;   // it left the graveyard: it is a new object now
      moveCard(game, bindings.sourceId, 'exile', { onEvent: emit });
      const moved = locateCardInGame(game, bindings.sourceId);
      if (moved?.zone !== 'exile') return;
      moved.card.exiledBy = t.card.instanceId;
      t.card.untilLeavesExile = [...(t.card.untilLeavesExile || []), bindings.sourceId];
      notes.push(`It returns when ${nameOf(game, t.card)} leaves the battlefield.`);
      return;
    }
    case 'b207B-shrink': {
      const seen = new Set();
      effect.binds.forEach((bind, i) => {
        const id = bindings[bind];
        if (!id || seen.has(id) || !onField(game, id)) return;
        seen.add(id);
        applyFx([{ kind: 'pump', bind, power: -effect.by[i], toughness: 0, expires: 'your-next-turn' }]);
      });
      return;
    }
    case 'b207B-blight-damage':
      applyFx([{ ...effect.damage, amount: bindings.blightedB207B ? effect.paid : effect.damage.amount }]);
      return;
    case 'b207B-if-sac-modified':
      if (!bindings.sacrificedModifiedB207B) bindings.skipEffects = Number(effect.skip || 0);
      return;
    default:
  }
}
