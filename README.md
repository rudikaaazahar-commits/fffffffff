# Brawl Stats

Адаптивний сайт для пошуку статистики Brawl Stars за тегом гравця.

## Підключення бекенду

На сайті відкрий **«Налаштувати бекенд Supercell API»** і введи публічну HTTPS-адресу свого бекенду. Фронтенд викликає `GET {BASE_URL}/players/%23{TAG}` і очікує стандартний JSON профілю Brawl Stars API, включно з `name`, `tag`, `trophies`, `highestTrophies`, `expLevel`, `3vs3Victories`, `soloVictories`, `duoVictories`, `club` та `brawlers`.

Бекенд має дозволити CORS-запити з домену GitHub Pages. Supercell API token зберігай лише на бекенді — поле на сайті містить тільки публічний URL і зберігається локально у браузері.

Без налаштованого бекенду сайт не показує вигадані ігрові дані.
