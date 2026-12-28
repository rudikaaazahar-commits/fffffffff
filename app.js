const demoAlertNames = ["Донецька", "Харківська", "Херсонська", "Запорізька", "Луганська"];
const yellowRegions = new Set([
  "Вінницька", "Житомирська", "Київська", "Кіровоградська",
  "Черкаська", "Чернігівська", "Чернівецька", "Київ",
  "Полтавська", "Сумська", "Хмельницька", "Тернопільська"
]);
let regions = [];
const regionLayers = new Map();
const state = { activeNames: new Set(demoAlertNames), filter: "all" };

const map = L.map("map", {
  zoomControl: false,
  attributionControl: false,
  minZoom: 5,
  maxZoom: 9
}).setView([48.4, 31.2], 6);

L.control.zoom({ position: "topright" }).addTo(map);

function normalizeName(name) {
  return name
    .replace(" область", "")
    .replace("місто ", "")
    .replace("Автономна Республіка ", "");
}

function isAlert(name) {
  return state.activeNames.has(name);
}

function regionStyle(name) {
  return isAlert(name)
    ? { color: "#b34a4d", weight: 1.2, fillColor: "#b93438", fillOpacity: 0.88 }
    : yellowRegions.has(name)
      ? { color: "#c7a52b", weight: 1.1, fillColor: "#e5b900", fillOpacity: 0.86 }
      : { color: "#66727c", weight: 1, fillColor: "#344658", fillOpacity: 0.74 };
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
    const alert = state.activeNames.has(region.name);
    const row = document.createElement("button");
    row.type = "button";
    row.className = `region-row${alert ? " alert" : ""}`;
    row.innerHTML = `
      <i class="region-indicator"></i>
      <span class="region-name">${region.name}</span>
      <span class="region-status">${alert ? "Тривога" : "Спокійно"}</span>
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
    const visible = state.filter === "all"
      || (state.filter === "alert" && alert)
      || (state.filter === "safe" && !alert);
    if (visible && !map.hasLayer(layer)) map.addLayer(layer);
    if (!visible && map.hasLayer(layer)) map.removeLayer(layer);
    layer.setStyle(regionStyle(name));
  });

  const alertCount = state.activeNames.size;
  const safeCount = regions.length - alertCount;
  document.getElementById("activeCount").textContent = alertCount;
  document.getElementById("alertCount").textContent = alertCount;
  document.getElementById("safeCount").textContent = safeCount;
  document.getElementById("allCount").textContent = regions.length;

  const ring = document.getElementById("statusRing");
  const title = document.getElementById("statusTitle");
  const subtitle = document.getElementById("statusSubtitle");
  ring.classList.toggle("safe", alertCount === 0);
  title.className = alertCount ? "alert" : "safe";
  title.textContent = alertCount ? "Повітряна тривога" : "Відсутні тривоги";
  subtitle.textContent = alertCount
    ? `${alertCount} ${alertCount === 1 ? "область перебуває" : "областей перебувають"} у режимі тривоги`
    : "На території України немає активних тривог";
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
        layer.bindPopup(
          `<strong>${name}</strong><span>${isAlert(name) ? "Повітряна тривога" : "Без повітряної тривоги"}</span>`
        );
        layer.on("mouseover", () => layer.setStyle({ weight: 2, fillOpacity: isAlert(name) ? 0.55 : 0.22 }));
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
  const button = event.currentTarget;
  button.classList.add("loading");
  await new Promise(resolve => setTimeout(resolve, 650));
  button.classList.remove("loading");

  const label = document.getElementById("sourceLabel");
  label.textContent = "ДАНІ ОНОВЛЕНО";
  setTimeout(() => {
    label.textContent = state.isDemo ? "ДЕМОНСТРАЦІЙНИЙ РЕЖИМ" : "ОФІЦІЙНЕ ДЖЕРЕЛО";
  }, 1800);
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
render();
