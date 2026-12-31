// Card rules long tail, batch 96 (agent A): single-card wordings, each matched as a whole.
//  - Themberchaud, Vislor Turlough, Full Steam Ahead, Grasping Tentacles, Author of Shadows, Oko (+2), Shore Leave Planet,
//    Cryptoplasm, Dimir Doppelganger, Mirror-Style Master, Rescue from the Underworld, The Borg Queen.
//  Molten Exhale and Take for a Ride are conditional-flash lines in effects-b177C.js.
import { applyEffects, cardMatchesFilter, copyableDef, definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = t => String(t || '').trim().replace(/\u2019/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
const esc = x => String(x || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const selfWords = sourceName => { const n = String(sourceName || '').trim(), short = n.split(',')[0].trim(); return `(?:this creature|this permanent|this artifact|this land|${[n, short].filter(Boolean).map(esc).join('|') || 'this creature'})`; };
const may = (yes, effects, requirements, label) => (yes ? done([{ kind: 'condition', test: 'chosen', bind: 'b206Amay', skip: effects.length }, ...effects], [{ kind: 'yes-no', bind: 'b206Amay', label }, ...requirements]) : done(effects, requirements));

export function wholeB206A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const SELF = selfWords(sourceName);
  const rx = re => new RegExp(re, 'i');

  // ---- Themberchaud
  if (s.match(rx(`^(?:${SELF}|he|it) deals x damage to each other creature without flying and each player, where x is the number of mountains you control\\.?$`))) {
    const x = c('Draw X cards, where X is the number of Mountains you control.');
    const d = c('It deals 3 damage to each creature without flying and each player.');
    if (!ok(x) || x.effects[0].kind !== 'set-x' || !ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'damage-each') return null;
    return done([x.effects[0], { kind: 'b206A-others-damage', damage: { ...d.effects[0], amount: 'X' } }]);
  }

  // ---- Vislor Turlough
  if ((m = s.match(rx(`^(you may )?have an opponent gain control of (?:it|${SELF})\\. if you do, it's goaded for as long as they control it\\.?$`))))
    return may(!!m[1], [{ kind: 'b101-give-control', playerBind: 'player0' }, { kind: 'b206A-goad-while', playerBind: 'player0' }],
      [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'an opponent', notTargeted: true }], 'Give an opponent control of it?');

  // ---- Full Steam Ahead
  if (/^until end of turn, each creature you control gets \+2\/\+2 and gains trample and "this creature can't be blocked by more than one creature\."$/i.test(s)) {
    const r = c('Each creature you control gets +2/+2 and gains trample until end of turn.');
    if (!ok(r) || r.requirements.length) return null;
    return done([...r.effects, { kind: 'b206A-one-blocker-each' }]);
  }

  // ---- Grasping Tentacles
  if (/^target opponent mills eight cards\. you may put an artifact card from that player's graveyard onto the battlefield under your control\.?$/i.test(s)) {
    const r = c('Target opponent mills eight cards.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'mill' || r.requirements.length !== 1) return null;
    return done([...r.effects, { kind: 'b206A-take', bind: 'takeB206A', type: 'Artifact', playerBind: r.effects[0].bind }],
      [...r.requirements, { kind: 'b181C-pick', bind: 'takeB206A', mode: 'b206A-grave', type: 'Artifact', n: 8, playerBind: r.effects[0].bind }]);
  }

  // ---- Author of Shadows
  if (/^exile all opponents' graveyards\. choose a nonland card exiled this way\. you may cast that card for as long as it remains exiled, and you may spend mana as though it were mana of any color to cast that spell\.?$/i.test(s))
    return done([{ kind: 'b206A-author', bind: 'authorB206A' }], [{ kind: 'b181C-pick', bind: 'authorB206A', mode: 'b206A-author' }]);

  // ---- Oko, Lorwyn Liege: "Up to one target creature gains all creature types." (no duration)
  if (/^up to one target creature gains all creature types\.?$/i.test(s)) {
    const r = c('Up to one target creature gains flying until end of turn.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'grant-keyword' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !r.requirements[0].optional) return null;
    return done([{ kind: 'b206A-all-types', bind: r.effects[0].bind }], r.requirements);
  }

  // ---- Shore Leave Planet
  if (s.match(rx(`^${SELF} becomes a copy of target creature you control until end of turn, except it isn't legendary and it's a robot artifact in addition to its other types\\.?$`)))
    return done([{ kind: 'b206A-planet', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control', notSource: true }]);

  // ---- Cryptoplasm (the copy keeps this upkeep ability)
  if ((m = s.match(/^(you may )?have this creature become a copy of another target creature, except it has this ability\.?$/i)) && sourceName && !/^Protean Thaumaturge\b/.test(String(sourceName)) /* batch 98 fix: Protean Thaumaturge keeps its own constellation line (b205A) */)
    return may(!!m[1], [{ kind: 'b206A-keep-copy', bind: 'target0', keep: 'At the beginning of your upkeep, you may have this creature become a copy of another target creature, except it has this ability.' }],
      [{ kind: 'target', bind: 'target0', scope: 'another target creature', label: 'another target creature', notSource: true }], 'Become a copy of that creature?');

  // ---- Dimir Doppelganger
  if (/^exile target creature card from a graveyard\. this creature becomes a copy of that card, except it has this ability\.?$/i.test(s))
    return done([{ kind: 'b206A-keep-copy', bind: 'grave0', card: true, keep: '{1}{U}{B}: Exile target creature card from a graveyard. This creature becomes a copy of that card, except it has this ability.' }],
      [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target creature card', label: 'target creature card in a graveyard' }]);

  // ---- Mirror-Style Master
  if (/^for each attacking modified creature you control, create a tapped and attacking token that's a copy of that creature\. exile those tokens at end of combat\.?$/i.test(s)) {
    const r = c("Create a token that's a copy of target creature, tapped and attacking. Exile that token at end of combat.");
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'copy-token' || r.effects[2].kind !== 'delay') return null;
    return done([{ kind: 'b206A-mirror', make: r.effects.slice(0, 2), later: r.effects[2] }]);
  }

  // ---- Rescue from the Underworld
  if ((m = s.match(rx(`^choose target creature card in your graveyard\\. return that card and the sacrificed card to the battlefield under your control at the beginning of your next upkeep\\. (exile ${esc(sourceName)}\\.?)$`)))) {
    const e = c(m[1]), later = c('At the beginning of your next upkeep, draw a card.');
    if (!ok(e) || e.requirements.length || !ok(later) || later.effects.length !== 1 || later.effects[0].kind !== 'delay') return null;
    return done([{ kind: 'b206A-rescue', bind: 'grave0', later: later.effects[0] }, ...e.effects],
      [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target creature card in your graveyard', label: 'target creature card in your graveyard' }]);
  }

  // ---- The Borg Queen
  if (/^target opponent exiles cards from the top of their library until they exile a creature card\. assimilate that card\. they put the rest on the bottom in a random order\.?$/i.test(s))
    return done([{ kind: 'b206A-assimilate', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }]);

  // ---- Fatal Grudge
  if (/^each opponent chooses a permanent they control that shares a card type with the sacrificed permanent and sacrifices it\.( draw a card\.)?$/i.test(s)) {
    const draw = /draw a card\.$/i.test(s) ? c('Draw a card.') : null;
    return done([{ kind: 'b206A-sac-picks', bind: 'grudgeB206A' }, ...(ok(draw) ? draw.effects : [])], [{ kind: 'b181C-pick', bind: 'grudgeB206A', mode: 'b206A-grudge' }]);
  }

  // ---- Malik, Grim Manipulator
  if (/^you and target opponent each secretly choose a creature that player controls\. then those choices are revealed, and that player sacrifices those creatures\.?$/i.test(s))
    return done([{ kind: 'b206A-sac-picks', bind: 'malikB206A' }],
      [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }, { kind: 'b181C-pick', bind: 'malikB206A', mode: 'b206A-malik', playerBind: 'player0' }]);

  // ---- Supper for Spiders
  if (/^put onto the battlefield under your control all creature cards in your opponents' graveyards that were put there from the battlefield this turn\. they are food artifacts with "\{2\}, \{t\}, sacrifice this artifact: you gain 3 life\."$/i.test(s))
    return done([{ kind: 'b206A-supper' }]);

  // ---- Songcrafter Mage
  if (/^target instant or sorcery card in your graveyard gains harmonize until end of turn\. its harmonize cost is equal to its mana cost\.?$/i.test(s))
    return done([{ kind: 'b206A-harmonize', bind: 'grave0' }],
      [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target instant or sorcery card in your graveyard', label: 'target instant or sorcery card in your graveyard' }]);
  return null;
}

/** casting.js / ops.js: "sacrifice a nonland permanent" as an additional cost matched no type line, so Fatal Grudge could not be cast. */
export const costTypeFitsB206A = (typeLine, filter) => { const t = String(typeLine || '').toLowerCase().split('\u2014')[0]; return filter === 'nonland permanent' ? !/\bland\b/.test(t) && !/\b(instant|sorcery)\b/.test(t) : String(typeLine || '').toLowerCase().includes(filter); };

/** rules.js block legality: "This creature can't be blocked by more than one creature." given for a turn (Full Steam Ahead). */
export const oneBlockerGrantB206A = card => (card?.temporaryEffects || []).some(e => e?.kind === 'b206A-one-blocker');

/** effects-b181C.js gatherB181C: the two resolution-time picks of this module. */
export function gatherB206A(game, ctx, req, bindings, ask, key, title, base, util) {
  const { player } = ctx, name = ctx.sourceName || 'Effect';
  const typeOf = c => String(definitionFor(game, c)?.typeLine || '').split('—')[0];
  const rows = [];
  const creatureRows = q => (q.deck.battlefield || []).filter(c => !c.phasedOut && /\bCreature\b/.test(typeOf(c))).map(c => util.cardOption(game, c, q, `${q.displayName}'s creature`));
  if (req.mode === 'b206A-grudge' || req.mode === 'b206A-malik') {
    const picks = [];
    const one = (who, options, prompt, part) => (options.length === 0 ? null : options.length === 1 ? options[0].id : ask(`${key}:${part}`, () => ({ ...base, playerId: who.playerId, cancellable: false, private: req.mode === 'b206A-malik', kind: 'choose-one', title: `${name} — ${who.displayName}`, prompt, options })));
    if (req.mode === 'b206A-malik') {
      const foe = (game.players || []).find(p => p.playerId === bindings[req.playerBind]);
      if (foe) for (const who of [player, foe]) { const options = creatureRows(foe); const id = one(who, options, `Secretly choose a creature ${foe.displayName} controls. They will sacrifice it.`, who.playerId); if (options.some(o => o.id === id)) picks.push({ playerId: foe.playerId, id }); }
    } else {
      const types = ['artifact', 'creature', 'enchantment', 'planeswalker', 'land', 'battle'].filter(t => new RegExp(`\\b${t}\\b`, 'i').test(String(bindings.sacrificedTypeLine || '').split('—')[0]));
      const n = game.players.length, start = game.players.findIndex(p => p.playerId === player.playerId);
      for (let i = 1; i < n; i++) {
        const q = game.players[(start + i) % n];
        if (q.eliminated) continue;
        const options = (q.deck.battlefield || []).filter(c => !c.phasedOut && types.some(t => new RegExp(`\\b${t}\\b`, 'i').test(typeOf(c)))).map(c => util.cardOption(game, c, q, `${q.displayName}'s permanent`));
        const id = one(q, options, `${q.displayName}: sacrifice a permanent that shares a card type with the sacrificed permanent.`, q.playerId);
        if (options.some(o => o.id === id)) picks.push({ playerId: q.playerId, id });
      }
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.mode === 'b206A-grave') {
    const who = (game.players || []).find(p => p.playerId === bindings[req.playerBind]);
    for (const [list, where] of [[who?.deck?.graveyard || [], 'graveyard'], [(who?.deck?.remainingLibrary || []).slice(0, req.n), 'about to be milled']])
      for (const c of list) if (typeOf(c).includes(req.type)) rows.push(util.cardOption(game, c, who, `${who.displayName}'s ${where}`));
  } else {
    for (const q of (game.players || []).filter(p => p.playerId !== player.playerId && !p.eliminated))
      for (const c of q.deck.graveyard || []) if (!/\bLand\b/.test(typeOf(c))) rows.push(util.cardOption(game, c, q, `${q.displayName}'s graveyard`));
  }
  const prompt = req.mode === 'b206A-grave' ? 'You may put one of these artifact cards onto the battlefield under your control.' : "Choose a nonland card from your opponents' graveyards. You may cast it while it stays exiled.";
  const id = rows.length ? ask(`${key}:${player.playerId}`, () => ({ ...base, playerId: player.playerId, cancellable: false, kind: 'choose-one', title: `${name}`, prompt, options: rows, allowNone: req.mode === 'b206A-grave', noneLabel: 'None' })) : null;
  bindings[req.bind] = rows.some(r => r.id === id) ? id : null;
  return true;
}

/** "becomes a copy of <def>" on a battlefield card (the engine's copyDef overlay; phase.js ends it at cleanup when copyUntilTurn is set). */
function becomeCopy(game, card, def, lasting) {
  card.copyDef = { ...def, definitionId: card.definitionId };
  if (lasting) delete card.copyUntilTurn; else card.copyUntilTurn = game.turnNumber;
}

export function applyB206A(game, controllerId, effect, bindings, notes, emit) {
  const k = effect.kind;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const nm = c => definitionFor(game, c)?.name || 'a card';
  const onField = id => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
  const run = (list, b = bindings) => { notes.push(...(applyEffects(game, controllerId, list, { ...b, onEvent: emit, skipEffects: 0 }) || [])); };

  if (k === 'b206A-sac-picks') {
    const done1 = new Set();
    for (const p of bindings[effect.bind] || []) {
      const h = onField(p.id);
      if (!h || done1.has(p.id) || h.card.controllerId !== p.playerId) continue;
      done1.add(p.id);
      notes.push(...(applyEffects(game, p.playerId, [{ kind: 'sacrifice', targetId: p.id }], { ...bindings, onEvent: emit, skipEffects: 0 }) || []));
    }
    return;
  }
  if (k === 'b206A-supper') {
    const ability = '{2}, {T}, Sacrifice this artifact: You gain 3 life.';
    const cards = (game.players || []).filter(p => p.playerId !== controllerId).flatMap(p => (p.deck.graveyard || []).filter(c => c.fromBattlefieldTurn === game.turnNumber && /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])));
    for (const c of cards) {
      const events = [];
      moveCard(game, c.instanceId, 'battlefield', { controllerId, onEvent: e => events.push(e) });
      const h = onField(c.instanceId);
      if (h) {
        const def = definitionFor(game, h.card), legend = /\bLegendary\b/.test(String(def?.typeLine || '').split('—')[0]) ? 'Legendary ' : '';
        becomeCopy(game, h.card, { ...def, typeLine: `${legend}Artifact — Food`, oracleText: [def?.oracleText, ability].filter(Boolean).join('\n') }, true);
        notes.push(`${nm(h.card)} returns as a Food artifact.`);
      }
      for (const e of events) emit(e.typeLine ? { ...e, typeLine: definitionFor(game, c)?.typeLine } : e);
    }
    return;
  }
  if (k === 'b206A-harmonize') {
    const h = locateCardInGame(game, [].concat(bindings[effect.bind] || [])[0]);
    if (!h || h.zone !== 'graveyard') return;
    h.card.harmonizeB206A = game.turnNumber;
    notes.push(`${nm(h.card)} gains harmonize until end of turn.`);
    return;
  }
  if (k === 'b206A-others-damage') {
    const d = effect.damage;
    run([{ ...d, exceptId: bindings.sourceId }]);
    return;
  }
  if (k === 'b206A-goad-while') {
    const h = onField(bindings.sourceId), to = bindings[effect.playerBind];
    if (!h || h.card.controllerId !== to) return;
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'goad', by: controllerId, whileControllerB206A: to }];
    notes.push(`${nm(h.card)} is goaded.`);
    return;
  }
  if (k === 'b206A-one-blocker-each') {
    for (const card of me?.deck?.battlefield || []) if (!card.phasedOut && cardMatchesFilter(game, card, 'creature'))
      card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'b206A-one-blocker', expires: 'cleanup' }];
    notes.push("Your creatures can't be blocked by more than one creature this turn.");
    return;
  }
  if (k === 'b206A-take') {
    const id = bindings[effect.bind], h = id && locateCardInGame(game, id);
    if (!h || h.zone !== 'graveyard' || h.card.ownerId !== bindings[effect.playerBind]) return;
    moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
    notes.push(`${me.displayName} puts ${nm(h.card)} onto the battlefield.`);
    return;
  }
  if (k === 'b206A-author') {
    const id = bindings[effect.bind];
    const before = id && locateCardInGame(game, id), was = before?.zone === 'graveyard';
    run([{ kind: 'exile-graveyards', scope: 'opponents' }]);
    const h = was && locateCardInGame(game, id);
    if (h && h.zone === 'exile') {
      h.card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: true, free: false, anyMana: true };
      notes.push(`${me.displayName} may cast ${nm(h.card)} while it stays exiled.`);
    }
    return;
  }
  if (k === 'b206A-all-types') {
    const h = onField(bindings[effect.bind]);
    if (!h) return;
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'keyword', keyword: 'Changeling', enabled: true }];
    notes.push(`${nm(h.card)} gains all creature types.`);
    return;
  }
  if (k === 'b206A-planet') {
    const on = onField(bindings.sourceId), from = onField(bindings[effect.bind]);
    if (!on || !from || on.card.instanceId === from.card.instanceId) { notes.push('Nothing is copied.'); return; }
    const own = nm(on.card), base = copyableDef(game, from.card);
    const [front, subs = ''] = String(base.typeLine || '').split('—').map(x => x.trim());
    const types = front.split(' ').filter(w => w && w !== 'Legendary');
    if (!types.includes('Artifact')) types.unshift('Artifact');
    const subtypes = subs.split(' ').filter(Boolean);
    if (!subtypes.includes('Robot')) subtypes.push('Robot');
    becomeCopy(game, on.card, { ...base, typeLine: `${types.join(' ')} — ${subtypes.join(' ')}` }, false);
    notes.push(`${own} becomes a copy of ${base.name} until end of turn.`);
    return;
  }
  if (k === 'b206A-keep-copy') {
    const on = onField(bindings.sourceId), id = [].concat(bindings[effect.bind] || [])[0], from = id && locateCardInGame(game, id);
    if (!from || from.zone !== (effect.card ? 'graveyard' : 'battlefield') || from.card.instanceId === bindings.sourceId) { notes.push('Nothing is copied.'); return; }
    const base = copyableDef(game, from.card);
    if (effect.card) moveCard(game, id, 'exile', { onEvent: emit });
    if (!on) return;
    const own = nm(on.card);
    let text = String(base.oracleText || '');
    if (!text.includes(effect.keep)) text = [text, effect.keep].filter(Boolean).join('\n');
    becomeCopy(game, on.card, { ...base, oracleText: text }, true);
    notes.push(`${own} becomes a copy of ${base.name}.`);
    return;
  }
  if (k === 'b206A-mirror') {
    const attacking = new Set((game.combatState?.attackers || []).map(a => a.instanceId));
    const ids = (me?.deck?.battlefield || []).filter(c => !c.phasedOut && attacking.has(c.instanceId) && cardMatchesFilter(game, c, 'creature') && cardMatchesFilter(game, c, 'creature|modified')).map(c => c.instanceId);
    const made = [];
    for (const id of ids) {
      const local = { ...bindings, target0: id, onEvent: emit, skipEffects: 0, lastCreated: [] };
      notes.push(...(applyEffects(game, controllerId, effect.make, local) || []));
      made.push(...(local.__recent || local.lastCreated || []));
    }
    if (!made.length) { notes.push('No attacking modified creature: no tokens.'); return; }
    run([effect.later], { ...bindings, __recent: made, lastCreated: made });
    return;
  }
  if (k === 'b206A-rescue') {
    const ids = [[].concat(bindings[effect.bind] || [])[0], bindings.sacrificedId].filter(id => id && locateCardInGame(game, id)?.zone === 'graveyard');
    if (!ids.length) return;
    run([{ ...effect.later, effects: [{ kind: 'b206A-rescue-back', ids }] }]);
    return;
  }
  if (k === 'b206A-rescue-back') {
    for (const id of effect.ids) {
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'graveyard') continue;
      moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      notes.push(`${nm(h.card)} returns to the battlefield.`);
    }
    return;
  }
  if (k === 'b206A-assimilate') {
    const who = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
    if (!who || who.eliminated) return;
    const lib = who.deck.remainingLibrary, rest = [];
    let found = null;
    while (lib.length && !found) {
      const id = lib[0].instanceId, isCreature = /\bCreature\b/.test(String(definitionFor(game, lib[0])?.typeLine || '').split('—')[0]);
      moveCard(game, id, 'exile', { onEvent: emit });
      if (locateCardInGame(game, id)?.zone !== 'exile') break;
      if (isCreature) found = id; else rest.push(id);
    }
    if (found) {
      moveCard(game, found, 'battlefield', { controllerId, onEvent: emit });
      const h = onField(found);
      if (h) {
        run([{ kind: 'counter', bind: 'foundB206A', counter: '+1/+1', amount: 1 }], { ...bindings, foundB206A: found });
        run([{ kind: 'animate', bind: 'foundB206A', power: null, toughness: null, addTypes: ['Artifact'], subtypes: ['Borg'], replaceSubtypes: true, keywords: [], colors: null, expires: null }], { ...bindings, foundB206A: found });
        notes.push(`${me.displayName} assimilates ${nm(h.card)}.`);
      }
    }
    // the rest go to the bottom in a random order
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    for (const id of rest) moveCard(game, id, 'library', { position: 'bottom', onEvent: emit });
    return;
  }
}
