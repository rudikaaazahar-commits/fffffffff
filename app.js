let regions = [];
const regionLayers = new Map();
const regionStatus = new Map();
const state = {
  filter: "all",
  hasFetched: false,
  fetching: false,
  lastUpdated: null,
  directSource: false
};

const TRYVOHA_API = "https://tryvoha.online/api/v1/alerts";

const TRYVOHA_REGION_SLUGS = new Map([
  ["Вінницька", ["vinnycka-oblast", "vinnytska-oblast"]],
  ["Волинська", ["volinska-oblast", "volynska-oblast"]],
  ["Дніпропетровська", ["dnipropetrovska", "dnipropetrovska-oblast"]],
  ["Донецька", ["donecka-oblast", "donetska-oblast"]],
  ["Житомирська", ["zytomyrska-oblast", "zhytomyrska-oblast"]],
  ["Закарпатська", ["zakarpatska-oblast"]],
  ["Запорізька", ["zaporizka-oblast", "m-zaporizzia-ta-zaporizka-teritorialna-gromada"]],
  ["Івано-Франківська", ["ivano-frankivska-oblast"]],
  ["Київська", ["kiivska-oblast", "kyivska-oblast"]],
  ["Кіровоградська", ["kirovogradska-oblast", "kirovohradska-oblast"]],
  ["Луганська", ["luganska-oblast", "luhanska-oblast"]],
  ["Львівська", ["lvivska-oblast"]],
  ["Миколаївська", ["mikolaivska-oblast", "mykolaivska-oblast"]],
  ["Одеська", ["odeska", "odeska-oblast"]],
  ["Полтавська", ["poltavska-oblast"]],
  ["Рівненська", ["rivenska-oblast", "rivnenska-oblast"]],
  ["Сумська", ["sumska-oblast"]],
  ["Тернопільська", ["ternopilska-oblast"]],
  ["Харківська", ["xarkivska-oblast", "kharkivska-oblast"]],
  ["Херсонська", ["xersonska-oblast", "khersonska-oblast"]],
  ["Хмельницька", ["xmelnycka-oblast", "khmelnytska-oblast"]],
  ["Черкаська", ["cherkaska-oblast"]],
  ["Чернівецька", ["chernivetska-oblast"]],
  ["Чернігівська", ["chernigivska-oblast", "chernihivska-oblast"]],
  ["Київ", ["kiev", "kyiv", "m-kiev", "m-kiiv"]],
  ["Крим", ["avtonomna-respublika-krym", "crimea", "krym"]],
  ["Севастополь", ["sevastopol", "m-sevastopol"]]
]);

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

function applyTryvohaPayload(payload) {
  if (!payload || !Array.isArray(payload.alerts)) {
    throw new Error("Tryvoha returned an invalid payload");
  }

  const slugOwners = new Map();
  TRYVOHA_REGION_SLUGS.forEach((slugs, regionName) => {
    slugs.forEach(slug => slugOwners.set(slug, regionName));
  });

  const nextStatuses = new Map(
    regions.map(region => [region.name, "clear"])
  );

  for (const alert of payload.alerts) {
    const ownerName =
      slugOwners.get(alert.slug) ||
      slugOwners.get(alert.oblast_slug);
    if (!ownerName) continue;

    const level = String(alert.level || "").toLowerCase() === "yellow"
      ? "yellow"
      : "red";
    if (level === "red" || nextStatuses.get(ownerName) !== "red") {
      nextStatuses.set(ownerName, level);
    }

    if (ownerName === "Крим" || ownerName === "Севастополь") {
      nextStatuses.set("Крим", level);
      nextStatuses.set("Севастополь", level);
    }
  }

  regionStatus.clear();
  nextStatuses.forEach((value, name) => {
    regionStatus.set(name, value);
    updateRegionLayer(name);
  });

  state.hasFetched = true;
  state.directSource = true;
  state.lastUpdated = payload.updated_at ? new Date(payload.updated_at) : new Date();
}

async function refreshTryvoha() {
  const payload = await fetchJson(TRYVOHA_API);
  applyTryvohaPayload(payload);
  const sourceLabel = document.getElementById("sourceLabel");
  sourceLabel.textContent = "LIVE · ОНОВЛЕННЯ 1 С";
  sourceLabel.title = `Tryvoha: ${payload.updated_at || "дані отримано прямо з джерела"}. Це стороннє джерело, перевіряйте офіційні сповіщення.`;
  render();
}

async function refreshLiveAlerts() {
  if (state.fetching || !regions.length) return;
  state.fetching = true;
  const refreshButton = document.getElementById("refreshButton");
  refreshButton.classList.add("loading");

  try {
    try {
      await refreshTryvoha();
      return;
    } catch (directError) {
      console.warn("Direct Tryvoha poll unavailable; using snapshot fallback:", directError);
    }

    const snapshot = await fetchJson(`./data/alerts.json?t=${Date.now()}`);
    if (
      snapshot.version !== 1 ||
      !snapshot.regions ||
      typeof snapshot.regions !== "object" ||
      Array.isArray(snapshot.regions)
    ) {
      throw new Error("Alert snapshot has an invalid format");
    }

    regionStatus.clear();
    regions.forEach(region => {
      const value = snapshot.regions[region.name];
      if (value === "clear" || value === "yellow" || value === "red") {
        regionStatus.set(region.name, value);
      }
    });

    state.hasFetched = true;
    state.lastUpdated = snapshot.generatedAt ? new Date(snapshot.generatedAt) : null;
    const partial = regions.some(region => !isKnown(region.name));
    const sourceLabel = document.getElementById("sourceLabel");
    sourceLabel.textContent = !state.lastUpdated
      ? "ОЧІКУЄМО ПЕРШОГО ОНОВЛЕННЯ"
      : partial
        ? "ЧАСТИНА РЕГІОНІВ БЕЗ ДАНИХ · ~5 ХВ"
        : "АВТООНОВЛЕННЯ · ~5 ХВ";
    sourceLabel.title = state.lastUpdated
      ? `Останній збережений знімок: ${state.lastUpdated.toLocaleString("uk-UA")}. Джерело — стороннє дзеркало siren.pp.ua.`
      : "Очікується перший запуск GitHub Actions для отримання даних.";
    render();
  } catch (error) {
    console.error("Could not load air alert snapshot:", error);
    document.getElementById("sourceLabel").textContent = state.hasFetched
      ? "НЕ ВДАЛОСЯ ОНОВИТИ СТОРІНКУ"
      : "ОЧІКУЄМО ДАНІ ТРИВОГ";
    document.getElementById("sourceLabel").title =
      "Не вдалося прочитати файл статусів; перевірте офіційні сповіщення.";
    if (!state.hasFetched) {
      document.getElementById("statusTitle").textContent = "Немає зв'язку з даними";
      document.getElementById("statusSubtitle").textContent = "Перевірте офіційні сповіщення";
    } else {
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
setInterval(refreshLiveAlerts, 1000);
render();
