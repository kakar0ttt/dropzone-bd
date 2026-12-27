import { writeFile } from "node:fs/promises";

const baseUrl = process.env.QA_BASE_URL || "http://127.0.0.1:3000";
const profiles = [
  { name: "phone", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148" },
  { name: "tablet", ua: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1" },
  { name: "laptop", ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/126.0 Safari/537.36" },
  { name: "desktop", ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36" },
];
const routes = [
  "/", "/tournaments", "/scrims", "/teams", "/players", "/rankings", "/rules", "/how-to-use", "/legacy", "/legacy/recovery",
  "/recruitment", "/seasons", "/seasons/not-a-real-season", "/discover", "/compare", "/tryouts", "/news", "/notifications", "/availability",
  "/account", "/captain", "/operations", "/operations/control", "/operations/advanced", "/integrity", "/owner", "/readiness", "/dashboard",
  "/dashboard/player", "/dashboard/organizer", "/dashboard/tournament", "/dashboard/results", "/tournaments/nonexistent/progression", "/players/999999/analytics", "/teams/5-warriors-fate-49151/analytics",
];
const cycles = 8;
const observations = [];
let checks = 0;
let failures = 0;

for (let cycle = 1; cycle <= cycles; cycle += 1) {
  for (const profile of profiles) {
    for (const path of routes) {
      const startedAt = performance.now();
      try {
        const response = await fetch(`${baseUrl}${path}`, { headers: { "user-agent": profile.ua, "x-qa-profile": profile.name } });
        const html = await response.text();
        const elapsedMs = Number((performance.now() - startedAt).toFixed(1));
        const assertions = [
          { name: "http-success", pass: response.status === 200 },
          { name: "html-shell", pass: /<div id="root"><\/div>|<div id="root">/i.test(html) },
          { name: "document-title", pass: /<title>DropZone BD/i.test(html) },
          { name: "client-entry", pass: /src="\/src\/main\.tsx|assets\/index-/i.test(html) },
        ];
        checks += assertions.length;
        const failed = assertions.filter(assertion => !assertion.pass);
        failures += failed.length;
        if (failed.length) observations.push({ cycle, profile: profile.name, path, status: response.status, elapsedMs, failed: failed.map(item => item.name) });
      } catch (error) {
        checks += 4;
        failures += 4;
        observations.push({ cycle, profile: profile.name, path, error: error instanceof Error ? error.message : String(error) });
      }
    }
  }
}

const summary = { baseUrl, routes: routes.length, profiles: profiles.length, cycles, requests: routes.length * profiles.length * cycles, checks, failures, passed: checks - failures, observations };
await writeFile(new URL("../QA_ROUTE_SWEEP.json", import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify(summary));
if (failures > 0) process.exitCode = 1;
