// Phase 14 batch 31 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Freelance Muscle ("it gets +X/+X until end of turn, where X is the greatest power and/or toughness among other creatures you control")
//  - Generous Revival ("… to the battlefield with an additional +1/+1 counter on it")
//  - Culmination of Studies (exile the top X; per land / blue / red card exiled)
//  - Nissa's Revelation (scry 5, reveal the top card; a creature draws its power and gains its toughness)
//  - Hog-Monkey Rampage (a +1/+1 counter if the creature you control has power 4 or greater, then they fight)
//  - Scuttling Sentinel (counter, then that creature becomes a blue Crab and gains hexproof until end of turn)
//  - U.S.S. Stargazer ("Create a tapped and attacking 4/3 … token"), Lithomantic Barrage (5 damage instead if the target is white and/or blue)
//  - Prophesied End (destroy; if it wasn't attacking, its controller draws a card)
import { effectivePower, effectiveToughness } from './combat.js';
import { definitionFor, locateCardInGame } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelfName = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^this (?:creature|permanent|artifact|enchantment|card)$/i.test(name) || name === full || name === short); };
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);

export function wholeB141B(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  // Freelance Muscle: one number, the greatest of every power AND every toughness among the OTHER creatures you control.
  if (/^(?:it|this creature) gets \+X\/\+X until end of turn, where X is the greatest power and\/or toughness among other creatures you control\.?$/i.test(s))
    return { effects: [{ kind: 'b141B-greatest-pump' }], requirements: [], unsupported: [], supported: true };
  // Generous Revival: the counter is put on the creature as it enters, so the ordinary "with a +1/+1 counter on it" reading is the same thing.
  if (compileFn && (m = s.match(/^(return target creature card [^.]*? from your graveyard to the battlefield) with an additional (\+1\/\+1) counter on it\.?$/i))) {
    const r = compileFn(`${m[1]} with a ${m[2]} counter on it.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'return-from-graveyard' || r.effects[1].kind !== 'counter' || r.effects[1].bind !== r.effects[0].bind || r.requirements.length !== 1) return null;
    return r;
  }
  // Culmination of Studies: the cards that were really exiled are the ones counted.
  if (compileFn && /^exile the top X cards of your library\. for each land card exiled this way, create a Treasure token\. for each blue card exiled this way, draw a card\. for each red card exiled this way, (?:this spell|[A-Z][\w'’ ,-]*?) deals 1 damage to each opponent\.?$/i.test(s)) {
    const ex = compileFn('Exile the top X cards of your library.', { sourceName }), tr = compileFn('Create a Treasure token.', { sourceName }), dm = compileFn('This spell deals 1 damage to each opponent.', { sourceName });
    if (!ok(ex) || ex.effects.length !== 1 || ex.effects[0].kind !== 'impulse' || ex.requirements.length !== 1 || !ok(tr) || tr.effects.length !== 1 || !ok(dm) || dm.effects.length !== 1 || dm.effects[0].kind !== 'damage-each') return null;
    return { effects: [{ kind: 'b141B-culmination', exile: ex.effects[0], treasure: tr.effects[0], damage: dm.effects[0] }], requirements: ex.requirements, unsupported: [], supported: true };
  }
  // Nissa's Revelation: scry first (the player's own question), then the new top card is revealed (it stays on top).
  if (compileFn && /^scry 5, then reveal the top card of your library\. if it'?s a creature card, you draw cards equal to its power and you gain life equal to its toughness\.?$/i.test(s)) {
    const r = compileFn('Scry 5.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'scry') return null;
    return { effects: [r.effects[0], { kind: 'b141B-reveal-top-creature' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Hog-Monkey Rampage: the power is looked at before the fight; the counter only goes on the creature you control.
  if (compileFn && /^choose target creature you control and target creature an opponent controls\. put a \+1\/\+1 counter on the creature you control if it has power 4 or greater\. then those creatures fight each other\.?$/i.test(s)) {
    const r = compileFn('Choose target creature you control and target creature an opponent controls. Then those creatures fight each other.', { sourceName });
    const fi = r?.effects?.findIndex(e => e.kind === 'fight');
    if (!ok(r) || fi < 0 || r.requirements.length !== 2 || r.requirements[0].bind !== r.effects[fi].sourceBind || !/you control$/.test(r.requirements[0].scope)) return null;
    return { effects: [...r.effects.slice(0, fi), { kind: 'b141B-counter-if-power', bind: r.effects[fi].sourceBind, min: 4 }, ...r.effects.slice(fi)], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Scuttling Sentinel: the colour changes to blue (a colour word before the type), the type is added; both until end of turn.
  if (compileFn && /^put a \+1\/\+1 counter on another target creature you control\. until end of turn, that creature becomes a blue Crab in addition to its other types and gains hexproof\.?$/i.test(s)) {
    const r = compileFn('Put a +1/+1 counter on another target creature you control. That creature gains hexproof until end of turn.', { sourceName });
    const t = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'counter' || r.effects[1].kind !== 'grant-keyword' || r.requirements.length !== 1 || t.kind !== 'target' || !t.notSource || r.effects.some(e => e.bind !== t.bind)) return null;
    return { effects: [r.effects[0],
      { kind: 'animate', bind: t.bind, power: null, toughness: null, addTypes: [], subtypes: [], keywords: [], colors: ['U'], expires: 'cleanup', typeOnly: false, colorOnly: true },
      { kind: 'animate', bind: t.bind, power: null, toughness: null, addTypes: [], subtypes: ['Crab'], keywords: [], colors: null, expires: 'cleanup', typeOnly: true, subtypeOnly: true },
      r.effects[1]], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Prophesied End: whether it was attacking is read BEFORE it is destroyed; the draw is for its controller either way.
  if (compileFn && /^destroy target creature\. if it wasn'?t attacking, its controller draws a card\.?$/i.test(s)) {
    const r = compileFn('Destroy target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b141B-destroy-draw-unless-attacking', destroy: r.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // U.S.S. Stargazer: "Create a tapped and attacking 4/3 … token with flying." is the ordinary "… that's tapped and attacking" reading.
  if (compileFn && (m = s.match(/^(create an? )tapped and attacking (\d+\/\d+ [^.]*? token)( with [a-z, ]+)?\.( exile that token at end of combat\.?)?$/i))) {
    const r = compileFn(`${m[1]}${m[2]}${m[3] || ''} that's tapped and attacking.${m[4] || ''}`, { sourceName });
    if (!ok(r) || r.effects[0].kind !== 'create-token' || !r.effects[0].attacking || !r.effects[0].tapped || r.effects[0].amount !== 1 || r.unsupported.length) return null;
    return r;
  }
  // Lithomantic Barrage: the bigger number is used when the target is one of the named colours (a colourless planeswalker never is).
  if (compileFn && (m = s.match(/^(?:this spell can'?t be countered\. )?(?:this spell|[A-Z][\w'’ ,-]*?) deals (\d+) damage to (target creature(?: or planeswalker)?)\. it deals (\d+) damage instead if that target is (white|blue|black|red|green)(?: (?:and\/or|or) (white|blue|black|red|green))?\.?$/i))) {
    const r = compileFn(`This spell deals ${m[1]} damage to ${m[2]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1) return null;
    const L = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
    return { effects: [{ kind: 'b141B-damage-if-colour', damage: r.effects[0], big: Number(m[3]), colors: [L[m[4].toLowerCase()], ...(m[5] ? [L[m[5].toLowerCase()]] : [])] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Devouring Tendrils: the permanent you don't control is the damage's second target; if it dies this turn (even from this damage) you gain the life.
  if (compileFn && (m = s.match(/^(target creature you control deals damage equal to its power to target creature or planeswalker you don'?t control)\. when the permanent you don'?t control dies this turn, you gain (\d+) life\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName }), g = compileFn(`You gain ${m[2]} life.`, { sourceName });
    const f = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || f.kind !== 'damage-from-selected-creature' || r.requirements.length !== 2 || f.targetBind !== r.requirements[1].bind || !ok(g) || g.effects.length !== 1 || g.effects[0].kind !== 'life') return null;
    return { effects: [f, { kind: 'b128C-watch', ev: 'dies', bind: f.targetBind, effects: g.effects }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Fractalize: base power and toughness X+1, green and blue, and only the Fractal creature type (it "loses all other colors and creature types").
  if (compileFn && /^until end of turn, target creature becomes a green and blue Fractal with base power and toughness each equal to X plus 1\.?$/i.test(s)) {
    const r = compileFn('Until end of turn, target creature becomes a 3/3 green and blue Fractal creature.', { sourceName }), x = compileFn('Draw X cards.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'animate' || r.requirements.length !== 1 || !ok(x) || x.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b141B-fractalize', bind: r.effects[0].bind }], requirements: [...x.requirements, ...r.requirements], unsupported: [], supported: true };
  }
  // Starke of Rath: whoever controlled the destroyed permanent (looked at before the destroy) gets Starke, even if it was not destroyed.
  if (compileFn && (m = s.match(/^destroy target artifact or creature\. that permanent'?s controller gains control of (this creature|[A-Z][\w'’ ,-]*?)\.?$/i)) && isSelfName(m[1], sourceName)) {
    const r = compileFn('Destroy target artifact or creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'remember-controller', bind: r.effects[0].bind, as: 'b141BctrlOf' }, r.effects[0], { kind: 'b139B-give-self', who: 'b141BctrlOf' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Wanderwine Farewell: one token for each permanent that really went back to a hand; the Merfolk check is made after the returning.
  if (compileFn && (m = s.match(/^return one or two target nonland permanents to their owners'? hands\. then if you control an? ([A-Z][a-z]+), create an? 1\/1 white and blue ([A-Z][a-z]+) (?:creature )?token for each permanent returned to its owner'?s hand this way\.?$/i)) && m[1] === m[2]) {
    const b = compileFn("Return up to two target nonland permanents to their owners' hands.", { sourceName }), tk = compileFn(`Create a 1/1 white and blue ${m[2]} creature token.`, { sourceName });
    if (!ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'bounce-many' || b.requirements.length !== 1 || !ok(tk) || tk.effects.length !== 1 || tk.effects[0].kind !== 'create-token') return null;
    return { effects: [{ kind: 'b141B-bounce-count-tokens', bind: b.effects[0].bind, bounce: b.effects[0], token: tk.effects[0], subtype: m[1] }], requirements: [{ ...b.requirements[0], min: 1, label: 'Choose one or two nonland permanents' }], unsupported: [], supported: true };
  }
  return null;
}

export function applyB141B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b141B-greatest-pump': {
      const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      if (!src || src.zone !== 'battlefield') { notes.push('This creature is no longer on the battlefield.'); return true; }
      const me = playerOf(game, src.card.controllerId || controllerId);
      let x = 0;
      for (const c of me?.deck?.battlefield || []) {
        if (c.instanceId === src.card.instanceId) continue;
        const d = definitionFor(game, c);
        if (!/\bCreature\b/.test(d?.typeLine || '')) continue;
        x = Math.max(x, effectivePower(c, d, game), effectiveToughness(c, d, game));
      }
      notes.push(`The greatest power or toughness among your other creatures is ${x}.`);
      if (x > 0) notes.push(...applyFx([{ kind: 'pump', bind: 'sourceId', power: `+${x}`, toughness: `+${x}`, expires: 'cleanup' }]));
      return true;
    }
    case 'b141B-culmination': {
      const me = playerOf(game, controllerId), x = Math.max(0, Number(bindings.X ?? 0) || 0);
      const ids = (me?.deck?.remainingLibrary || []).slice(0, x).map(c => c.instanceId);
      notes.push(...applyFx([{ ...effect.exile, amount: x }]));
      let lands = 0, blue = 0, red = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'exile') continue;
        const d = definitionFor(game, hit.card), colors = d?.colors || [];
        if (/\bLand\b/.test(d?.typeLine || '')) lands++;
        if (colors.includes('U')) blue++;
        if (colors.includes('R')) red++;
      }
      notes.push(`Exiled: ${lands} land card${lands === 1 ? '' : 's'}, ${blue} blue, ${red} red.`);
      for (let i = 0; i < lands; i++) notes.push(...applyFx([effect.treasure]));
      if (blue) notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: blue }]));
      if (red) notes.push(...applyFx([{ ...effect.damage, amount: red }]));
      return true;
    }
    case 'b141B-reveal-top-creature': {
      const me = playerOf(game, controllerId), top = me?.deck?.remainingLibrary?.[0];
      if (!top) { notes.push('Your library is empty: nothing is revealed.'); return true; }
      const d = definitionFor(game, top);
      notes.push(`${me.displayName} reveals ${d?.name || 'the top card'}.`);
      if (!/\bCreature\b/.test(d?.typeLine || '')) { notes.push('It is not a creature card.'); return true; }
      const power = Math.max(0, parseInt(d.power, 10) || 0), toughness = Math.max(0, parseInt(d.toughness, 10) || 0);
      if (power) notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: power }]));
      if (toughness) notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: toughness, deltaSign: 1 }]));
      return true;
    }
    case 'b141B-counter-if-power': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is gone: no counter.'); return true; }
      const p = effectivePower(hit.card, definitionFor(game, hit.card), game);
      if (p < effect.min) { notes.push(`Its power is ${p}: no counter.`); return true; }
      notes.push(...applyFx([{ kind: 'counter', bind: effect.bind, counter: '+1/+1', amount: 1 }]));
      return true;
    }
    case 'b141B-destroy-draw-unless-attacking': {
      const id = [].concat(bindings[effect.destroy.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is gone, so nothing happens.'); return true; }
      const owner = hit.card.controllerId || hit.player?.playerId;
      const attacking = !!(hit.card.attacking || (game.combatState?.attackers || []).some(a => a.instanceId === id));
      notes.push(...applyFx([effect.destroy]));
      if (attacking) { notes.push('It was attacking: no card is drawn.'); return true; }
      bindings.__b141Bp = owner;
      notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: 1, bind: '__b141Bp' }]));
      delete bindings.__b141Bp;
      return true;
    }
    case 'b141B-fractalize': {
      const n = Math.max(0, Number(bindings.X ?? 0) || 0) + 1;
      notes.push(...applyFx([{ kind: 'animate', bind: effect.bind, power: String(n), toughness: String(n), addTypes: [], subtypes: ['Fractal'], replaceSubtypes: true, keywords: [], colors: ['G', 'U'], expires: 'cleanup' }]));
      return true;
    }
    case 'b141B-damage-if-colour': {
      const id = [].concat(bindings[effect.damage.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is gone, so no damage is dealt.'); return true; }
      const cols = definitionFor(game, hit.card)?.colors || [];
      const big = effect.colors.some(c => cols.includes(c));
      notes.push(...applyFx([{ ...effect.damage, amount: big ? effect.big : effect.damage.amount }]));
      return true;
    }
    case 'b141B-bounce-count-tokens': {
      const ids = [].concat(bindings[effect.bind] || []).filter(x => typeof x === 'string');
      const was = ids.filter(id => locateCardInGame(game, id)?.zone === 'battlefield');
      notes.push(...applyFx([effect.bounce]));
      const n = was.filter(id => locateCardInGame(game, id)?.zone !== 'battlefield').length;
      const me = playerOf(game, controllerId);
      const re = new RegExp(`\\b${effect.subtype}\\b`);
      const has = (me?.deck?.battlefield || []).some(c => { const d = definitionFor(game, c); return re.test(String(d?.typeLine || '').split('—').slice(1).join(' ')) || (/\bCreature\b/.test(d?.typeLine || '') && /\bchangeling\b/i.test(d?.oracleText || '')); });
      if (!has) { notes.push(`You control no ${effect.subtype}: no tokens.`); return true; }
      if (n) notes.push(...applyFx([{ ...effect.token, amount: n }]));
      else notes.push('No permanent was returned: no tokens.');
      return true;
    }
    default: return false;
  }
}
