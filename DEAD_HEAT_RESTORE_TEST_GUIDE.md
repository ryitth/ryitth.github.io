# DEAD HEAT — безопасная проверка восстановления Firebase backup на Windows

Дата актуализации: 2026-12-17.

## Цель и границы

Проверить, что архив RTDB `deadheat-rtdb-20261217T031735Z.json.gz` можно распаковать и загрузить в изолированный Firebase Realtime Database Emulator на локальном Windows 10 ПК, а затем прочитать обратно и сравнить с исходным JSON.

**Production Firebase не используется.** Процедура не содержит адреса production-базы, не требует Firebase service account, токена или пароля. Скрипт восстановления принимает только локальный адрес `127.0.0.1:9000` и namespace `demo-deadheat-restore`.

Не запускать скрипт против реальной Firebase-базы. Не менять Firebase Rules, backup script, production-данные или настройки других сервисов.

## Почему локальный эмулятор и Windows ПК

Удалённый Ubuntu-сервер имеет ограниченные ресурсы (около 1.8 GB свободного диска и около 1 GB RAM на момент проверки), поэтому ставить на него Node/Java/Emulator не следует. Локальный Windows диск E: имеет достаточное свободное место; диск C: имеет около 1.8 GB свободного места, поэтому установку CLI, npm cache и emulator cache следует направлять на E:.

Официальные инструкции:
- https://firebase.google.com/docs/cli
- https://firebase.google.com/docs/emulator-suite/install_and_configure
- https://firebase.google.com/docs/emulator-suite/connect_rtdb

## Подтверждённые предварительные требования

На Windows 10 проверено:
- Node.js `v26.13.1`.
- npm `11.20.0` (в PowerShell использовать `npm.cmd`, так как вызов `npm.ps1` блокируется ExecutionPolicy; менять ExecutionPolicy не нужно).
- Eclipse Temurin JDK `21.0.13.1`; `java -version` и `javac -version` работают из нового окна PowerShell.
- Для этого локального restore-test зафиксировать Firebase CLI на `15.40.0`: ветка CLI 15 ещё поддерживает Java 21 (с предупреждением о предстоящем повышении минимума), тогда как CLI 16 уже требует Java 25+. Это позволяет не менять системную Java 21 и не устанавливать второй JDK.
- Свободное место: E: около 398 GB; C: около 1.8 GB (показания на 2026-12-17).

Firebase CLI требует Node.js 18+. Для закреплённого CLI 15.40.0 установленного JDK 21 достаточно; версия CLI 16 несовместима с Java 21 и требует JDK 25+. Не устанавливать `firebase-tools` без версии, иначе npm может снова выбрать несовместимый major.

## Локальная установка Firebase CLI на E:

Не устанавливать CLI глобально. В PowerShell выполнить:

```powershell
npm.cmd install --prefix "E:\\DeadHeatRestoreTest" --cache "E:\\DeadHeatRestoreTest\\npm-cache" --no-audit --no-fund firebase-tools@15.40.0
```

Проверить, что локальная установка действительно закреплена на версии 15.40.0:

```powershell
& "E:\\DeadHeatRestoreTest\\node_modules\\.bin\\firebase.cmd" --version
```

Ожидается `15.40.0`. Не обновлять CLI до 16.x для этого теста, пока не установлен JDK 25.

## Отдельное место для кеша эмулятора

Перед запуском эмулятора в каждом новом окне PowerShell, где будет запускаться Firebase CLI:

```powershell
$env:FIREBASE_EMULATORS_PATH = "E:\\DeadHeatRestoreTest\\emulator-cache"
```

Firebase CLI использует `FIREBASE_EMULATORS_PATH` как каталог бинарных файлов эмуляторов; это предотвращает загрузку JAR в пользовательский кеш на C:. Проверено по исходному коду Firebase CLI:
https://raw.githubusercontent.com/firebase/firebase-tools/main/src/emulator/downloadableEmulators.ts

## Подготовить изолированную конфигурацию

Создать каталог проекта:

```powershell
New-Item -ItemType Directory -Force -Path "E:\\DeadHeatRestoreTest" | Out-Null
```

Создать `firebase.json`:

```powershell
@'
{
  "database": {
    "rules": "database.rules.json"
  },
  "emulators": {
    "database": {
      "host": "127.0.0.1",
      "port": 9000
    },
    "ui": {
      "enabled": false
    }
  }
}
'@ | Set-Content -Path "E:\\DeadHeatRestoreTest\\firebase.json" -Encoding ascii
```

Создать `database.rules.json`:

```powershell
@'
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
'@ | Set-Content -Path "E:\\DeadHeatRestoreTest\\database.rules.json" -Encoding ascii
```

Эти открытые правила предназначены исключительно для локального эмулятора, слушающего loopback `127.0.0.1`; их нельзя переносить в production.

## Запустить только RTDB Emulator

В первом окне PowerShell:

```powershell
$env:FIREBASE_EMULATORS_PATH = "E:\\DeadHeatRestoreTest\\emulator-cache"
Set-Location "E:\\DeadHeatRestoreTest"
& ".\\node_modules\\.bin\\firebase.cmd" emulators:start --only database --project demo-deadheat-restore
```

Дождаться сообщения, что Realtime Database Emulator запущен на `127.0.0.1:9000`. Окно оставить открытым. Если CLI предлагает связать реальный Firebase project или сообщает о production resource — остановиться.

## Проверить, что локальный адрес — именно пустой эмулятор

Во втором окне PowerShell:

```powershell
curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"
```

На пустой базе ожидается `null`. Если запрос не проходит или ответ неожиданный — не продолжать.

## Подготовить архив и скрипт

Архив находится на удалённом сервере:
`/home/deadheatbackup/backups/deadheat-rtdb-20261217T031735Z.json.gz`

Перед restore-test требуется безопасно скопировать этот файл на Windows в:
`E:\\DeadHeatRestoreTest\\deadheat-rtdb-20261217T031735Z.json.gz`

Не удалять и не перемещать оригинал на сервере.

Скачать скрипт из рабочей ветки GitHub в тестовую папку:

```powershell
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/ryitth/ryitth.github.io/deadheat/phase-1-audit/restore_backup_to_local_emulator.py" -OutFile "E:\\DeadHeatRestoreTest\\restore_backup_to_local_emulator.py"
```

## Загрузить архив и сверить результат

Только после проверки, что эмулятор запущен локально, архив скопирован и имеет ожидаемый размер/имя, выполнить:

```powershell
py -3 "E:\\DeadHeatRestoreTest\\restore_backup_to_local_emulator.py" "E:\\DeadHeatRestoreTest\\deadheat-rtdb-20261217T031735Z.json.gz" --confirm-local-emulator
```

Скрипт:
1. Проверяет, что архив gzip читается и содержит корректный JSON.
2. Отправляет полный JSON через HTTP PUT только на `http://127.0.0.1:9000/.json?ns=demo-deadheat-restore`.
3. Считывает корень эмулятора обратно.
4. Сравнивает прочитанный JSON с исходным JSON в памяти.
5. Печатает SHA-256 исходного архива и результат сравнения.

Если скрипт завершился с ошибкой, не пытаться менять адрес или порт на production URL. Сохранить полный вывод и остановиться.

## Завершение

Вернуться в первое окно PowerShell и нажать Ctrl+C. Эмулятор остановится. Тестовые данные были только в памяти эмулятора и не записывались в production Firebase.

## Что будет считаться успешной проверкой

- архив повторно проходит gzip/JSON validation;
- локальный PUT получает успешный ответ;
- локальный GET возвращает JSON, полностью равный исходному;
- скрипт выводит `RESTORE TEST PASSED`.

Это докажет, что архив можно распаковать и восстановить в локальной RTDB Emulator. Это не является проверкой восстановления в реальной Firebase-инфраструктуре, проверки Auth, Security Rules production или совместимости с текущей игрой.

## Статус

Подготовлена Windows-процедура локального restore-test. Она ещё не запускалась на ПК пользователя. Перенос архива с удалённого сервера на Windows ещё не выполнен. Production Firebase, Firebase Rules, backup script, опубликованная игра и данные не изменялись.


## Актуальное состояние запуска (2026-12-17)

Локальный RTDB Emulator успешно запущен через Firebase CLI 15.40.0 на `127.0.0.1:9000`, project ID `demo-deadheat-restore`. Оставить первое окно PowerShell открытым. В отдельном втором окне проверить пустую базу:

```powershell
curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"
```

Ожидаемый ответ: `null`. Не выполнять restore до получения этого ответа.


## Пустая база подтверждена (2026-12-17)

Проверка из второго окна PowerShell:
`curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"`
вернула `null`. Локальный RTDB Emulator доступен и namespace пуст. Первое окно с эмулятором оставить открытым.

Следующий шаг — подготовить копию архива на сервере и передать её на Windows в `E:\\DeadHeatRestoreTest`; оригинал в backup-папке не перемещать и не удалять. После скачивания сверить SHA-256 с эталоном:
`1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`.


## Архив подготовлен для скачивания на Windows (2026-12-17)

На сервере создана временная копия архива:
`/home/ubuntuuser/deadheat-rtdb-20261217T031735Z.json.gz`

Оригинал в `/home/deadheatbackup/backups` не перемещён и не удалён. Контрольные суммы оригинала и копии совпали:
`1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`
Размер копии 1813 байт, права `0600`. SSH endpoint: `81.94.158.71:22`.

Из Windows PowerShell скачать копию:
```powershell
scp ubuntuuser@81.94.158.71:/home/ubuntuuser/deadheat-rtdb-20261217T031735Z.json.gz "E:\\DeadHeatRestoreTest\\deadheat-rtdb-20261217T031735Z.json.gz"
```
При первом подключении SSH может запросить подтвердить host key; сверять его с сервером, к которому пользователь обычно подключается. Пароли и ключевые passphrases не присылать в чат.

После копирования проверить SHA-256 на Windows и сравнить с контрольной суммой выше. Оригинальную и временную серверную копии пока не удалять. Эмулятор должен оставаться запущенным. Restore ещё не выполнялся.


## Архив успешно скопирован на Windows (2026-12-17)

Файл: `E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz`

SHA-256 Windows: `1EE6028B048AD4A821861FB1C6A1A44091DF61C624BE74A92D56B62D5ACC4FFD`

SHA-256 оригинала на сервере: `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`

Суммы совпадают. Следующий шаг — проверить локальный RTDB Emulator (ожидается `null` в пустой базе), скачать restore script в ту же тестовую папку и выполнить его только после проверки Python.


## Повторная проверка перед восстановлением (2026-12-17)

После копирования архива пользователь повторно проверил эмулятор: `curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"` вернул `null`. База по-прежнему пуста.

Скачать restore script по immutable commit URL (чтобы не зависеть от слеша в имени рабочей ветки):

```powershell
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/ryitth/ryitth.github.io/ac8b4320d9d2a8e553f875ad76c971ec688ac737/restore_backup_to_local_emulator.py" -OutFile "E:\\DeadHeatRestoreTest\\restore_backup_to_local_emulator.py"
```

Проверить Python Launcher:

```powershell
py -3 --version
```

Не запускать скрипт до получения успешного ответа версии Python и повторного подтверждения, что локальный RTDB Emulator работает и пуст. Restore script жёстко направляет PUT/GET только на `http://127.0.0.1:9000/.json?ns=demo-deadheat-restore` и требует `--confirm-local-emulator`.


## Скрипт скачан, Python доступен (2026-12-17)

Скрипт сохранён в `E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py` из commit `ac8b4320d9d2a8e553f875ad76c971ec688ac737`; скачивание завершилось без ошибки. Python Launcher показывает `Python 3.15.2`.

Скрипт жёстко использует только `http://127.0.0.1:9000/.json?ns=demo-deadheat-restore`, требует `--confirm-local-emulator`, выполняет PUT/GET и сравнивает восстановленный JSON с исходным. Невозможно передать ему production URL через CLI.

Перед запуском снова проверяются наличие скрипта и архива, SHA-256 архива против эталона и пустой ответ `null` от локального эмулятора. Restore пока не запускался.


## Исправление URL REST endpoint после HTTP 400 (2026-12-17)

Первая попытка загрузки вернула HTTP 400, поскольку в исходном restore script был пропущен суффикс `.json` на REST URL. Официальный Firebase REST API требует endpoint, заканчивающийся на `.json`.

Исправленный скрипт теперь использует только: `http://127.0.0.1:9000/.json?ns=demo-deadheat-restore`.

Новая версия скрипта зафиксирована в commit 81df07b6f9884b54f01f5a85c56c5da4e69fcf7c.

Перед повтором:
1. Проверить локальный GET и убедиться, что база всё ещё пуста: ответ должен быть `null`.
2. Скачать обновлённый скрипт по immutable commit URL:
```powershell
curl.exe --fail --location --silent --show-error "https://raw.githubusercontent.com/ryitth/ryitth.github.io/81df07b6f9884b54f01f5a85c56c5da4e69fcf7c/restore_backup_to_local_emulator.py" --output "E:\\DeadHeatRestoreTest\\restore_backup_to_local_emulator.py"
```
3. Повторить SHA-256 архива.
4. Только если GET вернул `null` и SHA-256 совпала, повторно запустить restore script.

Источники: https://firebase.google.com/docs/reference/rest/database and https://firebase.google.com/docs/rules/unit-tests.


## Повторная пустая база после HTTP 400

Пользователь проверил локальный RTDB Emulator после первой неудачной попытки записи. GET на `/.json?ns=demo-deadheat-restore` вернул `null`, значит тестовая база осталась пустой.

Исправленный скрипт в commit `81df07b6f9884b54f01f5a85c56c5da4e69fcf7c` использует `http://127.0.0.1:9000/.json?ns=demo-deadheat-restore`. Скачайте эту версию по immutable commit URL в локальную папку, затем проверьте SHA-256 архива и только после совпадения запускайте восстановление.


## Исправленный скрипт скачан; архив повторно проверен (2026-12-17)

Скачан скрипт из commit `81df07b6f9884b54f01f5a85c56c5da4e69fcf7c` в `E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py`; curl завершился без ошибки.

Архив на Windows повторно проверен: SHA-256 `1EE6028B048AD4A821861FB1C6A1A44091DF61C624BE74A92D56B62D5ACC4FFD`, совпадает с серверной контрольной суммой.

Перед запуском restore ещё раз проверить, что эмулятор доступен и пуст (`curl.exe .../.json?ns=demo-deadheat-restore` → `null`). Затем можно запустить исправленный скрипт с `--confirm-local-emulator`.


## Результат теста: RESTORE TEST PASSED (2026-12-17)

Проверка из Windows PowerShell прошла успешно. Перед restore локальный GET `http://127.0.0.1:9000/.json?ns=demo-deadheat-restore` вернул `null`. Скрипт загрузил архив `deadheat-rtdb-20261217T031735Z.json.gz` в локальный RTDB Emulator и прочитал данные обратно.

Контрольная SHA-256: `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`.

Финальный вывод:
```text
Read-back JSON matches the source archive.
RESTORE TEST PASSED
```

Это подтверждает, что архив читается, его JSON можно загрузить в локальный эмулятор, и обратное чтение даёт точное совпадение исходному JSON. Это не является проверкой production restore, production Security Rules, Firebase Auth или совместимости данных с текущей игрой.

После фиксации результата остановить локальный эмулятор через Ctrl+C в первом окне PowerShell. Серверный оригинал и временную копию архива пока не удалять. Production Firebase, правила, backup service, `main` и опубликованная игра не менялись.


## Повторный запуск после выключения Windows (2026-12-17)

После закрытия/перезагрузки Windows локальный Database Emulator останавливается, а данные, загруженные в его оперативную память, могут быть потеряны. Это ожидаемо: исходный backup и все инструменты остаются в папке `E:\DeadHeatRestoreTest`, а для повторной работы нужно просто запустить эмулятор и повторно восстановить архив.

### 1. Окно №1 — запустить локальный RTDB Emulator

Открыть Windows PowerShell и выполнить одну команду:

```powershell
$env:FIREBASE_EMULATORS_PATH='E:\DeadHeatRestoreTest\emulator-cache'; Set-Location 'E:\DeadHeatRestoreTest'; & '.\node_modules\.bin\firebase.cmd' emulators:start --only database --project demo-deadheat-restore
```

Оставить окно открытым. Дождаться `All emulators ready!` и `Database 127.0.0.1:9000`. Не выполнять login и не подключать production project.

### 2. Окно №2 — проверить чистую локальную базу

Открыть второе окно Windows PowerShell и выполнить:

```powershell
curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"
```

После нового запуска ожидается `null`.

### 3. Окно №2 — повторно загрузить проверенный архив

Выполнить:

```powershell
py -3 "E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py" "E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz" --confirm-local-emulator
```

Ожидаемый результат:

```text
Read-back JSON matches the source archive.
RESTORE TEST PASSED
```

Этот шаг снова загружает сохранённый backup в память локального эмулятора; если компьютер будет выключен, повторить запуск и restore. Файлы повторно скачивать или устанавливать зависимости не нужно, если они присутствуют и версии команд проходят проверку.

### 4. Остановка

Когда закончите работу, вернуться в окно №1 и нажать Ctrl+C. При следующем включении повторить шаги 1–3. Серверный оригинал архива и временную копию не удалять.


## Повторный запуск после выключения ПК — выполнен (2026-12-17)

Локальный RTDB Emulator снова успешно запущен в новой сессии на `127.0.0.1:9000`, project ID `demo-deadheat-restore`. Окно запуска оставить открытым.

Следующий шаг во втором PowerShell: проверить `curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"` (ожидается `null`), затем восстановить архив из `E:\DeadHeatRestoreTest` и получить `RESTORE TEST PASSED`.


## Повторное восстановление после перезапуска — успешно (2026-12-17)

Пользователь запустил локальный RTDB Emulator, проверил пустую новую сессию (`null`) и снова восстановил архив из `E:\DeadHeatRestoreTest`. Результат:

```text
Archive SHA-256: 1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd
Target: LOCAL emulator 127.0.0.1:9000 (demo-deadheat-restore)
Read-back JSON matches the source archive.
RESTORE TEST PASSED
```

Теперь можно использовать текущую emulator session для read-only анализа фактической структуры базы. После остановки/выключения потребуется снова запустить эмулятор и повторить restore. Не удалять архив. Production data не затрагивать.
