// ===== The commander's goal (owner, 1 Jan 2027: "Goal reader needs built"; "The entire game here is to flood people with Deadpool text
// boxes") =====
// What is worth doing again and again with this commander, read from its own text: him entering (Deadpool), tapping it (Krenko), casting
// spells for a cheaper cost (Peter Parker), creatures dying (Syr Konrad). Nothing follows it until the player confirms it: d.goal =
// {k: a GOALS key, or 'none' for "no single goal"; no: what the deck should avoid: 'wipe', 'life'}. Then each card is read as making it
// happen more often, hitting harder each time, or working against it (goalRead), and card fit (strength.js strFit, score.js fitOf),
// picks (library.js mustOk), Health's board wipes (library.js targetsOf) and its Cards check (carduse.js cardClash) follow.
// The rules are about kinds of action. No commander is named here.
const gcRe = (x, f) => new RegExp(x, f || 'i'),
  gcText = c => (c._gct && c._gct.o === c.o ? c._gct.v : (c._gct = {o: c.o, v: String(c.o || '').replace(/\([^)]*\)/g, '')}).v),
  // the strongest plan fact that matches: 1 again and again, 0.5 once; what a card's type line says by itself is left out
  gcFact = (c, re) => sideW(c, re, true),
  gcAgain = (c, re) => gcFact(c, re) === 1,
  gcType = (c, re) => re.test(frontType(c)),
  // "an opponent's permanents, a target player": not yours
  GC_MORE = s => gcRe('\\b(?:' + s + ')[^.\\n]* (?:causes?|causing) a triggered ability[^.\\n]*\\btriggers? an additional time|\\btriggers? an additional time[^.\\n]*\\b(?:' + s + ')'),
  GC_ANY = /\bcop(?:y|ies) target (?:activated or )?triggered ability|\btriggered ability of (?:another )?(?:creature|permanent) you control[^.\n]*(?:of the chosen type )?triggers, (?:that ability|it) triggers an additional time|\btriggered ability of another creature you control of the chosen type/i;
const GC_UNTAP = /(?:^|[^'’]t |[\n:,.] ?|\b(?:and|then|may) )untap (?:target|another target|up to \w+ (?:other )?target|all|each|enchanted|equipped|it|that)\b[^.\n]*\b(?:creatures?|permanents?|it)\b|\b(?:equipped|enchanted) creature has "[^"]*\{Q\}|\buntap (?:enchanted|equipped) creature\b/i,
  GC_HASTE = /\b(?:equipped creature|enchanted creature|(?:other )?(?:[A-Z][a-z]+ )?creatures you control)\b[^.\n]*\b(?:has|have|gains?)\b[^.\n]*\bhaste\b|\bactivate abilities of creatures you control as though[^.\n]*haste/i,
  GC_CHEAP = /\b(?:activated )?abilities of creatures you control cost[^.\n]*less|\bability costs? [^.\n]*less to activate|\babilities you activate[^.\n]*cost[^.\n]*less/i,
  GC_COPYAB = /\bcopy (?:target activated|that ability|it)\b|\bcopy target activated or triggered ability/i;
// A spell kind the commander waits for or discounts: how to tell one, and the words
const GC_KIND = {
  is: {w: 'instants and sorceries', s: '(?:instants?|sorcery|sorceries)', t: /\b(?:Instant|Sorcery)\b/},
  creature: {w: 'creature spells', s: 'creature', t: /\bCreature\b/},
  legendary: {w: 'legendary spells', s: '(?:legendary|historic)', t: /\bLegendary\b/},
  artifact: {w: 'artifact spells', s: '(?:artifact|historic)', t: /\bArtifact\b/},
  enchantment: {w: 'enchantment spells', s: 'enchantment', t: /\bEnchantment\b/},
  noncreature: {w: 'noncreature spells', s: '(?:noncreature|instant|sorcery)', t: /^(?!.*\bCreature\b)(?!.*\bLand\b)/},
  any: {w: 'spells', s: '', t: null}
};
const gcKind = k => GC_KIND[k] || {w: k + ' spells', s: k, t: gcRe('\\b' + k + '\\b')};
// The goals. say(name): the goal in words. card(c, g, d) -> [[group, weight, words] …], group 'more' | 'harder' | 'against'
const GOALS = {
  enter: {say: n => 'Get ' + n + ' onto the battlefield again and again', card: (c, g, d) => {
    const L = [], o = gcText(c), r = swapRole(c), sw = swapCmd(find(d.commander));
    // (engine/textswap.js reads what makes a commander enter again; its words are about the exchange)
    if (r[0] && !/your commander can take|for your commander to take|drawback your|with your commander’s drawback/.test(r[1]))
      L.push(['more', r[0], sw ? r[1] : gcPlain(r[1])]);
    if (!sw && (GC_MORE('entering|enters?').test(o) || GC_ANY.test(o))) L.push(['harder', 0.8, 'makes its enters ability trigger again']);
    if (/\bcreature cards? in graveyards[^.\n]*can['’]t enter|\bcan['’]t cast spells from (?:graveyards|anywhere other)/i.test(o) && !/opponents? can['’]t/i.test(o)) L.push(['against', 1, 'stops your commander from coming back']);
    if (!sw && /\bcreatures entering[^.\n]*don['’]t cause abilities to trigger/i.test(o)) L.push(['against', 1, 'stops its enters ability from triggering']);
    return L;
  }},
  tap: {say: n => 'Use ' + n + '’s ability as often as you can', card: (c, g, d) => {
    const L = [], o = gcText(c), me = find(d.commander), A = gcAbility(me) || {out: '', tribe: '', tap: true};
    if (A.tap && gcUntaps(o)) L.push(['more', 0.9, 'untaps your commander to use it again']);
    if (A.tap && GC_HASTE.test(o)) L.push(['more', 0.6, 'lets your commander use its ability the turn it arrives']);
    if (GC_COPYAB.test(o)) L.push(['more', 0.7, 'copies the ability']);
    if (!A.tap || A.mv) if (GC_CHEAP.test(o)) L.push(['more', 0.8, 'makes the ability cheaper']);
    if (A.tokens) {
      if (/\btwice that many\b[^.\n]*\btokens?\b|\btokens? would be (?:created|put)/i.test(o)) L.push(['harder', 0.9, 'doubles the tokens']);
      if (gcArrivals(c, A.tribe)) L.push(['harder', 0.7, 'pays you for every creature that arrives']);
    }
    if (A.tribe && gcRe('\\b' + A.tribe + '\\b').test(frontType(c) + ' ' + o) && !tags(c).land) L.push(['harder', gcRe('\\b' + A.tribe + 's?\\b').test(o) ? 0.6 : 0.5, 'counts for the ability or helps your ' + gcMany(A.tribe)]);
    if (/\bactivated abilities of creatures can['’]t|\bcreatures (?:don['’]t|can['’]t) untap/i.test(o)) L.push(['against', 1, 'stops your commander from using its ability']);
    return L;
  }},
  cheap: {say: (n, x) => 'Cast ' + gcKind(x).w + ' for ' + n + '’s cheaper cost, turn after turn', card: (c, g, d, x) => {
    const L = [], o = gcText(c), K = gcKind(x), A = gcGrant(find(d.commander)) || {mv: 3, back: false}, land = tags(c).land, crea = gcType(c, /\bCreature\b/),
      hit = !land && (!K.t || K.t.test(frontType(c))) && !!(c.ci || []).length, arrives = gcFact(c, /^wens/);
    if (hit && (c.cmc || 0) > A.mv) {
      L.push(['more', Math.min(0.9, 0.4 + 0.12 * (c.cmc - A.mv)), 'costs ' + c.cmc + ' mana and is cast for ' + A.mv]);
      if (arrives) L.push(['harder', 0.7, 'does something every time it enters']);
    } else if (hit) L.push(['more', 0.25, 'can be cast for the cheaper cost']);
    // the cost returns a creature to hand: cheap ones that do something each time are the ones to return
    if (A.back && crea && arrives && (c.cmc || 0) <= 3) L.push(['harder', 0.6, 'is cheap to return and cast again, and does something each time it enters']);
    if (A.back && crea && /\{T\}[^:\n]*:[^\n]*\badd\b/i.test(o) && (c.cmc || 0) <= 2) L.push(['more', 0.55, 'makes mana, then is the tapped creature to return']);
    if (gcSpells(o, K, 'cast')) L.push(['harder', 0.6, 'rewards every one you cast']);
    if (/\bspells? cost \{\d\} more|\bcan['’]t cast more than one spell/i.test(o) && !/\bopponents? cast/i.test(o)) L.push(['against', 1, 'makes casting turn after turn harder']);
    return L;
  }},
  cast: {say: (n, x) => 'Cast ' + gcKind(x).w + ' as often as you can', card: (c, g, d, x) => {
    const L = [], o = gcText(c), K = gcKind(x), land = tags(c).land, is = x === 'is' || x === 'noncreature' || x === 'any';
    if (!land && K.t && K.t.test(frontType(c))) L.push(['more', (c.cmc || 0) <= 2 ? 0.4 : 0.25, 'is one of the ' + K.w + ' it waits for']);
    if (gcRe('\\b' + (K.s ? K.s + '\\b[^.\\n]*\\b' : '') + 'spells? you cast[^.\\n]* costs? [^.\\n]*less').test(o)) L.push(['more', 0.8, 'makes ' + K.w + ' cheaper']);
    if (is && /\bcopy (?:target|that|each|it)\b[^.\n]*\bspell\b|\bcopy that spell\b/i.test(o)) L.push(['harder', 0.5, 'copies your spells']);
    if (gcRe('\\bcast [^.\\n]*\\b' + (K.s || 'spells?|cards?') + '\\b[^.\\n]* from your graveyard|\\b' + (K.s || 'cards?') + '\\b[^.\\n]* in your graveyard (?:has|have|gains?) flashback').test(o)) L.push(['more', 0.7, 'lets you cast them again from your graveyard']);
    if (/\b(?:Buyback|Retrace|Storm|Rebound)\b/.test(o) && is && gcType(c, /\b(?:Instant|Sorcery)\b/)) L.push(['more', 0.6, 'can be cast, or counts, more than once']);
    if (gcSpells(o, K, 'cast')) L.push(['harder', 0.7, 'rewards every one you cast']);
    if (GC_ANY.test(o)) L.push(['harder', 0.5, 'copies the trigger']);
    if (/(?:^|\n)(?:noncreature )?spells cost \{\d\} more|\b(?:each player|players) can['’]t cast more than one/i.test(o)) L.push(['against', 1, 'holds back your own spells']);
    return L;
  }},
  attack: {say: n => 'Attack every turn, and get more out of each attack', card: c => {
    const L = [], o = gcText(c);
    if (/\badditional combat phase/i.test(o)) L.push(['more', 1, 'gives you another attack']);
    if (GC_MORE('attack(?:ing|s)?').test(o)) L.push(['harder', 1, 'makes attack triggers happen again']);
    else if (GC_ANY.test(o)) L.push(['harder', 0.5, 'copies the trigger']);
    if (/\bwhenever (?:a|one or more|another|equipped|enchanted|this|you|[A-Z])[^,\n]*\battacks?\b/i.test(o) && !/\bwhenever [^,\n]*(?:opponent controls|attacks you)\b/i.test(o)) L.push(['harder', 0.6, 'does something whenever you attack']);
    if (/\bmyriad\b/i.test(o)) L.push(['harder', 0.7, 'attacks everyone at once']);
    if (GC_HASTE.test(o)) L.push(['more', 0.5, 'lets creatures attack the turn they arrive']);
    if (/\b(?:creatures you control|target creature|equipped creature|enchanted creature)[^.\n]* can['’]t be blocked\b/i.test(o)) L.push(['more', 0.5, 'gets attackers through']);
    if (/(?:^|\n|\. )(?:all )?creatures can['’]t attack\b(?! you)|(?:^|\n)prevent all combat damage that would be dealt\.?(?:\n|$)|\bcreatures with power \d+ or greater can['’]t attack\b(?! you)|\bcreatures can['’]t attack unless/i.test(o)) L.push(['against', 1, 'stops your own attacks']);
    return L;
  }},
  dies: {say: n => 'Have creatures die again and again', card: c => {
    const L = [], o = gcText(c), s = gcFact(c, /^gscm/);
    if (s && PR_OUTLET.test(o)) L.push(['more', s === 1 ? 0.8 : 0.45, 'sacrifices creatures when you want']);
    if (gcAgain(c, /^gtkmt/)) L.push(['more', 0.5, 'makes creatures to lose']);
    if (/\b(?:undying|persist)\b|\bwhen this creature dies, [^.\n]*(?:create|return it)|\breturn this card from your graveyard to the battlefield/i.test(o)) L.push(['more', 0.5, 'can die more than once, or leaves a body behind']);
    if (/\beach player sacrifices|\bdestroy all creatures\b|\beach creature gets -/i.test(o)) L.push(['more', 0.5, 'makes many creatures die at once']);
    if (GC_MORE('dying|dies').test(o)) L.push(['harder', 1, 'makes death triggers happen again']);
    if (gcFact(c, /^wdy[ma]c|^wdy[ma]t|^wscm/)) L.push(['harder', 0.7, 'pays you each time a creature dies']);
    if (/\bif (?:a|one or more|any) (?:nontoken )?(?:cards?|creatures?|permanents?)(?: or tokens?)? would (?:be put into a graveyard|die)[^.]*exile|\bcreatures dying (?:doesn['’]t|don['’]t) cause/i.test(o)) L.push(['against', 1, 'exiles your creatures instead of letting them die']);
    return L;
  }},
  arrive: {say: n => 'Keep creatures entering', card: c => {
    const L = [], o = gcText(c);
    if (gcAgain(c, /^gtkmt/)) L.push(['more', 0.7, 'makes creatures again and again']);
    else if (gcFact(c, /^gtkmt/)) L.push(['more', 0.45, 'makes creatures']);
    if (gcFact(c, /^gflm/)) L.push(['more', 0.6, 'makes your creatures enter again']);
    if (/\btwice that many\b[^.\n]*\btokens?\b|\btokens? would be (?:created|put)/i.test(o)) L.push(['harder', 0.9, 'doubles the tokens']);
    if (GC_MORE('entering|enters?').test(o)) L.push(['harder', 1, 'makes enters triggers happen again']);
    if (gcArrivals(c, '')) L.push(['harder', 0.7, 'pays you each time a creature arrives']);
    if (/\bcreatures entering[^.\n]*don['’]t cause abilities to trigger|\btokens? can['’]t (?:enter|be created)/i.test(o)) L.push(['against', 1, 'stops arrivals from counting']);
    return L;
  }},
  land: {say: n => 'Keep lands entering', card: c => {
    const L = [], o = gcText(c), l = gcFact(c, /^glfm|^glxm/);
    if (l) L.push(['more', l === 1 ? 0.8 : 0.5, 'puts extra lands onto the battlefield']);
    if (/\bplay lands from your graveyard|\breturn [^.\n]*\bland cards?\b[^.\n]*(?:to|onto) the battlefield/i.test(o)) L.push(['more', 0.7, 'brings lands back']);
    if (tags(c).land && /\bsacrifice this land: search/i.test(o)) L.push(['more', 0.4, 'is two lands entering in one card']);
    if (gcFact(c, /^wlf/)) L.push(['harder', 0.7, 'pays you for every land']);
    if (GC_MORE('land').test(o) || GC_ANY.test(o)) L.push(['harder', 0.6, 'makes the trigger happen again']);
    if (/\bplayers can['’]t play lands|\blands? (?:enter|don['’]t untap)[^.\n]*\bcan['’]t|\bdestroy all lands\b/i.test(o)) L.push(['against', 1, 'stops your lands']);
    return L;
  }},
  life: {say: n => 'Gain life again and again', card: c => {
    const L = [], o = gcText(c), l = gcFact(c, /^glgm/);
    if (l) L.push(['more', l === 1 ? 0.7 : 0.3, 'gains life' + (l === 1 ? ' again and again' : '')]);
    else if (/\blifelink\b/i.test(o)) L.push(['more', 0.5, 'gains life by dealing damage']);
    if (/\bif you would gain life[^.\n]*(?:twice|plus|instead)/i.test(o)) L.push(['harder', 0.9, 'makes every life gain bigger']);
    if (gcFact(c, /^wlg[ma]/)) L.push(['harder', 0.8, 'pays you each time you gain life']);
    if (/(?:^|\n|, |\. )(?:players|you) can['’]t gain life|\blife totals? can['’]t change/i.test(o)) L.push(['against', 1, 'stops you from gaining life']);
    return L;
  }},
  counters: {say: n => 'Keep adding counters', card: c => {
    const L = [], o = gcText(c), p = gcFact(c, /^gpr/), k = gcFact(c, /^gctm/);
    if (p) L.push(['more', p === 1 ? 0.9 : 0.6, 'adds to every counter you have']);
    else if (k) L.push(['more', k === 1 ? 0.6 : 0.35, 'puts +1/+1 counters on your creatures']);
    if (/\bif (?:one or more|you would put)[^.\n]*\bcounters?\b[^.\n]*(?:twice that many|plus one|that many plus)/i.test(o)) L.push(['harder', 1, 'adds more counters each time']);
    if (gcFact(c, /^wct/)) L.push(['harder', 0.6, 'pays you for counters']);
    if (/\bcounters can['’]t be put|\bcan['’]t have counters/i.test(o)) L.push(['against', 1, 'stops counters']);
    return L;
  }},
  mana: {say: n => 'Tap permanents for more and more mana', card: c => {
    const L = [], o = gcText(c), T = tags(c);
    if (!T.land && /\{T\}[^:\n]*:[^\n]*\badd\b/i.test(o)) L.push(['more', (c.cmc || 0) <= 3 ? 0.7 : 0.5, 'taps for mana']);
    if (/\b(?:creatures|permanents|artifacts) you control have "\{T\}[^"]*\badd\b/i.test(o)) L.push(['more', 0.8, 'lets your permanents tap for mana']);
    if (/\buntap (?:all|each|up to|target|another target|this|enchanted|equipped)\b/i.test(o) && !/\bopponents? controls?\b/i.test(o)) L.push(['more', 0.6, 'untaps what makes the mana']);
    if (/\bwhenever you tap [^.\n]*for mana|\btaps? [^.\n]*for mana, (?:it|that)[^.\n]*(?:instead|additional|twice|three)/i.test(o)) L.push(['harder', 0.9, 'adds more each time you tap for mana']);
    if (/\bactivated abilities of (?:artifacts|creatures)[^.\n]*can['’]t/i.test(o)) L.push(['against', 1, 'stops your permanents from tapping for mana']);
    return L;
  }},
  draw: {say: n => 'Draw as many cards as you can', card: c => {
    const L = [], o = gcText(c), k = gcFact(c, /^gdrm/);
    if (k) L.push(['more', k === 1 ? 0.6 : 0.35, 'draws cards' + (k === 1 ? ' again and again' : '')]);
    else if (tags(c).roles.has('draw')) L.push(['more', 0.35, 'draws cards']);
    if (/\bif you would draw [^.\n]*instead draw|\bdraw (?:two|that many plus one) cards instead/i.test(o)) L.push(['harder', 0.9, 'makes every draw bigger']);
    if (/\bwhenever you draw (?:a|your|one or more)/i.test(o)) L.push(['harder', 0.8, 'pays you for every card you draw']);
    if (/\b(?:each player|players) can['’]t draw more than one/i.test(o)) L.push(['against', 1, 'holds you to one card a turn']);
    return L;
  }},
  theydraw: {say: n => 'Make opponents draw, and punish them for it', card: c => {
    const L = [], o = gcText(c), k = gcFact(c, /^gdr[at]/);
    if (k || /\beach (?:other )?player(?:['’]s)?[^.\n]*\bdraws?\b/i.test(o)) L.push(['more', k === 0.5 ? 0.5 : 0.8, 'makes opponents draw']);
    if (gcFact(c, /^wdr[ta]/)) L.push(['harder', 0.9, 'punishes opponents for drawing']);
    if (/\b(?:each (?:opponent|player)|players|opponents) can['’]t draw more than one/i.test(o)) L.push(['against', 1, 'stops opponents from drawing']);
    return L;
  }},
  discard: {say: n => 'Keep cards being discarded', card: c => {
    const L = [], o = gcText(c), k = gcFact(c, /^gdc/);
    if (k || /\b(?:each|target) (?:player|opponent) discards?\b/i.test(o)) L.push(['more', k === 1 ? 0.7 : 0.45, 'makes cards get discarded']);
    if (gcFact(c, /^wdc/) || /\bwhenever (?:a|an|each) (?:player|opponent) discards?/i.test(o)) L.push(['harder', 0.8, 'pays you for each discard']);
    return L;
  }},
  grave: {say: n => 'Use your graveyard every turn', card: c => {
    const L = [], o = gcText(c), k = gcFact(c, /^ggym/);
    if (k || /\byou mill\b|(?:^|[\n.,:] ?|\bthen )mill \w+ cards?|\bsurveil\b|\binto your graveyard\b/i.test(o)) L.push(['more', k === 1 ? 0.7 : 0.45, 'fills your graveyard']);
    if (gcFact(c, /^wgy/) || /\bfrom your graveyard to the battlefield/i.test(o)) L.push(['harder', 0.6, 'uses what is in your graveyard']);
    if (/\bif (?:a|one or more|any) (?:nontoken )?(?:cards?|creatures?|permanents?)(?: or tokens?)? would (?:be put into a graveyard|die)[^.]*exile|\bexile all (?:cards from all )?graveyards|\bcards? in graveyards (?:can['’]t|lose)/i.test(o) && !CU_THEIRS.test(o)) L.push(['against', 1, 'shuts off your own graveyard']);
    return L;
  }}
};
// it untaps the commander: not itself, not only creatures that attacked, not a creature it borrows
const gcUntaps = o => /\b(?:equipped|enchanted) creature (?:has|gets)[^\n]*"[^"]*\buntap this creature\b/i.test(o) || o.split(/\n|\. /).some(l => GC_UNTAP.test(l) && !/\buntap [^.]*(?:opponent|lands?\b|attacked this turn)|\buntap (?:this|it\b)/i.test(l)) && !/\bgains? control of\b/i.test(o),
  // it pays for every creature or token that arrives, not only for Dragons, legendary ones or real cards (tr: the kind the goal makes)
  gcArrivals = (c, tr) => (gcText(c).match(/\bwhenever (?:a|an|another|one or more|this creature or another) [^,\n]*?\benters?\b/gi) || []).some(m => !/\bnontoken\b|\blegendary\b|\blands?\b|\bartifact\b|\benchantment\b|opponents? control|\bpower\b|\bmana value\b/i.test(m) && !(m.slice(9).match(/\b[A-Z][a-z]+/g) || []).some(w => cuOne(w).some(z => TRIBE_SET.has(z) && z !== tr))) || gcAgain(c, /^wtkm/);
const gcMany = t => (/(?:elf|dwarf|wolf)$/i.test(t) ? t.slice(0, -1) + 'ves' : /[^aeiou]y$/.test(t) ? t.slice(0, -1) + 'ies' : t + 's'),
  // textswap's reasons without the exchange, for a commander that simply enters
  gcPlain = s => String(s).split(/, and each copy|, with its own text|: it loses|, for a new exchange|, so you can/)[0].replace('makes your commander leave and enter again', 'makes your commander leave and enter again');
// "Whenever you cast a(n) … spell" for one kind of spell
function gcSpells(o, K, verb) {
  return gcRe('\\b(?:whenever|when) you ' + verb + '(?: or copy)? (?:a|an|another|your \\w+|one or more) (?:[^,.\\n]*\\b)?' + (K.s ? K.s + '\\b[^,.\\n]*\\b' : '') + 'spells?\\b').test(o);
}
// The ability a commander taps or pays for: {tap, mv (mana), tokens, tribe (what it counts)}
function gcAbility(c) {
  for (const l of String((c && gcText(c)) || '').split(/\n| \/\/ /)) {
    const m = /^((?:\{[^}]+\}|, |tap [^:"]*|sacrifice [^:"]*|discard [^:"]*|pay [^:"]*)+): (.+)/i.exec(l.replace(/^[A-Z][\w' ]+ [—-] /, ''));
    if (!m || /^add\b|^transform\b|^level up\b/i.test(m[2]) || /\bonly once\b(?! each turn)/i.test(m[2])) continue;
    // one that sacrifices the commander is a way out, not the plan
    if (/\bsacrifice (?:this|[A-Z])/i.test(m[1]) && !/\bsacrifice (?:a|an|another|two|three|x)\b/i.test(m[1])) continue;
    const P = m[1].match(/\{[^}]+\}/g) || [], tap = /\{T\}/.test(m[1]);
    return {tap, mv: P.reduce((a, p) => a + (/^\{\d+\}$/.test(p) ? +p.slice(1, -1) : /^\{[TQXYZ]\}$/.test(p) ? 0 : 1), 0), tokens: /\bcreate\b/i.test(m[2]), sac: /\bsacrifice\b/i.test(m[1]),
      tribe: (m[0].match(/\b(?:number of|untapped|for each|other|another|target) ([A-Z][a-z]+?)s?\b/g) || []).map(x => cuOne(x.split(' ').pop()).find(w => TRIBE_SET.has(w))).find(Boolean) || ''};
  }
  return null;
}
// The creature type its text is about: named anywhere but as the kind of token it makes
function gcTribe(c) {
  if (!c) return '';
  if (c._gctr && c._gctr.o === c.o) return c._gctr.v;
  const o = gcText(c).replace(/\bcreates? [^.\n]*?\btokens?\b/gi, ' ').replace(/\b(?:non-)[A-Z][a-z]+/g, ' ').replace(gcRe(String(c.n).split(' // ').map(s => s.split(',')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g'), ' '),
    v = (o.match(/\b[A-Z][a-z]+\b/g) || []).map(w => cuOne(w).find(x => TRIBE_SET.has(x[0].toUpperCase() + x.slice(1)))).find(Boolean) || '';
  c._gctr = {o: c.o, v};
  return v;
}
// What it lets you cast for another cost: {x (GC_KIND), mv, back: the cost returns a creature to hand}
function gcGrant(c) {
  const m = /\b(?:each|every) ([a-z -]*?)spells? you cast[^.\n]*? has ([a-z-]+) ?((?:\{[^}]+\})+)/i.exec((c && gcText(c)) || '');
  return m && {x: gcKindOf(m[1]), mv: (m[3].match(/\{[^}]+\}/g) || []).reduce((a, p) => a + (/^\{\d+\}$/.test(p) ? +p.slice(1, -1) : 1), 0), back: /web-slinging|sneak|ninjutsu/i.test(m[2]), at: m.index};
}
// the kind of spell in "an instant or sorcery", "a Vampire", "a legendary creature"
function gcKindOf(s) {
  s = String(s || '');
  const t = (s.match(/\b[A-Z][a-z]+/g) || []).find(w => TRIBE_SET.has(w));
  return t || (/\bnoncreature\b/i.test(s) ? 'noncreature' : /\b(?:instant|sorcery)\b/i.test(s) ? 'is' : /\b(?:legendary|historic)\b/i.test(s) ? 'legendary' : /\bartifact\b/i.test(s) ? 'artifact' : /\benchantment\b/i.test(s) ? 'enchantment' : /\bcreature\b/i.test(s) ? 'creature' : 'any');
}
// Every goal the commander's own text points at, first the one to offer: [{k}]. k is a GOALS key, with the kind of spell after a dot.
function cgFinds(c) {
  if (!c) return [];
  if (c._gcf && c._gcf.o === c.o) return c._gcf.v;
  const o = gcText(c), me = String(c.n).split(' // ').map(s => s.split(',')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), self = '(?:this creature|this permanent|~|' + me + ')', L = [],
    put = (k, at, w) => L.push({k, at, w}), at = (re, f) => { const m = gcRe(re, f).exec(o); return m ? m.index : -1; };
  let m;
  if (swapCmd(c)) put('enter', 0, 3);
  const gr = gcGrant(c);
  if (gr) put('cheap.' + gr.x, gr.at, 3);
  // triggers, each read by what sets it off ("whenever" can repeat; a lone "when this enters" counts less)
  for (m of o.matchAll(/\b(whenever|when) ([^,\n]*(?:, (?:or|and) [^,\n]*)?),|\b(if) (?:a|an) ([^,\n]* caus(?:es|ing) a triggered ability[^,\n]*),|\b(Landfall)\b|\b(Magecraft|Prowess)\b|\b(Constellation)\b/gi)) {
    const t = m[2] || m[4] || '', i = m.index, w = /^when$/i.test(m[1] || '') ? 1 : 2, slf = gcRe('^' + self + '\\b').test(t);
    if (m[5]) { put('land', i, 2); continue; }
    if (m[6]) { put('cast.is', i, 2); continue; }
    if (m[7]) { put('cast.enchantment', i, 2); continue; }
    if (/\bopponent(?:s)? (?:cast|control)|\battacks? you\b/i.test(t)) { if (!/\battack|\bdies?\b/i.test(t)) continue; }
    if (/\b(?:player|opponent)s? draws?\b/i.test(t)) put('theydraw', i, w);
    else if (/\byou draw\b/i.test(t)) put('draw', i, w);
    if (/\byou tap\b[^,]*\bfor mana\b/i.test(t)) put('mana', i, w + 0.5);
    if (/\byou (?:cast|cast or copy)\b|\ba player casts\b/i.test(t)) put('cast.' + gcKindOf(t.replace(/^.*?\bcasts?\b/i, '')), i, w);
    if (/\battack|\bcombat damage\b|\bdeals? damage to (?:a|an|one or more) (?:player|opponent)/i.test(t)) put('attack', i, w);
    if (/\b(?:dies|dying|die)\b/i.test(t) && !slf) put('dies', i, w);
    if (/\byou (?:sacrifice|create or sacrifice)\b|\bplayer sacrifices\b/i.test(t)) put('dies', i, w);
    if (/\blands?\b[^,]*\benters?\b|\bplay a land\b/i.test(t)) put('land', i, w);
    else if (/\benter(?:s|ing)?\b/i.test(t)) { if (slf && !/\bor another\b/i.test(t)) put('enter', i, /\battacks\b/i.test(t) ? 0.5 : 1); else put('arrive', i, w); }
    if (/\byou create\b|\btokens? (?:are|is) created\b/i.test(t)) put('arrive', i, w);
    if (/\bgain (?:or lose )?life\b/i.test(t)) put('life', i, w);
    if (/\bcounters?\b/i.test(t)) put('counters', i, w);
    if (/\bdiscards?\b/i.test(t)) put('discard', i, w);
    if (/\bgraveyard\b/i.test(t) && !/\bfrom the battlefield\b/i.test(t)) put('grave', i, w - 0.5);
  }
  if ((m = /\btokens? would be created\b/i.exec(o))) put('arrive', m.index, 2);
  const ab = gcAbility(c);
  if (ab) put(ab.sac ? 'dies' : 'tap', Math.max(0, o.indexOf(':')), ab.tap || ab.sac ? 2 : 1.5);
  if ((i => i >= 0 && put('grave', i, 2))(at('\\b(?:play|cast|return|put)\\b[^.\\n]*\\b(?:from|in) your graveyard'))) ;
  if ((i => i >= 0 && put('counters', i, 1.5))(at('\\bproliferate\\b|\\bput [^.\\n]*\\+1/\\+1 counters? on (?:each|another|target|up to)'))) ;
  if ((m = /\b([^.\n]*?) spells you cast cost [^.\n]*less/i.exec(o))) put('cast.' + gcKindOf(m[1]), m.index, 1.5);
  // the same goal named twice counts once, at its best
  const by = new Map();
  L.forEach(x => { const y = by.get(x.k); by.set(x.k, y ? {k: x.k, at: Math.min(x.at, y.at), w: Math.max(x.w, y.w) + 0.25} : x); });
  const v = [...by.values()].sort((a, b) => b.w - a.w || a.at - b.at).map(x => ({k: x.k}));
  c._gcf = {o: c.o, v};
  return v;
}
// What the deck should keep away from for this goal, as offered with it: board wipes (they kill the creatures the goal needs), and cards
// that cost you life again and again (the commander already does)
const GC_LIFE = /\bat the beginning of your (?:upkeep|end step|draw step)[^.\n]*\byou lose \d+ life/i;
function cgAvoid(c, k) {
  const L = [], g = String(k || '').split('.')[0];
  if (swapCmd(c) || g === 'arrive' || (g === 'tap' && (gcAbility(c) || {}).tokens)) L.push('wipe');
  if (c && GC_LIFE.test(gcText(c))) L.push('life');
  return L;
}
const GOAL_NO = {wipe: 'Board wipes', life: 'Repeated life loss'};
// the confirmed goal of a deck, or null
function cgOf(d) {
  const g = UP.cmdGoal && d && d.format === 'commander' && d.goal;
  return g && g.k && (g.k === 'none' || GOALS[g.k.split('.')[0]]) && find(d.commander) && (!g.c || g.c === d.commander) ? g : null;
}
const cgKey = d => (g => (g ? g.k + ':' + (g.no || []).join() : ''))(cgOf(d)),
  cgNo = (d, x) => (g => !!g && (g.no || []).includes(x))(cgOf(d)),
  cgSay = (k, c) => (k === 'none' ? 'No single goal' : (G => (G ? G.say(String((c && c.n) || 'your commander').split(' // ')[0].split(',')[0], k.split('.')[1]) : ''))(GOALS[String(k).split('.')[0]]));
// a wipe that takes creatures, as the goal sees it: with a text given away (Deadpool) opponents' creatures matter as much as yours
const GC_WIPE = /\b(?:destroy|exile)s? (?:all|each) (?:other |nontoken |nonland |attacking |tapped |untapped |non-\w+ |\w+less )*(?:creatures?|permanents?)\b|\b(?:all|each) (?:other )?(?:creatures?|creature)(?: [^.\n]{0,40})? gets? -|\bdeals? (?:\d+|X|that much|damage equal to[^.\n]*?) damage to each (?:other )?(?:creature|nonland)|\bdamage [^.\n]*to each (?:other )?creature\b|\beach player sacrifices all\b|\bexile all creatures\b|\bput all creatures\b/i,
  GC_MINE = /\b(?:you don['’]t control|opponents? control|an opponent controls|your opponents)\b/i;
function gcWipes(c, both) {
  const o = gcText(c).split(' // ')[0];
  if (/\bchoose (?:one|two|three|four|up to|any number)\b/i.test(o)) return false; // you choose
  const m = GC_WIPE.exec(o.replace(/\b(?:until end of turn, )?creatures you control get [^.\n]*/gi, ''));
  // it comes straight back (Golden Argosy), or only yours go
  if (/\breturn (?:them|those cards|the exiled cards?)\b[^.\n]*\bto the battlefield/i.test(o) || (m && /\byou control\b/i.test(o.slice(m.index, m.index + m[0].length + 14)) && !/don['’]t/i.test(o.slice(m.index, m.index + m[0].length + 14)))) return false;
  return !!m && (both || !GC_MINE.test(o.slice(m.index, m.index + m[0].length + 40)));
}
// life lost again and again: a trigger, not one payment or a choice you make with an ability
const gcBleeds = c => {
  const o = gcText(c);
  return o.split('\n').some(l => /^(?:[^:"]*[—-] )?(?:at the beginning of|whenever)\b/i.test(l) && /\byou (?:draw [^.\n]*and (?:you )?)?lose (?:\d+|X|that much|life equal)\b|\band you lose (?:\d+|X)\b|\bpay (?:\d+|X) life\b/i.test(l) && !/\byou gain\b|\bmay pay\b/i.test(l)) ||
    /\b(?:at the beginning of|whenever)\b[^\n]*\n(?:•[^\n]*\n)*•[^\n]*\byou lose \d+ life/i.test(o) || /\bplay [^.\n]*from the top of your library[^\n]*\bpay life\b/i.test(o);
};
// One card for deck d's goal: {more, harder, against: [[weight, words]], v: 0-1, bad: words or ''}; null without a goal
function cgRead(c, d) {
  const g = cgOf(d);
  if (!g || !c || c.n === d.commander) return null;
  const key = d.commander + '|' + cgKey(d);
  if (c._gcr && c._gcr.k === key && c._gcr.o === c.o) return c._gcr.v;
  const r = {more: [], harder: [], against: [], v: 0, bad: ''}, [k, x] = g.k.split('.'), cmd = find(d.commander);
  if (k !== 'none') GOALS[k].card(c, g, d, x).forEach(([to, w, say]) => r[to].push([w, say]));
  if ((g.no || []).includes('wipe') && !(k === 'dies') && gcWipes(c, swapCmd(cmd))) r.against.push([1, swapCmd(cmd) ? 'kills the creatures holding the text your commander gave away' : 'kills the creatures your goal needs']);
  if ((g.no || []).includes('life') && gcBleeds(c)) r.against.push([1, 'costs you life again and again, on top of what your commander costs']);
  // a creature type the commander names (Edgar Markov's Vampires): its cards are the ones the goal runs on
  const tr = k !== 'none' && k !== 'tap' && !tags(c).land && gcTribe(cmd);
  if (tr) {
    if (gcRe('\\b' + tr + '\\b').test(frontType(c)) || /\bChangeling\b/.test(gcText(c))) r.more.push([0.5, 'is one of your ' + gcMany(tr)]);
    if (gcRe('\\b(?:' + tr + '|' + gcMany(tr) + ')\\b', '').test(gcText(c))) r.harder.push([0.6, 'helps your ' + gcMany(tr)]);
    else if (/\bof the chosen type\b|\bshares? a creature type\b/i.test(gcText(c))) r.harder.push([0.5, 'helps creatures of one type']);
  }
  const L = r.more.concat(r.harder).map(y => y[0]).sort((a, b) => b - a);
  if (L.length) r.v = Math.min(1, L[0] + 0.1 * (L.length - 1)) * (tags(c).land ? 0.6 : 1);
  if (r.against.length) (r.bad = r.against[0][1]), (r.v = 0);
  c._gcr = {k: key, o: c.o, v: r};
  return r;
}
const cgFit = (c, d) => (r => (r ? UP.cmdGoal * r.v : 0))(cgRead(c, d)),
  cgBad = (c, d) => (r => (r ? r.bad : ''))(cgRead(c, d)),
  // why a card is suggested, for the card window and upgrade rows
  cgWhy = (c, d) => (r => (r && r.v >= 0.3 ? r.more.concat(r.harder).sort((a, b) => b[0] - a[0])[0][1] : ''))(cgRead(c, d));
