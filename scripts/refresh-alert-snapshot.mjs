import { readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createSnapshot, normalizeName } from "./alert-snapshot.mjs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const geoJsonPath = join(root, "data", "ua.geojson");
const snapshotPath = join(root, "data", "alerts.json");
const apiBase = "https://siren.pp.ua/api/v3";
const maxResponseBytes = 4 * 1024 * 1024;

async function fetchJson(url) {
  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error(`Alert source returned HTTP ${response.status}`);

  const body = await response.arrayBuffer();
  if (body.byteLength > maxResponseBytes) {
    throw new Error("Alert source response exceeded the size limit");
  }
  return JSON.parse(new TextDecoder().decode(body));
}

async function readPreviousSnapshot() {
  try {
    return JSON.parse(await readFile(snapshotPath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

const geoJson = JSON.parse(await readFile(geoJsonPath, "utf8"));
const regionNames = new Set(
  geoJson.features.map(feature => normalizeName(feature.properties.name))
);
const [catalog, alerts] = await Promise.all([
  fetchJson(`${apiBase}/regions`),
  fetchJson(`${apiBase}/alerts`)
]);

const snapshot = createSnapshot({
  regionNames,
  states: catalog.states,
  alerts,
  generatedAt: new Date().toISOString()
});

const previous = await readPreviousSnapshot();
if (
  previous?.version === snapshot.version &&
  JSON.stringify(previous.regions) === JSON.stringify(snapshot.regions)
) {
  console.log("Alert statuses are unchanged; no file update is needed.");
  process.exit(0);
}

const temporaryPath = `${snapshotPath}.tmp`;
await writeFile(temporaryPath, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
await rename(temporaryPath, snapshotPath);
console.log(`Wrote live alert snapshot for ${Object.keys(snapshot.regions).length} regions.`);
