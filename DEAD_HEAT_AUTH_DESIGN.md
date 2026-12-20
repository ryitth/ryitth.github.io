# DEAD HEAT — проектирование авторизации и единого профиля

**Статус на 20.12.2026:** verifier-ы, session service, локальный HTTP auth API и базовый Cloudflare auth rate limiting реализованы в изолированной рабочей ветке. Локальные 41/41 tests и GitHub Actions Worker run №28 прошли. Клиентские потоки, production configuration и deployment не готовы; ничего не подключено к production.  
**Дата проверки внешней документации:** 20.12.2026  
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

## 4. Серверные application sessions — реализованы как внутренний сервис

Обязательный архитектурный gate для игровых API теперь закрыт на уровне внутреннего session service в рабочей ветке:
- миграция `0003_player_sessions.sql` создаёт D1-таблицу и индексы сессий;
- `backend/src/auth/session.ts` генерирует непрозрачные access/refresh/CSRF secrets, хранит только SHA-256 hashes, проверяет access token и серверный playerId, ротирует refresh token через compare-and-swap, обнаруживает replay, ограничивает idle/absolute TTL, отзывает одну или все сессии;
- `backend/test/auth/session.test.ts` содержит 10 D1 integration tests, включая refresh concurrency и то, что истечение access token само по себе не мешает последующему refresh;
- общий backend suite: 31/31 тестов прошли локально; GitHub Actions Worker run `50524647976` для commit `075707442ead3310d8ca87c31893daf51190a68e` — success.

Это **не** означает, что вход доступен в игре: пока нет публичных auth endpoints, cookie/CSRF HTTP adapter, CORS/Origin allowlist или клиентского хранения refresh token. Перед auth routes нужно реализовать проверку CSRF cookie/header/hash для browser refresh. Веб-план: HttpOnly refresh cookie и отдельная JavaScript-readable CSRF cookie, точный Origin allowlist и сверка cookie с `X-CSRF-Token` и hash из D1.

До подключения и тестирования этих HTTP-маршрутов любые игровые изменения остаются запрещёнными. Не доверять переданному клиентом playerId и не использовать provider credentials как долговременную игровую сессию.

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

## 9. Реализованные backend-компоненты и дальнейшая последовательность

В текущей рабочей ветке:
- backend/src/auth/firebase.ts: Firebase ID token verifier; RS256, Google x509 signature, обязательные claims и certificate cache.
- backend/src/auth/telegram.ts: verifier исходного Telegram initData; HMAC-SHA256 с Bot Token, duplicate-key rejection, auth_date и подписанный user ID.
- backend/src/account.ts: bootstrap единого player account по уже проверенной identity.
- backend/migrations/0003_player_sessions.sql и backend/src/auth/session.ts: server-side sessions, token hashes, rotation/replay handling, expiration, logout/revoke-all.
- backend/src/auth/http.ts: POST /api/auth/firebase, POST /api/auth/telegram, POST /api/auth/refresh, POST /api/auth/logout, POST /api/auth/logout-all и read-only GET /api/me.
- backend/src/index.ts подключает HTTP adapter к Worker entrypoint.
- backend/cloudflare.config.ts объявляет Firebase Project ID, Telegram secret и ALLOWED_ORIGINS bindings.
- Browser session transport: HttpOnly __Host-dh_refresh + отдельная JS-readable __Host-dh_csrf; refresh требует exact allowlisted Origin, cookie/header equality и CSRF hash match в D1. Web refresh token не возвращается в JSON.
- Telegram session transport: refresh token возвращается только в Telegram JSON flow; HTTP handler проверяет, что refresh token принадлежит client_type='telegram'. Это не заменяет будущую безопасную реализацию Telegram SecureStorage на клиенте.
- HTTP layer ограничивает размер JSON request, проверяет Content-Type/method/CORS preflight, выставляет Cache-Control: no-store и безопасные ответы об ошибках.
- Tests: backend suite — **40/40 tests passed** в 6 test files; GitHub Actions Worker workflow №26 (50527230902) — success на commit 5dcc34f95abd28d0a1755bcc87989eb84a468c4e.

**Оставшиеся обязательные задачи до внешнего открытия API:**
- проверить default `AUTH_RATE_LIMITER` binding отдельными тестами; текущие HTTP tests подменяют `checkRateLimit`;
- оценить общий IP-based budget (30/60, все auth/profile endpoints) и риск общих IP/смены IP;
- помнить, что Cloudflare Workers Rate Limiting API приблизителен и разделён по Cloudflare location; это не строгий глобальный limiter;
- определить production origin allowlist и same-site topology для browser cookies;
- подключить настоящие Firebase Project ID / Authentication settings и Telegram Bot Token безопасно, не через чат;
- проверить browser cookies/CSRF в реальном браузере и Telegram SecureStorage на устройстве;
- провести отдельный security review, затем добавить client integration и явное identity linking.

**Ограничения:** prototype находится только в deadheat/phase-1-audit. Firebase Project ID остаётся placeholder not-configured, TELEGRAM_BOT_TOKEN не задан. Локальные тесты используют verifier fixtures и локальную D1. Rate limiting — только предварительный IP-based барьер; production, Firebase Rules, реальная RTDB, remote D1 и опубликованный сайт не изменялись.

## 10. Источники

Проверены 19.12.2026:
- Firebase: Verify ID Tokens — https://firebase.google.com/docs/auth/admin/verify-id-tokens
- Telegram: Mini Apps — https://core.telegram.org/bots/webapps
- Telegram Mini Apps: init-data validation — https://docs.telegram-mini-apps.com/platform/init-data
- `@tma.js/init-data` validation — https://docs.telegram-mini-apps.com/packages/tma-js-init-data/validating
- `@tma.js/init-data` runtime compatibility — https://github.com/Telegram-Mini-Apps/tma.js
- Cloudflare Workers Secrets — https://developers.cloudflare.com/workers/configuration/secrets/
- `jose` — https://github.com/panva/jose (npm latest 6.3.1 on date of research).

**Ограничения:** HTTP auth prototype и связанные тесты реализованы только в изолированной рабочей ветке. Firebase Project ID остаётся placeholder; Telegram Bot Token не настроен; rate limiting, клиентские потоки и linking flow ещё не реализованы. Production, Firebase Rules, реальная RTDB, удалённая D1 и опубликованный сайт не изменялись.
