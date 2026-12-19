# DEAD HEAT — проектирование авторизации и единого профиля

**Статус:** технический проект для изолированного прототипа. Ничего из описанного ниже ещё не подключено к production.  
**Дата проверки внешней документации:** 19.12.2026  
**Рабочая ветка:** `deadheat/phase-1-audit`

## 1. Цель

Сделать так, чтобы вход с сайта и из Telegram Mini App приводил к одному серверному игроку:

- браузер подтверждает пользователя через Firebase Authentication;
- Telegram Mini App подтверждает пользователя по подписанным Telegram `initData`;
- Worker проверяет подлинность каждого доказательства входа;
- только после успешной проверки формируется внутренняя identity и вызывается существующий `getOrCreatePlayerForVerifiedIdentity()`;
- `playerId` создаётся сервером один раз и не зависит от устройства, клиента или способа входа.

Имя, email, Telegram username, `initDataUnsafe`, переданный клиентом `playerId` и любые поля из JSON-запроса сами по себе не подтверждают владение аккаунтом.

## 2. Предлагаемые поставщики идентичности

### 2.1. Сайт — Firebase Authentication

Рекомендуемый первый вариант:
- включить Firebase Authentication в существующем Firebase-проекте только после отдельного решения владельца;
- начать с email/password как базового универсального способа входа;
- Google можно подключить позднее как дополнительный provider того же Firebase Authentication;
- не использовать телефонную авторизацию на первом этапе.

Firebase client SDK выполняет вход и получает Firebase ID token. Клиент отправляет этот токен Worker по HTTPS в заголовке `Authorization: Bearer <ID_TOKEN>`.

Worker проверяет именно **Firebase ID token**, выпущенный клиентским SDK. Нельзя принимать Firebase custom token или JWT, просто декодированный без проверки подписи.

В Worker предполагается использовать библиотеку `jose` (актуальная проверенная версия на дату исследования — 6.3.1; пакет поддерживает Web Crypto/Cloudflare Workers). Для Firebase ID tokens:
- разрешать только алгоритм RS256;
- проверять `kid` и подпись сертификатом Google;
- получать публичные сертификаты по официальному адресу `https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com`;
- кэшировать сертификаты согласно `Cache-Control: max-age` ответа;
- обязательно проверять `exp`, `iat`, `aud`, `iss`, `sub`, `auth_time`;
- `aud` должен совпадать с настроенным Firebase Project ID, `iss` — `https://securetoken.google.com/<PROJECT_ID>`, `sub` должен быть непустым UID.

Внутренняя identity:
- `provider = 'firebase'`
- `subject = verified sub/uid`

Email, Google и другие способы, подключённые внутри одного Firebase user account, должны сводиться к одному Firebase UID. Если пользователь создаст две несвязанные учётные записи Firebase, нельзя автоматически склеивать их только по совпавшему адресу email.

Project ID — не секрет, но должен быть указан точно. Service account private key для простой проверки Firebase ID token не требуется: Worker проверяет токен публичными сертификатами Google. Проверку отзыва/блокировки ID token отдельно оценить до выпуска и для чувствительных операций.

### 2.2. Telegram — Mini App initData

Клиент передаёт Worker исходную строку `Telegram.WebApp.initData` целиком. Не использовать `initDataUnsafe` как доказательство входа и не пересобирать initData из отдельных клиентских полей.

Проверка:
- использовать официально документированный HMAC-процесс Telegram; предпочтительно готовую библиотеку `@tma.js/init-data`, построенную на Web Crypto и документированно поддерживающую Cloudflare Workers;
- передавать Bot Token только из Worker Secret `TELEGRAM_BOT_TOKEN`;
- проверять подпись, структуру и `auth_date` (срок свежести);
- брать Telegram numeric user ID только из результата успешной проверки;
- сохранять subject как строку: `String(verified.user.id)`;
- не писать initData, Bot Token или полный Authorization header в логи.

Внутренняя identity:
- `provider = 'telegram'`
- `subject = String(verified user.id)`

Для первого backend-входа установлен более строгий срок свежести initData — 15 минут (при этом библиотека @tma.js/init-data по умолчанию использует 24 часа). TTL можно менять только осознанно и не выше 24 часов; проверку срока нельзя отключать. Если initData устарело, клиенту нужно заново открыть Mini App. До реализации критичных игровых операций потребуется собственная серверная модель сессий, чтобы продолжительная игра не зависела от повторного использования initData.

### 2.3. Секреты и настройки

- `TELEGRAM_BOT_TOKEN` — только Cloudflare Worker Secret; для локальной разработки — в игнорируемом локальном файле секретов, не в Git.
- `FIREBASE_PROJECT_ID` — обычная конфигурация, не секрет.
- Никаких токенов, приватных ключей или паролей в source code, GitHub workflow, обычных `vars`, скриншотах и сообщениях чата.
- Не включать реальные credentials до проверки локальных verifier-тестов и отдельного решения владельца о настройке провайдеров.

## 3. Первые HTTP-контракты

Все маршруты сначала реализуются и тестируются только в локальном Worker + локальной D1. Они не должны становиться доступными в production на этом этапе.

### `POST /api/auth/firebase`

Вход:
- заголовок `Authorization: Bearer <Firebase ID token>`;
- ограниченный размер заголовка/запроса;
- никакого `playerId` или `provider_subject` в теле.

Алгоритм:
1. Проверить Firebase ID token полностью.
2. Получить подтверждённый UID из `sub`.
3. Вызвать `getOrCreatePlayerForVerifiedIdentity(DB, { provider: 'firebase', subject: uid })`.
4. Вернуть минимальное представление аккаунта: `playerId`, флаг `created` и разрешённые поля профиля.

### `POST /api/auth/telegram`

Вход:
- исходная строка initData в авторизационном заголовке вида `Authorization: tma <raw initData>` либо согласованном поле тела;
- не принимать объект пользователя, отдельно собранный на клиенте.

Алгоритм:
1. Проверить HMAC, структуру и свежесть initData.
2. Взять verified Telegram user ID.
3. Вызвать `getOrCreatePlayerForVerifiedIdentity(DB, { provider: 'telegram', subject: String(user.id) })`.
4. Вернуть минимальное представление аккаунта.

### `GET /api/me`

Проверить provider credential тем же verifier-адаптером, определить identity, найти её в `identities` и вернуть только данные соответствующего игрока: профиль и безопасный статус прогресса. Этот маршрут не принимает playerId от клиента и не создаёт новую identity молча.

В первом прототипе профильный endpoint остаётся read-only. Никаких операций с кошельком, инвентарём, покупками, ставками или матчами.

## 4. Сессии — обязательный отдельный шаг до игровых изменений

В текущей D1-схеме нет таблицы `player_sessions`. Одной проверки Firebase ID token/Telegram initData недостаточно для полноценной долговременной авторизованной игровой сессии, особенно для Telegram Mini App.

Перед появлением любых защищённых state-changing endpoints спроектировать и протестировать:
- создание серверной сессии после проверки внешнего provider credential;
- случайные непредсказуемые session/refresh secrets, хранить на сервере только их криптографические хэши;
- срок жизни, обновление/ротацию, отзыв и выход со всех устройств;
- безопасную клиентскую передачу и хранение на web, Telegram Mini App, PWA и будущих клиентах;
- cookie/CSRF/CORS стратегию для browser clients и совместимый вариант для Telegram WebView;
- ограничения количества активных сессий и аудит.

Не хранить долговременный bearer token в открытом виде в localStorage. Не добавлять session migration без отдельного теста. Выбор схемы сессий — обязательный architectural gate, а не повод временно доверять playerId.

## 5. Безопасное связывание сайта и Telegram

Основа уже есть в D1: `identity_link_codes` с полями `token_hash`, `player_id`, `target_provider`, `expires_at`, `consumed_at`, `attempts`.

План потоков:
1. Игрок уже вошёл в один способ входа и доказал владение текущим аккаунтом.
2. Worker выпускает криптографически случайный короткоживущий одноразовый код для второго provider.
3. В БД сохраняется только hash кода, не его открытое значение.
4. Игрок подтверждает второй способ входа в другом клиенте и передаёт код.
5. Worker заново проверяет вторую внешнюю identity и атомарно проверяет код, целевого provider, срок, число попыток и состояние identity.
6. В одной транзакции добавляет identity к текущему playerId и помечает код использованным.
7. Если identity уже принадлежит другому playerId, операция отклоняется. Никакого автоматического merge, переноса или сложения балансов.

Код должен иметь короткий TTL, лимит попыток, защиту от повторного использования и безопасную обработку гонок запросов. Полная реализация linking выполняется после обычного входа и получения профиля.

## 6. Общие требования к HTTP API

- Только HTTPS вне локальной разработки.
- Везде JSON и `Cache-Control: no-store` для auth/profile responses.
- Строгий allowlist разрешённых web origins; не использовать wildcard CORS для credentials.
- Явно проверять HTTP-методы и размер тела/заголовков.
- Не помещать токены, коды привязки, email или Telegram initData в логи.
- Ошибки авторизации возвращать нейтрально, без раскрытия существования чужих аккаунтов.
- Ограничивать попытки входа и выдачи/проверки link codes; конкретный механизм rate limit проверить на Cloudflare и в локальных тестах.
- Не доверять клиентскому display name, балансу, playerId, роли, статусу покупки и другим игровым полям.
- Не возвращать наружу внутренние identity subject, token hash, секреты и лишние поля БД.

## 7. Минимальный план тестирования

### Firebase verifier
- корректный подписанный ID token правильного проекта принимается;
- неверная подпись, неизвестный `kid`, алгоритм не RS256 отклоняются;
- неправильные `aud` или `iss`, пустой `sub`, истёкший `exp`, будущий `iat`/ `auth_time` отклоняются;
- ключи загружаются/кэшируются и обновляются согласно max-age;
- custom token не принимается.

### Telegram verifier
- корректно подписанные initData с нужным user ID принимаются;
- изменение любого подписанного поля, неверный hash, пропущенная подпись, неверная структура или слишком старый `auth_date` отклоняются;
- user ID берётся только из проверенного результата;
- проверка выполняется в Cloudflare Workers runtime;
- секрет отсутствует в Git и логах.

### Account/API
- повторный вход через ту же identity возвращает тот же playerId и не сбрасывает состояние;
- вход через Firebase и Telegram создаёт отдельные identities, пока они не связаны явным подтверждением;
- клиентский playerId игнорируется/отклоняется;
- неуспешная аутентификация не создаёт никаких строк;
- `GET /api/me` не возвращает профиль другого игрока;
- link code нельзя использовать повторно, после истечения или для чужого/уже связанного аккаунта.

## 8. Что требуется от владельца позднее

Не спрашивать и не запрашивать секреты в чате. Когда локальная реализация verifier и тесты будут готовы, для фактической настройки понадобится:
- точный Firebase Project ID (не секрет), чтобы валидировать audience/issuer;
- решение, включать ли в Firebase Auth сначала email/password, а Google добавить позднее;
- наличие существующего Telegram-бота для Mini App. Его Bot Token будет локально добавлен в Worker Secret владельцем, без передачи ассистенту и без публикации в Git.

Если Firebase Auth ещё не включён, можно завершить локальный verifier, его unit tests и API tests с тестовыми ключами/фикстурами. Это не требует включения Firebase Authentication или изменения production.

## 9. Реализованные verifier-модули и дальнейшая последовательность

В текущей рабочей ветке:
- `backend/src/auth/firebase.ts`: verifier Firebase ID token; только RS256, проверка Google x509 подписи и обязательных claims, кэширование сертификатов.
- `backend/src/auth/telegram.ts`: verifier исходного Telegram initData; HMAC-SHA256 с Bot Token, проверка дубликатов, auth_date и подписанного user ID.
- Тесты в `backend/test/auth/` покрывают положительные и отрицательные сценарии без реальных credentials.
- `jose@6.3.1` — прямая зависимость backend.

**Статус проверки на 19.12.2026:** пользователь локально подтвердил format, check, 21/21 тестов и build. Commit `3ba9f4f7565efa3452b7039aec9238c3e8c5128e`; GitHub Actions Worker run `50483664154` завершился success: install, formatting/lint/types, Worker+D1 tests, build without deployment.

**Чего всё ещё нет:** публичных Firebase/Telegram auth routes, `GET /api/me`, сессионной таблицы и session service, linking endpoints, реальных credentials и клиентского подключения. Firebase Authentication не включён, Telegram Bot Token не настроен.

Перед auth routes добавлена отдельная спецификация `DEAD_HEAT_SESSION_DESIGN.md`. Она фиксирует opaque access/refresh tokens, хранение только SHA-256 hashes, 15-минутный access TTL, 30-дневный idle refresh TTL, 90-дневный absolute TTL, ротацию/replay detection, D1 session row, browser cookie + CSRF и Telegram SecureStorage с безопасным fallback. Все значения — начальные параметры изолированного прототипа, а не production-настройки.

**Следующий порядок:** (1) миграция D1 `0003_player_sessions.sql`; (2) session service с генерацией, проверкой, ротацией и отзывом токенов; (3) unit/D1 integration tests; (4) только после этого auth routes и read-only `GET /api/me`; (5) затем linking. Никаких state-changing игровых API без рабочего session guard.

## 10. Источники

Проверены 19.12.2026:
- Firebase: Verify ID Tokens — https://firebase.google.com/docs/auth/admin/verify-id-tokens
- Telegram: Mini Apps — https://core.telegram.org/bots/webapps
- Telegram Mini Apps: init-data validation — https://docs.telegram-mini-apps.com/platform/init-data
- `@tma.js/init-data` validation — https://docs.telegram-mini-apps.com/packages/tma-js-init-data/validating
- `@tma.js/init-data` runtime compatibility — https://github.com/Telegram-Mini-Apps/tma.js
- Cloudflare Workers Secrets — https://developers.cloudflare.com/workers/configuration/secrets/
- `jose` — https://github.com/panva/jose (npm latest 6.3.1 on date of research).

**Ограничения:** это проект авторизации, не готовая реализация. Firebase Auth не включён; Telegram Bot Token не настроен; verifier-модули, auth routes, app sessions и linking flow ещё не созданы. Production, Firebase Rules, реальная RTDB, удалённая D1 и опубликованный сайт не изменялись.
