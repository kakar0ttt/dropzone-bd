import { writeFile } from "node:fs/promises";

const debuggingPort = process.env.CDP_PORT ?? "9224";
const targetUrl = process.env.RANKINGS_URL ?? "http://127.0.0.1:3000/rankings";
const targets = await fetch(`http://127.0.0.1:${debuggingPort}/json/list`).then((response) => response.json());
const page = targets.find((target) => target.type === "page");
if (!page?.webSocketDebuggerUrl) throw new Error("No debuggable Chromium page target was found.");

const socket = new WebSocket(page.webSocketDebuggerUrl);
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
  return new Promise((resolve, reject) => pending.set(id, (message) => message.error ? reject(new Error(message.error.message)) : resolve(message.result)));
}
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result.value;
}

await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url: targetUrl });
await new Promise((resolve) => setTimeout(resolve, 4500));
const report = await evaluate(`(() => {
  const rail = document.querySelector('.category-row');
  const last = rail?.lastElementChild;
  if (!rail || !last) throw new Error('Ranking category rail is missing at ' + location.href + '; body=' + document.body.innerText.slice(0, 240));
  const before = rail.scrollLeft;
  last.scrollIntoView({ inline: 'end', block: 'nearest' });
  const after = rail.scrollLeft;
  const railRect = rail.getBoundingClientRect();
  const lastRect = last.getBoundingClientRect();
  return {
    viewport: { width: window.innerWidth, height: window.innerHeight },
    labels: [...rail.children].map((item) => item.textContent?.trim()),
    before,
    after,
    overflow: rail.scrollWidth > rail.clientWidth,
    finalCategoryVisible: lastRect.right <= railRect.right + 1 && lastRect.left >= railRect.left - 1,
  };
})()`);
const screenshot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
await writeFile("/home/ubuntu/dropzone-bd/mobile-rankings-rail-check.png", Buffer.from(screenshot.data, "base64"));
await send("Emulation.clearDeviceMetricsOverride");
socket.close();
if (!report.overflow || !report.finalCategoryVisible || report.after <= report.before) throw new Error(`Mobile rankings rail check failed: ${JSON.stringify(report)}`);
console.log(JSON.stringify(report, null, 2));
