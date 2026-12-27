import { writeFile } from "node:fs/promises";

const debuggingPort = process.env.CDP_PORT ?? "9224";
const targetUrl = process.env.CAROUSEL_URL ?? "http://127.0.0.1:3000/";
const browserTargets = await fetch(`http://127.0.0.1:${debuggingPort}/json/list`).then((response) => response.json());
const pageTarget = browserTargets.find((target) => target.type === "page");

if (!pageTarget?.webSocketDebuggerUrl) {
  throw new Error("No debuggable Chromium page target was found.");
}

const socket = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

let requestId = 0;
const pending = new Map();
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  const resolver = pending.get(message.id);
  if (resolver) {
    pending.delete(message.id);
    resolver(message);
  }
});

function send(method, params = {}) {
  const id = ++requestId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    pending.set(id, (message) => {
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    });
  });
}

async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}

await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url: targetUrl });
await new Promise((resolve) => setTimeout(resolve, 2200));

const report = await evaluate(`(async () => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const browser = document.querySelector('.intro-browser');
  const counter = () => document.querySelector('.intro-browser-bar span:last-child')?.textContent?.trim();
  const getNext = () => document.querySelector('button[aria-label="Next feature"]');
  const getPrevious = () => document.querySelector('button[aria-label="Previous feature"]');
  const getDots = () => [...document.querySelectorAll('.intro-pagination button')];
  if (!browser || !getNext() || !getPrevious() || getDots().length !== 3) throw new Error('Carousel controls are missing.');

  const initial = counter();
  getNext().click();
  await wait(220);
  const afterNext = counter();
  getPrevious().click();
  await wait(220);
  const afterPrevious = counter();
  getDots()[2].click();
  await wait(220);
  const afterPagination = counter();
  browser.focus();
  browser.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  await wait(220);
  const afterKeyboard = counter();
  const allControls = [getPrevious(), getNext(), ...getDots()].map((control) => {
    const rect = control.getBoundingClientRect();
    return { label: control.getAttribute('aria-label'), width: Math.round(rect.width), height: Math.round(rect.height) };
  });
  const browserRect = browser.getBoundingClientRect();
  return {
    viewport: { width: window.innerWidth, height: window.innerHeight },
    sequence: { initial, afterNext, afterPrevious, afterPagination, afterKeyboard },
    controls: allControls,
    browserFitsViewport: browserRect.left >= 0 && browserRect.right <= window.innerWidth,
    passes: initial === '01 / 03' && afterNext === '02 / 03' && afterPrevious === '01 / 03' && afterPagination === '03 / 03' && afterKeyboard === '02 / 03'
  };
})()`);

const screenshot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
await writeFile("/home/ubuntu/dropzone-bd/mobile-carousel-interaction-check.png", Buffer.from(screenshot.data, "base64"));
await send("Emulation.clearDeviceMetricsOverride");
socket.close();

if (!report.passes || !report.browserFitsViewport) {
  throw new Error(`Mobile carousel check failed: ${JSON.stringify(report)}`);
}

console.log(JSON.stringify(report, null, 2));
