import { combatDamageB214A } from './effects-b214A.js';   // b214A
import { combatDamageB216B, aloneB216B } from './effects-b216B.js';   // b216B
import { combatPreventsB204A } from './effects-b204A.js';   // b204A
import { preventedB211C } from './effects-b211C.js';   // b211C
import { preventedB195B } from './effects-b195B.js';   // b195B
import { burstSizeB198B } from './effects-b198B.js';   // b198B
import { grantedToxicB197A, gimliIndestructibleB197A } from './effects-b197A.js';   // b197A
import { ptB196B } from './effects-b196B.js';   // b196B
import { printedDef, withOverlay } from './overlay.js';
import { selfPtB190A } from './effects-b190A.js';   // b190A
import { selfPtB201A } from './effects-b201A.js';   // b201A
import { powerB191B } from './effects-b191B.js';   // b191B
import { selfPowerB191C } from './effects-b191C.js';   // b191C
import { anthemB192B } from './effects-b192B.js';   // b192B
import { parunsB193B } from './effects-b193B.js';   // b193B
import { cdaB192C } from './effects-b192C.js';   // b192C
import { combatPreventsB188C } from './effects-b188C.js';   // b188C
import { combatPreventsB199A, attackBonusB199A } from './effects-b199A.js';   // b199A
import { combatPreventsB207C } from './effects-b207C.js';   // b207C
import { cdaEntry, damageStopped, loyaltyAfterDamage } from './entry.js';
import { dropTextBox } from './text-box.js';   // Deadpool's exchanged text box
import { evaluateLosses } from './rules.js';
import { clearCastState, applyEffects, parseCondition, conditionHolds } from './effects.js';
import { regenerates } from './effects-catalog.js';
import { damageAmount, lifeGainAmount, graveyardDestination } from './replacements.js';
import { preventedB192A } from './effects-b192A.js';   // b200A
import { noteDamageB210B, preventedB210B, tickB210B } from './effects-b210B.js';   // b210B
import { shieldFitsB111 } from './effects-b111.js';
import { preventedB207A } from './effects-b207A.js';   // b207A
import { doomedB210A } from './effects-b210A.js';   // b210A
import { queueTriggers as queueB207A } from './triggers.js';   // b207A
import { plainColorAnthemB117C } from './effects-b117C.js';   // b117C
import { bladeAnthemB184C, selfPtB184C } from './effects-b184C.js';   // b184C
import { leadAnthemB177A } from './effects-b177A.js';   // b177A: Obscura Ascendancy
import { hostCreatureBonusB189B } from './effects-b189B.js';   // b189B
import { preventedB190B } from './effects-b190B.js';   // b190B
import { allAnthemB152B } from './effects-b152B.js';   // b152B: "All Nightmares get +1/+1"
import { cdaCountB125C } from './effects-b125C.js';   // b125C
import { combatPreventsB121A } from './effects-b121A.js';   // b121A
import { redirectIdB177C } from './effects-b177C.js';   // b177C
import { queueRedirectB179B, flushRedirectB179B } from './effects-b179B.js';   // b179B
import { faceDownBonusB205B } from './effects-b205B.js';   // b205B
import { poisonGainB215C } from './effects-b215C.js';   // b215C
const numStat = v => { const m = String(v ?? '').match(/-?\d+/); return m ? Number(m[0]) : 0; };
function tempEffects(card, kind) { return (card?.temporaryEffects || []).filter(e => e?.kind === kind && e?.enabled !== false); }
function temporaryPt(card, key) { return tempEffects(card, 'pt').reduce((n, e) => n + Number(e?.[key] || 0), 0); }
function controllerOf(game, card) { return game?.players?.find(p => p.playerId === card?.controllerId) || game?.players?.find(p => (p.deck?.battlefield || []).some(c => c.instanceId === card?.instanceId)) || null; }
function definition(game, card) { if (!card) return undefined; const base = game?.cardDefinitions?.[card.definitionId]; const i = Number.isInteger(card.activeFaceIndex) ? card.activeFaceIndex : null; const face = i === null ? null : base?.cardFaces?.[i]; return withOverlay(card, face ? { ...base, ...face } : base); }
function typeHas(def, word) { return new RegExp(`\\b${String(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(def?.typeLine || ''); }
function subtypeMatch(def, phrase) {
  const s = String(phrase || '').trim();
  if (!s)
    return true;
  if (/artifact creatures?/i.test(s))
    return typeHas(def, 'Artifact') && typeHas(def, 'Creature');
  if (/token creatures?/i.test(s))
    return typeHas(def, 'Creature');
  if (/^creatures?$/i.test(s))
    return typeHas(def, 'Creature');
  const clean = s.replace(/^(?:other\s+)?/i, '').replace(/\s+creatures?$/i, '').trim();
  if (clean && /^[A-Z]/.test(clean) && typeHas(def, 'Creature') && (/\bChangeling\b/.test(String(def?.oracleText || '')) || (def?.keywords || []).some(k => /^changeling$/i.test(k)))) return true;   // Changeling
  return typeHas(def, 'Creature') && (!clean || new RegExp(`\\b${clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(def?.typeLine || ''));
}
/** Permanents a player controls, and their emblems ({ text }), with the rules text of each. */
function staticSources(game, controllerId) {
  const out = [];
  for (const p of game.players || []) {
    for (const source of p.deck?.battlefield || []) if (source.controllerId === controllerId) out.push({ source, text: String(definition(game, source)?.oracleText || '') });
    if (p.playerId === controllerId) for (const e of p.emblems || []) out.push({ source: { instanceId: e.id }, text: String(e.text || '') });
  }
  return out;
}
function continuousPtBonus(game, card) {
  if (!game || !card)
    return { power: 0, toughness: 0 };
  const targetController = card.controllerId;
  let power = 0, toughness = 0;
  for (const { source, text } of staticSources(game, targetController))
    {
      for (const line of text.split('\n')) {
        let m = line.match(/^(Other\s+)?(.*?creatures?) you control get ([+-]\d+)\/([+-]\d+)(?: and (?:have|gain) [A-Za-z ,-]+)?(?:\.|$)/i);
        if (!m && String(source.instanceId).startsWith('emblem-')) m = line.match(/^()(Ninja)s you control get ([+-]\d+)\/([+-]\d+)\.?$/i);   // b181C: Kaito's emblem
        if (!m) m = line.match(/^(Other )(Assassin)s you control get ([+-]\d+)\/([+-]\d+)\.?$/i);   // b193C: Ramses, Assassin Lord (no word "creatures", so it was never applied)
        // batch 83 review: "Other Goblins you control get +1/+1." (Goblin Trashmaster, Imperious Perfect, Tomb Tyrant … about 120 lords) named the
        // type without the word "creatures" and was never applied. The plural is tried as each likely singular (Elves → Elf, Mice → Mouse).
        if (!m) { const g = line.match(/^(Other )?([A-Z][a-z]+) you control get ([+-]\d+)\/([+-]\d+)(?: and (?:have|gain) [A-Za-z ,-]+)?\.?$/);
          if (g && !/^(?:Artifacts|Tokens|Nontokens?|Legendary|Attacking|Blocking|Tapped|Untapped|Equipped|Enchanted|Lands|Permanents|Planeswalkers|Enchantments|Creatures?)$/.test(g[2])) {
            const w = g[2], cands = [w, w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ves$/, 'f'), w.replace(/ies$/, 'y'), w.replace(/ies$/, 'ie'), w === 'Mice' ? 'Mouse' : w];
            const hit = [...new Set(cands)].find(c => c.length > 1 && subtypeMatch(definition(game, card), c));
            m = [g[0], g[1], hit || '\u0000', g[3], g[4]];
          } }
        { const ev = line.match(/^Each Vehicle you control gets ([+-]\d+)\/([+-]\d+) as long as it's a creature\.?$/i);   // b214A: Depala's Vehicle line was never applied
          if (ev) { const tl = String(definition(game, card)?.typeLine || ''); if (/\bVehicle\b/.test(tl) && (/\bCreature\b/.test(tl) || tempEffects(card, 'animate').length)) { power += Number(ev[1]); toughness += Number(ev[2]); } continue; } }
        // batch 76 review: "Other creatures you control of the chosen type get +1/+1." (Adaptive Automaton, Vanquisher's Banner, Patchwork Banner …) was never applied.
        { const ct = line.match(/^(Other\s+)?creatures you control of the chosen type get ([+-]\d+)\/([+-]\d+)(?: for each (\w+) counter on (?:this \w+|it))?(?: and (?:have|gain) [A-Za-z ,-]+)?(?:\.|$)/i);
          // "… for each charge counter on this artifact" (Door of Destinies, Banner of Kinship)
          if (ct) { const k = ct[4] ? Number(source.counters?.[ct[4].toLowerCase()] || 0) : 1; if (source.chosenCreatureType && !(ct[1] && source.instanceId === card.instanceId) && /\bCreature\b/.test(String(definition(game, card)?.typeLine || '')) && subtypeMatch(definition(game, card), source.chosenCreatureType)) { power += k * Number(ct[2]); toughness += k * Number(ct[3]); } continue; } }
        if (!m)
          continue;
        if (m[1] && source.instanceId === card.instanceId)
          continue;
        if (!subtypeMatch(definition(game, card), m[2]))
          continue;
        power += Number(m[3]);
        toughness += Number(m[4]);
      }
    }
  { const n = chosenTypeAnthemB186B(game, card); power += n; toughness += n; }   // b186B: Brass Herald
  { const b = hostCreatureBonusB189B(game, card); power += b.power; toughness += b.toughness; }   // b189B: Historian's Wisdom
  // b116C: "Threshold — All Squirrels get +2/+2 as long as …", "Delirium — Crabs you control get +1/+1 as long as …", "White creatures get an additional +1/+1 as long as …"
  const extra = conditionalAnthem(game, card), plain = plainColorAnthemB117C(game, card);   // b117C: "White creatures get +1/+1." (Divine Sacrament)
  const allA = allAnthemB152B(game, card);   // b152B
  const lead = leadAnthemB177A(game, card);   // b177A
  { const n = bladeAnthemB184C(game, card); lead.power += n; lead.toughness += n; }   // b184C: Heavenly Blademaster
  return { power: power + extra.power + plain.power + allA.power + lead.power, toughness: toughness + extra.toughness + plain.toughness + allA.toughness + lead.toughness };
}
/** b186B: "Creatures of the chosen type get +1/+1." (Brass Herald: every player's creatures of the type chosen as it entered). */
function chosenTypeAnthemB186B(game, card) {
  const cdef = definition(game, card);
  if (!cdef || !typeHas(cdef, 'Creature')) return 0;
  let n = 0;
  for (const p of game.players || []) for (const source of p.deck?.battlefield || []) {
    const type = source.chosenCreatureType;
    if (type && /(?:^|\n)Creatures of the chosen type get \+1\/\+1\./.test(String(definition(game, source)?.oracleText || '')) && subtypeMatch(cdef, type)) n++;
  }
  return n;
}
function conditionalAnthem(game, card) {
  const out = { power: 0, toughness: 0 }, cdef = definition(game, card);
  if (!game || !card || !cdef || !typeHas(cdef, 'Creature')) return out;
  const COLORS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
  for (const p of game.players || []) for (const source of p.deck?.battlefield || []) {
    const text = String(definition(game, source)?.oracleText || '');
    if (!/ as long as /.test(text)) continue;
    for (const line of text.split('\n')) {
      const m = line.replace(/\([^()]*\)/g, '').trim().match(/^(?:[A-Z][a-z]+(?: [a-z]+| \d+)? — )?(?:(All|Other) )?([A-Za-z-]+?)( creatures)?( you control)? get (an additional )?([+-]\d+)\/([+-]\d+) as long as (.+?)\.?$/);
      if (!m || (!m[3] && !/^[A-Z]/.test(m[2]))) continue;
      if (m[4] && source.controllerId !== card.controllerId) continue;
      if (/^Other$/.test(m[1] || '') && source.instanceId === card.instanceId) continue;
      const word = m[2].toLowerCase(), color = COLORS[word];
      if (m[3] ? !color : /^(?:creatures?|white|blue|black|red|green)$/.test(word)) continue;   // "creatures" alone and "Crabs creatures" are not this shape
      if (color ? !(cdef.colors || []).includes(color) : !new RegExp(`\\b${m[2].replace(/(?:ves|s)$/i, x => x.toLowerCase() === 'ves' ? 'f' : '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(String(cdef.typeLine || '').split('—')[1] || '')) continue;
      if (!controllerCond(game, source, m[8])) continue;
      out.power += Number(m[6]); out.toughness += Number(m[7]);
    }
  }
  return out;
}
function selfScalingPt(game, card, def) {
  const text = String(def?.oracleText || '');
  let power = 0, toughness = 0, m;
  // Common Commander patterns: "gets +1/+1 for each ... you control".
  for (const row of text.matchAll(/gets ([+-]\d+)\/([+-]\d+) for each (creature|artifact|enchantment|land|permanent|construct) you control/ig)) {   // b157A: Construct (Dollhouse of Horrors)
    const p = controllerOf(game, card);
    if (!p)
      continue;
    const n = (p.deck?.battlefield || []).filter(c => { const d = definition(game, c); return row[3].toLowerCase() === 'permanent' || typeHas(d, row[3]); }).length;
    power += Number(row[1]) * n;
    toughness += Number(row[2]) * n;
  }
  // b155B: "This creature's power and toughness are each equal to the number of experience counters you have." (Daxos the Returned's Spirit)
  if (/(?:This creature's|This token's) power and toughness are each equal to the number of experience counters you have/i.test(text)) {
    const n = Math.max(0, Number(controllerOf(game, card)?.counters?.experience || 0));
    power += n; toughness += n;
  }
  // b170B: "This creature's power and toughness are each equal to your life total." (Ajani Goldmane's Avatar)
  if (/(?:This creature's|This token's) power and toughness are each equal to your life total/i.test(text)) {
    const n = Math.max(0, Number(controllerOf(game, card)?.life || 0));
    power += n; toughness += n;
  }
  // b204A: Mordenkainen's Dog Illusion token
  if (/(?:This creature's|This token's) power and toughness are each equal to twice the number of cards in your hand/i.test(text)) {
    const n = 2 * (controllerOf(game, card)?.deck?.hand || []).length;
    power += n; toughness += n;
  }
  // "This creature's power and toughness are each equal to the number of lands you control." (Druid Class's land, build 79)
  // b177C: Gaea's Liege: "As long as it's attacking, its power and toughness are each equal to the number of Forests defending player controls." (the plain "you control" line below is its not-attacking half)
  let liegeB177C = false;
  if (/As long as [^.]*? is attacking, its power and toughness are each equal to the number of (lands|creatures|artifacts|enchantments|permanents|Forests|Islands|Swamps|Mountains|Plains) defending player controls/i.test(text)) {
    const att = (game?.combatState?.attackers || []).find(x => x.instanceId === card.instanceId), dp = att && locatePlayer(game, att.defenderId);
    if (dp) {
      const w = text.match(/is attacking, its power and toughness are each equal to the number of (\w+) defending player controls/i)[1].toLowerCase().replace(/s$/, '');
      const n = (dp.deck?.battlefield || []).filter(c => w === 'permanent' || typeHas(definition(game, c), w)).length;
      power += n; toughness += n; liegeB177C = true;
    }
  }
  if (!liegeB177C && (m = text.match(/(?:This creature's|This token's|its) power and toughness are each equal to the number of (lands|creatures|artifacts|enchantments|permanents|Forests|Islands|Swamps|Mountains|Plains|Sculptures) you control/i))) {   // b134B: Kalonian Twingrove's token counts Forests
    const p = controllerOf(game, card), w = m[1].toLowerCase().replace(/s$/, '');
    const n = (p?.deck?.battlefield || []).filter(c => w === 'permanent' || typeHas(definition(game, c), w)).length;
    power += n; toughness += n;
  }
  { const c = cdaEntry(game, card, def); if (c) { power += c.power; toughness += c.toughness; } }   // Urborg Lhurgoyf, Monstrous War-Leech, Ixidron
  { const n = cdaB192C(game, card, text, controllerOf); power += n; toughness += n; }   // b192C: Hallowed Haunting's Spirits
  { const c = ptB196B(game, card, def, controllerOf); if (c) { power += c.power; toughness += c.toughness; } }   // b196B: the Ooze tokens of Consuming Blob and Gutter Grime
  { const c = cdaCountB125C(game, card, def, controllerOf); if (c) { power += c.power; toughness += c.toughness; } }   // b125C: "Battle Squadron's power and toughness are each equal to the number of creatures you control"
  if (/(?:^|\n)Super-Adaptoid's power is equal to the number of legendary creatures you control\.?/.test(text)) power += (controllerOf(game, card)?.deck?.battlefield || []).filter(c => { const t = String(printedDef(game, c)?.typeLine || '').split('\u2014')[0]; return !c.phasedOut && /\bLegendary\b/.test(t) && /\bCreature\b/.test(t); }).length;   // b185B
  // Domain: "~'s power and toughness are each equal to the number of basic land types among lands you control" (Territorial Kavu; twice that: Territorial Maro; only power: Fblthp; only toughness: Aven Trailblazer)
  if ((m = text.match(/(?:^|\n)(?:Domain — )?[^.\n]*?\b(power and toughness are each|power is|toughness is) equal to (twice )?the number of basic land types among lands you control/i))) {
    const p = controllerOf(game, card), kinds = new Set();
    for (const c of p?.deck?.battlefield || []) { const d = definition(game, c); if (/\bLand\b/.test(d?.typeLine || '')) for (const t of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) if (new RegExp(`\\b${t}\\b`).test(d.typeLine)) kinds.add(t); }
    const n = kinds.size * (m[2] ? 2 : 1);
    if (!/toughness is/i.test(m[1])) power += n;
    if (!/power is/i.test(m[1])) toughness += n;
  }
  // b217B: "This creature gets +2/+2 for each Aura [and Equipment] attached to it." (Kor Spiritdancer, Uril, Evershrike) was never applied.
  if ((m = text.match(/(?:^|\n)([^.\n"]+?) gets \+(\d+)\/\+(\d+) for each Aura( and Equipment)? attached to it\./)) && [ 'This creature', def?.name, String(def?.name || '').split(',')[0] ].includes(m[1])) {
    const n = (game?.players || []).flatMap(p => p.deck?.battlefield || []).filter(a => a.attachedTo === card.instanceId && (m[4] ? /\b(?:Aura|Equipment)\b/ : /\bAura\b/).test(definition(game, a)?.typeLine || '')).length;
    power += Number(m[2]) * n; toughness += Number(m[3]) * n;
  }
  // b119C: "This creature gets +1/+1 for each age (oil, …) counter on it." (Earthen Goo, Trawler Drake)
  for (const row of text.replace(/\([^()]*\)/g, '').matchAll(/(?:^|\n)(?:This creature|~)(?: gets| get) ([+-]\d+)\/([+-]\d+) for each ([a-z+\-\/0-9]+) counter on (?:it|this creature)\.?(?=\n|$)/ig)) {
    const n = Number(card?.counters?.[row[3].toLowerCase()] || 0);
    power += Number(row[1]) * n; toughness += Number(row[2]) * n;
  }
  if ((m = text.match(/gets ([+-]\d+)\/([+-]\d+) for each card in your graveyard/i))) {
    const p = controllerOf(game, card);
    const n = p?.deck?.graveyard?.length || 0;
    power += Number(m[1]) * n;
    toughness += Number(m[2]) * n;
  }
  { const n = selfPtB184C(game, card, def); power += n; toughness += n; }   // b184C: Alrund
  // b207B: Lumbering Battlement "This creature gets +2/+2 for each card exiled with it." was never applied.
  if ((m = text.match(/(?:^|\n)This creature gets \+(\d+)\/\+(\d+) for each card exiled with it\./i))) {
    const n = (game?.players || []).reduce((k, p) => k + (p.deck?.exile || []).filter(c => c.exiledBy === card?.instanceId).length, 0);
    power += Number(m[1]) * n; toughness += Number(m[2]) * n;
  }
  { const n = selfPtB190A(game, card, def); power += n; toughness += n; }   // b190A: Entropic Specter, Skyshroud War Beast
  { const n = selfPtB201A(game, card, def); power += n; toughness += n; }   // b201A: Lost Order of Jarkeld
  power += powerB191B(game, card, def);   // b191B: Pallimud
  power += selfPowerB191C(game, card, def);   // b191C: Haunting Apparition
  { const n = anthemB192B(game, card, def, definition); power += n; toughness += n; }   // b192B: Jodah, the Unifier
  { const n = parunsB193B(game, card, def, definition); power += n.power; toughness += n.toughness; }   // b193B: Sword of the Paruns
  // b186B: Nyxathid: the player chosen as it entered (card.chosenPlayerId)
  if ((m = text.match(/(?:^|\n)This creature gets -1\/-1 for each card in the chosen player's hand\./i))) {
    const n = ((game?.players || []).find(p => p.playerId === card?.chosenPlayerId)?.deck?.hand || []).length;
    power -= n; toughness -= n;
  }
  return { power, toughness };
}
/** Threshold, Delirium, Metalcraft, Hellbent: "This creature gets +3/+3 (and has X) as long as …" / "… has deathtouch as long as …". */
function controllerCond(game, card, text) {
  const p = (game?.players || []).find(q => q.playerId === card?.controllerId);
  if (!p) return false;
  const counts = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  let m;
  if ((m = text.match(/^there are (\w+) or more cards in your graveyard$/i))) return (p.deck?.graveyard || []).length >= (counts[m[1].toLowerCase()] ?? Number(m[1]));
  if ((m = text.match(/^there are (\w+) or more card types among cards in your graveyard$/i))) return new Set((p.deck?.graveyard || []).flatMap(c => (String(definition(game, c)?.typeLine || '').split('—')[0].match(/Artifact|Battle|Creature|Enchantment|Instant|Kindred|Land|Planeswalker|Sorcery/g) || []))).size >= (counts[m[1].toLowerCase()] ?? Number(m[1]));
  if ((m = text.match(/^you control (\w+) or more (artifacts|creatures|enchantments|lands)$/i))) return (p.deck?.battlefield || []).filter(c => new RegExp(`\\b${m[2].replace(/s$/, '')}\\b`, 'i').test(definition(game, c)?.typeLine || '')).length >= (counts[m[1].toLowerCase()] ?? Number(m[1]));
  if (/^you have no cards in hand$/i.test(text)) return !(p.deck?.hand || []).length;
  if (/^an opponent controls an Island$/i.test(text)) { const c = parseCondition(text); return !!c && !!conditionHolds(game, p.playerId, c, { sourceId: card.instanceId }); }   // b196A: Tide Shaper
  if (/^you have the city'?s blessing$/i.test(text)) return !!p.citysBlessing;   // Ascend
  // Phase 14 batch 2: Descend ("four or more permanent cards in your graveyard") and Celebration ("two or more nonland permanents entered …").
  if ((m = text.match(/^there are (\w+) or more permanent cards in your graveyard$/i))) return (p.deck?.graveyard || []).filter(c => /\b(?:Artifact|Battle|Creature|Enchantment|Land|Planeswalker)\b/.test(String(definition(game, c)?.typeLine || '').split('—')[0])).length >= (counts[m[1].toLowerCase()] ?? Number(m[1]));
  if (/ entered (?:the battlefield )?under your control this turn$/i.test(text)) { const c = parseCondition(text); return c?.test === 'b113-entered' ? !!conditionHolds(game, p.playerId, c, { sourceId: card.instanceId }) : false; }
  return false;
}
/** b116C: does a static condition ("there are seven or more cards in your graveyard", "you have no cards in hand" …) hold for this card's controller? */
export function staticConditionHolds(game, card, text) { return controllerCond(game, card, String(text || '').trim()); }
function conditionalSelf(game, card, def) {
  const out = { power: 0, toughness: 0, keywords: [] };
  if (!game || !card) return out;
  const name = String(def?.name || '').split(',')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const line of String(def?.oracleText || '').split('\n')) {
    const clean = line.replace(/\([^()]*\)/g, '').trim();
    // b116C: "Max speed — This creature gets +1/+1 and has menace." (no "as long as": the condition is the prefix)
    const ms = clean.match(new RegExp(`^Max speed — (?:This creature|~${name ? `|${name}` : ''}) (?:gets ([+-]\\d+)\\/([+-]\\d+)(?: and has ([a-z ,]+?))?|has ([a-z ,]+?))\\.?$`, 'i'));
    if (ms) { if (Number(controllerOf(game, card)?.speed || 0) >= 4) { out.power += Number(ms[1] || 0); out.toughness += Number(ms[2] || 0); out.keywords.push(...String(ms[3] || ms[4] || '').split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim().toLowerCase()).filter(Boolean)); } continue; }
    // b182A: Djeru and Hazoret "As long as you have one or fewer cards in hand, Djeru and Hazoret has vigilance and haste." (condition first)
    const hb = clean.match(new RegExp(`^As long as you have one or fewer cards in hand, (?:this creature${name ? `|${name}` : ''}|Djeru and Hazoret) has ([a-z ,]+?)\\.?$`, 'i'));
    if (hb) { if ((controllerOf(game, card)?.deck?.hand || []).length <= 1) out.keywords.push(...hb[1].split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim().toLowerCase()).filter(Boolean)); continue; }
    const m = clean.match(new RegExp(`^(?:[A-Z][a-z]+(?: [a-z]+| \\d+)? — )?(?:This creature|~${name ? `|${name}` : ''}) (?:gets ([+-]\\d+)\\/([+-]\\d+)(?: and has ([a-z ,]+?))?|has ([a-z ,]+?)) as long as (.+?)\\.?$`, 'i'));
    if (!m || !controllerCond(game, card, m[5])) continue;
    out.power += Number(m[1] || 0); out.toughness += Number(m[2] || 0);
    out.keywords.push(...String(m[3] || m[4] || '').split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim().toLowerCase()).filter(Boolean));
  }
  // b119C: an Aura's "Threshold/Delirium/Hellbent — Enchanted creature gets an additional +2/-2 as long as …" (its controller's graveyard / hand).
  for (const p of game.players || []) for (const aura of p.deck?.battlefield || []) {
    if (aura.attachedTo !== card.instanceId) continue;
    const adef = definition(game, aura), at = String(adef?.oracleText || '');
    if (!/\bAura\b/.test(adef?.typeLine || '') || !/ as long as /.test(at)) continue;
    for (const line of at.split('\n')) {
      const m = line.replace(/\([^()]*\)/g, '').trim().match(/^(?:Threshold|Delirium|Hellbent) — Enchanted creature gets an additional ([+-]\d+)\/([+-]\d+) as long as (.+?)\.?$/);
      if (m && controllerCond(game, { ...aura, controllerId: aura.controllerId || p.playerId }, m[3])) { out.power += Number(m[1]); out.toughness += Number(m[2]); }
    }
  }
  return out;
}
/** "Gain control of … for as long as ~ remains tapped / you control ~" (build 110): control goes back when the condition stops. */
let RESTORING = false;   // effectivePower below calls back into pruneWhileTapped
function restoreControlWhile(game) {
  if (!game?.controlWhile?.length || RESTORING) return;
  RESTORING = true;
  try { restoreControlWhileInner(game); } finally { RESTORING = false; }
}
function restoreControlWhileInner(game) {
  const bf = () => (game.players || []).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
  const keep = [];
  for (const r of game.controlWhile) {
    const all = bf(), src = all.find(x => x.c.instanceId === r.sourceId), tgt = all.find(x => x.c.instanceId === r.targetId);
    if (!tgt) continue;
    let holds = r.mode === 'aura-b80' ? !!src && src.c.attachedTo === tgt.c.instanceId && (src.c.controllerId || src.p.playerId) === r.controllerId : r.mode === 'enchanted' ? all.some(x => x.c.attachedTo === tgt.c.instanceId && /\bAura\b/.test(definition(game, x.c)?.typeLine || '')) : src && (r.mode === 'battlefield' ? true : r.mode === 'tapped' ? !!src.c.tapped : r.mode === 'control-tapped' ? !!src.c.tapped && (src.c.controllerId || src.p.playerId) === r.controllerId : (src.c.controllerId || src.p.playerId) === r.controllerId);
    // Old Man of the Sea: "... and that creature's power remains less than or equal to this creature's power"
    if (holds && r.powerLimit) holds = effectivePower(tgt.c, definition(game, tgt.c), game) <= effectivePower(src.c, definition(game, src.c), game);
    if (holds) { keep.push(r); continue; }
    tgt.c.temporaryEffects = (tgt.c.temporaryEffects || []).filter(e => !(e?.whileSource && e.whileSource === r.sourceId));   // b135A: Possession Engine "can't attack or block for as long as you control this Vehicle"
    const to = game.players.find(p => p.playerId === r.previousControllerId);
    if (to && tgt.p.playerId !== to.playerId) {
      tgt.p.deck.battlefield.splice(tgt.p.deck.battlefield.indexOf(tgt.c), 1);
      tgt.c.controllerId = to.playerId; to.deck.battlefield.push(tgt.c);
    }
  }
  game.controlWhile = keep;
}
// b135A: temporary effects tagged { whileSource, whileController } ("can't attack or block for as long as you control this creature", Extraction Specialist, Possession Engine) end when that source leaves or changes controller.
function pruneWhileSourceB135A(game) {
  const rows = (game?.players || []).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, owner: p.playerId })));
  for (const { c, owner } of rows) {
    // b178A: granted text ("gains '{T}: …' for as long as you control this creature", Quicksmith Rebel) ends with its source too
    if ((c.temporaryGrants || []).some(g => g?.whileSource)) {
      const gone = [];
      c.temporaryGrants = c.temporaryGrants.filter(g => {
        if (!g?.whileSource) return true;
        const s = rows.find(x => x.c.instanceId === g.whileSource);
        if (s && (!g.whileController || (s.c.controllerId || s.owner) === g.whileController)) return true;
        gone.push(g.text); return false;
      });
      for (const t of gone) { const i = (c.grantedText || []).indexOf(t); if (i >= 0) c.grantedText.splice(i, 1); }
      if (!c.temporaryGrants.length) delete c.temporaryGrants;
      if (c.grantedText && !c.grantedText.length) delete c.grantedText;
    }
    if (!(c.temporaryEffects || []).some(e => e?.whileSource)) continue;
    c.temporaryEffects = c.temporaryEffects.filter(e => {
      if (!e?.whileSource) return true;
      const s = rows.find(x => x.c.instanceId === e.whileSource);
      return !!s && (!e.whileController || (s.c.controllerId || s.owner) === e.whileController);
    });
  }
}
/** "… for as long as ~ remains tapped" (build 110): effects registered in game.whileTapped end when their source untaps or leaves. */
// Batch 80 review: "You control enchanted creature/permanent/…" (Control Magic, Mind Control, Treachery, Persuasion … 38 cards) never changed control.
// The Aura's controller takes what it enchants; it goes back (restoreControlWhile, mode 'aura-b80') when the Aura leaves, moves or changes controller.
const AURA_CONTROL_B80 = /(?:^|\n)You control enchanted (?:creature|permanent|artifact|land|planeswalker|Equipment)\.?(?:\n|$)/;   // b217B: Equipment (Carry Away)
function auraControlB80(game) {
  if (RESTORING) return;
  const all = (game?.players || []).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
  for (const { c: aura, p } of all) {
    if (!aura.attachedTo || aura.faceDown) continue;
    const d = definition(game, aura);
    if (!/\bAura\b/.test(d?.typeLine || '') || !AURA_CONTROL_B80.test(String(d?.oracleText || ''))) continue;
    const me = aura.controllerId || p.playerId, tgt = all.find(x => x.c.instanceId === aura.attachedTo), to = (game.players || []).find(q => q.playerId === me);
    if (!tgt || !to || (tgt.c.controllerId || tgt.p.playerId) === me) continue;
    const prev = tgt.c.controllerId || tgt.p.playerId;
    tgt.p.deck.battlefield.splice(tgt.p.deck.battlefield.indexOf(tgt.c), 1);
    tgt.c.controllerId = me; tgt.c.controlSinceTurn = game.turnNumber; to.deck.battlefield.push(tgt.c);
    game.controlWhile = [...(game.controlWhile || []), { targetId: tgt.c.instanceId, sourceId: aura.instanceId, mode: 'aura-b80', controllerId: me, previousControllerId: prev }];
  }
}
export function pruneWhileTapped(game) {
  restoreControlWhile(game);
  auraControlB80(game);
  pruneWhileSourceB135A(game);
  const regs = game?.whileTapped;
  if (!regs?.length) return;
  const keep = [];
  for (const r of regs) {
    const src = (game.players || []).flatMap(p => p.deck?.battlefield || []).find(c => c.instanceId === r.sourceId);
    if (src?.tapped) { keep.push(r); continue; }
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if ((c.temporaryEffects || []).some(e => e?.whileTappedOf === r.sourceId)) c.temporaryEffects = c.temporaryEffects.filter(e => e?.whileTappedOf !== r.sourceId);
  }
  game.whileTapped = keep;
}
// batch 15 review: P/T counters other than +1/+1 and -1/-1 ("+1/+0", "-0/-2", "+2/+2") change the stats too.
function otherPtCounters(card, i) {
  let n = 0;
  for (const [k, v] of Object.entries(card?.counters || {})) { if (k === '+1/+1' || k === '-1/-1') continue; const m = k.match(/^([+-]\d+)\/([+-]\d+)$/); if (m) n += Number(m[i + 1]) * Number(v || 0); }
  return n;
}
// b134A: "Each hone counter on an Equipment grants +1/+0 to equipped creature." (Sting, Bilbo's Sword)
function honeBonus(game, card) {
  if (!game || !card?.instanceId) return 0;
  let n = 0;
  for (const p of game.players || []) for (const e of p.deck?.battlefield || []) if (e.attachedTo === card.instanceId && Number(e.counters?.hone || 0) > 0) n += Number(e.counters.hone);
  return n;
}
const cursedB199B = (game, card) => !!card?.attachments?.length && card.attachments.some(id => game.players.some(p => (p.deck?.battlefield || []).some(a => a.instanceId === id && a.attachedTo === card.instanceId && game.cardDefinitions?.[a.definitionId]?.name === 'Cursed Role')));
// b196C: base power/toughness set by Aven Mimeomancer (while the feather counter stays) and Ms. Marvel (cards in hand, this turn).
const featherB196C = card => Number(card?.counters?.feather || 0) > 0 && (card.temporaryEffects || []).some(e => e?.kind === 'b196C-feather');
function baseB196C(game, card, key) {
  if (key === 'power' && (card?.temporaryEffects || []).some(e => e?.kind === 'b196C-base-hand')) { const p = controllerOf(game, card); if (p) return (p.deck?.hand || []).length; }
  { const burst = burstSizeB198B(game, card); if (burst !== null) return burst; }   // b198B: Saproling Burst tokens
  if (cursedB199B(game, card)) return 1;   // b199B: a Cursed Role makes its creature 1/1
  return featherB196C(card) ? (key === 'power' ? 3 : 1) : null;
}
function rawPower(card, def, game) {
  pruneWhileTapped(game);
  const hone = honeBonus(game, card);
  const anthem = continuousPtBonus(game, card), self = selfScalingPt(game, card, def);
  return hone + (baseB196C(game, card, 'power') ?? numStat(def?.power)) + Number(card?.counters?.['+1/+1'] || 0) - Number(card?.counters?.['-1/-1'] || 0) + otherPtCounters(card, 0) + temporaryPt(card, 'power') + anthem.power + self.power + conditionalSelf(game, card, def).power + attackBonusB199A(game, card) /* b199A */ + faceDownBonusB205B(game, card) /* b205B */;
}
function rawToughness(card, def, game) {
  pruneWhileTapped(game);
  const anthem = continuousPtBonus(game, card), self = selfScalingPt(game, card, def);
  return (baseB196C(game, card, 'toughness') ?? numStat(def?.toughness)) + Number(card?.counters?.['+1/+1'] || 0) - Number(card?.counters?.['-1/-1'] || 0) + otherPtCounters(card, 1) + temporaryPt(card, 'toughness') + anthem.toughness + self.toughness + conditionalSelf(game, card, def).toughness + faceDownBonusB205B(game, card) /* b205B */;
}
// "Switch target creature's power and toughness until end of turn": applied after every other change (an odd number of switches swaps).
const switched = card => (card?.temporaryEffects || []).filter(e => e?.kind === 'switch-pt').length % 2 === 1;
export function effectivePower(card, def, game = null) {
  return Math.max(0, switched(card) ? rawToughness(card, def, game) : rawPower(card, def, game));
}
/** b134C: "assigns combat damage equal to its toughness rather than its power" (until end of turn): the toughness is used. */
export function combatDamagePowerB134C(card, def, game = null) {
  const byToughness = (card?.temporaryEffects || []).some(e => e?.kind === 'b134C-damage-by-toughness') || staticByToughnessB135C(card, def, game)
    || untilEotByToughnessB159C(card, def, game);   // b159C: The Kingpin of Crime
  return byToughness ? Math.max(0, effectiveToughness(card, def, game)) : effectivePower(card, def, game);
}
/** b159C: The Kingpin of Crime: "until end of turn, creatures you control with toughness greater than their power assign combat damage equal to their toughness". The player carries the turn; each creature is checked as damage is assigned. */
function untilEotByToughnessB159C(card, def, game) {
  if (!game || !card || !/\bCreature\b/.test(String(def?.typeLine || '').split('—')[0])) return false;
  const owner = controllerOf(game, card);
  return !!owner && owner.byToughnessTurnB159C === game.turnNumber && effectiveToughness(card, def, game) > effectivePower(card, def, game);
}
/** b135C: the static "Each creature you control assigns combat damage equal to its toughness rather than its power." (Rasaad yn Bashir, High Score-style lines). */
function staticByToughnessB135C(card, def, game) {
  if (!game || !card || !/\bCreature\b/.test(String(def?.typeLine || '').split('—')[0])) return false;
  // b181A: Baldin "During your turn, each creature assigns combat damage equal to its toughness rather than its power." (every creature)
  if ((game.players || []).some(p => p.playerId === game.activePlayerId && (p.deck?.battlefield || []).some(c => /(?:^|\n)\s*During your turn, each creature assigns combat damage equal to its toughness rather than its power\.?/i.test(String(printedDef(game, c)?.oracleText || ''))))) return true;
  const owner = controllerOf(game, card);
  return (owner?.deck?.battlefield || []).some(c => { const d = printedDef(game, c); return /(?:^|\n)\s*Each creature you control assigns combat damage equal to its toughness rather than its power\.?/i.test(String(d?.oracleText || '')); });
}
export function effectiveToughness(card, def, game = null) {
  return switched(card) ? rawPower(card, def, game) : rawToughness(card, def, game);
}
/** "Your life total can't change" (Teferi's Protection until your next turn, Flare of Fortitude this turn). */
export function lifeFixed(game, p) { return !!p?.lifeLocked && (p.lifeLockedTurn == null || p.lifeLockedTurn === game?.turnNumber); }
const COLOUR_KEYWORDS = /^Each creature you control has [a-z ]+ if it'?s (?:white|blue|black|red|green)\b/i;
export function cardHasKeyword(card, def, name, game = null) {
  pruneWhileTapped(game);
  const n = String(name || ''), low = n.toLowerCase();
  // "loses hexproof and indestructible until end of turn" (Shadowspear) wins over every source of the keyword.
  if ((card?.temporaryEffects || []).some(e => e?.kind === 'keyword' && e.enabled === false && String(e.keyword || '').toLowerCase() === low))
    return false;
  // b195A: "Zurgo and Ojutai has hexproof as long as it entered this turn."
  if (game && low === 'hexproof' && def?.name === 'Zurgo and Ojutai' && card?.enteredTurn === game.turnNumber) return true;
  if (low === 'indestructible' && gimliIndestructibleB197A(game, card, def)) return true;   // b197A
  // b179C: Mammoth Harness "Enchanted creature loses flying." (an attached Aura/Equipment that takes the keyword away; a keyword granted by a temporary effect still counts)
  if (game && card && low && !tempEffects(card, 'keyword').some(e => e.enabled !== false && String(e.keyword || '').toLowerCase() === low)) {
    for (const q of game.players || []) for (const a of q.deck?.battlefield || []) {
      if (a.attachedTo !== card.instanceId) continue;
      for (const line of String(definition(game, a)?.oracleText || '').replace(/\([^()]*\)/g, '').split('\n'))
        { const lm = line.trim().match(/^(?:Enchanted|Equipped) creature loses ([a-z ,]+?)\.?$/i); if (lm && lm[1].split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim().toLowerCase()).includes(low)) return false; }
    }
  }
  if ((def?.keywords || []).some(x => String(x).toLowerCase() === low))
    return true;
  // Batch 81 review: an animation's keywords ("becomes a 2/2 creature with flying") count even when the caller passes the bare definition (the text scan used to cover this by accident).
  if (tempEffects(card, 'animate').some(e => !e.loseAbilities && (e.keywords || []).some(k => String(k).toLowerCase() === low)))
    return true;
  // Keyword text on the card (lines that only grant it "as long as …" are checked by conditionalSelf below).
  if (new RegExp(`\\b${n.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i').test(String(def?.oracleText || '').split('\n').filter(l => !/\bas long as\b/i.test(l) && !/^As .+? enters?(?: or is turned face up)?, /.test(l) && !(/^(?:(?:[A-Z][a-z]+ — )?(?:When|Whenever|At the beginning of)\b|[^:]*\{[^}]+\}[^:]*: )/.test(l.trim()) && new RegExp(`\\bgains? (?:[a-z ,]*?\\b)?${n.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i').test(l)) /* b179C: a triggered or activated line that only grants the keyword (Spitting Slug "gains first strike until end of turn", Disciple of Kangee "gains flying") */ && !/^Max speed — /.test(l) && !/\bchoose a kind of counter at random\b/i.test(l) /* b213A: Crystalline Giant only names the keywords */ && !/^When this creature enters, if it was kicked with its (?:\{[^}]+\})+ kicker, destroy target creature with flying\.?$/i.test(l) /* b191B: Sunscape Battlemage does not itself fly */ && !/^Mounts and Vehicles you control have /.test(l) && !/^Horses you control have haste\b/.test(l) && !/^Dragons you control have indestructible\.?$/i.test(l.trim()) /* b212B: Call the Spirit Dragons is not itself indestructible */ && !/^(?:During your turn|As long as it's your turn), [^,.]+ has indestructible\.?$/i.test(l) /* b214A: Maarika */ /* b185B: granted below (Shadowfax, Cait) */ && !/^[^.]*? enters(?: the battlefield)? with an? (?:flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|trample|vigilance) counter on (?:it|her|him)\.?$/i.test(l) /* b185B: the counter grants it (Leatherhead loses hexproof with the counter) */ && !/\bDo the same for flying, first strike, double strike, /i.test(l) && !/\bThe same is true for\b/i.test(l) /* b192A: Odric only names them (he counted as having all of them) */ /* b185B: Super-Adaptoid only names them */ && !COLOUR_KEYWORDS.test(l) && !/^[^:\n]+: [^\n]*\b(?:gains?|loses?)\b[^\n]*\buntil end of turn\b/i.test(l) /* b179A: an activated "…: this creature gains flying and loses trample until end of turn" line names keywords it only grants for a turn (Canopy Dragon, Stream Hopper) */ && !/\bgains? [a-z ]+ until end of turn if you control a creature with [a-z ]+\. The same is true for /i.test(l) && !/\bfor each \{[WUBRG]\}\{[WUBRG]\} spent to cast it, it gets \+\d+\/\+\d+ and gains /i.test(l) /* b177B: Bladecoil Serpent's red line */).map(l => l.replace(/\([^()]*\)/g, '').replace(/\bwith(?:out)?\b[^.;\n]*/gi, '')) /* batch 81 review: reminder text and "… with flying" phrases name the keyword without granting it (every Reach creature and Dragon Egg flew) */.join('\n')))   // b170B: the Kolodin line grants haste to others, not to itself   // b173A: Majestic Myriarch's line names twelve keywords it only gains conditionally
    return true;
  if (Number(card?.counters?.[low] || 0) > 0 && /^(?:flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|shadow|trample|vigilance)$/.test(low)) return true;   // b116C: keyword counters (a flying counter)
  if (tempEffects(card, 'keyword').some(e => e.enabled !== false && String(e.keyword || '').toLowerCase() === low))
    return true;
  if (low === 'flying' && featherB196C(card)) return true;   // b196C: Aven Mimeomancer
  // b188A: Illusion Spinners "This creature has hexproof as long as it's untapped."
  if (low === 'hexproof' && card && !card.tapped && /(?:^|\n)This creature has hexproof as long as it[\u2019']s untapped\b/i.test(String(def?.oracleText || ''))) return true;
  // b185B: "During your turn, Cait has indestructible."
  if (low === 'indestructible' && game && card && game.activePlayerId === card.controllerId && /(?:^|\n)(?:During your turn|As long as it's your turn), [^,.\n]+ has indestructible\.?(?:\n|$)/i.test(String(def?.oracleText || ''))) return true;
  if (game && card && /as long as|Max speed — /i.test(String(def?.oracleText || '')) && conditionalSelf(game, card, def).keywords.includes(low))
    return true;
  // Batch 81 review: "Each (other) creature you control with a +1/+1 counter on it has <keyword>." (Ainok Bond-Kin, Abzan Falconer, Hagra Constrictor … 20 cards) was never applied to anyone.
  if (game && card && Number(card.counters?.['+1/+1'] || 0) > 0) {
    for (const q of game.players || []) for (const src of q.deck?.battlefield || []) {
      if ((src.controllerId || q.playerId) !== card.controllerId || src.phasedOut || src.faceDown) continue;
      for (const line of String(definition(game, src)?.oracleText || '').split('\n')) {
        const m = line.replace(/\([^()]*\)/g, '').trim().match(/^Each (other )?creature you control with an? \+1\/\+1 counter on it has ([a-z ]+)\.?$/i);
        if (m && m[2].toLowerCase() === low && !(m[1] && src.instanceId === card.instanceId) && /\bCreature\b/.test(definition(game, card)?.typeLine || def?.typeLine || '')) return true;
      }
    }
  }
  if (game && card) {
    const targetController = card.controllerId;
    for (const { source, text } of staticSources(game, targetController))
      {
        for (const line of text.split('\n')) {
          // Scion of Draco: "Each creature you control has vigilance if it's white, hexproof if it's blue, …" (per colour of the creature)
          if (COLOUR_KEYWORDS.test(line)) {
            for (const part of line.replace(/^Each creature you control has /i, '').replace(/\.$/, '').split(/,\s*(?:and\s+)?|\s+and\s+(?=[a-z ]+ if it)/i)) {
              const g = part.trim().match(/^([a-z ]+?) if it'?s (white|blue|black|red|green)$/i);
              if (g && g[1].toLowerCase() === low && (def?.colors || []).includes({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[g[2].toLowerCase()])) return true;
            }
            continue;
          }
          // b202C: "Each artifact creature you control has melee, trample, and haste." (Depthshaker Titan) was never applied.
          if (/^Each artifact creature you control has melee, trample, and haste\.?$/i.test(line.trim()) && ['melee', 'trample', 'haste'].includes(low) && /\bArtifact\b/.test(String(definition(game, card)?.typeLine || '')) && /\bCreature\b/.test(String(definition(game, card)?.typeLine || ''))) return true;
          // b211B: "Creatures you control that are enchanted or equipped have double strike." (Halvar, God of Battle) was never applied.
          if (low === 'double strike' && /^Creatures you control that are enchanted or equipped have double strike\.?$/i.test(line.trim())) { if (/\bCreature\b/.test(String(definition(game, card)?.typeLine || '')) && (game.players || []).some(q => (q.deck?.battlefield || []).some(x => x.attachedTo === card.instanceId && !x.phasedOut && /\b(?:Aura|Equipment)\b/.test(String(definition(game, x)?.typeLine || ''))))) return true; continue; }
          // b198B: "Attacking creatures you control have first strike." (Stensia Masquerade) was never applied.
          { const at = line.trim().match(/^Attacking creatures you control have (flying|first strike|double strike|deathtouch|haste|lifelink|menace|trample|vigilance|indestructible)\.?$/i);
            if (at && at[1].toLowerCase() === low && (game.combatState?.attackers || []).some(x => x.instanceId === card.instanceId)) return true; }
          // b185A: Commander Mustard "Other Soldiers you control have vigilance, trample, and haste." (no word "creatures")
          { const ms = line.trim().match(/^Other Soldiers you control have (vigilance, trample, and haste)\.?$/i);
            if (ms) { if (source.instanceId !== card.instanceId && (/\bSoldier\b/.test(String(def?.typeLine || '').split('\u2014')[1] || '') || /\bChangeling\b/i.test(String(def?.oracleText || ''))) && ms[1].split(/,\s*(?:and\s+)?/).some(x => x.toLowerCase() === low)) return true; continue; } }
          // b170B: "Mounts and Vehicles you control have haste." (Kolodin, Triumph Caster)
          if (low === 'haste' && /^Mounts and Vehicles you control have haste\.?$/i.test(line.trim())) { if (/\b(?:Mount|Vehicle)\b/.test(String(def?.typeLine || '').split('—')[1] || '')) return true; continue; }
          // b204A: "Creatures you control with three or more +1/+1 counters on them have haste." (Runadi)
          if (low === 'haste' && /^Creatures you control with three or more \+1\/\+1 counters on them have haste\.?$/i.test(line.trim())) { if (Number(card.counters?.['+1/+1'] || 0) >= 3) return true; continue; }
          // b185B: "Horses you control have haste." (Shadowfax)
          if (low === 'haste' && /^Horses you control have haste\.?(?:\s*\(|$)/i.test(line.trim())) { if (/\bHorse\b/.test(String(def?.typeLine || '').split('\u2014')[1] || '') || /\bChangeling\b/.test(String(def?.oracleText || ''))) return true; continue; }
          // b212B: Call the Spirit Dragons "Dragons you control have indestructible." (no word "creatures") was never applied.
          if (low === 'indestructible' && /^Dragons you control have indestructible\.?$/i.test(line.trim())) { if (/\bDragon\b/.test(String(def?.typeLine || '').split('\u2014')[1] || '') || /(?:^|\n)\s*Changeling\b/.test(String(def?.oracleText || ''))) return true; continue; }
          if (low === 'haste' && /^Other Daleks you control have haste\.?$/i.test(line.trim())) { if (source.instanceId !== card.instanceId && /\bDalek\b/.test(String(def?.typeLine || '').split('\u2014')[1] || '')) return true; continue; }   // b184A: The Dalek Emperor
          // b192A: "Creature tokens you control have haste." (Brudiclad) was never applied.
          { const tk = line.trim().match(/^Creature tokens you control have (flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|trample|vigilance)\.?$/i);
            if (tk) { if (tk[1].toLowerCase() === low && card.token && /\bCreature\b/.test(String(def?.typeLine || '').split('\u2014')[0])) return true; continue; } }
          const m = line.match(/^(Other\s+)?(.*?creatures?) you control (?:get [+-]\d+\/[+-]\d+ and )?(?:have|gain) ([A-Za-z][A-Za-z ,-]+)(?:\.|$)/i);
          if (!m)
            continue;
          if (m[1] && source.instanceId === card.instanceId)
            continue;
          if (!subtypeMatch(def, m[2]))
            continue;
          const kws = m[3].split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim().toLowerCase());
          if (kws.includes(low))
            return true;
        }
      }
  }
  return false;
}
const kw = (card, def, k, game) => cardHasKeyword(card, def, k, game);
function locatePlayer(game, id) { return game.players.find(p => p.playerId === id); }
function findPermanent(game, id) { for (const player of game.players || []) { const card = (player.deck?.battlefield || []).find(c => c.instanceId === id); if (card) return { player, card }; } return null; }
function locateCard(player, id) { return player?.deck?.battlefield?.find(c => c.instanceId === id) || null; }
function commanderFor(player, card) { return player?.commanders?.find(c => c.cardId === card?.definitionId && c.zone === 'battlefield') || null; }
function toxicValue(def) { const ms = [...String(def?.oracleText || '').replace(/[^\n]*\bgains? toxic\b[^\n]*/gi, '') /* b197A: a line that grants toxic is not the creature's own (Plague Nurse counted 3) */.matchAll(/\bToxic\s+(\d+)\b/ig)]; return ms.reduce((n, m) => n + Number(m[1] || 0), 0); }
function isIndestructible(card, def, game) { return kw(card, def, 'Indestructible', game); }
function isDeathtouch(card, def, game) { return kw(card, def, 'Deathtouch', game); }
function isLifelink(card, def, game) { return kw(card, def, 'Lifelink', game); }
function isInfect(card, def, game) { return kw(card, def, 'Infect', game); }
function isWither(card, def, game) { return kw(card, def, 'Wither', game); }
function isTrample(card, def, game) { return kw(card, def, 'Trample', game); }
function hasFirst(card, def, game) { return kw(card, def, 'First strike', game); }
function hasDouble(card, def, game) { return kw(card, def, 'Double strike', game); }
function dealsInStep(card, def, step, game) { return step === 'first' ? (hasFirst(card, def, game) || hasDouble(card, def, game)) : (!hasFirst(card, def, game) || hasDouble(card, def, game)); }
function lethalFor(blocker, bdef, source, sourceDef, game) { return isDeathtouch(source, sourceDef, game) ? 1 : Math.max(0, effectiveToughness(blocker, bdef, game) - Number(blocker?.damageMarked || 0)); }
function queueCreatureDamage(queue, sourcePlayer, source, sourceDef, targetPlayer, target, targetDef, amount) { if (amount > 0)
  queue.push({ kind: 'creature', sourcePlayer, source, sourceDef, targetPlayer, target, targetDef, amount }); }
function queuePlayerDamage(queue, sourcePlayer, source, sourceDef, targetPlayer, amount) { if (amount > 0)
  queue.push({ kind: 'player', sourcePlayer, source, sourceDef, targetPlayer, amount }); }
function smartAttackerAssignment({ power, blockers, game, source, sourceDef, trample }) {
  const out = [];
  let remaining = power;
  if (trample) {
    for (const b of blockers) {
      const bd = definition(game, b.card), need = Math.min(remaining, lethalFor(b.card, bd, source, sourceDef, game));
      out.push({ blockerId: b.card.instanceId, amount: need });
      remaining -= need;
    }
    return { blockers: out, target: Math.max(0, remaining) };
  }
  if (blockers.length) {
    for (const b of blockers) {
      if (remaining <= 0)
        break;
      const bd = definition(game, b.card), need = Math.min(remaining, Math.max(1, lethalFor(b.card, bd, source, sourceDef, game)));
      out.push({ blockerId: b.card.instanceId, amount: need });
      remaining -= need;
    }
    if (remaining > 0) {
      const last = out[out.length - 1];
      if (last)
        last.amount += remaining;
    }
  }
  return { blockers: out, target: 0 };
}
function emit(onEvent, e) { try {
  onEvent?.(e);
}
catch (err) {
  console.error('Combat event bridge failed', err);
} }
function combatDamageAfterPrevention(game, targetId, amount, sourceId = null) { const dealtB210B = combatPreventB210B(game, targetId, amount, sourceId); noteDamageB210B(game, targetId, sourceId, dealtB210B); return dealtB210B; }   // b210B
function combatPreventB210B(game, targetId, amount, sourceId) { let left = combatDamageB216B(game, sourceId, combatDamageB214A(game, sourceId, Math.max(0, Number(amount || 0)))) /* b214A: Impulsive Maneuvers; b216B: Goblin Psychopath */; if (game.unpreventableTurn === game.turnNumber) return left; if (left > 0 && damageStopped(game, targetId, sourceId)) return 0; if (doomedB210A(game, targetId, left)) return 0; /* b210A */ const owner = game.players.find(p => (p.deck?.battlefield || []).some(c => c.instanceId === targetId)); const card = owner?.deck?.battlefield?.find(c => c.instanceId === targetId); if (left > 0 && Number(card?.counters?.shield || 0) > 0) {
  card.counters.shield = Math.max(0, Number(card.counters.shield) - 1);
  return 0;
} for (const shield of game.damagePrevention || []) {
  if (left <= 0)
    break;
  if ((!shield.anyTarget && shield.targetId !== targetId) || (shield.sourceId && shield.sourceId !== sourceId) || Number(shield.amount || 0) <= 0 || !shieldFitsB111(game, shield, targetId, sourceId, true))
    continue;
  const used = Math.min(left, Number(shield.amount || 0));
  shield.amount = shield.oneShot ? 0 : shield.amount - used;   // "the next time … prevent that damage" is used up by the first damage
  left -= used;
  if (shield.b190B) preventedB190B(game, shield, sourceId, used);   // b190B: Samite Ministration
  if (shield.b192A) preventedB192A(game, shield, sourceId, used);   // b200A: Deflecting Palm / Honorable Passage against combat damage too
  if (shield.b195B) preventedB195B(game, shield, used);   // b195B: Ria Ivor
  if (shield.b207A) preventedB207A(game, shield, used, queueB207A);   // b207A: Awe Strike
  if (shield.b179B) queueRedirectB179B(game, shield, used, sourceId);   // b179B: redirected damage (flushed below)
  if (shield.b210B) preventedB210B(game, shield, sourceId, used);   // b210B
  if (shield.b211C) preventedB211C(game, shield, sourceId, used);   // b211C: Comeuppance
  if (shield.countersB190A && card) { card.counters = card.counters || {}; card.counters[shield.countersB190A] = Number(card.counters[shield.countersB190A] || 0) + used; }   // b203A: Test of Faith / Gatta and Luzzu against combat damage too
} game.damagePrevention = (game.damagePrevention || []).filter(s => Number(s.amount || 0) > 0); flushRedirectB179B(game); return left; }
function applyQueue(game, queue, events, onEvent) {
  tickB210B(game);   // b210B: one combat damage step = one damage event
  // Per source, what it hit this step: "Whenever ~ deals combat damage" triggers once per step,
  // whether it attacked or blocked, and however many things it damaged.
  const dealt = new Map();
  for (const hit of queue) {
    const { sourcePlayer, source, sourceDef } = hit;
    // "This creature assigns no combat damage this turn." (Bone Dancer, Laccolith Whelp)
    if ((source?.temporaryEffects || []).some(e => e?.kind === 'no-combat-damage' && (e.combatNumber == null || e.combatNumber === Number(game.combatNumber || 1)))) continue;   // b181A: "this combat" (Master of Cruelties)
    const targetId = hit.kind === 'player' ? hit.targetPlayer.playerId : hit.target.instanceId;
    const tripleB151C = hit.kind === 'player' && (source?.temporaryEffects || []).some(e => e?.kind === 'b151C-triple-damage' && e.ownerId !== targetId) ? 3 : 1;   // b151C: Jeska, Thrice Reborn: "it deals triple that damage to that player instead" (one of the effect owner's opponents)
    const boosted = damageAmount(game, { sourceControllerId: sourcePlayer.playerId, colors: sourceDef?.colors || [], targetPlayerId: hit.kind === 'player' ? targetId : null, targetControllerId: hit.kind === 'player' ? null : (hit.target.controllerId || null) }, Number(hit.amount || 0) * tripleB151C);
    const fog = (game.combatPrevention || []).some(x => x.turn === game.turnNumber && game.unpreventableTurn !== game.turnNumber && (x.combatB204B == null || x.combatB204B === Number(game.combatNumber || 1)) /* b204B: "this combat" */ && (x.scope === 'all' || (x.scope === 'you' && hit.kind === 'player' && x.playerId === targetId) || (x.scope === 'card' && (x.cardId === targetId || x.cardId === source?.instanceId)) || (x.scope === 'by-card' && x.cardId === source?.instanceId) || (x.scope === 'not-card' && x.cardId !== source?.instanceId) || (x.scope === 'to-card' && x.cardId === targetId) || (x.scope === 'players' && hit.kind === 'player') || (x.scope === 'power-le' && Number(effectivePower(source, sourceDef, game)) <= Number(x.limit)) || combatPreventsB121A(x, hit) || combatPreventsB188C(x, source, sourceDef) /* b188C */ || combatPreventsB204A(game, x, hit) /* b204A */ || combatPreventsB199A(game, x, source, sourceDef) /* b199A */ || combatPreventsB207C(game, x, source) /* b207C: Snag */ || (x.scope === 'b145B' && (game.combatState?.attackers || []).some(a => a.instanceId === source?.instanceId))))   // b145B: Harmless Assault   // b121A: by / to a set of creatures;
    const sokB151C = hit.kind === 'player' && boosted > 0 && game.unpreventableTurn !== game.turnNumber && (source?.temporaryEffects || []).some(e => e?.kind === 'b151C-sokrates');   // b151C: Sokrates: prevent that damage; its controller and that player each draw half that many cards
    const original = boosted, amount = fog || sokB151C ? 0 : combatDamageAfterPrevention(game, targetId, original, source?.instanceId), prevented = original - amount;
    if (sokB151C && Math.floor(boosted / 2) > 0) {
      for (const drawer of [sourcePlayer.playerId, targetId]) { try { applyEffects(game, drawer, [{ kind: 'draw', scope: 'you', amount: Math.floor(boosted / 2) }], { sourceId: null }); } catch { /* drawn by hand */ } }
      events.push(`${definition(game, source)?.name || 'The creature'}'s damage to ${hit.targetPlayer.displayName} is prevented: each of them draws ${Math.floor(boosted / 2)} card${Math.floor(boosted / 2) === 1 ? '' : 's'}.`);
    }
    if (hit.kind === 'player') {
      const target = hit.targetPlayer;
      if (amount > 0 && isInfect(source, sourceDef, game)) {
        target.poison = Math.max(0, Number(target.poison || 0) + poisonGainB215C(game, target, amount));   // b215C: Melira
        events.push(`${target.displayName} gets ${amount} poison counter${amount === 1 ? '' : 's'} from ${sourceDef?.name || 'an attacker'}.`);
      }
      else if (amount > 0) {
        if (!lifeFixed(game, target)) target.life = Math.max(0, Number(target.life || 0) - amount);
        events.push(`${target.displayName} takes ${amount} combat damage from ${sourceDef?.name || 'an attacker'}.`);
      }
      if (prevented)
        events.push(`${prevented} combat damage to ${target.displayName} is prevented.`);
      // Inkshield: "For each 1 damage prevented this way, create a 2/1 … Inkling creature token with flying."
      const ink = fog && prevented > 0 && (game.combatPrevention || []).find(x => x.turn === game.turnNumber && x.scope === 'you' && x.playerId === targetId && x.tokenPerDamage);
      if (ink) { try { applyEffects(game, ink.playerId, [{ ...ink.tokenPerDamage, amount: prevented }], { sourceId: null }); events.push(`${target.displayName} creates ${prevented} token${prevented === 1 ? '' : 's'}.`); } catch { /* the tokens are made by hand */ } }
      const tox = amount > 0 ? toxicValue(sourceDef) + grantedToxicB197A(source) : 0;   // b197A: granted toxic
      if (tox > 0) {
        target.poison = Math.max(0, Number(target.poison || 0) + poisonGainB215C(game, target, tox));   // b215C: Melira
        events.push(`${target.displayName} gets ${tox} poison counter${tox === 1 ? '' : 's'} from toxic.`);
      }
      const cmd = commanderFor(sourcePlayer, source);
      if (amount > 0 && cmd && game.rulesConfig?.commanderDamage !== false && !isInfect(source, sourceDef, game)) {
        target.commanderDamage = target.commanderDamage || {};
        target.commanderDamage[cmd.id] = Number(target.commanderDamage[cmd.id] || 0) + amount;
        events.push(`${target.displayName} has taken ${target.commanderDamage[cmd.id]} commander damage from ${sourceDef?.name || 'that commander'}.`);
      }
      sourcePlayer.counters = sourcePlayer.counters || {};
      sourcePlayer.counters.damageDealt = Number(sourcePlayer.counters.damageDealt || 0) + amount;
      if (amount > 0 && isLifelink(source, sourceDef, game)) {
        const gained = lifeGainAmount(game, sourcePlayer.playerId, amount);
        sourcePlayer.life = Math.max(0, Number(sourcePlayer.life || 0) + gained);
        emit(onEvent, { type: 'life-gained', playerId: sourcePlayer.playerId, amount: gained, sourceId: source.instanceId, controllerId: sourcePlayer.playerId });
      }
      if (amount > 0)
        emit(onEvent, { type: 'combat-damage-player', sourceId: source.instanceId, definitionId: source.definitionId, controllerId: sourcePlayer.playerId, playerId: target.playerId, amount, power: effectivePower(source, sourceDef, game) });   // b134A: Subira (power 2 or less)
      if (amount > 0)
        noteDealt(dealt, hit, amount, 'player');
    }
    else {
      const target = hit.target, targetType = String(definition(game, target)?.typeLine || '');
      // Damage to a planeswalker removes loyalty, to a battle removes defense (rule 120.3c, 120.3h).
      const counter = /\bPlaneswalker\b/i.test(targetType) ? 'loyalty' : /\bBattle\b/i.test(targetType) ? 'defense' : null;
      if (amount > 0 && counter) {
        target.counters = target.counters || {};
        target.lastCounterBefore = Number(target.counters[counter] || 0);   // Rith: excess damage to a planeswalker
        { const left = Math.max(0, Number(target.counters[counter] || 0) - amount); target.counters[counter] = counter === 'loyalty' ? loyaltyAfterDamage(game, target, left) : left; }
        events.push(`${definition(game, target)?.name || 'It'} loses ${amount} ${counter} (${target.counters[counter]} left).`);
      }
      if (counter && !/\bCreature\b/i.test(targetType)) { /* not a creature: no damage marked */ }
      else if (amount > 0 && (isInfect(source, sourceDef, game) || isWither(source, sourceDef, game))) {
        target.counters = target.counters || {};
        target.counters['-1/-1'] = Number(target.counters['-1/-1'] || 0) + amount;
      }
      else if (amount > 0)
        target.damageMarked = Number(target.damageMarked || 0) + amount;
      if (amount > 0 && isDeathtouch(source, sourceDef, game))
        target.deathtouchDamage = true;
      if (prevented)
        events.push(`${prevented} combat damage to ${definition(game, target)?.name || 'a creature'} is prevented.`);
      if (amount > 0 && isLifelink(source, sourceDef, game)) {
        const gained = lifeGainAmount(game, sourcePlayer.playerId, amount);
        sourcePlayer.life = Math.max(0, Number(sourcePlayer.life || 0) + gained);
        emit(onEvent, { type: 'life-gained', playerId: sourcePlayer.playerId, amount: gained, sourceId: source.instanceId, controllerId: sourcePlayer.playerId });
      }
      if (amount > 0)
        emit(onEvent, { type: 'combat-damage-creature', sourceId: source.instanceId, definitionId: source.definitionId, controllerId: sourcePlayer.playerId, targetId: target.instanceId, amount, targetControllerId: target.controllerId || null /* b147C: Soul Charmer "that creature's controller" */, power: effectivePower(source, sourceDef, game) });   // b134A
      if (amount > 0)
        noteDealt(dealt, hit, amount, /Planeswalker/i.test(definition(game, target)?.typeLine || '') ? 'planeswalker' : /Battle/i.test(definition(game, target)?.typeLine || '') ? 'battle' : 'creature');
    }
  }
  for (const d of dealt.values())
    emit(onEvent, { type: 'combat-damage-dealt', sourceId: d.sourceId, definitionId: d.definitionId, controllerId: d.controllerId, amount: d.amount, to: [...d.to] });
}
function noteDealt(dealt, hit, amount, kind) {
  const id = hit.source.instanceId;
  const row = dealt.get(id) || { sourceId: id, definitionId: hit.source.definitionId, controllerId: hit.sourcePlayer.playerId, amount: 0, to: new Set() };
  row.amount += amount;
  row.to.add(kind);
  dealt.set(id, row);
}
function stateBasedDeaths(game, events, onEvent) {
  // Repeat because one death can change anthem effects and make another creature lethal.
  let changed = true, guard = 0;
  while (changed && guard++ < 20) {
    changed = false;
    for (const p of game.players) {
      const bf = p.deck?.battlefield || [];
      for (let i = bf.length - 1; i >= 0; i--) {
        const c = bf[i], d = definition(game, c);
        if (!/Creature/i.test(d?.typeLine || ''))
          continue;
        const t = effectiveToughness(c, d, game), lethal = t <= 0 || Number(c.damageMarked || 0) >= t || !!c.deathtouchDamage;
        if (!lethal)
          continue;
        if (t > 0 && (isIndestructible(c, d, game) || regenerates(game, c)))
          continue;
        const wasAloneB216B = aloneB216B(game, c.instanceId);   // b216B: Thijarian Witness
        bf.splice(i, 1);
        const exiledInstead = graveyardDestination(game, c) === 'exile';   // before its temporary effects are cleared (Unearth, Suplex)
        const last = { aloneB216B: wasAloneB216B /* b216B */, textBox: c.textBox, counters: { ...(c.counters || {}) }, castMode: c.castMode || null, auraControllers: game.players.flatMap(q => (q.deck?.battlefield || []).filter(a => a.attachedTo === c.instanceId && /\bAura\b/.test(game.cardDefinitions?.[a.definitionId]?.typeLine || '')).map(a => a.controllerId || q.playerId)) };
        c.zone = 'graveyard';
        c.tapped = false;
        c.damageMarked = 0;
        c.deathtouchDamage = false;
        c.counters = {};
        c.temporaryEffects = [];
        dropTextBox(c);
        clearCastState(c, 'graveyard');
        const owner = game.players.find(x => x.playerId === c.ownerId) || p;
        const exiled = exiledInstead || graveyardDestination(game, c) === 'exile';
        if (exiled)
          c.zone = 'exile';
        if (!c.token)
          owner.deck[exiled ? 'exile' : 'graveyard'].push(c);
        events.push(`${d?.name || 'A creature'} dies${c.token ? ' and the token ceases to exist' : ` and is put into ${owner.displayName}'s graveyard`}.`);
        if (!exiled) emit(onEvent, { type: 'dies', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: p.playerId, ownerId: c.ownerId, typeLine: d?.typeLine || '', token: !!c.token, last });
        emit(onEvent, { type: 'leaves-battlefield', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: p.playerId, ownerId: c.ownerId, destination: 'graveyard', typeLine: d?.typeLine || '', token: !!c.token, last });
        changed = true;
      }
    }
  }
}
function resolveStep(game, cs, step, events, onEvent) {
  cs.damageSteps = Number(cs.damageSteps || 0) + 1;   // "one or more … deal combat damage" triggers once for each damage step
  const queue = [];
  for (const a of cs.attackers) {
    const attackerPlayer = locatePlayer(game, a.playerId), defender = locatePlayer(game, a.defenderId), attacker = locateCard(attackerPlayer, a.instanceId);
    if (!attacker || !defender)
      continue;
    const ad = definition(game, attacker);
    const assignments = cs.blocks?.[defender.playerId]?.assignments?.filter(x => x.attackerId === a.instanceId) || [];
    const blockerRows = assignments.map(x => ({ assignment: x, card: locateCard(defender, x.blockerId) })).filter(x => x.card);
    const blockedEver = assignments.length > 0 || a.blocked === true;
    // Attacking a planeswalker or battle: unblocked (and trample) damage goes to it. If it has left
    // the battlefield, that damage is not dealt (rule 506.4).
    const attacked = a.targetId ? findPermanent(game, a.targetId) : null;
    const hitDefender = (amount) => {
      if (!a.targetId) return queuePlayerDamage(queue, attackerPlayer, attacker, ad, defender, amount);
      if (attacked) queueCreatureDamage(queue, attackerPlayer, attacker, ad, attacked.player, attacked.card, definition(game, attacked.card), amount);
    };
    if (dealsInStep(attacker, ad, step, game)) {
      const power = combatDamagePowerB134C(attacker, ad, game);   // b134C: Bill the Pony / Plagon: assigns damage equal to its toughness
      if (!blockedEver) {
        // b177C: Kjeldoran Royal Guard: damage that unblocked creatures would deal to the player is dealt to the Guard instead
        const rid = !a.targetId ? redirectIdB177C(game, defender) : null, rd = rid ? findPermanent(game, rid) : null;
        if (rd) queueCreatureDamage(queue, attackerPlayer, attacker, ad, rd.player, rd.card, definition(game, rd.card), power);
        else hitDefender(power);
      }
      else if (blockerRows.length) {
        const trample = isTrample(attacker, ad, game);
        const plan = (a.damageAssignments?.[step]) || smartAttackerAssignment({ power, blockers: blockerRows, game, source: attacker, sourceDef: ad, trample });
        let assigned = 0;
        for (const part of plan.blockers || []) {
          const row = blockerRows.find(x => x.card.instanceId === part.blockerId);
          if (!row)
            continue;
          const amt = Math.max(0, Math.min(power - assigned, Number(part.amount || 0)));
          assigned += amt;
          queueCreatureDamage(queue, attackerPlayer, attacker, ad, defender, row.card, definition(game, row.card), amt);
        }
        if (trample) {
          const spill = Math.max(0, Math.min(power - assigned, Number(plan.target ?? (power - assigned))));
          hitDefender(spill);
        }
      }
      else if (isTrample(attacker, ad, game))
        hitDefender(power);
    }
    for (const row of blockerRows) {
      const bd = definition(game, row.card);
      if (dealsInStep(row.card, bd, step, game))
        queueCreatureDamage(queue, defender, row.card, bd, attackerPlayer, attacker, ad, combatDamagePowerB134C(row.card, bd, game));
    }
  }
  applyQueue(game, queue, events, onEvent);
  stateBasedDeaths(game, events, onEvent);
}
export function resolveCombat(game, { attackerPlayerId = null, onEvent = null } = {}) {
  const cs = game.combatState;
  if (!cs || !Array.isArray(cs.attackers))
    throw new Error('No combat state is available.');
  const events = [];
  if (!cs.attackers.length) {
    cs.resolved = true;
    cs.waitingFor = null;
    return { events, damage: [] };
  }
  const ap = attackerPlayerId || cs.attackers[0]?.playerId;
  for (const a of cs.attackers) {
    const defender = locatePlayer(game, a.defenderId);
    const assignments = cs.blocks?.[a.defenderId]?.assignments?.filter(x => x.attackerId === a.instanceId) || [];
    const source = locateCard(locatePlayer(game, a.playerId), a.instanceId), sd = definition(game, source);
    for (const x of assignments) {
      const bc = locateCard(defender, x.blockerId), bd = definition(game, bc);
      if (bc)
        events.push(`${defender.displayName} blocks ${sd?.name || 'an attacker'} with ${bd?.name || 'a creature'}.`);
    }
  }
  resolveStep(game, cs, 'first', events, onEvent);
  resolveStep(game, cs, 'normal', events, onEvent);
  cs.damage = cs.damage || [];
  cs.damage.push({ resolvedAt: new Date().toISOString(), attackerPlayerId: ap });
  cs.waitingFor = null;
  cs.resolved = true;
  game.phase = 'end-combat';
  const losses = evaluateLosses(game);
  for (const x of losses.newly || []) {
    const q = game.players.find(p => p.playerId === x.playerId);
    events.push(`${q?.displayName || 'A player'} loses the game (${x.reason}).`);
  }
  return { events, damage: cs.damage, losses };
}
export function clearMarkedDamage(game) { for (const p of game.players || [])
  for (const c of p.deck?.battlefield || []) {
    c.damageMarked = 0;
    c.deathtouchDamage = false;
  } }
