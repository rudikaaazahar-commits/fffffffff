let regions = [];
const regionLayers = new Map();
const regionStatus = new Map();
let apiRegionOwners = new Map();
const state = {
  filter: "all",
  hasFetched: false,
  fetching: false,
  lastUpdated: null
};
const ALERTS_API = "https://siren.pp.ua/api/v3";

const map = L.map("map", {
  zoomControl: false,
  attributionControl: false,
  minZoom: 5,
  maxZoom: 9
}).setView([48.4, 31.2], 6);

L.control.zoom({ position: "topright" }).addTo(map);
L.control.scale({ position: "topleft", imperial: false, maxWidth: 110 }).addTo(map);

function normalizeName(name) {
  return name
    .replace(/ область$/, "")
    .replace(/^(місто|м\.?)\s*/, "")
    .replace(/^Автономна Республіка\s*/, "");
}

function isAlert(name) {
  return regionStatus.get(name) === "red" || regionStatus.get(name) === "yellow";
}

function isRedAlert(name) {
  return regionStatus.get(name) === "red";
}

function isKnown(name) {
  return regionStatus.has(name);
}

function regionStyle(name) {
  const status = regionStatus.get(name);
  if (status === "red") {
    return { color: "#b34a4d", weight: 1.2, fillColor: "#b93438", fillOpacity: 0.88 };
  }
  if (status === "yellow") {
    return { color: "#c7a52b", weight: 1.1, fillColor: "#e5b900", fillOpacity: 0.86 };
  }
  return isKnown(name)
    ? { color: "#66727c", weight: 1, fillColor: "#344658", fillOpacity: 0.74 }
    : { color: "#4b535b", weight: 1, fillColor: "#272e35", fillOpacity: 0.62 };
}

function statusText(name) {
  if (!isKnown(name)) return "Немає даних";
  if (regionStatus.get(name) === "red") return "Повітряна тривога";
  if (regionStatus.get(name) === "yellow") return "Підвищена загроза";
  return "Без тривоги";
}

function updateRegionLayer(name) {
  const layer = regionLayers.get(name);
  if (!layer) return;
  layer.setStyle(regionStyle(name));
  layer.setPopupContent(`<strong>${name}</strong><span>${statusText(name)}</span>`);
}

function render() {
  const list = document.getElementById("regionList");
  list.innerHTML = "";

  const filtered = regions.filter(region => {
    const alert = isAlert(region.name);
    return state.filter === "all"
      || (state.filter === "alert" && alert)
      || (state.filter === "safe" && !alert);
  });

  filtered.forEach(region => {
    const alert = isAlert(region.name);
    const known = isKnown(region.name);
    const red = isRedAlert(region.name);
    const row = document.createElement("button");
    row.type = "button";
    row.className = `region-row${red ? " alert" : alert ? " warning" : known ? "" : " unknown"}`;
    row.innerHTML = `
      <i class="region-indicator"></i>
      <span class="region-name">${region.name}</span>
      <span class="region-status">${!known ? "Немає даних" : red ? "Тривога" : alert ? "Увага" : "Спокійно"}</span>
    `;
    row.addEventListener("click", () => {
      const layer = regionLayers.get(region.name);
      if (!layer) return;
      map.fitBounds(layer.getBounds(), { padding: [30, 30], maxZoom: 7 });
      layer.openPopup();
    });
    list.appendChild(row);
  });

  regionLayers.forEach((layer, name) => {
    const alert = isAlert(name);
    const known = isKnown(name);
    const visible = state.filter === "all"
      || (state.filter === "alert" && alert)
      || (state.filter === "safe" && known && !alert);
    if (visible && !map.hasLayer(layer)) map.addLayer(layer);
    if (!visible && map.hasLayer(layer)) map.removeLayer(layer);
    updateRegionLayer(name);
  });

  const alertCount = regions.filter(region => isAlert(region.name)).length;
  const redCount = regions.filter(region => isRedAlert(region.name)).length;
  const yellowCount = alertCount - redCount;
  const safeCount = regions.filter(region => isKnown(region.name) && !isAlert(region.name)).length;
  const unknownCount = regions.length - alertCount - safeCount;
  document.getElementById("activeCount").textContent = state.hasFetched ? alertCount : "—";
  document.getElementById("alertCount").textContent = alertCount;
  document.getElementById("safeCount").textContent = safeCount;
  document.getElementById("allCount").textContent = regions.length;

  const ring = document.getElementById("statusRing");
  const title = document.getElementById("statusTitle");
  const subtitle = document.getElementById("statusSubtitle");
  ring.classList.toggle("safe", state.hasFetched && alertCount === 0 && unknownCount === 0);
  title.className = redCount ? "alert" : yellowCount ? "warning" : unknownCount ? "" : "safe";
  title.textContent = !state.hasFetched
    ? "Очікуємо дані"
    : redCount
      ? "Повітряна тривога"
      : yellowCount
        ? "Підвищена загроза"
        : unknownCount
          ? "Статус невідомий"
          : "Тривог немає";

  if (!state.hasFetched) {
    subtitle.textContent = "Підключення до джерела тривог…";
  } else if (alertCount) {
    const breakdown = [redCount ? `${redCount} червоних` : "", yellowCount ? `${yellowCount} жовтих` : ""]
      .filter(Boolean)
      .join(", ");
    const unknownText = unknownCount ? ` · ${unknownCount} без даних` : "";
    subtitle.textContent = `${breakdown}${unknownText}`;
  } else if (unknownCount) {
    subtitle.textContent = `Не вдалося перевірити ${unknownCount} регіонів`;
  } else {
    subtitle.textContent = "За даними джерела, активних тривог немає";
  }
}

async function fetchJson(url) {
  const response = await fetch(url, { cache: "no-store", credentials: "omit" });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  return response.json();
}

function collectRegionOwners(nodes, parentName = null, result = new Map()) {
  for (const node of nodes) {
    const ownerName = node.regionType === "State"
      ? normalizeName(node.regionName || "")
      : parentName;
    if (ownerName && node.regionId != null && regions.some(region => region.name === ownerName)) {
      result.set(String(node.regionId), ownerName);
    }
    if (Array.isArray(node.regionChildIds)) {
      collectRegionOwners(node.regionChildIds, ownerName, result);
    }
  }
  return result;
}

function alertLevel(alert) {
  if (alert.type !== "AIR") return null;
  const levels = Array.isArray(alert.activeAlertLevels) ? alert.activeAlertLevels : [];
  if (!levels.length) return "red";
  return levels.some(level => level.alertLevel !== "Yellow") ? "red" : "yellow";
}

async function refreshLiveAlerts() {
  if (state.fetching || !regions.length) return;
  state.fetching = true;
  const refreshButton = document.getElementById("refreshButton");
  refreshButton.classList.add("loading");

  try {
    if (!apiRegionOwners.size) {
      const catalog = await fetchJson(`${ALERTS_API}/regions`);
      if (!Array.isArray(catalog.states)) throw new Error("Alert API returned no region catalog");
      apiRegionOwners = collectRegionOwners(catalog.states);
      if (!apiRegionOwners.size) throw new Error("Could not match API regions to map regions");
    }

    const payload = await fetchJson(`${ALERTS_API}/alerts`);
    if (!Array.isArray(payload)) throw new Error("Alert API returned an invalid snapshot");

    const nextStatuses = new Map(
      [...new Set(apiRegionOwners.values())].map(name => [name, "clear"])
    );
    for (const record of payload) {
      if (!record || !Array.isArray(record.activeAlerts)) {
        throw new Error("Alert API returned an unreadable region record");
      }
      const ownerName = apiRegionOwners.get(String(record.regionId));
      if (!ownerName) continue;
      for (const alert of record.activeAlerts) {
        const level = alertLevel(alert);
        if (!level) continue;
        if (level === "red" || nextStatuses.get(ownerName) !== "red") {
          nextStatuses.set(ownerName, level);
        }
      }
    }

    nextStatuses.forEach((value, name) => regionStatus.set(name, value));
    nextStatuses.forEach((_, name) => updateRegionLayer(name));
    state.hasFetched = true;
    state.lastUpdated = new Date();
    const partial = regions.some(region => !isKnown(region.name));
    document.getElementById("sourceLabel").textContent = partial
      ? "ДАНІ ЧАСТКОВІ · SIREN.PP.UA"
      : "LIVE · SIREN.PP.UA";
    document.getElementById("sourceLabel").title =
      `Неофіційне дзеркало даних. Остання перевірка: ${state.lastUpdated.toLocaleTimeString("uk-UA")}. Перевіряйте офіційні сповіщення та сирени.`;
    render();
  } catch (error) {
    console.error("Could not update air alert data:", error);
    document.getElementById("sourceLabel").textContent = state.hasFetched
      ? "НЕМАЄ ЗВ'ЯЗКУ · СТАН МОЖЕ ЗМІНИТИСЯ"
      : "НЕМАЄ ЗВ'ЯЗКУ З ДЖЕРЕЛОМ";
    document.getElementById("sourceLabel").title =
      "Не вдалося оновити дані; перевірте офіційні сповіщення";
    if (!state.hasFetched) {
      document.getElementById("statusTitle").textContent = "Немає зв'язку з даними";
      document.getElementById("statusSubtitle").textContent = "Перевірте офіційні сповіщення";
    } else {
      if (Date.now() - state.lastUpdated.getTime() > 90_000) {
        regionStatus.clear();
      }
      render();
    }
  } finally {
    state.fetching = false;
    refreshButton.classList.remove("loading");
  }
}

fetch("./data/ua.geojson")
  .then(response => {
    if (!response.ok) throw new Error(`GeoJSON HTTP ${response.status}`);
    return response.json();
  })
  .then(collection => {
    regions = collection.features.map(feature => {
      const name = normalizeName(feature.properties.name);
      return { name, feature };
    });

    const geojson = L.geoJSON(collection, {
      filter: feature => true,
      style: feature => regionStyle(normalizeName(feature.properties.name)),
      onEachFeature: (feature, layer) => {
        const name = normalizeName(feature.properties.name);
        regionLayers.set(name, layer);
        if (window.innerWidth <= 760 && !["Київ", "Севастополь", "Автономна Республіка Крим"].includes(name)) {
          layer.bindTooltip(name, {
            permanent: true,
            direction: "center",
            className: "region-label",
            opacity: 1
          });
        }
        layer.bindPopup(`<strong>${name}</strong><span>${statusText(name)}</span>`);
        layer.on("mouseover", () => layer.setStyle({ ...regionStyle(name), weight: 2 }));
        layer.on("mouseout", () => layer.setStyle(regionStyle(name)));
        layer.on("click", () => layer.openPopup());
      }
    }).addTo(map);

    if (window.innerWidth <= 760) {
      map.fitBounds(geojson.getBounds(), {
        paddingTopLeft: [20, 150],
        paddingBottomRight: [20, 120]
      });
    } else {
      map.fitBounds(geojson.getBounds(), { padding: [18, 18] });
    }
    render();
    refreshLiveAlerts();
  })
  .catch(error => {
    console.error(error);
    document.getElementById("statusTitle").textContent = "Не вдалося завантажити карту";
  });

document.querySelectorAll(".filter").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    state.filter = button.dataset.filter;
    render();
  });
});

document.getElementById("refreshButton").addEventListener("click", async event => {
  event.currentTarget.classList.add("loading");
  await refreshLiveAlerts();
});

document.getElementById("locateButton").addEventListener("click", () => {
  if (regionLayers.size) {
    const bounds = L.featureGroup([...regionLayers.values()]).getBounds();
    map.fitBounds(bounds, { padding: [18, 18] });
  }
});

function updateClock() {
  const now = new Date();
  document.getElementById("clockTime").textContent =
    new Intl.DateTimeFormat("uk-UA", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now);
  document.getElementById("clockDate").textContent =
    new Intl.DateTimeFormat("uk-UA", { day: "2-digit", month: "short", year: "numeric" }).format(now);
}

updateClock();
setInterval(updateClock, 1000);
setInterval(refreshLiveAlerts, 30_000);
render();
