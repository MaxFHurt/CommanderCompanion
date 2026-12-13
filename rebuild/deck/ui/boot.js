// ---------- boot ----------
// Engine v2 phase 4: "?engine=old" runs every choice the way 0.9.3 made it (the rules reading, synergy and practice-game changes
// off), so the two engines can be compared side by side. The worker gets the same settings with each job.
// Profile → Upgrade engine keeps the choice on this device (owner, 24 Oct).
const engineMode = () => (/[?&]engine=old(&|$)/.test(location.search) || lsGet('dc.engine') === 'old' ? 'old' : 'new');
if (engineMode() === 'old') Object.assign(UP, ENGINE_OLD);
ornaments();
paintSky();
let rz = 0;
let wasNarrow = isNarrow();
addEventListener('resize', () => {
  clearTimeout(rz);
  rz = setTimeout(paintSky, 250);
  const nw = isNarrow();
  if (nw !== wasNarrow) {
    wasNarrow = nw;
    render();
  } else {
    fitWork();
    fitNav();
  }
});
loadLocal();
ccAdoptName();
if (!S.profile.decks.length) {
  exampleDeck();
  S.profile.example = true;
} else S.deckId = S.profile.decks[0].id;
S.view = 'decks'; // V4 Phase 11 (owner, 6 Dec): the app's home screen replaced the Deck Builder's own home
S.open = false;
restoreSpot();
{
  const bn = $('#build-no');
  // owner, 6-7 Dec: screens show the version (1.0, 1.0.1 ...); window.BUILD stays internal (self-update). The label is the one
  // window.VERSION in index.html, which release.sh writes with src/version.js SHOWN_VERSION (idea versionlabel, tools/versioncheck.sh)
  if (bn) bn.textContent = window.VERSION || '';
}
render();
loadDurable();
loadSavedLibrary();
initBackup();
checkShareLink();
addEventListener('hashchange', checkShareLink);
// the title font arrives after the first paint and widens the bar: check the fit again then
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitNav());
