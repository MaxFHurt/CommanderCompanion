// Redraw in place (owner, 26 Dec: "Any time I click a deck building item to modify the build it reloads the page. We need to fix
// that so it doesn't reload and move the screen"). A tap used to throw the whole window or page away and write it again, so the
// window went back to its top, the pictures loaded again and the pressed button lost its focus. Now the new markup is compared
// with what is on screen and only the differences are changed; what was tapped stays under the finger.

const RD = {tap: null};
// "Show more" buttons: what they open belongs above or below them, so the top of the screen is held instead of the button
const RD_GROW = new Set(['flow-all', 'cs-more', 'gen-tmore', 'path-more', 'plan-more', 'plan-all']);
for (const ty of ['click', 'change'])
  document.addEventListener(
    ty,
    ev => {
      const el = ev.target && ev.target.closest && ev.target.closest('button, select, input, summary, label, [data-act]');
      RD.tap = el && !RD_GROW.has(el.dataset.act) ? el : null;
    },
    true
  );

// what an element is, kept from one redraw to the next: its id, else the action and card it stands for
function rdKey(el) {
  if (el.nodeType !== 1) return '';
  if (el.id) return '#' + el.id;
  const d = el.dataset;
  if (d.act) return [el.tagName, d.act, d.v || '', d.n || ''].join('|');
  return '';
}
// the rows of a list have no name of their own: the first card named inside
function rdRowKey(el) {
  const k = rdKey(el);
  if (k || el.nodeType !== 1) return k;
  const c = el.querySelector('[data-n]');
  return c ? el.tagName + '~' + c.dataset.n : '';
}
// a box being typed in, or a list being chosen from, keeps what the player has there (bg: the redraw is not from a tap or a key)
const rdBusy = (el, bg) => el === document.activeElement && (bg || (textBox(el) && !!el.closest('#main')));
function rdAttrs(o, n, bg) {
  for (const a of [...o.attributes])
    if (!n.hasAttribute(a.name)) {
      if (a.name === 'style' && (o.id === 'uppages' || o.classList.contains('work'))) continue; // heights set by fitWork and pageFit
      if (a.name === 'open' && o.tagName === 'DETAILS') continue;
      o.removeAttribute(a.name);
    }
  for (const a of n.attributes) {
    if (a.name === 'open' && o.tagName === 'DETAILS') continue;
    if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
  }
  if (o.tagName === 'DETAILS') {
    // a section the player opened or closed stays so until the page itself asks for something else
    const want = n.hasAttribute('open');
    if (o.rdOpen !== want) o.open = want;
    o.rdOpen = want;
  } else if (o.tagName === 'INPUT') {
    if (o.type === 'checkbox' || o.type === 'radio') o.checked = n.hasAttribute('checked');
    else if (o.type !== 'file' && !rdBusy(o, bg)) {
      const v = n.getAttribute('value') || (o.type === 'range' ? n.value : '');
      if (o.value !== v) o.value = v;
    }
  }
}
function rdNode(o, n, bg) {
  if (o.nodeType !== 1) {
    if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
    return;
  }
  // the open list of cards under a search box: not closed under the finger by a redraw from background work
  if (bg && o.classList.contains('dd') && o.contains(document.activeElement)) return;
  rdAttrs(o, n, bg);
  if (o.tagName === 'TEXTAREA') {
    if (o.defaultValue !== n.defaultValue) o.defaultValue = n.defaultValue;
    if (!rdBusy(o, bg) && o.value !== n.defaultValue) o.value = n.defaultValue;
    return;
  }
  rdKids(o, n, bg);
  if (o.tagName === 'SELECT' && !rdBusy(o, bg) && o.selectedIndex !== n.selectedIndex) o.selectedIndex = n.selectedIndex;
}
function rdKids(o, n, bg) {
  const O = [...o.childNodes],
    N = [...n.childNodes];
  if (!O.length && !N.length) return;
  const key = O.length > 8 || N.length > 8 ? rdRowKey : rdKey,
    ok = O.map(key),
    nk = N.map(key),
    want = new Set(nk),
    by = new Map(),
    used = new Set(),
    pair = new Array(N.length);
  O.forEach((x, i) => ok[i] && (by.get(ok[i]) || by.set(ok[i], []).get(ok[i])).push(x));
  // the same thing as before first …
  N.forEach((x, i) => {
    const q = nk[i] && by.get(nk[i]);
    if (!q || !q.length || q[0].nodeName !== x.nodeName) return;
    used.add((pair[i] = q.shift()));
  });
  // … then the next one of the same kind that nothing else on the new page stands for
  let at = 0;
  N.forEach((x, i) => {
    if (pair[i]) {
      const j = O.indexOf(pair[i], at);
      if (j >= 0) at = j + 1;
      return;
    }
    for (let j = at; j < O.length; j++) {
      if (used.has(O[j])) {
        if (ok[j] && nk.indexOf(ok[j], i) >= 0) break; // never past something that comes later on the new page
        continue;
      }
      if (O[j].nodeName !== x.nodeName || (ok[j] && want.has(ok[j])) || (ok[j][0] === '#' || nk[i][0] === '#')) continue;
      used.add((pair[i] = O[j]));
      at = j + 1;
      return;
    }
  });
  O.forEach(x => used.has(x) || x.remove());
  let cur = o.firstChild;
  N.forEach((x, i) => {
    const p = pair[i];
    if (p) {
      if (p === cur) cur = cur.nextSibling;
      else o.insertBefore(p, cur);
      rdNode(p, x, bg);
    } else {
      rdStamp(x);
      o.insertBefore(x, cur);
    }
  });
}
function rdStamp(root) {
  if (root.nodeType !== 1) return;
  if (root.tagName === 'DETAILS') root.rdOpen = root.open;
  root.querySelectorAll('details').forEach(x => (x.rdOpen = x.open));
}
// Change el's content to html, touching only what differs
function patchHtml(el, html) {
  const t = document.createElement('div');
  t.innerHTML = html;
  rdKids(el, t, !window.event);
}

// ----- What the player is looking at stays where it is -----
const rdSeen = (r, box) => r.height > 0 && r.bottom > box.top + 1 && r.top < box.bottom - 1;
function rdBox(sc) {
  if (sc === document.scrollingElement) return {top: 0, bottom: innerHeight};
  const r = sc.getBoundingClientRect();
  return {top: Math.max(0, r.top), bottom: Math.min(innerHeight, r.bottom)};
}
function rdHold(root) {
  const doc = document.scrollingElement,
    bg = !window.event,
    L = [];
  const add = sc => {
    const box = rdBox(sc),
      hold = [];
    if (box.bottom <= box.top) return;
    const tap = RD.tap && RD.tap.isConnected && (sc === doc ? root : sc).contains(RD.tap) ? RD.tap : null,
      r = tap && tap.getBoundingClientRect();
    if (!sc.scrollTop && (bg || !tap)) return; // at the top already: it stays at the top
    // the top of what is on screen, from the outside in
    for (let el = sc === doc ? root : sc; el; ) {
      const kid = [...el.children].find(x => {
        const k = x.getBoundingClientRect();
        return rdSeen(k, box) && !/sticky|fixed/.test(getComputedStyle(x).position);
      });
      if (!kid) break;
      hold.unshift([kid, kid.getBoundingClientRect().top]);
      if (hold.length > 14) break;
      el = kid;
    }
    if (r && rdSeen(r, box)) hold.unshift([tap, r.top]); // what was tapped comes first
    L.push([sc, hold]);
  };
  root.querySelectorAll('.panel, .scroll, .mscroll, .mbody').forEach(x => (x.scrollTop || (RD.tap && x.contains(RD.tap))) && x.scrollHeight > x.clientHeight && /auto|scroll/.test(getComputedStyle(x).overflowY) && add(x));
  if (root.id === 'main') add(doc);
  return () =>
    L.forEach(([sc, hold]) => {
      const h = (sc === doc || sc.isConnected) && hold.find(([x]) => x.isConnected && x.getClientRects().length);
      if (!h) return;
      const by = h[0].getBoundingClientRect().top - h[1];
      if (Math.abs(by) >= 1) sc.scrollTop += by;
      // scrolled to the end of a window that got shorter: no room left to hold it, so the end keeps that much space
      const off = h[0].getBoundingClientRect().top - h[1];
      if (sc !== doc && RD.tap && off >= 1 && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1) {
        sc.style.paddingBottom = (parseFloat(getComputedStyle(sc).paddingBottom) || 0) + off + 'px';
        sc.scrollTop += off;
      }
    });
}

// ----- The pop-up window -----
// the same window drawn again (its name and heading, whatever numbers they show)
const rdName = p => (p ? [p.getAttribute('aria-label'), (p.querySelector('h2') || {textContent: ''}).textContent].join('|').replace(/[\d.,]+/g, '') : '');
// A window shorter than the screen sits in the middle, so a line more or less inside moved all of it: its top stays put instead,
// as long as the window still fits
function rdPin(m, top) {
  const p = m.firstElementChild,
    r = p && p.getBoundingClientRect();
  if (!r || Math.abs(r.top - top) < 1) return;
  const cs = getComputedStyle(m),
    a = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.borderTopWidth) || 0),
    z = innerHeight - (parseFloat(cs.paddingBottom) || 0) - (parseFloat(cs.borderBottomWidth) || 0);
  p.style.alignSelf = 'start';
  p.style.marginTop = Math.max(0, Math.min(top, z - r.height) - a) + 'px';
}
function rdUnpin() {
  const p = $('#modal') && $('#modal').firstElementChild;
  if (p) p.style.alignSelf = p.style.marginTop = '';
}
addEventListener('resize', rdUnpin);
// The on-screen keyboard covers the page instead of making it shorter, so a window kept its full height and its lower part sat
// under the keys. The window gets only what is left above them: see-through borders on the dimmed backdrop take up the rest.
let kbWas = '';
function fitKeyboard() {
  const m = $('#modal'),
    v = window.visualViewport;
  if (!m || !v) return;
  const up = Math.abs(v.scale - 1) < 0.05 && innerHeight - v.height > 120, // less is Safari's own toolbar; zoomed in is the player's doing
    top = up ? Math.max(0, Math.round(v.offsetTop)) : 0,
    low = up ? Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) : 0,
    now = up ? top + '|' + low : '';
  if (now === kbWas) return;
  kbWas = now;
  m.style.borderStyle = up ? 'solid' : '';
  m.style.borderColor = up ? 'transparent' : '';
  m.style.borderWidth = up ? top + 'px 0 ' + low + 'px' : '';
  rdUnpin();
  document.querySelectorAll('#modal .ddl').forEach(x => showResults(x));
}
if (window.visualViewport) for (const ty of ['resize', 'scroll']) visualViewport.addEventListener(ty, fitKeyboard);
// Search results opened inside a window: the window grows downwards from where it is, and when they still do not fit, the search
// box moves to the top so the results get all the room there is
function showResults(box, top) {
  const m = $('#modal'),
    p = box.closest('#modal > .panel');
  if (!p || box.hidden) return;
  if (typeof top === 'number') rdPin(m, top);
  const sc = box.closest('.mbody') || p,
    s = sc.getBoundingClientRect();
  if (box.getBoundingClientRect().bottom > s.bottom) sc.scrollTop += box.closest('.dd').getBoundingClientRect().top - s.top - 6;
}
function setModal(html) {
  const m = $('#modal'),
    p = m.firstElementChild;
  if (!m.hidden && p) {
    const t = document.createElement('div');
    t.innerHTML = html;
    if (rdName(p) === rdName(t.firstElementChild)) {
      framePanel(p); // both with their scrolling body (ui/events.js), so like is compared with like
      framePanel(t.firstElementChild);
      const back = rdHold(m),
        top = p.getBoundingClientRect().top;
      rdKids(m, t, !window.event);
      rdPin(m, top);
      back();
      return;
    }
  }
  m.innerHTML = html;
  rdStamp(m);
}
