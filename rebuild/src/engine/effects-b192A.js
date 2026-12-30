// Card rules batch 82 (agent A): the most popular cards still by hand, fifth pass. All code here; other files have only hook lines.
// Every reader matches one card's whole wording (keyed on the card's name), so none can take over another card's line.
// Choices made as the spell or ability resolves are asked by gatherB192A (hooked in ops.js).
import { definitionFor, locateCardInGame, moveCard, copyableDef, preventDamage } from './effects.js';
import { effectivePower, effectiveToughness, cardHasKeyword, lifeFixed } from './combat.js';
import { goadersOf } from './rules.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subLine = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = (c, p) => c.controllerId || p.playerId;
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
/** The permanents a player controls (phased-out ones don't exist). */
const controlled = (game, pid) => fieldOf(game).filter(({ c, p }) => !c.phasedOut && ctrlOf(c, p) === pid).map(x => x.c);
const creaturesOf = (game, pid) => controlled(game, pid).filter(c => isType(definitionFor(game, c), 'Creature'));
/** Players in turn order starting with the active player. */
const apnap = game => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)); return [...all.slice(at), ...all.slice(0, at)]; };
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const player = (opponent = false) => ({ kind: 'player', bind: 'player0', scope: opponent ? 'opponent' : 'player', label: opponent ? 'target opponent' : 'target player' });
const one = (kind, extra = {}, reqs = []) => done([{ kind, ...extra }], reqs);
const ODRIC = ['first strike', 'flying', 'deathtouch', 'double strike', 'haste', 'hexproof', 'indestructible', 'lifelink', 'menace', 'reach', 'skulk', 'trample', 'vigilance'];
/** A compiled sub-reading with no choices of its own, or null. */
const plain = (compileFn, text, sourceName) => { const r = compileFn(text, { sourceName }); return r?.supported && !(r.requirements || []).length && r.effects?.length ? r.effects : null; };

const WHOLE = [
  ['Odric, Lunarch Marshal', /^creatures you control gain first strike until end of turn if a creature you control has first strike\. The same is true for flying, deathtouch, double strike, haste, hexproof, indestructible, lifelink, menace, reach, skulk, trample, and vigilance$/i, () => one('b192A-odric')],
  ['Return of the Wildspeaker', /^Draw cards equal to the greatest power among non-Human creatures you control$/i, () => one('b192A-wildspeaker')],
  ['Vengeful Ancestor', /^it deals 1 damage to its controller$/i, () => one('b192A-goad-ping')],
  ['Past in Flames', /^Each instant and sorcery card in your graveyard gains flashback until end of turn\. The flashback cost is equal to its mana cost$/i, () => one('b192A-past')],
  ['Will of the Jeskai', /^Each instant and sorcery card in your graveyard gains flashback until end of turn(?:\. The flashback cost is equal to its mana cost)?$/i, () => one('b192A-past')],
  ['Run Away Together', /^Choose two target creatures controlled by different players\. Return those creatures to their owners' hands$/i, (compileFn, sn) => {
    const r = compileFn('Return two target creatures controlled by different players to their owners\' hands.', { sourceName: sn });
    return r?.supported ? r : null;
  }],
  ['Mirage Mirror', /^(?:This artifact|SELF|Mirage Mirror) becomes a copy of target artifact, creature, enchantment, or land until end of turn$/i, () => one('b192A-mirror', { bind: 'target0' }, [target('target artifact, creature, enchantment, or land')])],
  ['Pest Infestation', /^Destroy up to X target artifacts and\/or enchantments\. Create twice X 1\/1 black and green Pest creature tokens with "When this token dies, you gain 1 life\."?$/i, (compileFn, sn) => {
    const made = compileFn('Create X 1/1 black and green Pest creature tokens with "When this token dies, you gain 1 life."', { sourceName: sn });
    const tok = made?.supported && made.effects?.length === 1 && made.effects[0].kind === 'create-token' ? made.effects[0] : null;
    if (!tok) return null;
    return done([{ kind: 'destroy-many', bind: 'multi0' }, { ...tok, amount: { kind: 'times', n: 2, of: 'X' } }],
      [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }, { kind: 'multi-target', bind: 'multi0', scope: 'target artifacts and/or enchantments', min: 0, max: 'X', label: 'Choose up to X artifacts and/or enchantments' }]);
  }],
  ['Call the Coppercoats', /^(?:Strive — This spell costs \{1\}\{W\} more to cast for each target beyond the first\. )?Choose any number of target opponents\. Create X 1\/1 white Human Soldier creature tokens, where X is the number of creatures those opponents control$/i, (compileFn, sn) => {
    const made = compileFn('Create X 1/1 white Human Soldier creature tokens.', { sourceName: sn });
    const tok = made?.supported && made.effects?.length === 1 && made.effects[0].kind === 'create-token' ? made.effects[0] : null;
    return tok ? done([{ kind: 'b192A-coppercoats', bind: 'multi0', token: tok }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target opponents', min: 0, max: 99, label: 'Choose any number of target opponents' }]) : null;
  }],
  ['Tree of Perdition', /^Exchange target opponent's life total with (?:this creature|SELF|Tree of Perdition)'s toughness$/i, () => one('b192A-perdition', { playerBind: 'player0' }, [player(true)])],
  ['Tempt with Bunnies', /^(?:Tempting Offer — )?Draw a card and create a 1\/1 white Rabbit creature token\. Then each opponent may draw a card and create a 1\/1 white Rabbit creature token\. For each opponent who does, you draw a card and you create a 1\/1 white Rabbit creature token$/i, (compileFn, sn) => {
    const gift = plain(compileFn, 'Draw a card and create a 1/1 white Rabbit creature token.', sn);
    return gift ? one('b192A-tempt', { gift, askBind: 'tempt192A', title: 'draw a card and create a 1/1 white Rabbit creature token' }) : null;
  }],
  ['Archfiend of Depravity', /^that player chooses up to two creatures they control, then sacrifices the rest$/i, () => one('b192A-archfiend', { pickBind: 'keep192A' })],
  ['Single Combat', /^Each player chooses a creature or planeswalker they control, then sacrifices the rest\. Players can't cast creature or planeswalker spells until the end of your next turn$/i, () => one('b192A-single-combat', { pickBind: 'champion192A' })],
  ['Lethal Scheme', /^(?:Convoke\n)?Destroy target creature or planeswalker\. Each creature that convoked this spell connives$/i, () => done(
    [{ kind: 'destroy', bind: 'target0' }, { kind: 'b192A-convokers-connive' }], [target('target creature or planeswalker')])],
  ["Hunter's Insight", /^Choose target creature you control\. Whenever that creature deals combat damage to a player or planeswalker this turn, draw that many cards$/i, () => one('b192A-insight', { bind: 'target0' }, [target('target creature you control')])],
  // The whole modal ability (the audit reads it as one text; ops.js runs the chosen mode's text through the two readings below).
  ['Aetheric Amplifier', /^Choose one\. Activate only as a sorcery\.\s*\n• Double the number of each kind of counter on target permanent\.\s*\n• Double the number of each kind of counter you have$/i, () => one('note', { text: '' })],
  ['Aetheric Amplifier', /^Double the number of each kind of counter on target permanent$/i, () => one('b192A-double-permanent', { bind: 'target0' }, [target('target permanent')])],
  ['Aetheric Amplifier', /^Double the number of each kind of counter you have$/i, () => one('b192A-double-player')],
  ['Gonti, Lord of Luxury', /^look at the top four cards of target opponent's library, exile one of them face down, then put the rest on the bottom of that library in a random order\. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell$/i, () => one('b192A-gonti', { playerBind: 'player0', pickBind: 'pick192A', n: 4 }, [player(true)])]
];

export function wholeB192A(text, compileFn, sourceName = '') {
  if (!sourceName) return null;
  const s = norm(text);
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(compileFn, sourceName);
  return null;
}

// --- Triggers -------------------------------------------------------------------------------------------------------------------
export const WORDING_B192A = /^Whenever a goaded creature attacks$/i;
/** triggers.js generalMatch: undefined when the wording is not one of these. */
export function triggerMatchB192A(game, t, event) {
  if (!WORDING_B192A.test(t)) return undefined;
  if (event.type !== 'attacks') return false;
  const hit = onField(game, event.sourceId);
  return !!hit && goadersOf(game, hit.card, ctrlOf(hit.card, hit.player)).size > 0;
}

// --- Cast locks -----------------------------------------------------------------------------------------------------------------
/** Single Combat: no creature or planeswalker spells until the end of its caster's next turn (casting.js). */
export function castLockB192A(game, def) {
  if (!(game.castLocksB192A || []).length || !/\b(?:Creature|Planeswalker)\b/.test(head(def))) return null;
  const live = game.castLocksB192A.some(l => {
    const last = Number(playerOf(game, l.playerId)?.lastTurnB189A ?? -1);   // the caster's most recent turn (flow.js)
    const current = game.activePlayerId === l.playerId ? Number(game.turnNumber) : last;
    return !(current > l.since && Number(game.turnNumber) > current);
  });
  return live ? 'Single Combat stops creature and planeswalker spells.' : null;
}

// --- Questions asked as the effect resolves -------------------------------------------------------------------------------------
export function gatherB192A(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b192A-'))) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b192A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    switch (e.kind) {
      case 'b192A-tempt': {
        const picks = {};
        for (const p of apnap(game).filter(q => q.playerId !== you.playerId))
          picks[p.playerId] = choose(`tempt:${p.playerId}`, p, `${p.displayName}: ${e.title}?`, [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }], { private: false }) === 'yes';
        bindings[e.askBind] = picks;
        break;
      }
      case 'b192A-archfiend': {
        const who = playerOf(game, bindings.eventPlayer), rows = who ? creaturesOf(game, who.playerId) : [];
        if (rows.length > 2) bindings[e.pickBind] = [].concat(ask('b192A:archfiend', () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-many', source, title: source, prompt: `${who.displayName}: choose up to two creatures to keep. The rest are sacrificed.`, options: rows.map(opt), min: 0, max: 2 }))).slice(0, 2);
        else bindings[e.pickBind] = rows.map(c => c.instanceId);
        break;
      }
      case 'b192A-single-combat': {
        const keep = [];
        for (const p of apnap(game)) {
          const rows = controlled(game, p.playerId).filter(c => { const d = definitionFor(game, c); return isType(d, 'Creature') || isType(d, 'Planeswalker'); });
          if (!rows.length) continue;
          keep.push(rows.length === 1 ? rows[0].instanceId : choose(`champion:${p.playerId}`, p, `${p.displayName}: choose the creature or planeswalker to keep.`, rows.map(opt), { private: false }));
        }
        bindings[e.pickBind] = keep;
        break;
      }
      case 'b192A-gonti': {
        const them = playerOf(game, bindings[e.playerBind]), rows = (them?.deck?.remainingLibrary || []).slice(0, e.n);
        if (rows.length) bindings[e.pickBind] = rows.length === 1 ? rows[0].instanceId : choose('gonti', you, `Choose a card from the top of ${them.displayName}'s library to exile. You may cast it.`, rows.map(opt));
        break;
      }
      default: break;
    }
  }
}

// --- Effects ----------------------------------------------------------------------------------------------------------------------
export function applyB192A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId), events = { onEvent: emit };
  const sacrifice = c => { const n = nameOf(game, c); moveCard(game, c.instanceId, 'graveyard', { moveReason: 'sacrifice', ...events }); notes.push(`${n} is sacrificed.`); };
  switch (effect.kind) {
    case 'b192A-odric': {
      const mine = creaturesOf(game, controllerId);
      // Which keywords the creatures have is read before any is granted (one effect).
      const has = ODRIC.filter(k => mine.some(c => cardHasKeyword(c, definitionFor(game, c), k, game)));
      if (has.length) run(has.map(keyword => ({ kind: 'grant-keyword-each', scope: 'you', filter: 'creature', keyword, expires: 'cleanup' })));
      else notes.push('No creature you control has any of those keywords.');
      return;
    }
    case 'b192A-wildspeaker': {
      const n = Math.max(0, ...creaturesOf(game, controllerId).filter(c => { const d = definitionFor(game, c); return !/\bHuman\b/.test(subLine(d)) && !(d?.keywords || []).includes('Changeling'); }).map(c => effectivePower(c, definitionFor(game, c), game)), 0);
      if (n > 0) run([{ kind: 'draw', scope: 'you', amount: n }]); else notes.push('No cards are drawn.');
      return;
    }
    case 'b192A-goad-ping': {
      const hit = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
      const them = playerOf(game, hit?.zone === 'battlefield' ? ctrlOf(hit.card, hit.player) : bindings.eventPlayer);
      if (!hit || !them) return;
      const dealt = preventDamage(game, them.playerId, 1, hit.card.instanceId);
      if (!dealt || lifeFixed(game, them)) { notes.push('No damage is dealt.'); return; }
      them.life = Math.max(0, Number(them.life || 0) - dealt);
      emit({ type: 'damage-player', playerId: them.playerId, amount: dealt, sourceId: hit.card.instanceId, controllerId: them.playerId, combat: false });
      notes.push(`${nameOf(game, hit.card)} deals ${dealt} damage to ${them.displayName}.`);
      return;
    }
    case 'b192A-past': {
      let n = 0;
      for (const c of me?.deck?.graveyard || []) {
        const d = definitionFor(game, c);
        if (!/\b(?:Instant|Sorcery)\b/.test(head(d))) continue;
        c.grantedFlashback = { turn: game.turnNumber, playerId: controllerId }; n++;
      }
      notes.push(n ? `${n} instant and sorcery card${n === 1 ? ' gains' : 's gain'} flashback until end of turn.` : 'No instant or sorcery card is in your graveyard.');
      return;
    }
    case 'b192A-mirror': {
      const src = onField(game, bindings.sourceId), t = onField(game, bindings[effect.bind]);
      if (!src || !t || t.card.instanceId === src.card.instanceId) { notes.push('Nothing is copied.'); return; }
      const base = copyableDef(game, t.card);
      if (!base) { notes.push('Nothing is copied.'); return; }
      const card = src.card, before = nameOf(game, card);
      if (card.copyDef && card.copyUntilTurn === undefined) card.b181BPriorCopy = card.copyDef;   // a permanent copy comes back at cleanup
      card.copyDef = { ...base, definitionId: card.definitionId, keywords: [...(base.keywords || [])] };
      card.copyUntilTurn = game.turnNumber;
      notes.push(`${before} becomes a copy of ${base.name} until end of turn.`);
      return;
    }
    case 'b192A-coppercoats': {
      const ids = [].concat(bindings[effect.bind] || []);
      const n = ids.reduce((sum, id) => sum + (playerOf(game, id) && !playerOf(game, id).eliminated ? creaturesOf(game, id).length : 0), 0);
      if (n > 0) run([{ ...effect.token, amount: n }]); else notes.push('No tokens are created.');
      return;
    }
    case 'b192A-perdition': {
      const src = onField(game, bindings.sourceId), them = playerOf(game, bindings[effect.playerBind]);
      if (!src || !them || them.eliminated) { notes.push('Nothing is exchanged.'); return; }
      const life = Number(them.life || 0), tough = effectiveToughness(src.card, definitionFor(game, src.card), game);
      if (life === tough) { notes.push('The two numbers are already equal.'); return; }
      run([{ kind: 'life', scope: 'you', amount: Math.abs(tough - life), deltaSign: tough > life ? 1 : -1, bind: effect.playerBind }]);
      if (Number(them.life || 0) === life) { notes.push("The life total can't change, so nothing is exchanged."); return; }
      // Its base toughness becomes the old life total; counters and pumps still apply on top.
      src.card.temporaryEffects = [...(src.card.temporaryEffects || []), { kind: 'animate', power: null, toughness: life, addTypes: [], subtypes: [], keywords: [], colors: null, expires: null }];
      notes.push(`${them.displayName}'s life total and toughness ${tough} are exchanged: base toughness ${life}.`);
      return;
    }
    case 'b192A-tempt': {
      const yes = apnap(game).filter(p => bindings[effect.askBind]?.[p.playerId]);
      run(effect.gift);
      for (const p of yes) run(effect.gift, p.playerId);
      for (let i = 0; i < yes.length; i++) run(effect.gift);
      return;
    }
    case 'b192A-archfiend': {
      const who = playerOf(game, bindings.eventPlayer);
      if (!who) return;
      const keep = [].concat(bindings[effect.pickBind] || []);
      for (const c of creaturesOf(game, who.playerId).filter(x => !keep.includes(x.instanceId))) sacrifice(c);
      return;
    }
    case 'b192A-single-combat': {
      const keep = [].concat(bindings[effect.pickBind] || []);
      // Everything not chosen is sacrificed at the same time.
      const out = fieldOf(game).filter(({ c }) => { const d = definitionFor(game, c); return !c.phasedOut && (isType(d, 'Creature') || isType(d, 'Planeswalker')) && !keep.includes(c.instanceId); }).map(x => x.c);
      for (const c of out) sacrifice(c);
      game.castLocksB192A = [...(game.castLocksB192A || []), { playerId: controllerId, since: Number(game.turnNumber || 0) }];
      notes.push("Players can't cast creature or planeswalker spells until the end of your next turn.");
      return;
    }
    case 'b192A-convokers-connive': {
      for (const id of bindings.convokedB181B || []) {
        const hit = locateCardInGame(game, id); if (!hit) continue;
        const who = onField(game, id) ? ctrlOf(hit.card, hit.player) : controllerId;
        // ops.js runConnive draws, asks the discard and gives the counter, one creature at a time.
        (game.pendingConnives = game.pendingConnives || []).push({ playerId: who, creatureId: id, controllerId: who, amount: 1, drawFirst: true });
        notes.push(`${nameOf(game, hit.card)} connives.`);
      }
      return;
    }
    case 'b192A-insight': {
      const hit = onField(game, bindings[effect.bind]);
      if (!hit) { notes.push('No creature to watch.'); return; }
      const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId)?.card : null;
      const id = hit.card.instanceId;
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId,
        when: { event: 'combat-damage-player', afterTurn: Number(game.turnNumber || 0) - 1, b128C: { ev: 'combat-damage-player', repeat: true, self: true, selfId: id, pw: true, anyController: true, untilTurn: Number(game.turnNumber || 0) } },
        effects: [{ kind: 'draw', scope: 'you', amount: { kind: 'binding', bind: 'eventAmount' } }], sourceId: bindings.sourceId, sourceDefinitionId: src?.definitionId, sourceName: "Hunter's Insight" }];
      notes.push(`Hunter's Insight watches ${nameOf(game, hit.card)} until end of turn.`);
      return;
    }
    case 'b192A-double-permanent': {
      const hit = onField(game, bindings[effect.bind]); if (!hit) return;
      const kinds = Object.entries(hit.card.counters || {}).filter(([, v]) => Number(v) > 0);
      for (const [k, v] of kinds) run([{ kind: 'counter', bind: effect.bind, counter: k, amount: Number(v) }]);
      if (!kinds.length) notes.push('There are no counters to double.');
      return;
    }
    case 'b192A-double-player': {
      if (!me) return;
      let n = 0;
      if (Number(me.poison || 0) > 0) { me.poison = Number(me.poison) * 2; n++; }
      for (const [k, v] of Object.entries(me.counters || {})) if (typeof v === 'number' && v > 0) { me.counters[k] = v * 2; n++; }
      notes.push(n ? 'Each kind of counter you have is doubled.' : 'You have no counters.');
      return;
    }
    case 'b192A-gonti': {
      const them = playerOf(game, bindings[effect.playerBind]), lib = them?.deck?.remainingLibrary;
      if (!lib?.length) { notes.push('The library is empty.'); return; }
      const top = lib.slice(0, effect.n), chosen = top.find(c => c.instanceId === bindings[effect.pickBind]) || top[0];
      const rest = top.filter(c => c !== chosen);
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      for (const c of rest) lib.splice(lib.indexOf(c), 1);
      lib.push(...rest);
      moveCard(game, chosen.instanceId, 'exile', events);
      bindings.lastMoved = chosen.instanceId;
      run([{ kind: 'b114-permit', until: 'forever', castOnly: true, free: false, anyMana: true, one: true }]);
      return;
    }
    default:
  }
}
