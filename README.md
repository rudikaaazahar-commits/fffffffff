# Brawl Stats

Адаптивний сайт для пошуку статистики Brawl Stars за тегом гравця.

Minecraft-сторінка доступна у `minecraft.html` і веде на офіційний Aternos для створення сервера. Aternos не надає публічного API для автоматичного створення серверів із цього сайту.

## Підключення бекенду

На сайті відкрий **«Налаштувати бекенд Supercell API»** і введи публічну HTTPS-адресу свого бекенду. Фронтенд викликає `GET {BASE_URL}/players/%23{TAG}` і очікує стандартний JSON профілю Brawl Stars API, включно з `name`, `tag`, `trophies`, `highestTrophies`, `expLevel`, `3vs3Victories`, `soloVictories`, `duoVictories`, `club` та `brawlers`.

Бекенд має дозволити CORS-запити з домену GitHub Pages. Supercell API token зберігай лише на бекенді — поле на сайті містить тільки публічний URL і зберігається локально у браузері.

Без налаштованого бекенду сайт не показує вигадані ігрові дані.

## Telegram Mini App і Render API

GitHub Pages розміщує лише статичний сайт. API та bot token працюють на окремому сервері Render:

1. Створи у Render **Web Service** з цього репозиторію та вибери Blueprint `render.yaml`.
2. У Render → **Environment** додай єдиний секрет `TELEGRAM_BOT_TOKEN` (лише новий токен після `/revoke` у BotFather). Сервер сам виводить окремий секрет webhook із токена; додаткових секретів налаштовувати не потрібно.
3. Після розгортання скопіюй адресу сервісу (наприклад, `https://brawl-stats-api.onrender.com`) у `telegram-config.js` як `BRAWL_TELEGRAM_API_URL`, закоміть і опублікуй цю зміну на GitHub Pages. Це публічна адреса API, не секрет.
4. У BotFather налаштуй Menu Button або Mini App URL: `https://rudikaaazahar-commits.github.io/fffffffff/`.

Render автоматично реєструє webhook при запуску. `/api/auth` перевіряє підпис і строк дії Telegram `initData` на сервері; bot token ніколи не надсилається браузеру. Supercell API, якщо потрібен пошук гравців, лишається окремим бекендом, вказаним у налаштуваннях сторінки.

Бот шукає музику в українському каталозі, надсилає доступні офіційні короткі аудіопрев’ю прямо в Telegram і дає посилання на Apple Music, YouTube Music та Spotify для повного прослуховування.
