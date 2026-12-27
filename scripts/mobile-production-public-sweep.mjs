const debuggingPort = process.env.CDP_PORT ?? "9226";
const baseUrl = process.env.BASE_URL ?? "https://dropzonebd-grdeavdd.manus.space";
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

const checks = [
  { path: "/?qa-mobile-sweep=final", expected: "BUILD THE LOBBY." },
  { path: "/tournaments?qa-mobile-sweep=final", expected: "No verified tournaments yet." },
  { path: "/rankings?qa-mobile-sweep=final", expected: "No accepted ranking evidence yet." },
  { path: "/rules?qa-mobile-sweep=final", expected: "Rules & integrity" },
  { path: "/dashboard?qa-mobile-sweep=final", expected: "Sign in to operate your competition record." },
  { path: "/tournaments/dropzone-open?qa-mobile-sweep=final", expected: "Tournament record not found." },
];

await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send("Network.enable");
await send("Network.setCacheDisabled", { cacheDisabled: true });
const report = [];
for (const [index, check] of checks.entries()) {
  await send("Page.navigate", { url: `${baseUrl}${check.path}&run=${index}` });
  let result;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 900));
    result = await evaluate(`(() => ({ url: location.pathname, body: document.body.innerText, width: window.innerWidth, scrollWidth: document.documentElement.scrollWidth }))()`);
    if (result.body.includes(check.expected)) break;
  }
  report.push({ path: check.path, expected: check.expected, found: result.body.includes(check.expected), viewportWidth: result.width, pageFitsViewport: result.scrollWidth <= result.width + 1 });
}
await send("Emulation.clearDeviceMetricsOverride");
socket.close();
if (report.some((item) => !item.found || !item.pageFitsViewport)) throw new Error(`Production mobile public sweep failed: ${JSON.stringify(report)}`);
console.log(JSON.stringify(report, null, 2));
