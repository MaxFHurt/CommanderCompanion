// Phase 15 batch 47 (agent A): Old Man Willow, Dollhouse of Horrors, ...   node tests/node/b242.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(47);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, cardMatchesFilter } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { gatherB157A } from '../../src/engine/effects-b157A.js';
import { costChanges } from '../../src/game/casting.js';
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

section('Bolg of the North: sacrifice, damage equal to its power, amass for the excess');
{
  const txt = "you may sacrifice another creature. When you do, Bolg deals damage equal to that creature's power to another target creature. If excess damage was dealt this way, amass Goblins X, where X is that excess damage.";
  const r = comp(txt, 'Bolg of the North');
  check('compiles', r.supported && r.effects.some(e => e.kind === 'amass' && e.amount?.kind === 'b114-excess') && r.effects.some(e => e.kind === 'damage' && e.amount?.bind === 'sacrificedPower'), JSON.stringify(r.effects));
  const yn = r.requirements.find(q => q.kind === 'yes-no').bind, pick = r.requirements.find(q => q.kind === 'card-selection').bind, tg = r.requirements.find(q => q.kind === 'target').bind;
  const mkB = (pw, tough) => { const t = base(); const src = mk(t, 0, 'battlefield', SC('Bolg', 'Legendary Creature — Goblin Soldier', '', { p: 4, t: 4 })); const fodder = mk(t, 0, 'battlefield', SC('Fodder', 'Creature — Goblin', '', { p: pw, t: 1 })); const foe = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 2, t: tough })); return { t, src, fodder, foe }; };
  const army = (t) => bf(t, 0).filter(c => /Army/.test(defOf(t, c).typeLine || ''));
  { const { t, src, fodder, foe } = mkB(5, 2);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn]: true, [pick]: [fodder.instanceId], [tg]: foe.instanceId });
    check('the fodder is sacrificed and the target dies', gy(t, 0).includes(fodder) && gy(t, 1).includes(foe));
    const a = army(t); const n = a[0] ? Number(a[0].counters?.['+1/+1'] || 0) : -1;
    check('5 damage to a 2/2: 3 excess, an Army with three +1/+1 counters', a.length === 1 && n === 3, `${a.length} army, ${n} counters`); }
  { const { t, src, fodder, foe } = mkB(2, 4);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn]: true, [pick]: [fodder.instanceId], [tg]: foe.instanceId });
    check('2 damage to a 2/4: it lives and there is no excess, no Army', bf(t, 1).includes(foe) && army(t).length === 0); }
  { const { t, src, fodder, foe } = mkB(5, 2);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [yn]: false, [pick]: [], [tg]: foe.instanceId });
    check('declined: nothing is sacrificed, nothing is hit, no Army', bf(t, 0).includes(fodder) && bf(t, 1).includes(foe) && army(t).length === 0); }
}

section('Terrific Team-Up: +1/+0, then each chosen creature deals damage equal to its power');
{
  const txt = 'One or two target creatures you control each get +1/+0 until end of turn. They each deal damage equal to their power to target creature an opponent controls.';
  const r = comp(txt, 'Terrific Team-Up');
  check('compiles with a multi-target and an opposing target', r.supported && r.requirements.length === 2 && r.requirements[0].kind === 'multi-target' && r.requirements[1].scope === 'target creature an opponent controls', JSON.stringify(r.requirements));
  const mb = r.requirements[0].bind, tg = r.requirements[1].bind;
  const mkTT = () => { const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 3 })); const foe = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 6 })); return { t, a, b, foe }; };
  { const { t, a, b, foe } = mkTT();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [mb]: [a.instanceId, b.instanceId], [tg]: foe.instanceId });
    check('both get +1/+0', PW(t, a) === 3 && PW(t, b) === 2);
    check('both deal damage equal to their (new) power: 3 + 2 = 5', Number(foe.damageMarked || 0) === 5, String(foe.damageMarked)); }
  { const { t, a, b, foe } = mkTT();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [mb]: [a.instanceId], [tg]: foe.instanceId });
    check('one creature: 3 damage only', Number(foe.damageMarked || 0) === 3 && PW(t, b) === 1, String(foe.damageMarked)); }
  { const { t, a, b } = mkTT(); const small = mk(t, 1, 'battlefield', SC('Mouse', 'Creature — Mouse', '', { p: 1, t: 1 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [mb]: [a.instanceId, b.instanceId], [tg]: small.instanceId });
    check('the target dies from the first creature: no error, the second deals nothing more', gy(t, 1).includes(small)); }
}

section('Terrific Team-Up: costs {2} less with a permanent of mana value 4 or greater');
{
  const TT = { name: 'Terrific Team-Up', typeLine: 'Instant', manaCost: '{3}{G}', manaValue: 4, oracleText: 'This spell costs {2} less to cast if you control a permanent with mana value 4 or greater.\nOne or two target creatures you control each get +1/+0 until end of turn. They each deal damage equal to their power to target creature an opponent controls.' };
  const t = base();
  mk(t, 0, 'battlefield', SC('Cheap', 'Creature — Bear', '', { p: 1, t: 1, cmc: 2 }));
  check('only a mana value 2 permanent: no reduction', costChanges(t.game, t.P(0), TT, {}).delta === 0, JSON.stringify(costChanges(t.game, t.P(0), TT, {})));
  mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5, cmc: 4 }));
  check('a mana value 4 permanent: {2} less', costChanges(t.game, t.P(0), TT, {}).delta === -2, JSON.stringify(costChanges(t.game, t.P(0), TT, {})));
}

section('Forum Filibuster: an Inkling token, then an Aura or Equipment from the graveyard attached to it');
{
  const txt = 'Create a 2/1 white and black Inkling creature token with flying. When you do, return up to one target Aura or Equipment card from your graveyard to the battlefield attached to that token.';
  const r = comp(txt, 'Forum Filibuster');
  check('compiles with a question and an optional graveyard pick', r.supported && r.requirements.length === 2 && r.requirements[1].optional && r.requirements[1].onlyIf, JSON.stringify(r.requirements));
  const yn = r.requirements[0].bind, gb = r.requirements[1].bind;
  const mkF = () => { const t = base(); const sword = mk(t, 0, 'graveyard', SC('Sword', 'Artifact — Equipment', 'Equipped creature gets +2/+0.', { cmc: 2 })); const bear = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); return { t, sword, bear }; };
  { const { t, sword } = mkF();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [yn]: true, [gb]: sword.instanceId });
    const tok = bf(t, 0).find(c => c.token && /Inkling/.test(defOf(t, c).typeLine || ''));
    check('the token and the Equipment are on the battlefield', !!tok && bf(t, 0).includes(sword));
    check('the Equipment is attached to the NEW token', sword.attachedTo === tok?.instanceId && (tok.attachments || []).includes(sword.instanceId), String(sword.attachedTo)); }
  { const { t, sword } = mkF();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [yn]: false, [gb]: null });
    check('declined: only the token; the Equipment stays in the graveyard', bf(t, 0).some(c => c.token) && gy(t, 0).includes(sword)); }
  { const t = base();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [yn]: true, [gb]: null });
    check('nothing to return: just the token', bf(t, 0).some(c => c.token)); }
}

section('Reckless Crew: X Dwarf Berserkers, each may get an Equipment');
{
  const txt = 'Create X 2/1 red Dwarf Berserker creature tokens, where X is the number of Vehicles you control plus the number of Equipment you control. For each of those tokens, you may attach an Equipment you control to it.';
  const r = comp(txt, 'Reckless Crew');
  check('compiles', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'b157A-attach-each', JSON.stringify(r));
  const util = { defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name }) };
  const mkR = () => { const t = base(); const e1 = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment', 'Equipped creature gets +2/+0.')), e2 = mk(t, 0, 'battlefield', SC('Shield', 'Artifact — Equipment', 'Equipped creature gets +0/+2.')); mk(t, 0, 'battlefield', SC('Cart', 'Artifact — Vehicle', '', { p: 3, t: 3 })); return { t, e1, e2 }; };
  { const { t, e1, e2 } = mkR(); const bind = {}, asked = [];
    gatherB157A(t.game, { player: t.P(0), sourceName: 'Reckless Crew' }, r.requirements[0], bind, (k, f) => { const d = f(); asked.push(d.prompt); return asked.length === 1 ? e1.instanceId : asked.length === 2 ? 'none' : e2.instanceId; }, 'k', 't', {}, util);
    check('three tokens (2 Equipment + 1 Vehicle): one question each', asked.length === 3 && bind[r.requirements[0].bind].length === 3, JSON.stringify(asked));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bind });
    const toks = bf(t, 0).filter(c => c.token && /Berserker/.test(defOf(t, c).typeLine || ''));
    check('three 2/1 Dwarf Berserkers', toks.length === 3);
    check('token 1 got the Sword, token 2 nothing, token 3 the Shield', e1.attachedTo === toks[0].instanceId && e2.attachedTo === toks[2].instanceId && !(toks[1].attachments || []).length, `${e1.attachedTo} ${e2.attachedTo}`); }
  { const t = base(); mk(t, 0, 'battlefield', SC('Cart', 'Artifact — Vehicle', '', { p: 3, t: 3 })); const bind = {}; let asked = 0;
    gatherB157A(t.game, { player: t.P(0), sourceName: 'Reckless Crew' }, r.requirements[0], bind, () => { asked++; return 'none'; }, 'k', 't', {}, util);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bind });
    check('no Equipment: no questions, one token', asked === 0 && bf(t, 0).filter(c => c.token).length === 1); }
}

section('See the Unwritten: one creature, or two with ferocious');
{
  const TXT = 'Reveal the top eight cards of your library. You may put a creature card from among them onto the battlefield. Put the rest into your graveyard.\nFerocious — If you control a creature with power 4 or greater, you may put two creature cards onto the battlefield instead of one.';
  const r = comp(TXT, 'See the Unwritten');
  check('compiles to two conditional digs', r.supported && r.requirements.length === 2 && r.requirements.every(q => q.kind === 'dig' && q.onlyIf), JSON.stringify(r.requirements.map(q => q.onlyIf)));
  const play = ferocious => {
    const { t, cast } = castT();
    for (let i = 0; i < 3; i++) { const b = mk(t, 0, 'library', SC(`Library Bear ${i}`, 'Creature — Bear', '', { p: 2, t: 2 })); const L = t.P(0).deck.remainingLibrary; L.splice(L.indexOf(b), 1); L.unshift(b); }
    if (ferocious) mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 4, t: 4 }));
    const c = t.give(0, 'Island', 'hand');
    t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], name: 'See the Unwritten', typeLine: 'Sorcery', manaCost: '{G}', manaValue: 1, cmc: 1, oracleText: TXT };
    const prompts = []; const n0 = bf(t, 0).length;
    t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
    for (let g = 0; g < 10; g++) { const d = t.decision(); if (!d) break; prompts.push(d.prompt); const open = (d.options || []).filter(o => !o.disabled); const v = d.kind === 'choose-many' ? open.slice(0, d.max).map(o => o.id) : open[0]?.id; const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!x.ok) throw new Error(x.error); }
    return { t, prompts, gained: bf(t, 0).length - n0 };
  };
  const a = play(false);
  check('no big creature: asked for up to 1, one creature enters', a.prompts.length === 1 && /up to 1 creature/.test(a.prompts[0]) && a.gained === 1, `${a.prompts.join(' | ')} / ${a.gained}`);
  const b = play(true);
  check('with a power 4 creature: asked once, for up to 2, two enter', b.prompts.length === 1 && /up to 2 creature/.test(b.prompts[0]) && b.gained === 2 + 0, `${b.prompts.join(' | ')} / ${b.gained}`);
  check('the rest of the eight cards went to the graveyard', a.t.P(0).deck.graveyard.length >= 8);
}

section('Genesis Storm: reveal until a nonland permanent card; you may put it onto the battlefield; the rest on the bottom');
{
  const txt = "Reveal cards from the top of your library until you reveal a nonland permanent card. You may put that card onto the battlefield. Then put all cards revealed this way that weren't put onto the battlefield on the bottom of your library in a random order.";
  const r = comp(txt, 'Genesis Storm');
  check('compiles', r.supported && r.effects[0].kind === 'b157A-reveal-until-may' && r.requirements[0].kind === 'b157A-reveal-until-ask', JSON.stringify(r));
  const util = { defOf: (g, c) => g.cardDefinitions[c.definitionId] };
  const mkG = () => { const t = base(); const L = t.P(0).deck.remainingLibrary; const put = (c) => { L.splice(L.indexOf(c), 1); return c; };
    const cards = [mk(t, 0, 'library', SC('Sorcery A', 'Sorcery')), mk(t, 0, 'library', SC('Forest X', 'Basic Land — Forest')), mk(t, 0, 'library', SC('Wanted Bear', 'Creature — Bear', '', { p: 2, t: 2 })), mk(t, 0, 'library', SC('Below', 'Creature — Elk', '', { p: 1, t: 1 }))];
    for (const c of cards) put(c); L.unshift(...cards); return { t, cards }; };
  const play = ans => { const { t, cards } = mkG(); const bind = {}, prompts = []; const n0 = t.P(0).deck.remainingLibrary.length;
    gatherB157A(t.game, { player: t.P(0), sourceName: 'Genesis Storm' }, r.requirements[0], bind, (k, f) => { const d = f(); prompts.push(d.prompt); return ans; }, 'k', 't', {}, util);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bind }); return { t, cards, prompts, n0, bind }; };
  const y = play('yes');
  check('the question names the revealed cards, ending with the bear', /Sorcery A, Forest X, Wanted Bear/.test(y.prompts[0]) && /Put Wanted Bear onto/.test(y.prompts[0]), y.prompts[0]);
  check('yes: the bear enters, the other three revealed cards go to the bottom of the library', bf(y.t, 0).includes(y.cards[2]) && y.t.P(0).deck.remainingLibrary.slice(-3).includes(y.cards[0]) && y.t.P(0).deck.remainingLibrary.slice(-3).includes(y.cards[1]) && y.t.P(0).deck.remainingLibrary[0] === y.cards[3], y.t.P(0).deck.remainingLibrary.slice(0, 2).map(c => c.instanceId).join());
  const n = play('no');
  check('no: nothing enters; all three revealed cards (the bear too) go to the bottom', !bf(n.t, 0).includes(n.cards[2]) && n.t.P(0).deck.remainingLibrary.slice(-3).includes(n.cards[2]) && n.t.P(0).deck.remainingLibrary.length === n.n0);
  const none = base(); const b2 = {}; let asked = 0;
  { const L = none.P(0).deck.remainingLibrary; const only = mk(none, 0, 'library', SC('Only Land', 'Basic Land — Forest')); L.length = 0; L.push(only); }
  gatherB157A(none.game, { player: none.P(0), sourceName: 'Genesis Storm' }, r.requirements[0], b2, () => { asked++; return 'yes'; }, 'k', 't', {}, util);
  applyEffects(none.game, none.P(0).playerId, r.effects, { sourceId: null, ...b2 });
  check('no nonland permanent in the library: no question, the library is just re-ordered', asked === 0 && none.P(0).deck.remainingLibrary.length === 1);
}

section('Owen Grady: your choice of a reach, menace, trample, or haste counter on target Dinosaur');
{
  const txt = 'Put your choice of a reach, menace, trample, or haste counter on target Dinosaur. Activate only as a sorcery.';
  const r = comp(txt, 'Owen Grady, Raptor Trainer');
  check('compiles with a Dinosaur target and a choice of four', r.supported && r.requirements.length === 2 && r.requirements[1].options.length === 4, JSON.stringify(r.requirements));
  const t = base(); const rex = mk(t, 0, 'battlefield', SC('Rex', 'Creature — Dinosaur', '', { p: 6, t: 6 })), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), foeRaptor = mk(t, 1, 'battlefield', SC('Raptor', 'Creature — Dinosaur', '', { p: 2, t: 2 }));
  const asked = []; const bind = { sourceId: null };
  gatherRequirements(t.game, { player: t.P(0), sourceName: 'Owen Grady', cancellable: false }, r.requirements, bind, (k, f) => { const d = f(); asked.push(d); return d.options.find(o => o.id === 'menace' || o.id === rex.instanceId)?.id ?? d.options[0].id; }, 'k');
  const targetOpts = (asked[0]?.options || []).map(o => o.id);
  check('Dinosaurs are offered (either player\'s), a Bear is not', targetOpts.includes(rex.instanceId) && targetOpts.includes(foeRaptor.instanceId) && !targetOpts.includes(bear.instanceId), JSON.stringify(targetOpts));
  check('the counter kind is asked as one of four', asked[1]?.options?.map(o => o.id).join() === 'reach,menace,trample,haste', JSON.stringify(asked[1]?.options));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...bind, sourceId: null });
  check('Rex gets a menace counter and has menace', Number(rex.counters?.menace || 0) === 1 && KW(t, rex, 'menace'), JSON.stringify(rex.counters));
  check('and nothing else changes: no reach counter', !Number(rex.counters?.reach || 0));
}

section('Choose one or both (Aid the Fallen); two modes with targets keep their own answers (Kolaghan\'s Command)');
{
  const modal = (t, name, type, text) => { const c = t.give(0, 'Island', 'hand'); t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], name, typeLine: type, manaCost: '{G}', manaValue: 1, cmc: 1, oracleText: text }; return c; };
  const drive = (t, c, modes, pick) => { const log = []; const pr = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!pr.ok) log.push('ERR ' + pr.error);
    for (let g = 0; g < 12; g++) { const d = t.decision(); if (!d) break; log.push(d.prompt); const open = (d.options || []).filter(o => !o.disabled); let v;
      if (/mode/i.test(d.prompt) && d.kind === 'choose-many') v = modes; else if (d.kind === 'choose-many') v = open.slice(0, 1).map(o => o.id); else v = pick(d, open);
      const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!x.ok) throw new Error(x.error); }
    return log; };
  { const t = base(); for (let i = 0; i < 6; i++) t.give(0, 'Forest', 'battlefield');
    const bear = mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 })), jace = mk(t, 0, 'graveyard', SC('Dead Jace', 'Legendary Planeswalker — Jace'));
    const c = modal(t, 'Aid the Fallen', 'Sorcery', 'Choose one or both —\n• Return target creature card from your graveyard to your hand.\n• Return target planeswalker card from your graveyard to your hand.');
    const log = drive(t, c, [0, 1], (d, open) => open[0]?.id);
    check('"one or both": offered as a choice of 1 to 2 modes, and both modes ran', t.P(0).deck.hand.includes(bear) && t.P(0).deck.hand.includes(jace), log.join(' | '));
    const t2 = base(); for (let i = 0; i < 6; i++) t2.give(0, 'Forest', 'battlefield');
    const bear2 = mk(t2, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 })), jace2 = mk(t2, 0, 'graveyard', SC('Dead Jace', 'Legendary Planeswalker — Jace'));
    const c2 = modal(t2, 'Aid the Fallen', 'Sorcery', 'Choose one or both —\n• Return target creature card from your graveyard to your hand.\n• Return target planeswalker card from your graveyard to your hand.');
    drive(t2, c2, [1], (d, open) => open[0]?.id);
    check('one mode only: just the planeswalker comes back', t2.P(0).deck.hand.includes(jace2) && !t2.P(0).deck.hand.includes(bear2)); }
  { const t = base(); for (let i = 0; i < 6; i++) t.give(0, 'Forest', 'battlefield');
    mk(t, 0, 'graveyard', SC('Spare Bear', 'Creature — Bear', '', { p: 1, t: 1 })); const art = mk(t, 1, 'battlefield', SC('Foe Rock', 'Artifact')), ox = mk(t, 1, 'battlefield', SC('Foe Ox', 'Creature — Ox', '', { p: 2, t: 2 }));
    const c = modal(t, "Kolaghan's Command", 'Instant', "Choose two —\n• Return target creature card from your graveyard to your hand.\n• Target player discards a card.\n• Destroy target artifact.\n• Kolaghan's Command deals 2 damage to any target.");
    drive(t, c, [2, 3], (d, open) => (/artifact/i.test(d.prompt) ? art.instanceId : ox.instanceId));
    check('Destroy target artifact and 2 damage to any target: the Rock is destroyed AND the Ox takes the damage (separate answers)', !bf(t, 1).includes(art) && gy(t, 1).includes(art) && gy(t, 1).includes(ox), `art on bf: ${bf(t, 1).includes(art)}, ox dmg ${ox.damageMarked}, ox gy ${gy(t, 1).includes(ox)}`); }
}

section('Return from Extinction (mode 2): two creature cards that share a creature type');
{
  const r = comp('Return two target creature cards that share a creature type from your graveyard to your hand.', 'Return from Extinction');
  check('compiles', r.supported && r.requirements[0].kind === 'b157A-pair-share-type', JSON.stringify(r));
  const util = { defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name }) };
  const t = base();
  const elf1 = mk(t, 0, 'graveyard', SC('Elf One', 'Creature — Elf Druid', '', { p: 1, t: 1 })), elf2 = mk(t, 0, 'graveyard', SC('Elf Two', 'Creature — Elf Warrior', '', { p: 1, t: 1 })), bear = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), ling = mk(t, 0, 'graveyard', SC('Shifter', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1, keywords: ['Changeling'] }));
  const offered = []; const bind = {};
  gatherB157A(t.game, { player: t.P(0), sourceName: 'Return from Extinction' }, r.requirements[0], bind, (k, f) => { const d = f(); offered.push(d.options.map(o => o.id)); return k.endsWith(':1') ? elf1.instanceId : elf2.instanceId; }, 'k', 't', {}, util);
  check('the first pick offers a card that has a partner (the lone Bear included only via the changeling)', offered[0].includes(elf1.instanceId) && offered[0].includes(bear.instanceId), JSON.stringify(offered[0]));
  check('the second pick offers only cards sharing a type with the first (Elf Two and the changeling, not the Bear)', offered[1].includes(elf2.instanceId) && offered[1].includes(ling.instanceId) && !offered[1].includes(bear.instanceId), JSON.stringify(offered[1]));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bind });
  check('both chosen cards return to hand, the others stay', t.P(0).deck.hand.includes(elf1) && t.P(0).deck.hand.includes(elf2) && gy(t, 0).includes(bear) && gy(t, 0).includes(ling));
  const t2 = base(); const a = mk(t2, 0, 'graveyard', SC('Cat', 'Creature — Cat', '', { p: 1, t: 1 })), b = mk(t2, 0, 'graveyard', SC('Dog', 'Creature — Dog', '', { p: 1, t: 1 })); let asked = 0; const b2 = {};
  gatherB157A(t2.game, { player: t2.P(0), sourceName: 'Return from Extinction' }, r.requirements[0], b2, () => { asked++; return a.instanceId; }, 'k', 't', {}, util);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, ...b2 });
  check('no two cards share a type: no question, nothing returns', asked === 0 && gy(t2, 0).includes(a) && gy(t2, 0).includes(b));
}

section('Loaming Shaman: target player shuffles any number of target cards from their graveyard into their library');
{
  const r = comp('target player shuffles any number of target cards from their graveyard into their library.', 'Loaming Shaman');
  check('compiles with a player and a card choice', r.supported && r.requirements.length === 2, JSON.stringify(r));
  const util = { defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name }) };
  const t = base(); const c1 = mk(t, 1, 'graveyard', SC('Opp One', 'Sorcery')), c2 = mk(t, 1, 'graveyard', SC('Opp Two', 'Instant')), c3 = mk(t, 1, 'graveyard', SC('Opp Three', 'Land')), mine = mk(t, 0, 'graveyard', SC('Mine', 'Sorcery'));
  const bind = { player0: t.P(1).playerId }; const asked = [];
  gatherB157A(t.game, { player: t.P(0), sourceName: 'Loaming Shaman' }, r.requirements[1], bind, (k, f) => { const d = f(); asked.push(d); return [c1.instanceId, c3.instanceId]; }, 'k', 't', {}, util);
  check('the cards offered are the TARGET player\'s graveyard, any number (0 to all)', asked[0].min === 0 && asked[0].max === 3 && asked[0].options.length === 3 && !asked[0].options.some(o => o.id === mine.instanceId));
  const lib0 = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bind });
  check('the chosen two go into their library; the third and my own card stay', t.P(1).deck.remainingLibrary.length === lib0 + 2 && gy(t, 1).length === 1 && gy(t, 1).includes(c2) && gy(t, 0).includes(mine) && !gy(t, 1).includes(c1));
  const t2 = base(); const bind2 = { player0: t2.P(1).playerId }; let n = 0;
  gatherB157A(t2.game, { player: t2.P(0), sourceName: 'Loaming Shaman' }, r.requirements[1], bind2, () => { n++; return []; }, 'k', 't', {}, util);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, ...bind2 });
  check('an empty graveyard: no question, nothing happens', n === 0);
}

done();
