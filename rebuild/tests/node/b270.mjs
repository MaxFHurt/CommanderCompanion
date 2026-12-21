// Phase 14 batch 56 (agent B): chosen-type groups and poison-scaled shrink (effects-b166B.js).   node tests/node/b270.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: [], color_identity: [], keywords: [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b270-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() { const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false; return t; }
const comp = text => compileEffectText(text, { sourceName: 'Test Card' });
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const P = (t, c) => effectivePower(c, def(t, c), t.game), T = (t, c) => effectiveToughness(c, def(t, c), t.game);
const kw = (t, c, k) => hasKeyword(c, def(t, c), k, t.game);

section('chosen-type group (And They Shall Know No Fear, Selfless Safewright)');
const A = 'Choose a creature type. Creatures you control of the chosen type get +1/+0 and gain indestructible until end of turn.';
const S = 'Choose a creature type. Other permanents you control of that type gain hexproof and indestructible until end of turn.';
check('And They Shall Know No Fear compiles', comp(A).supported, JSON.stringify(comp(A)));
check('Selfless Safewright compiles', comp(S).supported);
check('"your opponents control" stays by hand', !comp('Choose a creature type. Creatures your opponents control of the chosen type get +1/+0 and gain indestructible until end of turn.').supported);
check('unknown keyword stays by hand', !comp('Choose a creature type. Creatures you control of the chosen type get +1/+0 and gain wibble until end of turn.').supported);
{
  const t = base();
  const elf = mk(t, 0, 'battlefield', SC('Elf A', 'Creature — Elf Druid', '', { p: 1, t: 1 }));
  const goblin = mk(t, 0, 'battlefield', SC('Goblin', 'Creature — Goblin', '', { p: 2, t: 2 }));
  const theirElf = mk(t, 1, 'battlefield', SC('Their Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, comp(A).effects, { sourceId: null, creatureType0: 'Elf' });
  check('your Elf gets +1/+0', P(t, elf) === 2 && T(t, elf) === 1, `${P(t, elf)}/${T(t, elf)}`);
  check('your Elf is indestructible', kw(t, elf, 'indestructible'));
  check('your Goblin unchanged', P(t, goblin) === 2 && !kw(t, goblin, 'indestructible'));
  check('their Elf unchanged', P(t, theirElf) === 1 && !kw(t, theirElf, 'indestructible'));
}
{
  const t = base();
  const src = mk(t, 0, 'battlefield', SC('Safewright', 'Creature — Elf Warrior', '', { p: 2, t: 2 }));
  const elf = mk(t, 0, 'battlefield', SC('Elf B', 'Creature — Elf', '', { p: 1, t: 1 }));
  const tribal = mk(t, 0, 'battlefield', SC('Elven Relic', 'Artifact — Elf'));
  const other = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, comp(S).effects, { sourceId: src.instanceId, creatureType0: 'Elf' });
  check('the source itself is left out ("Other")', !kw(t, src, 'hexproof') && !kw(t, src, 'indestructible'));
  check('another Elf gains both', kw(t, elf, 'hexproof') && kw(t, elf, 'indestructible'));
  check('a non-creature permanent of the type is included', kw(t, tribal, 'hexproof'));
  check('another type is untouched', !kw(t, other, 'hexproof'));
}
{
  const t = base();
  const elf = mk(t, 0, 'battlefield', SC('Elf C', 'Creature — Elf', '', { p: 1, t: 1 }));
  let threw = false; try { applyEffects(t.game, t.P(0).playerId, comp(A).effects, { sourceId: null }); } catch { threw = true; }
  check('no type given: nothing changes (or the choice is demanded)', threw || P(t, elf) === 1);
}

section('Phyresis Outbreak: -1/-1 per poison counter of the creature\'s controller');
const PO = 'Each opponent gets a poison counter. Then each creature your opponents control gets -1/-1 until end of turn for each poison counter its controller has.';
check('compiles', comp(PO).supported, JSON.stringify(comp(PO)));
check('other poison scalings stay by hand', !comp('Each opponent gets a poison counter. Then each creature your opponents control gets -1/-1 until end of turn for each card in its controller\'s hand.').supported);
{
  const t = base();
  t.P(1).poison = 1;
  const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 }));
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Giant', '', { p: 5, t: 5 }));
  applyEffects(t.game, t.P(0).playerId, comp(PO).effects, { sourceId: null });
  check('opponent now has 2 poison', t.P(1).poison === 2, String(t.P(1).poison));
  check('their creature gets -2/-2 (counter given first)', P(t, big) === 3 && T(t, big) === 3, `${P(t, big)}/${T(t, big)}`);
  check('my creature is untouched', P(t, mine) === 5 && T(t, mine) === 5);
}
done();
