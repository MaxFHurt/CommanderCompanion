// ===== Commanders that exchange their text box as they enter (Deadpool, Trading Card; owner, 29 Dec: "Teach the Deck Builder about
// Deadpool's text box swap? Yes, show me before and after first") =====
// "As ~ enters, you may exchange his text box and another creature's": each time he enters he takes a creature's rules text and leaves
// his own drawback on it. So the deck wants him to enter again and again. swapRole reads what a card does for that: [weight 0-1, words].
// "As he enters" is not a trigger, so cards that repeat enter triggers (Panharmonicon) do nothing for it. Read only when UP.swap is on
// and the commander has the line, so no other deck is touched.
const SWAP_CMD = /^As [^\n]+? enters, you may exchange (?:his|her|its|their) text box and another creature['’]s/im;
const swapCmd = c => !!(c && SWAP_CMD.test(c.o || ''));
const swapOn = d => !!(UP.swap && d && d.format === 'commander' && swapCmd(find(d.commander)));
// a creature of yours, however the card says it: not an opponent's, a creature type's or a nonlegendary one
const SW_ANY = "(?:(?:another |up to one (?:other )?|any number of (?:other )?)?target|another|each|a) (?:other |nontoken |attacking |tapped )*(?:artifact or )?(?:creature|permanent)s?(?: or (?:artifact|planeswalker|enchantment|vehicle))?(?! cards?\\b)(?!s? (?:an opponent|that player|target player|defending player|your opponents?|you don))",
  SW_AGAIN = "(?:return|put)s? (?:it|that card|those cards|them|that creature|that permanent|the exiled cards?|both cards) [^.\\n]*?(?:to|onto) the battlefield",
  SW_HAS = "(?:target creature|that creature|equipped creature|enchanted creature|(?:non-?\\w+ )?creatures you control)[^.\"\\n]*? (?:has|have|gains?) (?:[^.\"\\n]*? and )?",
  swRe = (x, f) => new RegExp(x, f || 'i'),
  SW_COPY = [
    swRe('\\bcop(?:y|ies) of ' + SW_ANY), swRe('\\bcop(?:y|ies) of (?:equipped|enchanted) creature\\b'),
    swRe('\\b(?:enchanted|equipped) creature has "[^"]*\\bcop(?:y|ies) of this creature\\b|\\beach of those creatures has "[^"]*\\bcop(?:y|ies) of this creature\\b'),
    swRe('\\bchoose ' + SW_ANY + '[^\\n]*\\n?[^\\n]*\\bcop(?:y|ies) of (?:it|that creature)\\b'), swRe('\\bdestroy target creature\\.[^\\n]*\\bcop(?:y|ies) of (?:it|that creature)\\b'),
    swRe('\\ba(?:nother)? nontoken creature (?:you control )?(?:enters|dies)[^\\n]*\\bcop(?:y|ies) of (?:it|that creature)\\b'),
    swRe(SW_HAS + 'myriad\\b')
  ],
  SW_BLINK = [swRe('\\bexile ' + SW_ANY + '(?: you (?:control|own))?[^\\n]*?\\b' + SW_AGAIN), swRe('\\bexile each creature that crewed it[^\\n]*?\\breturn them to the battlefield')],
  SW_DIES = [
    swRe(SW_HAS + '"when(?:ever)? this (?:creature|permanent) dies[^"]*\\breturn (?:it|this card) to the battlefield'),
    swRe('\\bwhen(?:ever)? (?:enchanted|equipped) (?:creature|permanent) dies[^\\n]*\\breturn (?:it|that card) [^.\\n]*?to the battlefield'),
    swRe('\\btarget (?:other )?creature(?: you control)?[^\\n]*\\bwhen that creature dies this turn[^\\n]*\\breturn (?:it|that card) [^.\\n]*?to the battlefield'),
    swRe('\\bwhenever another (?:nontoken )?creature (?:you control )?dies[^\\n]*\\breturn (?:it|that card) [^.\\n]*?to the battlefield'),
    swRe(SW_HAS + '(?:undying|persist)\\b')
  ],
  SW_SAC = /(?:^|\n)[^:\n"]*\bsacrifice (?:a|another) (?:creature|permanent)\b[^:\n"]*:/i,
  SWAP_ROLES = [
    // a copy of him asks too as it enters
    [1, 'copies your commander, and each copy makes its own exchange as it enters', o => SW_COPY.some(x => x.test(o)) && !/\bcop(?:y|ies) of [^.\n]*\bnonlegendary\b|\bnonlegendary (?:artifact )?creatures?\b/i.test(o)],
    [0.9, 'lets you keep copies of your commander beside it', o => /\blegend rule\b[^.\n]*doesn['’]?t apply(?: to (?:permanents|creatures|creature tokens|tokens) you control)?\s*(?:\.|$)/im.test(o)],
    [0.9, 'makes your commander leave and enter again: it loses the text it took and can make a new exchange', o => SW_BLINK.some(x => x.test(o)) && !/\breveals? cards from the top\b|\buntil (?:this|~|[A-Z])[^.\n]* leaves the battlefield|\bexile (?:another )?target [^.\n]* until\b/i.test(o)],
    [0.8, 'brings your commander back when it dies, with its own text again, for a new exchange', o => SW_DIES.some(x => x.test(o))],
    [0.6, 'can put your commander back in your hand: it loses the text it took, and playing it again is a new exchange',
      o => /\breturn (?:up to one )?(?:another )?target (?:commander|creature|permanent)(?: you (?:control|own))[^.\n]* to (?:its owner['’]s|your) hand|\bput your commander into your hand|\breturn (?:a|another) creature you control to (?:its owner['’]s|your) hand/i.test(o)],
    [0.55, 'can bring your commander back from the graveyard, with its own text again, for a new exchange',
      o => /\b(?:return|put) (?:up to one )?target (?:creature|permanent)(?: or \w+)? cards? [^.\n]*from (?:your|a) graveyard[^.\n]*\b(?:to|onto) the battlefield|\breturn enchanted creature card to the battlefield|\bcopy of (?:target|a) creature card (?:in|from) your graveyard/i.test(o) && !/\bnonlegendary\b|mana value [0-3] or less|\bpower [0-4] or less/i.test(o)],
    // sacrificed, he can be played again (UP.swapSac; owner, 1 Jan 2027: "Yes, count them")
    [0.5, 'can sacrifice your commander, so you can play it again: it loses the text it took and can make a new exchange', o => !!UP.swapSac && SW_SAC.test(o)],
    [0.7, 'gives an opponent the creature with your commander’s drawback', o => /\btarget opponent gains control of (?:target|another target) (?:creature|permanent) you control/i.test(o)]
  ];
// a big body its own text holds back: the exchange takes that text off it (an upkeep cost would only move to the commander)
const SWAP_BODY = /\bthis creature can['’]t (?:attack|block)\b(?! alone)|^defender\b|\bsacrifice (?:it|this creature|~) unless\b/im;
function swapRole(c) {
  if (!c) return [0, ''];
  if (c._swr && c._swr.o === c.o && c._swr.s === UP.swapSac) return c._swr.r;
  const o = (c.o || '').replace(/\([^)]*\)/g, ''), T = tags(c);
  let r = [0, ''];
  for (const [w, why, f] of SWAP_ROLES) if (w > r[0] && f(o)) r = [w, why];
  if (!r[0] && !T.land && /\bCreature\b/.test(c.t || '')) {
    const p = parseInt(c.pt, 10);
    if (p >= 6 && p >= (c.cmc || 0) + 3 && SWAP_BODY.test(o)) r = [0.5, 'is a big body whose drawback your commander can take off it'];
    // its text on the commander: myriad copies him, an arrival is his arrival too
    else if (/(?:^|\n|, )myriad\b/i.test(o)) r = [0.6, 'has myriad for your commander to take: each copy makes its own exchange as it enters'];
    else if (payRead(c, 'enter').self.size && /\bwhen(?:ever)? this creature enters\b/i.test(o)) r = [0.3, 'has an enters ability your commander can take in the exchange, so it triggers as your commander enters. That text is gone once your commander leaves: playing it again is a new exchange'];
  }
  if (T.land && r[0]) r = [r[0] * 0.6, r[1]];
  c._swr = {o: c.o, s: UP.swapSac, r};
  return r;
}
// How much card c serves the exchange in deck d, 0-1 (strength.js strFit, as a card's fit with the commander), and why (the card window)
const swapFit = (c, d) => (swapOn(d) && c && c.n !== d.commander ? UP.swap * swapRole(c)[0] : 0);
const swapWhy = (c, d) => (swapFit(c, d) ? swapRole(c)[1] : '');
// What such a commander is about when no play data says so (its copies and its leaving and entering again are read card by card, strat2.js s2Fit)
const SWAP_THEMES = ['reanimator'];
