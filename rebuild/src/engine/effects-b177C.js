// Phase 14 batch 67 (agent C), third pass over by-hand cards. All code here; other files have only hook lines.
//  - Silent Assassin: "Destroy target blocking creature at end of combat." (the target is chosen now, destroyed in the end-of-combat step)
//  - Molten Firebird / Ivory Gargoyle: "... return it ... at the beginning of the next end step and you skip your next draw step."
//    (b177C-skip-draw sets player.skipNextDraw; flow.js leaves out the whole next draw step)
//  - Swift Reckoning / Fated Clash / Scarring Memories: a leading "you may cast this spell as though it had flash if <state>" line.
//    The condition is checked when the spell is cast (selfFlashB177C, called from rules.js validatePlay); the rest of the text reads as before.
import { definitionFor, locateCardInGame } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

// The conditional self-flash lines this module understands (key -> pattern). Anything else keeps the old reading in rules.js.
const FLASH_LINES = {
  mastery: /spell mastery — if there are two or more instant and\/or sorcery cards in your graveyard, you may cast this spell as though it had flash\.?/i,
  clash: /you may cast this spell as though it had flash if a creature is attacking and a creature is blocking\.?/i,
  legend: /you may cast this spell as though it had flash if you control an attacking legendary creature\.?/i,
};

/** Whole-text reader: returns a compiled result or null. */
export function wholeB177C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Silent Assassin
  if ((m = s.match(/^destroy target (blocking|attacking) creature at end of combat\.?$/i))) {
    const r = c(`Destroy target ${m[1].toLowerCase()} creature.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.effects[0].bind !== 'target0' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ ...r.effects[0], soft: true }], requirements: [] }], r.requirements);
  }

  // ---- Molten Firebird / Ivory Gargoyle
  if ((m = s.match(/^(return it to the battlefield under its owner's control at the beginning of the next end step) and you skip your next draw step\.?$/i))) {
    const r = c(`${m[1]}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'delay' || r.requirements.length) return null;
    return done([...r.effects, { kind: 'b177C-skip-draw' }]);
  }
  if (/^you skip your next draw step\.?$/i.test(s)) return done([{ kind: 'b177C-skip-draw' }]);

  // ---- conditional self-flash line in front of a spell's own text
  for (const re of Object.values(FLASH_LINES)) {
    if ((m = s.match(new RegExp(`^${re.source} (.+)$`, 'i')))) {
      const r = c(m[1]);
      return ok(r) ? r : null;
    }
  }
  return null;
}

/** rules.js validatePlay: null when the card has no conditional self-flash line this module reads (old behaviour stays), else whether the condition holds now. */
export function selfFlashB177C(game, player, definition) {
  const text = String(definition?.oracleText || '').replace(/\s*\([^()]*\)/g, '');
  const key = Object.keys(FLASH_LINES).find(k => new RegExp(`(?:^|\\n)\\s*${FLASH_LINES[k].source}`, 'i').test(text));
  if (!key) return null;
  const all = (game?.players || []).flatMap(p => (p.deck?.battlefield || []).map(card => ({ card, p })));
  const typeOf = card => String(definitionFor(game, card)?.typeLine || '');
  const isCreature = card => /\bCreature\b/.test(typeOf(card).split('—')[0]);
  if (key === 'mastery') return (player?.deck?.graveyard || []).filter(card => /\b(?:Instant|Sorcery)\b/.test(typeOf(card).split('—')[0])).length >= 2;
  if (key === 'clash') return all.some(x => isCreature(x.card) && x.card.attacking) && all.some(x => isCreature(x.card) && x.card.blocking);
  if (key === 'legend') return all.some(x => isCreature(x.card) && x.card.attacking && (x.card.controllerId || x.p.playerId) === player?.playerId && /\bLegendary\b/.test(typeOf(x.card).split('—')[0]));
  return null;
}

/** Apply a b177C-* effect; returns true when handled. */
export function applyB177C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b177C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b177C-skip-draw') {
    if (me) { me.skipNextDraw = Number(me.skipNextDraw || 0) + 1; notes.push(`${me.displayName} will skip their next draw step.`); }
    return true;
  }
  return false;
}
