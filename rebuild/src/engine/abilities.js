import { staticB215A } from './effects-b215A.js';   // b215A
import { searchSpecExact } from '../game/library-search.js';   // b202S
import { DISCARD_LINE_B209A } from './effects-b209A.js';   // b209A
import { stripHandAbilityB207B } from './effects-b207B.js';   // b207B
import { isCaseB204C, parseToSolveB204C, caseGapsB204C } from './cases-b204C.js';   // b204C
import { staticB198C } from './effects-b198C.js';   // b198C
import { expandShortNameB125C } from './effects-b125C.js';   // batch 15 review: trigger texts use the expanded short name, so static lines must too
// Commander Companion V0.7.27 capability classifier.
// No supported player-facing action may resolve as a no-op.
import { isLeadAnthemB177A } from './effects-b177A.js';   // b177A
import { parseActivatedAbilities } from './rules.js';
import { tierModeB203C, kickerPairB203C } from './effects-b203C.js';   // b203C
import { dieTableReadB204A } from './effects-b204A.js';   // b204A
import { attachForEachExpr } from '../game/attachments.js';   // batch 74 review
import { isTextSwapLine } from './text-box.js';
import { isEntryLine, isEntryStatic } from './entry.js';
import { anchorAllTriggersB180B, anchorLinesB180B } from './effects-b180B.js';   // b180B
import { activationOnlyB64R } from './activation-b64r.js';   // batch 64 review
import { STATIC_B190A } from './effects-b190A.js';   // b190A
import { STATIC_B201A } from './effects-b201A.js';   // b201A
import { STATIC_B191B } from './effects-b191B.js';   // b191B
import { STATIC_B191C } from './effects-b191C.js';   // b191C
import { selfFlashKnownB177C } from './effects-b177C.js';   // batch 67 review
import { flashKnownB204B } from './effects-b204B.js';   // b204B
import { staticB205B } from './effects-b205B.js';   // b205B
import { compileEffectText } from './effects.js';
import { auditTriggers, parseTriggeredAbilities } from './triggers.js';
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
import { foldDieTablesB118C, hasUnreadDieTableB118C } from './effects-b118C.js';
function oracle(definition) { return foldDieTablesB118C(String(definition?.oracleText || '').replace(/\r/g, '')); }   // b118C: die tables folded onto the roll
export function asEntersChoiceSpec(definition) {
  const text = oracle(definition);
  let m;
  if ((m = text.match(/As (?:~|this [^,]+|[^,]+) enters(?: the battlefield)?, choose a color other than (white|blue|black|red|green)\.?/i)))
    return { kind: 'color', exclude: [COLOR[m[1].toLowerCase()]], prompt: `Choose a color other than ${m[1].toLowerCase()}.` };
  if ((m = text.match(/As (?:~|this [^,]+|[^,]+) enters(?: the battlefield)?, choose (white|blue|black|red|green) or (white|blue|black|red|green)\./i)))   // b124C: Mangara's Equity "choose black or red"
    return { kind: 'color', exclude: ['W', 'U', 'B', 'R', 'G'].filter(c => c !== COLOR[m[1].toLowerCase()] && c !== COLOR[m[2].toLowerCase()]), prompt: `Choose ${m[1].toLowerCase()} or ${m[2].toLowerCase()}.` };
  if (/As (?:~|this [^,]+|[^,]+) enters(?: the battlefield)?, choose a color and a creature type\./i.test(text))   // b209C: Volrath's Laboratory
    return { kind: 'color-and-type', prompt: 'Choose a color and a creature type.' };
  if (/As (?:~|this [^,]+|[^,]+) enters(?: the battlefield)?, choose a color\.?/i.test(text))
    return { kind: 'color', exclude: [], prompt: 'Choose a color.' };
  if (/As (?:~|this [^,]+|[^,]+) enters(?: the battlefield)?, choose a creature type\.?/i.test(text))
    return { kind: 'creature-type', prompt: 'Choose a creature type.' };
  if (/As (?:~|this [^,]+|[^,]+) enters(?: the battlefield)?, choose a (?:nonland )?card name\.?/i.test(text))   // b123C: "choose a nonland card name" (Silverquill Silencer) asks the same question
    return { kind: 'card-name', prompt: 'Choose a card name.' };
  if (/As (?:~|this [^,]+|[^,]+) enters(?: the battlefield)?, choose an opponent\.?/i.test(text))
    return { kind: 'opponent', prompt: 'Choose an opponent.' };
  if (/As (?:~|this [^,]+|[^,]+) enters(?: the battlefield)?, choose a player\.?/i.test(text))   // b165B: Stuffy Doll, Saskia the Unyielding (any player, you included)
    return { kind: 'player', prompt: 'Choose a player.' };
  // batch 25 review: "enters with your choice of a flying counter or a first strike counter on it" (Helica Glider, Boot Nipper), "… of a
  // +1/+1, first strike, or vigilance counter" (Denry Klin), "… of two different counters on it from among menace, deathtouch, and lifelink"
  // (Grimdancer): asked as it enters (ops.js), the counters are put on in transactions.js.
  const KC = '(?:\\+1\\/\\+1|flying|first strike|double strike|deathtouch|lifelink|menace|trample|vigilance|reach|hexproof|indestructible|haste)';
  if ((m = text.match(new RegExp(`enters(?: the battlefield)? with your choice of two different counters on it from among (${KC}), (${KC}),? and (${KC})\\.`, 'i'))))
    return { kind: 'counter-choice', options: [m[1], m[2], m[3]].map(x => x.toLowerCase()), pick: 2, prompt: 'Choose the counter it does NOT get (it gets the other two).' };
  if ((m = text.match(new RegExp(`enters(?: the battlefield)? with your choice of an? (${KC})(?: counter)?, (?:an? )?(${KC})(?: counter)?,? or (?:an? )?(${KC}) counter on it\\.`, 'i'))))
    return { kind: 'counter-choice', options: [m[1], m[2], m[3]].map(x => x.toLowerCase()), pick: 1, prompt: 'Choose the counter it enters with.' };
  if ((m = text.match(new RegExp(`enters(?: the battlefield)? with your choice of an? (${KC}) counter or an? (${KC}) counter on it\\.`, 'i'))))
    return { kind: 'counter-choice', options: [m[1], m[2]].map(x => x.toLowerCase()), pick: 1, prompt: 'Choose the counter it enters with.' };
  return null;
}
export function entersWithCountersSpec(definition) {
  const text = oracle(definition);
  const m = text.match(/enters(?: the battlefield)? with (a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+|X) ([A-Za-z0-9+\-/ ]+) counters? on (?:it|her|him)\b/i);   // b185B: "enters with a hexproof counter on her" (Leatherhead) put no counter
  if (/When you cast this spell, each player sacrifices X creatures\. This creature enters with/i.test(text)) return null;   // b185A: Gluttonous Hellkite counts them from the cast trigger
  if (m && /\bthat creature $/i.test(text.slice(0, m.index))) return null;   // b192A: Summon: Fenrir II is about another creature (Fenrir got an "additional +1/+1" counter)
  if (!m || /^different\b/i.test(m[2]))   // "two different counters on it from among …" is a counter-choice (asEntersChoiceSpec)
    return null;
  const words = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  return { counter: m[2].trim(), amount: /^\d+$/.test(m[1]) ? Number(m[1]) : (words[m[1].toLowerCase()] ?? m[1].toUpperCase()) };
}
export function modalSpellSpec(definition) {
  const text = oracle(definition).trim().replace(/^Devoid(?:\s*\([^)]*\))?\s*\n/i, '');   // b178B: a Devoid line before "Choose one —" (Consuming Sinkhole)
  // Spree: "+ {1} — mode" lines; one or more are chosen, each adding its cost (ops.js).
  const spree = [...text.matchAll(/(?:^|\n)\s*\+\s*((?:\{[^}]+\})+)\s*[—-]\s*([^\n]+)/g)];
  if (spree.length >= 2 && (/(?:^|\n)\s*Spree\b/i.test(String(definition?.oracleText || '')) || /^\s*\+\s*\{/.test(text))) {
    const modes = spree.map(x => x[2].trim());
    return { count: 1, oneOrMore: true, repeat: false, commanderBoth: false, modes, spreeCosts: spree.map(x => x[1]), compiledModes: modes.map(mode => compileEffectText(mode, { sourceName: definition?.name || 'Modal spell' })) };
  }
  // b182B: Tiered: "• Name — {cost} — text" lines; exactly one is chosen and its cost is added (ops.js, as for Spree).
  const tiered = /^Tiered\b/i.test(text) ? [...text.matchAll(/(?:^|\n)\s*•\s*[^\n—]+—\s*((?:\{[^}]+\})+)\s*—\s*([^\n]+)/g)] : [];
  if (tiered.length >= 2) {
    const modes = tiered.map(x => tierModeB203C(text, x[2].trim()));   // b203C
    return { count: 1, oneOrMore: false, repeat: false, commanderBoth: false, modes, spreeCosts: tiered.map(x => x[1]), compiledModes: modes.map(mode => compileEffectText(mode, { sourceName: definition?.name || 'Modal spell' })) };
  }
  // "Choose one —", "Choose one or more —" (Farewell), "Choose one. If you control a commander as you cast this
  // spell, you may choose both instead." (Jeska's Will, Akroma's Will).
  // "Choose three. You may choose the same mode more than once." (the Confluences)
  // b207B: Pyrrhic Strike "Choose one. If this spell's additional cost was paid, choose both instead." (both, not "may", when blight was paid)
  const paidB207B = text.replace(/^As an additional cost to cast this spell, you may blight \d+\.[^\n]*\n/i, '').replace(/^\s*\([^)]*\)\s*/, '');
  if (/^Choose one\. If this spell was blighted, choose both instead\./i.test(paidB207B) || (paidB207B !== text && /^Choose one\. If this spell's additional cost was paid, choose both instead\./i.test(paidB207B))) {
    const modes = [...paidB207B.matchAll(/(?:^|\n)•\s*([^\n]+)/g)].map(x => x[1].trim());
    return modes.length === 2 ? { count: 1, oneOrMore: false, repeat: false, commanderBoth: false, bothIfPaidB207B: true, modes, compiledModes: modes.map(mode => compileModeB134C(mode, definition?.name || 'Modal spell')) } : null;
  }
  // b215A: Wail of the Forgotten: "Descend 8 — Choose one. If there are eight or more permanent cards …, choose one or more instead."
  if (definition?.name === 'Wail of the Forgotten' && /^Descend 8 — Choose one\. If there are eight or more permanent cards in your graveyard as you cast this spell, choose one or more instead\.\s*\n/.test(text)) {
    const modes = [...text.matchAll(/(?:^|\n)•\s*([^\n]+)/g)].map(x => x[1].trim());
    return { count: 1, oneOrMore: false, repeat: false, commanderBoth: false, moreCondB213C: 'there are eight or more permanent cards in your graveyard', modes, compiledModes: modes.map(mode => compileModeB134C(mode, definition.name)) };
  }
  // b213C: Let's Play a Game: "Delirium — Choose one. If there are four or more card types …, choose one or more instead."
  if (/^Delirium — Choose one\. If there are four or more card types among cards in your graveyard, choose one or more instead\.\s*\n/i.test(text)) {
    const modes = [...text.matchAll(/(?:^|\n)•\s*([^\n]+)/g)].map(x => x[1].trim());
    return { count: 1, oneOrMore: false, repeat: false, commanderBoth: false, moreCondB213C: 'there are four or more card types among cards in your graveyard', modes, compiledModes: modes.map(mode => compileModeB134C(mode, definition?.name || 'Modal spell')) };
  }
  const repeat = /^Choose\s+\w+\.\s*You may choose the same mode more than once\./i.test(text);
  const m = repeat ? text.match(/^Choose\s+(one|two|three|four|five)\.\s*You may choose the same mode more than once\.()\s*([\s\S]+)$/i) : text.match(/^Choose\s+(one or more|one or both|one|two|three|four|five|\d+)\s*(?:[—-]|\.\s*(If (?:you control a commander|you control an artifact and an enchantment|an opponent has eight or more cards in their graveyard) as you cast this spell, you may choose both instead\.|If you control a Wizard as you cast this spell, you may choose two instead\.|If you descended this turn, you may choose both instead\.))\s*([\s\S]+)$/i);
  if (!m)
    return null;
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  const oneOrMore = /one or (?:more|both)/i.test(m[1]);   // b157C: "one or both" is one or more of two modes
  const count = oneOrMore ? 1 : Number(m[1]) || words[m[1].toLowerCase()] || 1;
  const bothCondB157C = m[2] && !/you control a commander/i.test(m[2]) ? m[2].match(/^If (.+?)(?: as you cast|, you may choose both)/i)?.[1] || null : null;   // b157C: the condition for "you may choose both instead"
  m[2] = m[3];
  const modes = [...text.matchAll(/(?:^|\n)•\s*([^\n]+)/g)].map(x => x[1].trim());
  if (!modes.length) {
    const tail = m[2].split(/\s*[;•]\s*/).map(x => x.trim()).filter(Boolean);
    modes.push(...tail);
  }
  return { count, oneOrMore, repeat, commanderBoth: !!m[2] && !oneOrMore && !bothCondB157C && /choose both/i.test(text), ...(bothCondB157C ? { bothCond: bothCondB157C } : {}), modes, compiledModes: modes.map(mode => compileModeB134C(mode, definition?.name || 'Modal spell')) };
}
// b134C: a mode with a name before its text ("Attack — Create a 2/2 white Knight creature token.", Battle Menu): read the text after the name when the whole line is not understood.
function compileModeB134C(mode, name) {
  const whole = compileEffectText(mode, { sourceName: name });
  if (whole.supported) return whole;
  const m = mode.match(/^[A-Z][A-Za-z'-]*,?(?: (?:[A-Z][A-Za-z'-]*|the|of|a|to|in|and|for),?){0,4} — ([A-Z].+)$/);   // b177A: names with a comma ("Temba, His Arms Wide —", Dathon and Picard at El-Adrel)
  //   // b170C: a hyphen in a mode name ("Two-Weapon Fighting —", Choose Your Weapon)   // b138A: "Lift the Curse —" (You Find a Cursed Idol)
  if (!m) return whole;
  const inner = compileEffectText(m[1], { sourceName: name });
  return inner.supported ? inner : whole;
}
export function activatedAbilitySupport(definition, ability) {
  if (!ability)
    return { supported: false, reasons: ['Ability is unavailable.'] };
  if (ability.manaAbility) {
    const chosen = /chosen color/i.test(ability.effect || '');
    if (ability.manaOptions?.length || chosen || /mana of any (?:color|type)|For each color among permanents you control, add one mana of that color/i.test(ability.effect || ''))
      return { supported: true, kind: 'mana', compiled: null, reasons: [] };
    return { supported: false, kind: 'mana', reasons: ['Mana output could not be determined from this Oracle text.'], guidedFallback: true };
  }
  // Other choices between two costs ("{2} or pay 2 life") are not automated; "Pay N life or {M}" is (rules.js costChoice, ops.js).
  if (!ability.costChoice && /\bPay \d+ life or \{|\{[^}]+\} or pay \d+ life/i.test(ability.cost || ''))
    return { supported: false, kind: 'effect', reasons: ['A choice between two costs is not automated.'], guidedFallback: true };
  // batch 72 review: a delayed "When you next cast …, search …" (Vivien, Monsters' Advocate −2) searched at once with no condition
  if (/^When you next cast\b/i.test(ability.effect || '') && /search your library/i.test(ability.effect || ''))
    return { supported: false, kind: 'effect', reasons: ['A search that waits for your next spell is not automated.'], guidedFallback: true };
  // batch 92 review: the plain search finds one card (more go to your hand); "any number of <type> cards" put onto the battlefield
  // found one card of any type (Realmbreaker, Ugin Eye of the Storms, Nissa): by hand until searches for several cards are read.
  if (/search your library for any number of/i.test(ability.effect || '') && !searchSpecExact(ability.effect) /* b115X: b211A reads some */ && !compileEffectText(ability.effect, { sourceName: definition?.name || 'Ability' }).supported)
    return { supported: false, kind: 'effect', reasons: ['A search for any number of cards is not automated.'], guidedFallback: true };
  if (definition?.name === 'Gnostro, Voice of the Crags' && ability.modes?.length && ability.modes.every(x => compileEffectText(x, { sourceName: definition.name }).supported)) return { supported: true, kind: 'effect', compiled: null, reasons: [] };   // b209A: ops.js asks the mode and compiles it
  // b215A: Three Bowls of Porridge: a modal ability whose modes are each chosen once (ops.js offers the open ones).
  if (definition?.name === 'Three Bowls of Porridge' && ability.modes?.length === 3 && ability.modes.every(m => compileEffectText(m, { sourceName: definition.name }).supported))
    return { supported: true, kind: 'modal', compiled: null, reasons: [] };
  // b209C: Triassic Egg: a modal activated ability (ops.js asks for the mode); supported when both modes compile.
  if (definition?.name === 'Triassic Egg' && ability.modes?.length === 2 && ability.modes.every(m => compileEffectText(m, { sourceName: definition.name }).supported))
    return { supported: true, kind: 'modal', compiled: null, reasons: [] };
  // b115X: b211A: "Sacrifice this creature and another green creature" (Magus of the Order): the second sacrifice is not paid by the game.
  if (/search your library/i.test(ability.effect || '') && /Sacrifice this [a-z]+ and another /i.test(ability.cost || ''))
    return { supported: false, kind: 'effect', noAmount: true, reasons: ['Part of the cost is not paid by the game.'], guidedFallback: true };
  if (searchSpecExact(ability.effect || ''))   // b202S: only a search read exactly; else compiled below or by hand
    return { supported: true, kind: 'search', compiled: null, reasons: [] };
  const compiled = compileEffectText(ability.effect, { sourceName: definition?.name || 'Ability' });
  return compiled.supported ? { supported: true, kind: 'effect', compiled, reasons: [] } : { supported: false, kind: 'effect', compiled, reasons: [`Effect resolver needs guided resolution for: ${(compiled.unsupported || []).join(' | ') || ability.effect}`], guidedFallback: true };
}
export function spellSupport(definition) {
  const type = String(definition?.typeLine || '');
  if (!/Instant|Sorcery/i.test(type))
    return { supported: true, kind: 'permanent', compiled: null, reasons: [] };
  const text = stripHandAbilityB207B(oracle(definition)).trim();   // b207B: a "Discard this card:" ability is not part of the spell
  if (!text)
    return { supported: true, kind: 'spell', compiled: { supported: true, effects: [], requirements: [], unsupported: [] }, reasons: [] };
  // BT safety gate: alternative-cost / alternate-zone keyword mechanics are not yet fully
  // automated. Detect them before generic compilation so Commander Companion never
  // silently treats a partial parse as a complete rules implementation. These spells
  // remain castable through the Guided Oracle resolver without risking a stuck stack.
  const alternate = text.match(/(?:^|\n)\s*(Overload|Kicker|Multikicker|Buyback|Flashback|Escape|Foretell|Dash|Evoke|Spectacle|Blitz|Cleave|Mutate)\b[^\n]*/im);
  if (alternate)
    return { supported: false, kind: 'alternate-cost', compiled: null, reasons: [`${alternate[1]} is not fully automated; use Guided Oracle resolution.`], guidedFallback: true };
  const modal = modalSpellSpec(definition);
  if (modal) {
    const bad = modal.compiledModes.filter(x => !x.supported);
    return bad.length ? { supported: false, kind: 'modal', compiled: null, modal, reasons: [`One or more modes need guided resolution: ${bad.flatMap(x => x.unsupported).join(' | ')}`], guidedFallback: true } : { supported: true, kind: 'modal', compiled: null, modal, reasons: [] };
  }
  if (/search your library for any number of/i.test(text) && !searchSpecExact(text) /* b115X: b211A */ && !compileEffectText(text, { sourceName: definition?.name || 'Spell' }).supported)   // batch 92 review (see activatedAbilitySupport)
    return { supported: false, kind: 'effect', reasons: ['A search for any number of cards is not automated.'], guidedFallback: true };
  if (searchSpecExact(text))   // b202S
    return { supported: true, kind: 'search-spell', compiled: null, reasons: [] };
  const compiled = compileEffectText(text, { sourceName: definition?.name || 'Spell' });
  return compiled.supported ? { supported: true, kind: 'effect', compiled, reasons: [] } : { supported: false, kind: 'effect', compiled, reasons: [`Effect resolver needs guided resolution for: ${(compiled.unsupported || []).join(' | ') || text}`], guidedFallback: true };
}
function staticLines(definition) {
  const triggered = new Set(parseTriggeredAbilities(definition).map(x => x.text));
  const activated = new Set(parseActivatedAbilities(definition).map(x => x.text));
  // A triggered line may carry an ability word ("Landfall — Whenever …"): the trigger itself is checked as a trigger.
  const isTriggered = line => triggered.has(line) || [...triggered].some(t => line.endsWith(t) || t.startsWith(line.replace(/^[A-Z][A-Za-z ']+ — /, '')));
  // b116C: an activated line led by a condition word with reminder text ("Metalcraft — {T}: You get {E} (an energy counter). Activate only if …") is the same ability as the parsed one (its text has no reminder text).
  const bare = x => x.replace(/\s*\([^()]*\)/g, '').trim(), isActivatedWord = line => /^(?:Metalcraft|Threshold|Delirium|Hellbent|Ferocious|Formidable|Revolt|Raid|Morbid|Spell mastery|Max speed|Descend \d+) — /.test(line) && [...activated].some(a => bare(a) === bare(line));
  // b207B: a spell with a "Discard this card:" ability: its other lines are the spell, judged by spellSupport.
  const whole = oracle(definition), spellPart = stripHandAbilityB207B(whole);
  const spellLines = /Instant|Sorcery/.test(definition?.typeLine || '') && (spellPart !== whole.replace(/\n+$/, '') || /may blight \d/i.test(whole)) && spellSupport(definition).supported ? new Set(spellPart.split('\n').map(x => x.trim())) : new Set();
  return expandShortNameB125C(definition, oracle(definition)).split('\n').map(x => x.trim()).filter(Boolean).filter(line => !isTriggered(line) && !activated.has(line) && !isActivatedWord(line) && !(['Triassic Egg', 'Three Bowls of Porridge' /* b215A */].includes(definition?.name) && [...activated].some(a => a.split('\n').map(x => x.trim()).includes(line))) /* b209C: its mode lines */ && !(/\(This effect doesn't end\.\)$/.test(line) && [...activated].some(a => bare(a) === bare(line))) /* b194C: Beorn's Hospitality */ && !/^\([^)]*\)$/.test(line) && !spellLines.has(line));
}
export function staticAbilitySupport(definition) {
  const rows = [];
  for (const line of staticLines(definition)) {
    if (/^To solve — /.test(line) && isCaseB204C(definition) && parseToSolveB204C(definition.oracleText)) { rows.push({ text: line, supported: true, family: 'case' }); continue; }   // b204C
    if (/^As .* enters/i.test(line) || /enters(?: the battlefield)? tapped/i.test(line) || /enters(?: the battlefield)? with .* counters? on it/i.test(line)) {
      rows.push({ text: line, supported: true, family: 'replacement/entry' });
      continue;
    }
    if (/^(Flying|Reach|Trample|Deathtouch|Lifelink|Vigilance|Haste|Menace|First strike|Double strike|Indestructible|Hexproof|Ward|Defender|Flash|Fear|Shadow|Infect|Wither|Toxic\s+\d+)(?:\b|$)/i.test(line)) {
      rows.push({ text: line, supported: true, family: 'keyword/combat' });
      continue;
    }
    { const fe = line.match(/^(?:Equipped|Enchanted) (?:creature|permanent) gets [+-]\d+\/[+-]\d+ for each ([^.\n]+)/i);   // batch 74 review: only counts attachments.js can read
      if (fe && !attachForEachExpr(fe[1])) { rows.push({ text: line, supported: false, family: 'continuous', reason: 'A bonus for each … that the game cannot count.' }); continue; } }
    if (/(?:creatures?|artifacts?|tokens?) you control (?:get [+-]\d+\/[+-]\d+|have |gain )/i.test(line) || /gets [+-]\d+\/[+-]\d+ for each/i.test(line)) {
      rows.push({ text: line, supported: true, family: 'continuous' });
      continue;
    }
    if (/^You may cast this card from your graveyard by paying (?:\{[^}]+\})+ and exiling (?:two|three|four|five) other cards from your graveyard rather than paying its mana cost\.$/i.test(line)) { rows.push({ text: line, supported: true, family: 'graveyard-cast' }); continue; }   // b181C: casting.js escapeCost (Squee)
    if (/^You may cast this card from your graveyard by discarding two cards in addition to paying its other costs\.$/i.test(line)) { rows.push({ text: line, supported: true, family: 'graveyard-cast' }); continue; }   // b185C: casting.js (Rona)
    if (/^(?:Body Thief \u2014 )?You may play lands and cast spells from among cards exiled with this creature\. If you cast a spell this way, you may spend mana as though it were mana of any color to cast it\.$/i.test(line)) { rows.push({ text: line, supported: true, family: 'graveyard-cast' }); continue; }   // b194B: Intellect Devourer (effects-b194B.js grants the permission as it exiles)
    if (/^You may (?:cast spells from among cards exiled with Rona\.|play cards exiled with this enchantment as long as you attacked this turn\.)$/.test(line)) { rows.push({ text: line, supported: true, family: 'graveyard-cast' }); continue; }   // b216C: effects-catalog.js exilePlayPermission
    if (/^If you would get one or more poison counters, instead you get one poison counter and you can['’]t get additional poison counters this turn\.$/.test(line)) { rows.push({ text: line, supported: true, family: 'replacement' }); continue; }   // b215C: Melira (effects-b215C.js poisonGainB215C)
    if (/^Madness(?: |\u2014)(?:\{[^}]+\})+(?: \([^()]*\))?$/.test(line)) { rows.push({ text: line, supported: true, family: 'keyword/madness' }); continue; }   // b198B: triggers.js exiles it on discard, keyword-triggers.js offers the cast (flow.js / ops.js madnessCost)
    if (isEntryStatic(line)) { rows.push({ text: line, supported: true, family: 'entry-choice' }); continue; }   // entry.js
    if (/^Devoid\b/i.test(line)) { rows.push({ text: line, supported: true, family: 'keyword/colour' }); continue; }   // b172A: the card's colours come from its data (a devoid card has none): Hope-Ender Coatl
    if (/^Mounts and Vehicles you control have haste\.?$/i.test(line)) { rows.push({ text: line, supported: true, family: 'continuous' }); continue; }   // b170B: combat.js cardHasKeyword (Kolodin)
    if (/^(?:Players|You) have no maximum hand size\.?$/i.test(line)) { rows.push({ text: line, supported: true, family: 'hand-size' }); continue; }   // b167A: flow.js cleanup reads the line from the battlefield
    if (/^Players can't draw cards(?: or gain life)?\.?$/i.test(line)) { rows.push({ text: line, supported: true, family: 'prohibition' }); continue; }   // b155C: replacements.js playersCantDraw / lifeGainAmount
    if (/^(?:Players|Each player) skips? (?:their|its) untap steps?\.?$/i.test(line)) { rows.push({ text: line, supported: true, family: 'skip-untap' }); continue; }   // b175C: flow.js untapStep (Stasis, Sands of Time)
    if (isLeadAnthemB177A(line)) { rows.push({ text: line, supported: true, family: 'anthem' }); continue; }   // b177A: combat.js leadAnthemB177A
    if (/^As long as [^,]+ is equipped, (?:it|this creature) must be blocked if able\.?$/i.test(line)) { rows.push({ text: line, supported: true, family: 'must-be-blocked' }); continue; }   // b175C: rules.js (Enkira)
    if (/can be your commander|Partner|Friends forever|Choose a Background|Doctor's companion/i.test(line)) {
      rows.push({ text: line, supported: true, family: 'commander-deck-rule' });
      continue;
    }
    if (staticB215A(definition, line)) { rows.push({ text: line, supported: true, family: 'b215A-static' }); continue; }   // b215A
    if (staticB205B(line)) { rows.push({ text: line, supported: true, family: 'b205B-static' }); continue; }   // b205B
    if (staticB198C(line)) { rows.push({ text: line, supported: true, family: 'attack-tax' }); continue; }   // b198C: effects-b198C.js
    if (DISCARD_LINE_B209A.test(line) || (definition?.name === 'Nullhide Ferox' && line === "You can't cast noncreature spells.")) { rows.push({ text: line, supported: true, family: 'b209A-static' }); continue; }   // b209A
    if (/^You control enchanted Equipment\.?$/i.test(line)) { rows.push({ text: line, supported: true, family: 'control' }); continue; }   // b217B: combat.js auraControlB80 (Carry Away)
    if (kickerPairB203C(line)) { rows.push({ text: line, supported: true, family: 'keyword/kicker' }); continue; }   // b203C: casting.js extraCosts
    // Rules text that changes permissions/restrictions may still require rule-specific support.
    rows.push({ text: line, supported: false, family: 'static/permission', guidedFallback: true });
  }
  return rows;
}
// Phase 14 batch 2 (idea "that many" re-check): an effect reads "that many / that much" from the event that started it (eventAmount;
// thatMany falls back to it). A spell, an activated ability without a counting cost, and a trigger whose event carries no amount
// (a spell cast, a creature dying, the beginning of a step) have none: the number would be 0, so the card is not automatic.
const THAT_MANY_SETTERS = new Set(['discard-hand', 'b101-discard-chosen', 'exchange-life', 'b133B-sacrifice-any', 'b158B-sacrifice-any']);   // batch 54 review: Pitiless Carnage went back to by hand when batch 48 B took over the reader   // b133B: Pitiless Carnage
const NO_AMOUNT_TRIGGER = /^(?:At the beginning of|When(?:ever)? (?:you|a player|an opponent) casts?\b|When(?:ever)? [^,]*\bdies\b|When(?:ever)? [^,]*\bis put into the command zone\b)/i;
const COUNTING_COST = /\bRemove (?:all|one or more|any number of) [^ ]+ counters?\b/i;
function readsMissingAmountB114(effects) {
  const fx = effects || [];
  for (let i = 0; i < fx.length; i++) {
    if (fx[i]?.kind === 'b128C-watch' && (fx[i].ev === 'life-gained' || fx[i].b209A /* b209A: Spiritualize reads the damage */)) continue;   // b128C: the watcher's own event carries the life gained
    if (fx[i]?.kind === 'b187A-fury') continue;   // b187A: Fire Giant's Fury, the watcher's own event carries the damage
    const s = JSON.stringify(fx[i]);
    if (/"bind":"eventAmount"/.test(s)) return true;
    if (/"bind":"thatMany"/.test(s) && !fx.slice(0, i).some(x => THAT_MANY_SETTERS.has(x.kind))) return true;
  }
  return false;
}
// "Whenever a creature deals combat damage to one of your opponents, its controller may draw" (Edric): "its controller" is the
// attacker's controller, but the bound player is the damaged one.
const MISREAD_B115 = [[/\bdeals? combat damage to (?:a player|an opponent|one of your opponents)\b/i, /^its controller\b/i],
  // "Whenever a creature you control with flying enters, you may have it fight …" (Frontier Siege): "it" is the creature that entered
  [/^Whenever (?:a|an|another) [^,]*\benters\b/i, /\bhave it fight\b/i]];
const compiledOf = (text, name) => { try { return compileEffectText(String(text || ''), { sourceName: name || 'Card' }).effects || []; } catch { return []; } };
// b130C: "When this creature enters, … X …" / "When this creature becomes monstrous, … X …": X is the cast X / the monstrosity X (ops.js entryXB130C sets it).
const SELF_ENTRY_X_B130C = t => /^when (?:this [a-z]+|(?!(?:an?|another|one|each|target|enchanted|equipped|that)\b)[A-Z][^,]*?) (?:enters|becomes monstrous)\b/i.test(String(t.trigger || '')) && !/\b(?:or|another|other|one or more)\b/i.test(String(t.trigger || '')) /* batch 20 review: only the source's own entry has a cast X */ && !/\{X\}|\bX can't\b|\bpay\b|\bif it was kicked\b/i.test(String(t.effect || ''));   // batch 20 review: a kicker {X} is not the cast X (Thieving Skydiver)

/**
 * An "As this enters, …" line nothing carries out (owner, 28 Dec: Deadpool was counted as automatic while his exchange was not built).
 * Carried out: the choices of asEntersChoiceSpec, exchanging text boxes (ops.js runTextSwap), paying life so a land enters untapped (ops.js runPlay).
 */
export function unreadEntryLines(definition) {
  return oracle(definition).split('\n').map(l => l.replace(/\s*\([^()]*\)/g, '').trim()).filter(l => !/^As [^.]*? enters, note your life total\.?$/i.test(l) /* b182C: entry.js */).filter(l => /^As (?!long as\b|an additional\b)[^.]*? enters?(?: the battlefield)?(?: or is turned face up)?, /i.test(l)
    && !asEntersChoiceSpec({ oracleText: l }) && !isTextSwapLine(l) && !isEntryLine(l) && !/^As (?:this land|The Black Gate) enters(?: the battlefield)?, you may pay \d+ life\. If you don['’]t, it enters(?: the battlefield)? tapped\.?$/i.test(l));
}
export function analyzeDefinitionSupport(definition) {
  // b204C: a Case is judged as it reads once solved (overlay.js strips "Solved — "), and only when its To solve condition is read.
  const caseUnread = isCaseB204C(definition) && !parseToSolveB204C(definition.oracleText);
  if (isCaseB204C(definition)) definition = { ...definition, oracleText: String(definition.oracleText).replace(/^Solved — /gm, '') };
  const report = analyzeDefinitionSupportRaw(definition), name = definition?.name;
  for (const a of report.activated) if (a.supported && !COUNTING_COST.test(a.ability?.cost || '') && /\bthat (?:many|much)\b/i.test(a.ability?.effect || '') && readsMissingAmountB114(compiledOf(a.ability.effect, name))) { a.supported = false; a.noAmount = true; report.unsupported.push(`Activated: ${a.ability.text}`); }
  for (const t of report.triggers) if (t.supported && NO_AMOUNT_TRIGGER.test(t.trigger || '') && /\bthat (?:many|much)\b/i.test(t.effect || '') && !/mana symbols? in its mana cost/i.test(t.trigger || '') /* b121C: Namor reads the symbols (ops.js triggerBindings) */ && !/mana value equal to the number of [a-z+\/0-9-]+ counters on this/i.test(t.trigger || '') /* b163B: Imminent Doom "that much" is the spell's mana value (ops.js) */ && !/^Whenever you cast a spell with one or more targets$/i.test(t.trigger || '') /* b213A: Voracious Bibliophile, the targets are counted (ops.js) */ && readsMissingAmountB114(compiledOf(t.effect, name))) { t.supported = false; t.noAmount = true; t.unsupported = [...(t.unsupported || []), t.effect]; report.unsupported.push(`Trigger: ${t.text}`); }
  // Phase 14 batch 5 review: trigger + effect pairs that compile but bind the wrong player or card (left to the player).
  // "As this enchantment enters, choose Khans or Dragons. • Khans — At the beginning …" (the Sieges): only the chosen line works, which
  // nothing tracks yet, so these triggers stay with the player.
  const oracle = String(definition?.oracleText || '');
  if (/\bAs (?:this|[A-Z][^,]*?) [a-z ]*enters, choose [A-Z]\w+ or [A-Z]\w+\./.test(oracle) && !anchorAllTriggersB180B(definition))   // b180B: the chosen word's triggers are now the only ones that fire
    for (const t of report.triggers) if (t.supported && oracle.split('\n').some(l => /^•\s*[A-Z]\w+\s*[—-]\s*/.test(l) && l.includes(String(t.text || '').split('\n')[0]))) { t.supported = false; t.noAmount = true; t.misread = true; t.unsupported = [...(t.unsupported || []), t.effect]; report.unsupported.push(`Trigger: ${t.text}`); }
  if (anchorLinesB180B(definition) && !anchorAllTriggersB180B(definition)) report.unsupported.push('Other: a line under the chosen word is not tracked (a static line, or "it" read as this card)');   // b180B (Monastery, Windcrag, Frostcliff, Frontier Siege)
  if (/(?:^|\n)Companion \u2014/.test(String(definition?.oracleText || '')) && ((report.statics || []).some(x => x && x.supported === false) || /can't be spent to pay generic/i.test(String(definition?.oracleText || ''))))
    report.unsupported.push('Other: a companion whose other lines are not all read (batch 95 review: Lurrus, Zirda, Obosh, Kaheera, Jegantha)');
  // A die roll with a results table ("1 or 2 — …", "1-9 | …"): the table isn't read, so the rolling ability stays by hand (Comet).
  if (hasUnreadDieTableB118C(String(definition?.oracleText || '')) && !dieTableReadB204A(definition) /* b204A: Revivify */ && definition?.name !== "Diviner's Portent" /* b204B reads its table */ && definition?.name !== "Danse Macabre" /* b213B: effects-b213B.js reads its table */) {   // b118C: only tables that could not be folded
    const ROLL = /\broll (?:a|an|two|three) (?:[a-z]+-sided di(?:e|ce)|d\d+)/i;
    for (const t of report.triggers) if (t.supported && ROLL.test(t.effect || '')) { t.supported = false; t.noAmount = true; t.misread = true; report.unsupported.push(`Trigger: ${t.text}`); }
    for (const a of report.activated) if (a.supported && ROLL.test(a.ability?.effect || a.ability?.text || '')) { a.supported = false; a.noAmount = true; a.misread = true; report.unsupported.push(`Activated: ${a.ability.text}`); }
    if (report.spell?.supported && ROLL.test(String(definition?.oracleText || ''))) { report.spell = { ...report.spell, supported: false, reasons: ['die-roll results table not read'] }; report.unsupported.push('Spell: die-roll results table not read'); }
  }
  // "Max speed — At the beginning … / {T}: …": works only at max speed, which these abilities don't check (by hand). Self statics are read by effects-b116C.js.
  const maxLines = String(definition?.oracleText || '').split('\n').filter(l => /^Max speed\s*[—-]/.test(l)).map(l => l.replace(/^Max speed\s*[—-]\s*/, ''));
  if (maxLines.length) {
    // b155C: triggers are now gated on speed 4 (triggers.js maxSpeedBlockedB155C), so they are no longer flagged here; activated abilities still are
    for (const a of report.activated) if (a.supported && maxLines.some(l => l.startsWith(String(a.ability?.text || '')) || String(a.ability?.text || '').startsWith(l))) { a.supported = false; a.noAmount = true; a.misread = true; report.unsupported.push(`Activated: ${a.ability.text}`); }
  }
  // batch 46 review: "You draw cards from the bottom of your library" (River Song's Meet in Reverse) is not applied: draws still take the top card. By hand.
  // batch 49 review: Melira, the Living Cure's poison-counter replacement ("If you would get one or more poison counters …") is not applied. By hand.
  // batch 55 review: a static line about "the chosen player" is not applied (only "At the beginning of the chosen player's …" triggers
  // read card.chosenPlayerId): True-Name Nemesis (protection), Sawhorn Nemesis / Bitter Feud (double damage), Nyxathid, Entropic Specter,
  // Lost Order of Jarkeld, Skyshroud War Beast, Pallimud, Haunting Apparition (P/T), Cursed Rack (hand size). By hand.
  if (!/\b(?:instant|sorcery)\b/i.test(String(definition?.typeLine || definition?.type_line || '')) && String(definition?.oracleText || '').split('\n').some(l => /\bchosen (?:player|players|opponent)\b/i.test(l) && !/^(?:At the beginning of|Whenever|When|As |[IVX]+(?:, [IVX]+)* —)/i.test(l) && !/^This creature gets -1\/-1 for each card in the chosen player's hand\.$/i.test(l) /* b186B: Nyxathid, applied in combat.js */ && !staticB215A(definition, l) /* b215A: Triarch Stalker */ && !/^The chosen player's maximum hand size is four\.$/i.test(l) /* b188C: Cursed Rack, applied in flow.js */ && !/^This creature has protection from the chosen player\.$/i.test(l) /* b205B: True-Name Nemesis */ && !/^Creatures attacking the last chosen player get \+1\/\+0\.$/i.test(l) /* b199A: Beckoning Will-o'-Wisp, combat.js */ && !STATIC_B190A.test(l) /* b190A: applied in combat.js */ && !STATIC_B201A.test(l) /* b201A: combat.js */ && !STATIC_B191B.test(l) /* b191B: Pallimud, combat.js */ && !STATIC_B191C.test(l) /* b191C: applied in combat.js */ && !/^[^"]*:/.test(l)))
    report.unsupported.push('Other: what the chosen player means for this permanent (a static line) is not applied');
  // b115X: b211A: their searches are read now; these other lines of theirs are still not applied, so they stay by hand.
  if (['The World Tree', 'Yasharn, Implacable Earth', 'Sanctum of All'].includes(definition?.name)) report.unsupported.push('Other: a static line of this card is not applied');
  // b115X: b212A: Shaun & Rebecca's mana ability drops its rider (mill two); Renowned Weaponsmith's restricted mana is not enforced.
  if (['Shaun & Rebecca, Agents', 'Renowned Weaponsmith'].includes(definition?.name)) report.unsupported.push('Other: a line of this card\'s mana ability is not applied');
  // batch 101 review: Conduit of Ruin's cast trigger ("search …, then shuffle and put that card on top") compiles to no effects.
  if (definition?.name === 'Conduit of Ruin') report.unsupported.push('Other: the cast trigger\'s search is not read');
  // batch 103 review: "can't be cast during your first, second, or third turns of the game" (Serra Avenger) is never enforced.
  if (/can't be cast during your first, second, or third turns/i.test(String(definition?.oracleText || ''))) report.unsupported.push('Other: the early-turn cast limit is not enforced');
  report.unsupported = report.unsupported.filter(u => !/^Static: Ripple \d+\b/.test(u));   // b191C: Ripple is cast-triggered (keyword-triggers.js, effects-b191C.js)
  { const ot = String(definition?.oracleText || '').replace(/\([^()]*\)/g, ''); if (/\bcast this spell as though it had flash\b/i.test(ot) && !selfFlashKnownB177C(ot) && !flashKnownB204B(ot) /* b204B */) report.unsupported.push('Other: when this spell may be cast as though it had flash is not checked'); }   // batch 67 review (Timely Ward, Bard's Company, Harbinger of the Tides …)
  if (parseActivatedAbilities(definition).some(a => /Activate (?:this ability )?only/i.test(a.text || '') && !activationOnlyB64R(a.text, definition?.name))) report.unsupported.push('Other: an "Activate only …" restriction the game does not check');   // batch 64 review (Desert, Ojer Axonil, Sceptre of Eternal Glory …)
  if (/\bif you would get one or more poison counters\b/i.test(String(definition?.oracleText || '').replace(/If you would get one or more poison counters, instead you get one poison counter and you can['’]t get additional poison counters this turn\./, '') /* b215C: Melira is applied */)) report.unsupported.push('Other: the poison-counter replacement is not applied');
  if (/\byou draw cards from the bottom of your library\b/i.test(String(definition?.oracleText || ''))) report.unsupported.push('Other: "draw cards from the bottom of your library" is not applied');
  if (/\byou may cast the exiled card, and mana of any type can be spent to cast that spell\b/i.test(String(definition?.oracleText || ''))) report.unsupported.push('Other: casting the exiled card at threshold (Null Summoner) is not applied');   // b177B: the exile pick is read, the threshold cast is not
  for (const t of report.triggers) if (t.supported && MISREAD_B115.some(([tr, fx]) => tr.test(t.trigger || '') && fx.test(t.effect || '') && !/"eventController"/.test(JSON.stringify(compiledOf(t.effect, name))))   /* b120A: "its controller" read as the creature's controller (eventController) is right */) { t.supported = false; t.noAmount = true; t.misread = true; t.unsupported = [...(t.unsupported || []), t.effect]; report.unsupported.push(`Trigger: ${t.text}`); }
  // b122B: "When this enters, create an X/X token" / "When this becomes monstrous, create X X/X tokens": a trigger has no X of its own to read (X was paid when the spell was cast or the ability activated), so it stays by hand.
  for (const t of report.triggers) if (t.supported && /\bcreates? (?:(?:an?|two|three|X) )?X\/(?:X|\d+)\b/i.test(t.effect || '') && !/\bwhere X is\b/i.test(t.effect || '') && !SELF_ENTRY_X_B130C(t)) { t.supported = false; t.noAmount = true; t.misread = true; t.unsupported = [...(t.unsupported || []), t.effect]; report.unsupported.push(`Trigger: ${t.text}`); }
  // Phase 14 batch 15: a target "with mana value X" is checked against the X chosen as the spell is cast or the ability activated
  // (requirements.js). A trigger has no X of its own ("where X is …", "you may pay {X}"), a cost that sets X some other way (energy,
  // counters, exiled artifacts) is not read before the target, and "X plus 1" is not read: those stay by hand.
  { const MVX = /\btarget (?!spell\b)[^.]*?\bwith mana value X\b/i,   /* a target spell's X is checked (spellFilter mv=X, Kozilek) */ PLUS = /\bwith mana value X plus\b/i;
    for (const t of report.triggers) if (t.supported && MVX.test(t.effect || '') && !/, where X is the (?:amount of life you gained this turn|number of players you attacked this combat|amount of damage this creature dealt to that player)\.?$/i.test(t.effect || '') /* b154B: Venerable Warsinger (the damage is counted as the target is chosen) */ /* b143B: Custodi Soulcaller (the tally is counted as the target is chosen) */ /* b130C: Celestine: X is counted as the target is chosen (xExpr) */ && !/^return target nonland permanent card with mana value X or less from your graveyard to the battlefield, where X is this creature's power\.?$/i.test(t.effect || '') /* b181B: Guardian Scalelord (the power is counted as the target is chosen) */ && !SELF_ENTRY_X_B130C(t) && !/^return target creature card with mana value X or less from your graveyard to the battlefield, where X is Julian Bashir's power\.?$/i.test(t.effect || '') /* b199A: counted as the target is chosen (xExpr) */ && !/^you may pay \{X\}\. When you do, return target creature card with mana value X from your graveyard to the battlefield with a corpse counter on it\./i.test(t.effect || '') /* b197A: Isareth (X is paid and the card chosen as it resolves) */) { t.supported = false; t.noAmount = true; t.misread = true; t.unsupported = [...(t.unsupported || []), t.effect]; report.unsupported.push(`Trigger: ${t.text}`); }
    for (const a of report.activated) if (a.supported && MVX.test(a.ability?.effect || '') && ((!/\{X\}/.test(String(a.ability?.cost || '')) && !(a.ability?.loyaltyX < 0) /* b203A: a loyalty −X is chosen before the target (Sorin) */ && !/\bRemove X [^ ]+ counters? from\b/.test(String(a.ability?.cost || ''))) /* b178C: Quillmane Baku (X is chosen first, up to the counters, ops.js) */ || PLUS.test(a.ability?.effect || ''))) { a.supported = false; a.noAmount = true; a.misread = true; report.unsupported.push(`Activated: ${a.ability.text}`); }
    if (report.spell?.supported && /\b(?:Instant|Sorcery)\b/.test(String(definition?.typeLine || '')) && MVX.test(String(definition?.oracleText || '').split('\n').filter(l => !/^[^:]*:/.test(l) || /^•/.test(l)).join('\n')) && (!/\{X\}/.test(String(definition?.manaCost || '')) || PLUS.test(String(definition?.oracleText || '')))) { report.spell = { ...report.spell, supported: false, reasons: ['a target with mana value X has no X to check'] }; report.unsupported.push('Spell: a target with mana value X has no X to check'); } }
  // batch 15 review: "Whenever enchanted creature is dealt damage, its controller creates …" (Druid's Call): eventController is the damage
  // source's controller, not the creature's ("target creature that player controls" is now checked in requirements.js);
  // Immortal Coil's "prevent that damage. Exile a card … for each 1 damage prevented this way" is not applied. All stay by hand.
  for (const t of report.triggers) if (t.supported && ((/\bis dealt damage\b/i.test(t.trigger || '') && /^its controller\b/i.test(String(t.effect || '').trim()) && !JSON.stringify(compiledOf(t.effect, name)).includes('"b185A-inherit"') && !JSON.stringify(compiledOf(t.effect, name)).includes('"b198A-veins"') /* b198A: Ragged Veins, bound at trigger time */ && !JSON.stringify(compiledOf(t.effect, name)).includes('"b195C-host-tokens"') /* b195C: binds the enchanted creature's controller */))) {   /* b185A: Expedited Inheritance asks the damaged creature's controller */ t.supported = false; t.noAmount = true; t.misread = true; t.unsupported = [...(t.unsupported || []), t.effect]; report.unsupported.push(`Trigger: ${t.text}`); }
  if (/\bexile a card from your graveyard for each 1 damage prevented this way\b/i.test(String(definition?.oracleText || ''))) report.unsupported.push('Replacement: damage prevented this way is not applied');
  if (report.spell?.supported && report.spell.compiled && /\bthat (?:many|much)\b/i.test(String(definition?.oracleText || '')) && readsMissingAmountB114(report.spell.compiled.effects)) { report.spell = { ...report.spell, supported: false, reasons: ['"that many" has no amount to read in a spell'] }; report.unsupported.push(`Spell: ${report.spell.reasons[0]}`); }
  for (const l of unreadEntryLines(definition)) report.unsupported.push(`Other: not carried out as it enters: ${l}`);
  if (caseUnread) report.unsupported.push('Other: the Case\'s "To solve" condition is not read, so it is never solved by the game.');   // b204C
  if (isCaseB204C(definition)) report.unsupported.push(...caseGapsB204C(report.unsupported));   // b204C: Locked Hothouse, Pilfered Proof, Gorgon's Kiss
  report.fullyAutomated = report.unsupported.length === 0; report.guidedFallbackAvailable = report.unsupported.length > 0;
  return report;
}
function analyzeDefinitionSupportRaw(definition) {
  const activated = parseActivatedAbilities(definition).map(a => ({ ability: a, ...activatedAbilitySupport(definition, a) }));
  const triggers = auditTriggers(definition);
  const spell = spellSupport(definition);
  const asEnters = asEntersChoiceSpec(definition), entersCounters = entersWithCountersSpec(definition), statics = staticAbilitySupport(definition);
  const unsupported = [];
  for (const a of activated)
    if (!a.supported)
      unsupported.push(`Activated: ${a.ability.text}`);
  for (const t of triggers)
    if (!t.supported)
      unsupported.push(`Trigger: ${t.text}`);
  if (!spell.supported)
    unsupported.push(`Spell: ${(spell.reasons || []).join(' ')}`);
  for (const s of statics)
    if (!s.supported)
      unsupported.push(`Static: ${s.text}`);
  return { name: definition?.name || '', definitionId: definition?.definitionId || '', spell, activated, triggers, statics, asEnters, entersCounters, unsupported, fullyAutomated: unsupported.length === 0, guidedFallbackAvailable: unsupported.length > 0 };
}
export function auditDefinitions(definitions) {
  const values = definitions instanceof Map ? [...definitions.values()] : Array.isArray(definitions) ? definitions : Object.values(definitions || {});
  const rows = values.filter(Boolean).map(analyzeDefinitionSupport);
  const unsupported = rows.filter(r => r.unsupported.length);
  const families = {};
  for (const r of rows) {
    for (const a of r.activated)
      families[`activated:${a.kind || 'unknown'}`] = (families[`activated:${a.kind || 'unknown'}`] || 0) + 1;
    for (const t of r.triggers)
      families['trigger'] = (families.trigger || 0) + 1;
    for (const s of r.statics)
      families[`static:${s.family}`] = (families[`static:${s.family}`] || 0) + 1;
    if (r.spell?.kind)
      families[`spell:${r.spell.kind}`] = (families[`spell:${r.spell.kind}`] || 0) + 1;
  }
  return { total: rows.length, fullyAutomated: rows.length - unsupported.length, unsupportedCount: unsupported.length, coverage: rows.length ? ((rows.length - unsupported.length) / rows.length) : 1, rows, unsupported, families };
}
