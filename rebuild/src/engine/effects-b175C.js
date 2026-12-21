// Phase 14 batch 65 (agent C), third pass over by-hand cards. All code here; other files have only hook lines.
//  - Hemlock Vial: "Each equipped creature and Equipment you control gains deathtouch until end of turn."  (b175C-equip-grant)
//  - Eaten by Spiders: "Destroy target creature with flying and all Equipment attached to that creature."  (b175C-destroy-with-equipment: the
//    Equipment is remembered BEFORE the creature is destroyed, and is destroyed even when the creature is indestructible or regenerates)
//  - Sands of Time: "that player simultaneously untaps each tapped artifact, creature, and land they control and taps each untapped …"
//    (b175C-swap-tap; the static "Each player skips their untap step" is applied in flow.js untapStep, which also fixes Stasis)
//  - Skirk Alarmist: "Turn target face-down creature you control face up. At the beginning of the next end step, sacrifice it."
//    (b175C-flip-sac: only a creature that really was face down is turned up and sacrificed later)
//  - Strongbox Raider: "If <condition>, exile the top two cards of your library. Choose one of them. Until the end of your next turn, you may play that card."
//    (the condition goes first, so a false intervening "if" drops the trigger before it asks anything)
//  - Victor Mancha: "Exile target card from your graveyard. You may play it for as long as you control Victor Mancha."  (b175C-gy-exile-play)
//  - Nivea: "Create an Akroma, Angel of Wrath token."  (the named legendary 6/6 Angel token with two protection keywords)
//  - Reg Barclay: "Create a token that's a copy of another target creature you control, except it isn't legendary, it's an Illusion artifact in
//    addition to its other types, and it has haste. Exile that token at the beginning of the next end step."
//  - Abu Ja'far: "When this creature dies, destroy all creatures blocking or blocked by it. They can't be regenerated." ("it" is read as the b148A "this creature" wording)
//  - Touch of Moonglove: "Whenever a creature dealt damage by that creature dies this turn, its controller loses 2 life." (a b128C watcher, ev 'b175C-dies-damaged';
//    noteB175C remembers which creatures each source dealt damage to this turn)
//  - Dancing Sword: "You may have this Equipment become a 2/1 Construct artifact creature with flying and ward {1}. If you do, it isn't an Equipment."
//    (the animate replaces the subtypes, so Equipment goes away)
//  - Retched Wretch: "If it had a -1/-1 counter on it, return it to the battlefield under its owner's control and it loses all abilities."
//    (b175C-lose-abilities on the returned card: permanent, no expiry)
//  - Enkira: "Whenever Enkira and at least two Zombies attack" (triggers.js, b175C) and her "must be blocked if able" while equipped (rules.js, b175C).
import { definitionFor, locateCardInGame, moveCard, setTapped } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const cap = x => x.replace(/^./, c => c.toUpperCase());
const typeHead = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('—')[0];
const isEquipment = (game, c) => /\bEquipment\b/.test(String(definitionFor(game, c)?.typeLine || ''));   // a subtype: the whole type line
const isSelf = (w, sourceName) => {
  const s = String(w || '').toLowerCase(), n = String(sourceName || '').toLowerCase();
  if (/^(?:this creature|this permanent|selfname)$/.test(s)) return true;
  return !!n && (s === n || s === n.split(',')[0].trim() || s === n.split(' // ')[0].trim());
};
const KEYWORDS = 'deathtouch|indestructible|lifelink|vigilance|haste|trample|flying|menace|first strike|double strike|reach|hexproof';

/** Whole-text reader: returns a compiled result or null. */
export function wholeB175C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Abu Ja'far: the dying creature's blockers / the creature it blocked (combat state survives until the next combat)
  if (/^destroy all creatures blocking or blocked by it\.(?: they can't be regenerated\.)?$/i.test(s)) {
    const r = c(s.replace(/ by it\./i, ' by this creature.'));
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b148A-combatants' || r.effects[0].op !== 'destroy' || r.requirements.length) return null;
    return done([{ ...r.effects[0], ...(/can't be regenerated/i.test(s) ? { noRegen: true } : {}) }]);
  }

  // ---- Dancing Sword
  if ((m = s.match(/^(you may have this equipment become [^.]+?)\. if you do, it isn't an equipment\.?$/i))) {
    const r = c(`${cap(m[1])}.`);
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'animate' || r.effects[1].bind !== 'sourceId' || r.requirements.length !== 1 || r.requirements[0].kind !== 'yes-no') return null;
    return done([r.effects[0], { ...r.effects[1], replaceSubtypes: true }], r.requirements);
  }

  // ---- Retched Wretch
  if (/^if it had a -1\/-1 counter on it, return it to the battlefield under its owner's control and it loses all abilities\.?$/i.test(s)) {
    const r = c("If it had a -1/-1 counter on it, return it to the battlefield under its owner's control.");
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'return-ids' || r.effects[1].tapped) return null;
    return done([{ ...r.effects[0], skip: 2 }, r.effects[1], { kind: 'b175C-lose-abilities', bind: '__returned' }]);
  }

  // ---- Hemlock Vial
  if ((m = s.match(new RegExp(`^each equipped creature and equipment you control gains (${KEYWORDS}) until end of turn\\.?$`, 'i'))))
    return done([{ kind: 'b175C-equip-grant', keyword: m[1].toLowerCase() }]);

  // ---- Eaten by Spiders
  if ((m = s.match(/^destroy (target [^.]+?) and all equipment attached to (?:that creature|it)\.?$/i))) {
    const r = c(`Destroy ${m[1]}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.effects[0].bind !== r.requirements[0].bind) return null;
    return done([{ kind: 'b175C-destroy-with-equipment', bind: r.effects[0].bind, noRegen: !!r.effects[0].noRegen }], r.requirements);
  }

  // ---- Sands of Time
  if (/^that player simultaneously untaps each tapped artifact, creature, and land they control and taps each untapped artifact, creature, and land they control\.?$/i.test(s))
    return done([{ kind: 'b175C-swap-tap', playerBind: 'eventPlayer', types: ['Artifact', 'Creature', 'Land'] }]);

  // ---- Skirk Alarmist
  if (/^turn target face-down creature you control face up\. at the beginning of the next end step, sacrifice it\.?$/i.test(s)) {
    // the delayed sacrifice is built in the apply function (it binds the target)
    return done([{ kind: 'b175C-flip-sac', bind: 'target0' }],
      [{ kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target face-down creature you control' }]);
  }

  // ---- Strongbox Raider: "If <condition>, exile the top two cards of your library. Choose one of them. Until …, you may play that card."
  if ((m = s.match(/^if (.+?), (exile the top (?:two|three|four|five) cards of your library\. choose one of them\. until [^.]+?, you may play that card)\.?$/i))) {
    const body = c(`${cap(m[2])}.`);
    if (!ok(body) || body.effects.length !== 1 || body.effects[0].kind !== 'impulse' || !body.effects[0].chooseBind || body.requirements.length !== 1 || body.requirements[0].kind !== 'dig') return null;
    const k = c(`If ${m[1]}, draw a card.`);
    if (!ok(k) || k.requirements.length || k.effects.length !== 2 || k.effects[0].kind !== 'condition' || k.effects[1].kind !== 'draw' || k.effects[0].negate) return null;
    if (!/^b110-/.test(k.effects[0].test || '')) return null;   // only conditions checked as the trigger would go on the stack (the dig is asked before resolving)
    return done([{ ...k.effects[0], skip: 1 }, body.effects[0]], body.requirements);
  }

  // ---- Victor Mancha
  if ((m = s.match(/^exile target card from your graveyard\. you may play (?:it|that card) for as long as you control ([^.]+?)\.?$/i)) && isSelf(m[1], sourceName)) {
    const r = c('Exile target card from your graveyard.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'move-zone' || r.effects[0].to !== 'exile' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target') return null;
    return done([{ kind: 'b175C-gy-exile-play', bind: r.effects[0].bind }], r.requirements);
  }

  // ---- Nivea: the Akroma token
  if (/^create an? akroma, angel of wrath token\.?$/i.test(s))
    return done([{ kind: 'create-token', amount: 1, power: 6, toughness: 6, name: 'Akroma, Angel of Wrath', typeLine: 'Token Legendary Creature — Angel',
      keywords: ['flying', 'first strike', 'vigilance', 'trample', 'haste', 'protection from black', 'protection from red'], colors: ['W'] }]);

  // ---- Reg Barclay
  if (/^create a token that's a copy of another target creature you control, except it isn't legendary, it's an illusion artifact in addition to its other types, and it has haste\. exile that token at the beginning of the next end step\.?$/i.test(s)) {
    const r = c("Create a token that's a copy of another target creature you control, except it isn't legendary and it has haste. Exile that token at the beginning of the next end step.");
    const a = c("Create a token that's a copy of another target creature you control, except it's an artifact in addition to its other types.");
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'copy-token' || r.effects[1].kind !== 'delay' || r.requirements.length !== 1
      || !r.effects[0].except?.nonlegendary || !r.effects[0].except?.haste || !ok(a) || a.effects.length !== 2 || a.effects[1].kind !== 'animate' || a.effects[1].bind !== '__lastMade' || (a.effects[1].addTypes || []).join() !== 'Artifact') return null;
    return done([r.effects[0], { ...a.effects[1], subtypes: ['Illusion'] }, r.effects[1]], r.requirements);
  }
  return null;
}

/** Apply a b175C-* effect; returns true when handled. */
export function applyB175C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b175C-')) return false;
  const nm = c => definitionFor(game, c)?.name || 'a card';
  const each = fn => { for (const p of game.players || []) for (const c of [...(p.deck?.battlefield || [])]) fn(c, p); };
  const pushNotes = r => { if (Array.isArray(r)) notes.push(...r); };

  if (k === 'b175C-equip-grant') {
    // equipped creatures (any controller): a creature with an Equipment attached; Equipment: only the ones you control
    const equipped = new Set();
    each(c => { if (c.attachedTo && isEquipment(game, c)) equipped.add(c.attachedTo); });
    let n = 0;
    each((c, p) => {
      const head = typeHead(game, c);
      const hit = (/\bCreature\b/.test(head) && equipped.has(c.instanceId)) || (isEquipment(game, c) && (c.controllerId || p.playerId) === controllerId);
      if (!hit) return;
      c.temporaryEffects = c.temporaryEffects || [];
      c.temporaryEffects.push({ kind: 'keyword', keyword: effect.keyword, enabled: true, expires: 'cleanup' });
      n++;
    });
    notes.push(`${n} equipped creature${n === 1 ? '' : 's'} and Equipment gain ${effect.keyword} until end of turn.`);
    return true;
  }

  if (k === 'b175C-destroy-with-equipment') {
    const id = bindings[effect.bind];
    const hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') throw new Error('The selected permanent is no longer on the battlefield.');
    const gear = [];
    each(c => { if (c.attachedTo === id && isEquipment(game, c)) gear.push(c.instanceId); });   // remembered before the creature is destroyed
    pushNotes(run([{ kind: 'destroy', bind: effect.bind, noRegen: !!effect.noRegen }]));
    for (const gid of gear) {
      const g = locateCardInGame(game, gid);
      if (!g || g.zone !== 'battlefield') continue;
      bindings.__eqB175C = gid;
      pushNotes(run([{ kind: 'destroy', bind: '__eqB175C', noRegen: !!effect.noRegen }]));
    }
    return true;
  }

  if (k === 'b175C-swap-tap') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
    if (!p) { notes.push('No player.'); return true; }
    const fits = c => (effect.types || []).some(t => new RegExp(`\\b${t}\\b`).test(typeHead(game, c)));
    const mine = (p.deck?.battlefield || []).filter(c => fits(c) && (c.controllerId || p.playerId) === p.playerId);
    const toUntap = mine.filter(c => c.tapped), toTap = mine.filter(c => !c.tapped);   // decided together: simultaneous
    let u = 0, t = 0;
    for (const c of toUntap) if (setTapped(c, false)) { u++; emit({ type: 'untapped', sourceId: c.instanceId, controllerId: p.playerId }); }
    for (const c of toTap) { c.tapped = true; t++; emit({ type: 'tapped', sourceId: c.instanceId, controllerId: p.playerId }); }
    notes.push(`${p.displayName} untaps ${u} and taps ${t} permanent${t === 1 ? '' : 's'}.`);
    return true;
  }

  if (k === 'b175C-flip-sac') {
    const id = bindings[effect.bind];
    const hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield' || !hit.card.realDefinitionId) { notes.push('That creature is not face down: nothing happens.'); return true; }
    pushNotes(run([{ kind: 'b157B-turn-face-up', bind: effect.bind }]));
    pushNotes(run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'sacrifice', bind: effect.bind }], requirements: [] }]));
    return true;
  }

  if (k === 'b175C-lose-abilities') {
    const id = bindings[effect.bind];
    const hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('It did not return, so nothing loses its abilities.'); return true; }
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', loseAbilities: true, addTypes: [], subtypes: [], keywords: [], colors: null }];
    notes.push(`${nm(hit.card)} loses all abilities.`);
    return true;
  }

  if (k === 'b175C-gy-exile-play') {
    const id = bindings[effect.bind];
    const hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return true; }
    const moved = moveCard(game, id, 'exile', { onEvent: emit });
    // playable only while the source is still on its controller's battlefield (exilePlayPermission checks whileSourceId)
    moved.card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: false, free: false, whileSourceId: bindings.sourceId || null };
    bindings.lastMoved = [id];
    notes.push(`${nm(moved.card)} is exiled; it may be played for as long as the source stays under your control.`);
    return true;
  }
  return false;
}

// ---- Touch of Moonglove: which creatures each source dealt damage to this turn (triggers.js queueTriggers hook), and the watcher test (effects-b128C.js fits)
export function noteB175C(game, event) {
  if (!event || !event.sourceId || !event.targetId || !(Number(event.amount || 0) > 0)) return;
  if (event.type !== 'damage-permanent' && event.type !== 'combat-damage-creature') return;
  const turn = Number(game.turnNumber || 0);
  const m = game.b175C && game.b175C.turn === turn ? game.b175C : (game.b175C = { turn, by: {} });
  (m.by[event.sourceId] = m.by[event.sourceId] || {})[event.targetId] = true;
}
/** true / false for the b175C watcher (w.cardId is the creature that dealt the damage); undefined for any other watcher. */
export function fitsB175C(w, ev, game) {
  if (w?.ev !== 'b175C-dies-damaged') return undefined;
  if (ev?.type !== 'dies' || !/\bCreature\b/.test(String(ev.typeLine || '').split('—')[0]) || !w.cardId || !ev.sourceId) return false;
  return !!game.b175C && game.b175C.turn === Number(game.turnNumber || 0) && !!game.b175C.by[w.cardId]?.[ev.sourceId];
}
