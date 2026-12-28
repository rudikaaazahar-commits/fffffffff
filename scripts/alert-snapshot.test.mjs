import test from "node:test";
import assert from "node:assert/strict";
import { createSnapshot, normalizeName } from "./alert-snapshot.mjs";

const regionNames = new Set(["Крим", "Севастополь", "Харківська", "Київ"]);
const states = [
  {
    regionType: "State",
    regionName: "Автономна Республіка Крим",
    regionId: 1,
    regionChildIds: [
      { regionType: "District", regionName: "Тестовий район", regionId: 11, regionChildIds: [] }
    ]
  },
  {
    regionType: "State",
    regionName: "Харківська область",
    regionId: 2,
    regionChildIds: [
      { regionType: "District", regionName: "Тестовий район", regionId: 22, regionChildIds: [] }
    ]
  },
  { regionType: "State", regionName: "м. Київ", regionId: 3, regionChildIds: [] }
];

test("normalizes map and alert source region names", () => {
  assert.equal(normalizeName("Автономна Республіка Крим"), "Крим");
  assert.equal(normalizeName("м. Київ"), "Київ");
  assert.equal(normalizeName("Харківська область"), "Харківська");
});

test("applies district alerts to the correct oblast and keeps the strongest level", () => {
  const snapshot = createSnapshot({
    regionNames,
    states,
    generatedAt: "2026-12-28T12:00:00.000Z",
    alerts: [
      {
        regionId: 11,
        activeAlerts: [{ type: "AIR", activeAlertLevels: [{ alertLevel: "Yellow" }] }]
      },
      {
        regionId: 22,
        activeAlerts: [{ type: "AIR", activeAlertLevels: [{ alertLevel: "Yellow" }] }]
      },
      {
        regionId: 2,
        activeAlerts: [{ type: "AIR", activeAlertLevels: [{ alertLevel: "Red" }] }]
      },
      {
        regionId: 3,
        activeAlerts: [{ type: "ARTILLERY", activeAlertLevels: [{ alertLevel: "Red" }] }]
      }
    ]
  });

  assert.deepEqual(snapshot.regions, {
    "Київ": "clear",
    "Крим": "yellow",
    "Севастополь": "yellow",
    "Харківська": "red"
  });
});

test("treats a successful empty alert feed as all clear for mapped regions", () => {
  const snapshot = createSnapshot({
    regionNames,
    states,
    generatedAt: "2026-12-28T12:00:00.000Z",
    alerts: []
  });

  assert.deepEqual(snapshot.regions, {
    "Київ": "clear",
    "Крим": "clear",
    "Севастополь": "clear",
    "Харківська": "clear"
  });
});
