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

const castT = () => {
  const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
  const settle = () => { for (let g = 0; g < 30; g++) { const d = t.decision(); if (!d) break; const open = (d.options || []).filter(o => !o.disabled); const v = d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : open[0]?.id; const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!x.ok) throw new Error(x.error); } };
  for (let i = 0; i < 6; i++) t.give(0, 'Forest', 'battlefield');
  const spell = (name, type, text, cost = '{G}', mv = 1) => { const c = t.give(0, 'Island', 'hand'); t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], name, typeLine: type, manaCost: cost, manaValue: mv, cmc: mv, oracleText: text }; return c; };
  return { t, settle, spell, cast: c => { t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); settle(); } };
};

section('Flamehold Grappler: copy the next spell you cast this turn');
{
  const r = comp('copy the next spell you cast this turn when you cast it. You may choose new targets for the copy.', 'Flamehold Grappler');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b157A-next-copy', JSON.stringify(r));
  const { t, spell, cast } = castT();
  const a = spell('Cantrip A', 'Instant', 'Draw a card.'), b = spell('Cantrip B', 'Instant', 'Draw a card.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const h0 = t.P(0).deck.hand.length;
  cast(a);
  check('the next spell is copied: two draws', t.P(0).deck.hand.length - (h0 - 1) === 2, `${h0} -> ${t.P(0).deck.hand.length}`);
  check('the permission is used up', !(t.P(0).temporaryPermissions || []).some(x => x.kind === 'b157A-next-copy'));
  const h1 = t.P(0).deck.hand.length;
  cast(b);
  check('the spell after that is not copied: one draw', t.P(0).deck.hand.length - (h1 - 1) === 1, `${h1} -> ${t.P(0).deck.hand.length}`);
}

section('Soulfire Grand Master: the next instant or sorcery cast from hand returns to hand');
{
  const r = comp('The next time you cast an instant or sorcery spell from your hand this turn, put that card into your hand instead of into your graveyard as it resolves.', 'Soulfire Grand Master');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b157A-next-return', JSON.stringify(r));
  const { t, spell, cast } = castT();
  const a = spell('Cantrip A', 'Instant', 'Draw a card.'), b = spell('Cantrip B', 'Instant', 'Draw a card.');
  const bear = t.give(0, 'Grizzly Bears', 'hand');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  cast(bear);
  check('a creature spell does not use it up', (t.P(0).temporaryPermissions || []).some(x => x.kind === 'b157A-next-return'));
  cast(a);
  check('the instant is back in hand, not in the graveyard', t.P(0).deck.hand.includes(a) && !t.P(0).deck.graveyard.includes(a), `${t.P(0).deck.hand.includes(a)} ${t.P(0).deck.graveyard.includes(a)}`);
  check('it was used up', !(t.P(0).temporaryPermissions || []).some(x => x.kind === 'b157A-next-return'));
  cast(b);
  check('the next instant goes to the graveyard as usual', t.P(0).deck.graveyard.includes(b) && !t.P(0).deck.hand.includes(b));
}

section('Dead Before Sunrise: outlaws get +1/+0 and a tap-to-damage ability');
{
  const txt = 'Until end of turn, outlaw creatures you control get +1/+0 and gain "{T}: This creature deals damage equal to its power to target creature."';
  const r = comp(txt, 'Dead Before Sunrise');
  check('compiles', r.supported && r.effects.length === 2, JSON.stringify(r));
  const t = base();
  const rogue = mk(t, 0, 'battlefield', SC('Cutpurse', 'Creature — Human Rogue', '', { p: 2, t: 2 })), pirate = mk(t, 0, 'battlefield', SC('Buccaneer', 'Creature — Human Pirate', '', { p: 3, t: 1 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), foeRogue = mk(t, 1, 'battlefield', SC('Foe Rogue', 'Creature — Elf Rogue', '', { p: 2, t: 2 }));
  const ling = mk(t, 0, 'battlefield', SC('Shapeshifter', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1, keywords: ['Changeling'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('Rogue and Pirate get +1/+0', PW(t, rogue) === 3 && PW(t, pirate) === 4, `${PW(t, rogue)} ${PW(t, pirate)}`);
  check('a changeling is an outlaw too', PW(t, ling) === 2);
  check('a Bear and an opponent\'s Rogue are not', PW(t, bear) === 2 && PW(t, foeRogue) === 2);
  check('outlaws gain the ability, others do not', (rogue.grantedText || []).some(x => /deals damage equal to its power/.test(x)) && (pirate.grantedText || []).length === 1 && !(bear.grantedText || []).length && !(foeRogue.grantedText || []).length);
}

done();
