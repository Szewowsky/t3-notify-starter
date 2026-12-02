# Instalator prowadzony przez agenta AI (Claude Code / Codex / Gemini)

Ten plik jest instrukcją dla dowolnego agenta AI pracującego w T3 Code. Przeprowadź użytkownika krok po kroku przez instalację i konfigurację dwukierunkowych powiadomień **T3 Code ⇄ Grok Bot** w jego projekcie docelowym.

Zasada nadrzędna bezpieczeństwa: **nigdy nie proś użytkownika o wklejenie URL-a webhooka ani Bearer tokenu w czacie.** Sekrety użytkownik wpisuje wyłącznie sam w swoim terminalu przez `--setup`.

---

## Etap 1: Rozpoznaj środowisko (automatycznie)

Sprawdź bez pytania użytkownika:
1. System operacyjny (`uname -s`: `Darwin` = Desktop macOS, `Linux` = serwer VPS) oraz wersję Node.js (`node -v` — wymagane `>= 18`).
2. Katalog projektu docelowego oraz to, jakie pliki instrukcji już istnieją (`AGENTS.md`, `CLAUDE.md` — sprawdź przez `ls -la`, czy któryś jest symlinkiem, aby edytować jeden plik źródłowy).
3. Czy katalog `.agents/skills/` lub `.claude/skills/` już istnieje.
4. Czy w środowisku jest `T3CODE_THREAD_ID` (potwierdza, że sesja działa w T3 Code).

**Kryterium ukończenia Etapu 1:** znasz OS, wersję Node, ścieżki instrukcji projektu i wiesz, czy `Node >= 18` jest gotowy (jeśli brak Node 18+, najpierw pomóż użytkownikowi go zainstalować).

---

## Etap 2: Ustal 2 rzeczy z użytkownikiem

Zadaj użytkownikowi krótko (w jednej wiadomości) dwa pytania:
1. **Środowisko:** czy konfigurujemy teraz **komputer (macOS Desktop)**, czy **serwer VPS (Linux 24/7)**? *(Zaproponuj odpowiedź na podstawie wyniku z Etapu 1.)*
2. **Nazwa profilu bota:** jak chcesz nazwać profil bota dla tego projektu? *(Tylko małe litery, cyfry, `-`, `_`, np. nazwa projektu + `-bot`.)*

Dla szczegółów wybranego środowiska przeczytaj wyłącznie właściwy plik referencyjny:
- macOS Desktop → [`docs/SETUP-DESKTOP.md`](docs/SETUP-DESKTOP.md)
- VPS Linux → [`docs/SETUP-VPS.md`](docs/SETUP-VPS.md)

**Kryterium ukończenia Etapu 2:** użytkownik potwierdził środowisko i nazwę profilu `<BOT>`.

---

## Etap 3: Zainstaluj pliki w projekcie docelowym

1. Jeśli nie masz jeszcze lokalnie folderu z paczką `t3-notify-starter` (np. `/tmp/t3-notify-starter`), pobierz go z GitHuba:
   ```sh
   git clone --depth 1 https://github.com/Szewowsky/t3-notify-starter.git /tmp/t3-notify-starter
   ```
2. Skopiuj z paczki do projektu docelowego:
   - `tools/t3-notify.mjs` → `<projekt>/tools/t3-notify.mjs` (nadaj `chmod +x`)
   - `.agents/skills/t3-notify/SKILL.md` → `<projekt>/.agents/skills/t3-notify/SKILL.md`
3. Dla kompatybilności z **Claude Code** (obok Codexa i Gemini/Antigravity, które czytają `.agents/skills/` automatycznie):
   - utwórz symlink `<projekt>/.claude/skills/t3-notify` → `../../.agents/skills/t3-notify` (jeśli katalog `.claude/skills/` istnieje lub użytkownik korzysta z Claude Code).
4. Dopisz dokładnie **1 blok (1 zdanie)** w `AGENTS.md` / `CLAUDE.md` projektu docelowego (jeśli jeden jest symlinkiem do drugiego, edytuj tylko plik źródłowy; nie kopiuj treści skilla do `AGENTS.md`):

   ```markdown
   ## Powiadomienia do bota
   Przy pracy bez nadzoru (koniec zadania, decyzja, review) użyj skilla `t3-notify` z profilem `--bot <BOT>`.
   ```

5. Jeśli klonowałeś paczkę do `/tmp/t3-notify-starter`, usuń katalog tymczasowy (`rm -rf /tmp/t3-notify-starter`), żeby nie zostawiać śmieci.
6. Uruchom próbę na sucho:
   ```sh
   node "<projekt>/tools/t3-notify.mjs" --bot <BOT> --dry-run done "Test instalacji"
   ```

**Kryterium ukończenia Etapu 3:** próba `--dry-run` zwróciła poprawny JSON z `"ok": true` oraz nazwą projektu i profilem `<BOT>`.

---

## Etap 4: Sprawdź lub przeprowadź przez Grok Bota

Jeśli użytkownik podał już w prompcie, że T3 Code MCP i Grok Bot (rutyna Webhook) są gotowe i ma `POST URL` oraz `Bearer token` → pomiń wypisywanie promptów i przejdź od razu do **Etapu 5**.

W przeciwnym razie przeczytaj [`GROK-BOT-PROMPT.md`](GROK-BOT-PROMPT.md) i daj użytkownikowi gotowy, spersonalizowany pakiet do skopiowania (z podstawioną nazwą jego projektu!):
1. Instrukcję podpięcia **T3 Code MCP** do nowego, dedykowanego bota w Grok Bocie (dla Desktop: `Cmd+K` → *Use T3 Code in another app (MCP)* + *T3 Connect*; dla VPS: `t3 up --connect --lan --yes` i *Copy MCP URL*).
2. Gotowy **Opis główny bota** (do wklejenia w ustawieniach bota).
3. Instrukcję założenia w **aplikacji desktopowej** Grok Bota rutyny z triggerem **Webhook** + gotowy **Prompt rutyny** (przypomnij, żeby po utworzeniu nie zmieniać nazwy rutyny).

Poproś użytkownika, żeby dał znać, gdy ma już otwarty `POST URL` i `Bearer token` z rutyny.

**Kryterium ukończenia Etapu 4:** użytkownik utworzył bota, podpiął T3 Code MCP i ma wygenerowany webhook rutyny.

---

## Etap 5: Bezpieczny zapis sekretów (poza czatem)

Podaj użytkownikowi gotową, pełną komendę do uruchomienia w jego własnym Terminalu (z absolutną ścieżką do skryptu, żeby zadziałała z dowolnego katalogu):

```sh
node "<ABSOLUTNA_ŚCIEŻKA_DO_PROJEKTU>/tools/t3-notify.mjs" --setup <BOT>
```

Wytłumacz krótko, o co skrypt zapyta (1. POST URL, 2. Bearer token z ukrytym wpisywaniem, 3. etykieta maszyny: `mac` albo `vps` — wystarczy Enter). Poczekaj, aż użytkownik potwierdzi wykonanie.

**Kryterium ukończenia Etapu 5:** uruchomiona przez Ciebie komenda `node "<projekt>/tools/t3-notify.mjs" --check --bot <BOT>` zwróciła `"ok": true` (z `"source": "keychain"` na macOS lub `"source": "env-file"` na VPS).

---

## Etap 6: Żywy test dwukierunkowej pętli

Za zgodą użytkownika wyślij z tego wątku T3 Code jedno testowe pytanie:

```sh
node "<projekt>/tools/t3-notify.mjs" --bot <BOT> question \
  "Test dwukierunkowy po instalacji: wybierz A lub B, żeby sprawdzić powrót odpowiedzi do T3 Code." \
  --option "A: Działa!" --option "B: Wymaga poprawki" --recommended "A"
```

1. Zapisz zwrócony `ask_id` w swojej odpowiedzi, poproś użytkownika o odpisanie w Grok Bocie (`A`) i **zakończ turę zwykłą odpowiedzią tekstową** (bez natywnego narzędzia pytań).
2. Gdy odpowiedź wróci przez T3 Code MCP z pasującym `ask_id`, potwierdź użytkownikowi, że pełna dwukierunkowa pętla działa.
3. Jeśli bot w Grok Bocie zgłosi brak uprawnień przy `t3_thread_send` w trybie `Supervised` (gdy wątek T3 działa w szerszym trybie `Full access`), zasugeruj przełączenie połączenia MCP tego bota w T3 Code na odpowiedni tryb w **Settings → Sharing & access**.

**Kryterium ukończenia całego wdrożenia:** odpowiedź użytkownika z Grok Bota wróciła do tego wątku T3 Code z pasującym `ask_id`.
