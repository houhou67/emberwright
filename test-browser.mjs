// Drives the real page in headless Edge over the DevTools protocol: clicks a unit, walks it, ends the
// turn, and reads the DOM back — the click maths and the turn loop, checked outside the rule module.
// Run: node test-browser.mjs   (needs Edge on 9222 and serve.ts on 8099)

const CDP = 'http://127.0.0.1:9222';
const PAGE = 'http://127.0.0.1:8099/?seed=1&debug=1';

const pages = await (await fetch(`${CDP}/json`)).json();
const page = pages.find((p) => p.type === 'page');
if (!page) throw new Error('no page target on the debugging port');

const ws = new WebSocket(page.webSocketDebuggerUrl);
let nextId = 1;
const pending = new Map();

ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message);
    pending.delete(message.id);
  }
});

await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, (message) => (message.error ? reject(new Error(message.error.message)) : resolve(message.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return result.result?.value;
}

await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url: PAGE });
await wait(1500);

const errors = await evaluate(`(() => {
  const errs = [];
  window.addEventListener('error', (e) => errs.push(String(e.message)));
  return errs.length;
})()`);

const rect = await evaluate(`(() => { const r = document.getElementById('board').getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; })()`);

const tile = (x, y) => ({
  x: rect.left + ((x + 0.5) / 9) * rect.width,
  y: rect.top + ((y + 0.5) / 7) * rect.height,
});

async function click(x, y) {
  const spot = tile(x, y);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: spot.x, y: spot.y, button: 'none' });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: spot.x, y: spot.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: spot.x, y: spot.y, button: 'left', clickCount: 1 });
  await wait(160);
}

async function press(code, key) {
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code, key, windowsVirtualKeyCode: 32 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: 32 });
  await wait(160);
}

const read = () => evaluate(`(() => ({
  round: document.getElementById('round').textContent,
  selected: document.getElementById('card-name').textContent,
  hp: document.getElementById('st-hp').textContent,
  line: document.getElementById('st-alive').textContent,
  rust: document.getElementById('st-foes').textContent,
  queue: [...document.getElementById('queue').children].map((li) => li.textContent).join(''),
  now: [...document.getElementById('queue').children].findIndex((li) => li.className === 'now'),
  banner: document.getElementById('banner').hidden ? null : document.getElementById('banner').textContent.trim(),
}))()`);

const before = await read();
const startSpot = await evaluate(`(() => globalThis.__emberwright.units().find((u) => u.type === 'slinger'))()`);
await click(0, 1); // the slinger sits at 0,1
const afterSelect = await read();
await click(1, 2); // step one tile along the reach
const afterMove = await read();
const movedSpot = await evaluate(`(() => globalThis.__emberwright.units().find((u) => u.type === 'slinger'))()`);
await press('Space', ' ');
await wait(1400); // let the rust take its turn
const afterTurn = await read();

console.log('errors on load:', errors);
console.log('before      :', JSON.stringify(before));
console.log('select unit :', JSON.stringify(afterSelect));
console.log('after move  :', JSON.stringify(afterMove), `${JSON.stringify(startSpot)} -> ${JSON.stringify(movedSpot)}`);
console.log('after Space :', JSON.stringify(afterTurn));

const failures = [];
if (afterSelect.selected !== 'Ember Slinger') failures.push('clicking a unit did not select it');
if (movedSpot.x === startSpot.x && movedSpot.y === startSpot.y) failures.push('clicking a lit tile did not walk the unit');
if (afterMove.rust !== before.rust) failures.push('the rust count changed by a move alone');
if (afterTurn.round === before.round && afterTurn.now === before.now) failures.push('Space did not hand the turn on');
console.log(failures.length === 0 ? '\nOK: the page plays' : `\nFAIL: ${failures.join('; ')}`);
ws.close();
process.exitCode = failures.length === 0 ? 0 : 1;
