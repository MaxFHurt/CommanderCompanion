// Phase 14 batch 62 (agent C), third pass over by-hand cards (ranks ~14,250 and down). All code here; other files have only hook lines.
//  - Gnarlroot Trapper, Totentanz, Accursed Horde, Unraveling Mummy, Dire Fleet Poisoner: "Target attacking/blocking <Creature type> [you control] gains <keywords>
//    [/ gets +N/+M and gains <keywords>] until end of turn" (the plain reader only knew "target attacking creature"; the type is a creature type of the target).
//  - Syphon Soul: "<Name> deals N damage to each other player." (every other player is an opponent in Commander)
//  - Hunted Wumpus: "each other player may put a creature card from their hand onto the battlefield" (Show and Tell for everyone but the controller; b167C reads others:true)
//  - Rosheen, Roaring Prophet: "Mill N cards. You may put a card with {X} in its mana cost from among them into your hand."
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const TYPESET = new Set([...CREATURE_TYPES].map(x => String(x).toLowerCase()));
const NUMW = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const isSelfName = (name, sourceName) => { const full = String(sourceName || '').replace(/\u2019/g, "'"), short = full.split(',')[0].trim(); return !!name && (/^(?:this (?:creature|permanent|artifact|enchantment|card|spell)|it)$/i.test(name) || name === full || name === short); };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB172C(text, compileFn, sourceName) {
  const s = norm(text);
  let m;

  // ---- "Target attacking Elf you control gains deathtouch until end of turn." (creature type + attacking: scope "target elf creature you control attacking")
  if ((m = s.match(/^target (attacking|blocking) ([A-Za-z]+)( you control)? (gains? [a-z ,]+|gets? [+-]\d+\/[+-]\d+ and gains? [a-z ,]+) until end of turn\.?$/i)) && TYPESET.has(m[2].toLowerCase())
      && !/^(?:attacking|blocking)$/i.test(m[2])) {
    if (m[1] === 'blocking') return null;   // the target check only knows attackers
    const r = compileFn(`Target attacking creature${m[3] || ''} ${m[4]} until end of turn.`, { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.requirements[0].scope !== `target attacking creature${m[3] || ''}`) return null;
    if (r.effects.some(e => e.bind !== r.requirements[0].bind || !/^(?:grant-keyword|pump)$/.test(e.kind))) return null;
    const scope = `target ${m[2].toLowerCase()} creature${m[3] || ''} attacking`;
    return done(r.effects, [{ ...r.requirements[0], scope, label: `target attacking ${m[2]}${m[3] || ''}` }]);
  }

  // ---- Syphon Soul: damage to each other player.
  if ((m = s.match(/^(.+?) deals (\d+) damage to each other player\.?$/i)) && isSelfName(m[1], sourceName)) {
    const r = compileFn(`${m[1]} deals ${m[2]} damage to each opponent.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage-each' || r.effects[0].players !== 'opponents' || r.requirements.length) return null;
    return r;
  }

  // ---- Hunted Wumpus: every other player may put a card of the listed types from their hand onto the battlefield.
  if ((m = s.match(/^each other player may put (an? [a-z, ]+? card) (?:from their hand )?onto the battlefield(?: from their hand)?\.?$/i)) && !/ and\/or /.test(m[1])) {
    const r = compileFn(`Each player may put ${m[1].replace(/ or (?=enchantment|artifact|creature|land)/i, ', or ')} from their hand onto the battlefield.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b167C-each-put' || r.requirements.length !== 1) return null;
    return done([{ ...r.effects[0], others: true }], [{ ...r.requirements[0], others: true }]);
  }

  // ---- Rosheen: mill, then may put a card with {X} in its mana cost from among them into your hand (cardFitsWords reads the filter).
  if ((m = s.match(/^mill (a|one|two|three|four|five|six|seven|eight|nine|ten|\d+) cards?\. you may put a card with \{x\} in its mana cost from among them into your hand\.?$/i))) {
    const n = NUMW[m[1].toLowerCase()] ?? Number(m[1]);
    const r = compileFn(`Mill ${n} cards. You may put a creature card from among them into your hand.`, { sourceName });
    const pk = r?.effects?.[0]?.picks;
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'dig' || pk?.length !== 1 || pk[0].filter !== 'creature' || pk[0].min !== 0 || pk[0].max !== 1 || pk[0].to !== 'hand' || r.requirements.length !== 1 || r.requirements[0].kind !== 'dig') return null;
    const F = 'card with {X} in its mana cost', picks = [{ ...pk[0], filter: F }];
    return done([{ ...r.effects[0], picks }], [{ ...r.requirements[0], picks }]);
  }
  return null;
}
