// Phase 15 batch 152 (agent C): whole-text readers. All code here; effects.js has only hook lines.
//  - Shadow Puppeteers: "You may have it become a red Dragon with base power and toughness 4/4 in addition to its other colors and types until end of turn."
//    (the attacking creature of the trigger; colour and type are ADDED, base power/toughness set)
//  - The Speed Demon: "You draw X cards and lose X life, where X is your speed." (speed read when the ability resolves)
//  - Mask of the Schemer: "it connives X, where X is the amount of damage it dealt to that player." (ops.js presets X)
//  - Aether Vial: "You may put a creature card with mana value equal to the number of charge counters on this artifact from your hand onto the battlefield." (ops.js presets X = the charge counters)
//  - Desmond Miles: "Surveil X, where X is the amount of damage it dealt to that player." (ops.js presets X from the damage dealt)
import { CREATURE_TYPES } from '../data/creature-types.js';

const TYPES152 = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => { const x = String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' '); return x.charAt(0).toUpperCase() + x.slice(1); };
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

export function wholeB152C(text) {
  const s = norm(text);
  let m;
  if (!s) return null;
  // Shadow Puppeteers
  if ((m = s.match(/^(?:you may )?(?:have it become|it becomes) an? (white|blue|black|red|green) ([A-Z][a-z]+) with base power and toughness (\d+)\/(\d+) in addition to its other colors and types until end of turn\.?$/i)) && TYPES152.has(m[2].toLowerCase()))
    return done([{ kind: 'animate', bind: 'eventCard', power: m[3], toughness: m[4], addTypes: [], subtypes: [m[2]], keywords: [], colors: null, addColors: [COLOR[m[1].toLowerCase()]], expires: 'cleanup' }]);
  // The Speed Demon
  if (/^you draw X cards and lose X life, where X is your speed\.?$/i.test(s))
    return done([{ kind: 'set-x', amount: { kind: 'b152C-speed' } }, { kind: 'draw', scope: 'you', amount: 'X' }, { kind: 'life', scope: 'you', amount: 'X', deltaSign: -1 }]);
  // Desmond Miles
  if ((m = s.match(/^(surveil|scry) X, where X is the amount of damage it dealt to that player\.?$/i)))
    return done([{ kind: m[1].toLowerCase(), scope: 'you', amount: 'X', bind: 'b152Csv0' }], [{ kind: m[1].toLowerCase(), bind: 'b152Csv0', amount: 'X', label: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} X` }]);
  // Mask of the Schemer: the creature that dealt the damage connives X (ops.js presets X = the damage dealt; the discard may include the cards drawn now).
  if (/^(?:it|that creature|equipped creature) connives X, where X is the amount of damage it dealt to that player\.?$/i.test(s))
    return done([{ kind: 'draw', scope: 'you', amount: 'X' }, { kind: 'discard', scope: 'you', amount: 'X', cardsBind: 'b152Cdisc0' }, { kind: 'connive-counters', bind: 'eventCard', cardsBind: 'b152Cdisc0', amount: 'X' }],
      [{ kind: 'discard-cards', bind: 'b152Cdisc0', scope: 'you', amount: 'X', plusDrawBind: 'X' }]);
  // Aether Vial: the card's mana value must equal the charge counters on the artifact; ops.js presets X to that number as the ability is activated.
  if (/^(?:you may )?put a creature card with mana value equal to the number of charge counters on (?:this artifact|SELFNAME|this permanent) from your hand onto the battlefield\.?$/i.test(s))
    return done([{ kind: 'hand-to-battlefield-any', bind: 'b152Chand0', tapped: false, optionalTarget: true }], [{ kind: 'hand-card', bind: 'b152Chand0', filter: '', fitsWords: 'creature with mana value X', label: 'a creature card with mana value equal to the charge counters on this artifact, to put onto the battlefield' }]);
  return null;
}

export function amountB152C(game, controllerId, amount) {
  if (amount.kind === 'b152C-speed') return Math.max(0, Number((game.players || []).find(p => p.playerId === controllerId)?.speed || 0));
  return 0;
}

/** Apply. Returns true when it handled the effect. */
export function applyB152C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  return false;
}
