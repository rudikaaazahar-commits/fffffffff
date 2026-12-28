# Minecraft сервер

Статичний сайт-візитка і конфігурація Paper-сервера з Geyser та Floodgate для входу гравців з Minecraft Java і Bedrock.

## Запуск на VPS

Потрібен VPS з Docker Compose, щонайменше 4 ГБ RAM і відкритими портами TCP `25565` та UDP `19132`.

1. Скопіюй репозиторій на VPS і запусти `docker compose up -d`.
2. Прийми EULA Mojang, змінивши `EULA: "TRUE"` у `docker-compose.yml` лише якщо згоден з умовами.
3. Після першого запуску відкрий `minecraft-data/plugins/Geyser-Spigot/config.yml` і вистав `remote.auth-type: floodgate`, потім перезапусти контейнер командою `docker compose restart minecraft`.
4. Переконайся, що firewall і панель хостингу пропускають Java TCP `25565` та Bedrock UDP `19132`.
5. Впиши публічну адресу в `SERVER_ADDRESS` у `minecraft.js`, закоміть зміни — тоді вона з'явиться на сайті.

Дані світу зберігаються у `minecraft-data/`. Не відкривай RCON або панель керування назовні без окремого захисту.

GitHub Pages хостить лише сайт; сам ігровий сервер запускається окремо на VPS. Geyser/Floodgate дозволяють Bedrock-гравцям увійти у Paper-світ Java Edition.
