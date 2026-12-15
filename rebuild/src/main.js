// App entry point: load saved data, register screens, show the landing screen.

import { VERSION } from './version.js';
import { registerScreen, go } from './app/router.js';
import { initDeckStore } from './data/deck-store.js';
import { initProfileStore, loadProfile, saveAccountProfile } from './data/profile.js';
import { initPlaymats } from './data/playmats.js';
import { applyPalette } from './app/theme.js';
import { startUpdateChecks, shouldResumeAfterUpdate } from './app/update-check.js';
import { startProfileSync } from './app/online-profile.js';
import { needsWelcome, setWelcomeDone, startAuth } from './app/account.js';
import { linkThisDevice } from './ui/backup-section.js';
import { keepStorage } from './app/save-safety.js';
import { readAuthReturn, handleAuthReturn } from './ui/account-ui.js';
import { welcomeScreen } from './ui/screens/welcome.js';
import { watchCardImages } from './ui/card-view.js';
import { watchPlates } from './ui/plate.js';
import { landingScreen } from './ui/screens/landing.js';
import { modeSelectScreen } from './ui/screens/mode-select.js';
import { trackerSetupScreen } from './ui/screens/tracker-setup.js';
import { trackerScreen } from './ui/screens/tracker.js';
import { trackerJoinScreen } from './ui/screens/tracker-join.js';
import { profileScreen } from './ui/screens/profile.js';
import { playerSetupScreen } from './ui/screens/player-setup.js';
import { gameScreen } from './ui/screens/game.js';
import { lobbyScreen } from './ui/screens/lobby.js';
import { joinScreen } from './ui/screens/join.js';
import { onlineScreen } from './ui/screens/online.js';
import { takeReturn, builderPlayerName } from './data/deck-builder.js';
import { codeFromText, goToJoin } from './ui/share-code.js';

registerScreen('landing', landingScreen);
registerScreen('mode-select', modeSelectScreen);
registerScreen('tracker-setup', trackerSetupScreen);
registerScreen('tracker', trackerScreen);
registerScreen('tracker-join', trackerJoinScreen);
registerScreen('profile', profileScreen);
registerScreen('player-setup', playerSetupScreen);
registerScreen('game', gameScreen);
registerScreen('lobby', lobbyScreen);
registerScreen('join', joinScreen);
registerScreen('online', onlineScreen);
registerScreen('welcome', welcomeScreen);

async function start() {
  // Card images that fail to load fall back to the text version everywhere (screens and popups).
  watchCardImages(document);
  watchPlates();   // menu and dialog titles fit their header plate
  const authReturn = readAuthReturn();   // a tapped sign-in link: the tokens leave the address at once
  // Saved data loads in parallel; a failure in one store must not block the app.
  await Promise.allSettled([initDeckStore(), initProfileStore(), initPlaymats()]);
  applyPalette();
  // Landscape lock only during a game or the Table Tracker (owner, 14 Dec: the home screen works upright), where the browser
  // allows a lock (an installed app); the router marks the screen on <html data-screen>.
  const orient = () => {
    const n = document.documentElement.dataset.screen;
    try {
      if (n === 'game' || n === 'tracker') screen.orientation?.lock?.('landscape')?.catch?.(() => {});
      else screen.orientation?.unlock?.();
    } catch { /* not supported */ }
  };
  new MutationObserver(orient).observe(document.documentElement, { attributes: true, attributeFilter: ['data-screen'] });
  // One player name. Before the merge the Deck Builder kept its own; adopt it once if this side has none.
  const builderName = builderPlayerName();
  if (builderName && !loadProfile().account?.displayName) await saveAccountProfile({ displayName: builderName }).catch(() => {});
  const back = takeReturn();   // coming back from the Deck Builder: reopen the screen that opened it
  // Opened from a join link or a scanned QR code: straight to that join screen, then drop the code from the address.
  const invite = codeFromText(location.href);
  if (invite) { const url = new URL(location.href); for (const k of ['join', 'room', 'table', 'link']) url.searchParams.delete(k); history.replaceState(null, '', url); }
  if (shouldResumeAfterUpdate()) go('game', { resume: true });
  else if (invite?.kind === 'save') { setWelcomeDone(); go('landing'); linkThisDevice(invite.code); }   // a Link another device QR scanned with the camera
  else if (invite) { go('landing'); goToJoin(invite, go); }
  else if (!back || !go(back.screen, back.params)) go(needsWelcome() && !authReturn ? 'welcome' : 'landing');   // first launch: keep your save safe (sign in, or keep it on this device)
  window.__ccReady = true;
  window.__ccVersion = VERSION;
  document.getElementById('bootError').hidden = true;
  registerServiceWorker();
  startUpdateChecks();
  startAuth();
  startProfileSync();
  keepStorage();   // ask the browser not to clear this app's saves (owner, 13 Dec)
  handleAuthReturn(authReturn);
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  navigator.serviceWorker.register('sw.js').catch(error => console.warn('Service worker not registered', error));
}

start();

// Installed on an iPad home screen, the page can be reported shorter than the display. Size the
// backdrop from the display itself so the art always reaches the bottom edge.
function sizeBackdrop() {
  const landscape = window.innerWidth >= window.innerHeight;
  const full = landscape ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
  document.documentElement.style.setProperty('--cc-screen-h', `${Math.max(window.innerHeight, navigator.standalone ? full : 0)}px`);
}
sizeBackdrop();
window.addEventListener('resize', sizeBackdrop);
window.addEventListener('orientationchange', () => setTimeout(sizeBackdrop, 300));
