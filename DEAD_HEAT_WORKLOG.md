# DEAD HEAT — журнал проекта и правила безопасной работы

Этот файл — единая точка навигации по рабочим веткам, контрольным точкам и откатам. Обновлять его при каждом существенном изменении.

## Основные правила

1. **`main` — стабильная опубликованная версия.** Не экспериментировать и не коммитить рабочие изменения напрямую в `main`.
2. **Одна рабочая ветка одновременно.** Не создавать параллельные ветки и форки без явной технической причины. Если ветка завершена, сначала зафиксировать результат и только потом начинать следующую.
3. **Никаких незаметных публикаций.** Изменения попадают в `main` только после проверки и отдельного согласования владельца.
4. **Каждый этап — отдельный небольшой commit.** Не объединять аудит, сервер, миграцию данных и изменения игрового клиента в один большой коммит.
5. **Сначала копия, затем изменение.** Перед изменением кода, Firebase Rules или данных должна быть подтверждена пригодная резервная копия и способ восстановления.
6. **Откат кода и откат данных — разные процедуры.** Возврат GitHub-кода не возвращает Firebase к прежнему состоянию. Перед любыми изменениями базы нужен отдельный снимок данных.
7. **Не удалять legacy-данные.** Старые профили и данные сохраняются до завершения сверки и подтверждения миграции.

## Контрольные точки GitHub

| Назначение | Ветка / commit | Статус |
|---|---|---|
| Стабильная опубликованная версия на момент начала этапа 1 | `main` — `4b986e98b2ac46a1e4b904542442c68605e1dbf8` | Базовая точка возврата к коду |
| Текущая рабочая ветка: этап 1 — аудит и план | `deadheat/phase-1-audit` | Активная; не опубликована |
| Отчёт этапа 1 | `9a16e59722b7a4be7ab5ba575581598f839f298f` | Зафиксирован |
| Правила навигации и отката | Добавлены в этой ветке | Зафиксировать отдельным commit |

## Текущая рабочая ветка

Использовать только `deadheat/phase-1-audit` до завершения текущего этапа. Новые рабочие ветки пока не создавать. Форки не создавать.

Ссылки:
- Стабильная версия: https://github.com/ryitth/ryitth.github.io/tree/main
- Рабочая ветка: https://github.com/ryitth/ryitth.github.io/tree/deadheat/phase-1-audit
- Отчёт аудита: https://github.com/ryitth/ryitth.github.io/blob/deadheat/phase-1-audit/DEAD_HEAT_AUDIT_PHASE_1.md

## Как откатываем код

- Пока изменения находятся в рабочей ветке, стабильная `main` не затронута: достаточно продолжить работу от `main`, не сливая экспериментальную ветку.
- После каждого принятого изменения в `main` сохранять SHA коммита, который был последним рабочим.
- Если новая версия кода неисправна, сначала остановить публикацию дальнейших изменений, затем создать отдельный revert-коммит или вернуть `main` на согласованную контрольную точку. Не переписывать историю и не делать force-push без крайней необходимости.
- После отката кода отдельно проверить совместимость с текущими данными Firebase. Откат HTML не является откатом базы.

## Firebase и резервное копирование — известное состояние

Из прежней настройки проекта известно:
- RTDB: `https://zomdash-default-rtdb.firebaseio.com/`.
- Скрипт резервирования: `/opt/deadheat-backup/deadheat_firebase_backup.py`.
- Systemd unit: `deadheat-backup.service`.
- Таймер: `deadheat-backup.timer`, расписание `03:17 UTC`, `RandomizedDelaySec=300`, `Persistent=true`.
- Каталог архивов: `/home/deadheatbackup/backups`.
- Пользователь службы: `deadheatbackup`; права на каталог и файлы ранее настраивались как 700/0600.
- Последний ранее подтверждённый архив: `deadheat-rtdb-20261213T120157Z.json.gz`.
- Скрипт выполняет read-only GET корня RTDB, сохраняет gzip JSON и хранит 14 последних локальных архивов. Он не должен записывать или удалять данные Firebase.

**Важно:** эти сведения отражают ранее полученный статус, но в рамках текущего этапа состояние сервера, свежесть архива и успешность таймера ещё не перепроверены. Не считать резервирование проверенным сегодня.

Локальная копия скрипта в рабочем окружении ChatGPT: `/mnt/data/deadheat_firebase_backup.py`. Она проверена чтением исходника; запуск против действующей базы в рамках аудита не выполнялся.

## Следующий шаг

1. Получить безопасный доступ к удалённому Linux-серверу или его диагностическому выводу.
2. Только read-only командами проверить systemd timer/service, владельца/права каталога, список архивов и успешный журнал последнего запуска.
3. Проверить целостность одного архива локально (gzip test + JSON parse), не восстанавливая его в production.
4. Подготовить процедуру восстановления в отдельную тестовую базу/копию.
5. Зафиксировать дату, размер, хэш и результат проверки архива в этом журнале.
6. До этого не менять Firebase Rules, не включать обязательную авторизацию и не мигрировать игровые данные.

## Статус на 17.12.2026

- [x] Стабильная ветка `main` определена.
- [x] Одна рабочая ветка создана: `deadheat/phase-1-audit`.
- [x] Форки не создавались.
- [x] Отчёт аудита сохранён отдельным коммитом.
- [ ] Состояние удалённого backup timer/service проверено повторно.
- [ ] Свежий архив проверен на целостность.
- [ ] Восстановление проверено на отдельной копии.
- [ ] Firebase Rules и фактическая авторизация проверены.
- [ ] Ни одно изменение production-кода или Firebase Rules не выполнено.


## 2026-12-17 — Проверка резервного копирования Firebase

Пользователь выполнил read-only диагностику на сервере от имени `ubuntuuser`.

Подтверждено выводом systemd:
- `deadheat-backup.timer`: enabled, active; состояние `active/waiting`.
- Последний триггер таймера: 2026-12-17 03:17:35 UTC.
- Следующий триггер: 2026-12-18 03:18:21 UTC.
- `deadheat-backup.service`: `Result=success`, `ExecMainStatus=0`, запуск 2026-12-17 03:17:35 UTC; после завершения `inactive/dead` (ожидаемое состояние одноразовой службы).

Ограничения проверки:
- `journalctl` не показал записи; команда предупредила, что пользователь не видит сообщения других пользователей/systemd journal.
- Чтение `/home/deadheatbackup/backups` завершилось `Permission denied`.
- Проверка gzip/JSON не выполнилась: переменная `LATEST` осталась пустой, потому что `find` не смог прочитать защищённый каталог.
- Поэтому существование и целостность последнего архива на этом этапе НЕ подтверждены. Сообщение `ERROR: No backup archive found` не является доказательством отсутствия архивов.

Следующий безопасный шаг: выполнить проверку от имени владельца backup-процесса `deadheatbackup` или через `sudo -u deadheatbackup` (если у пользователя есть sudo), не меняя права каталога и не раскрывая содержимое профилей. Проверить список архивов, `gzip -t`, JSON parse, SHA256 и журналы службы. Не менять Firebase Rules, данные, backup script или другие сервисы.


### Дополнение: доступ к списку архивов от имени владельца (2026-12-17)

Пользователь повторил read-only проверку с `sudo -u deadheatbackup`. Команда `ls` успешно прочитала каталог и показала пять архивов:
- `deadheat-rtdb-20261213T120157Z.json.gz` — 484 bytes;
- `deadheat-rtdb-20261214T031736Z.json.gz` — 1.5 KB;
- `deadheat-rtdb-20261215T031735Z.json.gz` — 1.6 KB;
- `deadheat-rtdb-20261216T032025Z.json.gz` — 1.8 KB;
- `deadheat-rtdb-20261217T031735Z.json.gz` — 1.8 KB.

Файлы имеют владельца `deadheatbackup:deadheatbackup` и режим `-rw-------` (0600), что соответствует ограниченному доступу.

Вставка полного диагностического блока в терминал была перемешана/продублирована; в предоставленном выводе виден только результат `ls`. Вывод `gzip -t`, SHA256, JSON parse и `journalctl` отсутствует. Следовательно, существование архивов и их даты подтверждены, целостность gzip/JSON пока не проверена. Не объявлять backup полностью проверенным и не менять права доступа.


### Дополнение: проверка целостности архива 2026-12-17 (2026-12-17)

Пользователь выполнил проверку от имени `deadheatbackup` для файла `/home/deadheatbackup/backups/deadheat-rtdb-20261217T031735Z.json.gz`. Получен следующий вывод:
- `gzip -t` завершился успешно: `GZIP OK`.
- Python `json.load(gzip.open(..., "rt"))` завершился успешно: `JSON OK`.
- SHA-256: `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`.

Вывод: архив существует, gzip-поток проходит проверку, JSON внутри читается и разбирается. Это подтверждает структурную целостность данного архива, но не подтверждает возможность успешного восстановления в Firebase: restore-тест не выполнялся. Проверка была read-only; Firebase Rules, production-данные, backup script и серверные службы не изменялись.

Текущий статус backup-проверки:
- [x] Таймер и запуск службы подтверждены по ранее предоставленному выводу systemd.
- [x] Архив от 2026-12-17 найден, gzip проверен, JSON разобран.
- [ ] Восстановление проверено на отдельной тестовой базе/копии.


### Подготовка безопасного restore-test через Firebase Emulator (2026-12-17)

Подготовлены в этой же рабочей ветке, без новых веток/форков:
- `DEAD_HEAT_RESTORE_TEST_GUIDE.md` — пошаговая инструкция по локальному RTDB Emulator, commit `0bc65038f0d2feb34fdea60d52f15cd3eb5ff9b5`.
- `restore_backup_to_local_emulator.py` — скрипт загрузки архива и read-back проверки, commit `ac8b4320d9d2a8e553f875ad76c971ec688ac737`.

Скрипт намеренно жёстко ограничен адресом `127.0.0.1:9000`, namespace `demo-deadheat-restore` и требует явный флаг `--confirm-local-emulator`. В нём нет параметра для production URL, токена или удалённой базы. Он распаковывает gzip JSON, делает PUT в локальный эмулятор, затем GET и сравнивает прочитанный JSON с исходным.

Выбор эмулятора обусловлен ограничением Firebase: на Spark доступна одна RTDB instance на проект; дополнительные instances требуют Blaze. Demo project ID для Emulator Suite не имеет живых ресурсов. Официальные документы: https://firebase.google.com/docs/emulator-suite/install_and_configure ; https://firebase.google.com/docs/emulator-suite/connect_rtdb ; https://firebase.google.com/docs/database/faq-and-troubleshooting .

Важно: процедура пока только подготовлена. Ассистент не имеет SSH-доступа к серверу; установка Firebase CLI, запуск эмулятора и restore-test ещё не выполнялись. Production Firebase, Rules, игровые данные, backup script и другие серверные сервисы не изменялись.


### Проверка окружения для локального Firebase Emulator (2026-12-17)

Пользователь выполнил read-only проверку версий на сервере:
- `node --version`: команда не найдена.
- `npm --version`: команда не найдена.
- `java -version`: команда не найдена.

Следовательно, запуск Firebase Emulator на текущем окружении пока невозможен. Никакие пакеты не устанавливались, системные настройки и другие проекты не затрагивались. Следующий шаг — read-only проверка доступности sudo, архитектуры ОС и свободного места; затем выбрать изолированный способ установки/запуска, не меняющий системные зависимости без согласования.


### Дополнение: проверка ОС, архитектуры и sudo (2026-12-17)

Пользователь выполнил read-only диагностику на сервере. Подтверждено:
- ОС: Ubuntu 24.04.4 LTS (Noble Numbat).
- Архитектура: `x86_64`.
- `sudo -n true` успешно; sudo доступен без запроса пароля.

Команды для проверки свободного места (`df -h "$HOME"`) и памяти (`free -h`) были перемешаны при вставке в терминал; их результат не получен. Никаких пакетов не устанавливалось, системные файлы и службы не изменялись.

Следующий шаг: отдельно выполнить две короткие read-only команды и прислать вывод:
```bash
df -h "$HOME"
free -h
```
После получения результатов выбрать безопасный способ подготовки изолированного окружения для restore-test. Не затрагивать другие проекты и production Firebase.


### Дополнение: проверка ресурсов сервера и решение по месту restore-test (2026-12-17)

Пользователь выполнил read-only команды:
- `df -h "$HOME"`: корневой раздел `/dev/vda1`, размер 8.7G, использовано 6.9G, свободно 1.8G (80% занято).
- `free -h`: RAM всего 955MiB, занято 583MiB, свободно 191MiB, доступно 372MiB; swap 1.0GiB, использовано 44MiB, свободно 979MiB.
- Ранее подтверждены Ubuntu 24.04.4 LTS, x86_64 и sudo без пароля.

Решение: не устанавливать Node.js, Java или Firebase Emulator на этот сервер. При 1.8GB свободного диска и 372MiB доступной RAM установка/запуск создаст ненужный риск нехватки ресурсов и воздействия на другие проекты. Никаких изменений на сервере не выполнено.

Предпочтительный следующий путь: провести restore-test на Windows 10 ПК пользователя, где установлена Unity (ресурсы и наличие Node/Java ещё не проверены), используя отдельный Firebase RTDB Emulator и архив резервной копии от 2026-12-17. Production Firebase, Rules и данные не трогать. Перед переносом архива выбрать безопасный способ передачи и не публиковать архив в открытом доступе: он может содержать пользовательские данные.


### Проверка Windows 10 для переноса restore-test (2026-12-17)

Пользователь проверил команды в PowerShell:
- `node --version` → `v26.13.1`: Node.js доступен из PATH.
- `npm --version` → запуск заблокирован PowerShell execution policy для `E:\program files\npm.ps1`. Это не доказывает отсутствие npm; проверить безопасным вызовом `npm.cmd --version`, не меняя execution policy.
- `java -version` → команда не найдена; Java пока не обнаружена в PATH.
- `Get-PSDrive C` → диск C: 94.71 GB использовано, 1.80 GB свободно.

Решение: ничего не устанавливать до проверки свободного места на остальных дисках и безопасного запуска npm.cmd. Следующие read-only проверки:
```powershell
npm.cmd --version
Get-PSDrive -PSProvider FileSystem
node -p "process.execPath"
```
Если `npm.cmd` не находится, дополнительно выяснить расположение npm без изменения execution policy. Restore-test остаётся на Windows ПК как предпочтительный вариант; архив Firebase не публиковать и не загружать в открытый репозиторий. Production Firebase, сервер и другие проекты не изменялись.


### Дополнение: проверка Node/npm и дисков Windows (2026-12-17)

Пользователь выполнил команды в PowerShell:
- `npm.cmd --version` → `11.20.0`: npm работает при вызове `.cmd`; менять PowerShell ExecutionPolicy не требуется.
- `node -p "process.execPath"` → `E:\program files\node.exe`: Node.js установлен на диске E.
- `Get-PSDrive -PSProvider FileSystem`:
  - C: свободно 1.80 GB;
  - D: свободно 242.62 GB;
  - E: свободно 398.29 GB.

Вывод: для изолированного restore-test достаточно места на D: или E:. Предварительно выбран путь `E:\DeadHeatRestoreTest`; глобальную установку npm-пакетов и изменения в системном Node.js не планировать. Firebase CLI можно будет установить локально в эту папку через `npm.cmd`.

Сверены актуальные официальные требования Firebase:
- Firebase CLI требует Node.js 18.0.0 или новее; установленный Node.js 26.13.1 удовлетворяет этому требованию: https://firebase.google.com/docs/cli
- Для Local Emulator Suite требуется Java JDK 11 или новее; Java в PATH пока не обнаружена: https://firebase.google.com/docs/emulator-suite/install_and_configure
- RTDB Emulator запускается отдельно командой `firebase emulators:start --only database`; стандартный порт 9000: https://firebase.google.com/docs/rules/emulator-setup

Следующий шаг — только read-only проверка доступности `winget`, `java` и существующих JDK каталогов. Не устанавливать ПО до выбора конкретного JDK и подтверждения пользователя. Production Firebase, сервер, другие проекты и `main` не изменялись.


### Дополнение: проверка Java и winget на Windows (2026-12-17)

Пользователь выполнил read-only проверки:
- `winget --version` → `v1.30.320`: Windows Package Manager доступен.
- `where.exe java` → Java не найдена в PATH.
- Проверены стандартные каталоги `C:\Program Files\Java`, `C:\Program Files\Eclipse Adoptium`, `E:\Program Files\Java`, `E:\Program Files\Eclipse Adoptium`; вывода нет, в этих каталогах JDK не обнаружен.

Следующий шаг: выполнить только поиск пакета, без установки:
```powershell
winget search --id EclipseAdoptium.Temurin.21.JDK --exact
```
Если пакет найден, предложить пользователю установку Temurin JDK 21 LTS. Перед установкой объяснить, что это единственный системный компонент, который сейчас отсутствует; не менять ExecutionPolicy и не переустанавливать Node/npm. После установки проверить `java -version`. Firebase CLI затем установить локально в `E:\DeadHeatRestoreTest` через `npm.cmd`, не глобально.


### Дополнение: пакет Temurin JDK 21 найден в winget (2026-12-17)

Пользователь выполнил в Windows PowerShell:
`winget search --id EclipseAdoptium.Temurin.21.JDK --exact --source winget`

Получен результат:
- Имя: Eclipse Temurin JDK with Hotspot 21
- ID: `EclipseAdoptium.Temurin.21.JDK`
- Версия: `21.0.13.102`

Пакет найден в источнике `winget`. Установка ещё не выполнялась. Следующий шаг — сообщить пользователю назначение установки и предложить одну команду `winget install --id EclipseAdoptium.Temurin.21.JDK --exact --source winget`. Не менять ExecutionPolicy; не устанавливать Firebase CLI глобально. После установки проверить `java -version` и `javac -version`, затем создать отдельное окружение в `E:\DeadHeatRestoreTest`.


### Java/JDK: PowerShell пока не находит команды (2026-12-17)

После того как был найден пакет `EclipseAdoptium.Temurin.21.JDK` версии `21.0.13.102`, пользователь сообщил результаты:
- `java -version` → `CommandNotFoundException`
- `javac -version` → `CommandNotFoundException`

Это подтверждает только то, что текущий PowerShell не разрешает команды по PATH. Сам факт установки пакета пока не подтверждён: пользователь не присылал вывод `winget install`. Следующий шаг — диагностический, без повторной установки:
```powershell
winget list --id EclipseAdoptium.Temurin.21.JDK --exact
Test-Path "C:\Program Files\Eclipse Adoptium"
Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Filter java.exe -Recurse -ErrorAction SilentlyContinue | Select-Object -ExpandProperty FullName
```
По результатам определить: пакет не установлен, либо JDK установлен, но PATH не обновлён/не настроен. Не менять ExecutionPolicy и не устанавливать повторно до проверки.


### Java/JDK installation confirmed; PATH issue (2026-12-17)

Пользователь прислал результаты диагностической проверки Windows:
- `winget list --id EclipseAdoptium.Temurin.21.JDK --exact` показывает установленный пакет Eclipse Temurin JDK with Hotspot 21.0.13.1+2 (x64), версия winget `21.0.13.10002`.
- `Test-Path "C:\Program Files\Eclipse Adoptium"` → `True`.
- Найден файл: `C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot\bin\java.exe`.

Вывод: JDK установлен. Ранее `java` и `javac` не распознавались текущим PowerShell, поскольку bin-каталог JDK не доступен через PATH. Переустановка не нужна. Следующий безопасный шаг — проверить `java.exe -version` и `javac.exe -version` по абсолютному пути; затем настроить пользовательские JAVA_HOME/PATH только если прямые проверки проходят.


### Java direct-path check: command paste was corrupted (2026-12-17)

Пользователь попытался выполнить проверку JDK через переменную `$jdk`, но вставленный многострочный блок был повреждён:
- путь переменной потерял символы и стал выглядеть как `:ogram ilesclipse doptium\jdk-21.0.13.10002-hotspot\bin`;
- `rite-ost` вместо `Write-Host`;
- вызовы `java.exe` и `javac.exe` завершились ошибкой, потому что переменная содержала неверный путь.
Это не является доказательством неисправности JDK. Следующая проверка — запуск каждой программы одной отдельной командой с полным известным путём, без переменных и многострочной вставки:
`& "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot\bin\java.exe" -version`
затем:
`& "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot\bin\javac.exe" -version`


### Повторная порча вставки пути; проверка полностью строчными буквами (2026-12-17)

Пользовательская строка команды снова пришла с потерянными заглавными буквами в начале компонентов пути:
`:ogram ilesclipse doptium\jdk-21.0.13.10002-hotspot\bin\java.exe`
Ожидаемый путь был `C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot\bin\java.exe`.
Предположение: механизм копирования/вставки или терминал обрабатывает часть заглавных букв как управляющие сочетания. Следующая попытка — та же команда полностью строчными буквами (пути Windows регистронезависимы), чтобы избежать потери символов. JDK остаётся подтверждённо установленным; запуск Java/Javac напрямую ещё не подтверждён.


### Java runtime direct-path check passed (2026-12-17)

Пользователь запустил Java по полному пути (строчными буквами):
`& "c:\program files\eclipse adoptium\jdk-21.0.13.10002-hotspot\bin\java.exe" -version`

Результат:
- OpenJDK version `21.0.13.1`
- Temurin `21.0.13.1+2`
- LTS
- OpenJDK 64-Bit Server VM, запуск успешен.

Вывод: Java Runtime исправен и JDK установлен. Следующий шаг — отдельно проверить `javac.exe` по тому же абсолютному пути. После успешной проверки настроить пользовательские `JAVA_HOME` и `PATH` без изменения системных переменных и без изменения PowerShell ExecutionPolicy.


### Java compiler verification passed (2026-12-17)

Пользователь запустил компилятор по полному пути:
`& "c:\program files\eclipse adoptium\jdk-21.0.13.10002-hotspot\bin\javac.exe" -version`

Результат: `javac 21.0.13.1`.

И Java Runtime (`openjdk 21.0.13.1 LTS`), и компилятор JDK (`javac 21.0.13.1`) проверены успешно по абсолютному пути. JDK полностью работоспособен. Команды `java`/`javac` пока не разрешаются без абсолютного пути из-за отсутствующего JDK bin в PATH текущей среды. Следующий шаг — добавить JDK в пользовательские переменные среды `JAVA_HOME` и `PATH`, не меняя системные настройки и ExecutionPolicy. Затем проверить команды в текущей сессии и новой сессии PowerShell.


### Java PATH setup: partial success; persistent PATH write had a typo (2026-12-17)

Пользователь выполнил команду настройки пользовательских переменных среды. В ней метод `.Trim()` был искажён при копировании в `.rim()`, что вызвало ошибку и прервало выполнение именно при сохранении пользовательского PATH.
Последующие команды в той же строке выполнились:
- пользовательский `JAVA_HOME` установлен на `c:\program files\eclipse adoptium\jdk-21.0.13.10002-hotspot`;
- `$env:java_home` установлен в текущей сессии;
- каталог JDK bin добавлен в PATH текущей сессии;
- `java -version` успешно показывает OpenJDK 21.0.13.1 LTS;
- `javac -version` успешно показывает 21.0.13.1.

Постоянное сохранение пользовательского PATH в реестре ещё не подтверждено и, судя по ошибке, не выполнилось. Исправление: повторно сохранить User PATH без использования Trim(), используя только строчные буквы в команде, чтобы избежать наблюдавшегося искажения заглавных букв при копировании. После сохранения открыть новое окно PowerShell и проверить `java -version`, `javac -version`, `$env:java_home`.


### Java/JDK setup complete and persistent PATH verified (2026-12-17)

Пользователь подтвердил в PowerShell:
- `javac -version` → `javac 21.0.13.1`
- `java -version` → OpenJDK 21.0.13.1 LTS, Temurin 21.0.13.1+2.

Проверка выполнена в обычном приглашении PowerShell после перезапуска окна, без абсолютных путей. Это подтверждает, что JDK установлен, `JAVA_HOME` и пользовательский `PATH` настроены достаточно для запуска `java` и `javac`.

Актуальная официальная документация Firebase проверена 2026-12-17:
- Firebase CLI через npm требует Node.js 18.0.0 или новее; у пользователя ранее подтверждён Node v26.13.1 и npm 11.20.0.
- Local Emulator Suite требует Java JDK 11+; у пользователя JDK 21.
- RTDB Emulator default port 9000; запускать только `database` emulator.
- План остаётся локальным в `E:\DeadHeatRestoreTest`; глобальную установку Firebase CLI и логин в production Firebase для локального restore test не делать.
Официальные источники:
https://firebase.google.com/docs/cli
https://firebase.google.com/docs/emulator-suite/install_and_configure
https://firebase.google.com/docs/emulator-suite/connect_rtdb


### Restore-test guide adapted to Windows 10 workstation (2026-12-17)

Because the Ubuntu server was intentionally not used for Emulator Suite installation (limited resources) and the user's Windows PC has ample free space on E:, `DEAD_HEAT_RESTORE_TEST_GUIDE.md` was rewritten for Windows 10. The Linux-only sequence was removed.

The updated procedure:
- installs Firebase CLI locally (not globally) under `E:\\DeadHeatRestoreTest`;
- directs npm cache and emulator binary cache to E:;
- uses verified `FIREBASE_EMULATORS_PATH` (confirmed in Firebase CLI source code);
- starts only RTDB Emulator, bound to `127.0.0.1:9000`, using isolated `demo-deadheat-restore` namespace;
- downloads the restore script from the active GitHub work branch;
- requires the gzip backup to be copied to the Windows test folder before restore;
- retains the strict local-only restore script and the no-production guarantee.

Guide update commit: `4e31747ddf5de80962b43e7dd81857f94b7b58e3`.
The actual CLI installation has not yet been performed. No emulator has been started. No archive transfer or restore test has happened. No production service or data changed.

Useful official sources:
https://firebase.google.com/docs/cli
https://firebase.google.com/docs/emulator-suite/install_and_configure
https://firebase.google.com/docs/emulator-suite/connect_rtdb
Firebase CLI cache variable source:
https://raw.githubusercontent.com/firebase/firebase-tools/main/src/emulator/downloadableEmulators.ts


### Firebase CLI local installation succeeded (2026-12-17)

Пользователь выполнил:
`npm.cmd install --prefix "E:\\DeadHeatRestoreTest" --cache "E:\\DeadHeatRestoreTest\\npm-cache" --no-audit --no-fund firebase-tools`

Вывод:
- `added 577 packages in 1m`
- warnings о deprecated `json-ptr@3.1.1`, `node-domexception@1.0.0`, `glob@10.5.0` — это предупреждения от зависимостей, не ошибка завершения установки;
- npm 11 сообщил, что два install lifecycle scripts пока не разрешены: `protobufjs@7.6.6` postinstall и `re2@1.27.2` install. Эти scripts пропущены защитной политикой npm. Не одобрять их автоматически и не применять `--dangerously-allow-all-scripts`. По документации npm список можно посмотреть `npm install-scripts ls`, а разрешение выдаётся отдельно и точечно. Пока безопаснее проверить требуемую функциональность Firebase CLI без разрешения scripts; при фактической ошибке определить, какой пакет нужен.
- npm предложил обновление 11.20.0 → 12.2.3; обновление npm не выполнялось и сейчас не требуется.

Пользователь проверил локальный Firebase CLI:
`& "E:\\DeadHeatRestoreTest\\node_modules\\.bin\\firebase.cmd" --version`
Результат: `16.0.0`.

Итак, локальная установка CLI подтверждена. Следующий этап — подготовить изолированные конфиги в `E:\\DeadHeatRestoreTest` и запустить только RTDB Emulator с demo project ID `demo-deadheat-restore`, привязанный к `127.0.0.1:9000`. Не выполнять login, не использовать production project ID и не изменять никакие production ресурсы.

Official references checked:
- Firebase CLI requires Node.js v18+; https://firebase.google.com/docs/cli
- Local Emulator Suite requires Node.js 16+ and Java JDK 11+; RTDB default port 9000; https://firebase.google.com/docs/emulator-suite/install_and_configure
- demo- project IDs ensure emulator-only interactions; https://firebase.google.com/docs/emulator-suite/connect_rtdb
- npm install scripts are blocked until reviewed/approved; https://docs.npmjs.com/cli/v11/commands/npm-install-scripts/


### Local RTDB Emulator configuration files created on Windows (2026-12-17)

Пользователь выполнил без сообщений об ошибках в PowerShell:
1. `New-Item -ItemType Directory -Force -Path 'e:\\deadheatrestoretest'`
2. Создал `firebase.json` с:
   - RTDB rules path `database.rules.json`;
   - database emulator host `127.0.0.1`, port `9000`;
   - Emulator UI `enabled: false`.
3. Создал `database.rules.json` с открытыми read/write правилами для тестового эмулятора.

Команды завершились возвратом к приглашению PowerShell без ошибок. Содержимое пока отдельно не считали обратно, но обе команды Set-Content выполнены. Следующий шаг — запуск только Database Emulator из каталога `E:\\DeadHeatRestoreTest` с переменной `FIREBASE_EMULATORS_PATH=E:\\DeadHeatRestoreTest\\emulator-cache` и project ID `demo-deadheat-restore`.

Проверено в официальной документации Firebase: RTDB default port 9000; demo project ID с префиксом `demo-` не имеет live ресурсов и обращается только к эмуляторам; флаг `--only database` предназначен для запуска только выбранного эмулятора. Источники:
https://firebase.google.com/docs/emulator-suite/install_and_configure
https://firebase.google.com/docs/emulator-suite/connect_rtdb

Проверено в исходном коде Firebase CLI: переменная `FIREBASE_EMULATORS_PATH` управляет каталогом cache для emulator binaries (downloadableEmulators.ts, line 26):
https://github.com/firebase/firebase-tools/blob/main/src/emulator/downloadableEmulators.ts

На данном этапе эмулятор ещё не запускался; архив не восстанавливался; production Firebase, rules, backup и игра не менялись.


### RTDB Emulator startup blocked by Firebase CLI 16 requiring Java 25 (2026-12-17)

Пользователь запустил локально:
`firebase.cmd emulators:start --only database --project demo-deadheat-restore`
с `FIREBASE_EMULATORS_PATH=E:\\DeadHeatRestoreTest\\emulator-cache`.

CLI вывел:
`Error: firebase-tools no longer supports Java version before 25. Please install a JDK at version 25 or above to get a compatible runtime.`
и выполнил shutdown; эмулятор не запустился. Конфигурационные файлы и demo project ID не были причиной ошибки.

Проверка официальных релиз-нот Firebase CLI показала:
- CLI 15.39.0 (10 Dec 2026) помечает Java ниже 25 как deprecated и говорит, что поддержка будет удалена в CLI v16.
- CLI 15.40.0 (14 Dec 2026) — текущий релиз ветки 15.
- CLI v16 удаляет поддержку эмуляторов на Java ниже 25.
Источники:
https://firebase.google.com/support/release-notes/cli
https://github.com/firebase/firebase-tools/releases

Безопасное решение для этой отдельной локальной папки: заменить локально установленный `firebase-tools@16.0.0` на закреплённый `firebase-tools@15.40.0`, который ещё поддерживает Java 21 (возможен deprecation warning). Не устанавливать JDK25 в систему и не менять текущий JAVA_HOME/PATH: это сохраняет существующую Java 21 для других программ и ограничивает изменение только `E:\\DeadHeatRestoreTest\\node_modules`.

Порядок:
1. `npm.cmd install --prefix "E:\\DeadHeatRestoreTest" --cache "E:\\DeadHeatRestoreTest\\npm-cache" --no-audit --no-fund firebase-tools@15.40.0`
2. Проверить локальный `firebase.cmd --version`; ожидается `15.40.0`.
3. Повторить запуск с demo project ID и только database emulator.
Если версия 15.40.0 всё ещё не принимает Java 21, остановиться и рассмотреть изолированный portable JDK25 в E:, не трогая системные настройки.

Windows restore-test guide обновлён под CLI 15.40.0. Commit guide update: `46fff5d99ed3c4cee10a7de02578cd8e07b3ec6d`.
На этом этапе эмулятор не работал, архив не загружался, production Firebase, правила, backup service и игра не затронуты.


### Firebase CLI downgraded locally to 15.40.0; version verified (2026-12-17)

Пользователь подтвердил командой:
`& "E:\\DeadHeatRestoreTest\\node_modules\\.bin\\firebase.cmd" --version`
результат: `15.40.0`.

Значит, локальная установка в `E:\\DeadHeatRestoreTest` теперь закреплена на Firebase CLI 15.40.0 вместо 16.0.0. Системная Java 21 не менялась. Следующий шаг — повторный запуск только RTDB Emulator:
```powershell
$env:FIREBASE_EMULATORS_PATH='e:\\deadheatrestoretest\\emulator-cache'
& '.\\node_modules\\.bin\\firebase.cmd' emulators:start --only database --project demo-deadheat-restore
```
PowerShell пользователя уже находится в `E:\\deadheatrestoretest`. Ожидать сообщения о запуске Database Emulator на loopback 127.0.0.1:9000. Если снова будет ошибка Java compatibility или предложение подключиться к реальному проекту — остановиться и прислать вывод.

На момент этой записи эмулятор ещё не подтвердил запуск, пустота базы не проверена, архив в эмулятор не восстанавливался. Production Firebase, Rules, backup service и опубликованная игра не менялись.


### RTDB Emulator successfully started on Windows (2026-12-17)

Пользователь запустил локальный Firebase RTDB Emulator из `E:\\DeadHeatRestoreTest` командой:
`$env:firebase_emulators_path='e:\\deadheatrestoretest\\emulator-cache'; & '.\\node_modules\\.bin\\firebase.cmd' emulators:start --only database --project demo-deadheat-restore`

Подтверждённый вывод:
- CLI 15.40.0 предупреждает, что поддержка Java <25 будет удалена в firebase-tools@16; это предупреждение не помешало запуску CLI 15.40.0.
- Demo project ID `demo-deadheat-restore` распознан, Firebase сообщил, что обращения к неэмулируемым сервисам этого demo project будут завершаться ошибкой.
- RTDB Emulator JAR `firebase-database-emulator-v4.11.2.jar` скачан (35 MB).
- `All emulators ready! It is now safe to connect your app.`
- Database emulator слушает `127.0.0.1:9000`; Emulator Hub `127.0.0.1:4400`; UI отключён (ожидаемо, так как UI component не запускается).
- Процесс остаётся активным в первом окне PowerShell; это нормальное поведение foreground emulator. Не закрывать и не нажимать Ctrl+C до завершения теста.

Следующий шаг: открыть второе окно PowerShell и выполнить read-only проверку пустой базы:
`curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"`
Ожидаемый ответ на пустой RTDB: `null`. При любом другом ответе или ошибке остановиться и прислать вывод. Не загружать архив, пока пустая база не подтверждена.

Эмулятор локальный; production Firebase, Rules, backup service, архив на сервере и опубликованная игра не менялись.


### Пустая RTDB Emulator подтверждена (2026-12-17)

Во втором окне PowerShell пользователь выполнил:
`curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"`

Ответ: `null`.

Это подтверждает, что локальная RTDB Emulator доступна на `127.0.0.1:9000`, namespace `demo-deadheat-restore` пустой и готов к тесту. Первое окно с эмулятором должно оставаться открытым.

Следующий этап — скопировать подтверждённый архив `/home/deadheatbackup/backups/deadheat-rtdb-20261217T031735Z.json.gz` с Linux-сервера на Windows ПК в `E:\\DeadHeatRestoreTest`. Оригинал на сервере не перемещать и не удалять. Перед копированием создать защищённую временную копию владельца `ubuntuuser` с правами 0600; затем уточнить SSH endpoint для скачивания на Windows. После копирования проверить SHA-256 против уже подтверждённого значения `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd` и gzip/JSON. Только при совпадении продолжить восстановление в локальный эмулятор.

Production Firebase, правила, backup service, архив оригинал и опубликованная игра не менялись.


### Archive staging command was run without variable assignments (2026-12-17)

Пользователь прислал вывод:
`ERROR: исходный архив не найден`
из условного блока, который использовал переменные `$src` и `$dst`.

В переданном терминальном вводе отсутствовали предшествующие строки:
`src="/home/deadheatbackup/backups/deadheat-rtdb-20261217T031735Z.json.gz"`
и
`dst="$HOME/deadheat-rtdb-20261217T031735Z.json.gz"`.

В Bash незаданные переменные в данном условии разворачиваются в пустые строки, поэтому `[ ! -f "$src" ]` проверила пустой путь и выдала ошибку. Это НЕ доказывает, что архив отсутствует; не было ни перемещения, ни удаления, ни перезаписи архива. Следующий шаг — повторить безопасный блок, начиная с явного присваивания обеих переменных, затем проверить source/destination и SHA-256. Оригинальный архив не менять.


### Archive safely staged on Ubuntu; checksums match (2026-12-17)

Пользователь подготовил временную копию архива на сервере:
- Original: `/home/deadheatbackup/backups/deadheat-rtdb-20261217T031735Z.json.gz`
- Copy: `/home/ubuntuuser/deadheat-rtdb-20261217T031735Z.json.gz`
- Permissions: `-rw-------` (0600), owner/group `ubuntuuser:ubuntuuser`
- Size: 1813 bytes.
- Both SHA-256 values exactly match:
`1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`.
- SSH server endpoint exposed by SSH_CONNECTION: `81.94.158.71:22`.

This confirms the temporary copy is byte-for-byte identical to the validated source archive. Original backup remains in the protected backup directory, not moved or deleted.

Next step: from Windows PowerShell, copy the temporary file using OpenSSH scp to:
`E:\\DeadHeatRestoreTest\\deadheat-rtdb-20261217T031735Z.json.gz`
Command:
`scp ubuntuuser@81.94.158.71:/home/ubuntuuser/deadheat-rtdb-20261217T031735Z.json.gz "E:\\DeadHeatRestoreTest\\deadheat-rtdb-20261217T031735Z.json.gz"`
SSH host-key verification may be prompted on first connection. User should verify/accept only if it matches the trusted server connection they normally use; password/passphrase should be entered only into their local SSH prompt, never pasted into chat. Do not remove the temporary server copy until Windows hash verification and restore test are complete.

The local RTDB Emulator remains running on `127.0.0.1:9000`, and the empty database check previously returned `null`. Restore has not yet been performed. Production database and published game are untouched.


### Archive hash command was entered in Ubuntu shell, not Windows PowerShell (2026-12-17)

Пользователь выполнил команду PowerShell:
`Get-FileHash "E:\\DeadHeatRestoreTest\\deadheat-rtdb-20261217T031735Z.json.gz" -Algorithm SHA256`
в окне SSH Ubuntu (приглашение `ubuntuuser@...`), где cmdlet `Get-FileHash` отсутствует. Получен ожидаемый ответ `command not found`.

Это не означает, что файл повреждён или что копирование завершилось: по этому выводу команда `scp` с Windows ещё не подтверждена. Не было никаких операций изменения или удаления архива. Серверный временный файл всё ещё подготовлен по предыдущей проверке:
`/home/ubuntuuser/deadheat-rtdb-20261217T031735Z.json.gz`, 1813 bytes, SHA-256 `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`.

Следующий шаг: открыть отдельное Windows PowerShell окно через Win+R -> powershell (не использовать Ubuntu SSH и не закрывать окно эмулятора), выполнить scp:
`scp ubuntuuser@81.94.158.71:/home/ubuntuuser/deadheat-rtdb-20261217T031735Z.json.gz "E:\\DeadHeatRestoreTest\\deadheat-rtdb-20261217T031735Z.json.gz"`
После успешного скачивания выполнить на Windows:
`Get-FileHash "E:\\DeadHeatRestoreTest\\deadheat-rtdb-20261217T031735Z.json.gz" -Algorithm SHA256`
и сравнить контрольную сумму с эталоном. Пароли/passphrases не присылать в чат.


### Archive downloaded to Windows; SHA-256 matches (2026-12-17)

Пользователь подтвердил на Windows PowerShell результат:
- File: `E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz`
- Algorithm: SHA256
- Hash: `1EE6028B048AD4A821861FB1C6A1A44091DF61C624BE74A92D56B62D5ACC4FFD`.

Эталонная SHA-256 исходного архива на сервере и временной копии: `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`. Суммы полностью совпадают (регистр шестнадцатеричных символов значения не имеет). Следовательно, скачанный архив идентичен проверенному серверному архиву. Файл передан на Windows успешно; исходник и временная копия на сервере пока не удаляются.

Следующий шаг:
1. Убедиться, что RTDB Emulator всё ещё работает (в отдельном окне `curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"`; ожидается `null`, если эмулятор не был остановлен и база ещё пустая).
2. Скачать restore script с рабочей ветки GitHub в `E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py`.
3. Убедиться, что Python launcher доступен (`py -3 --version`).
4. Запустить скрипт только после проверки всех трёх предусловий. Скрипт отправляет архив только в зашитый URL `http://127.0.0.1:9000/?ns=demo-deadheat-restore` и требует `--confirm-local-emulator`.

Production Firebase, правила, backup service, архивы на сервере и опубликованная игра не менялись.


### Local emulator still empty; archive transfer complete; next is restore-script prep (2026-12-17)

Пользователь повторно проверил локальный RTDB Emulator командой:
`curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"`
Ответ: `null`. Значит, эмулятор доступен, namespace `demo-deadheat-restore` остаётся пустым после успешного скачивания архива на Windows.

Windows archive path: `E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz`. Его SHA-256 ранее проверен и совпадает с серверной контрольной суммой `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`.

Следующий шаг: скачать restore script в `E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py` по immutable commit URL, чтобы не зависеть от branch name containing slash:
`https://raw.githubusercontent.com/ryitth/ryitth.github.io/ac8b4320d9d2a8e553f875ad76c971ec688ac737/restore_backup_to_local_emulator.py`
Затем проверить доступность Python Launcher командой `py -3 --version`. До запуска скрипта ещё раз проверить `curl` и убедиться, что он возвращает `null`. Restore script содержит жёстко заданный URL `http://127.0.0.1:9000/?ns=demo-deadheat-restore`, не принимает целевой URL из аргументов и требует флаг `--confirm-local-emulator`.

Никакой restore пока не выполнялся. Production Firebase, Rules, backup service, архивы на сервере и опубликованная игра не менялись.


### Restore script downloaded; Python 3.15.2 available (2026-12-17)

Пользователь выполнил скачивание скрипта через `curl.exe --fail --location --silent --show-error` из immutable commit URL в `E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py`; curl завершился без ошибки и вернул приглашение PowerShell.

Python Launcher проверен: `py -3 --version` → `Python 3.15.2`.

Повторно проверен исходный restore script из commit `ac8b4320d9d2a8e553f875ad76c971ec688ac737`: константа назначения захардкожена как `http://127.0.0.1:9000/?ns=demo-deadheat-restore`; нет CLI-параметра для изменения хоста/URL, токена или production mode; требуется `--confirm-local-emulator`; после PUT скрипт делает GET и сравнивает прочитанный JSON с исходным, затем печатает `RESTORE TEST PASSED` только при полном совпадении.

Перед запуском дать пользователю одну предохранительную PowerShell-последовательность: проверить оба файла существуют; сравнить SHA-256 архива с эталоном `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`; убедиться, что локальный emulator endpoint ещё отвечает `null`; только после этого выполнить `py -3` со скриптом, архивом и обязательным флагом.

На данный момент restore ещё не выполнялся. Production Firebase, Rules, backup service, архивы на сервере и опубликованная игра не менялись.


### Restore invocation not reached: PowerShell paste arrived in reverse order (2026-12-17)

Пользователь прислал результат многострочного PowerShell-блока, где строки пришли в обратном порядке: сначала `py -3 $script $archive --confirm-local-emulator`, а определения `$script`, `$archive`, `$expected` и последующие проверки — ниже. Поэтому на момент вызова переменные `$script` и `$archive` были пусты, Python Launcher получил `--confirm-local-emulator` как опцию самого интерпретатора и вывел `Unknown option: --confirm-local-emulator`. Далее проверка `$empty` также отработала на неинициализированном/непроверенном значении и выбросила сообщение о недоступности или непустой базе.

Это означает, что restore script не был запущен, HTTP PUT не выполнялся и данные в локальном эмуляторе не менялись. Ошибочное сообщение `эмулятор недоступен или база не пуста` не является достоверной проверкой состояния эмулятора, поскольку `$empty` не был установлен curl-проверкой в данном выполнении.

Следующий безопасный порядок без переменных и многострочных блоков:
1. Одной отдельной командой выполнить `curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"`; подтвердить ответ `null`.
2. Только после `null` отдельной командой запустить прямой вызов с literal paths: `py -3 "E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py" "E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz" --confirm-local-emulator`.

Restore script в commit `ac8b4320d9d2a8e553f875ad76c971ec688ac737` жёстко направляет запросы только на `http://127.0.0.1:9000/?ns=demo-deadheat-restore`; не принимает host/URL/token из CLI. Скрипт ещё не выполнился; production Firebase, Rules, backup service, архивы на сервере и игра не менялись.


### First restore attempt failed due missing .json on REST URL; script corrected (2026-12-17)

Пользователь запустил restore script с подтверждёнными входными файлами: архив прочитан; SHA-256 выведена и совпала с эталоном `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`; target — local emulator `127.0.0.1:9000`, namespace `demo-deadheat-restore`; скрипт получил `HTTP Error 400: Bad Request` на первом запросе PUT.

Анализ исходного файла обнаружил конкретную ошибку разработанного скрипта: `EMULATOR_URL` был `http://127.0.0.1:9000/?ns=demo-deadheat-restore`, без обязательного суффикса `.json`. Пользовательский empty-check ранее работал на `/.json?ns=...`. Официальная Firebase REST API документация прямо требует добавлять `.json` к REST endpoint; документация Emulator подтверждает `ns` namespace query. Sources: https://firebase.google.com/docs/reference/rest/database and https://firebase.google.com/docs/rules/unit-tests.

Скрипт исправлен в рабочей ветке: `EMULATOR_URL = "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"`. Patch commit: 81df07b6f9884b54f01f5a85c56c5da4e69fcf7c.

Важно: HTTP 400 произошёл в PUT-запросе, до успешной записи. Restore не завершился. Следующий шаг — сначала отдельной командой проверить, что GET на локальный `/.json?ns=demo-deadheat-restore` всё ещё возвращает `null`. Если не `null`, остановиться и не перезаписывать данные. Если `null`, скачать исправленный скрипт по immutable commit URL: https://raw.githubusercontent.com/ryitth/ryitth.github.io/81df07b6f9884b54f01f5a85c56c5da4e69fcf7c/restore_backup_to_local_emulator.py в тот же локальный путь и выполнить его после повторной проверки SHA-256 архива. Production Firebase, правила, backup service, архивы на сервере и опубликованная игра не затронуты.


### Empty test database reconfirmed after HTTP 400; corrected script ready (2026-12-17)

Пользователь повторно запросил локальный endpoint `http://127.0.0.1:9000/.json?ns=demo-deadheat-restore`. Ответ: `null`. Это подтверждает, что предыдущая неудачная попытка HTTP PUT не изменила базу.

Текущая версия `restore_backup_to_local_emulator.py` в рабочей ветке проверена: константа EMULATOR_URL содержит `http://127.0.0.1:9000/.json?ns=demo-deadheat-restore`. Точный код находится в commit `81df07b6f9884b54f01f5a85c56c5da4e69fcf7c`. Следующий шаг — скачать этот файл по immutable commit URL в `E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py`, повторно проверить SHA256 архива и затем запустить скрипт прямыми полными путями с `--confirm-local-emulator`. Не менять production данные.

Restore до сих пор не выполнен. Production Firebase, Rules, backup service, архивы на сервере и опубликованная игра не изменялись.


### Corrected restore script downloaded; backup hash reconfirmed (2026-12-17)

Пользователь скачал исправленный `restore_backup_to_local_emulator.py` с immutable commit `81df07b6f9884b54f01f5a85c56c5da4e69fcf7c` в `E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py`. Команда curl с `--fail --location --silent --show-error` завершилась без сообщения об ошибке.

Пользователь повторно проверил архив `E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz`: SHA256 `1EE6028B048AD4A821861FB1C6A1A44091DF61C624BE74A92D56B62D5ACC4FFD`, совпадает с серверным эталоном `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`.

Исправленная версия скрипта по содержимому commit проверена: URL ровно `http://127.0.0.1:9000/.json?ns=demo-deadheat-restore`; требует `--confirm-local-emulator`; выполняет PUT, затем GET, сравнивает прочитанный JSON с исходным. Никакого production endpoint нет.

Следующий шаг: отдельной командой повторить GET локального эмулятора и убедиться, что он возвращает `null`. Если да, отдельной короткой командой запустить:
`py -3 "E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py" "E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz" --confirm-local-emulator`

Restore ещё не подтверждён как успешный. Production Firebase, Rules, backup service, архивы на сервере и опубликованная игра не менялись.


### LOCAL RTDB RESTORE TEST PASSED (2026-12-17)

Пользователь выполнил финальный тест на Windows 10 с работающим локальным Firebase Realtime Database Emulator:

1. Предварительный GET `http://127.0.0.1:9000/.json?ns=demo-deadheat-restore` вернул `null`, то есть тестовый namespace был пуст непосредственно перед restore.
2. Запущен исправленный скрипт `restore_backup_to_local_emulator.py` с архивом `E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz` и обязательным флагом `--confirm-local-emulator`.
3. Скрипт вывел SHA-256 `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`, совпадающую с ранее проверенной суммой исходного backup на сервере и копии Windows.
4. Вывод скрипта:
   - `Target: LOCAL emulator 127.0.0.1:9000 (demo-deadheat-restore)`
   - `Uploading full JSON tree to the isolated emulator...`
   - `Read-back JSON matches the source archive.`
   - `RESTORE TEST PASSED`

ИТОГ: полный JSON backup успешно PUT-нут в локальный RTDB Emulator, затем GET-нут обратно, структурно сравнен с JSON исходного gzip-архива и совпал полностью. Это подтверждает целостность архива, корректность процедуры загрузки и обратного чтения в изолированном локальном эмуляторе.

ОГРАНИЧЕНИЯ: это не production restore и не тест реальной Firebase-инфраструктуры, Auth, production Security Rules, backup scheduling under failure, или совместимости текущей игры с содержимым базы. Не следует трактовать этот тест как проверку восстановления в production Firebase.

БЕЗОПАСНОСТЬ: использован только `127.0.0.1:9000`, namespace `demo-deadheat-restore`, Firebase CLI 15.40.0 и Java 21. Production Firebase, Rules, серверный backup service, основной и временный архивы на Ubuntu, `main`, опубликованная игра и игровые данные не изменялись. На момент этой записи локальный emulator, вероятно, всё ещё работает и держит загруженные данные в памяти; завершить процесс в первом окне PowerShell через Ctrl+C. После остановки не удалять архивы и не менять production конфигурации без отдельного согласования.


### Restart procedure after PC shutdown (2026-12-17)

Пользователь сообщил, что после перерыва выключал компьютер/всё окружение. Зафиксирован порядок возобновления локальной тестовой среды:
1. Файлы и установки на диске E: не должны требовать переустановки: `E:\DeadHeatRestoreTest`, Firebase CLI 15.40.0, JDK 21, downloaded emulator JAR, archive and restore script.
2. В новом PowerShell снова задать process env `FIREBASE_EMULATORS_PATH=E:\DeadHeatRestoreTest\emulator-cache`, перейти в `E:\DeadHeatRestoreTest` и запустить только Database Emulator с `--project demo-deadheat-restore`.
3. Во втором окне проверить `GET http://127.0.0.1:9000/.json?ns=demo-deadheat-restore`; после холодного старта ожидается `null`, так как emulator state хранится в памяти и не был экспортирован.
4. Снова выполнить restore из локального архива командой `py -3 ... restore_backup_to_local_emulator.py ... --confirm-local-emulator`; ожидать `RESTORE TEST PASSED`.
5. Для остановки нажимать Ctrl+C только в окне эмулятора.

Guide updated: 849734f3acff1bc88a10e17cc0042067baabe619.

Важно: повторное восстановление требуется именно для создания рабочей копии внутри новой сессии эмулятора; это не повторная установка программ и не production restore. Архив и скрипт хранятся на E:, серверные копии не трогать. No changes to production Firebase, Rules, backup service, main branch or live game.


### Local RTDB Emulator restarted successfully after PC shutdown (2026-12-17)

Пользователь снова запустил эмулятор в PowerShell из `E:\deadheatrestoretest` с `FIREBASE_EMULATORS_PATH` на E: и project ID `demo-deadheat-restore`.

Подтверждён вывод:
- `Starting emulators: database`;
- demo project ID распознан;
- `All emulators ready!`;
- Database Emulator `127.0.0.1:9000`;
- Hub `127.0.0.1:4400`.

CLI оставляет предупреждение о будущей Java 25 requirement для firebase-tools@16, но на закреплённой версии 15.40.0 запуск завершился успешно. Не требуется устанавливать Java 25 сейчас.

Следующий шаг — во втором окне PowerShell проверить пустоту новой сессии эмулятора командой `curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"`. Ожидается `null`. После этого повторно загрузить сохранённый локальный архив командой `py -3 "E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py" "E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz" --confirm-local-emulator` и получить `RESTORE TEST PASSED`.

На данном шаге эмулятор запущен, но backup в его новую сессию ещё не восстановлен. Production Firebase, Rules, backup service, main и опубликованная игра не менялись.


### Fresh emulator session confirmed empty before reloading backup (2026-12-17)

После повторного запуска RTDB Emulator после выключения ПК пользователь выполнил GET:
`curl.exe --fail --silent --show-error "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"`
Ответ: `null`. Значит, новая сессия эмулятора доступна и namespace пуст. Следующий шаг — повторно восстановить уже скачанный и проверенный архив из `E:\DeadHeatRestoreTest` командой:
`py -3 "E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py" "E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz" --confirm-local-emulator`
Ожидаемый результат `RESTORE TEST PASSED`. Это локальная тестовая загрузка, не production restore. Первое окно с эмулятором оставить открытым.


### Local backup restored again after PC restart — success (2026-12-17)

После перерыва/выключения Windows пользователь повторно:
1. Запустил локальный RTDB Emulator 15.40.0 на `127.0.0.1:9000`, project `demo-deadheat-restore`.
2. Проверил пустую новую сессию: GET `/.json?ns=demo-deadheat-restore` → `null`.
3. Выполнил restore script из `E:\DeadHeatRestoreTest\restore_backup_to_local_emulator.py` с архивом `E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz` и `--confirm-local-emulator`.
4. Получил полный результат:
   - Archive SHA-256: `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`
   - Target: LOCAL emulator `127.0.0.1:9000` (`demo-deadheat-restore`)
   - `Read-back JSON matches the source archive.`
   - `RESTORE TEST PASSED`

Это второй подтверждённый успешный restore в локальную emulator session, и первый после выключения/перезапуска ПК. Рабочая локальная копия данных снова находится в памяти текущего эмулятора. При следующем выключении/остановке эмулятора повторять запуск + restore по инструкции; архив и скрипт повторно скачивать не требуется.

Следующий логичный read-only этап работы над Dead Heat — изучить фактическую структуру восстановленного RTDB backup: определить корневые узлы, объём данных, модели профилей/матчей/экономики, наличие web/Telegram профилей и признаки конфликтующих идентичностей. Сначала анализировать только локальную emulator copy; не выполнять миграции, массовые записи, cleanup или изменения production Firebase Rules. Подготовить карту схемы и рисков как документацию в рабочей ветке, чтобы затем согласовать архитектуру единого аккаунта и серверной авторитетности на основе реальных данных.

Production Firebase, Rules, серверный backup service, основной и временный архивы Ubuntu, `main`, опубликованная игра и игровые данные не изменялись.


### Restored RTDB root structure inspected (2026-12-17)

Пользователь выполнил PowerShell inspection локальной восстановленной RTDB. Обнаружены верхнеуровневые узлы:
- `chat` — object
- `matches` — object
- `users` — object

Первая диагностическая команда ошибочно вывела `System.Object[]` вместо численного количества свойств, поскольку PowerShell развернул коллекцию `.PSObject.Properties.Count`. Количество записей и схему вложенных объектов пока нельзя считать установленными. Следующий запрос должен использовать `@($node.PSObject.Properties).Count` и выводить только число ключей и названия полей одной записи (без самих ключей/ID или значений), чтобы не раскрывать персональные данные.

Текущий этап — read-only инвентаризация восстановленной локальной копии. Никаких изменений базы не производить.


### First shape-only inventory of restored RTDB data (2026-12-17)

Пользователь выполнил read-only PowerShell inspection локальной restored emulator copy. Обнаружены верхнеуровневые узлы и количества дочерних записей:
- `/chat`: 42 entries; first sampled record has fields `at`, `n`, `p`, `t`.
- `/matches`: 3 entries; first sampled record has field `players`.
- `/users`: 11 entries; first sampled record has fields `lg`, `name`, `races`, `seen`, `tr`, `wins`, `z`.

Пользовательский PowerShell вывод не включал значения полей, только names/counts. Строка вывода полей имела случайно потерянную первую кириллическую букву (`оля примера` вместо `Поля примера`); это не влияет на извлечённые названия.

Это только предварительный снимок. Не подтверждено, что структура каждой записи одинакова, и не расшифрованы аббревиатуры `lg`, `tr`, `z`. Следующий шаг — read-only схема одного representative record для каждого узла: имя поля, PowerShell type, array/object child count, nested child field names (без значений, идентификаторов и имён пользователей). По результатам сопоставить поля с клиентским кодом `index.html`; не выводить личные данные и не менять RTDB.


### Map restored RTDB fields to the live client data model (source review, 2026-12-17)

Сопоставлены названия и типы полей из локальной restored RTDB с кодом `index.html` в `main` (blob SHA `d959d53bbdedd7d56e39ddb778c254990314843c`, 2,814 lines). Проверены участки `wf/wurl`, `myProfile`, `connect`, `beat`, `queue`, `submit`, `chatSend`, `chatList`.

**`/users/{pid}`**: первая выборка содержит 11 записей. Все поля первого образца напрямую совпадают с `beat()`:
- `name` — display name игрока (`S.name`, до 14 символов).
- `z` — имя зомби (`S.zname`, до 14 символов).
- `seen` — текущая отметка времени `Date.now()` в миллисекундах.
- `tr` — `S.trophies` (трофеи).
- `lg` — `league()` (номер лиги).
- `races` — `S.career.races`.
- `wins` — `S.career.wins`.
Ключ `{pid}` — идентификатор игрока, который клиент использует в URL `/users/` + `S.pid`. В браузере по умолчанию pid генерируется как `u` + timestamp/random suffix; Telegram `norm()` переопределяет его как `tg` + Telegram user ID. Это прямое объяснение того, почему web и Telegram могут создавать разные записи для одного человека, если их профили не привязаны.

**`/matches/{matchId}/players/{pid}`**: `queue()` пишет `myProfile()` в `/matches/{id}/players/{S.pid}`. Поля `id,name,cos,parts,muts,armed,tr,joinedAt` соответствуют возвращаемому `myProfile()`:
- `id` — `S.pid`;
- `name` — зомби-имя `S.zname` (это не user display name);
- `cos` — косметика;
- `parts` — `myParts()`;
- `muts` — активные мутации `S.mutsOn`;
- `armed` — состояние заряженных бустеров;
- `tr` — трофеи;
- `joinedAt` — время вступления в матч в миллисекундах.
В RTDB образце поле `players` — объект участников. Текущая выборка показала 3 match records; один sampled record содержит 1 player record. Не проверено, есть ли другие дополнительные ключи/результаты у двух других матчей.

**`/chat/{messageId}`**: `chatSend()` пишет объект `{n,p,t,at}`:
- `n` — display name отправителя;
- `p` — player ID;
- `t` — текст сообщения (до 140 символов);
- `at` — timestamp в миллисекундах.
В RTDB сейчас 42 chat records по пользовательской инвентаризации.

**Критический вывод:** текущая RTDB — это публичный игровой world snapshot, не полноценное хранилище аккаунтов. `/users` хранит только публичные live/leaderboard поля, а не баланс/инвентарь/профиль из `localStorage` или Telegram CloudStorage. Полный игровой профиль v2 хранится на клиенте в localStorage key `zomdash_v2`; Telegram additionally uses CloudStorage chunks `zd_c*` with metadata `zd_meta`. Следовательно, нельзя считать `/users` источником истинного баланса, инвентаря, покупок или общего профиля. `pid` split logic and independent storage show the legacy identity problem.

**Ограничения**: расшифровка подтверждена кодом клиента `main`, но фактические данные всех records ещё не инвентаризированы. Не читали/не раскрывали значения полей. Следующий шаг — агрегировать формы всех записей в `users`, `chat`, `matches` и вложенных `players/results` (только counts, property names, type names; без IDs/личных значений), чтобы выявить неполные и исторические варианты схемы. Только локальная restored emulator copy; никаких writes.


### Consistency check across all 11 `/users` records (2026-12-17)

Пользователь выполнил read-only PowerShell schema check на локальной restored emulator copy. Результат:
- Всего пользовательских записей: 11.
- 10 записей имеют одинаковый набор полей: `lg, name, races, seen, tr, wins, z`.
- 1 запись имеет набор полей: `lg, name, races, seen, tr, z` — поле `wins` отсутствует.
- Типы: `lg=Int32`, `name=String`, `races=Int32`, `seen=Int64`, `tr=Int32`, `wins=Int32` в 10 записях и `missing` в одной, `z=String`.

Это означает, что десять записей соответствуют текущей форме `beat()` в main, а одна запись структурно неполная относительно текущей схемы. В `beat()` код формирует поле `wins` из `S.career.wins` и отправляет patch на `/users/{pid}`. Причина отсутствия поля в одной записи не установлена: возможны старый формат записи или исторически неполная запись; нельзя автоматически исправлять её или считать запись мусором.

Следующий этап — read-only инвентаризация всех трёх `/matches`: посчитать записи `players` и `results` в каждом матче, определить схемы записей игроков и результатов, не выводя сами match IDs, player IDs, имена или значения. После этого проверить, совпадают ли ключи/идентификаторы в `players` и `results`, но только в агрегированном виде (число совпадений/расхождений).

No RTDB writes performed.


### Match inventory: three matches, one player each, no result nodes (2026-12-17)

Пользователь выполнил read-only PowerShell inventory локальной restored emulator copy:
- Всего `/matches`: 3 записи.
- В каждом из трёх матчей есть `players`: ровно 1 запись участника.
- Структура каждой из трёх player records одинаковая: `armed, care, cos, id, joinedAt, name, outfit, parts, tr`.
- Во всех трёх матчах узел `results` отсутствует.

Важное расхождение с текущим `main` (`index.html`, line 816 в текущем fetch): функция `myProfile()` сейчас формирует `id,name,cos,parts,muts,armed,tr,joinedAt`; восстановленные player records вместо `muts` содержат `care` и `outfit`. Это может означать, что архив записан другой/более старой версией клиента или другим кодовым путём, но без версионных метаданных нельзя утверждать точный источник. Требуется проверить упоминания `care`, `outfit`, `muts` и структуры `results` во всём исходнике и в старых Git history only as evidence; базу не менять.

Отсутствие `results` означает только, что в данных этих трёх матчей нет сохранённого узла результатов. Нельзя утверждать, что исходы матчей никогда не существовали где-либо ещё или что отсутствуют ставки/история в клиентских профилях. В текущем коде `submit()` отдельно записывает `{place,t,at}` в `/matches/{mid}/results/{pid}`.

Следующий этап: сопоставить legacy match player shape (`care`,`outfit`, no `muts`) с current client `myProfile()` and find any other write paths/old schema; separately aggregate, without values, total number of top-level fields in each match and count of extra nodes besides `players`/`results`. Read-only only.


### Correction: current main wraps myProfile() to add outfit and care (2026-12-17)

Дополнительная сверка текущего `index.html` обнаружила, что первоначальное объяснение отличий match player fields было неполным. Базовая `myProfile()` на line 816 выдаёт `muts`, а более поздние обёртки в том же файле расширяют запись:
- lines 1524–1525: `G.myProfile()` добавляет `outfit`;
- lines 2715–2718: ещё одна обёртка `G.myProfile()` добавляет `care` через `careSnapshot()`.
Следовательно, текущая ожидаемая запись игрока матча должна включать базовые `id,name,cos,parts,muts,armed,tr,joinedAt` и дополнения `outfit,care`. Фактически все три сохранённых match player records имеют `armed,care,cos,id,joinedAt,name,outfit,parts,tr`, то есть `muts` отсутствует во всех трёх.

Это не доказывает конкретную версию, сгенерировавшую записи. Возможные причины: старый клиент/исторический формат, либо пустое/непереданное поле на момент записи. В текущем `toLine()` (line 820) клиент использует `p.muts||[]`, что указывает на предусмотренный fallback при отсутствии `muts`; потому нельзя считать такие записи некорректными без дальнейшей проверки.

Результаты матчей: текущий `submit()` (line 882) пытается отдельно записать `/matches/{mid}/results/{pid}` с полями `{place,t,at}`, но все три архивных match records не содержат node `results`. Это означает отсутствие сохранённых результатов именно в этих трёх records, а не отсутствие истории вообще.

Следующий этап — исследовать все поля `matches` root (без выдачи IDs), затем агрегировать структуру вложенных player records и определить, есть ли какие-либо дополнительные child nodes кроме `players`. Дальше проанализировать localStorage profile schema and add-on extensions from code; live data remains read-only.


### Match participant references are consistent with `/users` (2026-12-17)

Пользователь выполнил read-only aggregation на локальной restored emulator copy:
- Участников в трёх матчах: 3.
- Все 3 participant keys присутствуют среди ключей `/users`.
- Внутренний `players` record field `id` совпадает с ключом participant record во всех 3 случаях.
- Несовпадений: 0.

Это подтверждает referential consistency между `/matches/*/players/*` и `/users/*` для данных трёх матчей. Это не доказывает глобальную уникальность player identity, не подтверждает связь web и Telegram аккаунтов и не доказывает, что `/users` хранит полный игровой профиль.

Следующий read-only шаг — агрегировать префиксы ID без самих ID (категории `tg`, `u`, other) для 11 users и трёх match participant snapshots, а также проверить совпадение `players.name` с `users.z` для связанной записи. `players.name` соответствует zombie name `S.zname`, `users.z` также соответствует `S.zname` в current client `beat()`. Вывести только category counts и equality counts, без идентификаторов или имён. No writes.


### Identity-prefix distribution and match-name consistency (2026-12-17)

Пользователь выполнил read-only aggregation на локальной restored emulator copy:
- `/users`: 11 записей: `tg` prefix = 1; `u` prefix = 3; other prefixes = 7.
- `/matches/*/players/*`: 3 records: `tg` prefix = 3; `u` = 0; other = 0.
- Player `name` equals linked `/users/{id}.z` in all 3 cases (3 matches, 0 diffs, 0 missing users).

Интерпретация: все три сохранённых match player records ссылаются на Telegram-style IDs, и для каждого найдена соответствующая public user record. Поскольку среди `/users` только одна `tg` entry, есть сильное предположение, что все три match records относятся к одному Telegram ID, но число уникальных participant keys ещё не проверено. Следующая проверка — только количество уникальных ID среди этих трёх матчевых записей и число повторных участий, не выводить сами IDs.

Категория `other` (7 user records) не соответствует известным текущим генераторам `u...` browser и `tg...` Telegram. Её происхождение не установлено; не объявлять эти записи мусором, старым форматом или ошибочными без further code/history evidence. Возможно, historical IDs from previous releases or manually set identities; remain hypothesis only.

Следующий шаг: посчитать уникальные player keys across 3 match records and frequency histogram, without showing any key. Then perform broad schema inventory of each `/users` profile property names only (already all seven fields consistent except one missing `wins`) and check user IDs prefix categories / lengths without values only if useful. No DB writes.


### Unique match participant ID count (2026-12-17)

Пользователь выполнил read-only aggregation на локальной копии RTDB Emulator:
- Всего match participant records: 3.
- Уникальных participant IDs: 1.
- Participant ID встречается в 3 матчах (frequency group count > 1: 1; frequency group count = 1: 0).
- В предыдущей проверке все 3 IDs имели `tg` prefix; каждый participant key существовал в `/users`, а `players.name` совпадал с соответствующим `users.z`.

Вывод: все три сохранённые записи об участии относятся к одному и тому же Telegram-style player ID; это один и тот же идентификатор во всех трёх матчах, а не три разных участника. Это подтверждает повторное участие одного ID в трёх сохранённых match records, но не устанавливает физическую личность пользователя. Каждый из трёх матчей содержит только одну participant record; `/results` в этих трёх матчах отсутствует согласно предыдущей инвентаризации. Нельзя делать вывод, что матчи завершились успешно или что в полном игровом мире не было других игроков.

Проверка выполнялась только GET/read на локальной копии восстановленного архива. Production RTDB не изменялась. Следующий логичный анализ — исследовать временные поля `joinedAt` и `at` (если есть) и остальные метаданные матчей, не раскрывая IDs/имена; затем сопоставить с кодом создания и очистки матчей, чтобы понять, почему в архив попали три одноучастниковых записи. Не исправлять и не удалять данные.


### Match top-level field inventory (2026-12-17)

Пользователь выполнил read-only проверку трёх архивных записей в локальном RTDB Emulator. В каждой записи `matches/{id}` на верхнем уровне обнаружено только одно поле: `players` (object). Других полей верхнего уровня в каждой из трёх записей нет. Следовательно, в этих трёх снимках отсутствуют top-level metadata-поля матча (например, creation/start/end/status) и `results`; нельзя по этим записям определить время создания/завершения или статус матча. Это наблюдение относится только к трём записям восстановленного архива, а не ко всей истории игры.

Вложенные `players`-объекты уже инвентаризированы ранее; следующая безопасная проверка — сравнить типы и наличие полей внутри этих трёх player snapshots, особенно `joinedAt` и прочих потенциальных временных полей, не выводя персональные значения или IDs. Никаких записей не изменяли.


### `joinedAt` field: type and source-code origin (2026-12-17)

Локальная копия архива: во всех трёх match participant snapshots присутствует `joinedAt` типа Int64; набор полей и типов во всех трёх одинаковый: `armed` (object), `care` (object), `cos` (object), `id` (string), `joinedAt` (Int64), `name` (string), `outfit` (object), `parts` (object), `tr` (Int32).

Проверка исходника `main/index.html` (blob SHA `d959d53bbdedd7d56e39ddb778c254990314843c`): `myProfile()` создаёт поле `joinedAt:Date.now()`. `queue()` записывает снимок `myProfile()` в `/matches/{id}/players/{S.pid}` через `wput`. `toLine()` использует `joinedAt` для сортировки и отбора участников по времени. Следовательно, это клиентская временная метка в миллисекундах Unix epoch, сформированная часами устройства клиента; она полезна для приблизительной временной реконструкции, но не является доверенным серверным временем и может зависеть от часов/изменения времени на устройстве. Структурные типы объектов `care` и `outfit` добавлены последующими надстройками профиля, см. предыдущие заметки аудита.

Следующий безопасный шаг — вывести только количество уникальных `joinedAt` и крайние значения в UTC из локального эмулятора, не раскрывая IDs и имена. Не изменять данные.


### Three `joinedAt` timestamps: time clustering and queue implementation (2026-12-17)

Пользователь получил из локального RTDB Emulator: 3 `joinedAt` values, все уникальны; earliest UTC `2026-12-15 13:40:07`, latest UTC `2026-12-15 13:40:29` — диапазон 22 секунды. Все три match records относятся к одному participant ID (Telegram-style), по одному player snapshot в каждой.

Дополнительно повторно проверен актуальный `main/index.html` (blob SHA `d959d53bbdedd7d56e39ddb778c254990314843c`): `BUCKET=60000` (60 секунд), `MINW=15000` (15 секунд), `LANES=5`. `bucket()` берёт `Math.floor(Date.now()/BUCKET)` и сдвигает bucket вперёд, если до границы осталось менее 15 секунд. `queue()` получает roster для базового ключа `m${b}`; если в `players` уже 5 записей, перебирает альтернативные ключи с суффиксами `o2`…`o6`, затем выполняет PUT только для `/players/${S.pid}`. `joinedAt` создаётся внутри `myProfile()` при формировании PUT payload, то есть несколько секунд после вычисления bucket возможно пересечение временной границы между выбором match key и timestamp.

Важная неопределённость: все три `joinedAt` лежат в пределах 22 секунд, поэтому для объяснения трёх разных match records нужно проверить фактическую форму обезличенных match keys и соответствие их bucket числу времени. Код очереди при обычном сценарии выбирает другой суффикс, только если предыдущий roster уже содержит LANES=5 записей; но сейчас в каждой из трёх сохранённых записей имеется только один participant. Пока не установлено, что происходило в момент исходных PUT: возможны различия между deployed-кодом и `main`, временная граница при задержке чтения, конкурирующая запись/изменения данных либо иная история происхождения записей. Это гипотезы, не выводы.

Следующий шаг — read-only проверка только обезличенной структуры match keys: количество различных базовых bucket-ключей, суффикс (base/o2/o3…), соответствие ключа bucket-логике и число player records. Не выводить сами keys, IDs или имена; не менять данные.


### Match key structure vs current bucket calculation (2026-12-17)

Пользователь выполнил обезличенную read-only проверку трёх архивных match records. Получено: `MATCH RECORDS=3`, `UNIQUE BASE BUCKETS=3`, `SLOT TYPES: base=3`, `TOTAL PLAYER RECORDS=3`. Все ключи имеют базовый формат `m<number>` (ни один не является overflow-слотом `oN`). Для каждого вычисленный `Delta = key numeric suffix - expected bucket from joinedAt` оказался большим и разным: 194712049, 194712050, 194712053 (по одному случаю каждого значения).

Интерпретация: эти три записи — три различных базовых match keys, а не три overflow slots одного заполненного матча. При этом абсолютная числовая часть ключей не совпадает с ожидаемым `bucket()` для `joinedAt`, если применять текущие параметры `BUCKET=60000`, `MINW=15000` из `main`. Разброс Delta в 4 единицы между записями требует отдельной проверки относительных различий ключей и ожидаемых bucket-значений; пока нельзя уверенно заключить, откуда взялось абсолютное смещение. Возможные причины (другая версия кода/формат ключа/другая временная логика/ошибка исходного предположения) остаются гипотезами. Не считать текущий `main` доказанным источником этих архивных записей.

Следующий шаг: упорядочить три записи по `joinedAt` и сравнить только относительные смещения numeric match key и рассчитанного bucket, выводя offsets от минимального значения, без исходных keys, ID или имён. Это позволит понять, согласуются ли интервалы между match keys с текущей bucket-логикой. Данные не изменялись.


### Historical matchmaking version identified for 2026-12-15 records (2026-12-17)

Важная коррекция предыдущей заметки `Match key structure vs current bucket calculation`: сравнение `match key` с `joinedAt` там было выполнено по текущим параметрам `BUCKET=60000`, `MINW=15000`, но это НЕ исторические параметры кода на момент формирования данных 2026-12-15. Поэтому вывод о несовпадении с логикой игры по той проверке был преждевременным.

GitHub history (main): commit `6dbb2ba2f21fb34ebd806dbc1ef20455d6` от `2026-12-15T13:37:50Z` добавил `index.html` (blob SHA `609f1df37852c21cd14dd30b405ff88870d0035c`). В этом историческом файле обнаружены `BUCKET=12000`, `MINW=4000`, `CUT=1200`; `bucket()` выполняет `floor(Date.now()/BUCKET)` и сдвигает b на +1 при остатке до конца bucket меньше 4000 ms. `queue()` делает `const b=bucket()`, формирует ключ `m${b}` (overflow suffix при заполненных 5 местах), затем после асинхронного GET делает `wput(...,myProfile())`; `myProfile()` устанавливает `joinedAt:Date.now()` позже, чем был выбран b. GitHub history также показывает коммит `032fe72...` от 13:38:07Z, удаливший отдельный legacy-файл, без изменения `index.html` в этом коммите. Три наблюдаемые `joinedAt` датированы 13:40 UTC, то есть примерно через 2 минуты после загрузки этого `index.html`; связь с этим историческим файлом правдоподобна, но без подтверждения конкретной GitHub Pages deployment/cache version не считается доказанной.

Следующий расчёт должен применять исторические BUCKET=12000 и MINW=4000 к точным joinedAt миллисекундам каждого архива и сравнить ожидаемые относительные bucket offsets с фактическими key offsets (0,1,4). При предыдущей округлённой сводке времена отображались с точностью до секунды; для анализа использовать точные значения. Не менять production или архив.


### Historical 8-second bucket alignment discovered (2026-12-17)

По данным трёх архивных match records и предыдущих вычислений (точные `joinedAt` phases modulo 12000: 7189, 7953, 5900 ms; relative joinedAt: 0, 764, 22711 ms; actual match key offsets: 0, 1, 4), сопоставление с 12-second/4-second look-ahead даёт expected offsets 0,0,2 и differences 0,1,2. Но абсолютный match key numerically is close to Unix milliseconds / 8000. С учётом уже измеренного для первой записи абсолютного разрыва относительно 60-second bucket (key - expected60 bucket = 194712049), можно восстановить: first key = floor(joinedAt/8000)-1; second key = floor(joinedAt/8000); third key = floor(joinedAt/8000). То есть relative floor(Unix ms / 8000) offsets are 0,0,3, matching actual keys after a constant -1 shift for record 1; absolute offsets are respectively -1,0,0.

В истории `main` ранее существовала matchmaking-версия `BUCKET=8000, MINW=0` (commit `ebcf16fa97208dd31def63709768aba7f3ef2f2b` diff показывает удаление этих параметров при смене на `BUCKET=60000`, `MINW=15000`). В то же время `index.html`, загруженный 2026-12-15 13:37:50 UTC (commit `6dbb2ba2f21fb34ebd806dbc1ef20455d6`), содержал `BUCKET=12000`, `MINW=4000`. Данные `joinedAt` сформированы около 13:40 UTC. Возможная гипотеза: один или несколько клиентов могли продолжать работать на ранее загруженном JavaScript 8-second build (stale tab/webview/cache), тогда как новый опубликованный файл уже имел 12-second build. Для первой записи также возможна задержка между выбором bucket в `queue()` и фактическим `joinedAt` внутри `myProfile()`; это могло пересечь границу 8-second bucket. Но точное равенство для записей 2 и 3 и различие первой требуют дополнительной проверки. Мы не можем утверждать, какая именно версия реально выполнялась на клиенте в момент каждого запроса.

Следующий контрольный тест — вывести абсолютный offset `match key numeric suffix - floor(joinedAt/8000)` в хронологическом порядке (должно независимо подтвердить вычисление -1,0,0). Без вывода самих keys/IDs/names. Не менять production или архив.


### Confirmed 8-second bucket offsets and likely async-boundary explanation (2026-12-17)

Пользователь подтвердил точный обезличенный расчёт: для трёх архивных записей `match key numeric suffix - floor(joinedAt/8000)` равен соответственно `-1`, `0`, `0` (в хронологическом порядке). Разница временных меток: 0 ms, 764 ms, 22,711 ms от первой; фазы `joinedAt % 12000`: 7189, 7953, 5900 ms. Относительные фактические key offsets: 0,1,4. Это совместимо с 8-second bucket IDs: между записями 2 и 3 floor(Unix ms/8000) увеличивается на 3; первая запись имеет ключ на один bucket меньше `floor(joinedAt/8000)`.

В исходнике исторической реализации 8s queue (`queue()`): сначала `const b=bucket()`, затем awaited GET `/matches/${id}/players`, затем PUT payload, где `myProfile()` вычисляет `joinedAt:Date.now()`. Поэтому возможен race across bucket boundary: если GET занял более ~811 ms для первой записи (её `joinedAt % 8000 = 7189`, до следующей границы 811 ms), `b` мог быть вычислен до границы, а `joinedAt` — после; это точно даёт observed offset `-1`. Во второй записи фаза 7953 ms (до границы всего 47 ms), но offset=0, что указывает, что её bucket calculation и timestamp остались в одном bucket (либо ключ/время были получены в другом относительном порядке); третья также имеет offset=0. Это plausible mechanism, not proven request timing.

Общий вывод: три архивные записи хорошо согласуются с тем, что их match IDs формировались по 8-second bucket scheme; первая содержит возможный single-bucket lag из-за асинхронного GET до `myProfile()`. Это не доказывает, что все клиенты исполняли конкретную 8s build, не доказывает длительность GET, и не устанавливает пользователя/устройство. Исторический GitHub файл от 13:37:50 UTC имеет 12s/4s настройки, тогда как история main показывает более ранний 8s вариант; stale cached tab/WebView или иная опубликованная/локальная версия остаются возможными, но не подтверждёнными. Данные не изменялись.

Следующий безопасный шаг — установить точную хронологию GitHub файлов и deploy-related evidence вокруг 2026-12-15 13:08–13:40 UTC (без production write), чтобы понять, какие версии могли быть доступны клиентам. Не утверждать, какая версия реально исполнялась, пока нет deployment/runtime evidence.


### Correction: 8-second queue explicitly probes the previous bucket (2026-12-17)

Further inspection of `index.html` at commit `804aca67df6acd460b230f147d4525d0a907d9cc` (created 2026-12-15 13:04:11 UTC; blob SHA `ad1a84d22ce1811d40f38b7c9a4731d0c248eff5`) found a more direct possible explanation for observed offset -1 than simple network latency. This version has `BUCKET=8000`, `MINW=0`, `CUT=0`, `MATCH_GRACE=1000`; `bucket()` is `floor(Date.now()/BUCKET)` and `matchStart(b)=(b+1)*BUCKET+MATCH_GRACE`. Its `queue()` intentionally probes both `[cur-1,cur]`, skips a candidate only if its scheduled start is not in the future, and prefers a non-full previous bucket with existing players; if both candidate rosters are empty, the initial `chosen` assignment can remain `cur-1` because the empty-current branch only assigns when `!chosen`. Thus, for roughly the first 1 second after a bucket boundary, the previous bucket may be selected by design, even when it is empty. This could produce match key offset -1 without requiring a slow Firebase GET.

This supersedes the earlier emphasis on GET latency as the main explanation for record 1. GET latency remains another possible contributor because key selection precedes the awaited GET and `myProfile().joinedAt`, but the explicit previous-bucket selection logic is a directly observed source-code mechanism and should be tested first. To assess whether the first participant timestamp is in the first 1-second grace interval after an 8-second boundary, calculate `joinedAt % 8000` exactly; if it is <=1000 ms, it is compatible with the code's previous-bucket grace path, although the exact selected candidate still depends on prior roster contents at request time. The actual live browser/Telegram runtime version remains unproven: repository history shows 8-second code at 13:04:11, 60-second code at 13:08:15 (`ebcf16...`), and 12-second code uploaded at 13:37:50 (`6dbb2...`); the archived joinedAt records are around 13:40 UTC. Cached clients remain a plausible but unconfirmed explanation.


### Exact 8-second phase output; clarify grace-window interpretation (2026-12-17)

Пользователь подтвердил значения из локального эмулятора: в хронологическом порядке `joinedAt % 8000` равны 7189, 7953, 5900 ms; offsets `match key - floor(joinedAt/8000)` равны -1, 0, 0.

Важная интерпретационная поправка: значение 7189 ms — это 7.189 секунды после начала 8-second bucket и 811 ms ДО следующей границы, а не 811 ms после начала bucket. Следовательно, одно лишь условие старого кода `matchStart(cur-1) > now` (предыдущий bucket допускается в первую 1 секунду после начала текущего bucket) не объясняет offset -1, если брать `now` в тот же момент, что `joinedAt`. Для возможного offset -1 нужно учитывать расхождение времени: `queue()` вычисляет `cur` в начале функции, а затем делает один или несколько awaited GET до `myProfile().joinedAt`. Если выбор `cur` произошёл до границы, а `joinedAt` после неё, key может отставать на 1. Вариант выбора `cur-1` в grace path возможен только при вычислении `now` в первой секунде текущего bucket и зависит от состояния roster предыдущего/текущего кандидатов; точную ветку для первой записи нельзя установить по одному `joinedAt`.

Две другие метки показывают фазы 7953 ms (47 ms до границы) и 5900 ms; их ключи совпадают с floor(Unix ms/8000). Вывод: observed offsets strongly match 8-second key generation, но точная причина offset -1 не установлена. Нельзя называть timestamp доказательством stale cache/конкретного клиента; исторические commit dates не дают доказательства фактической runtime версии или GitHub Pages deployment для конкретных пользователей. Production и архив не изменялись.


### Historical deployment evidence limitation (2026-12-17)

Проверены GitHub Actions workflow runs для исторических коммитов `804aca67...` (8s logic), `ebcf16fa...` (60s logic) и `6dbb2ba2...` (12s logic), event=`push`: для всех трёх найдено 0 workflow runs. Это означает только, что в Actions не найдено push-triggered workflow execution по этим SHA. Это не опровергает GitHub Pages built-in deployment через настройку публикации ветки, поскольку он может работать без пользовательского Actions workflow.

Хронология коммитов main: `804aca67...` 2026-12-15 13:04:11 UTC содержит 8s bucket + 1s grace; `ebcf16fa...` 13:08:15 UTC меняет параметры на 60s/15s; `6dbb2ba2...` 13:37:50 UTC загружает `index.html` с 12s/4s. Архивные `joinedAt` — около 13:40:07–13:40:29 UTC. Ключи трёх архивных записей численно совпадают с 8-second bucket model (offsets -1,0,0), что указывает на вероятное выполнение 8s-логики на клиенте в тот момент. Один из возможных путей — старая вкладка/Telegram WebView с ранее загруженным JS; фактическая версия клиента/deployed page и точный момент выполнения запроса не наблюдались и остаются недоказанными.


### Unknown-format user IDs cross-checked against chat senders (2026-12-17)

Пользователь выполнил read-only aggregation на локальном RTDB Emulator:
- `/users`: 11 записей.
- IDs с неизвестным форматом (не `tg*` и не `u*`): 7.
- Из этих 7 IDs встречаются в `chat.p`: 4; не встречаются в 42 проверенных сообщениях: 3.
- `/chat`: 42 сообщения; у всех 42 присутствует sender field `p`.
- Уникальных chat senders: 7; все 7 sender IDs имеют соответствующую запись в `/users` (0 sender IDs without user record).
- Типы sender IDs: `other=4`, `tg=1`, `u=2`.

Вывод: 4 неизвестных формата ID имеют подтверждённое использование в чате, следовательно, это не просто неиспользуемые записи users. Оставшиеся 3 unknown IDs не встретились среди отправителей именно этих 42 архивных сообщений; это не доказывает, что они никогда не использовались. Все отправители сообщений сопоставляются с user records. Не классифицировать неизвестные ID как повреждённые или удалять их; следующий шаг — обезличенно сопоставить частоту и временной диапазон сообщений каждого из четырёх unknown senders с `users.seen` (и при возможности `races/tr`), не выводя IDs, имена или текст сообщений.

Проверка читала только локальную копию восстановленного архива; production RTDB не изменялась.


### Activity timeline for four unknown-format user profiles (2026-12-17)

Пользователь получил обезличенную сводку по 4 unknown-format `/users` records, имеющим sender match в `/chat` (все timestamps UTC):

- Profile #1: 12 chat messages; first `2026-12-13 13:27:51`; last chat `2026-12-15 07:54:38`; `/users.seen=2026-12-15 13:38:35`; `races=54`; `tr=0`.
- Profile #2: 1 message at `2026-12-15 18:46:40`; `/users.seen=2026-12-15 18:52:18`; `races=54`; `tr=0`.
- Profile #3: 4 messages from `2026-12-15 18:46:30` to `18:46:45`; `/users.seen=2026-12-15 18:51:38`; `races=61`; `tr=0`.
- Profile #4: 9 messages from `2026-12-13 13:08:30` to `13:10:00`; `/users.seen=2026-12-13 13:26:56`; `races=43`; `tr=55`.

Выводы: все четыре unknown-format IDs имели наблюдаемую активность в чате и значимые значения `races`, а один также имеет 55 trophies. Их нельзя считать мусорными/неиспользуемыми и нельзя удалять. Profile #1 был активен по `seen` в 13:38:35 UTC 15 декабря — за ~92 секунды до earliest `joinedAt` трёх архивных match snapshots в 13:40:07 UTC, но сами match snapshots относятся к единственному Telegram-style ID, а не установлено, что этот unknown profile связан с ним. Profiles #2 and #3 писали почти одновременно вечером 15 декабря, но их разные IDs не доказывают, что это один человек или две отдельные физические персоны. Поле `seen` отражает heartbeat, а не гарантированную дату последнего игрового действия; `races`/`tr` — клиентские значения, записанные `beat()` в `/users`, не серверно подтверждённая статистика. Чатовые at timestamps тоже создаются клиентом.

Следующий безопасный шаг — определить exact format/length/character classes и prefix distribution of all 11 user keys, сгруппировать unknown IDs только по типу и длине, а затем сравнить с точным `S.pid` generation в различных исторических версиях `index.html` и add-on scripts. Не выводить сами IDs, не объединять профили и не изменять данные.


### Unknown-format 28-char IDs strongly match temporary Firebase Anonymous Auth IDs (2026-12-17)

Структурная проверка пользователя: все 7 unknown-format `/users` keys имеют длину ровно 28 символов и класс `lowercase-alphanumeric`.

Сопоставлено с историческим кодом `main/index.html`:
- Commit `f5a82e9e5a4dca781f480266e89c7bf340bc5102`, created `2026-12-13T13:05:09Z`, добавил Firebase Anonymous Auth: POST на `identitytoolkit.googleapis.com/v1/accounts:signUp`; `accept(d)` выбирает `d.localId || d.user_id`; `dhAuthInit()` возвращает `DH_AUTH.uid`; startup присваивает `S.pid=await DH_AUTH.ready; save()`; `wurl()` добавляет Firebase ID token в запрос. Это означает, что во время этой версии game player key становился Firebase Auth anonymous UID (Firebase-generated localId), а не префиксным `u...` или Telegram `tg...`.
- Commit `a60a766724a8b6c8934321ef680adbb0b251332f`, created `2026-12-13T13:26:22Z`, удалил этот Auth код, вернув client IDs к обычному `u...` и Telegram `tg...`.
- Commit `6dbb2ba2f21fb34ebd806dbc1ef20455d6`, created `2026-12-15T13:37:50Z`, загружает `index.html`, в котором исторически подтверждены `FIREBASE_AUTH_STORE`, `DH_AUTH`, `S.pid=await DH_AUTH.ready` и Firebase Auth startup.
- Commit `bbffe32f9bee6756c2989c67474f17bf4af2dcb0`, created `2026-12-15T18:51:49Z`, удаляет Auth код, `S.pid=await DH_AUTH.ready` и auth token query; возвращает обычную client-side identity.

Эти временные окна согласуются с частью наблюдаемой активности unknown IDs: profile #4 чатился 2026-12-13 13:08–13:10 и имел `/users.seen` 13:26:56 (около границы удаления auth commit); profile #1 имел `seen` 2026-12-15 13:38:35 (после upload auth-enabled file в 13:37:50); profiles #2/#3 чатились 2026-12-15 18:46 и имели `seen` 18:51:38/18:52:18 (около auth removal commit 18:51:49). Это очень сильное соответствие коду и временной шкале, но не является побайтным подтверждением Firebase Auth UID: в доступном архиве нет Firebase Auth user records/token metadata, а commit time не устанавливает момент, когда конкретный browser/Telegram WebView загрузил новую страницу. Оставшиеся три unknown IDs без chat sender activity также могут происходить из auth windows, но их timestamps пока не сопоставлены.

Рабочая гипотеза с высокой уверенностью: 28-character unknown IDs были созданы именно временной Firebase Anonymous Auth интеграцией, которая кратковременно присутствовала в `index.html` 13 декабря и 15 декабря. Эти записи нельзя автоматически привязывать к `tg` IDs или считать отдельными/объединёнными игроками без auth-provider evidence. Не удалять; не выполнять merges. Следующий шаг — обезличенно посмотреть все 7 профилей в порядке `seen` и проверить, попадают ли три без chat activity в эти auth-enabled периоды.


### Complete timeline of all seven unknown-format user IDs (2026-12-17)

Пользователь получил обезличенную сводку по всем 7 `/users` keys, не начинающимся на `tg` или `u`, отсортированную по `seen` (UTC):

| Ряд | Last seen (`users.seen`) | Chat messages | races | trophies |
|---:|---|---:|---:|---:|
| 1 | 2026-12-13 13:26:56 | 9 | 43 | 55 |
| 2 | 2026-12-15 13:38:35 | 12 | 54 | 0 |
| 3 | 2026-12-15 13:40:49 | 0 | 54 | 0 |
| 4 | 2026-12-15 18:51:38 | 4 | 61 | 0 |
| 5 | 2026-12-15 18:52:18 | 1 | 54 | 0 |
| 6 | 2026-12-15 19:32:08 | 0 | 61 | 0 |
| 7 | 2026-12-16 08:42:36 | 0 | 56 | 0 |

All 7 keys had length 28 and lowercase alphanumeric format. All 7 have nonzero `races` field (43–61); 4 have chat messages, 3 do not. One has 55 trophies. Therefore all 7 records contain indicators of historical game activity; lack of chat activity for 3 does not make them unused/garbage.

Context: historical `index.html` commit `f5a82e9...` on 2026-12-13 added Firebase Anonymous Auth (`signUp`, then `S.pid=DH_AUTH.uid`, persisted refresh token); commit `a60a766...` on 2026-12-13 removed it; commit `6dbb2ba...` on 2026-12-15 13:37:50 reintroduced the Auth-enabled build; commit `bbffe32...` on 2026-12-15 18:51:49 removed it again. The observations include last-seen values after the second removal (profiles #5 at +29 seconds, #6 at +40 minutes, #7 next day). This is compatible with already-open browser/Telegram WebView contexts continuing to execute earlier Auth-enabled JavaScript and refresh persisted auth sessions. However, `seen` is written by the client's periodic `beat()` every 20s and is not an account-creation timestamp; a cached/stale script is plausible, not proven.

Important code nuance: in the Firebase Auth-enabled `f5a82e9...` change, the `norm(d)` line assigning `pid='tg'+TGU.id` was removed, and startup later assigned `S.pid=await DH_AUTH.ready`. Thus clients running that build would use the Firebase anonymous UID as `S.pid` even inside Telegram rather than the normal Telegram-prefixed ID. That creates a credible pathway for a single person/platform identity to appear under a Firebase UID during that build and under `tg...` after Auth was removed, but this cannot be resolved by current archive fields alone.

Interpretation limits: `races` and `trophies` are client-originated `/users` heartbeat summary fields, not server-validated evidence of completed races or rewards; `chat.at` and `users.seen` are also client timestamps. The seven unknown IDs must be preserved as separate legacy identities pending further evidence. Do not merge any with `tg...` or `u...`, and do not delete any. A migration later should include a manual/account-link proof step and treat these legacy Firebase UIDs as candidate accounts, not known aliases.

Next safe analysis: inspect the structure and fields of all seven user records and compare only field presence/types, plus whether there are correlations between identical `races`, `tr`, and heartbeat time. Avoid outputting IDs/names and do not modify data.


### Follow-up note: all seven legacy identities show nonzero client races counter (2026-12-17)

The full seven-profile timeline supplied by user confirms `races` is nonzero for every unknown-format ID (values 43, 54, 54, 61, 54, 61, 56). Three have no chat messages but still have `races` summary values. These `races` values are written by client `beat()` and are not server-validated, so describe them as client-reported activity indicators, not independently verified race completions. Profile #3 `seen=2026-12-15 13:40:49 UTC` is close to the archived single Telegram-style ID match snapshots (`joinedAt` 13:40:07–13:40:29), but no identity link is present. All 7 remain separate candidate legacy identities; don't merge/delete.

Worklog updated in branch only; no production changes.


### Seven legacy `/users` records have identical presence-schema (2026-12-17)

Пользователь получил из локального RTDB Emulator результат schema inventory: все 7 unknown-format records имеют ровно 7 полей и одинаковые типы: `lg:Number`, `name:String`, `races:Number`, `seen:Number`, `tr:Number`, `wins:Number`, `z:String`. Все поля присутствуют во всех семи записях.

Сопоставление с `index.html` `beat()` (текущий main и исторические версии, где функция присутствует): функция создаёт объект `rec={name,z,seen,tr,lg,races,wins}` и PATCH-ит `/users/{S.pid}`. Поля и типы полностью совпадают с наблюдаемой схемой. Это указывает, что данные семи записей — стандартные публичные presence/leaderboard summaries, записанные `beat()`, а не полноценные игровыe профили (в них нет `gold`, `cry`, `xp`, `inv`, `installed`, `bets`, `ledger` и других полей личного профиля). Полный игровой state в проверенной архитектуре хранится в браузерном localStorage и Telegram CloudStorage, а не в `/users`.

Следствие для миграции: 7 legacy `users` keys подтверждают существование identity/presence records с клиентскими сводными counters, но сами по себе не дают содержимого игровых аккаунтов для переноса. `races`, `wins`, `tr`, `lg`, `seen` — client-originated публичные summary values, не authoritative ledger. Не переносить их в новый verified profile как достоверные активы/награды без сверки с источником полного профиля и доказательства владения identity. Не сливать с `tg`/`u` IDs и не удалять.

Следующий безопасный шаг — проверить, есть ли среди `tg`/`u` public users записи с таким же отображаемым сочетанием `name+z`, как у unknown-format records, выводя только число совпадений, без имён и IDs. Совпадение будет лишь кандидатом на continuity, не доказательством тождества.


### Legacy-to-current public name-pair cross-check (2026-12-17)

Пользователь выполнил обезличенное сравнение 7 unknown-format `/users` records against 4 `tg*`/`u*` records:
- Legacy IDs: 7; TG/U IDs: 4.
- Legacy records having at least one match on exact pair (`name` AND `z`): 1.
- Total matching legacy-to-TG/U pairs: 1 (there is exactly one such pair).
- Exact matching public summary (`races`,`wins`,`tr`,`lg`) among that pair: 0.

Interpretation: one legacy record shares the same displayed player name and zombie name with one current-format record, but its public summary fields differ. This is only a candidate continuity link; display names can be reused and mutable counters can change. No identity ownership evidence exists. No account merging or deletion is permitted. Next safe check: for this single pair, output only anonymized ordinal positions, record types (`legacy` vs `tg`/`u`), last-seen timestamps and counter deltas (`races`,`wins`,`tr`,`lg`), not names or IDs. If the data are internally consistent with later activity, preserve as a candidate match only, not confirmed account alias.


### Single name-pair candidate: counter delta is mechanically plausible under `settle()` (2026-12-17)

Пользователь получил для единственной пары с одинаковыми `name+z` (legacy vs U-format): last-seen gap (U minus legacy) `-45.1 minutes`; `races delta=-2`; `wins delta=0`; `trophies delta=+10`; `league delta=0`. Значит legacy snapshot has 2 more client-reported races, same wins, and 10 fewer trophies than U snapshot, although its `seen` timestamp is 45.1 minutes later.

Сверен `settle()` в current `main/index.html` и в историческом Auth-enabled build `f5a82e9...` (blob SHA `ac639fa21051ef7d09094d1f5f9972a084118c1a`): в обоих коде `tro=[25,10,0,-10,-20]` в зависимости от места; `S.trophies=Math.max(0,S.trophies+tro)`; `S.career.races++` каждый settle; `S.career.wins++` только при `o.place===0` (первое место). Следовательно, если два snapshots действительно последовательны для одного player state и нет reset/edit, изменение на +2 races, 0 wins, -10 trophies возможно после двух не первых мест — например, 3-е и 4-е (0 и -10) либо 2-е и 5-е (+10 и -20). League delta 0 также вполне возможно, если threshold не пересечён.

Interpretation: counter changes do not contradict same-account continuity; in fact they are mechanically compatible with two further non-winning races. The later legacy profile timestamp and +2 races could fit transition from ordinary `u...` ID to Firebase anonymous UID while preserving local profile state: Auth-enabled build assigns `S.pid=await DH_AUTH.ready` after loading existing S and then saves, without resetting counters. But the observed two records alone do not prove this chain; names are mutable/non-unique, counters are client-side and can reset/edit/split across devices, and exact ownership/sequence is unknown. This candidate may be upgraded from weak to plausible continuity candidate, never confirmed alias. Do not merge.

Next safe step: inspect whether any stored object under `matches`, `chat`, or elsewhere contains exact references to this candidate pair beyond public name; IDs must not be printed. Since match inventory has only 3 match snapshots all under the single Telegram-style ID, matching across other records may be absent. Can first compare chat sender message time windows for the single matching pair in aggregate (counts, first/last timestamps, no IDs/text).


### Chat timestamps for the single matching name-pair candidate (2026-12-17)

Пользователь сопоставил sender ID в /chat для единственной пары профилей с совпадающими name+z:
- Legacy ID: 9 сообщений; первое 2026-12-13 13:08:30 UTC, последнее 2026-12-13 13:10:00 UTC.
- Matching U-format ID: 4 сообщения; первое 2026-12-01 13:55:06 UTC, последнее 2026-12-07 18:39:05 UTC.

Это показывает, что U-ID оставлял сообщения в начале декабря, а legacy-ID — отдельную серию сообщений 13 декабря. Исторический commit f5a82e9e5a4dca781f480266e89c7bf340bc5102 добавил Firebase Anonymous Auth в index.html в 2026-12-13T13:05:09Z; первая legacy chat message следует примерно через 3 минуты 21 секунду. В том Auth-enabled коде S.pid устанавливался в Firebase anonymous UID (DH_AUTH.ready) после загрузки профиля, а обычная Telegram tg-нормализация была удалена. В совокупности (совпадение name+z, ранняя серия сообщений U-ID, поздняя серия legacy-ID сразу после введения Auth, совместимые изменения counters) это заметно усиливает гипотезу, что legacy ID мог быть новым Firebase anonymous UID того же игрового состояния/устройства после включения Auth.

Но chat sender IDs и время — это только данные клиента. История не связывает физического человека с ID, имена могли совпасть/повториться, а точное состояние локального хранилища и момент смены ID не записаны. Поэтому классификация: СИЛЬНЫЙ КАНДИДАТ на техническую непрерывность одного профиля, но не доказанный alias и не доказанная личность. Не объединять, не удалять и не менять записи. Данные chat content для этой оценки не требовались и не анализировались.


### User-confirmed ownership and the two logical player profiles (2026-12-17)

Пользователь подтвердил из личного знания: в игру играл только он сам; всего было два логических профиля — PC: игровой профиль `look`, логин `vvv`; Telegram: игровой профиль `bobby`, логин неизвестен/не вспомнил. Других реальных игроков не было.

Это новое прямое свидетельство о владельце игровых сессий, не вывод из RTDB. Поэтому разные technical IDs в архиве нельзя трактовать как число реальных игроков или независимых владельцев. Ранее найденные 7 legacy IDs (по формату похожие на Firebase Anonymous UIDs) могут отражать разные технические идентификаторы/сессии, возникавшие в ходе использования и экспериментов; но пока нельзя автоматически распределить каждый ID между двумя логическими профилями.

Единственная legacy запись, совпавшая по `name+z` с одним из текущих форматов, совпала с U-format профилем. С учётом user-confirmed profile map (PC `look` / login `vvv`; Telegram `bobby`) U-format указывает на браузерный/PC-контекст. Поэтому самая перспективная гипотеза: соответствующий legacy UID — прежний Firebase Anonymous UID PC-профиля `look`, а совпавший U-ID — более поздний браузерный ID того же логического профиля. Это всё ещё гипотеза; имя/имя зомби и история активности не являются криптографической связью. Telegram-профиль `bobby` следует учитывать как отдельный логический профиль, не смешивать его с PC-профилем.

Migration implications: считать подтверждённым, что все наблюдаемые игровые активности принадлежат одному пользователю-человеку и относятся максимум к двум логическим профилям; считать неподтверждённым соответствие каждого из 7 legacy IDs конкретному профилю; сохранять все записи без объединения/удаления до инвентаризации и отдельного безопасного плана миграции.


### New product requirements: standalone website, separated payment rails, and Zombie catchphrases (2026-12-18)

По запросу владельца проекта требования Dead Heat дополнены в DEAD_HEAT_REQUIREMENTS.md (sections 8–10; Telegram payment checklist extended):

- обязательный самостоятельный сайт на собственном адресе, минимум — лендинг, с переходами в браузерную игру и Telegram Mini App;
- веб-магазин, где игрок может покупать игровые цифровые товары и услуги за реальные деньги через доступного для целевой юрисдикции платёжного провайдера;
- единый playerId, профиль и серверный ledger покупок для сайта и Telegram; подтверждённая покупка выдаётся ровно один раз и видна на обеих платформах;
- серверная верификация webhook/API, hosted checkout, отсутствие хранения карточных данных в игровом клиенте, обработка возвратов/споров/поддержки;
- внутри Telegram цифровые товары и услуги продаются исключительно за Telegram Stars (XTR); сайт не отменяет Stars для покупок, совершаемых внутри Telegram, и не должен быть встроенным обходным путём для оплаты таких покупок;
- фиксировать канал, SKU, платформу, сумму/единицу, внешний transaction ID и operationId; не смешивать Stars и fiat как взаимозаменяемые денежные балансы;
- Telegram payment implementation должна проверять successful_payment перед выдачей, хранить telegram_payment_charge_id, обслуживать /paysupport и предоставлять /terms или равноценный доступ к условиям.

Official-source verification (2026-12-18): Telegram's Bot Payments documentation says all digital goods/services transactions in bots/mini apps must use Stars with currency XTR; flow includes pre_checkout_query and successful_payment, and the charge ID may be needed for refunds. It explicitly answers that having one's own website does not remove the Stars requirement for digital sales inside Telegram. The Bot Developer Terms section 6.2 says digital goods/services in TPA must be exclusively Stars; alternative payment systems can lead to notices and make the app inaccessible from store versions or terminated from Bot Platform. The Terms also require `/paysupport`, dispute handling, and clear terms/support access. The current terms state a 15% fee applies to Stars purchases while private-chat topics are enabled; this is a feature-specific condition to recheck before enabling it, not a general fee assumption. Sources consulted: https://core.telegram.org/bots/payments-stars and https://telegram.org/tos/bot-developers.

Implementation interpretation: an independent website checkout can be a separate web sales channel, potentially with a different provider and its own fees/taxes, but it does not permit replacing Stars for purchases inside Telegram. Do not design a Telegram UI flow that steers a Telegram-originated digital purchase to the website as a way to evade Stars. Before launch, re-check current Telegram, Apple, Google, payment-provider and local legal requirements. No provider, legal entity, country availability, pricing, commission, tax treatment, or final payment architecture has yet been selected or verified.

Content requirement added: keep the ironic/warm Zombie voice; include the line «Зомби никогда тебе этого не скажет, но он тебя любит» and the Zombie pseudo-speech «арррр-хуарррр-ииии тк-ва» as a way of saying «Я тебя люблю». Allow new random syllable/sound combinations on repeat display while retaining recognizable Zombie phonetics and affectionate meaning. Treat the phrase bank/generator as content/UI work for a future implementation phase; no game source code changed.

Safety/status: only documentation in branch deadheat/phase-1-audit was changed. No source index.html, Firebase Rules, live Firebase data, backup service, production website, payment provider, or main branch was modified. Current docs commit for payment checklist: 5187c05b1c5722db67b0a4282aaf24719d61f34f. Prior requirements update: 097ecfdabf6d4d60216f720841bc86a2df966940.


### Website positioning: first doorway into the Dead Heat universe (2026-12-18)

По уточнению владельца проекта, даже если первая версия сайта является только лендингом, он с самого начала должен создавать ощущение самостоятельной вселенной Dead Heat. Добавлен отдельный обязательный раздел 11 в DEAD_HEAT_REQUIREMENTS.md:
- лендинг не должен быть безликой рекламной страницей/типовым магазином;
- визуальный язык и тексты должны передавать характер игры до запуска;
- использовать уже утверждённые элементы игры, юмор и образы, не объявляя новый неподтверждённый lore каноном;
- можно использовать дозированные фрагменты мира, цитаты, заметки, сообщения персонажей и визуальные намёки;
- сохранить ясную навигацию в игру и прозрачность коммерческих/юридических условий;
- на первом этапе достаточно цельного атмосферного лендинга, портал и энциклопедия не обязательны.

This captures a brand/worldbuilding requirement, not merely a marketing-site requirement. No code, production site, `main`, Firebase or user data was changed. Requirements update commit: 7f8442cba19ab57c54b477d06613989bf8090e12.


### Repeat local RTDB restore after emulator restart (2026-12-18)

Пользователь подтвердил очередной повторный запуск восстановления после того, как эмулятор был остановлен/компьютер выключен. Сначала безопасный read-only запрос к 127.0.0.1:9000 завершился ошибкой соединения (эмулятор не был запущен); после запуска эмулятора чтение вернуло пустую базу, ожидаемо для нового ephemeral runtime. Затем пользователь повторно выполнил restore script с флагом `--confirm-local-emulator` для архива `E:\DeadHeatRestoreTest\deadheat-rtdb-20261217T031735Z.json.gz`. Результат: архив SHA-256 `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`; target `LOCAL emulator 127.0.0.1:9000 (demo-deadheat-restore)`; upload succeeded; read-back JSON exactly matched source; `RESTORE TEST PASSED`. This is another confirmed restore rehearsal, not a production restore and not evidence about live Firebase/Auth/Rules. Emulator should currently contain the restored snapshot. No production data was touched.


### Full `/users` profile inventory from the restored 2026-12-17 RTDB snapshot (2026-12-18)

Пользователь повторно восстановил архив в изолированный RTDB emulator; restore script вывел RESTORE TEST PASSED и verified read-back equality. Затем получена полная таблица 7 legacy IDs и 4 current-format IDs. Идентификаторы не выводились, только порядковые номера.

Legacy IDs (all have 28-char anonymous-ID-like format, previously inventoried):
- L#1: name `vvv`, zombie `LOOK`, seen 2026-12-13 13:26:56 UTC, races 43, wins 1, trophies 55, league 0, chat 9.
- L#2: `vvv-Z73`, `LOOK`, 2026-12-15 13:38:35 UTC, races 54, wins 1, trophies 0, league 0, chat 0.
- L#3: `vvv-Z73`, `LOOK`, 2026-12-15 13:40:49 UTC, races 54, wins 1, trophies 0, league 0, chat 0.
- L#4: `Vovus-569-SG2`, `BOBBY`, 2026-12-15 18:51:38 UTC, races 61, wins 0, trophies 0, league 0, chat 0.
- L#5: `vvv-Z73`, `LOOK`, 2026-12-15 18:52:18 UTC, races 54, wins 1, trophies 0, league 0, chat 0.
- L#6: `Vovus-569-SG2`, `BOBBY`, 2026-12-15 19:32:08 UTC, races 61, wins 0, trophies 0, league 0, chat 0.
- L#7: `vvv-Z73-MT2`, `LOOK`, 2026-12-16 08:42:36 UTC, races 56, wins 1, trophies 0, league 0, chat 0.

Current-format IDs:
- C#1 PC/WEB: `Vovus`, `BOBBY`, 2026-12-02 13:26:43 UTC, races 19, wins field missing, trophies 0, league 0, chat 0.
- C#2 PC/WEB: `vvv`, `LOOK`, 2026-12-13 12:41:50 UTC, races 41, wins 1, trophies 65, league 0, chat 0.
- C#3 PC/WEB: `Vovus-569`, `BOBBY`, 2026-12-15 16:30:17 UTC, races 60, wins 0, trophies 0, league 0, chat 0.
- C#4 TELEGRAM: `Vovus-569--569`, `BOBBY`, 2026-12-16 09:16:08 UTC, races 63, wins 0, trophies 0, league 0, chat 0.

Interpretation with user's direct confirmation (only one human/player, two intended logical profiles: PC profile zombie `look`, login `vvv`; Telegram profile zombie `bobby`, login not remembered):
- `LOOK` group: 5 legacy records plus 1 U-format record. C#2 and L#1 are exact name+z matches (`vvv` / `LOOK`); C#2 is earlier by 45.1 min, has 2 fewer races, same wins, and 10 more trophies. This is a strong likely technical continuity candidate for the PC `look` profile. The other LOOK legacy records share the zombie name and evolving `vvv-Z73` labels; plausible further PC-profile sessions/UIDs, but not proven as one continuous local profile.
- `BOBBY` group: 2 legacy records + C#1/C#3 PC/WEB + C#4 Telegram. The chronological naming/stats progression is suggestive (`Vovus` -> `Vovus-569` -> legacy `Vovus-569-SG2` -> Telegram `Vovus-569--569`), but presence of browser IDs and a Telegram ID means do not automatically equate all these records. Given the auth-enabled build removed Telegram ID normalization, a legacy Firebase UID can have originated in Telegram; ID prefix alone does not classify it. User's two-profile statement gives human-level context but exact technical aliasing remains unresolved.

Note an inconsistency requiring verification: a prior sender-specific chat check reported 4 messages for the matching current U/TG profile (first 2026-12-01, last 2026-12-07), while the full inventory command reports 0 messages for all current-format profiles, including C#2. Do not rely on the earlier 4-message match until sender aggregation is rechecked. Snapshot currently contains 42 chat records total; this next check should group by sender without displaying raw IDs, map sender IDs to `/users` when possible, and show counts/time ranges only.

No merges, deletions, edits to RTDB, production changes, or code changes were made. This inventory is a read-only observation of the restored archive.


### Corrected chat sender attribution: all 42 messages mapped to 7 user records (2026-12-18)

Пользователь запустил исправленную PowerShell-команду с переменными `userMap`, `chatRecords`, `groups`, `senderKey`, `profileRecord`, избегая регистрационных коллизий. Итог: 42 сообщения; 7 уникальных отправителей; все 7 ключей отправителей найдены в `/users` (ни одного `NO MATCH IN USERS`). Группы:

LOOK:
- PC/WEB `vvv/LOOK`: 4 messages, 2026-12-01 13:55:06 — 2026-12-07 18:39:05 UTC.
- legacy `vvv/LOOK`: 9 messages, 2026-12-13 13:08:30 — 13:10:00 UTC.
- legacy `vvv-Z73/LOOK`: 12 messages, 2026-12-13 13:27:51 — 2026-12-15 07:54:38 UTC.
- another distinct legacy record also displayed `vvv-Z73/LOOK`: 1 message, 2026-12-15 18:46:40 UTC.
Total LOOK-related messages: 26.

BOBBY:
- PC/WEB `Vovus/BOBBY`: 6 messages, 2026-12-01 13:56:00 — 2026-12-02 11:15:24 UTC.
- Telegram `Vovus-569--569/BOBBY`: 6 messages, 2026-12-07 18:39:09 — 2026-12-15 07:54:01 UTC.
- legacy `Vovus-569-SG2/BOBBY`: 4 messages, 2026-12-15 18:46:30 — 18:46:45 UTC.
Total BOBBY-related messages: 16.

Totals check: 26+16=42; sender counts 4+9+12+1+6+6+4=42. There are 0 chat records with missing sender (previous command confirmed) and all seven sender IDs match a `/users` record.

Important correction: an earlier inventory command computed per-profile `CHAT=` using `$C` for the chat collection and `$c` for the per-profile count. PowerShell variable names are case-insensitive, so those names collide; after the first iteration, the `CHAT=0` values reported for later profiles were invalid. Do not rely on that earlier per-user chat-count column. The sender-group output above is the authoritative chat attribution.

Interpretation: the LOOK chat sequence reinforces a likely transition from regular browser UID `vvv` to legacy Firebase UID(s) during/after the Auth-enabled period; multiple distinct legacy IDs display `vvv-Z73/LOOK`, so their exact ordinal cross-reference among L#2/L#3/L#5 must be extracted with a case-safe index dictionary before interpreting individual activity. BOBBY chat sequence shows an early PC/WEB identity `Vovus/BOBBY`, followed by Telegram identity `Vovus-569--569/BOBBY`, then legacy identity `Vovus-569-SG2/BOBBY`. This supports two logical player personas but does not prove which technical IDs should be merged; the early browser BOBBY record is notable and should be confirmed by owner before classification. No DB changes or merges.


### Exact chat sender-to-record mapping by inventory ordinal (2026-12-18)

Пользователь получил окончательную read-only сводку отправителей чата с сопоставлением к порядковым номерам `/users`:
- Sender #1 → LEGACY #2, `vvv-Z73/LOOK`, 12 messages.
- Sender #2 → LEGACY #1, `vvv/LOOK`, 9 messages.
- Sender #3 → CURRENT #4, TELEGRAM `Vovus-569--569/BOBBY`, 6 messages.
- Sender #4 → CURRENT #1, PC/WEB `Vovus/BOBBY`, 6 messages.
- Sender #5 → LEGACY #4, `Vovus-569-SG2/BOBBY`, 4 messages.
- Sender #6 → CURRENT #2, PC/WEB `vvv/LOOK`, 4 messages.
- Sender #7 → LEGACY #5, `vvv-Z73/LOOK`, 1 message.

This confirms the previous corrected grouping and shows exactly which inventory rows authored chat. Aggregate: LOOK 26 messages across current #2 and legacy #1/#2/#5; BOBBY 16 messages across current #1/#4 and legacy #4. The three remaining inventory records with no chat sender in this snapshot: legacy #3, legacy #6, legacy #7, and current #3 (zero chat senders). This means no-chat does not imply unused: all have heartbeat records and game counters. The inventory order is based on `seen` at the time of this restored snapshot; refer to row numbers only within this snapshot, not as stable identifiers. No merges or data modifications.


### Owner confirmation: no intentional cross-platform profile switching (2026-12-18)

Пользователь не помнит, чтобы запускал PC-профиль под Telegram или Telegram-профиль на PC; оценивает уверенность примерно в 90%, что никогда намеренно не менял платформы входа и не пытался войти одним профилем на другой платформе. При дальнейшей инвентаризации учитывать его прямое свидетельство:
- logical PC profile: LOOK (`vvv`);
- logical Telegram profile: BOBBY (login unknown).

Classification policy revised: treat the PC/WEB `Vovus/BOBBY` record (CURRENT #1, 2026-12-02, 19 races, 6 chat messages) as an unexplained independent browser record, NOT as evidence that the owner intentionally used Telegram BOBBY on PC. Treat the Telegram `Vovus-569--569/BOBBY` record (CURRENT #4) as the Telegram BOBBY record. Legacy `BOBBY` record(s) remain unassigned pending evidence; do not merge them into PC LOOK or Telegram BOBBY solely because zombie name matches. Shared human ownership of all play is user-confirmed; whether technical IDs represent one or two logical profiles remains to be mapped cautiously. The user's direct recollection takes precedence over speculative identity inference from shared names.

No profile merge, deletion, or database edits. The next investigation should use historical source/commit timeline to understand how a PC/WEB record named BOBBY could be created (initial defaults, profile reset, zombie rename, testing) without assuming a cross-platform switch. Ask the user only if a concrete and narrowly framed question becomes necessary.


### Historical code explains the PC `Vovus/BOBBY` record without cross-platform switching (2026-12-18)

Inspected historical `index.html` commits from Dec 1–2:
- Commit `8a616d997e5f1fc8c7ea7b32186d05de16f9c233` (2026-12-01 08:13:11 UTC) and subsequent commits `174a7c8...`, `5793d5...`, `be8ecc...` show `defSave()` defaulting every fresh profile to `zname:'BOBBY'`; the profile's public `name` initially defaults to empty. The page exposes an editable `inp-zname`, and its input handler updates `S.zname` and saves it. The same code creates a browser `pid` with a `u...` prefix, while `norm(d)` replaces it with `tg...` only when Telegram WebApp context is detected.
- The current `Vovus/BOBBY` PC/WEB user record has `seen` 2026-12-02 13:26:43 UTC; that profile's chat messages begin 2026-12-01 13:56:00 UTC. This is after the code snapshot in which BOBBY is the default zombie name.

This provides a concrete explanation consistent with the owner's recollection: `Vovus/BOBBY` can simply be an early PC/browser state whose zombie still had the default name BOBBY; the owner could later have changed the PC zombie name to LOOK and the display/login label to `vvv`. It does NOT require entering the Telegram profile on PC. Since the later PC/WEB `vvv/LOOK` has a different `u...` ID, this could reflect a separate browser storage instance/profile generation or another initialization, and cannot be proven from `/users` summary data alone.

Working classification: do not classify CURRENT #1 `Vovus/BOBBY` as Telegram-origin. Place it tentatively on the PC/browser side as an early pre-LOOK or test/initial state, subject to future evidence. Keep it separate in technical data for now; no automatic merge. The owner's statement that he used only the PC LOOK profile and Telegram BOBBY profile remains the controlling user-level account map; their memories do not support intentional cross-platform switching.

No application code was changed. Historical-source inspection only; production and restored database untouched.


### Auth UID generation explains the cluster of anonymous IDs during the Dec 13 / Dec 15 experiments (2026-12-18)

Inspected the full Auth implementation in `index.html` at commit `6dbb2ba2...` (Dec 15 13:37:50 UTC). It:
- reads `deadheat_firebase_anon_v1` from localStorage;
- if a saved refresh token exists, tries to refresh it;
- if no saved token or refresh fails, creates a new Firebase Anonymous Auth account via `accounts:signUp`;
- persists `{refreshToken, uid}` in localStorage;
- later assigns `S.pid=await DH_AUTH.ready` and saves the profile.
Thus multiple 28-char alphanumeric legacy IDs are technically consistent with separate browser/WebView storage contexts or re-authentication after a missing/invalid refresh token; they do not imply extra human players or intentional cross-platform switching. The code cannot show which of these conditions occurred for each specific ID.

The Auth-enabled source was reintroduced at commit `6dbb2ba2...` on Dec 15 13:37:50 UTC. In the restored snapshot:
- L#2 LOOK last-seen 13:38:35 (45 seconds later).
- L#3 LOOK last-seen 13:40:49 (2m59 later).
Auth removal commit `bbffe32...` was at Dec 15 18:51:49 UTC. The snapshot shows L#4 BOBBY last-seen 18:51:38 (11 sec before removal), L#5 LOOK 18:52:18 (29 sec after), L#6 BOBBY 19:32:08, and L#7 LOOK on Dec 16 08:42:36. These later heartbeats are plausible from already-open pages continuing to run the loaded Auth-enabled JavaScript after the repository source changed; a deployment does not retroactively replace JS in a page already loaded. This is a plausible explanation, not exact proof of runtime deployment time.

Historical Auth code also contains duplicate-name handling in `A.enter()`: when `NET.on` and another user already has the same `S.name`, the client changes it to `S.name.slice(0,10)+'-'+S.pid.slice(-3).toUpperCase()`. Therefore suffixes such as `...-MT2` and `...-SG2` may be generated from the technical ID's last three characters after a name collision. Must verify these suffixes against the anonymized key tails before treating the suffix as proof of that mechanism.

Provisional mapping now strongly supported by owner testimony and the zombie-name labels:
- LOOK legacy cluster (L#1, #2, #3, #5, #7) belongs on the PC/LOOK side as technical records from identity experiments/contexts; no evidence of intentional cross-platform switching.
- BOBBY legacy cluster (L#4, #6) belongs on the Telegram/BOBBY side as likely Auth-era technical IDs; keep separate from the stable Telegram `tg...` record until proven aliasing.
- CURRENT #1 and CURRENT #3 are PC/WEB BOBBY snapshots; the original code defaults every fresh profile to zombie name BOBBY, so these may be early/stale browser states or profile copies, not evidence that user launched Telegram profile on PC. The owner states he did not intentionally switch the two profiles.

No profile aliases are confirmed, no merge recommendation, and no DB changes. Next narrow read-only check: see whether technical ID tails (not IDs themselves) match suffixes `SG2` / `MT2` and other profile labels; output only record ordinal and MATCH/NO MATCH.


### Name suffix vs technical ID tail check (2026-12-18)

Пользователь выполнил read-only сверку окончания игрового имени вида `-XYZ` с последними тремя символами технического ID; сами ID не выводились.

Results:
- LEGACY #1: no suffix.
- LEGACY #2 `vvv-Z73`: MATCH.
- LEGACY #3 `vvv-Z73`: NO MATCH.
- LEGACY #4 `Vovus-569-SG2`: MATCH.
- LEGACY #5 `vvv-Z73`: NO MATCH.
- LEGACY #6 `Vovus-569-SG2`: NO MATCH.
- LEGACY #7 `vvv-Z73-MT2`: MATCH.
- CURRENT #1: no suffix.
- CURRENT #2: no suffix.
- CURRENT #3 `Vovus-569`: NO MATCH.
- CURRENT #4 `Vovus-569--569` (Telegram): MATCH (final `569` suffix).

Historical source `index.html` at Dec 13–15 Auth-era commits has duplicate-name handling in `A.enter()`: if another `/users` record already has the same `S.name`, the client changes it to `S.name.slice(0,10)+'-'+S.pid.slice(-3).toUpperCase()` and calls save/beat. Exact suffix-tail matches on L#2 (Z73), L#4 (SG2), L#7 (MT2), and C#4 Telegram (569) are direct evidence that those displayed suffixes were likely generated by this duplicate-name collision code. This is stronger than mere visual name similarity.

Nonmatches do not disprove the mechanism or prove manual naming: the display name may have been produced under a previous ID before `S.pid` changed (especially relevant because Auth-era startup later overwrites `S.pid` with the anonymous Firebase UID), or the suffix may have predated this exact code path. Also, only matching last three chars is not a cryptographic identity proof. L#3/L#5 share visible `vvv-Z73` despite not matching their own ID tails; L#6 similarly shares `Vovus-569-SG2` but does not match, so these may be profile/name carried forward while technical IDs changed, or coincidental/manual suffixes. Treat as likely auto-generated name labels, not confirmed account aliasing.

Updated working interpretation:
- LOOK L#2 and L#7 appear to have been auto-renamed by the collision rule under their own respective IDs. L#3/L#5 may inherit the same name string or arise from distinct ID context; exact chain unknown.
- BOBBY L#4 has an auto-generated `SG2` suffix under its own ID; L#6 carries the same visible suffix but does not match, suggesting name persistence/ID rotation or another origin. Keep separate.
- Telegram C#4's final `569` suffix matches its own ID tail, consistent with the duplicate-name guard in the Telegram context.
- PC/WEB C#3 `Vovus-569` does not match its current ID tail. This may indicate its label arose under a different PID or was manually entered; do not infer platform switching.

No merges or deletions. No DB mutation. Worklog records match evidence separately from nonmatch uncertainty.


### Cross-record ID-tail matches for generated display-name suffixes (2026-12-18)

User ran the cross-record suffix matcher. Output:
- LEGACY #2 `vvv-Z73` -> suffix `Z73` matches technical ID tail of LEGACY #2 (self).
- LEGACY #3 `vvv-Z73` -> suffix `Z73` matches LEGACY #2.
- LEGACY #5 `vvv-Z73` -> suffix `Z73` matches LEGACY #2.
- LEGACY #4 `Vovus-569-SG2` -> suffix `SG2` matches LEGACY #4 (self).
- LEGACY #6 `Vovus-569-SG2` -> suffix `SG2` matches LEGACY #4.
- LEGACY #7 `vvv-Z73-MT2` -> suffix `MT2` matches LEGACY #7 (self).
- CURRENT #3 `Vovus-569` -> suffix `569` matches CURRENT #4 (Telegram).
- CURRENT #4 `Vovus-569--569` -> final suffix `569` matches CURRENT #4 (self).

Interpretation:
1. The repeated legacy names `vvv-Z73` on L#3/L#5 carry the suffix that was generated for L#2, and repeated `Vovus-569-SG2` on L#6 carries the suffix generated for L#4. This strongly suggests display names persisted/reused across later anonymous UID changes, rather than each suffix being newly generated from each later technical ID. That aligns with Auth-enabled code preserving the existing profile and assigning a new Auth UID at startup when a saved refresh token is unavailable/invalid.
2. L#7 has its own `MT2` tail match, so it likely represents a separately generated duplicate-name suffix under its own Auth UID.
3. CURRENT #3 PC/WEB `Vovus-569` carries a suffix matching CURRENT #4 Telegram ID tail; CURRENT #4 `Vovus-569--569` also carries the same final suffix matching its own tail. This is a strong name-generation/ID-tail correlation, but it does not demonstrate that the owner logged in to Telegram with the PC profile or intentionally switched platforms. Treat as unresolved technical overlap, potentially duplicate-name logic and/or name persistence across ID changes. Owner explicitly recalls with ~90% confidence that he never intentionally switched profiles/platforms; respect this in account-level mapping.

No profile aliases are confirmed from suffixes alone. Keep two logical user personas as owner-confirmed (PC LOOK; Telegram BOBBY), while preserving unexplained technical records. Do not merge CURRENT #3 into Telegram BOBBY merely because of the suffix match; do not conclude cross-platform switching. No DB changes.


### Owner permits a clean-slate DB design for this early-stage project (2026-12-18)

Владелец отметил, что игра находится на очень ранней стадии, старые технические профили не обязательно ценны и их при необходимости можно удалить/создать заново; существующую БД допустимо изменить под реальные нужды проекта. Это принято как архитектурное предпочтение: не тратить неоправданно много времени на восстановление каждого legacy UID и не считать текущую RTDB структуру обязательной.

Requirement `DEAD_HEAT_REQUIREMENTS.md` updated in section 12 and section 4 wording adjusted:
- проектировать новую БД под утверждённые нужды, разрешён clean-slate для технических/тестовых записей;
- перед любыми удалениями архивировать и проверять backup;
- классифицировать данные per dataset: KEEP / ARCHIVE / DISCARD;
- чётко разделять owner, playerId, login identities, characters/profiles and technical sessions;
- не переносить автоматически все legacy IDs and historical chat/match records;
- current architecture facts: localStorage `zomdash_v2` stores the main browser profile; Telegram CloudStorage stores its client save; RTDB `/users` currently stores leaderboard/presence metadata; `/matches` stores transient participant snapshots; `/chat` stores messages. Therefore, clearing `/users` alone does not reset or delete the actual local browser/Telegram game saves. This is the current observed client architecture, not a future schema recommendation.
- do not reset/forfeit genuine paid purchases, refund/dispute obligations, or paid entitlements; preserve their ledger if any exist;
- production deletion is NOT authorized by this preference alone; exact target and rollback plan require separate explicit approval.

Change of work priority: stop deep per-ID forensics once enough is known to avoid unsafe data loss. Continue only checks that materially influence target data model or migration decisions. Next phase should design the new data model and authentication/identity-linking flow first, then test in isolated environment, while leaving main, production Firebase, rules and old backups untouched.

No RTDB records were changed or deleted. No game code or production site was changed. Requirements commit: 040a1ccfed8e22c985b5ca1a9c4a9a7d639040c9.


### Target database/backend architecture drafted (2026-12-18)

Created `DEAD_HEAT_DATABASE_DESIGN.md` (commit `9bd6839f5f36a7cf0e246eddb3f0cafb0898b2df`) and `database/schema_v1_draft.sql` (initial commit `cf86b4b5b1e9420aa702098d292d6257e736b843`, D1 foreign-key alignment follow-up `73d5d3084e531348a3cc57ed7732cc33278226f0`). Both live only in `deadheat/phase-1-audit`; neither is deployed.

Provisional prototype architecture recommendation: Cloudflare Workers API + D1 relational database + Durable Objects with SQLite for real-time match rooms/WebSockets. Firebase Authentication (non-phone methods) considered as a separate web identity provider; Telegram Mini App identity validated server-side from signed `initData`. No Firebase Cloud Functions, existing production RTDB, payment provider, or deployed app changes are included in this design.

Official limits verified 2026-12-18:
- Workers Free: 100,000 requests/day, 10 ms CPU/request, 128 MB memory. Static asset requests are free/unlimited; Worker invocations are metered against request quota.
- D1 Free: 5 million rows read/day, 100,000 rows written/day, 5 GB storage/account, 10 databases/account; each free DB up to 500 MB and 7-day Time Travel. D1 `batch()` performs ordered statements in one SQLite transaction with all-or-nothing commit; note that a conditional UPDATE affecting zero rows does not itself fail the batch, so operations must check results/guard statements carefully. Each D1 DB is single-threaded; concurrency must be load-tested.
- Durable Objects Free (SQLite backend): 100,000 requests/day, 13,000 GB-s/day; incoming WebSocket message billing is reduced by the documented 20:1 ratio. Free quota exhaustion causes further operations of that type to fail.
- Firebase Auth: most auth methods are free; Cloud Functions require Blaze billing account. Do not rely on Functions for backend in this candidate architecture.
- Supabase Free: 500 MB DB, 5 GB egress, 50k MAU, pauses after one week of inactivity; Pro currently starts at $25/month with daily backups retained 7 days.

Architecture decisions captured:
- Generate own server-side UUID `playerId`; separate player identity from Firebase UID, Telegram user ID, public display name, and Zombie name.
- `identities` table has unique provider+subject; use a one-time hashed, short-lived, target-platform link code to attach second identity. Identity already linked elsewhere blocks auto-merge.
- One main shared player profile initially (not one per platform); old LOOK/BOBBY saves remain an explicit later keep/archive/discard decision.
- Tables drafted for players, identities, profiles, progress, wallets, immutable wallet ledger, operations/idempotency, catalog, inventory, mutations, achievements, matches, participants, bets, single settlement per match, payments/events/grants, chat and audit.
- All critical writes through Worker API; ledger and wallet changes atomic; each operation has unique operationId; payment external transaction and provider event IDs unique; client never controls prices, balances, outcomes, or payouts.
- Matchmaking/realtime is handled by Durable Objects; persistent results, wallet ledger and settlement live in D1. Existing client-side `settle()` is not trusted as payout authority; server simulation/replay validation is a separate required engineering task.
- Website web checkout and Telegram Stars remain separate payment rails; only successful verified web webhook / Telegram successful_payment grants products into same player account.

Validation status: design and draft SQL are committed, but schema has NOT yet been executed against local D1/SQLite or integration-tested. The local production data, RTDB Rules, backup service, site, main branch and live players are untouched. Next step should be a local schema smoke-test plus atomicity/idempotency tests before any database provisioning. No provider account has been created and no spending/billing was enabled.

Official docs consulted:
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/d1/worker-api/d1-database/
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
- https://firebase.google.com/docs/functions/quotas
- https://core.telegram.org/bots/webapps
- https://supabase.com/pricing


### Automated schema smoke tests: 8/8 passed (2026-12-18)

Added `tests/test_d1_schema.py` and `.github/workflows/test-d1-schema.yml` in the work branch. Workflow was triggered on push to `deadheat/phase-1-audit` only; no deploy/publish action. GitHub Actions run `50277288293` completed successfully (run URL https://github.com/ryitth/ryitth.github.io/actions/runs/50277288293).

Test log: 8 tests ran and passed:
1. core tables exist and foreign_key_check is clean;
2. wallet ledger credit/debit updates the cached wallet balance;
3. overspending is rejected and balance remains unchanged;
4. wallet ledger cannot be updated/deleted;
5. same provider subject cannot belong to two players;
6. second identity from the same provider is blocked for one player;
7. a match can have only one settlement;
8. a payment event cannot be processed twice.

Test environment was GitHub-hosted Ubuntu runner using Python `sqlite3` (standard SQLite). This confirms SQL syntax and tested relational/trigger constraints in SQLite. It is not yet a Cloudflare D1 integration test and does not verify D1 `batch()` concurrency, Workers runtime, Durable Objects, Firebase ID token validation, Telegram initData verification or actual payment webhooks. These remain future integration tests.

Commits: schema draft `cf86b4b5...`, foreign-key alignment `73d5d308...`, tests `0185699...`, non-deploying workflow `75efeac9...`, design test-result update `6b58f030...`. All updates are on `deadheat/phase-1-audit`. `main`, GitHub Pages production and live Firebase are untouched.


### Требования к ачивкам и коллекции трофеев добавлены (2026-12-18)

По просьбе владельца система достижений и трофеев закреплена как обязательная часть Dead Heat.

Раздел 13 в `DEAD_HEAT_REQUIREMENTS.md` описывает:
- разницу между ачивкой (выполненное условие/испытание) и трофеем (памятная награда в коллекции);
- категории, редкость, секретные ачивки, отображение прогресса и необязательные награды;
- серверную проверку условий, синхронизацию PC/Telegram и защиту от повторной выдачи;
- сохранение сезонной истории трофеев;
- стартовый список ачивок и примеры трофеев как предложения для совместного дизайна, не утверждённый окончательный список.

В `DEAD_HEAT_DATABASE_DESIGN.md` и draft SQL добавлены отдельные таблицы:
`achievement_definitions`, `player_achievement_progress`, `player_achievements`, `trophy_definitions`, `player_trophies`.
Ачивки и трофеи связаны с серверными operations; уникальные ограничения блокируют повторную разблокировку и повторную выдачу одного и того же экземпляра награды. Один и тот же тип сезонного трофея разрешён в разных сезонах по разным award_key.

Добавлены два SQLite smoke-теста: уникальность разблокировки ачивки и повторяемость трофея между сезонами с запретом дублирования одного события. После обновления схема всё ещё остаётся draft в ветке `deadheat/phase-1-audit`; production, main, опубликованная игра, Firebase и старые архивы не затрагивались. Следующий шаг — прогнать тесты и продолжить локальную D1/Workers проверку.


### Исправление тестов и проверка владельца операции награждения (2026-12-18)

Первый CI запуск после добавления системы достижений и трофеев завершился ошибкой SyntaxError в строке теста, где JSON был избыточно экранирован внутри Python-литерала. Исправлено: тестовые JSON-значения теперь создаются средствами SQLite JSON (`json_object` / `json_array`), избегая неоднозначного экранирования.

Дополнительно в D1 draft добавлены ограничения-триггеры: операция, связанная с разблокировкой ачивки или выдачей трофея, должна принадлежать тому же playerId. Это предотвращает привязку награды к чужой операции. Ожидается повторный GitHub Actions запуск; до его завершения не объявлять smoke-тесты успешными.


CI follow-up: второй запуск выявил ещё один форматный дефект в перечне таблиц smoke-теста: литеральный `\\n` попал в исходник вместо фактического переноса строки. Исправлен исходник теста; SQL и правила награждения не изменялись. Требуется подтвердить следующий CI run.


### Расширенная проверка схемы: 10/10 тестов пройдены (2026-12-18)

GitHub Actions run `50295525299` завершился успешно:
https://github.com/ryitth/ryitth.github.io/actions/runs/50295525299

Всего 10 тестов прошли. К прежним 8 проверкам добавлены:
9. одна ачивка не может быть повторно разблокирована тем же playerId;
10. один тип сезонного трофея может быть выдан в разные сезоны, но один и тот же award_key нельзя выдать повторно.

В схеме также есть триггеры проверки, что операция разблокировки/выдачи принадлежит тому же playerId, которому записывается награда. Текущие 10 тестов проверяют SQLite schema smoke behavior, но не полноценное выполнение в Cloudflare D1/Workers. Никаких production-ресурсов не создавали.

### Актуализация локальной среды Cloudflare (2026-12-18)

Перед следующим локальным этапом проверена документация Cloudflare: локальный D1 создаётся/используется инструментами разработки отдельно; `--local` направляет SQL и миграции в локальное состояние, а локальные изменения не воздействуют на production. Для новых Cloudflare-проектов Cloudflare теперь рекомендует CLI `cf` 1.0; Wrangler остаётся поддержанным для существующих Wrangler-проектов.

Важное ограничение компьютера владельца: актуальная карточка Wrangler указывает Windows 11, а не Windows 10, как поддерживаемую Windows-среду для Wrangler/workerd. Поэтому не следует сразу устанавливать текущий Wrangler нативно в Windows 10. Для локального runtime первым кандидатом будет WSL 2 + Ubuntu, если версия/сборка Windows подходит; иначе использовать изолированный Linux runner/CI для проверки и не заставлять владельца менять рабочую систему. Проверка WSL/сборки Windows нужна перед следующим локальным шагом.

Источники:
- https://developers.cloudflare.com/d1/best-practices/local-development/
- https://developers.cloudflare.com/workers/local-development/local-data/
- https://developers.cloudflare.com/cf/
- https://www.npmjs.com/package/wrangler
- https://learn.microsoft.com/windows/wsl/install
- https://learn.microsoft.com/windows/wsl/install-manual

Все изменения находятся только в `deadheat/phase-1-audit`. `main`, опубликованный сайт, текущая Firebase RTDB, её Rules и архивы не затрагивались.


### Локальная среда Cloudflare Workers и первичная проверка D1 (2026-12-18)

Работа выполнена владельцем на Windows 10 через WSL2 / Ubuntu 24.04 в рабочей копии `~/projects/DeadHeat`, ветка `deadheat/phase-1-audit`. Системные параметры WSL: x86_64, GLIBC 2.39. Windows-версия Node.js не заменялась.

Подготовка инструментов:
- Установлен NVM в домашнюю папку Ubuntu и через него Node.js v26.15.1; npm v11.21.3. Команды `node` и `npm` разрешаются в `/home/vovus/.nvm/versions/node/v26.15.1/bin/`, а не в Windows-пути.
- Глобально установлен Cloudflare CLI `cf` v1.2.0.
- Для глобального пакета CLI разрешён и выполнен install script `workerd@1.20261216.1`.
- Создан отдельный Worker-проект `backend/` командой `cf init backend --package-manager npm --no-install`. Корневой игровой `index.html` не заменялся.
- В `backend` установлены 122 npm-пакета; `npm audit` сообщил 0 vulnerabilities. Install scripts разрешены только для конкретных установленных версий `workerd@1.20261216.1` и `esbuild@0.28.2`; `npm install-scripts ls` подтвердил отсутствие непроверенных скриптов.
- `npm run check` прошёл: форматирование всех проверенных файлов, lint и TypeScript — без ошибок.
- `npm run dev` успешно поднял локальный Worker; в браузере по `http://localhost:5173/` получен ответ `Hello World!`. Сервер затем остановлен перед настройкой D1.

Локальная D1:
- В `backend/cloudflare.config.ts` добавлен binding `DB` через `bindings.d1`, с локальной настройкой `dev.remote: false`, именем `deadheat-local` и тестовым UUID `deadbeef-0000-4000-8000-000000000001`. Это локальная конфигурационная заглушка, не ID удалённой базы.
- Исходный draft `database/schema_v1_draft.sql` скопирован без изменения содержимого в `backend/migrations/0001_initial_schema.sql`.
- `npm run check` повторно прошёл после автоформатирования конфигурации.
- `cf d1 migrations list ... --local` обнаружил `0001_initial_schema.sql`.
- `cf d1 migrations apply ... --local` применил миграцию успешно.
- Запрос к локальной `sqlite_master` обнаружил все 28 прикладных таблиц и служебную `d1_migrations`.
- `PRAGMA quick_check` через `cf d1 raw ... --local` вернул `ok`.
- `PRAGMA foreign_key_check` вернул пустой набор строк (нарушений внешних ключей не обнаружено).
- В изолированной локальной БД создан тестовый игрок `dh-local-test-wallet-001`. Через прямые SQL-вставки в операции и ledger проведены кредит +5000 gold и дебет -1200 gold. Wallet trigger автоматически сформировал баланс: gold=3800, crystals=0, revision=3. Сумма gold ledger равна 3800. Отдельный SELECT непосредственно подтвердил баланс в `wallets`.
- Команда D1 raw возвращала только последний result set из многокомандного SQL batch, поэтому фактический wallet balance был дополнительно проверен отдельным SELECT.

Ограничения и честный статус:
- Это первая локальная проверка D1/Miniflare, не production и не удалённая D1. В командах использовался `--local`; удалённая авторизация и deploy не выполнялись.
- Первичная проверка кошелька выполнена прямыми SQL-командами, не через Worker API. Она подтверждает работу D1 schema/trigger для простого кредитования и списания, но не полноценную серверную бизнес-логику.
- Ещё НЕ проверены на D1: отказ при отрицательном балансе, неизменяемость ledger, идемпотентность operationId, duplicate settlement/payment event, атомарность/rollback через D1 batch, конкурентные списания, а также реальные HTTP endpoints Worker.
- Локальная папка `backend/` и миграция созданы в рабочей копии владельца. На момент этой записи они ещё не были синхронизированы отдельным Git-коммитом в репозиторий; данный worklog фиксирует результаты этапа. Следующий Git-шаг должен сохранить исходники backend, конфигурацию, миграцию и lockfile в этой же рабочей ветке, не затрагивая `main`.

Следующие действия:
1. Продолжить локальные D1-тесты: попытка overspend должна завершиться отказом без изменения баланса; отдельно проверить ledger UPDATE/DELETE guards и уникальность операций.
2. Добавить проверку через Worker API и тесты D1 batch/rollback.
3. Синхронизировать backend-файлы и lockfile в `deadheat/phase-1-audit`.
4. После этого переходить к реализации реальных API endpoints. Не подключать production Firebase, не создавать удалённую D1 и не deploy без отдельного решения владельца.

В ходе этапа `main`, опубликованный сайт, production Firebase RTDB, её Rules и пользовательские данные не изменялись.


### Локальная D1: проверка запрета чрезмерного списания (2026-12-18)

Для тестового игрока `dh-local-test-wallet-001` до попытки overspend был отдельно подтверждён баланс: 3800 gold, 0 crystals, revision=3. Затем выполнена отдельная вставка в `wallet_ledger` со списанием 5000 gold через существующую операцию `dh-local-overspend-001`.

Cloudflare D1 / Miniflare отклонила INSERT с сообщением:
`insufficient_gold: SQLITE_CONSTRAINT (extended: SQLITE_CONSTRAINT_TRIGGER)`.
Это подтверждает, что триггер `wallet_ledger_validate` реально блокирует чрезмерное списание на уровне локальной D1.

Контрольный запрос после этой конкретной неудачной вставки ещё не был получен: терминальный блок прервался на APIError, поэтому конечный баланс и отсутствие записи overspend нужно подтвердить отдельным SELECT до закрытия теста. Предыдущая проверка перед повторной попыткой показывала: gold=3800, revision=3, overspend_ledger_entries=0; оба триггера `wallet_ledger_validate` и `wallet_ledger_apply` присутствуют.

Статус теста: **защитный триггер отказал ожидаемую операцию; пост-проверка состояния ожидает выполнения**. Не считать проверку неизменности остатка после отказа законченной до контрольного SELECT.


Итоговая контрольная проверка после отклонённого INSERT выполнена отдельным SELECT:
- `gold_balance=3800`;
- `revision=3`;
- `overspend_entries=0`.

Итог: тест запрета чрезмерного списания в локальной D1 **пройден полностью**. Неудачная попытка не добавила ledger row и не изменила баланс/ревизию. Это проверено на уровне D1 trigger, не через Worker API.


### Локальная D1: проверка неизменяемости wallet ledger — UPDATE (2026-12-18)

В локальной Miniflare D1 выполнена попытка изменить поле `reason` у уже существующей записи `dh-ledger-credit-001` через UPDATE. База отклонила изменение ошибкой:
`wallet_ledger_is_immutable: SQLITE_CONSTRAINT (extended: SQLITE_CONSTRAINT_TRIGGER)`.

Итог: триггер `wallet_ledger_no_update` реально блокирует UPDATE финансовой записи на уровне локальной D1. Проверен прямой SQL-запрос, не Worker API. Отдельная проверка запрета DELETE ещё не выполнена.


### Локальная D1: проверка неизменяемости wallet ledger — DELETE (2026-12-18)

В локальной Miniflare D1 выполнена попытка удалить уже существующую финансовую запись `dh-ledger-credit-001` через DELETE. База отклонила удаление ошибкой:
`wallet_ledger_is_immutable: SQLITE_CONSTRAINT (extended: SQLITE_CONSTRAINT_TRIGGER)`.

Итог: триггер `wallet_ledger_no_delete` реально блокирует DELETE финансовой записи на уровне локальной D1. Вместе с ранее проверенным UPDATE это подтверждает срабатывание обоих триггеров неизменяемости. Контрольное чтение наличия исходной записи после отказа DELETE ещё предстоит выполнить. Проверялись прямые SQL-запросы к локальной D1, не Worker API.


Итоговая контрольная проверка после отклонённых UPDATE и DELETE выполнена отдельным SELECT по кошельку тестового игрока. В журнале по-прежнему присутствуют обе исходные записи:
- `dh-ledger-credit-001`: `gold +5000`, reason `local_test_credit`;
- `dh-ledger-debit-001`: `gold -1200`, reason `local_test_debit`.

Запись credit не была изменена и не удалена. Тесты UPDATE/DELETE guards для локальной D1 **пройдены полностью**. Ранее подтверждённый баланс — 3800 gold, revision=3. Все проверки проведены прямыми SQL-запросами в Miniflare D1; Worker API ещё не задействован.


### Локальная D1: уникальность operation_id (2026-12-18)

В локальной Miniflare D1 выполнена попытка повторно вставить уже существующий `operation_id='dh-local-credit-001'` с другим `operation_type` и другим `request_hash`. Вставка отклонена ошибкой:
`UNIQUE constraint failed: operations.operation_id: SQLITE_CONSTRAINT_PRIMARYKEY`.

Итог: первичный ключ таблицы `operations` блокирует повторную регистрацию одного operation_id. Это подтверждает уникальность идентификатора на уровне схемы D1. **Это не является полной идемпотентностью API**: Worker должен отдельно сравнивать request hash, возвращать сохранённый результат при идентичном повторе и отклонять повтор с другим содержимым. Контрольный SELECT, подтверждающий неизменность исходной операции/ledger/баланса после отклонения, ещё предстоит выполнить. Тест проводился прямым SQL в локальной D1, не через Worker API.


Контрольная проверка после отклонённой повторной регистрации подтвердила:
- `operation_count=1` для `dh-local-credit-001`;
- `ledger_count=1` для этой же операции;
- баланс тестового игрока остался `gold_balance=3800`.

Итог: D1 constraint на первичный ключ операции не позволил создать дубликат; исходная операция и её единственная ledger-запись сохранены, баланс не изменился. Тест уникальности operation_id на уровне локальной D1 **закрыт**. Полная прикладная идемпотентность (same request hash → сохранённый ответ; different hash → конфликт) по-прежнему должна быть реализована и протестирована в Worker API.


### Первый HTTP Worker и D1 health check (2026-12-19)

Создан и проверен первый диагностический HTTP API в локальном Cloudflare Worker:
- `GET /` возвращает JSON с именем сервиса и путём health endpoint.
- `GET /api/health` выполняет запрос к D1 и возвращает состояние подключения.
- Для health/root ограничен HTTP-метод GET; неправильный метод даёт 405, неизвестный путь — 404.
- Локально через браузер получен ответ `{"status":"ok","database":"ok"}`.
- `npm run check` завершился успешно: проверены форматирование, lint и TypeScript.
- `npm test` завершился успешно: 4 Worker/Vitest теста прошли.

### Надёжность D1 integration tests и CI (2026-12-19)

После успешной первой проверки усилена тестовая инфраструктура:
- Health endpoint проверяет наличие всех 28 таблиц, созданных схемой Dead Heat, а не только возможность выполнить произвольный SQL-запрос.
- При отсутствии части схемы endpoint отвечает 503 с кодом `database_schema_unavailable`; при недоступности самой БД — 503 с кодом `database_unavailable`.
- Vitest config читает SQL migration из `backend/migrations` функцией `readD1Migrations()`, передаёт их в тестовый binding и setup-файл применяет через `applyD1Migrations()`. Это убирает зависимость тестов от заранее подготовленного локального состояния D1 и позволяет стартовать с чистой тестовой базы.
- Добавлен отдельный GitHub Actions workflow `.github/workflows/test-worker.yml`, который запускается при изменениях в `backend/**` или самом workflow. Он устанавливает Node.js 26 и выполняет `npm ci`, `npm run check`, `npm test` и `npm run build`. Build не выполняет deploy.
- Эти последние изменения отправлены в `deadheat/phase-1-audit`; новая локальная проверка после получения этих коммитов ожидает выполнения владельцем. Не считать их прошедшими локальные/CI тесты до получения фактических результатов.

Безопасность и границы:
- В этом этапе нет endpoint для создания аккаунта, изменения профиля, баланса, инвентаря, покупок или матчей.
- Нет Firebase/Telegram credentials, внешней авторизации или платежей.
- `DB` остаётся локальной D1 привязкой с `dev.remote: false`; удалённая база не создавалась.
- `cf deploy` не запускался; `main`, опубликованный сайт, production Firebase и пользовательские данные не затрагивались.


### Первый запуск Worker CI в чистом GitHub runner (2026-12-19)

Workflow `.github/workflows/test-worker.yml` автоматически запустился после добавления. Run `50472123206`:
- Checkout и установка Node.js 26.15.0 прошли успешно.
- `npm ci` успешно установил 122 пакета; npm audit сообщил 0 vulnerabilities.
- `npm run check` остановился на форматировании трёх новых файлов: `backend/src/index.ts`, `backend/test/index.test.ts`, `backend/vitest.config.ts`.
- Из-за остановки на check шаги `npm test` и `npm run build` были пропущены.
- Ошибка не относится к Cloudflare D1 или TypeScript: formatter явно предложил `vp check --fix`. Требуется применить штатное форматирование, повторить check/test/build и получить успешный CI run.


### Исправление типизации test-only D1 binding (2026-12-19)

Первый CI run `50472123206` выявил небезопасное приведение типа `env as TestEnvironment` в setup-файле миграций. Ошибка была моей при добавлении test-only binding: локальные smoke tests (4/4) и Worker build прошли, но строгий lint/type check остановился на `typescript(no-unsafe-type-assertion)`.

Исправление отправлено в рабочую ветку:
- Удалено небезопасное type assertion.
- Добавлена декларация расширения публичного `Cloudflare.Env` в `backend/test/env.d.ts`, где тип `TEST_MIGRATIONS` выводится из второго параметра `applyD1Migrations`.
- Setup-файл теперь обращается напрямую к типизированным `env.DB` и `env.TEST_MIGRATIONS`.

Основание: актуальная документация Cloudflare рекомендует расширять публичный `Cloudflare.Env` через declaration merging в отдельном исходном TypeScript-файле, не редактируя сгенерированные типы. См. https://developers.cloudflare.com/workers/languages/typescript/ и https://developers.cloudflare.com/workers/testing/vitest-integration/configuration/.

Статус после исправления: требуется локально получить новые коммиты и повторить `npm run check`, `npm test`, `npm run build`; затем подтвердить успешный GitHub Actions run. До этого type fix считается внесённым, но не подтверждённым проверкой.


### Первый полностью зелёный backend CI и повторный аудит legacy-клиента (2026-12-19)

После коммита `179199a` GitHub Actions run `50473116964` завершился с итогом `success`. Проверены все этапы:
- установка Node.js 26 и npm dependencies;
- `npm run check` — форматирование, lint и TypeScript;
- `npm test` — Worker/D1 integration tests;
- `npm run build` — сборка Worker без deployment.

В рабочей ветке выполнен повторный статический аудит `index.html` текущего коммита. Подробные результаты и точные диапазоны строк добавлены в `DEAD_HEAT_AUDIT_PHASE_1.md`, раздел 8.

Ключевые подтверждённые выводы:
- Browser save: `localStorage["zomdash_v2"]`; Telegram save: Telegram CloudStorage chunks `zd_c*` + `zd_meta`.
- Клиент генерирует browser pid локально; при обнаружении Telegram `norm()` подменяет его на `tg` + ID из `initDataUnsafe.user`. Это ещё не server-verified identity.
- В текущем `index.html` не обнаружена интеграция Firebase Authentication.
- Firebase RTDB REST helper calls выполняются напрямую из браузера через `.json` URLs. Фактические Rules и используемый игроками endpoint не проверялись; нельзя делать вывод, что база открыта, без чтения реальных Rules.
- Балансы, награды, магазин, settlement и ставки изменяются в клиентском объекте профиля. `paydone()` вызывает локальную выдачу кристаллов без независимого server-side подтверждения successful payment.
- Legacy данные распределены между localStorage, Telegram CloudStorage, RTDB и экспортируемыми JSON. Автоматически связывать/суммировать такие сохранения нельзя.

Следующий архитектурный шаг уточнён: сначала подготовить безопасную identity и legacy migration стратегию, затем реализовать только защищённое получение/создание профиля. Никаких mutation endpoints для валюты, покупок, ставок или матчей до проверки аутентификации не добавлять.

Границы: текущий аудит статический; пользовательские устройства/CloudStorage, production RTDB, Security Rules и платежи не проверялись и не изменялись. `main`, опубликованный сайт, production Firebase, локальная D1 и сохранения игроков не затрагивались.

### Требование широкой поддержки устройств и платформ (2026-12-19)

По прямому уточнению владельца Dead Heat должна, по мере технической и экономической возможности, запускаться на максимально широком наборе устройств и платформ. Цель — возможность начать игру на одном совместимом устройстве и продолжить на другом без потери аккаунта, прогресса и ценностей.

Обновлены документы в рабочей ветке deadheat/phase-1-audit:
- DEAD_HEAT_REQUIREMENTS.md, новый раздел 14 — обязательное долгосрочное требование мультиплатформенности и переключения между устройствами.
- DEAD_HEAT_DATABASE_DESIGN.md, новый раздел 13 — платформенно-независимый API, расширяемая система identity, переносимый клиент, серверное сохранение, работа при потере сети и поэтапный охват платформ.

Зафиксированные принципы:
- один серверный playerId, аккаунт и игровой мир для всех клиентов;
- первоочередной охват современных браузеров на ПК, ноутбуках, смартфонах и планшетах, плюс Telegram Mini App;
- PWA и отдельные нативные приложения — последующие варианты расширения;
- возможность в перспективе оценить консоли, Smart TV и другие платформы, но без обещания совместимости до технической проверки и оценки требований платформ;
- интерфейс и ввод адаптируются под экран и устройство; игровые правила и авторитетное состояние не дублируются в отдельных сборках;
- local cache не является главным хранилищем; после входа игрок восстанавливает серверный прогресс на другом устройстве;
- модель identity должна допускать добавление новых провайдеров без смены playerId.

Это изменение требований и архитектурной документации. Исходный игровой клиент, backend-код, SQL-схема, production сайт, main, Firebase Rules, production RTDB и пользовательские данные не изменялись. Новые платформы ещё не реализовывались и не тестировались.

### Расширяемая система способов входа — подготовка схемы (2026-12-19)

При подготовке единого аккаунта выявлено несоответствие: долгосрочное требование допускает новые устройства и провайдеры входа, но исходная D1-схема ограничивала identities и коды привязки только значениями firebase/telegram.

Исправлено в рабочей ветке deadheat/phase-1-audit:
- database/schema_v1_draft.sql: provider и target_provider теперь принимают нормализованные lowercase-slug длиной 2–32 символа; это позволяет расширять список поставщиков без смены playerId.
- backend/migrations/0002_expand_identity_providers.sql: новая последовательная миграция перестраивает только identities и identity_link_codes, переносит все существующие поля и строки и заменяет закрытые списки на проверку формата. Миграция 0001 не переписывалась.
- DEAD_HEAT_DATABASE_DESIGN.md: уточнено, что provider обозначает доверенный механизм/поставщика проверки субъекта. При использовании Firebase Authentication для email/Google/Apple способы входа могут быть объединены под одним проверенным Firebase UID; прямые провайдеры в будущем получают собственную проверку.
- tests/test_d1_schema.py: добавлены проверки нескольких допустимых provider-slug и отклонения неправильного формата.
- backend/test/index.test.ts: добавлен D1 integration test для будущих provider-slug и target_provider в коде привязки.

Это подготовка модели, а не включение готовых способов входа. На текущем этапе нет Firebase Auth, Telegram auth endpoint, Steam/Apple/Google verifier или account creation endpoint. Перед их реализацией требуется отдельная проверка токенов/подписей каждого выбранного провайдера.

Статус проверки на момент записи: изменения отправлены в рабочую ветку; локальные check/test/build и GitHub Actions для нового изменения ожидают подтверждения. Production DB, Firebase Rules, main, опубликованный сайт, платёжные операции и пользовательские данные не изменялись.

### Проверка расширяемой identity-схемы и новой D1-миграции (2026-12-19)

После исправления форматирования интеграционного теста получены успешные результаты GitHub Actions:
- D1 schema smoke run 50478992376: 12/12 Python SQLite smoke tests passed, включая проверку допустимых и недопустимых provider-slug и target_provider.
- Worker run 50479100274: успешно прошли форматирование/lint/TypeScript, 5 Worker/Vitest тестов и сборка Worker. Новый тест применил миграции с нуля в тестовом D1, добавил identity providers google/apple/steam и link code target_provider=steam.
- Предыдущий Worker run 50478996178 остановился на форматировании backend/test/index.test.ts; файл исправлен в commit cb81e780ebd95c507b8f349a8152de9255a507a4, повторный run завершился успешно.

Проверено: SQL миграции 0002 выполняется в тестовом D1; схема принимает новые lowercase-slug, сохраняя uniqueness provider+subject и player+provider. Неправильно сформированные provider names отклоняются тестом SQLite.

Ограничение: тесты подтверждают структуру и возможность добавить новые provider-slug, но не реализуют и не проверяют реальную авторизацию Firebase, Telegram, Apple, Google или Steam. Для каждого способа входа всё ещё нужна отдельная серверная проверка токена/подписи. Локальная Ubuntu-копия владельца пока ожидает pull и повторную командную проверку.

Production Firebase, Firebase Rules, опубликованный сайт, main, remote D1 и данные игроков не затрагивались. Build workflow не выполнял deployment.


### Передача контекста между чатами и account bootstrap (19.12.2026)

Создан единый стартовый документ `DEAD_HEAT_CHAT_HANDOFF.md` для продолжения проекта в новых чатах. В нём собраны:
- конечная цель Dead Heat и принципы единого аккаунта/playerId;
- стиль работы и правила взаимодействия с владельцем;
- строгие ограничения по production, Firebase, базам данных, публикации и пользовательским данным;
- карта документов и текущая техническая архитектура;
- состояние backend, identity-схемы и account bootstrap;
- фактически подтверждённые локальные и GitHub CI проверки;
- legacy-риски, резервные копии, незакрытые задачи и дорожная карта;
- готовый текст-инструкция, который владелец может вставить в новый чат.

Последний технический commit перед документированием: `676b7154363333be99b27b0c2827095fdd32ae6d`. Локально пользователь подтвердил format/check, 9/9 Worker tests и build; GitHub Actions run `50479842237` для этого commit завершился success. Account bootstrap остаётся внутренним модулем: публичная авторизация и `/api/me` ещё не реализованы.

Документы по передаче добавлены только в рабочую ветку `deadheat/phase-1-audit`. Никаких изменений backend-кода, production, Firebase Rules, удалённой D1, платёжных настроек или игровых данных не выполнялось.

Правило на будущее: после каждого существенного этапа обновлять `DEAD_HEAT_CHAT_HANDOFF.md` и добавлять хронологическую запись в этот журнал, чтобы следующий чат начинал с проверенного текущего состояния.


### Проектирование безопасной авторизации и единого профиля (19.12.2026)

Перед разработкой auth endpoints повторно сверены текущий HEAD `e7f9712fe3b70fd0f8ddecbb3451c1fdab097298`, `DEAD_HEAT_DATABASE_DESIGN.md`, `backend/src/account.ts`, Worker entrypoint, локальная конфигурация D1, account tests и identity migrations.

Подтверждено:
- `getOrCreatePlayerForVerifiedIdentity()` готов как внутренний helper, но публичными маршрутами не вызывается.
- Worker пока имеет только `/` и `/api/health`.
- D1 identity/link-code schema существует; `provider + provider_subject` уникальны, один provider на player уникален.
- Таблицы пользовательских сессий пока нет.
- Firebase Authentication не включён/не настроен; Firebase Project ID для проверки токена в handoff не зафиксирован.
- Telegram Bot Token не настроен и не добавлялся в репозиторий.

Создан `DEAD_HEAT_AUTH_DESIGN.md` с протоколами, API-контрактами, безопасной привязкой двух identity, secret handling, критериями тестирования и поэтапным планом. Основные решения:
- web identity: Firebase UID после полной проверки ID token в Worker (RS256, подпись, kid, exp, iat, aud, iss, sub, auth_time);
- Telegram identity: ID пользователя только из успешно проверенного исходного initData; Bot Token будет храниться как Worker Secret;
- оба способа входа отображаются на один server-side playerId;
- profile routes только read-only до отдельной реализации application sessions;
- любые конфликты уже привязанной identity блокируются, без автоматического merge;
- никакие credentials не передаются ассистенту и не сохраняются в Git.

Внешняя документация перепроверена 19.12.2026:
- Firebase ID token отправляется клиентом backend по HTTPS и проверяется сервером; claims и сертификатные ключи сверяются по Firebase guidance.
- Telegram initData нужно передавать на backend и проверять HMAC и auth_date.
- `@tma.js/init-data` документирует поддержку Cloudflare Workers; `jose` поддерживает Cloudflare Workers/Web Crypto (актуальный npm release на дату проверки — 6.3.1).
- Cloudflare рекомендует хранить auth tokens в Secrets, не в открытых variables/source.

Источники и подробные ссылки записаны в `DEAD_HEAT_AUTH_DESIGN.md`.

**Следующее действие:** реализовать изолированные verifier modules и unit tests с тестовыми фикстурами, без настоящего Bot Token, без Firebase credentials и без включения Firebase Auth. Затем — только локальные auth routes и read-only `GET /api/me`. До разработки state-changing endpoints обязательно спроектировать application sessions.

Границы: создана документация. Backend-код, SQL migrations, Worker bindings, package dependencies, production Firebase, Rules, опубликованный сайт, удалённая D1 и данные игроков не менялись. Deployment не выполнялся.


### Реализация первых verifier-модулей авторизации (19.12.2026)

В рабочую ветку добавлены:
- `backend/src/auth/firebase.ts`: проверка Firebase ID token через `jose@6.3.1`; разрешён только RS256, проверяются подпись, kid, exp, iat, aud, iss, sub и auth_time. Сертификаты Google загружаются с официального x509 endpoint и кэшируются по Cache-Control max-age.
- `backend/src/auth/telegram.ts`: проверка исходной Telegram Mini App initData по Bot Token HMAC-SHA256 на Web Crypto; дубликаты параметров отклоняются, hash сравнивается по времени исполнения, проверяется auth_date и user.id берётся только из подписанного user JSON.
- `backend/test/auth/firebase.test.ts`: тесты валидной подписи, claims, изменённой подписи, kid, X509 parsing и срока кэширования сертификатов. Для теста JWT используется созданная во время теста пара ключей; внешние секреты не нужны.
- `backend/test/auth/telegram.test.ts`: тесты официального примера Telegram, подмены параметров, неверного Bot Token, expiration/future timestamp, дубликатов, размера запроса и некорректного ID.
- `jose@6.3.1` добавлен в зависимости backend и package-lock.

Подтверждённая внешняя основа: Firebase требует проверить RS256 и Google x509 key, а также exp/iat/aud/iss/sub/auth_time; Telegram документирует Bot Token HMAC алгоритм и рекомендует передавать исходный initData на сервер. `jose` публикует поддержку Cloudflare Workers/Web Crypto. Документальные источники приведены в `DEAD_HEAT_AUTH_DESIGN.md`.

**Статус проверки:** код и тесты добавлены, но пока не запущены владельцем локально и CI ещё не подтверждён. Не объявлять verifier готовыми до проверки форматирования, типизации, тестов и сборки на Workerd.

**Границы:** реальные Telegram Bot Token и Firebase Project ID не добавлялись; Firebase Authentication не включался. Worker routes, D1, production Firebase, Rules, сайт, платежи и данные игроков не менялись. Deployment не выполнялся.


### Ревизия verifier-тестов после первого CI запуска (19.12.2026)

GitHub Actions run `50482645939` для commit `b4156d6d11f784599c57868561a41f72581fcce2` завершился failure на шаге форматирования. `npm ci` прошёл, уязвимостей в npm audit не обнаружено; шаги тестов и сборки были пропущены, поэтому это не результат проверки логики.

При дополнительном чтении кода выявлены и исправляются:
- default Firebase certificate resolver должен жить на уровне Worker isolate, иначе кэш max-age не переиспользуется между запросами;
- тест подмены подписи должен менять значимые первые байты JWT signature, а не потенциально незначащие padding bits последнего Base64URL символа;
- Telegram malformed-user тест должен рассчитывать HMAC по точному newline-separated data-check-string, иначе он проверял бы только неверную подпись;
- в cache resolver добавлены проверки поведения unknown kid;
- срок свежести Telegram initData уточнён до 15 минут для первоначального входа (не отключать expiration validation; application sessions — отдельный этап).

Эти поправки отправлены отдельным коммитом. До следующего успешного CI run verifier-код не считать проверенным.


### Исправления замечаний lint/type check в auth verifier (19.12.2026)

Пользователь получил и запустил verifier-код на Ubuntu:
- `npm ci` — успешно, 0 vulnerabilities;
- `npm run format` — успешно, все 15 файлов отформатированы;
- `npm run check` — обнаружил 6 lint/type/style замечаний:
  1. неиспользуемый `bytesToHex`;
  2. generic `Record<string, unknown>` в проверке Telegram user JSON;
  3. локальная функция now в Telegram test;
  4. локальная fetcher-функция в Firebase test;
  5. inline type import для JOSE;
  6. generic `Record<string, unknown>` в проверке Google certificates.
- Из-за ошибки `check` команды `npm test` и `npm run build` не выполнялись.

Исправления внесены в рабочую ветку:
- удалён unused helper;
- Firebase external cert JSON сужается до `Record<string, string>` после runtime проверки значений;
- Telegram user JSON сужается через конкретный shape `{ id: unknown }` и `Object.hasOwn`;
- test helpers вынесены на module scope;
- type import JOSE оформлен отдельным `import type`.

Статус: исправления отправлены в GitHub; требуется повторный локальный format/check/test/build и успешный CI. До этого verifier не считать проверенным.


### Проверка verifier-модулей и проектирование application sessions (19.12.2026)

Пользователь синхронизировал локальную Ubuntu-копию с commit `fcdca050db831043422f45535c891f47594df753`, затем выполнил:
- `npm run format` — успешно;
- `npm run check` — успешно: форматирование, lint и TypeScript без предупреждений/ошибок;
- `npm test` — 4 test files, 21/21 тестов успешно;
- `npm run build` — успешно, Worker build завершён без deployment.

Форматировочные изменения пяти файлов были сохранены в Git Stash, после чего владелец выполнил commit `3ba9f4f7565efa3452b7039aec9238c3e8c5128e` (`fix: format auth verifiers and tests`) и отправил его в `deadheat/phase-1-audit`. GitHub Actions Worker Workflow №14, run `50483664154`, завершился `success`: install, format/lint/type check, Worker+D1 tests и build. Ошибка предыдущего CI run №13 была только formatting; новый commit устранил её. Предупреждение Git credential helper о версии Git не помешало push.

Пользователь подтвердил:
- `git status -sb` — чистое рабочее дерево, ветка синхронизирована с origin;
- `git stash list` — `stash@{0}` содержит резервную копию только formatter-изменений. Stash сохранён, не применён и не удалён.

На текущем HEAD проверены исходники:
- Firebase verifier принимает только корректный Firebase ID token с RS256 и проверяет подпись Google, kid и необходимые claims.
- Telegram verifier принимает исходную initData строку и извлекает numeric user ID только после HMAC verification и проверки auth_date.
- Оба verifier имеют unit tests; это не является публичным входом, поскольку HTTP auth routes отсутствуют.

Создана отдельная спецификация `DEAD_HEAT_SESSION_DESIGN.md` для следующей стадии. Она фиксирует:
- opaque случайные access/refresh tokens (32 случайных байта) и хранение только SHA-256 hashes в D1;
- начальные TTL: access 15 минут, idle refresh 30 дней, абсолютный предел сессии 90 дней;
- single-use refresh rotation с compare-and-swap, хранением hash непосредственного предыдущего refresh token и отзывом сессии при его повторном использовании;
- session guard, logout/revoke-all, запрет доверия client playerId;
- browser HttpOnly Secure SameSite cookie + CSRF/Origin checks, при условии same-site расположения frontend/API;
- Telegram SecureStorage (runtime support check), без fallback в CloudStorage/DeviceStorage/localStorage; если SecureStorage недоступно — повторное подтверждение через свежее initData при следующем запуске;
- требования к D1 conditional update, concurrency/replay tests и локальной интеграционной проверке.

Внешняя документация проверена 19.12.2026:
- Cloudflare D1 batch работает как последовательная атомарная SQLite-транзакция; UPDATE без совпавшей строки не вызывает rollback, поэтому результат conditional update нужно проверять.
- Telegram Bot API 9.0 добавляет SecureStorage; официальный документ указывает iOS Keychain и Android Keystore и лимит 10 item на пользователя/бота; поддержка должна проверяться во время выполнения.
- OWASP рекомендует непредсказуемые случайные session IDs, защищённое хранение, HTTPS, HttpOnly/Secure cookie attributes, CSRF defenses и idle/absolute session timeouts.

**Следующий этап:** реализовать локальную миграцию `0003_player_sessions.sql`, session service и тесты по `DEAD_HEAT_SESSION_DESIGN.md`. Только после их успешного локального и CI прохождения подключать verifier-модули к публичным auth routes и `GET /api/me`.

Границы: создана документация. SQL migration, session service, auth routes, worker bindings, Firebase project settings, Telegram Bot Token, remote D1, production Firebase/RTDB/Rules, опубликованный сайт, платежи и реальные данные игроков не изменялись. `main` не менялась, merge/deploy не выполнялись.


**Уточнение HEAD после документирования session architecture:** docs-only commit `3a2ab3817aa22d61fde397afe587321aeceee348` (`docs: define secure application session architecture`) создан поверх успешного backend-code commit `3ba9f4f7565efa3452b7039aec9238c3e8c5128e`. В docs-only commit backend code не менялся; отдельный Worker CI не ожидался. Локальная Ubuntu-копия владельца теперь должна выполнить fast-forward pull этого docs commit перед началом следующего этапа.


**Исправление handoff metadata:** header с последним backend-code commit скорректирован на `3ba9f4f7565efa3452b7039aec9238c3e8c5128e`; это последний commit, для которого локальные и GitHub Worker checks доказанно успешны. Документальные commits `3a2ab3817aa22d61fde397afe587321aeceee348` и `19bb1730c7aa433732ff0c330bbadedb86794dec` не меняли backend code.


## 19.12.2026 — завершение session service и подтверждение GitHub CI

После предыдущих formatting-only CI failures локальные изменения, полученные командой `npm run format`, были сохранены отдельно в stash, затем владелец синхронизировал branch с исправлениями lint в commit `8c76348d0aa79437dcc1a2aa34ac37ab26bc39e1`. Formatter output был проверен локально и сохранён владельцем в commit:

- `075707442ead3310d8ca87c31893daf51190a68e` — `fix(auth): apply session formatter output`.
- Commit успешно отправлен в `deadheat/phase-1-audit`; push завершился успешно. Git credential helper выдал предупреждение о версии Git, но remote подтвердил обновление branch.

Локальные backend-проверки владельца после formatter pass:
- `npm run format` — success;
- `npm run check` — pass: все 17 файлов корректно отформатированы, lint/typecheck без warnings/errors на 15 файлах;
- `npm test` — 5 test files, **31/31 tests passed**, включая 10 session integration tests;
- `npm run build` — Worker build success, deployment не выполнялся.

GitHub Actions Worker workflow №19, run `50524647976`, для commit `075707442ead3310d8ca87c31893daf51190a68e` завершился **success**. В полном workflow прошли установка зависимостей, format/lint/type checks, Worker + D1 integration tests и build без deployment. Предыдущий run №18 на `8c76348` остановился только на форматировании двух файлов; это исправлено точным formatter output.

После успешной проверки синхронизирована архитектурная документация:
- `c47701264d657b76dc197b71013d04758976e49b` — обновлён `DEAD_HEAT_SESSION_DESIGN.md`: зафиксирован реализованный статус D1 session migration/service; уточнён browser CSRF transport: HttpOnly refresh cookie + отдельная JS-readable CSRF cookie `__Host-dh_csrf`, точный Origin allowlist, равенство cookie/header и hash comparison с D1.
- `1bb30fd9b4dcabd5fa19bfad5063618eacfa880c` — обновлён `DEAD_HEAT_AUTH_DESIGN.md`: session foundation отмечен выполненным, оставшиеся HTTP/CSRF/client integration задачи отделены от уже протестированного внутреннего сервиса.
- `ddd9510b8cf73104e47fb57c021a6d2450e080ad` — обновлён `DEAD_HEAT_CHAT_HANDOFF.md`: новый backend HEAD, CI, тесты, ограничения и следующая дорожная карта.

**Текущее доказанное состояние:** verifier-ы Firebase и Telegram, account bootstrap, D1 session migration и внутренний session service реализованы; локальные 31/31 тестов и GitHub Actions прошли. Сессии пока не подключены к HTTP. Worker по-прежнему предоставляет только `/` и `/api/health`.

**Следующий рабочий этап:** реализовать browser CSRF validation и HTTP adapter, затем подключить Firebase/Telegram verifier-ы к login routes, session service к refresh/logout, и добавить read-only `GET /api/me`. До локального end-to-end прохождения не подключать legacy client и не добавлять state-changing игровые endpoints.

**Границы безопасности:** `main`, production site, remote D1, Firebase Authentication settings, Firebase RTDB/Rules, payments, player data and real credentials не менялись. `cf deploy` не выполнялся. Все изменения — только в `deadheat/phase-1-audit`.


## 19.12.2026 — локальный HTTP auth API реализован; 40/40 тестов и GitHub CI успешны

После реализации HTTP adapter в backend/src/auth/http.ts и подключения его в Worker entrypoint были исправлены type/lint issues и применён точный formatter output. Все изменения остались в deadheat/phase-1-audit.

Ключевые backend commits:
- 63c704959bb16154bf1ff28780ddf2b4d2a850af — первый HTTP auth adapter и route tests.
- c95f8b4317c0e9352b645be6c26812e662c3d0bb — web session creation/refresh hardening и разделение refresh transports.
- 20852fa36f506fc817a6993c31e5282585401e11 — logout-all response count и stream handling.
- 24079562e64ee0d8867921c11ac9fa4cd85bb04c — экспорт adapter и подключение маршрутов к Worker entrypoint.
- e526387da99bc92392b8eef627881625ad80ba27 — исправления TypeScript/lint.
- 95e8b30dd6e2e072c547dca65e0f8f440ccd78bf — проверка stream chunks без запрещённого instanceof.
- 5dcc34f95abd28d0a1755bcc87989eb84a468c4e — formatter output для backend/src/auth/http.ts и backend/test/auth/http.test.ts.

Реализованные маршруты:
- POST /api/auth/firebase — только после provider verifier; создаёт web session; refresh выдаётся только HttpOnly cookie, CSRF token — отдельная readable cookie.
- POST /api/auth/telegram — принимает исходный initData, verifier возвращает verified identity; выдаёт Telegram session и refresh token для защищённого хранения клиентом.
- POST /api/auth/refresh — web transport проверяет Origin + CSRF cookie/header/hash и обновляет cookies; Telegram JSON transport принимает только Telegram session refresh.
- POST /api/auth/logout, POST /api/auth/logout-all — отзыв текущей или всех сессий соответствующего server-side playerId.
- GET /api/me — read-only профиль, прогресс и wallet, playerId берётся из access session, а не из query/body.

HTTP security controls в prototype:
- exact configured Origin allowlist, restricted CORS preflight/headers/methods;
- HttpOnly Secure SameSite=Strict refresh cookie + separate Secure SameSite=Strict CSRF cookie;
- web refresh token не выдаётся в JSON и не может обновляться Telegram JSON route;
- ограничение body size, Content-Type validation, method validation, no-store JSON responses;
- D1 stores only hashes of server session tokens.

Локальные проверки владельца на HEAD 5dcc34f:
- npm run format — success (19 files);
- npm run check — success, lint/types без warnings/errors;
- npm test — **6 test files, 40/40 tests passed**;
- npm run build — success, Worker bundle built without deployment.

GitHub Actions Worker workflow №26, run 50527230902, commit 5dcc34f95abd28d0a1755bcc87989eb84a468c4e — **success**: dependency install, formatting/lint/type checks, Worker + D1 integration tests, Worker build without deployment.

Во время локального теста Wrangler вывел предупреждение, что TELEGRAM_BOT_TOKEN отсутствует в локальном test environment. Все fixture-based tests прошли; реальный Bot Token не требуется для этих тестов и не передавался в чат.

**Ограничения и следующие шаги:** rate limiting / abuse protection ещё не реализованы; Firebase Project ID остаётся not-configured; Telegram Bot Token не настроен; browser cookie flow и Telegram SecureStorage не проверены в настоящих клиентах; production domains/origins не определены; identity linking и game APIs впереди. До этих задач auth API не открывать для внешних пользователей.

**Границы:** main, production site, remote D1, Firebase/RTDB/Rules, payments и реальные player data не менялись. cf deploy не выполнялся.


## 20.12.2026 — Cloudflare auth rate limiting и подтверждение GitHub CI №28

В рабочей ветке `deadheat/phase-1-audit` завершён базовый этап rate limiting.

Ключевые commits:
- `0b3f461bd70b334ed66c0e4b5929531bc1d7269e` — `feat(auth): add Cloudflare auth rate limiting`; добавлен `AUTH_RATE_LIMITER` binding (30 запросов / 60 секунд), проверка `CF-Connecting-IP`, ответ 429 с `Retry-After: 60` и fail-closed 503 при недоступном IP.
- `a8b7cdbe8a92edb31b15f7e5ac8bcd6f2d797a0e` — `style(auth): format rate limit handler`; только formatter changes в `backend/src/auth/http.ts` и `backend/test/auth/http.test.ts`, логика не менялась.

Локальные проверки владельца после синхронизации с `0b3f461`:
- `npm run format` — success, все 19 файлов отформатированы;
- `npm run check` — success, форматирование, lint и TypeScript без warnings/errors;
- `npm test` — **6 test files, 41/41 tests passed**;
- `npm run build` — success, Worker build без deployment.
- Wrangler предупредил об отсутствующем локальном `TELEGRAM_BOT_TOKEN`; fixture-based tests прошли, реальный токен для них не нужен.

Formatter diff проверен до коммита: он меняет только переносы строк в ответе `rate_limited` и удаляет лишнюю пустую строку в тесте. Push `a8b7cdb` в рабочую ветку прошёл успешно.

GitHub Actions Worker workflow №28, run `50529523950`, для commit `a8b7cdbe8a92edb31b15f7e5ac8bcd6f2d797a0e` завершился **success**. Успешны все шаги: install dependencies, formatting/lint/types, Worker + D1 integration tests и build without deployment.

### Текущая реализация и ограничения rate limiter

- `backend/cloudflare.config.ts`: binding `AUTH_RATE_LIMITER`, namespace `24280077501`, simple limit 30 / period 60 секунд.
- `backend/src/auth/http.ts`: общий ключ `auth:<CF-Connecting-IP>`; лимит применяется к auth/profile paths; OPTIONS и неверные методы обходят счётчик. Отсутствующий или слишком длинный IP приводит к 503 `rate_limit_unavailable`; отказ лимитера — к 429 `rate_limited` + `Retry-After: 60`.
- HTTP tests проверяют 429 через внедрённый `checkRateLimit`, но не проверяют напрямую default binding path, отсутствующий IP и ошибку binding. Это следующий небольшой тестовый шаг.
- Cloudflare документирует Workers Rate Limiting API как approximate, per-location/per-colo, eventually consistent; порог может быть превышен. IP-ключи могут объединять пользователей за NAT/VPN и не являются надёжным глобальным идентификатором. Ссылка: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/ (документация проверена 20.12.2026).
- Текущий limiter — предварительный сетевой барьер, не строгая защита от распределённого abuse. Для строгого глобального лимита в будущем отдельно оценить Durable Objects; пока не добавлять лишнюю инфраструктуру без требований.

**Границы безопасности:** main, production site, remote D1, production Firebase/RTDB/Rules, payments, реальные данные игроков и credentials не менялись. `cf deploy` не выполнялся. Все изменения — только в `deadheat/phase-1-audit`.

**Следующий шаг:** добавить unit tests для default rate limiter binding (CF-Connecting-IP key, success/failure, missing/invalid IP и binding error), затем снова выполнить format/check/test/build и проверить CI. После этого отдельно провести auth security review и решить, как разграничить общий IP budget.

## 20.12.2026 — Исправление CORS preflight и регрессионный тест

В рабочей ветке `deadheat/phase-1-audit` обнаружена и исправлена ошибка проверки CORS preflight.

### Что было исправлено

Ранее preflight принимал `GET` и `POST` для всех auth-маршрутов, хотя фактические HTTP-маршруты имеют разные методы.

Теперь:
- `/api/me` разрешает `GET, OPTIONS`;
- auth-маршруты разрешают `POST, OPTIONS`;
- метод preflight проверяется через существующую `isExpectedMethod(path, method)`;
- при неподдерживаемом методе возвращается HTTP 405 с соответствующим `Allow`.

Добавлен регрессионный тест:
`rejects CORS preflight methods that are unsupported by the requested route`.

Он проверяет отклонение GET для `/api/auth/telegram` и POST для `/api/me`.

### Локальные проверки

- `npm test` — **6 файлов, 46/46 тестов успешно**.
- `npm run format` — успешно.
- `npm run check` — успешно; все 19 файлов отформатированы, lint и TypeScript без ошибок и предупреждений.
- `git diff --check` — успешно.
- Изучен полный diff; изменены только `backend/src/auth/http.ts` и `backend/test/auth/http.test.ts`.

Предупреждения о локально отсутствующем `TELEGRAM_BOT_TOKEN` не повлияли на тесты. Реальный токен не добавлялся.

### Текущее состояние

- Ветка: `deadheat/phase-1-audit`.
- Последняя подтверждённая базовая версия до текущих локальных изменений: `41a6c17`.
- Два файла с исправлением CORS пока изменены локально.
- Commit и push этого исправления ещё не выполнены.
- Build и GitHub Actions для нового исправления ещё не запускались.

**Следующий шаг:** повторно проверить ветку и diff, затем зафиксировать исправление отдельным commit и отправить только в `deadheat/phase-1-audit`. После push проверить GitHub Actions.

**Границы безопасности:** main, production, удалённые базы, Firebase/RTDB/Rules, платежи и реальные данные игроков не менялись. `cf deploy` не выполнялся.


## 20.12.2026 — HTTP logout-all regression coverage; commit 7f4717a; CI №31 success

Добавлен HTTP-level тест в `backend/test/auth/http.test.ts`:
`revokes all sessions of the authenticated player without affecting another player`.

Проверяемый сценарий:
- один подтверждённый Firebase test identity создаёт две отдельные сессии;
- другая identity создаёт отдельную сессию другого игрока;
- первый игрок вызывает `POST /api/auth/logout-all`;
- API сообщает `revokedSessions: 2`;
- обе сессии первого игрока получают 401 на `GET /api/me`;
- сессия другого игрока продолжает получать 200.

Проверки на локальной Ubuntu/WSL:
- `vp fmt test/auth/http.test.ts --check` — success;
- `git diff --check` — success;
- `vp check` — 19 файлов форматированы, lint/type checks без warnings/errors на 17 файлах;
- `cf build` — success, 55 modules transformed, Worker build без deployment;
- `vp test` — **6 test files, 47/47 tests passed**.
- В тестовом окружении остаётся предупреждение об отсутствующем `TELEGRAM_BOT_TOKEN`; fixture-based tests прошли, реальный токен не добавлялся.

Git:
- `7f4717af9bcdea3ffd98b491b2bf2c3cd9662278` — `test(auth): cover logout-all HTTP flow`.
- Push в `deadheat/phase-1-audit` прошёл успешно; parent commit — `7d2e6afe1aa368431146e7c70bd55bd388e01e27`.
- В commit включён только `backend/test/auth/http.test.ts` (+63 строки).

GitHub Actions:
- Worker workflow №31, run `50628234572`, head SHA `7f4717af9bcdea3ffd98b491b2bf2c3cd9662278` — **success**.
- Успешны dependency install, formatting/lint/type checks, Worker + D1 integration tests и Worker build without deployment.

Следующий шаг: перед продолжением проверить локальную ветку/рабочее дерево, затем продолжить отдельный auth security review. Не менять `main`, production, удалённые базы, Firebase/RTDB/Rules, платежи или реальные данные игроков; `cf deploy` не выполнять.


## 20.12.2026 — синхронизация локальной ветки и актуализация handoff

Владелец синхронизировал локальную Ubuntu/WSL-копию с удалённой рабочей веткой:
- `git fetch origin` обнаружил, что локальная tracking ref отставала на три docs-only commits;
- `git pull --ff-only origin deadheat/phase-1-audit` выполнил безопасный fast-forward с `7f4717a` до `f449d77`;
- контрольный `git status --short --branch` подтвердил чистое дерево и совпадение локальной ветки с `origin/deadheat/phase-1-audit` на `f449d7770f0b6ca762686ec68e39a4cc1c4a458e`.

При чтении `DEAD_HEAT_CHAT_HANDOFF.md` обнаружены устаревшие сведения в разделах 5, 7, 10, 11 и 14: они ссылались на HEAD `a8b7cdb`, 41/41 тестов и незакоммиченное CORS исправление. Handoff обновлён на текущий подтверждённый статус:
- backend-related commit `7f4717a`, HEAD ветки `f449d77` (последующие commits — docs-only);
- локальные проверки `vp check`, `cf build`, `vp test`: 47/47 tests passed;
- GitHub Actions Worker workflow №31 — success;
- CORS route-specific preflight и logout-all HTTP regression test завершены и опубликованы;
- уточнено фактическое покрытие rate limiter tests: binding key, success, 429, missing IP и binding exception уже покрыты; отдельный тест чрезмерно длинного/некорректного IP ещё следует оценить.

Обновление handoff — docs-only commit `a534dcfb743334583b36fc862595fc5b00f6deab`. Backend code, tests, production, main, remote D1, Firebase/RTDB/Rules, payments и реальные player data не менялись. `cf deploy` не выполнялся.

**Следующий шаг:** синхронизировать локальную копию с новым docs-only commit, затем продолжить auth security review; начать с проверки rate limiter edge case и анализа login/refresh/logout flows. Перед любыми изменениями снова проверить branch, HEAD и working tree.
