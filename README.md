# Сходим?

Бесплатные встречи в Петербурге. Тестовое окружение содержит десять вымышленных встреч. Не используйте их адреса для реальных поездок.

## Материалы

* [Десктоп](design/desktop/06.png), [iPhone](design/ios/06.png), [Android](design/android/06.png) — по 20 макетов.
* [Библиотека из 100 стикеров](design/stickers.png) и [логика интерфейса](design/logic.png).
* [Миграция](supabase/migrations/20260101000000_shodim.sql) и [тестовые данные](supabase/seed.sql).

Локальная проверка БД выполняется через `npm install && npm test`. Тест использует PGlite с имитацией Supabase Auth, без реальных аккаунтов.
