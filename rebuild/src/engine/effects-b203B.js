// Phase 14 batch 93, agent B (card rules long tail). Whole-text readers, hooked from effects.js:
//  - emblems: Elspeth, Knight-Errant (indestructible), Wrenn and Six (retrace)
//  - Lord Skitter's Blessing (Wicked Role), Fire Nation Turret, Stoic Rebuttal, Itzquinth, Sarkhan (Dragon Ascendant)
//  - Nissa of Shadowed Boughs -5, Majestic Genesis, Pir's Whim (asked as they resolve: gatherB203B)
//  - Iron Man (Titan of Innovation), Solstice Revelations (asked after the first part: runSpecialB203B)
//  - Soul Partition, Hot Pursuit
// A wording that is not read exactly returns null and stays by hand.
import { definitionFor, locateCardInGame, moveCard, applyEffects } from './effects.js';
import { shuffleLibrary } from './deck.js';
import { goadersOf } from './rules.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '') || /(?:^|\n)Changeling\b/.test(d?.oracleText || '');
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const isPermanentCard = d => !/\b(?:Instant|Sorcery)\b/.test(head(d));
const controllerOf = (c, p) => c.controllerId || p.playerId;
const fieldOf = (game, id) => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => controllerOf(c, p) === id && !c.phasedOut));
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });

export const EMBLEM_INDESTRUCTIBLE_B203B = 'Artifacts, creatures, enchantments, and lands you control have indestructible.';
export const EMBLEM_RETRACE_B203B = 'Instant and sorcery cards in your graveyard have retrace.';
const EMBLEMS = [EMBLEM_INDESTRUCTIBLE_B203B, EMBLEM_RETRACE_B203B];
const emblemsOf = (game, id) => playerOf(game, id)?.emblems || [];

/** effects.js isIndestructible: Elspeth, Knight-Errant's emblem. */
export function emblemIndestructibleB203B(game, card, def) {
  if (!game || !card || !/\b(?:Artifact|Creature|Enchantment|Land)\b/.test(head(def))) return false;
  const who = living(game).find(p => (p.deck?.battlefield || []).some(c => c.instanceId === card.instanceId));
  if (!who) return false;
  return emblemsOf(game, card.controllerId || who.playerId).some(e => e.text === EMBLEM_INDESTRUCTIBLE_B203B);
}
/** casting.js: Wrenn and Six's emblem gives instant and sorcery cards in your graveyard retrace. */
export function emblemRetraceB203B(game, player, def) {
  return !!def && /\b(?:Instant|Sorcery)\b/.test(head(def)) && emblemsOf(game, player?.playerId).some(e => e.text === EMBLEM_RETRACE_B203B);
}

const METALCRAFT = /^Metalcraft \u2014 This spell costs \{(\d+)\} less to cast if you control three or more artifacts\.\s*\n/;
/** casting.js costChanges: "Metalcraft — This spell costs {1} less to cast if you control three or more artifacts." (Stoic Rebuttal) */
export function costLessB203B(game, player, def) {
  const m = String(def?.oracleText || '').match(METALCRAFT);
  return m && fieldOf(game, player.playerId).filter(c => isType(definitionFor(game, c), 'Artifact')).length >= 3 ? Number(m[1]) : 0;
}
/** casting.js costChanges: Soul Partition's extra {2} for an opponent of the caster. */
export const costMoreB203B = card => (card?.zone === 'exile' && card.playPermission?.extraB203B) || 0;

/** Whole-text readers. Returns a compile result or null. */
export function wholeB203B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!s || !compileFn) return null;
  const c = t => compileFn(t, { sourceName });
  const is = n => String(sourceName || '') === n;
  let m, r;

  if ((m = s.match(/^you get an emblem with "([^"]+?)\.?"$/i))) {
    const e = EMBLEMS.find(x => x.toLowerCase() === `${m[1]}.`.toLowerCase());
    return e ? done([{ kind: 'emblem', text: e }]) : null;
  }
  if (/^create a Wicked Role token attached to target creature you control$/i.test(s))
    return done([{ kind: 'b116B-role', role: 'wicked', hostBind: 'target0' }], [target('target creature you control')]);
  if (/^up to one target creature gets \+2\/\+0 and gains firebending 2 until end of turn$/i.test(s)) {
    r = c('Up to one target creature gets +2/+0 and gains haste until end of turn.');
    if (!ok(r) || r.effects.length !== 2 || r.effects[1].kind !== 'grant-keyword') return null;
    return done([r.effects[0], { ...r.effects[1], keyword: 'firebending 2' }], r.requirements);
  }
  if (METALCRAFT.test(String(text))) {
    const rest = String(text).replace(METALCRAFT, '').trim();
    r = c(rest);
    return ok(r) ? r : null;
  }
  if (is('Itzquinth, Firstborn of Gishath') && /^you may pay \{2\}\. (?:When|If) you do, target Dinosaur you control deals damage equal to its power to another target creature$/i.test(s)) {
    r = c('Target creature you control deals damage equal to its power to another target creature.');
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 2) return null;
    return done([{ kind: 'may-pay', cost: '{2}', lifeCost: 0, skip: 1 }, r.effects[0]],
      [{ ...r.requirements[0], scope: 'target Dinosaur creature you control', label: 'Dinosaur you control', notSource: false }, r.requirements[1]]);
  }
  if (is('Sarkhan, Dragon Ascendant')) {
    if (/^you may behold a Dragon\. If you do, create a Treasure token$/i.test(s)) {
      r = c('Create a Treasure token.');
      return ok(r) ? done([{ kind: 'condition', test: 'chosen', bind: 'mayB203B', skip: 1 + r.effects.length }, { kind: 'b203B-behold', skip: r.effects.length }, ...r.effects],
        [{ kind: 'yes-no', bind: 'mayB203B', label: 'behold a Dragon?' }]) : null;
    }
    if (/^put a \+1\/\+1 counter on Sarkhan\. Until end of turn, Sarkhan becomes a Dragon in addition to his other types and gains flying$/i.test(s)) {
      r = c('Put a +1/+1 counter on this creature. Until end of turn, this creature becomes a Dragon in addition to its other types and gains flying.');
      return ok(r) ? r : null;
    }
  }
  if (/^you may put a creature card with mana value less than or equal to the number of lands you control onto the battlefield from your hand or graveyard with two \+1\/\+1 counters on it$/i.test(s))
    return done([{ kind: 'b203B-nissa', bind: 'nissaB203B' }]);
  if (/^reveal the top X cards of your library, where X is the greatest mana value of a commander you own on the battlefield or in the command zone\. You may put any number of permanent cards from among them onto the battlefield\. Put the rest on the bottom of your library in a random order$/i.test(s))
    return done([{ kind: 'b203B-genesis', bind: 'genesisB203B' }]);
  if (/^for each player, choose friend or foe\. Each friend searches their library for a land card, puts it onto the battlefield tapped, then shuffles\. Each foe sacrifices an artifact or enchantment of their choice$/i.test(s))
    return done([{ kind: 'b203B-whim', bind: 'whimB203B' }]);
  if (/^create a Treasure token, then you may sacrifice a noncreature artifact\. If you do, search your library for an artifact card with mana value equal to 1 plus the sacrificed artifact's mana value, put it onto the battlefield tapped, then shuffle$/i.test(s)) {
    r = c('Create a Treasure token.');
    return ok(r) ? done([...r.effects, { kind: 'b203B-special', special: 'b203B-iron' }]) : null;
  }
  if (/^Exile cards from the top of your library until you exile a nonland card\. You may cast that card without paying its mana cost if the spell's mana value is less than the number of Mountains you control\. If you don't cast that card this way, put it into your hand$/i.test(s))
    return done([{ kind: 'b203B-special', special: 'b203B-solstice' }]);
  if (/^exile target nonland permanent\. For as long as that card remains exiled, its owner may play it\. A spell cast by an opponent this way costs \{2\} more to cast$/i.test(s))
    return done([{ kind: 'b203B-partition', bind: 'target0' }], [target('target nonland permanent')]);
  if (/^suspect target creature an opponent controls\. As long as this enchantment remains on the battlefield, that creature is also goaded$/i.test(s))
    return done([{ kind: 'suspect', bind: 'target0' }, { kind: 'b203B-goad-while', bind: 'target0' }], [target('target creature an opponent controls')]);
  if (/^if two or more players have lost the game, gain control of all goaded and\/or suspected creatures until end of turn\. Untap them\. They gain haste until end of turn$/i.test(s))
    return done([{ kind: 'b203B-take-goaded' }]);
  return null;
}

/** rules.js goadersOf: "As long as this enchantment remains on the battlefield, that creature is also goaded." */
export function goadersB203B(game, card) {
  const g = card?.goadB203B;
  if (!g) return [];
  return (game?.players || []).some(p => (p.deck?.battlefield || []).some(x => x.instanceId === g.sourceId && !x.phasedOut)) ? [g.by] : [];
}

/** ops.js: choices made as the spell or ability resolves. */
export function gatherB203B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b203B-'))) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const base = who => ({ playerId: who.playerId, cancellable: false, private: true, source, title: source });
    const one = (key, who, prompt, options, extra = {}) => ask(`b203B:${key}`, () => ({ ...base(who), kind: 'choose-one', prompt, options, ...extra }));
    if (e.kind === 'b203B-nissa') {
      const lands = fieldOf(game, you.playerId).filter(c => isType(definitionFor(game, c), 'Land')).length;
      const rows = [...(you.deck.hand || []), ...(you.deck.graveyard || [])].filter(c => { const d = definitionFor(game, c); return isType(d, 'Creature') && mv(d) <= lands; });
      if (rows.length) bindings[e.bind] = one('nissa', you, 'You may put a creature card from your hand or graveyard onto the battlefield.', rows.map(c => ({ ...opt(c), sub: `${c.zone} \u2014 ${definitionFor(game, c)?.typeLine || ''}` })), { allowNone: true, noneLabel: 'None' });
    } else if (e.kind === 'b203B-genesis') {
      const ids = new Set((you.commanders || []).map(x => x.cardId));
      const cmd = [...living(game).flatMap(p => p.deck.battlefield || []), ...(you.deck.commandZone || [])].filter(c => c.ownerId === you.playerId && ids.has(c.realDefinitionId || c.definitionId));
      const x = Math.max(0, ...cmd.map(c => mv(definitionFor(game, c))));
      const lib = you.deck.remainingLibrary || [];
      // A real deck: the player reveals the cards at the table and picks them from the whole library.
      const seen = game.rulesConfig?.physicalDraw ? lib : lib.slice(0, x);
      const rows = seen.filter(c => isPermanentCard(definitionFor(game, c)));
      bindings[e.bind] = { x, seen: game.rulesConfig?.physicalDraw ? [] : seen.map(c => c.instanceId), chosen: [] };
      if (x && rows.length) bindings[e.bind].chosen = [].concat(ask('b203B:genesis', () => ({ ...base(you), kind: 'choose-many', searchable: true,
        prompt: `X is ${x}. Revealed: ${game.rulesConfig?.physicalDraw ? 'the top ' + x + ' cards of your real deck' : seen.map(c => nameOf(game, c)).join(', ')}. Put any number of permanent cards onto the battlefield.`,
        options: rows.map(opt), min: 0, max: Math.min(x, rows.length) })) || []);
    } else if (e.kind === 'b203B-whim') {
      const plan = [];
      for (const q of living(game)) plan.push({ playerId: q.playerId, side: one(`side:${q.playerId}`, you, `Friend or foe: ${q.playerId === you.playerId ? 'you' : q.displayName}?`, [{ id: 'friend', label: 'Friend' }, { id: 'foe', label: 'Foe' }]) || (q.playerId === you.playerId ? 'friend' : 'foe') });
      for (const row of plan) {
        const who = playerOf(game, row.playerId);
        if (row.side === 'friend') {
          const lands = (who.deck.remainingLibrary || []).filter(c => isType(definitionFor(game, c), 'Land'));
          const byName = [...new Map(lands.map(c => [c.definitionId, c])).values()];
          if (byName.length) row.land = one(`land:${row.playerId}`, who, 'Search your library for a land card. It enters tapped.', byName.map(opt), { searchable: true, allowNone: true, noneLabel: 'None' });
        } else {
          const rows = fieldOf(game, row.playerId).filter(c => /\b(?:Artifact|Enchantment)\b/.test(head(definitionFor(game, c))));
          row.sacrifice = rows.length > 1 ? one(`sac:${row.playerId}`, who, 'Sacrifice an artifact or enchantment.', rows.map(opt), { private: false }) : rows[0]?.instanceId || null;
        }
      }
      bindings[e.bind] = plan;
    }
  }
}

export function applyB203B(game, controllerId, effect, bindings, notes, run, emit) {
  const you = playerOf(game, controllerId);
  const onField = id => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
  switch (effect.kind) {
    case 'b203B-special':
      emit({ type: 'special-request', special: effect.special, playerId: controllerId, controllerId, sourceId: bindings.sourceId });
      return;
    case 'b203B-behold': {
      const dragon = c => hasSub(definitionFor(game, c), 'Dragon');
      const found = fieldOf(game, controllerId).find(dragon) || (you.deck.hand || []).find(dragon);
      if (!found) { notes.push('No Dragon to behold.'); bindings.skipEffects = Number(effect.skip || 0); return; }
      notes.push(`${you.displayName} beholds ${nameOf(game, found)}.`);
      return;
    }
    case 'b203B-nissa': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      const h = id && locateCardInGame(game, id);
      if (!h || !['hand', 'graveyard'].includes(h.zone)) { notes.push('No creature card was put onto the battlefield.'); return; }
      moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      if (!onField(id)) return;
      bindings.b203Bput = id;
      run([{ kind: 'counter', bind: 'b203Bput', counter: '+1/+1', amount: 2 }]);
      return;
    }
    case 'b203B-genesis': {
      const plan = bindings[effect.bind] || { seen: [], chosen: [] };
      const inLib = id => (you.deck.remainingLibrary || []).some(c => c.instanceId === id);
      for (const id of plan.chosen.filter(inLib)) { notes.push(`${nameOf(game, locateCardInGame(game, id).card)} is put onto the battlefield.`); moveCard(game, id, 'battlefield', { controllerId, onEvent: emit }); }
      const rest = plan.seen.filter(inLib);
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      const lib = you.deck.remainingLibrary;
      for (const id of rest) { const i = lib.findIndex(c => c.instanceId === id); if (i >= 0) lib.push(...lib.splice(i, 1)); }
      if (rest.length) notes.push(`${rest.length} card${rest.length === 1 ? '' : 's'} put on the bottom in a random order.`);
      return;
    }
    case 'b203B-whim': {
      const plan = bindings[effect.bind] || [];
      for (const row of plan.filter(x => x.side === 'friend')) {
        const who = playerOf(game, row.playerId);
        if (row.land && (who.deck.remainingLibrary || []).some(c => c.instanceId === row.land)) {
          notes.push(`${who.displayName} puts ${nameOf(game, locateCardInGame(game, row.land).card)} onto the battlefield tapped.`);
          moveCard(game, row.land, 'battlefield', { controllerId: who.playerId, tapped: true, onEvent: emit });
        }
        shuffleLibrary(who.deck);
      }
      const gone = plan.filter(x => x.side === 'foe' && x.sacrifice).map(x => x.sacrifice);
      if (gone.length) { bindings.b203Bsac = gone; run([{ kind: 'sacrifice-chosen', bind: 'b203Bsac' }]); }
      return;
    }
    case 'b203B-partition': {
      const h = onField(bindings[effect.bind]);
      if (!h) { notes.push('The permanent is no longer on the battlefield.'); return; }
      const id = h.card.instanceId, name = nameOf(game, h.card);
      moveCard(game, id, 'exile', { onEvent: emit });
      const now = locateCardInGame(game, id);
      if (now?.zone !== 'exile') return;
      const owner = now.card.ownerId;
      now.card.playPermission = { playerId: owner, until: 'forever', grantedTurn: game.turnNumber, castOnly: false, free: false, ...(owner !== controllerId ? { extraB203B: 2 } : {}) };
      notes.push(`${name} is exiled; its owner may play it${owner !== controllerId ? ', paying {2} more to cast it' : ''}.`);
      return;
    }
    case 'b203B-goad-while': {
      const h = onField(bindings[effect.bind]);
      if (h && onField(bindings.sourceId)) h.card.goadB203B = { by: controllerId, sourceId: bindings.sourceId };
      return;
    }
    case 'b203B-take-goaded': {
      if ((game.players || []).filter(p => p.eliminated).length < 2) { notes.push('Fewer than two players have lost the game.'); return; }
      const all = living(game).flatMap(p => p.deck.battlefield || []).filter(c => isType(definitionFor(game, c), 'Creature') && !c.phasedOut && (c.suspected || goadersOf(game, c, c.controllerId).size > 0));
      for (const c of all) { bindings.b203Btake = c.instanceId; run([{ kind: 'gain-control', bind: 'b203Btake', untilEndOfTurn: true, untap: true, haste: true }]); }
      if (!all.length) notes.push('No creature is goaded or suspected.');
      return;
    }
  }
}

/** ops.js runSpecial: Iron Man (after the Treasure exists) and Solstice Revelations. Returns what to do once every choice is made. */
export function runSpecialB203B(game, top, player, ask, base, { revealUntil, log }) {
  const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
  if (top.special === 'b203B-iron') {
    const mine = fieldOf(game, player.playerId).filter(c => { const d = definitionFor(game, c); return isType(d, 'Artifact') && !isType(d, 'Creature'); });
    const sac = mine.length ? ask('b203B:sac', () => ({ ...base, kind: 'choose-one', title: top.name, prompt: 'You may sacrifice a noncreature artifact.', options: mine.map(opt), allowNone: true, noneLabel: 'None' })) : null;
    if (!mine.some(c => c.instanceId === sac)) return () => {};
    const want = mv(definitionFor(game, mine.find(c => c.instanceId === sac))) + 1;
    const rows = (player.deck.remainingLibrary || []).filter(c => { const d = definitionFor(game, c); return isType(d, 'Artifact') && mv(d) === want; });
    const byName = [...new Map(rows.map(c => [c.definitionId, c])).values()];
    const found = byName.length ? ask('b203B:find', () => ({ ...base, kind: 'choose-one', private: true, searchable: true, title: top.name, prompt: `Search your library for an artifact card with mana value ${want}.`, options: byName.map(opt), allowNone: true, noneLabel: 'None' })) : null;
    return () => {
      applyEffects(game, player.playerId, [{ kind: 'sacrifice-chosen', bind: 'b203Bsac' }], { b203Bsac: [sac] });
      if (rows.some(c => c.instanceId === found)) moveCard(game, found, 'battlefield', { controllerId: player.playerId, tapped: true });
      shuffleLibrary(player.deck);
      log(game, `${player.displayName} searches their library and shuffles.`);
    };
  }
  if (top.special === 'b203B-solstice') {
    const { hit, revealed } = revealUntil(game, player, ask, d => d && !isType(d, 'Land'), 'b203B-solstice', `${top.name}`);
    if (!hit) return () => { for (const c of revealed) moveCard(game, c.instanceId, 'exile'); log(game, `${player.displayName} exiles no nonland card.`); };
    const d = definitionFor(game, hit);
    const mountains = fieldOf(game, player.playerId).filter(c => hasSub(definitionFor(game, c), 'Mountain')).length;
    const choice = mv(d) < mountains ? ask('b203B:cast', () => ({ ...base, kind: 'choose-one', title: `${top.name} \u2014 ${d.name}`, definitionId: hit.definitionId, prompt: `Cast ${d.name} without paying its mana cost?`, options: [{ id: 'cast', label: `Cast ${d.name} free` }, { id: 'no', label: 'Put it into your hand' }] })) : 'no';
    return () => {
      for (const c of revealed) moveCard(game, c.instanceId, 'exile');
      moveCard(game, hit.instanceId, choice === 'cast' ? 'exile' : 'hand');
      if (choice === 'cast') game.flow.freeCast = { playerId: player.playerId, instanceId: hit.instanceId };
      log(game, `${player.displayName} exiles until ${d.name}${choice === 'cast' ? ' and casts it' : ' and puts it into their hand'}.`);
    };
  }
  return null;
}
