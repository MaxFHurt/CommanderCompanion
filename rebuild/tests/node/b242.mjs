// Phase 15 batch 47 (agent A): Old Man Willow, Dollhouse of Horrors, ...   node tests/node/b242.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(47);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, cardMatchesFilter } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `q${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b242-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;
const defOf = (t, c) => t.game.cardDefinitions[c.definitionId] || {};
const PW = (t, c) => effectivePower(c, defOf(t, c), t.game), TG = (t, c) => effectiveToughness(c, defOf(t, c), t.game), KW = (t, c, k) => hasKeyword(c, defOf(t, c), k, t.game);

section('Old Man Willow: sacrifice another creature or a token, then -2/-2');
{
  const txt = 'you may sacrifice another creature or a token. When you do, target creature an opponent controls gets -2/-2 until end of turn.';
  const r = comp(txt, 'Old Man Willow');
  check('compiles', r.supported && r.requirements.some(q => q.kind === 'card-selection' && q.filter === 'creature or token' && q.notSource), JSON.stringify(r.requirements));
  const pick = r.requirements.find(q => q.kind === 'card-selection').bind, yn = r.requirements.find(q => q.kind === 'yes-no').bind, tg = r.requirements.find(q => q.kind === 'target').bind;
  const mkT = () => { const t = base(); const src = mk(t, 0, 'battlefield', SC('Old Man Willow', 'Legendary Creature — Treefolk', '', { p: 4, t: 4 })); const tok = mk(t, 0, 'battlefield', SC('Treasure', 'Token Artifact — Treasure')); tok.token = true; const foe = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 2, t: 4 })); return { t, src, tok, foe }; };
  { // sacrificing a token (not a creature) pays
    const { t, src, tok, foe } = mkT();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn]: true, [pick]: [tok.instanceId], [tg]: foe.instanceId });
    check('token sacrificed', !bf(t, 0).includes(tok));
    check('target gets -2/-2', PW(t, foe) === 0 && TG(t, foe) === 2, `${PW(t, foe)}/${TG(t, foe)}`);
  }
  { // declining: nothing happens
    const { t, src, tok, foe } = mkT();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn]: false, [pick]: [], [tg]: foe.instanceId });
    check('declined: token stays, no shrink', bf(t, 0).includes(tok) && PW(t, foe) === 2);
  }
  { // nothing else to sacrifice (the source does not count): nothing happens, the reward is held back
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Old Man Willow', 'Legendary Creature — Treefolk', '', { p: 4, t: 4 })); const foe = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 2, t: 4 }));
    for (const c of bf(t, 0).filter(c => c !== src)) c.zone = 'graveyard', bf(t, 0).splice(bf(t, 0).indexOf(c), 1);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn]: true, [pick]: [], [tg]: foe.instanceId });
    check('no other creature or token: Old Man Willow stays and the target is not shrunk', bf(t, 0).includes(src) && PW(t, foe) === 2);
  }
}

section('Dollhouse of Horrors: token copy of the exiled card, a 0/0 Construct artifact that counts Constructs');
{
  const txt = 'Create a token that\'s a copy of the exiled card, except it\'s a 0/0 Construct artifact in addition to its other types and it has "This token gets +1/+1 for each Construct you control." It gains haste until end of turn.';
  const r = comp(txt, 'Dollhouse of Horrors');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base();
  const src = mk(t, 0, 'battlefield', SC('Dollhouse of Horrors', 'Artifact'));
  const card = mk(t, 0, 'exile', SC('Big Bear', 'Creature — Bear', 'Trample', { p: 4, t: 4, keywords: ['Trample'], colors: ['G'] }));
  const n0 = bf(t, 0).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, lastMoved: [card.instanceId] });
  const tok = bf(t, 0).filter(c => c.token);
  check('one token', bf(t, 0).length === n0 + 1 && tok.length === 1);
  const d = defOf(t, tok[0]);
  check('Big Bear copy, an artifact Construct creature', d.name === 'Big Bear' && /Artifact/.test(d.typeLine) && /Creature/.test(d.typeLine) && /Construct/.test(d.typeLine) && /Bear|Construct/.test(d.typeLine), d.typeLine);
  check('0/0 plus 1 for itself = 1/1', PW(t, tok[0]) === 1 && TG(t, tok[0]) === 1, `${PW(t, tok[0])}/${TG(t, tok[0])}`);
  check('keeps trample, has haste this turn', KW(t, tok[0], 'Trample') && KW(t, tok[0], 'Haste'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, lastMoved: [card.instanceId] });
  const toks = bf(t, 0).filter(c => c.token);
  check('two Constructs: each is 2/2', toks.length === 2 && toks.every(c => PW(t, c) === 2 && TG(t, c) === 2), toks.map(c => `${PW(t, c)}/${TG(t, c)}`).join());
}

done();
