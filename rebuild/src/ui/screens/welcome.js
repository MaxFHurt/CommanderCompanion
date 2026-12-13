// First launch (owner 13 Nov; reworded 13 Dec: "clearly explained to the player when they start … offered an option to sign
// up … if they decline … their save is local to the device"; then "make it cross save out of the box"). Shown once, before
// the start screen: the save is backed up online by itself; sign in with Google or an email code to use it on other devices
// and get it back if this device is lost; or link to another device that already has it; or Not now (and what that means).

import { html, setHtml, on, $ } from '../dom.js';
import { go } from '../../app/router.js';
import { setWelcomeDone } from '../../app/account.js';
import { signInChoices } from '../account-ui.js';
import { openLinkDevice } from '../backup-section.js';

export const welcomeScreen = {
  mount(root) {
    setHtml(root, html`
      <main class="welcome menu">
        <div class="menu__stack welcome__stack">
          <header class="plate"><h1 class="plate__title">Your save</h1></header>
          <section class="welcome__panel skin-dialog" data-welcome-panel aria-label="Your save"></section>
          <div class="skin-sep" aria-hidden="true"></div>
        </div>
      </main>`);
    const panel = $('[data-welcome-panel]', root);
    const done = () => { setWelcomeDone(); go('landing'); };
    const choices = () => {
      setHtml(panel, html`
        <p class="muted welcome__intro" data-welcome-intro>Your profile, decks and stats save on this device and are backed up online by themselves. Sign in to use them on your other devices and to get them back if you lose this one.</p>
        <div data-welcome-area></div>
        <p class="welcome__more"><button type="button" class="link-btn" data-welcome="link">Already playing on another device? Link to it</button></p>`);
      signInChoices($('[data-welcome-area]', panel), { onDone: done, onCancel: declined, cancelLabel: 'Not now' });
    };
    const declined = () => setHtml(panel, html`
      <p class="muted welcome__intro" data-welcome-local>Your save stays on this device and is backed up online, but only this device can reach that backup. If this device is lost or its data is cleared, the save is gone. You can sign in any time in Settings → Your save.</p>
      <div class="welcome__actions">
        <button type="button" class="btn btn--confirm" data-welcome="local">OK, keep it on this device</button>
        <button type="button" class="btn" data-welcome="back">Back</button>
      </div>`);
    choices();
    return on(root, 'click', '[data-welcome]', (event, b) => {
      const act = b.dataset.welcome;
      if (act === 'local') return done();
      if (act === 'link') { done(); return openLinkDevice(); }
      return choices();
    });
  }
};
