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

## Керування Minecraft-сервером із Telegram

Бот може керувати одним Minecraft-сервером на вашому VPS командами `/server create`, `/server start`, `/server stop` і `/server status`. Команди доступні лише з особистого чату та лише Telegram ID адміністратора. Надішліть `/myid`, щоб дізнатись свій ID.

Для одноразового налаштування на Linux VPS потрібні Docker Compose та SSH. Виконайте там від імені адміністратора:

```sh
sudo useradd --create-home --shell /bin/sh minecraftbot
sudo usermod -aG docker minecraftbot
sudo install -d -o root -g root -m 755 /opt/minecraft
sudo install -o root -g root -m 644 docker-compose.yml /opt/minecraft/docker-compose.yml
sudo install -o root -g root -m 755 scripts/minecraft-control.sh /usr/local/sbin/minecraft-control
sudo install -d -o minecraftbot -g minecraftbot -m 700 /home/minecraftbot/.ssh
sudo -u minecraftbot docker compose -f /opt/minecraft/docker-compose.yml pull
```

Створи окрему SSH-ключ-пару для бота на своєму комп’ютері (не використовуй особистий ключ). Додай її **публічний** ключ у `/home/minecraftbot/.ssh/authorized_keys` з обмеженнями `command="/usr/local/sbin/minecraft-control",no-port-forwarding,no-agent-forwarding,no-pty,no-X11-forwarding`. Встанови власника `minecraftbot` і права `600` на `authorized_keys`.

Перевір SSH host key VPS через консоль провайдера й отримай рядок ключа хоста (наприклад, `ssh-keyscan -t ed25519 <VPS_HOST>`; перевір fingerprint окремо). У Render → **Environment** задай `TELEGRAM_ADMIN_ID` (із `/myid`), `MINECRAFT_SSH_HOST`, `MINECRAFT_SSH_USER` (`minecraftbot`), `MINECRAFT_SSH_PRIVATE_KEY` (приватний ключ як secret) і `MINECRAFT_SSH_KNOWN_HOSTS` (перевірений рядок SSH host key). **Не надсилай приватний ключ у чат чи репозиторій.**

Відкрий TCP-порт `25565` і UDP-порт `19132` у firewall VPS для Java/Bedrock-гравців.

Ключ SSH примусово обмежений фіксованими командами сервера; бот не приймає довільні shell-команди. `create` запускає Compose-сервіс і створює контейнер, якщо його ще немає. `stop` зупиняє сервер, не видаляючи світ.
