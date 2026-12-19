// Phase 14 batch 30 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Trade the Helm ("Exchange control of target artifact or creature you control and target artifact or creature an opponent controls.")
//  - Join Shields ("Untap all creatures you control. They gain hexproof and indestructible until end of turn.")
//  - Black Widow, Intel Expert ("you and that player each draw two cards"), Splinter ("you and another target player each draw a card")
//  - Denethor ("Target player becomes the monarch." plus a following sentence that already reads)
//  - Living Brain (a target non-Equipment artifact becomes a 3/3 artifact creature, then untap it)
//  - Marton Stromgald (other attackers / blockers get +1/+1 for each other attacker / blocker)
//  - Captain America, Skybound (a counter on each attacking creature, and they gain indestructible)
//  - Replicator ("Create a tapped token that's a copy of target token you control.")
import { locateCardInGame, changeControl, definitionFor } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };

export function wholeB140A(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  if (!compileFn) return null;
  // Trade the Helm: the first target must be yours and the second an opponent's, both still on the battlefield, else nothing changes.
  if ((m = s.match(/^exchange control of (target (?:artifact or creature|creature|artifact) you control) and (target (?:artifact or creature|creature|artifact) an opponent controls)\.?$/i))) {
    const a = compileFn(`Destroy ${m[1]}.`, { sourceName }), b = compileFn(`Destroy ${m[2]}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.requirements.length !== 1 || b.requirements.length !== 1 || a.requirements[0].kind !== 'target' || b.requirements[0].kind !== 'target') return null;
    const qa = { ...a.requirements[0], bind: 'b140AmyTarget', label: cap(m[1]) }, qb = { ...b.requirements[0], bind: 'b140AtheirTarget', label: cap(m[2]) };
    return { effects: [{ kind: 'b140A-exchange', mine: qa.bind, theirs: qb.bind }], requirements: [qa, qb], unsupported: [], supported: true };
  }
  // Join Shields: the creatures untapped are the creatures that gain the keywords.
  if ((m = s.match(/^untap all creatures you control\. they gain ((?:hexproof|indestructible|vigilance|haste|lifelink|trample|flying|first strike|double strike|deathtouch|reach|menace)(?:(?:,| and|, and) (?:hexproof|indestructible|vigilance|haste|lifelink|trample|flying|first strike|double strike|deathtouch|reach|menace))*) until end of turn\.?$/i))) {
    const a = compileFn('Untap all creatures you control.', { sourceName }), b = compileFn(`Creatures you control gain ${m[1]} until end of turn.`, { sourceName });
    if (!ok(a) || !ok(b) || a.requirements.length || b.requirements.length || a.effects.length !== 1 || a.effects[0].kind !== 'untap-each' || b.effects.some(e => e.kind !== 'grant-keyword-each' || e.scope !== 'you' || e.filter !== 'creature')) return null;
    return { effects: [...a.effects, ...b.effects], requirements: [], unsupported: [], supported: true };
  }
  // Black Widow: "that player" is the opponent that was dealt combat damage (eventPlayer); both draw.
  if ((m = s.match(/^you and that player each draw (a|one|two|three|four) cards?\.?$/i))) {
    const n = NUMW[m[1].toLowerCase()];
    return { effects: [{ kind: 'draw', scope: 'you', amount: n }, { kind: 'draw', scope: 'you', amount: n, forPlayerBind: 'eventPlayer' }], requirements: [], unsupported: [], supported: true };
  }
  // Splinter: another target player (never you) draws as well.
  if ((m = s.match(/^you and another target player each draw (a|one|two|three|four) cards?\.?$/i))) {
    const n = NUMW[m[1].toLowerCase()];
    return { effects: [{ kind: 'draw', scope: 'you', amount: n }, { kind: 'draw', scope: 'you', amount: n, forPlayerBind: 'b140Aother' }], requirements: [{ kind: 'player', bind: 'b140Aother', scope: 'opponent', label: 'another target player' }], unsupported: [], supported: true };
  }
  // Denethor: the chosen player becomes the monarch, then a second sentence that reads on its own (its targets are asked after the player).
  if ((m = s.match(/^target player becomes the monarch\.(?: (.+))?$/i))) {
    let rest = { effects: [], requirements: [] };
    if (m[1]) { rest = compileFn(m[1], { sourceName }); if (!ok(rest)) return null; }
    if (rest.requirements.some(q => q.bind === 'b140Amonarch')) return null;
    return { effects: [{ kind: 'designation', status: 'Monarch', forPlayerBind: 'b140Amonarch' }, ...rest.effects], requirements: [{ kind: 'player', bind: 'b140Amonarch', scope: 'player', label: 'Target player' }, ...rest.requirements], unsupported: [], supported: true };
  }
  // Living Brain: the chosen non-Equipment artifact becomes a 3/3 artifact creature until end of turn, and is untapped.
  if ((m = s.match(/^(target non-equipment artifact you control) becomes an artifact creature with base power and toughness (\d+)\/(\d+) until end of turn\. untap it\.?$/i))) {
    const r = compileFn(`Target artifact you control becomes an artifact creature with base power and toughness ${m[2]}/${m[3]} until end of turn.`, { sourceName });
    const d = compileFn('Destroy target non-Equipment artifact you control.', { sourceName });   // only for its (non-Equipment) target scope
    if (!ok(r) || !ok(d) || r.effects.length !== 1 || r.effects[0].kind !== 'animate' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || d.requirements.length !== 1 || !/non-equipment/.test(d.requirements[0].scope)) return null;
    return { effects: [r.effects[0], { kind: 'untap', bind: r.effects[0].bind }], requirements: [{ ...d.requirements[0], bind: r.requirements[0].bind, label: 'Target non-Equipment artifact you control' }], unsupported: [], supported: true };
  }
  // Marton Stromgald: the count leaves out the source, and so does the set that gets the bonus.
  if ((m = s.match(/^other (attacking|blocking) creatures get \+1\/\+1 until end of turn for each (?:attacking|blocking) creature other than (.+?)\.?$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (!(m[2] === full || m[2] === short || /^this creature$/i.test(m[2]))) return null;
    const r = compileFn(`Other ${m[1]} creatures get +1/+1 until end of turn for each other ${m[1]} creature.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[0].amount?.other !== true || r.effects[1].kind !== 'pump-each' || r.effects[1].exceptSource !== true) return null;
    return r;
  }
  // Captain America: a counter on each attacking creature (all attackers share one controller), and those same creatures gain indestructible.
  if (/^put a \+1\/\+1 counter on each attacking creature\. they gain indestructible until end of turn\.?$/i.test(s)) {
    const a = compileFn('Put a +1/+1 counter on each attacking creature.', { sourceName }), b = compileFn('Attacking creatures gain indestructible until end of turn.', { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'counter-each' || b.effects.length !== 1 || b.effects[0].kind !== 'grant-keyword-each') return null;
    return { effects: [...a.effects, ...b.effects], requirements: [], unsupported: [], supported: true };
  }
  // Replicator: a tapped copy of the chosen token.
  if ((m = s.match(/^create a tapped token that'?s a copy of (target token you control)\.?$/i))) {
    const r = compileFn(`Create a token that's a copy of ${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'copy-token' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b140A-copy-tapped', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Soulgorger Orgg: the life lost is remembered per source (game.b140ALost) and gained back when it leaves.
  if (/^you lose all but 1 life\.?$/i.test(s)) return { effects: [{ kind: 'b140A-lose-all-but-one' }], requirements: [], unsupported: [], supported: true };
  if (/^you gain life equal to the life you lost when it entered\.?$/i.test(s)) return { effects: [{ kind: 'b140A-regain-lost' }], requirements: [], unsupported: [], supported: true };
  // Hallowed Respite: the creature returns under its owner's control; a counter if that is you, otherwise it is tapped.
  if ((m = s.match(/^(exile target nonlegendary creature), then return it to the battlefield under its owner'?s control\. if it entered under your control, put a \+1\/\+1 counter on it\. otherwise, tap it\.?$/i))) {
    const r = compileFn(`${cap(m[1])}, then return it to the battlefield under its owner's control.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'flicker' || r.effects[0].yours || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b140A-respite', flicker: r.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Heroic Return: the returned card gets two +1/+1 counters if it is a Hero.
  if ((m = s.match(/^(return target creature card from your graveyard to the battlefield)\. if a hero enters this way, it enters with two additional \+1\/\+1 counters on it\.?$/i))) {
    const r = compileFn(`${cap(m[1])}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'b140A-hero-counters', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Kate Stewart: pay, then X is counted when the bonus is given (time counters among permanents you control).
  if ((m = s.match(/^you may pay (\{\d+\})\. if you do, (attacking creatures|creatures you control) get \+x\/\+x until end of turn, where x is the number of ([a-z]+) counters among permanents you control\.?$/i))) {
    const r = compileFn(`You may pay ${m[1]}. If you do, ${m[2]} get +1/+1 until end of turn.`, { sourceName });
    const e = r?.effects || [];
    if (!ok(r) || e.length !== 2 || e[0].kind !== 'may-pay' || e[0].skip !== 1 || e[1].kind !== 'pump-each' || r.requirements.length) return null;
    return { effects: [{ ...e[0], skip: 2 }, { kind: 'b140A-set-x-counters', counter: m[3].toLowerCase() }, { ...e[1], power: '+X', toughness: '+X' }], requirements: [], unsupported: [], supported: true };
  }
  // Delver of Secrets: look at the top card; if you reveal it (a yes/no) and it is an instant or sorcery, transform this creature.
  if ((m = s.match(/^look at the top card of your library\. you may reveal that card\. if an instant or sorcery card is revealed this way, transform (.+?)\.?$/i))) {
    const full = String(sourceName || ''), front = full.split(' // ')[0].trim(), short = front.split(',')[0].trim();
    if (!(m[1] === front || m[1] === short || /^this creature$/i.test(m[1]))) return null;
    const r = compileFn('Look at the top card of your library.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'dig' || r.requirements.length !== 1 || r.requirements[0].kind !== 'dig' || !r.requirements[0].peek) return null;
    return { effects: [r.effects[0], { kind: 'condition', test: 'chosen', bind: 'b140Areveal', skip: 1 }, { kind: 'b140A-reveal-transform' }], requirements: [...r.requirements, { kind: 'yes-no', bind: 'b140Areveal', label: 'Reveal the top card of your library?' }], unsupported: [], supported: true };
  }
  return null;
}

export function applyB140A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b140A-exchange': {
      const mine = locateCardInGame(game, [].concat(bindings[effect.mine] || [])[0]), theirs = locateCardInGame(game, [].concat(bindings[effect.theirs] || [])[0]);
      if (!mine || !theirs || mine.zone !== 'battlefield' || theirs.zone !== 'battlefield') { notes.push('Control is not exchanged: a target is gone.'); return true; }
      const a = mine.card.controllerId || mine.player.playerId, b = theirs.card.controllerId || theirs.player.playerId;
      if (a !== controllerId || b === controllerId) { notes.push('A target is no longer legal (it must be yours and an opponent\'s), so nothing changes.'); return true; }
      changeControl(game, mine.card.instanceId, b, { bindings }); changeControl(game, theirs.card.instanceId, a, { bindings });
      notes.push('Control of the two permanents is exchanged.');
      return true;
    }
    case 'b140A-copy-tapped': {
      const before = (bindings.lastCreated || []).length;
      notes.push(...applyFx([{ kind: 'copy-token', bind: effect.bind }]));
      for (const id of (bindings.lastCreated || []).slice(before)) { const h = locateCardInGame(game, id); if (h) h.card.tapped = true; }
      return true;
    }
    case 'b140A-lose-all-but-one': {
      const me = game.players.find(p => p.playerId === controllerId), n = Math.max(0, Number(me?.life || 0) - 1);
      game.b140ALost = game.b140ALost || {};
      if (bindings.sourceId) game.b140ALost[bindings.sourceId] = n;
      if (n > 0) notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }]));
      else notes.push('Life is already 1 or less: nothing is lost.');
      return true;
    }
    case 'b140A-regain-lost': {
      const n = Number((game.b140ALost || {})[bindings.sourceId] || 0);
      if (game.b140ALost) delete game.b140ALost[bindings.sourceId];
      if (n > 0) notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]));
      return true;
    }
    case 'b140A-respite': {
      const id = [].concat(bindings[effect.flicker.bind] || [])[0], was = id ? locateCardInGame(game, id) : null;
      if (!was || was.zone !== 'battlefield') { notes.push('The creature is no longer there.'); return true; }
      notes.push(...applyFx([effect.flicker]));
      const now = locateCardInGame(game, id);
      if (!now || now.zone !== 'battlefield') return true;
      if ((now.card.controllerId || now.player.playerId) === controllerId) { now.card.counters = now.card.counters || {}; now.card.counters['+1/+1'] = Number(now.card.counters['+1/+1'] || 0) + 1; notes.push('It entered under your control: a +1/+1 counter is put on it.'); }
      else { now.card.tapped = true; notes.push('It entered under another player\'s control: it is tapped.'); }
      return true;
    }
    case 'b140A-hero-counters': {
      const id = [].concat(bindings[effect.bind] || [])[0], now = id ? locateCardInGame(game, id) : null;
      if (!now || now.zone !== 'battlefield' || !/\bHero\b/.test(String(definitionFor(game, now.card)?.typeLine || '').split('—')[1] || '')) return true;
      now.card.counters = now.card.counters || {}; now.card.counters['+1/+1'] = Number(now.card.counters['+1/+1'] || 0) + 2;
      notes.push('A Hero entered: it gets two additional +1/+1 counters.');
      return true;
    }
    case 'b140A-set-x-counters': {
      const me = game.players.find(p => p.playerId === controllerId);
      bindings.X = (me?.deck?.battlefield || []).reduce((n, c) => n + Number(c.counters?.[effect.counter] || 0), 0);
      return true;
    }
    case 'b140A-reveal-transform': {
      const me = game.players.find(p => p.playerId === controllerId), top = (me?.deck?.remainingLibrary || [])[0];
      const tl = top ? String(definitionFor(game, top)?.typeLine || '') : '';
      if (!top) { notes.push('The library is empty: nothing is revealed.'); return true; }
      notes.push(`${definitionFor(game, top)?.name || 'The top card'} is revealed.`);
      if (/\b(?:Instant|Sorcery)\b/.test(tl)) { notes.push('An instant or sorcery card was revealed: it transforms.'); notes.push(...applyFx([{ kind: 'transform', bind: 'sourceId' }])); }
      return true;
    }
    default: return false;
  }
}
