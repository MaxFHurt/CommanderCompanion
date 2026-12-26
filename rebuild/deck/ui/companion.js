// ---------- Commander Companion ----------
// The Deck Builder is part of Commander Companion (the game side, one folder up). Both pages share one origin, so
// they share storage:
// - One profile: the player's name, avatar, games and achievements live in the game side's profile (ccv07-profile).
//   The name is shown here read-only; decks, collection, buy lists and tablemates stay here (cc.deckProfile;
//   dc.profile before 0.9.23).
// - Home goes back to Commander Companion, which reopens the screen that opened the Deck Builder.
const CC = {profileKey: 'ccv07-profile', returnKey: 'cc.return', url: '../'};
function ccProfile() {
  try {
    return JSON.parse(localStorage.getItem(CC.profileKey) || 'null') || {};
  } catch (e) {
    return {};
  }
}
function ccName() {
  const a = ccProfile().account || {};
  return String(a.displayName || '').trim();
}
// Leave for the game side. screen: the screen to open there (none: the one that opened the Deck Builder, or home).
function ccOpen(screen, quiet) {
  // leaving closes the open deck: the Collection question comes first, then the way out
  if (!quiet && S.open && cur() && libAskFor(cur().id, () => ccOpen(screen, true))) return;
  if (screen) {
    try {
      sessionStorage.setItem(CC.returnKey, JSON.stringify({screen: screen, params: {}}));
    } catch (e) {}
  }
  clearTimeout(saveT);
  persist(); // save now: a change made in the last moment is still waiting for its save timer
  location.href = CC.url;
}
// A one-time "first" for the player's achievements (profile.firsts, read by src/data/achievements.js): deckBuilt, deckImported,
// upgradeApplied. Written straight into the shared profile with a fresh token.updatedAt, so the game side adopts it on its next load.
let ccQuiet = false; // true while the example deck is made: that is not the player's own deck
function ccMark(key) {
  if (ccQuiet) return;
  try {
    const p = ccProfile();
    p.firsts = p.firsts || {};
    if (p.firsts[key]) return;
    const now = new Date().toISOString();
    p.firsts[key] = now;
    p.token = Object.assign({}, p.token || {}, {updatedAt: now});
    localStorage.setItem(CC.profileKey, JSON.stringify(p));
  } catch (e) {}
}
// The name from the game side replaces this side's own, before the first render.
function ccAdoptName() {
  const n = ccName();
  if (n && S.profile && S.profile.name !== n) S.profile.name = n;
}
// The game record and the link to the player profile, for this side's Profile page.
function ccRecordHtml() {
  const p = ccProfile(),
    games = Number(p.games || 0),
    wins = Number(p.wins || 0);
  return (
    '<div class="grp"><span class="lab">Player profile and game record</span><div class="row">' +
    '<span class="chip">' +
    games +
    ' game' +
    (games === 1 ? '' : 's') +
    '</span><span class="chip">' +
    wins +
    ' win' +
    (wins === 1 ? '' : 's') +
    '</span><span class="chip">' +
    (games ? Math.round((wins / games) * 100) : 0) +
    '% win rate</span><button class="btn sm" data-act="cc-profile">' +
    (ccName() ? 'Open player profile' : 'Set your name in the player profile') +
    '</button></div><p class="note" style="margin:0">Your name, avatar, games and achievements are kept in your Commander Companion player profile. Its Save Profile backup also saves everything here.</p></div>'
  );
}
// ---------- Test Deck (V4 Phase 12) ----------
// Opens the game's Player Setup (Guided Play, this device) with a saved deck already in seat 1, through the same
// cc.return route the game uses to come back from here (src/main.js takeReturn -> go('player-setup', params)).
// No game file changes: params.seats is the game's own seat shape (src/app/seat-setup.js emptySeat), and the deck is
// in the game's deck shape, the same as src/data/deck-builder.js toGameDeck makes when the game lists these decks.
function ccGameDeck(d) {
  const cmd = [d.commander, d.partner].filter(Boolean),
    id = String(d.id),
    lines = cmd
      .map(n => '1 ' + n)
      .concat((d.cards || []).filter(e => e && e.n && e.q > 0 && !cmd.includes(e.n)).map(e => e.q + ' ' + e.n));
  return {
    id: id.startsWith('cc-') ? id.slice(3) : id,
    name: d.name || 'Untitled deck',
    commander1: d.commander || '',
    commander2: d.partner || '',
    companion: d.companion || '',
    deckList: lines.filter(l => !d.companion || l.slice(l.indexOf(' ') + 1) !== d.companion).join('\n')
  };
}
// Why a deck can't be tested yet; '' when it can. Unsaved drafts are not confirmed decks (V4: Confirm & Save first).
function ccTestBlock(d) {
  if (!d) return 'Open a deck first.';
  if (d === S.draft || !S.profile.decks.some(x => x.id === d.id)) return 'Save the deck first, then test it.';
  if (d.format && d.format !== 'commander') return 'Test Deck plays Commander games: this deck is not a Commander deck.';
  if (!d.commander) return 'Choose a commander first, then test the deck.';
  return '';
}
// The seats Player Setup opens with: you with this deck, and the practice bot (idea testbot, 7 Dec) with this deck's
// first practice-game opponent (ui/deck.js realOpponents: a built-in precon by default, or the deck chosen there), so a
// deck can be tested alone. Player Setup's "Played by" switch hands that seat to a person instead. With no opponent
// available (card data not loaded), the second seat is an empty seat for a person, as before.
function ccTestSeats(d) {
  const a = ccProfile().account || {},
    g = ccGameDeck(d),
    names = [].concat(a.preferredPlayerNames || [], a.displayName || [])
      .map(x => String(x || '').trim())
      .filter((x, i, l) => x && l.indexOf(x) === i),
    me = ccName() || names[0] || (S.profile && S.profile.name) || '',
    other = names.find(x => x.toLowerCase() !== me.toLowerCase()) || '',
    seat = name => ({name: name, deckId: '', deckName: '', deckList: '', commander1: '', commander2: '', sourceType: 'custom', matId: 'default', advice: true});
  const s0 = Object.assign(seat(me), {deckId: g.id, deckName: g.name, deckList: g.deckList, commander1: g.commander1, commander2: g.commander2, companion: g.companion, sourceType: 'saved-deck'});
  return [s0, ccBotSeat(d) || seat(other)];
}
function ccBotSeat(d) {
  let o = null;
  try {
    o = (typeof realOpponents === 'function' ? realOpponents(d) : [])[0] || null;
  } catch (e) {
    o = null;
  }
  if (!o || !o.cmds || !o.cmds[0]) return null;
  const cmds = o.cmds.filter(Boolean),
    lines = cmds.map(n => '1 ' + n).concat((o.entries || []).filter(e => e && e.n && e.q > 0 && !cmds.includes(e.n)).map(e => e.q + ' ' + e.n));
  return {name: 'Practice bot', bot: true, deckId: '', deckName: o.name, deckList: lines.join('\n'), commander1: cmds[0], commander2: cmds[1] || '', sourceType: 'precon', matId: 'default', advice: false};
}
function ccTestDeck(d) {
  const why = ccTestBlock(d);
  if (why) return toast(why), false;
  try {
    sessionStorage.setItem(CC.returnKey, JSON.stringify({screen: 'player-setup', params: {mode: 'fully-tracked', play: 'local', seats: ccTestSeats(d)}}));
  } catch (e) {
    return toast('Could not open the game here (storage is blocked).'), false;
  }
  ccOpen(null, true);
  return true;
}
