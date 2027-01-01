// Phase 14 batch 101 (agent A): library searches the batch 92 reader left by hand.
// A search is read only when its WHOLE wording is understood; otherwise null (the card stays by hand).
// This file imports nothing from the game (library-search.js loads it): game functions come in through `H`.
import { CREATURE_TYPES } from '../data/creature-types.js';
import { specB212A, resolveSpecB212A, compileB212A, compileSeqB212A, gatherB212A, applyB212A } from './effects-b212A.js';   // b115X: b212A (hooked through this file)
export { specB212A, compileB212A, compileSeqB212A, gatherB212A, applyB212A };

const COUNTS = { any: 1, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const CARD_TYPES = ['artifact', 'creature', 'enchantment', 'instant', 'sorcery', 'land', 'planeswalker', 'permanent'];
const SUPERTYPES = ['basic', 'legendary', 'snow'];
const SUBTYPES = new Set([...CREATURE_TYPES, 'Equipment', 'Vehicle', 'Aura', 'Saga', 'Shrine', 'Curse', 'Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Desert', 'Gate', 'Cave', 'Town', 'Lesson', 'Arcane', 'Trap']);
const COLORS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const KEYWORDS = ['defender', 'flash', 'flying'];
const BASIC_TYPES = /\b(?:Plains|Island|Swamp|Mountain|Forest)\b/;

// ---------- the card words ----------
/** "nonlegendary green creature", "red or white instant", "creature, instant, or sorcery", "Spider Hero" → alternatives, or null. */
function alternatives(phrase) {
  let words = String(phrase || '').trim();
  if (!words) return [{ all: [] }];
  let colors = null;
  const two = words.match(/^(white|blue|black|red|green) or (white|blue|black|red|green) (.+)$/);
  if (two) { colors = [COLORS[two[1]], COLORS[two[2]]]; words = two[3]; }
  const shared = { all: [], not: [] };
  // Adjectives in front of the whole list.
  for (;;) {
    const m = words.match(/^(white|blue|black|red|green|colorless|basic|nonlegendary|nonland|noncreature|non-[A-Z][a-z]+) (?=\S)/);
    if (!m) break;
    const w = m[1];
    if (COLORS[w]) { if (colors) return null; colors = [COLORS[w]]; }
    else if (w === 'colorless') shared.colorless = true;
    else if (w === 'basic') shared.all.push('basic');
    else if (w.startsWith('non-')) { if (!CREATURE_TYPES.includes(w.slice(4))) return null; shared.not.push(w.slice(4)); }
    else shared.not.push(w.slice(3));
    words = words.slice(m[0].length);
  }
  if (COLORS[words]) return colors ? null : [{ ...shared, colors: [COLORS[words]] }];
  if (words === 'nonlegendary') return [{ ...shared, colors, not: [...shared.not, 'legendary'] }];
  const alts = words.split(/,\s*(?:and\/or |or )?|\s+(?:and\/or|or)\s+/).map(a => a.split(' ').filter(Boolean));
  const known = w => CARD_TYPES.includes(w) || SUPERTYPES.includes(w) || SUBTYPES.has(w);
  if (alts.some(a => !a.length || !a.every(known))) return null;
  // "a Dragon or Angel creature card": the card type after the last subtype belongs to all of them.
  const last = alts[alts.length - 1];
  if (alts.length > 1 && last.length === 2 && SUBTYPES.has(last[0]) && CARD_TYPES.includes(last[1]) && alts.slice(0, -1).every(a => a.length === 1 && SUBTYPES.has(a[0])))
    for (const a of alts.slice(0, -1)) a.push(last[1]);
  return alts.map(a => ({ ...shared, all: [...shared.all, ...a], colors }));
}

export function fitsB211A(alts) {
  return d => {
    const t = String(d?.typeLine || '').split(' // ')[0];
    const changeling = /\bchangeling\b/i.test(d?.oracleText || '');
    const has = w => {
      if (w === 'permanent') return !/\b(?:Instant|Sorcery)\b/i.test(t);
      if (new RegExp(`\\b${w}\\b`, 'i').test(t)) return true;
      return changeling && CREATURE_TYPES.includes(w);
    };
    const colors = d?.colors || [];
    const keyword = k => (d?.keywords || []).some(x => String(x).toLowerCase() === k);
    return !!d && alts.some(a => (a.all || []).every(has)
      && !(a.not || []).some(has)
      && (!a.colors || a.colors.some(c => colors.includes(c)))
      && (!a.colorless || !colors.length)
      && (!a.kw || keyword(a.kw))
      && (!a.basicType || BASIC_TYPES.test(t)));
  };
}

// ---------- the whole search sentence ----------
const NUMBER = '(\\d+)';
/** `text` is already cleaned by library-search.js (no reminder text or cost lines). Returns a spec or null. */
export function specB211A(text, { clause = false } = {}) {
  let rest = String(text || '');
  const whole = rest;
  const eat = re => { const m = rest.match(re); if (m) rest = rest.slice(m[0].length); return m; };
  const head = eat(/^(you may |You may )?[Ss]earch your library( and\/or graveyard)? for (up to (?:one|two|three|four|five|six|seven)|a|an|two|three|four|five|six|seven|any number of|any(?= card)) /);
  if (!head) return null;
  const graveyard = !!head[2];
  if (graveyard && !clause) return null;   // moving cards out of a graveyard goes through the compiled effects
  const countWord = head[3].toLowerCase(), upTo = countWord.startsWith('up to '), anyNumber = countWord === 'any number of';
  const count = anyNumber ? 99 : COUNTS[countWord] || COUNTS[countWord.slice(6)];
  const noun = eat(/^((?:[A-Za-z][A-Za-z'-]*(?:,? (?:and\/or |or )?|, ))*?)cards?\b/);
  if (!noun) return null;
  let alts = alternatives(noun[1]);
  if (!alts) return null;
  let label = `${noun[1]}card`;
  const bare = !noun[1];
  let m;
  if ((m = eat(/^ or a card with (flash)\b/))) { alts = [...alts, { all: [], kw: m[1] }]; label += m[0]; }
  else if ((m = eat(/^(?: or(?: an?)?) ((?:[A-Za-z'-]+ )+?)cards?\b/))) {
    const more = alternatives(m[1]);
    if (!more || bare) return null;
    alts = [...alts, ...more];
    label += m[0];
  }
  const extra = {};
  if ((m = eat(/^ that shares a creature type with the sacrificed creature and has mana value equal to 1 plus that creature's mana value/))) {
    extra.mvDyn = { src: 'sacrificedManaValue', plus: 1, cmp: 'eq' }; extra.sharesSacrificedType = true; label += m[0];
  } else if ((m = eat(/^ with mana value X or less, where X (?:is|equals) (\d+) plus the sacrificed creature's mana value/))) {
    extra.mvDyn = { src: 'sacrificedManaValue', plus: Number(m[1]), cmp: 'le' }; label += m[0];
  } else if ((m = eat(/^ with mana value X or less(?=[,.]| and )/))) {
    extra.mvDyn = { src: 'X', cmp: 'le' }; label += m[0];
  } else if ((m = eat(/^ with mana value equal to (1 plus )?the sacrificed (?:creature|artifact)'s mana value/))) {
    extra.mvDyn = { src: 'sacrificedManaValue', plus: m[1] ? 1 : 0, cmp: 'eq' }; label += m[0];
  } else if ((m = eat(/^ with mana value less than or equal to (the number of lands you control|your devotion to black|the number of creature cards in your graveyard)/))) {
    extra.mvDyn = { src: /lands/.test(m[1]) ? 'lands' : /devotion/.test(m[1]) ? 'devotionB' : 'graveyardCreatures', cmp: 'le' }; label += m[0];
  } else if ((m = eat(/^ with mana value less than (?!That\b|This\b)[A-Z][a-z]+'s power/))) {
    extra.mvDyn = { src: 'sourcePower', plus: -1, cmp: 'le' }; label += m[0];
  } else if ((m = eat(new RegExp(`^ with mana value ${NUMBER}( or less| or greater)?(?=[,.]| and )`)))) {
    extra.mvLimit = { n: Number(m[1]), cmp: /less/.test(m[2] || '') ? 'le' : /greater/.test(m[2] || '') ? 'ge' : 'eq' }; label += m[0];
  } else if ((m = eat(/^ with (defender)\b/))) {
    alts = alts.map(a => ({ ...a, kw: m[1] })); label += m[0];
  } else if ((m = eat(/^ with a basic land type/))) {
    alts = alts.map(a => ({ ...a, basicType: true })); label += m[0];
  } else if (bare && (m = eat(/^ named ([A-Z][A-Za-z'’ -]*?)(?=, (?:reveal|put|then)\b| and put\b)/))) {
    if (/ card named | and\/or | or /.test(m[1])) return null;
    extra.named = m[1]; label += m[0];
  }
  eat(/^(?:,| and)? reveal (?:it|that card|them|those cards|the card)/);
  let destination = null, entersTapped = false, shuffled = false;
  if ((m = eat(/^(?:,| and|\.)? (?:and )?[Pp]ut (?:it|that card|them|those cards|the card|the cards) (into your hand|onto the battlefield( tapped)?)/))) {
    destination = /battlefield/.test(m[1]) ? 'battlefield' : 'hand';
    entersTapped = !!m[2];
    if (destination === 'battlefield' && (m = eat(/^ with an additional \+1\/\+1 counter on it/))) {
      if (!clause || count !== 1) return null;
      extra.plusCounter = true;
    }
  } else if (clause && eat(/^(?:,| and)? (?:and )?put (?:it|that card|them|those cards|the card) into your graveyard/)) {
    destination = 'graveyard';
  } else if (count === 1 && eat(/^,? (?:then )?shuffle(?: your library)?,? and put (?:it|that card|the card) on top(?: of (?:your library|it))?/)) {
    destination = 'library'; shuffled = true;
  } else return null;
  if (!shuffled && eat(/^(?:, then|, and then|,|\. [Tt]hen| then|\.)? [Ss]?[Hh]?shuffle(?: your library)?/)) shuffled = true;
  if (!shuffled && eat(/^(?:, then|\. Then| then) shuffle(?: your library)?/)) shuffled = true;
  eat(/^\./);
  if (graveyard) {
    if (eat(/^ ?If you search your library this way, shuffle\.?/)) shuffled = true;
    extra.zones = ['library', 'graveyard'];
  }
  if (!shuffled && !clause) return null;
  if (rest.trim()) return null;
  return {
    text: whole, destination, entersTapped, filterKey: 'b211A', b211A: alts, label: label.trim(),
    count, split: false, exact: !upTo && !anyNumber && count > 1, anyNumber, ...extra,
    optional: upTo || anyNumber || !!head[1],
    shuffle: shuffled, untapIfLandsAtLeast: 0
  };
}

// ---------- values known only as the search happens ----------
/** Turns spec.mvDyn into a number. A value that is not known matches nothing (never "any card"). */
export function resolveSpecB211A(spec, game, playerId, bindings = {}, H = {}) {
  if (spec?.dynB212A) return resolveSpecB212A(spec, game, playerId, bindings);   // b115X: b212A
  if (!spec?.mvDyn) return spec;
  const { src, plus = 0, cmp } = spec.mvDyn;
  const me = (game.players || []).find(p => p.playerId === playerId);
  const def = c => game.cardDefinitions?.[c.definitionId];
  const sourceCard = () => (game.players || []).flatMap(p => p.deck.battlefield || []).find(c => c.instanceId === bindings.sourceId);
  let v = null;
  if (src === 'X') v = bindings.X;
  else if (src === 'sacrificedManaValue') v = bindings.sacrificedManaValue;
  else if (src === 'lands') v = (me?.deck.battlefield || []).filter(c => /\bLand\b/.test(def(c)?.typeLine || '')).length;
  else if (src === 'devotionB') v = (me?.deck.battlefield || []).reduce((n, c) => n + (String(def(c)?.manaCost || '').split(' // ')[0].match(/\{[^}]*B[^}]*\}/g) || []).length, 0);
  else if (src === 'graveyardCreatures') v = (me?.deck.graveyard || []).filter(c => /\bCreature\b/.test(def(c)?.typeLine || '')).length;
  else if (src === 'sourcePower') { const c = sourceCard(); v = c && H.power ? H.power(c, def(c), game) : null; }
  const known = v !== null && v !== undefined && Number.isFinite(Number(v));
  const out = { ...spec, mvDyn: null, mvLimit: known ? { n: Number(v) + plus, cmp } : { any: [] } };
  if (spec.sharesSacrificedType) {
    // "Creature — Human Wizard": the subtypes after the dash. A changeling on either side shares any creature type.
    const subs = String(bindings.sacrificedTypeLine || '').split(' // ')[0].split('—')[1] || '';
    const types = CREATURE_TYPES.filter(t => new RegExp(`(?:^|\\s)${t}(?:\\s|$)`).test(subs));
    const allTypes = !!bindings.sacrificedDefB181B && /\bchangeling\b/i.test(bindings.sacrificedDefB181B.oracleText || '');
    out.b211A = (allTypes ? CREATURE_TYPES : types).flatMap(t => spec.b211A.map(a => ({ ...a, all: [...a.all, t] })));
  }
  return out;
}

// ---------- compiled forms: several cards with their own words or places, and the sentences around a search ----------
const SLOT_END = /(?:, |,? and )(?:reveal (?:them|those cards)(?:, | and |, and ))?put (?:them|those cards) (into your hand|onto the battlefield(?: tapped)?|into your graveyard)$/i;
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);

function part(texts, reqCount, H, { optional = false, labels = null } = {}) {
  const effects = [], requirements = [];
  for (const t0 of texts) {
    const t = t0.replace(/where X is /i, 'where X equals ');   // the compiler flags any effect that still says "where X is"
    const spec = H.librarySearchSpec(optional ? `You may ${lower(t)}` : t, { clause: true });
    if (!spec) return null;
    const bind = `search${reqCount + requirements.length}`, text = optional ? `You may ${lower(t)}` : t;
    requirements.push({ kind: 'library-search', bind, text, label: labels?.[requirements.length] || spec.label });
    effects.push({ kind: 'library-search', bind, text });
  }
  return { effects, requirements };
}

/** "a Forest card and a Plains card, put them onto the battlefield tapped": one search per card. */
function slots(c, reqCount, H) {
  const end = c.match(SLOT_END);
  if (!end) return null;
  const head = c.slice(0, end.index).match(/^(you may )?search your library for ((?:a|an) .+)$/i);
  if (!head) return null;
  const words = head[2].split(/(?:,? and\/or |,? and |, )(?=(?:a|an) )/);
  if (words.length < 2 || !words.every(w => /^(?:a|an) [A-Za-z -]*?card$/.test(w))) return null;
  const dest = end[1].toLowerCase();
  return part(words.map(w => `Search your library for ${w}, put it ${dest}`), reqCount, H, { optional: !!head[1] || / and\/or /.test(head[2]) });
}

export function compileB211A(c0, reqCount, H) {
  const c = String(c0 || '').trim().replace(/\.$/, '');
  let m;
  if (/^If you search your library this way, shuffle$/i.test(c)) return { effects: [{ kind: 'shuffle' }], requirements: [] };
  if (/^An opponent gains control of this (?:artifact|creature|enchantment|permanent|land)$/i.test(c)) {
    const bind = `b211Aopp${reqCount}`;
    return { effects: [{ kind: 'b211A-give', bind }], requirements: [{ kind: 'b211A-opp', bind, label: 'Which opponent gets it?' }] };
  }
  if (!/search your library/i.test(c)) return null;
  if ((m = c.match(/^(.*search your library for .+?), discard a card at random$/i))) {
    const got = part([m[1]], reqCount, H);
    return got ? { effects: [...got.effects, { kind: 'b101-discard-random', amount: 1 }], requirements: got.requirements } : null;
  }
  const many = slots(c, reqCount, H);
  if (many) return many;
  // The readers' general search skips "and/or graveyard" and "any number of": both are read here, exactly.
  if (/search your library and\/or graveyard|search your library for any number of/i.test(c)) {
    const spec = H.librarySearchSpec(c, { clause: true });
    if (spec && (spec.zones || spec.anyNumber)) return part([c], reqCount, H);
  }
  return null;
}

/** Sentences read together. `parts`: what came before. Returns { part, consumed } or null. */
export function compileSeqB211A(clauses, i, { parts = [] }, H) {
  const clean = x => String(x || '').replace(/\([^()]*\)/g, '').trim().replace(/\.$/, '');
  // "…, then shuffle" may be part of the sentence: it comes off here and is put back as its own step.
  const cut = x => { const m = x.match(/^(.*?)(?:,? then shuffle)$/i); return m ? { s: m[1], shuffle: true } : { s: x, shuffle: false }; };
  const a = cut(clean(clauses[i])), b = cut(clean(clauses[i + 1])), c0 = a.s, c1 = b.s;
  const reqCount = parts.flatMap(p => p.requirements || []).length;
  const done = (got, consumed, shuffle) => (got ? { part: { effects: [...got.effects, ...(shuffle ? [{ kind: 'shuffle' }] : [])], requirements: got.requirements, unsupported: [] }, consumed } : null);
  let m;
  // Kicked Aang's Journey (the sentence is only there when it was kicked): "… If this spell was kicked, instead search your
  // library for a basic land card and a Shrine card. Reveal those cards, put them into your hand"
  if (/^search your library for a [A-Za-z -]*?card$/i.test(c0) && (m = c1.match(/^If this spell was kicked, instead (search your library for a .+)$/i))) {
    const d = cut(clean(clauses[i + 2]));
    if (/^Reveal those cards, put them into your hand$/i.test(d.s)) return done(slots(`${m[1]}, ${lower(d.s)}`, reqCount, H), 3, d.shuffle);
  }
  // Kicked The Five Doctors: the cards go onto the battlefield instead.
  if (/^search your library and\/or graveyard for .+, reveal them, and put them into your hand$/i.test(c0) && /^If you search your library this way, shuffle$/i.test(c1)
    && /^If this spell was kicked, put those cards onto the battlefield instead of putting them into your hand$/i.test(clean(clauses[i + 2])))
    return done(part([c0.replace(/, reveal them, and put them into your hand$/i, ', reveal them, and put them onto the battlefield')], reqCount, H), 3, true);
  // "Sacrifice any number of lands. Search your library for up to that many land cards, put them onto the battlefield tapped"
  if (/^Sacrifice any number of lands$/i.test(c0) && /^Search your library for up to that many land cards, put them onto the battlefield tapped$/i.test(c1)) {
    const bind = `b211Ascape${reqCount}`;
    return done({ effects: [{ kind: 'b211A-scape', bind }], requirements: [{ kind: 'b211A-scape', bind, label: 'Sacrifice any number of lands' }] }, 2, b.shuffle);
  }
  if (!/^(?:you may )?search your library/i.test(c0) || !c1) return null;
  // "Delirium — If …, instead search your library for …": the condition is checked as the search happens.
  if ((m = c1.match(/^(?:[A-Z][A-Za-z ]+ — )?If (.+?), instead (search your library for .+)$/i))) {
    const got = part([c0], reqCount, H), cond = H.parseCondition(m[1]);
    // Only conditions that can be checked before the spell applies anything (the search is chosen then).
    if (cond && !['b110-gy-types', 'graveyard-count', 'control'].includes(cond.test) && !(cond.test === 'b113-cast-from' && cond.zone === 'graveyard')) return null;
    const alt = m[2].charAt(0).toUpperCase() + m[2].slice(1);
    if (!got || !cond || !H.librarySearchSpec(alt, { clause: true })) return null;
    got.requirements[0].altText = alt; got.requirements[0].cond = cond;
    const shuffle = a.shuffle || /^(?:then )?shuffle$/i.test(clean(clauses[i + 1]));
    return done(got, 2, shuffle || b.shuffle);
  }
  // Two places: "… up to two creature cards and reveal them. Put one into your hand and the other into your graveyard."
  if ((m = c0.match(/^search your library for (up to two ([A-Za-z -]*?)cards and reveal them|two cards)$/i)) && /^Put one into your hand and the other into your graveyard$/i.test(c1)) {
    const noun = m[2] || '', one = `Search your library for a ${noun}card, put it`;
    return done(part([`${one} into your hand`, `${one} into your graveyard`], reqCount, H, { optional: /^up to/i.test(m[1]), labels: [`${noun}card for your hand`, `${noun}card for your graveyard`] }), 2, b.shuffle);
  }
  if ((m = c0.match(/^search your library for up to (two|three) ([A-Za-z -]*?)cards and reveal them$/i))) {
    const to = c1.match(/^Put (one|two) of them onto the battlefield tapped and the other into your hand$/i);
    const total = m[1].toLowerCase() === 'three' ? 3 : 2;
    if (!to || COUNTS[to[1].toLowerCase()] !== total - 1) return null;
    const noun = m[2], one = `Search your library for a ${noun}card, put it`;
    const texts = [...Array(total - 1).fill(`${one} onto the battlefield tapped`), `${one} into your hand`];
    return done(part(texts, reqCount, H, { optional: true, labels: texts.map(t => `${noun}card ${/hand$/.test(t) ? 'for your hand' : 'to put onto the battlefield tapped'}`) }), 2, b.shuffle);
  }
  // The place named in the next sentence: "Put that card onto the battlefield", "Put those cards into your graveyard".
  if (/^(?:Reveal those cards, put them into your hand|Put (?:that card|those cards) (?:onto the battlefield(?: tapped)?|into your graveyard))$/i.test(c1)) {
    const joined = `${c0}, ${lower(c1)}`;
    const many = slots(joined, reqCount, H);
    if (many) return done(many, 2, b.shuffle);
    if (H.librarySearchSpec(joined, { clause: true })) return done(part([joined], reqCount, H), 2, b.shuffle);
  }
  return null;
}

/** The searched card is chosen before any effect applies, so a search that counts from "the sacrificed creature" works only
 *  when the sacrifice was a cost. One made by the same effect (Vivien on the Hunt +2) stays by hand. */
export function lateSacrificeB211A(effects) {
  return (effects || []).some(e => /^sacrifice/.test(e.kind)) && effects.some(e => e.kind === 'library-search' && /sacrificed/i.test(e.text || ''));
}

// ---------- asking and doing ----------
export function gatherB211A(game, ctx, req, bindings, ask, key, title, base, util) {
  const { player } = ctx;
  if (req.kind === 'b211A-opp') {
    const opps = game.players.filter(p => !p.eliminated && p.playerId !== player.playerId);
    bindings[req.bind] = opps.length <= 1 ? opps[0]?.playerId || null : ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: req.label, options: opps.map(p => ({ id: p.playerId, label: p.displayName })) }));
    return true;
  }
  if (req.kind === 'b211A-scape') {
    const option = c => util.cardOption(game, c, player, util.defOf(game, c)?.typeLine || '');
    const mine = (player.deck.battlefield || []).filter(c => /\bLand\b/.test(util.defOf(game, c)?.typeLine || ''));
    const gone = mine.length ? [].concat(ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', title, prompt: 'Sacrifice any number of lands.', options: mine.map(option), min: 0, max: mine.length })) || []) : [];
    const rows = (player.deck.remainingLibrary || []).filter(c => /\bLand\b/.test(util.defOf(game, c)?.typeLine || ''));
    const found = gone.length && rows.length ? [].concat(ask(`${key}:search`, () => ({ ...base, cancellable: false, private: true, kind: 'choose-many', title: `${ctx.sourceName} — search your library`, prompt: `Choose up to ${gone.length} land card${gone.length === 1 ? '' : 's'} (you may choose none).`, options: rows.map(option), min: 0, max: Math.min(gone.length, rows.length), searchable: true })) || []) : [];
    bindings[req.bind] = { gone, found };
    return true;
  }
  return false;
}

export function applyB211A(game, controllerId, effect, bindings, notes, H) {
  if (effect.kind === 'b211A-give') {
    const to = bindings[effect.bind];
    if (to && bindings.sourceId && H.locate(game, bindings.sourceId)?.zone === 'battlefield')
      H.applyEffectsUnsafe(game, controllerId, [{ kind: 'gain-control', targetId: bindings.sourceId, controllerId: to }], bindings);
    return true;
  }
  if (effect.kind === 'b211A-scape') {
    const me = game.players.find(p => p.playerId === controllerId), got = bindings[effect.bind] || { gone: [], found: [] };
    let sacrificed = 0;
    for (const id of got.gone) {
      if (H.locate(game, id)?.zone !== 'battlefield') continue;
      H.moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: H.emit });
      sacrificed++;
    }
    const found = got.found.filter(id => me.deck.remainingLibrary.some(c => c.instanceId === id)).slice(0, sacrificed);
    for (const id of found) H.moveCard(game, id, 'battlefield', { controllerId, tapped: true, onEvent: H.emit });
    notes.push(`${me.displayName} sacrifices ${sacrificed} land${sacrificed === 1 ? '' : 's'} and finds ${found.length}.`);
    H.emit({ type: 'library-searched', playerId: controllerId, controllerId });
    return true;
  }
  return false;
}
