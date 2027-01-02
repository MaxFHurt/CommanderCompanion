// Required semantic fixtures (roadmap §5). Each expectation was written from the card's current Oracle text, quoted below.
// node semantics.js <engineDir>
const path = require('path'), H = require('./h.js')(path.resolve(process.argv[2])), X = H.ctx, run = H.run;
const fx = n => run('effectsOf')(X.find(n)), roles = n => [...run('tags')(X.find(n)).roles], needs = n => run('needsOf')(X.find(n));
const kinds = n => fx(n).effects.map(e => e.kind);
let pass = 0, fail = 0; const ok = (name, cond, info) => { if (cond) pass++; else fail++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ← ' + JSON.stringify(info))); };
// Return of the Wildspeaker — "Choose one — • Draw cards equal to the greatest power among non-Human creatures you control.
// • Non-Human creatures you control get +3/+3 until end of turn."
{ const f = fx('Return of the Wildspeaker'); ok('Wildspeaker is modal', f.modal); ok('Wildspeaker draw scales with non-Human power', f.effects.some(e => e.kind === 'draw' && /non-Human/.test(e.scale)), f.effects);
  ok('Wildspeaker pump is for non-Humans only', f.effects.some(e => e.kind === 'pump' && /non-?human/i.test(e.who) && e.until === 'turn'), f.effects); ok('Wildspeaker needs non-Human creatures', needs('Return of the Wildspeaker').includes('nonHuman'));
  ok('Wildspeaker counts as a finisher (mass pump)', run('isFinisher')(X.find('Return of the Wildspeaker')));
  const av = H.retail('avengers-assemble'); X.__d = av; X.__k = 'nonHuman'; const s = run('supportOf(__d, __k)'); ok('Captain America deck: non-Human share is low (' + s.have + ')', s.have < 0.5, s); }
// Queen Mother Ramonda — "When Queen Mother Ramonda enters, you become the monarch. As long as you're the monarch, creatures
// with power 2 or less can't attack you."
{ ok('Ramonda: becoming the monarch is read', kinds('Queen Mother Ramonda').includes('monarch'), fx('Queen Mother Ramonda')); ok('Ramonda counts as card draw (monarch draws each end step)', roles('Queen Mother Ramonda').includes('draw')); }
// Mystic Forge — "You may look at the top card of your library any time. You may cast artifact spells and colorless spells from
// the top of your library. {T}, Pay 1 life: Exile the top card of your library."
{ const f = fx('Mystic Forge'); ok('Mystic Forge: top-library casting, artifact/colorless only', f.effects.some(e => e.kind === 'topcast' && /artifact/.test(e.filter) && /colorless/.test(e.filter)), f.effects);
  ok('Mystic Forge: is not card draw', !roles('Mystic Forge').includes('draw')); ok('Mystic Forge: exiling the top card is not draw or impulse', f.effects.some(e => e.kind === 'mill-self') && !f.effects.some(e => e.kind === 'impulse' || e.kind === 'draw'), f.effects);
  ok('Mystic Forge needs artifact spells', needs('Mystic Forge').includes('artifactSpells')); }
// Heliod's Intervention — "Choose one — • Destroy X target artifacts and/or enchantments. • Target player gains twice X life."
{ const f = fx('Heliod\'s Intervention'); ok('Heliod\'s Intervention is modal', f.modal); ok('Heliod\'s Intervention: X-target artifact/enchantment removal at instant speed', f.effects.some(e => e.kind === 'removal' && e.count === 'x' && /artifact/.test(e.hits) && /enchantment/.test(e.hits) && e.speed === 'instant'), f.effects);
  ok('Heliod\'s Intervention: lifegain mode', f.effects.some(e => e.kind === 'lifegain')); ok('Heliod\'s Intervention counts as removal', roles('Heliod\'s Intervention').includes('removal')); }
// T'Challa — "create a tapped Vibranium token. (It's an artifact with indestructible and "{T}: Add {C}. This mana can't be
// spent to cast a nonartifact spell.")"
{ const f = fx('T\'Challa, the Black Panther'); ok('Vibranium mana is restricted to artifact spells', f.effects.some(e => e.kind === 'mana' && e.restrict === 'artifact' && e.source === 'token' && e.tapped), f.effects);
  ok('Vibranium token is not a creature token', f.effects.some(e => e.kind === 'token' && !e.creature && /Vibranium/.test(e.what)), f.effects);
  const w = H.retail('wakanda-forever'); X.__d = w; X.__k = 'creatureTokens'; const before = run('supportOf(__d, __k)').have; X.__q = JSON.parse(JSON.stringify(w)); run("addCard(__q, \"Shuri's Fabricator\", 0)");
  ok('Vibranium makers add nothing to creature-token support for Divine Visitation', ['The Great Mound', 'Vibranium Mining Mech', 'Dora Milaje Elite', 'Shuri\'s Fabricator'].every(n => !fx(n).effects.some(e => e.kind === 'token' && e.creature)), ['The Great Mound', 'Vibranium Mining Mech'].map(fx));
  ok('Divine Visitation needs creature tokens', needs('Divine Visitation').includes('creatureTokens')); }
// Selvala, Heart of the Wilds — "Whenever another creature enters, its controller may draw a card if its power is greater than
// each other creature's power. {G}, {T}: Add X mana in any combination of colors, where X is the greatest power among creatures you control."
{ const f = fx('Selvala, Heart of the Wilds'); ok('Selvala: the draw is symmetric (its controller), not yours', f.effects.some(e => e.kind === 'draw' && e.symmetric), f.effects); ok('Selvala draws again and again, so it keeps the draw job (owner, 28 Nov: a repeating draw for every player counts)', roles('Selvala, Heart of the Wilds').includes('draw'), roles('Selvala, Heart of the Wilds'));
  ok('Selvala: mana costs {G} and a tap, X = greatest power, summoning sick', f.effects.some(e => e.kind === 'mana' && e.amount === 'X' && /\{G\}/.test(e.cost) && e.sick), f.effects); ok('Selvala counts as ramp', roles('Selvala, Heart of the Wilds').includes('ramp')); }
// Greater Good — "Sacrifice a creature: Draw cards equal to the sacrificed creature's power, then discard three cards."
{ const f = fx('Greater Good'); ok('Greater Good: draw scales with sacrificed power, then discards three', f.effects.some(e => e.kind === 'draw' && e.discard === 3 && /power/.test(e.scale) && /Sacrifice a creature/.test(e.cost)), f.effects);
  ok('Greater Good is a sacrifice outlet', f.effects.some(e => e.kind === 'sac-outlet' && e.what === 'creature'), f.effects); ok('Greater Good wants big creatures', needs('Greater Good').includes('bigPower')); }
// Filtering is read apart from drawing: Merfolk Looter "{T}: Draw a card, then discard a card."; connive.
{ ok('Looting is read as filtering, not as a draw effect', kinds('Merfolk Looter').includes('filter') && !kinds('Merfolk Looter').includes('draw'), kinds('Merfolk Looter'));
  // its job is still card draw: the rules reading adds it (UP.v2r 'draw+', chosen on the benchmark). 181 cards are draw for this alone; taking
  // them out changes builds and scores, so that is Aaron's choice (idea lootdraw, 31 Dec)
  ok('Looting counts toward the draw job (UP.v2r draw+)', roles('Merfolk Looter').includes('draw'), roles('Merfolk Looter')); ok('Target player draws (Sign in Blood) is still your draw', roles('Sign in Blood').includes('draw'));
  ok('Smothering Tithe: an opponent drawing is the trigger, not your draw', !fx('Smothering Tithe').effects.some(e => e.kind === 'draw')); ok('Beast Within\'s token is the opponent\'s', fx('Beast Within').effects.some(e => e.kind === 'token' && !e.mine)); }
// Commander profiles: reviewed against the current text, with their needs met by the retail decks.
for (const [slug, cmd] of [['avengers-assemble', 'Captain America, Team Leader'], ['doom-prevails', 'Doctor Doom, King of Latveria'], ['tramplesaurus-rex', 'Ghalta, Primal Hunger'], ['turtle-power', 'Leonardo, the Balance'], ['wakanda-forever', 'T\'Challa, the Black Panther']]){
  const p = run('profileOf')(X.find(cmd)); ok(cmd + ': profile reviewed for current text', p && p.reviewed, p);
  const d = H.retail(slug); X.__d = d; ok(cmd + ': retail deck meets its needs', p.needs.every(k => { X.__k = k; const s = run('supportOf(__d, __k)'); return s.have >= s.min; }), p.needs.map(k => { X.__k = k; return [k, run('supportOf(__d, __k)')]; })); }
ok('Doctor Doom: only your own land discards (the need is landDiscard, not opponent discard)', needs('Doctor Doom, King of Latveria').includes('landDiscard') && /you discard/.test(X.find('Doctor Doom, King of Latveria').o));
ok('Ghalta: cost reduction by total power is read', fx('Ghalta, Primal Hunger').effects.some(e => e.kind === 'cost' && e.how === 'total power'));
ok('Leonardo: any token counts (not only creature tokens)', needs('Leonardo, the Balance').includes('tokens') && !needs('Leonardo, the Balance').includes('creatureTokens'));
// Version 0.9.2 (owner's iPad report, 19 Oct: The Ozolith "doesn't feed" a +1/+1 counters deck). The Ozolith — "Whenever a creature
// you control leaves the battlefield, if it had counters on it, put those counters on The Ozolith. ... move all counters from The
// Ozolith onto target creature." Chatterfang — "If one or more tokens would be created under your control, those tokens plus that
// many 1/1 green Squirrel creature tokens are created instead." Gratuitous Violence — "deals double that damage instead".
// Unnatural Growth — "double the power and toughness of each creature you control".
{ const th = n => run('tags')(X.find(n)).th; ok('The Ozolith is a counters card', th('The Ozolith').counters === 1, th('The Ozolith')); ok('Fate Transfer (moves counters) is a counters card', th('Fate Transfer').counters === 1);
  ok('Chatterfang and Divine Visitation are token cards', th('Chatterfang, Squirrel General').tokens === 1 && th('Divine Visitation').tokens === 1); ok('Gratuitous Violence is an attack card', th('Gratuitous Violence').aggro === 1);
  ok('Fiery Emancipation is a burn card', th('Fiery Emancipation').burn === 1); ok('Unnatural Growth is an attack card', th('Unnatural Growth').aggro === 1);
  ok('Counterspells are not counters cards', th('Counterspell').counters !== 1 && th('Mana Leak').counters !== 1); }
// 0.9.48 (role check against the game engine's reading, roadmap 5.1): a trigger on drawing is not card draw; a target you own or
// control is not removal; "exile all other cards revealed this way" is not a wipe.
// Sheoldred, the Apocalypse — "Whenever you draw a card, you gain 2 life. / Whenever an opponent draws a card, they lose 2 life."
ok('Sheoldred, the Apocalypse is not card draw', !roles('Sheoldred, the Apocalypse').includes('draw'), roles('Sheoldred, the Apocalypse'));
// Orcish Bowmasters — "… whenever an opponent draws a card except the first one …, this creature deals 1 damage to any target."
// (owner, 1 Jan: "Orcish, not removal"; Vandalblast "isn't a board wipe. It only targets artifacts": reading.js ROLE_NOT)
ok('Orcish Bowmasters is neither removal nor card draw', !roles('Orcish Bowmasters').some(r => r === 'removal' || r === 'draw') && !run('fnOf')(X.find('Orcish Bowmasters')).roles.has('removal'), roles('Orcish Bowmasters'));
ok('Vandalblast is removal, not a board wipe', roles('Vandalblast').includes('removal') && !roles('Vandalblast').includes('wipe') && !run('fnOf')(X.find('Vandalblast')).roles.has('wipe'), roles('Vandalblast'));
// Rhystic Study — "Whenever an opponent casts a spell, you may draw a card unless that player pays {1}."
ok('Rhystic Study is still card draw', roles('Rhystic Study').includes('draw'), roles('Rhystic Study'));
// Demonic Consultation — "… Put that card into your hand and exile all other cards revealed this way."
ok('Demonic Consultation is not a board wipe', !roles('Demonic Consultation').includes('wipe'), roles('Demonic Consultation'));
// Staff of Compleation — "{T}, Pay 1 life: Destroy target permanent you own."
ok('Staff of Compleation is not removal', !roles('Staff of Compleation').includes('removal'), roles('Staff of Compleation'));
// Restoration Angel — "you may exile target non-Angel creature you control, then return that card to the battlefield …"
ok('Restoration Angel protects; it is not removal', roles('Restoration Angel').includes('protect') && !roles('Restoration Angel').includes('removal'), roles('Restoration Angel'));
// Swords to Plowshares and Cyclonic Rift keep their roles.
ok('Swords to Plowshares is still removal; Cyclonic Rift still a wipe', roles('Swords to Plowshares').includes('removal') && roles('Cyclonic Rift').includes('wipe'), [roles('Swords to Plowshares'), roles('Cyclonic Rift')]);
// 0.9.51 (owner, 8 Nov): the tokens a card makes, read from its rules text, one of each kind.
const tk = n => run('tokenKindsOf')(X.find(n)) || [];
// Swan Song — "… Its controller creates a 2/2 blue Bird creature token with flying."
ok('Swan Song makes a 2/2 blue Bird with flying', tk('Swan Song').join() === '2/2 blue Bird with flying', tk('Swan Song'));
// Smothering Tithe — "… If the player doesn't, you create a Treasure token."
ok('Smothering Tithe makes a Treasure', tk('Smothering Tithe').join() === 'Treasure', tk('Smothering Tithe'));
// Wurmcoil Engine — "… a 3/3 … Wurm artifact creature token with deathtouch and a 3/3 … with lifelink."
ok('Wurmcoil Engine makes two kinds of Wurm', tk('Wurmcoil Engine').length === 2, tk('Wurmcoil Engine'));
// Doubling Season — "If an effect would create one or more tokens …": none of its own.
ok('Doubling Season makes no token of its own', !tk('Doubling Season').length, tk('Doubling Season'));
// Tireless Tracker — "Landfall — Whenever a land you control enters, investigate." (a Clue)
ok('Tireless Tracker makes a Clue', tk('Tireless Tracker').includes('Clue'), tk('Tireless Tracker'));
// Unknown text stays unknown: coverage over the five retail decks
{ let n = 0, unk = 0; const seen = new Set(); for (const s of ['avengers-assemble', 'doom-prevails', 'tramplesaurus-rex', 'turtle-power', 'wakanda-forever']) H.retail(s).cards.forEach(e => { const c = X.find(e.n); if (!c || seen.has(c.n) || run('tags')(c).land) return; seen.add(c.n); n++; if (fx(c.n).unknown.length) unk++; });
  console.log('coverage: ' + (n - unk) + ' of ' + n + ' distinct spells in the five retail decks have every sentence read; ' + unk + ' keep some text marked unknown (never given a role from it)'); }
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exitCode = fail ? 1 : 0;
