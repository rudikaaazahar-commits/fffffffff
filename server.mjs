import { createServer } from "node:http";
import { validateTelegramInitData } from "./api/auth.mjs";
import { isMinecraftAdmin, isMinecraftCommand, parseMinecraftCommand, runMinecraftAction } from "./api/minecraft-admin.mjs";
import { searchUkrainianMusic } from "./api/music-search.mjs";
import { deriveWebhookSecret } from "./api/telegram-secret.mjs";

const port = Number(process.env.PORT) || 3000;
const botToken = process.env.TELEGRAM_BOT_TOKEN;
const webhookSecret = botToken ? deriveWebhookSecret(botToken) : "";
const webAppUrl = process.env.WEB_APP_URL || "https://rudikaaazahar-commits.github.io/fffffffff/";
const allowedOrigin = new URL(webAppUrl).origin;
const maxBodyBytes = 64 * 1024;

function sendJson(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (Buffer.byteLength(raw) > maxBodyBytes) {
      throw Object.assign(new Error("Request body too large"), { status: 413 });
    }
  }
  try {
    return JSON.parse(raw || "{}");
  } catch {
    throw Object.assign(new Error("Invalid JSON"), { status: 400 });
  }
}

async function sendTelegramMessage(chatId, text, replyMarkup) {
  const result = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {})
    })
  });
  const data = await result.json();
  if (!result.ok || !data.ok) {
    throw new Error(`Telegram sendMessage failed: ${data.description || result.status}`);
  }
}

async function sendTelegramAudio(chatId, track) {
  const result = await fetch(`https://api.telegram.org/bot${botToken}/sendAudio`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      audio: track.previewUrl,
      title: track.title.slice(0, 64),
      performer: track.artist.slice(0, 64)
    })
  });
  const data = await result.json();
  if (!result.ok || !data.ok) {
    throw new Error(`Telegram sendAudio failed: ${data.description || result.status}`);
  }
}

async function handleMinecraftCommand(message) {
  const text = message.text.trim();
  const userId = message.from?.id;

  if (/^\/myid(?:@[A-Za-z0-9_]+)?$/i.test(text)) {
    await sendTelegramMessage(message.chat.id, `Твій Telegram ID: ${userId ?? "невідомий"}`);
    return true;
  }

  if (!isMinecraftCommand(text)) return false;
  if (message.chat.type !== "private") {
    await sendTelegramMessage(message.chat.id, "Команди керування сервером доступні лише в особистому чаті з ботом.");
    return true;
  }
  if (!isMinecraftAdmin(userId, process.env.TELEGRAM_ADMIN_ID)) {
    await sendTelegramMessage(message.chat.id, "Ці команди доступні лише адміністратору сервера.");
    return true;
  }

  const action = parseMinecraftCommand(text);
  if (action === "help" || !action) {
    await sendTelegramMessage(
      message.chat.id,
      "Команди сервера:\n/server create — створити й запустити\n/server start — запустити\n/server stop — зупинити\n/server status — перевірити статус"
    );
    return true;
  }

  const actionLabels = {
    create: "створюю та запускаю",
    start: "запускаю",
    stop: "зупиняю",
    status: "перевіряю статус"
  };
  await sendTelegramMessage(message.chat.id, `Зараз ${actionLabels[action]} Minecraft-сервер…`);

  try {
    const output = await runMinecraftAction(action);
    if (action === "status") {
      await sendTelegramMessage(message.chat.id, output ? "🟢 Сервер працює." : "⚪ Сервер зараз зупинений.");
    } else {
      await sendTelegramMessage(message.chat.id, `Готово: сервер ${action === "stop" ? "зупинено" : "запущено"}.`);
    }
  } catch (error) {
    console.error("Minecraft server command failed:", error.message);
    await sendTelegramMessage(
      message.chat.id,
      "Не вдалося керувати сервером. Перевір SSH-налаштування Render і Docker Compose на VPS."
    );
  }
  return true;
}

async function handleMusicMessage(message) {
  const query = message.text.trim();

  if (query.startsWith("/start") || query.startsWith("/help")) {
    const adminHelp = isMinecraftAdmin(message.from?.id, process.env.TELEGRAM_ADMIN_ID)
      ? "\n\nMinecraft-команди: /server help"
      : "";
    await sendTelegramMessage(
      message.chat.id,
      `Привіт! Надішли назву пісні або виконавця — пошукаю музику в українському каталозі. Наприклад: Океан Ельзи або Обійми.${adminHelp}`
    );
    return;
  }

  if (query.startsWith("/")) {
    await sendTelegramMessage(message.chat.id, "Надішли назву пісні або ім'я виконавця звичайним повідомленням.");
    return;
  }

  if (query.length > 100) {
    await sendTelegramMessage(message.chat.id, "Запит задовгий. Скороти його до 100 символів.");
    return;
  }

  try {
    const tracks = await searchUkrainianMusic(query);
    if (tracks.length === 0) {
      await sendTelegramMessage(message.chat.id, `Не знайшов треків за запитом «${query}». Спробуй іншу назву або виконавця.`);
      return;
    }

    const trackList = tracks.map((track, index) => `${index + 1}. ${track.artist} — ${track.title}`).join("\n");
    const rows = tracks.map((track, index) => [
      { text: `${index + 1} · Apple Music`, url: track.appleMusicUrl },
      { text: `${index + 1} · YouTube Music`, url: track.youtubeMusicUrl },
      { text: `${index + 1} · Spotify`, url: track.spotifyUrl }
    ]);
    await sendTelegramMessage(
      message.chat.id,
      `Знайшов у каталозі України за запитом «${query}»:\n${trackList}\n\nНижче надішлю короткі прев’ю, якщо вони доступні. Кнопки відкривають повні треки в музичних сервісах:`,
      { inline_keyboard: rows }
    );

    for (const track of tracks) {
      if (!track.previewUrl) continue;
      try {
        await sendTelegramAudio(message.chat.id, track);
      } catch (error) {
        console.error("Music preview delivery failed:", error.message);
        await sendTelegramMessage(
          message.chat.id,
          `Не вдалося надіслати прев’ю «${track.title}». Скористайся кнопкою музичного сервісу.`
        );
      }
    }
  } catch (error) {
    console.error("Music search failed:", error.message);
    await sendTelegramMessage(message.chat.id, "Пошук музики тимчасово недоступний. Спробуй ще раз трохи пізніше.");
  }
}

async function registerWebhook() {
  const serviceUrl = process.env.RENDER_EXTERNAL_URL;
  if (!botToken || !serviceUrl) {
    console.error("Webhook not registered: configure TELEGRAM_BOT_TOKEN and Render URL.");
    return;
  }

  const result = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: `${serviceUrl}/api/telegram`,
      secret_token: webhookSecret
    })
  });
  const data = await result.json();
  if (!result.ok || !data.ok) {
    console.error("Telegram webhook registration failed:", data.description || result.status);
    return;
  }
  console.info("Telegram webhook registered.");
}

const server = createServer(async (request, response) => {
  const origin = request.headers.origin;
  if (origin === allowedOrigin) {
    response.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    response.setHeader("Vary", "Origin");
    response.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Telegram-Bot-Api-Secret-Token");
  }

  if (request.method === "OPTIONS") {
    response.writeHead(origin === allowedOrigin ? 204 : 403);
    response.end();
    return;
  }

  if (request.method === "GET" && request.url === "/api/health") {
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method !== "POST" || !["/api/auth", "/api/telegram"].includes(request.url)) {
    sendJson(response, 404, { error: "Not found" });
    return;
  }

  if (!botToken) {
    sendJson(response, 503, { error: "Bot token is not configured" });
    return;
  }

  try {
    const body = await readJson(request);

    if (request.url === "/api/auth") {
      const user = validateTelegramInitData(body.initData, botToken);
      if (!user) {
        sendJson(response, 401, { error: "Invalid Telegram authorization" });
        return;
      }

      sendJson(response, 200, {
        authorized: true,
        user: {
          id: user.id,
          firstName: user.first_name,
          lastName: user.last_name,
          username: user.username
        }
      });
      return;
    }

    if (!webhookSecret || request.headers["x-telegram-bot-api-secret-token"] !== webhookSecret) {
      sendJson(response, 401, { error: "Invalid webhook secret" });
      return;
    }

    const message = body.message;
    if (message?.text && typeof message.text === "string") {
      const handled = await handleMinecraftCommand(message);
      if (!handled) await handleMusicMessage(message);
    } else if (message) {
      await sendTelegramMessage(message.chat.id, "Надішли назву пісні або ім'я виконавця текстом — пошукаю музику.");
    }

    sendJson(response, 200, { ok: true });
  } catch (error) {
    console.error("API request failed:", error.message);
    sendJson(response, error.status || 502, { error: error.status ? error.message : "Request failed" });
  }
});

server.listen(port, "0.0.0.0", () => {
  console.info(`Telegram API listening on port ${port}.`);
  registerWebhook().catch(error => console.error("Telegram webhook registration failed:", error.message));
});
