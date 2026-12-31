// Phase 15 (batch 5), agent C: trigger conditions the game parsed but never fired ("Whenever one or more Dragons you control attack",
// "Whenever a player attacks you", "Whenever a creature with a -1/-1 counter on it dies", "At the beginning of each of your main phases" ...).
// triggers.js calls b115cTriggerMatch(game, row, text, event, H) before its older readers: true / false when the wording is
// understood for this event, undefined to let the older readers decide.  Events that did not exist are emitted from flow.js / ops.js.
import { parseSubject, subjectMatches, refersToSelf, findAnyCard } from './trigger-subject.js';
import { cardHasKeyword } from './combat.js';

const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = w => NUM[String(w || '').toLowerCase()] ?? (Number(w) || 0);
const defOf = (game, card) => game.cardDefinitions?.[card?.definitionId] || null;
const allCards = game => (game.players || []).flatMap(p => p.deck?.battlefield || []);
const isCreature = def => /\bCreature\b/i.test(def?.typeLine || '');

/** The attackers of a declaration as [{ id, defenderId, targetId }], from the event's own list (or its attacker ids). */
function attackRows(event) {
  const byId = new Map((event.attacks || []).map(a => [a.id, a]));
  return (event.attackers || []).map(id => ({ id, defenderId: byId.get(id)?.defenderId ?? (event.defenders || [])[0] ?? null, targetId: byId.get(id)?.targetId ?? null }));
}

/**
 * A subject phrase with the extras trigger-subject.js does not read: "without flying", "with a -1/-1 counter on it", "that entered this
 * turn", "that's enchanted or equipped", "with power equal to its toughness", "with a magnet counter on it".
 * counters: the counters the card had (a dying creature: its last-known counters).
 */
export function subjectFits(game, row, phrase, card, def, controllerId, counters = null) {
  let p = String(phrase || '').trim().replace(/,\s*or\s+/g, ' or '), m;   // "an Insect, Leech, Slug, or Worm you control"
  const tests = [];
  if (/\bface-down /i.test(p)) { tests.push(() => !!card.faceDownKind || card.definitionId === 'face-down-2-2'); p = p.replace(/\bface-down /i, ''); }
  if ((m = p.match(/\bsaddled /i))) { tests.push(() => card.saddledTurn === game.turnNumber); p = p.replace(/\bsaddled /i, ''); }
  if ((m = p.match(/\s+with (toxic|infect)$/i))) { const k = m[1]; tests.push(() => cardHasKeyword(card, def, k[0].toUpperCase() + k.slice(1), game)); p = p.slice(0, m.index); }
  while (true) {
    if ((m = p.match(/\s+without (flying|reach|haste|trample|deathtouch|vigilance|menace)$/i))) { const k = m[1]; tests.push(() => !cardHasKeyword(card, def, k[0].toUpperCase() + k.slice(1), game)); p = p.slice(0, m.index); continue; }
    if ((m = p.match(/\s+with (?:a|an|one or more) (\S+ )?counters? on (?:it|them)$/i))) { const k = (m[1] || '').trim().toLowerCase(); tests.push(() => Object.entries(counters || card.counters || {}).some(([n, v]) => Number(v) > 0 && (!k || n.toLowerCase() === k))); p = p.slice(0, m.index); continue; }
    if ((m = p.match(/\s+that entered (?:the battlefield )?this turn$/i))) { tests.push(() => card.enteredTurn === game.turnNumber); p = p.slice(0, m.index); continue; }
    if ((m = p.match(/\s+that'?s (enchanted or equipped|enchanted|equipped)$/i))) { const w = m[1].toLowerCase(); tests.push(() => allCards(game).some(a => a.attachedTo === card.instanceId && (w === 'enchanted or equipped' ? /\b(?:Aura|Equipment)\b/.test(defOf(game, a)?.typeLine || '') : w === 'enchanted' ? /\bAura\b/.test(defOf(game, a)?.typeLine || '') : /\bEquipment\b/.test(defOf(game, a)?.typeLine || '')))); p = p.slice(0, m.index); continue; }
    if ((m = p.match(/\s+with power equal to its toughness$/i))) { tests.push(() => Number(def?.power) === Number(def?.toughness) && Number.isFinite(Number(def?.power))); p = p.slice(0, m.index); continue; }
    break;
  }
  const subject = parseSubject(p, row.definition);
  if (!subject || subject.types.some(x => x.startsWith('player:'))) return undefined;
  return subjectMatches(game, row, subject, card, def, controllerId) && tests.every(f => f());
}

/** Subject test for one attacking creature id (the creature's current controller is the attacker). */
function attackerFits(game, row, phrase, id, who) {
  const hit = findAnyCard(game, id);
  if (!hit) return false;
  return subjectFits(game, row, phrase, hit.card, defOf(game, hit.card), hit.card.controllerId || who);
}

const COUNT_RX = '(?:(one|a|two|three|four|five|six) or more|exactly (one|two|three|four|five|six))';

export function b115cTriggerMatch(game, row, t, event, H) {
  let m;
  const me = row.player.playerId, selfId = row.card.instanceId;

  // ── attack declarations ────────────────────────────────────────────────────────────────────────────────────────
  if (event.type === 'attackers-declared' || event.type === 'attacked-player' || event.type === 'attacks' || (event.type === 'blocks' && / or block$/i.test(t))) {
    // "Whenever Raph & Mikey attack" / "… attack or block": the card's own (plural) name.
    if ((m = t.match(/^Whenever (.+?) attack(?: or block)?$/i)) && !/\b(?:one|two|three|four|five) or more\b|^(?:a|an) /i.test(m[1]) && refersToSelf(m[1], row.definition) && !/ and at least | and /i.test(m[1]) && !/^(?:you|an opponent|a player|players)$/i.test(m[1]))
      return (event.type === 'attacks' && event.sourceId === selfId) || (/ or block$/i.test(t) && event.type === 'blocks' && event.blockerId === selfId);
    if ((m = t.match(/^Whenever (.+?) and at least one other (.+?) attack$/i))) {
      if (event.type !== 'attackers-declared' || event.controllerId !== me) return false;
      const ids = event.attackers || [];
      const first = m[1].replace(/^(?:equipped|enchanted) creature$/i, () => row.card.attachedTo || '');
      const firstOk = /^(?:this|equipped|enchanted) /i.test(m[1]) && !refersToSelf(m[1], row.definition) ? ids.includes(row.card.attachedTo) : ids.includes(selfId) && refersToSelf(m[1], row.definition);
      if (!firstOk) return false;
      const phrase = /^creature$/i.test(m[2]) ? 'another creature' : `another ${m[2]}`;
      const others = ids.filter(id => id !== (refersToSelf(m[1], row.definition) ? selfId : row.card.attachedTo));
      return others.some(id => attackerFits(game, row, `${m[2]} you control`, id, me));
    }
    if ((m = t.match(/^Whenever all (.+? you control) attack$/i))) {
      if (event.type !== 'attackers-declared' || event.controllerId !== me) return false;
      const mine = (row.player.deck?.battlefield || []).filter(c => attackerFits(game, row, m[1], c.instanceId, me));   // every one of them, attacking or not
      return mine.length > 0 && mine.every(c => (event.attackers || []).includes(c.instanceId));
    }
    if (/^Whenever this creature and another creature attack different players$/i.test(t)) {
      if (event.type !== 'attackers-declared' || event.controllerId !== me) return false;
      const rows = attackRows(event), mineRow = rows.find(a => a.id === selfId);
      return !!mineRow && rows.some(a => a.id !== selfId && a.defenderId !== mineRow.defenderId);
    }
    // "Whenever one or more Dragons you control attack" (once per declaration).
    if ((m = t.match(/^Whenever one or more (.+? you control(?: with [^,]+?)?) attack$/i))) {
      if (event.type !== 'attackers-declared' || event.controllerId !== me) return false;
      const rows = attackRows(event), ok = rows.filter(a => attackerFits(game, row, m[1], a.id, me));
      return ok.length ? ok.length > 0 : (parseSubject(m[1], row.definition) ? false : undefined);
    }
    // "Whenever one or more Dragons you control attack a player / an opponent / one or more players …" (once for each player attacked).
    if ((m = t.match(new RegExp(`^Whenever ${COUNT_RX} (.+? you control(?: with [^,]+?)?) attack (a player|an opponent|one or more players|one or more opponents|one of your opponents|you)$`, 'i')))) {
      if (event.type !== 'attacked-player' || event.controllerId !== me) return false;
      const need = num(m[1] || m[2]) || 1, def = event.defenderId;
      if (/opponent/i.test(m[4]) && def === me) return false;
      if (/^you$/i.test(m[4]) && def !== me) return false;
      const ids = (event.directAttackers || []);
      const n = ids.filter(id => attackerFits(game, row, m[3], id, me)).length;
      return m[2] ? n === need : n >= need;
    }
    // "Whenever two or more creatures your opponents control attack" (Flummoxed Cyclops)
    if ((m = t.match(new RegExp(`^Whenever ${COUNT_RX} (.+? (?:your opponents|an opponent) controls?) attack$`, 'i')))) {
      if (event.type !== 'attackers-declared' || event.controllerId === me) return false;
      const need = num(m[1] || m[2]) || 1, n = attackRows(event).filter(a => attackerFits(game, row, m[3].replace(/your opponents control/i, 'an opponent controls'), a.id, event.controllerId)).length;
      return n >= need;
    }
    // "Whenever a player attacks" / "Whenever an opponent attacks" [with five or more creatures] (once for each declaration)
    if ((m = t.match(/^Whenever (a player|an opponent) attacks(?: with (?:(one|two|three|four|five|six|seven) or more|exactly (one|two|three|four|five|six|seven)) creatures)?$/i))) {
      if (event.type !== 'attackers-declared') return false;
      if (/^an opponent$/i.test(m[1]) && event.controllerId === me) return false;
      const n = (event.attackers || []).length;
      return m[3] ? n === num(m[3]) : n >= (num(m[2]) || 1);
    }
    if ((m = t.match(/^(?:When|Whenever) you attack with (?:(two|three|four|five|six) or more|exactly (two|three|four|five|six)) creatures$/i))) {
      if (event.type !== 'attackers-declared' || event.controllerId !== me) return false;
      const n = (event.attackers || []).length;
      return m[2] ? n === num(m[2]) : n >= num(m[1]);
    }
    // "Whenever a player attacks you / one of your opponents / enchanted player (with one or more creatures)": once for each player attacked.
    if ((m = t.match(/^Whenever (a player|an opponent|another player) attacks (you|one of your opponents|one or more of your opponents|another one of your opponents|enchanted player)(?: with (one or more|two or more|three or more) creatures)?$/i))) {
      if (m[3] && /^you$/i.test(m[2])) return undefined;   // "attacks you with two or more creatures": the older reader, on the whole declaration
      if (event.type !== 'attacked-player') return false;
      const att = event.controllerId, def = event.defenderId, to = m[2].toLowerCase();
      if (/^an opponent$/i.test(m[1]) && att === me) return false;
      if (/^another player$/i.test(m[1]) && att === me) return false;
      if (to === 'you') return def === me && (event.directAttackers || []).length >= (num(m[3]) || 1);
      if (to === 'enchanted player') return def === row.card.attachedTo && (event.directAttackers || []).length >= (num(m[3]) || 1);
      if (def === me) return false;
      if (/^another one of/.test(to) && def === att) return false;
      return (event.directAttackers || []).length >= (num(m[3]) || 1);
    }
    if ((m = t.match(/^Whenever one or more creatures attack (one of your opponents|enchanted player)$/i)) || (m = t.match(/^Whenever (?:one or more )?creatures attack one of your opponents or a planeswalker they control$/i))) {
      if (event.type !== 'attacked-player') return false;
      return /enchanted/i.test(m[1] || '') ? event.defenderId === row.card.attachedTo : event.defenderId !== me;
    }
    // One creature attacks: subjects trigger-subject.js cannot read ("without flying", "with a counter on it", "that's enchanted or equipped"),
    // and "attacks you [or a planeswalker you control]" / "attacks one of your opponents".
    if (event.type === 'attacks' && (m = t.match(/^(?:When|Whenever) (.+?) attacks( you or a planeswalker you control| you| one of your opponents)?$/i)) && !/^(?:you|an opponent|a player|players|each opponent)$/i.test(m[1])) {
      const extras = / without | with an? (?:\S+ )?counters? on it| that entered | that'?s (?:enchanted|equipped)| with power equal to its toughness| with toxic| saddled |, or |face-down /i.test(m[1]);
      if (!m[2] && !extras) return undefined;   // the older reader has it
      const to = String(m[2] || '').trim();
      if (to === 'you' && (event.defenderId !== me || event.targetId || event.controllerId === me)) return false;
      if (/^you or a planeswalker/.test(to) && (event.defenderId !== me || event.controllerId === me)) return false;
      if (/one of your opponents/.test(to) && (event.defenderId === me || event.defenderId === event.controllerId)) return false;
      const phrase = m[1];
      const r = attackerFits(game, row, phrase, event.sourceId, event.controllerId);
      if (r === undefined) return undefined;
      return r;
    }
  }

  // ── a creature with a counter on it dies / is put into exile (its counters as it left: event.last) ─────────────────────────
  if ((event.type === 'dies' || (event.type === 'leaves-battlefield' && event.destination === 'exile')) && (m = t.match(/^(?:When|Whenever) (.+? with (?:an? (?:\S+ )?counter|(?:\S+ )?counters) on it)( dies| dies or is put into exile)$/i))) {
    if (event.type === 'leaves-battlefield' && !/exile/i.test(m[2])) return false;
    const { card, def, controllerId } = H.eventCard(game, event);
    return subjectFits(game, row, m[1].replace(/ with counters on it$/i, ' with a counter on it').replace(/ with (\S+) counters on it$/i, ' with a $1 counter on it'), card, def, controllerId, event.last?.counters || card.counters);
  }

  // ── steps and phases ──────────────────────────────────────────────────────────────────────────────────────────────
  if ((m = t.match(/^At the beginning of each of (your|enchanted player's) (postcombat )?main phases?$/i))) {
    const pre = event.type === 'precombat-main-start', post = event.type === 'postcombat-main-start';
    if (!pre && !post) return false;
    if (m[2] && !post) return false;
    return event.playerId === (/^your$/i.test(m[1]) ? me : row.card.attachedTo);
  }
  if ((m = t.match(/^At the beginning of the chosen player's (upkeep|draw step|end step)$/i))) return event.type === ({ upkeep: 'upkeep', 'draw step': 'draw-step', 'end step': 'end-step' })[m[1].toLowerCase()] && !!row.card.chosenPlayerId && event.playerId === row.card.chosenPlayerId;
  if (/^When this card becomes plotted$/i.test(t)) return event.type === 'plotted' && event.sourceId === selfId;

  // ── spells of the chosen colour; coin flips ───────────────────────────────────────────────────────────────────────────
  if ((m = t.match(/^Whenever (a player|an opponent|you) casts? a spell of the chosen color$/i))) {
    if (event.type !== 'spell-cast') return false;
    if (!H.whoMatches(m[1].replace(/^a player$/i, 'a player'), event.controllerId, row)) return false;
    const c = row.card.chosenColor, colors = event.colors || game.cardDefinitions?.[event.definitionId]?.colors || [];
    return !!c && colors.includes(c);
  }
  if ((m = t.match(/^Whenever (a player|an opponent) (wins|loses) (?:a|one or more) coin flips?$/i))) {
    if (event.type !== 'coin-flipped') return false;
    if (/opponent/i.test(m[1]) && event.playerId === me) return false;
    return /wins/i.test(m[2]) ? !!event.won : !event.won;
  }

  // ── cards put into a graveyard from a library / milled (event.from, event.milled: triggers.js) ─────────────────────────────────
  if (event.type === 'put-into-graveyard') {
    const typeOk = (word, typeLine) => { const w = String(word || '').trim().toLowerCase(); if (!w) return true; if (w === 'permanent') return !/\b(?:Instant|Sorcery)\b/.test(typeLine); if (w.startsWith('non')) return !new RegExp(`\\b${w.slice(3)}\\b`, 'i').test(typeLine); return new RegExp(`\\b${w}\\b`, 'i').test(typeLine); };
    if ((m = t.match(/^Whenever one or more (?:(\w+) )?cards are put into your graveyard from your library$/i))) return event.from === 'library' && event.ownerId === me && typeOk(m[1], event.typeLine);
    if ((m = t.match(/^Whenever (?:a|an) (?:(\w+) )?card is put into (your|an opponent'?s) graveyard from (?:your|their) library$/i))) return event.from === 'library' && (/^your$/i.test(m[2]) ? event.ownerId === me : event.ownerId !== me) && typeOk(m[1], event.typeLine);
    if (/^When this card is put into your graveyard from your library$/i.test(t)) return event.from === 'library' && event.sourceId === selfId && event.ownerId === me;
    if ((m = t.match(/^Whenever one or more (?:(\w+) )?cards are milled$/i))) return !!event.milled && typeOk(m[1], event.typeLine);
  }
  if (/^Whenever (?:a|an|one or more) (?:\w+ )?cards? (?:is|are) (?:put into (?:your|an opponent'?s) graveyard from (?:your|their) library|milled)$/i.test(t)) return false;

  // ── activated abilities ─────────────────────────────────────────────────────────────────────────────────────────────
  if ((m = t.match(/^Whenever you activate a loyalty ability(?: of (enchanted planeswalker|an? ([A-Z][a-z]+) planeswalker))?$/i))) {
    if (event.type !== 'loyalty-activated') return false;
    if (event.controllerId !== me) return false;
    if (!m[1]) return true;
    if (/^enchanted/i.test(m[1])) return !!row.card.attachedTo && event.sourceId === row.card.attachedTo;
    const d = game.cardDefinitions?.[event.definitionId];
    return new RegExp(`\\bPlaneswalker\\b[^—]*—[^—]*\\b${m[2]}\\b`, 'i').test(d?.typeLine || '');
  }
  if ((m = t.match(/^Whenever you activate an ability of an? (artifact or creature|artifact|creature) that isn'?t a mana ability$/i))) {
    if (event.type !== 'ability-activated' || event.controllerId !== me) return false;
    const d = game.cardDefinitions?.[event.definitionId] || findAnyCard(game, event.sourceId) && defOf(game, findAnyCard(game, event.sourceId).card);
    return m[1].split(' or ').some(w => new RegExp(`\\b${w}\\b`, 'i').test(d?.typeLine || ''));
  }
  if ((m = t.match(/^Whenever an ability of equipped creature is activated$/i))) return event.type === 'ability-activated' && !!row.card.attachedTo && event.sourceId === row.card.attachedTo;

  // ── damage dealt to a player ("deals damage to you", "one or more creatures deal combat damage to you", "to enchanted player") ──
  if (event.type === 'damage-player' || event.type === 'combat-damage-player') {
    const monarch = p => (p.statuses || []).some(x => /monarch/i.test(x));
    const combat = event.type === 'combat-damage-player' || event.combat === true;
    const stampOnce = key => { const stamp = `${game.turnNumber}:${event.playerId}:${game.combatState?.damageSteps || 0}`; if (row.card[key] === stamp) return false; row.card[key] = stamp; return true; };
    // b202C: "Whenever one or more creatures an opponent controls deal combat damage to one or more of your opponents" (Nelly Borca): once per damage step
    if (/^Whenever one or more creatures an opponent controls deal combat damage to one or more of your opponents$/i.test(t)) {
      if (event.type !== 'combat-damage-player' || event.playerId === me) return false;
      const { def, controllerId } = H.eventCard(game, event);
      if ((!isCreature(def) && !/Creature/i.test(event.typeLine || '')) || controllerId === me) return false;
      const stamp = `${game.turnNumber}:${controllerId}:${game.combatState?.damageSteps || 0}`;
      if (row.card.b202CStamp === stamp) return false;
      row.card.b202CStamp = stamp; return true;
    }
    if ((m = t.match(/^(?:When|Whenever) one or more creatures( an opponent controls)? deal combat damage to you( while you're the monarch)?$/i))) {
      if (event.type !== 'combat-damage-player' || event.playerId !== me) return false;
      if (m[2] && !monarch(row.player)) return false;
      const { card, def, controllerId } = H.eventCard(game, event);
      if (!isCreature(def) && !/Creature/i.test(event.typeLine || '')) return false;
      if (m[1] && controllerId === me) return false;
      return stampOnce('b115cDmgStamp');
    }
    if ((m = t.match(/^(?:When|Whenever) (?:a|an) (.+?) deals? (combat )?damage to you$/i))) {
      if (event.playerId !== me || (m[2] && !combat)) return false;
      const { card, def, controllerId } = H.eventCard(game, event);
      const phrase = m[1];
      if (/^source(?: (you control|an opponent controls))?$/i.test(phrase)) { const w = (/you control/i.test(phrase) ? 'you' : /opponent/i.test(phrase) ? 'opp' : ''); return w === 'you' ? controllerId === me : w === 'opp' ? controllerId !== me : true; }
      if (/^permanent$/i.test(phrase)) return !!findAnyCard(game, event.sourceId);
      return subjectFits(game, row, phrase, card, def, controllerId);
    }
    if ((m = t.match(/^Whenever a creature deals combat damage to (enchanted player|one of your opponents)$/i))) {
      if (event.type !== 'combat-damage-player') return false;
      if (/enchanted/i.test(m[1]) ? event.playerId !== row.card.attachedTo : event.playerId === me) return false;
      return isCreature(H.eventCard(game, event).def) || /Creature/i.test(event.typeLine || '');
    }
    if (/^Whenever enchanted player is dealt damage$/i.test(t)) return !!row.card.attachedTo && event.playerId === row.card.attachedTo;
    if ((m = t.match(/^Whenever (enchanted|equipped) creature deals (combat )?damage to (you|defending player)$/i))) {
      if (m[2] && !combat) return false;
      if (event.sourceId !== row.card.attachedTo) return false;
      return /^you$/i.test(m[3]) ? event.playerId === me : event.playerId !== H.eventCard(game, event).controllerId;
    }
    if ((m = t.match(/^Whenever one or more (.+? you control with (?:.+? )?counters?) on (?:it|them) deal combat damage to a player$/i))) {
      if (event.type !== 'combat-damage-player') return false;
      const { card, def, controllerId } = H.eventCard(game, event);
      if (controllerId !== me) return false;
      const w = m[1].match(/^(.+?) with (?:(\S+) )?counters?$/i);
      if (!w || !subjectFits(game, row, `${w[1]} with a ${w[2] ? `${w[2]} ` : ''}counter on it`, card, def, controllerId)) return false;
      return stampOnce('b115cCountersDmg');
    }
    if ((m = t.match(/^Whenever one or more (.+? you control) deal damage to your opponents$/i))) {
      if (event.playerId === me) return false;
      const { card, def, controllerId } = H.eventCard(game, event);
      if (controllerId !== me || !subjectFits(game, row, m[1], card, def, controllerId)) return false;
      return combat ? stampOnce('b115cOppDmgStamp') : true;
    }
  }

  // ── playing cards (cast a spell or play a land) ──────────────────────────────────────────────────────────────────────────
  if ((m = t.match(/^(?:When|Whenever) you play (a card|another land)$/i))) {
    const landPlay = event.type === 'enters-battlefield' && !!event.played && /\bLand\b/.test(event.typeLine || '');
    if (event.controllerId !== me) return false;
    if (/another land/i.test(m[1])) return landPlay && event.sourceId !== selfId;
    return (event.type === 'spell-cast' && !event.copy) || landPlay;
  }

  // ── cards leaving a graveyard / put into exile ──────────────────────────────────────────────────────────────────────────────
  if (event.type === 'zone-change' && (m = t.match(/^Whenever (?:a|an) (?:(.+?) )?card leaves your graveyard( during your turn)?$/i))) {
    if (event.from !== 'graveyard' || event.ownerId !== me || event.token) return false;
    if (m[2] && game.activePlayerId !== me) return false;
    const words = String(m[1] || '').split(/\s+or\s+/).filter(Boolean);
    return !words.length || words.some(w => new RegExp(`\\b${w}\\b`, 'i').test(event.typeLine || ''));
  }
  if (event.type === 'zone-change' && (m = t.match(/^Whenever one or more cards are put into exile(?: from ((?:your |the )?[a-z]+(?: and\/or (?:your |the )?[a-z]+)?))?( during your turn)?$/i))) {
    if (event.to !== 'exile' || event.token) return false;
    if (m[2] && game.activePlayerId !== me) return false;
    if (m[1]) {
      const from = m[1].toLowerCase().split(' and/or ').map(x => x.trim());
      const ok = from.some(f => f === 'your graveyard' ? event.from === 'graveyard' && event.ownerId === me : f === 'graveyards' ? event.from === 'graveyard' : f === 'the battlefield' ? event.from === 'battlefield' : f === 'your library' ? event.from === 'library' && event.ownerId === me : f === 'your hand' ? event.from === 'hand' && event.ownerId === me : false);
      if (!ok) return false;
    }
    if (event.resolutionId && row.card.b115cExileBatch === event.resolutionId) return false;
    if (event.resolutionId) row.card.b115cExileBatch = event.resolutionId;
    return true;
  }

  // ── "Whenever you face a dilemma": you choose one or more modes for a spell (read off the spell cast) or an ability (ops.js sends 'dilemma') ──
  if (/^Whenever you face a dilemma$/i.test(t)) {
    if (event.type === 'dilemma') return event.controllerId === me;
    if (event.type !== 'spell-cast' || event.controllerId !== me || event.copy) return false;
    const text = String(game.cardDefinitions?.[event.definitionId]?.oracleText || '');
    return /(?:^|\n)(?:Escalate[^\n]*\n)?Choose (?:one|two|three|four|up to [a-z]+|one or both|one or more)\b[^\n]*\n\s*•/i.test(text) || /(?:^|\n)Spree\b/.test(text);
  }

  // ── "When the fourth plan counter is put on this enchantment": the counter that makes the total reach that number ──────────────────
  if ((m = t.match(/^When the (first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth) ([^ ]+) counter is put on (.+)$/i)) && refersToSelf(m[3], row.definition)) {
    if (event.type !== 'counter-added') return false;
    if ((event.targetId || event.sourceId) !== selfId || String(event.counter || '').toLowerCase() !== m[2].toLowerCase()) return false;
    const n = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'].indexOf(m[1].toLowerCase());
    const now = Number(event.newValue ?? row.card.counters?.[event.counter] ?? 0), was = Number(event.oldValue ?? (now - Number(event.amount || 1)));
    return was < n && n <= now;
  }

  // ── "Whenever you put one or more counters on a creature you don't control" (any kind of counter) ──────────────────────────────────────
  if (event.type === 'counter-added' && ((m = t.match(/^Whenever you put one or more counters on (.+)$/i)) || (m = t.match(/^Whenever an opponent puts one or more counters on (a creature they control)$/i)))) {
    const you = /^Whenever you/i.test(t);
    const by = event.sourceControllerId ?? (event.targetId && event.sourceId && event.sourceId !== event.targetId ? findAnyCard(game, event.sourceId)?.card?.controllerId : undefined);
    if (by === undefined) return false;   // who put them is not known: stay quiet
    if (you ? by !== me : by === me) return false;
    const { card, def, controllerId } = H.eventCard(game, event, event.targetId || event.sourceId);
    if (!you) return isCreature(def) && controllerId === by;
    return subjectFits(game, row, m[1], card, def, controllerId);
  }

  // ── blocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────
  if (event.type === 'blocks' && (m = t.match(/^Whenever (equipped|enchanted) creature blocks or becomes blocked(?: by (?:a|one or more) (.+?))?$/i))) {
    const host = row.card.attachedTo;
    if (!host) return false;
    const hostBlocks = event.blockerId === host, hostBlocked = event.attackerId === host;
    if (!hostBlocks && !hostBlocked) return false;
    if (hostBlocked && !m[2] && event.attackerAgain) return false;   // "becomes blocked" once, however many creatures block it
    if (!m[2]) return true;
    const other = hostBlocks ? event.attackerId : event.blockerId, hit = findAnyCard(game, other);
    if (!hit) return false;
    return subjectFits(game, row, m[2].replace(/s$/, ''), hit.card, defOf(game, hit.card), hit.card.controllerId || hit.player.playerId) === true;
  }
  if (event.type === 'blocks' && (m = t.match(/^Whenever a creature you control that'?s enchanted becomes blocked$/i))) {
    const hit = findAnyCard(game, event.attackerId);
    if (!hit || (hit.card.controllerId || hit.player.playerId) !== me || event.attackerAgain) return false;
    return allCards(game).some(a => a.attachedTo === hit.card.instanceId && /\bAura\b/.test(defOf(game, a)?.typeLine || ''));
  }

  if (event.type === 'enters-battlefield' && (m = t.match(/^(?:When|Whenever) (an? face-down .+?) enters(?: the battlefield)?$/i))) {
    const { card, def, controllerId } = H.eventCard(game, event);
    return subjectFits(game, row, m[1], card, def, controllerId);
  }

  // ── becomes attached / unattached; enchanted permanent goes to a graveyard ─────────────────────────────────────────────────────────
  if (event.type === 'attached' || event.type === 'unattached') {
    const hostHit = findAnyCard(game, event.hostId), hostDef = hostHit ? defOf(game, hostHit.card) : null;
    const attHit = findAnyCard(game, event.sourceId), attDef = attHit ? defOf(game, attHit.card) : null;
    if ((m = t.match(/^Whenever (this \w+|.+?) becomes (attached|unattached) (?:to|from) an? (creature|permanent)$/i)) && refersToSelf(m[1], row.definition))
      return event.type === m[2].toLowerCase() && event.sourceId === selfId && (m[3] === 'permanent' || isCreature(hostDef));
    if ((m = t.match(/^Whenever an? Aura becomes attached to (?:this creature|this permanent)$/i)))
      return event.type === 'attached' && event.hostId === selfId && /\bAura\b/.test(event.typeLine || attDef?.typeLine || '');
    if ((m = t.match(/^Whenever an? Aura you control becomes attached to a creature you control$/i)))
      return event.type === 'attached' && /\bAura\b/.test(event.typeLine || attDef?.typeLine || '') && (attHit?.card.controllerId || event.controllerId) === me && isCreature(hostDef) && (event.hostControllerId || hostHit?.card.controllerId) === me;
  }
  if ((m = t.match(/^When enchanted (artifact|creature|land|permanent) is put into a graveyard$/i))) return event.type === 'leaves-battlefield' && event.destination === 'graveyard' && !!row.card.attachedTo && event.sourceId === row.card.attachedTo && (m[1] === 'permanent' || new RegExp(`\\b${m[1]}\\b`, 'i').test(event.typeLine || ''));

  // ── Curses and other "enchanted player" wordings ────────────────────────────────────────────────────────────────────────────────
  if ((m = t.match(/^Whenever enchanted (?:player|opponent) casts an? (noncreature |instant or sorcery |creature |artifact |enchantment )?spell$/i))) {
    if (event.type !== 'spell-cast' || !row.card.attachedTo || event.controllerId !== row.card.attachedTo) return false;
    const st = String(event.typeLine || game.cardDefinitions?.[event.definitionId]?.typeLine || ''), w = String(m[1] || '').trim().toLowerCase();
    if (!w) return true;
    if (w === 'noncreature') return !/\bCreature\b/.test(st);
    if (w === 'instant or sorcery') return /\b(?:Instant|Sorcery)\b/.test(st);
    return new RegExp(`\\b${w}\\b`, 'i').test(st);
  }
  if (/^Whenever enchanted (?:player|opponent) draws a card$/i.test(t)) return event.type === 'draw' && !!row.card.attachedTo && event.playerId === row.card.attachedTo;
  if ((m = t.match(/^Whenever a (nontoken )?(creature|land) enchanted player controls (enters|dies)$/i))) {
    if (!row.card.attachedTo || event.type !== (m[3] === 'enters' ? 'enters-battlefield' : 'dies')) return false;
    if (event.controllerId !== row.card.attachedTo || (m[1] && event.token)) return false;
    return new RegExp(`\\b${m[2]}\\b`, 'i').test(event.typeLine || '');
  }
  if (/^Whenever an opponent scries, surveils, or searches their library$/i.test(t)) return ['scry', 'surveil', 'library-searched'].includes(event.type) && (event.playerId || event.controllerId) !== me;

  return undefined;
}
