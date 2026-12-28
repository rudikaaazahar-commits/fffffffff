const regions = [
  { name: "Вінницька", short: "ВН", x: 43, y: 58 },
  { name: "Волинська", short: "ВО", x: 25, y: 20 },
  { name: "Дніпропетровська", short: "ДН", x: 66, y: 63 },
  { name: "Донецька", short: "ДО", x: 82, y: 64 },
  { name: "Житомирська", short: "ЖТ", x: 37, y: 34 },
  { name: "Закарпатська", short: "ЗК", x: 10, y: 52 },
  { name: "Запорізька", short: "ЗП", x: 73, y: 75 },
  { name: "Івано-Франківська", short: "ІФ", x: 17, y: 48 },
  { name: "Київська", short: "КИ", x: 49, y: 40 },
  { name: "Кіровоградська", short: "КР", x: 56, y: 60 },
  { name: "Львівська", short: "ЛВ", x: 20, y: 39 },
  { name: "Миколаївська", short: "МК", x: 57, y: 76 },
  { name: "Одеська", short: "ОД", x: 47, y: 82 },
  { name: "Полтавська", short: "ПЛ", x: 62, y: 50 },
  { name: "Рівненська", short: "РВ", x: 29, y: 27 },
  { name: "Сумська", short: "СУ", x: 65, y: 31 },
  { name: "Тернопільська", short: "ТЕ", x: 28, y: 44 },
  { name: "Харківська", short: "ХР", x: 77, y: 46 },
  { name: "Херсонська", short: "ХС", x: 68, y: 82 },
  { name: "Хмельницька", short: "ХМ", x: 34, y: 49 },
  { name: "Черкаська", short: "ЧК", x: 50, y: 53 },
  { name: "Чернівецька", short: "ЧВ", x: 29, y: 62 },
  { name: "Чернігівська", short: "ЧГ", x: 50, y: 23 },
  { name: "м. Київ", short: "К", x: 48, y: 36 }
];

const demoAlertNames = ["Донецька", "Харківська", "Херсонська"];
const state = {
  activeNames: new Set(demoAlertNames),
  isDemo: true,
  filter: "all"
};

function buildMap() {
  const map = document.getElementById("map");
  map.innerHTML = `
    <div class="map-grid"></div>
    <svg class="ukraine-map" viewBox="0 0 100 100" role="img" aria-label="Схематична карта України">
      <path class="ukraine-outline" d="M13 33 L18 27 L25 23 L31 17 L38 20 L43 13 L50 17 L56 11 L63 15 L69 13 L75 18 L82 16 L87 22 L91 29 L96 34 L91 39 L94 44 L89 48 L90 54 L84 57 L82 64 L78 69 L79 76 L72 82 L68 88 L60 84 L54 89 L49 84 L44 87 L38 82 L32 84 L27 78 L21 76 L18 69 L13 67 L14 61 L9 57 L11 51 L7 47 L10 43 L8 38 Z"/>
      <g class="region-border">
        <path d="M24 23 L26 43 L20 52 L18 69"/>
        <path d="M38 20 L34 39 L37 49 L32 84"/>
        <path d="M50 17 L48 38 L50 53 L49 84"/>
        <path d="M63 15 L61 34 L65 50 L62 84"/>
        <path d="M75 18 L72 39 L78 57 L72 82"/>
        <path d="M26 43 L37 49 L50 53 L65 50 L72 39"/>
        <path d="M18 69 L32 70 L44 87"/>
        <path d="M32 84 L49 84 L60 84 L68 88"/>
        <path d="M50 53 L56 63 L54 89"/>
        <path d="M65 50 L78 57 L82 64"/>
      </g>
    </svg>
  `;

  regions.forEach(region => {
    const marker = document.createElement("button");
    marker.type = "button";
    marker.className = "region-marker";
    marker.dataset.region = region.name;
    marker.style.left = `${region.x}%`;
    marker.style.top = `${region.y}%`;
    marker.innerHTML = `<div class="region-marker-inner">${region.short}</div>`;
    marker.setAttribute("aria-label", `${region.name}: статус тривоги`);
    marker.addEventListener("click", () => {
      marker.blur();
      showRegionDetails(region);
    });
    map.appendChild(marker);
  });
}

function showRegionDetails(region) {
  const alert = state.activeNames.has(region.name);
  const existing = document.getElementById("regionPopup");
  if (existing) existing.remove();

  const popup = document.createElement("div");
  popup.id = "regionPopup";
  popup.className = "region-popup";
  popup.innerHTML = `
    <strong>${region.name}</strong>
    <span>${alert ? "Повітряна тривога" : "Без повітряної тривоги"}</span>
  `;
  popup.style.left = `${region.x}%`;
  popup.style.top = `${region.y}%`;
  document.getElementById("map").appendChild(popup);
  setTimeout(() => popup.classList.add("visible"), 10);
  setTimeout(() => popup.remove(), 3000);
}

function shouldShowRegion(name) {
  const alert = state.activeNames.has(name);
  return state.filter === "all"
    || (state.filter === "alert" && alert)
    || (state.filter === "safe" && !alert);
}

function render() {
  const list = document.getElementById("regionList");
  list.innerHTML = "";

  const filtered = regions.filter(region => shouldShowRegion(region.name));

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
    row.addEventListener("click", () => showRegionDetails(region));
    list.appendChild(row);
  });

  document.querySelectorAll(".region-marker").forEach(marker => {
    const alert = state.activeNames.has(marker.dataset.region);
    marker.classList.toggle("alert", alert);
    marker.classList.toggle("hidden-marker", !shouldShowRegion(marker.dataset.region));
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

buildMap();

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
  const firstMarker = document.querySelector(".region-marker");
  if (firstMarker) firstMarker.scrollIntoView({ block: "nearest" });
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
