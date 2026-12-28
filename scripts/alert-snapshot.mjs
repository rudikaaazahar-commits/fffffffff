export function normalizeName(name) {
  return name
    .replace(/ область$/, "")
    .replace(/^(місто|м\.?)\s*/, "")
    .replace(/^Автономна Республіка\s*/, "");
}

export function collectRegionOwners(nodes, regionNames, parentName = null, result = new Map()) {
  for (const node of nodes) {
    const ownerName = node.regionType === "State"
      ? normalizeName(node.regionName || "")
      : parentName;

    if (ownerName && regionNames.has(ownerName) && node.regionId != null) {
      result.set(String(node.regionId), ownerName);
    }

    if (Array.isArray(node.regionChildIds)) {
      collectRegionOwners(node.regionChildIds, regionNames, ownerName, result);
    }
  }
  return result;
}

function getAirAlertLevel(alert) {
  if (alert.type !== "AIR") return null;
  const levels = Array.isArray(alert.activeAlertLevels) ? alert.activeAlertLevels : [];
  if (!levels.length || levels.some(level => level.alertLevel !== "Yellow")) return "red";
  return "yellow";
}

export function createSnapshot({ regionNames, states, alerts, generatedAt }) {
  if (!Array.isArray(states) || !Array.isArray(alerts)) {
    throw new Error("Alert API returned an invalid response");
  }

  const owners = collectRegionOwners(states, regionNames);
  if (!owners.size) throw new Error("Could not match API regions to map regions");

  const statuses = Object.fromEntries(
    [...new Set(owners.values())].sort().map(name => [name, "clear"])
  );

  for (const record of alerts) {
    if (!record || !Array.isArray(record.activeAlerts)) {
      throw new Error("Alert API returned an unreadable region record");
    }

    const ownerName = owners.get(String(record.regionId));
    if (!ownerName) continue;

    for (const alert of record.activeAlerts) {
      const level = getAirAlertLevel(alert);
      if (!level) continue;
      if (level === "red" || statuses[ownerName] !== "red") {
        statuses[ownerName] = level;
      }
    }
  }

  if (!Object.hasOwn(statuses, "Севастополь") && Object.hasOwn(statuses, "Крим")) {
    statuses.Севастополь = statuses.Крим;
  }

  return {
    version: 1,
    generatedAt,
    regions: statuses
  };
}
