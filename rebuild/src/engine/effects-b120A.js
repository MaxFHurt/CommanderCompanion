// Phase 14 batch 10 (list A): new wordings. All the code for this batch lives here; effects.js only holds the hook line.
// Every reader below rewrites a sentence into wordings the engine already plays and checks that the rewrite compiled
// completely (nothing unsupported, only the effect kinds expected); anything else stays by hand.

import { cardMatchesFilter, setTapped } from './effects.js';

const BIG = { eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20 };
const COUNT_WORDS = 'two|three|four|five|six|seven|eight|nine|ten|\\d+';
const NUM = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = w => /^\d+$/.test(w) ? Number(w) : NUM[String(w).toLowerCase()];

// A reader runs only on a sentence this test lets through (keeps the hook cheap).
export const QUICK_B120A = new RegExp('^(?:'
  + `(?:you|target player|target opponent|each opponent|each player) mills? (?:${Object.keys(BIG).join('|')}) cards?`
  + '|(?:you )?create (?:a|an|one|two|three|four|five|X|\\d+|twice X) [^.]*? tokens? and (?:a|an|one|two|three|four|five|X|\\d+|twice X) [^.]*? tokens?'
  + '|return all [^.]+ to their owners\'? hands?'
  + `|return (?:up to )?(?:${COUNT_WORDS}) target [^.]+ to their owners'? hands?`
  + '|(?:its|that creature\'s|that permanent\'s) controller may draw a card'
  + '|add \\{[WUBRG]\\}(?:, \\{[WUBRG]\\},?)? or \\{[WUBRG]\\}'
  + '|put (?:a|an|one|two|three|\\d+) [^ ]+ counters? on each (?:other )?[A-Z][a-z]+(?:,? (?:and\\/or|or|and)? ?[A-Z][a-z]+)+ you control(?: that entered the battlefield this turn)?'
  + '|(?:you )?create (?:a|an) [A-Z][a-z]+ tokens? for each [^.]+? (?:that player|defending player|that opponent) controls'
  + '|untap (?:all|each) (?:other )?[A-Z][A-Za-z-]+ you control'
  + '|untap all creatures and lands'
  + '|(?:another )?target attacking [A-Z][A-Za-z-]+ (?:you control )?gets [+-]\\d+\\/[+-]\\d+(?: and gains [a-z ]+)? until end of turn'
  + '|target artifact gains [a-z ]+ until end of turn'
  + '|you scry \\d+'
  + ')\\.?$', 'i');

const ok = r => !!r && r.supported && !r.unsupported?.length && r.effects?.length > 0;
const onlyKinds = (r, kinds) => r.effects.every(e => kinds.includes(e.kind));

/** Splits "A and B" at every top-level " and " (outside quotes). */
function splitAnd(s) {
  const out = []; let q = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '"' || s[i] === '“' || s[i] === '”') q = !q;
    if (!q && s.slice(i, i + 5) === ' and ') out.push([s.slice(0, i), s.slice(i + 5)]);
  }
  return out;
}

export function compileB120A(c, reqCount = 0, sourceName = 'This card', compile) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;

  // "Target opponent mills thirteen cards." / "Each opponent mills fourteen cards." (the readers know digits for numbers over ten)
  if ((m = t.match(new RegExp(`^(you|target player|target opponent|each opponent|each player) (mills?) (${Object.keys(BIG).join('|')}) cards?$`, 'i')))) {
    const r = compile(`${m[1]} ${m[2]} ${BIG[m[3].toLowerCase()]} cards.`, { sourceName });
    return ok(r) && onlyKinds(r, ['mill']) ? { effects: r.effects, requirements: r.requirements } : null;
  }

  // "Create X 1/1 white Halfling creature tokens and X Food tokens." / "Create a Clue token and a Food token.":
  // two creations joined by "and". Each half must compile as a plain creation on its own.
  if ((m = t.match(/^(?:you )?create (.+)$/i)) && !/\b(?:for each|equal to|where|that many|copy|copies|tapped|attacking|blocking|attached|named|instead|unless|if|until|then|each|those|it|them|that)\b/i.test(t.replace(/"[^"]*"/g, ''))) {
    for (const [a, b] of splitAnd(m[1])) {
      if (!/\btokens?(?: with "[^"]*")?$/i.test(a) || !/\btokens?(?: with "[^"]*")?$/i.test(b)) continue;
      if (!/^(?:a|an|one|two|three|four|five|X|\d+|twice X) /i.test(b)) continue;
      const ra = compile(`Create ${a}.`, { sourceName }), rb = compile(`Create ${b}.`, { sourceName });
      if (!ok(ra) || !ok(rb) || !onlyKinds(ra, ['create-token']) || !onlyKinds(rb, ['create-token'])) continue;
      const reqs = [...ra.requirements];
      for (const q of rb.requirements) if (!reqs.some(x => JSON.stringify(x) === JSON.stringify(q))) reqs.push(q);
      if (reqs.some(q => q.kind !== 'number')) continue;   // nothing but "choose X" may be asked
      return { effects: [...ra.effects, ...rb.effects], requirements: reqs };
    }
    return null;
  }

  // "Return all noncreature, nonland permanents to their owners' hands." (Filter Out)
  if (/^return all noncreature,? nonland permanents to their owners'? hands?$/i.test(t)) return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'permanent|non:creature|non:land', to: 'hand', destroy: false }], requirements: [] };

  // "Return all nonblue creatures to their owners' hands." Read like the matching "Destroy all …" and sent to hands instead.
  if ((m = t.match(/^return all (.+?) to their owners'? hands?$/i)) && !/\bcards?\b|\bexcept\b|\bchosen\b|\bchoice\b|\battached\b|\bkicked\b|\bnot\b|\bplus\b|\bthose\b/i.test(m[1])) {
    const r = compile(`Destroy all ${m[1]}.`, { sourceName });
    const e = r.effects[0];
    if (ok(r) && r.effects.length === 1 && !r.requirements.length && e.kind === 'zone-each' && e.destroy && e.to === 'graveyard')
      return { effects: [{ ...e, to: 'hand', destroy: false }], requirements: [] };
    return null;
  }

  // "Return six target nonland permanents to their owners' hands." / "Return up to three target artifacts and/or creatures to …"
  if ((m = t.match(new RegExp(`^return (up to )?(${COUNT_WORDS}) target (.+?) to their owners'? hands?$`, 'i')))) {
    const n = num(m[2]);
    if (!n || n > 10) return null;
    const what = m[3].replace(/ and\/or /gi, ' or ');
    if (/\b(?:you|opponent|opponents|your|that|different|share|with|without|an? )\b|\bnon-/i.test(what)) return null;   // (a hyphenated "non-Spacecraft" is not a word the target check knows)
    const single = what.replace(/ies\b/g, 'y').replace(/s\b/g, '');   // creatures -> creature, permanents -> permanent
    const bind = `multi${reqCount}`;
    return { effects: [{ kind: 'bounce-many', bind }],
      requirements: [{ kind: 'multi-target', bind, scope: `target ${single}`, min: m[1] ? 0 : n, max: n, label: `Choose ${m[1] ? 'up to ' : ''}${m[2]} ${what}` }] };
  }

  // "Whenever a creature deals combat damage to one of your opponents, its controller may draw a card." (Edric)
  // "its controller" is the controller of the creature the event is about (eventController), not the damaged player.
  if ((m = t.match(/^(?:its|that creature'?s|that permanent'?s) controller may draw a card$/i))) {
    const bind = `theyMay${reqCount}`;
    return { effects: [{ kind: 'condition', test: 'chosen', bind, skip: 1 }, { kind: 'draw', scope: 'you', amount: 1, forPlayerBind: 'eventController' }],
      requirements: [{ kind: 'b49-they-may', bind, playerBind: 'eventController', label: 'Draw a card?', biggest: false }] };
  }

  // "Add {R} or {G}." — one mana, of a colour the player chooses from those named.
  if ((m = t.match(/^add (\{[WUBRG]\}(?:, \{[WUBRG]\},?)? or \{[WUBRG]\})$/i))) {
    const named = [...m[1].matchAll(/\{([WUBRG])\}/g)].map(x => x[1].toUpperCase());
    if (new Set(named).size !== named.length || named.length < 2) return null;
    const bind = `manaColor${reqCount}`;
    return { effects: [{ kind: 'add-mana', amount: 1, color: null, colorBind: bind }],
      requirements: [{ kind: 'color', bind, includeColorless: false, exclude: ['W', 'U', 'B', 'R', 'G'].filter(x => !named.includes(x)), label: `Add ${named.map(x => `{${x}}`).join(' or ')}` }] };
  }

  // "Put a +1/+1 counter on each Frog, Rabbit, Raccoon, or Squirrel you control that entered the battlefield this turn." (a list of types)
  if ((m = t.match(/^([Pp]ut (?:a|an|one|two|three|\d+) [^ ]+ counters? on each) ((?:other )?[A-Z][a-z]+(?:,? (?:and\/or |or |and )?[A-Z][a-z]+)+) you control( that entered the battlefield this turn)?$/))) {
    if (/^(?:other )?[A-Z][a-z]+ or [A-Z][a-z]+$/.test(m[2])) return null;   // already the form the older reader knows (and keeps this from calling itself)
    if (/\band\b(?!\/or)/.test(m[2].replace(/^other /, ''))) return null;   // "A and B" would mean something that is both
    const kinds = m[2].replace(/^other /, '').split(/,? (?:and\/or |or )?/).filter(Boolean);
    if (kinds.length < 2) return null;
    const lower = kinds.map(k => k.toLowerCase()), other = m[2].startsWith('other ') ? 'other ' : '';
    // read with the first two types (the reader knows two), then name them all: the filter takes "a or b or c"
    const r = compile(`${m[1]} ${other}${kinds[0]} or ${kinds[1]} you control${m[3] ? ' that entered this turn' : ''}.`, { sourceName });
    const e = r.effects[0], two = `${lower[0]} or ${lower[1]}`;
    return ok(r) && r.effects.length === 1 && e.kind === 'counter-each' && !r.requirements.length && String(e.filter).startsWith(two)
      ? { effects: [{ ...e, filter: lower.join(' or ') + String(e.filter).slice(two.length) }], requirements: [] } : null;
  }

  // "… you create a Treasure token for each artifact that player controls." (Cavern-Hoard Dragon): the count is read like "gain 1 life for each …".
  if ((m = t.match(/^(?:you )?create (a|an) ([A-Z][a-z]+) tokens? for each (.+? (?:that player|defending player|that opponent) controls)$/i))) {
    const count = compile(`You gain 1 life for each ${m[3]}.`, { sourceName }), tok = compile(`Create ${m[1]} ${m[2]} token.`, { sourceName });
    if (ok(count) && count.effects.length === 2 && count.effects[0].kind === 'set-x' && count.effects[1].kind === 'life' && !count.requirements.length
      && ok(tok) && tok.effects.length === 1 && tok.effects[0].kind === 'create-token' && !tok.requirements.length)
      return { effects: [count.effects[0], { ...tok.effects[0], amount: 'X' }], requirements: [] };
    return null;
  }
  // "Untap all Merfolk you control." / "Untap each other Myr you control." / "Untap all creatures and lands." (every player's)
  if ((m = t.match(/^[Uu]ntap (all|each) (other )?([A-Z][A-Za-z-]+) you control$/))) {
    const w = m[3].replace(/s$/, '');
    if (/^(?:creature|artifact|land|permanent|enchantment)$/i.test(w) || /^(?:Spirit|Species|Nonland)$/.test(w)) return null;
    return { effects: [{ kind: 'b120A-untap-each', scope: 'you', filter: `permanent|anysub:${w}`, other: !!m[2] }], requirements: [] };
  }
  if (/^untap all creatures and lands$/i.test(t)) return { effects: [{ kind: 'b120A-untap-each', scope: 'all', filter: 'creature' }, { kind: 'b120A-untap-each', scope: 'all', filter: 'land' }], requirements: [] };

  // "Target attacking Pirate you control gets +1/+1 and gains deathtouch until end of turn." (the type word is read as a creature type)
  if ((m = t.match(/^([Aa]nother )?[Tt]arget attacking ([A-Z][A-Za-z-]+) (you control )?(gets .+)$/))) {
    const r = compile(`Target attacking creature ${m[3] || ''}${m[4]}.`, { sourceName });
    const q = r.requirements[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'target' || !/^target attacking creature( you control)?$/.test(q.scope) || !onlyKinds(r, ['pump', 'grant-keyword'])) return null;
    return { effects: r.effects, requirements: [{ ...q, scope: `target ${m[2].toLowerCase()} creature${m[3] ? ' you control' : ''} attacking`, ...(m[1] ? { notSource: true } : {}), label: `${m[1] ? 'another ' : ''}target attacking ${m[2]}${m[3] ? ' you control' : ''}` }] };
  }

  // "Target artifact gains indestructible until end of turn." (Slobad): read as a creature, then the target is narrowed to an artifact
  if ((m = t.match(/^target artifact gains ([a-z ]+) until end of turn$/i))) {
    const r = compile(`Target creature gains ${m[1]} until end of turn.`, { sourceName });
    const q = r.requirements[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'target' || q.scope !== 'target creature' || !onlyKinds(r, ['grant-keyword'])) return null;
    return { effects: r.effects, requirements: [{ ...q, scope: 'target artifact', label: 'target artifact' }] };
  }

  // "you scry 2." inside a trigger
  if ((m = t.match(/^you scry (\d+)$/i))) {
    const r = compile(`Scry ${m[1]}.`, { sourceName });
    return ok(r) ? { effects: r.effects, requirements: r.requirements } : null;
  }
  return null;
}

/** Runs the effect kinds made above. */
export function applyB120A(game, controllerId, effect, bindings, notes) {
  if (effect.kind === 'b120A-untap-each') {
    const players = effect.scope === 'all' ? game.players.filter(p => !p.eliminated) : game.players.filter(p => p.playerId === controllerId);
    let n = 0;
    for (const p of players) for (const c of p.deck?.battlefield || []) {
      if (effect.other && c.instanceId === bindings.sourceId) continue;
      if (!c.tapped || !cardMatchesFilter(game, c, effect.filter || 'permanent')) continue;
      setTapped(c, false); n++;
    }
    notes.push(`${n} permanent${n === 1 ? '' : 's'} untap.`);
    return true;
  }
  return false;
}
