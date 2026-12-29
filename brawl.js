const API_BASE_STORAGE_KEY = "brawl-stats-api-base";
const playerForm = document.getElementById("playerForm");
const playerTagInput = document.getElementById("playerTag");
const searchButton = document.getElementById("searchButton");
const apiForm = document.getElementById("apiForm");
const apiBaseInput = document.getElementById("apiBase");
const apiState = document.getElementById("apiState");
const notice = document.getElementById("notice");
const playerPanel = document.getElementById("playerPanel");
const emptyState = document.getElementById("emptyState");
const telegram = window.Telegram?.WebApp;
const telegramApiBase = (window.BRAWL_TELEGRAM_API_URL || "").replace(/\/+$/, "");

if (telegram) {
  telegram.ready();
  telegram.expand();
  document.documentElement.classList.add("telegram-mini-app");
  const telegramUser = telegram.initDataUnsafe?.user;
  if (telegramUser) {
    const telegramName = [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(" ");
    showTelegramSession(telegramName || telegramUser.username || "Користувач Telegram");
    validateTelegramSession();
  }

  telegram.MainButton.setText("Пошук гравця");
  telegram.MainButton.onClick(() => playerForm.requestSubmit());
  telegram.MainButton.hide();
}

async function validateTelegramSession() {
  if (!telegramApiBase) {
    console.warn("Telegram API URL is not set in telegram-config.js.");
    return;
  }

  try {
    const response = await fetch(`${telegramApiBase}/api/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ initData: telegram.initData })
    });
    if (!response.ok) {
      showNotice("Не вдалося підтвердити вхід Telegram. Перевір адресу API та налаштування сервера.", true);
      return;
    }
    document.documentElement.classList.add("telegram-authorized");
  } catch (error) {
    console.error("Telegram authorization request failed:", error);
    showNotice("Не вдалося зв’язатися з API Telegram. Перевір адресу сервера.", true);
  }
}

function showTelegramSession(name) {
  const existing = document.querySelector(".telegram-session");
  if (existing) {
    existing.textContent = `Telegram: ${name}`;
    existing.hidden = false;
    return;
  }

  const badge = document.createElement("span");
  badge.className = "telegram-session";
  badge.textContent = `Telegram: ${name}`;
  document.querySelector(".topbar")?.append(badge);
}

let apiBase = localStorage.getItem(API_BASE_STORAGE_KEY) || "";
apiBaseInput.value = apiBase;
updateApiIndicator();

function updateApiIndicator() {
  const ready = Boolean(apiBase);
  apiState.classList.toggle("ready", ready);
  apiState.querySelector("span").textContent = ready ? "Бекенд підключено" : "API не налаштовано";
}

function showNotice(message, isError = false) {
  notice.classList.toggle("error", isError);
  notice.querySelector("p").textContent = message;
  notice.hidden = false;
}

function formatNumber(value) {
  return Number.isFinite(Number(value)) ? Number(value).toLocaleString("uk-UA") : "—";
}

function normalizePlayerTag(value) {
  const tag = value.trim().replace(/^#/, "").toUpperCase();
  if (!/^[A-Z0-9]{3,15}$/.test(tag)) {
    throw new Error("Перевір тег: введи лише літери й цифри після #.");
  }
  return tag;
}

function playerEndpoint(tag) {
  if (!apiBase) {
    throw new Error("Спочатку додай HTTPS-адресу бекенду в налаштуваннях.");
  }

  const base = new URL(apiBase);
  if (base.protocol !== "https:" && base.hostname !== "localhost") {
    throw new Error("Бекенд має використовувати HTTPS.");
  }

  base.pathname = `${base.pathname.replace(/\/+$/, "")}/players/${encodeURIComponent(`#${tag}`)}`;
  base.search = "";
  base.hash = "";
  return base;
}

function validatePlayer(player) {
  if (!player || typeof player !== "object" || typeof player.name !== "string" || typeof player.tag !== "string") {
    throw new Error("Бекенд повернув відповідь, яку не вдалося прочитати.");
  }
  if (!Array.isArray(player.brawlers)) {
    throw new Error("У відповіді бекенду немає списку бійців.");
  }
}

function renderPlayer(player) {
  document.getElementById("playerName").textContent = player.name;
  document.getElementById("playerTagLabel").textContent = `#${player.tag.replace(/^#/, "")}`;
  document.getElementById("playerAvatar").textContent = player.name.trim().charAt(0).toUpperCase() || "B";
  document.getElementById("playerTrophies").textContent = formatNumber(player.trophies);
  document.getElementById("playerBest").textContent = formatNumber(player.highestTrophies);
  document.getElementById("playerLevel").textContent = formatNumber(player.expLevel);
  document.getElementById("playerXp").textContent = formatNumber(player.expPoints);
  document.getElementById("player3v3").textContent = formatNumber(player["3vs3Victories"]);
  document.getElementById("playerSolo").textContent = formatNumber(player.soloVictories);
  document.getElementById("playerDuo").textContent = formatNumber(player.duoVictories);

  const club = document.getElementById("playerClub");
  if (player.club?.name) {
    club.hidden = false;
    club.querySelector("strong").textContent = player.club.name;
  } else {
    club.hidden = true;
  }

  const brawlers = [...player.brawlers]
    .filter(brawler => brawler && typeof brawler.name === "string")
    .sort((left, right) => (right.trophies || 0) - (left.trophies || 0));
  document.getElementById("brawlerCount").textContent = `${brawlers.length} бійців`;

  const grid = document.getElementById("brawlerGrid");
  grid.replaceChildren();
  brawlers.forEach(brawler => {
    const card = document.createElement("article");
    card.className = "brawler-card";

    const icon = document.createElement("span");
    icon.className = "brawler-icon";
    icon.textContent = Number.isFinite(Number(brawler.id)) ? String(brawler.id) : brawler.name.charAt(0);

    const info = document.createElement("div");
    info.className = "brawler-info";
    const name = document.createElement("strong");
    name.textContent = brawler.name;
    const stats = document.createElement("span");
    stats.innerHTML = `Ранг ${formatNumber(brawler.rank)} <b>·</b> ${formatNumber(brawler.trophies)} 🏆`;
    info.append(name, stats);
    card.append(icon, info);
    grid.append(card);
  });

  playerPanel.hidden = false;
  emptyState.hidden = true;
}

apiForm.addEventListener("submit", event => {
  event.preventDefault();
  const value = apiBaseInput.value.trim().replace(/\/+$/, "");

  if (!value) {
    apiBase = "";
    localStorage.removeItem(API_BASE_STORAGE_KEY);
    updateApiIndicator();
    showNotice("Адресу бекенду видалено. Додай HTTPS URL, щоб завантажити статистику.", true);
    return;
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
      throw new Error("Використовуй HTTPS-адресу бекенду.");
    }
    apiBase = parsed.origin + parsed.pathname.replace(/\/+$/, "");
    localStorage.setItem(API_BASE_STORAGE_KEY, apiBase);
    apiBaseInput.value = apiBase;
    updateApiIndicator();
    showNotice("Бекенд збережено в цьому браузері. Введи тег гравця для пошуку.");
  } catch (error) {
    showNotice(error.message || "Перевір HTTPS-адресу бекенду.", true);
  }
});

playerForm.addEventListener("submit", async event => {
  event.preventDefault();
  searchButton.disabled = true;
  searchButton.querySelector("span").textContent = "Шукаю…";

  try {
    const tag = normalizePlayerTag(playerTagInput.value);
    const response = await fetch(playerEndpoint(tag), {
      headers: { Accept: "application/json" },
      credentials: "omit",
      cache: "no-store"
    });

    if (response.status === 404) throw new Error("Гравця з таким тегом не знайдено.");
    if (!response.ok) throw new Error(`Бекенд відповів помилкою ${response.status}.`);

    const player = await response.json();
    validatePlayer(player);
    renderPlayer(player);
    showNotice(`Статистику ${player.name} завантажено з твого бекенду.`, false);
  } catch (error) {
    showNotice(error.message || "Не вдалося завантажити статистику. Перевір бекенд і його CORS-налаштування.", true);
  } finally {
    searchButton.disabled = false;
    searchButton.querySelector("span").textContent = "Знайти";
  }
});
