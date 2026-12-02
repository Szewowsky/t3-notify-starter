# t3-notify-starter — Dwukierunkowe powiadomienia T3 Code ⇄ Grok Bot

Lekki, bezpieczny starter (zero zależności npm, działa na samym **Node.js 18+**), dzięki któremu sesja agenta w T3 Code (Claude Code, Codex, Gemini) sama pisze do Twojego bota w Grok Bocie, gdy skończy zadanie albo potrzebuje decyzji — a po Twojej odpowiedzi bot wraca przez **T3 Code MCP** prosto do tego samego wątku.

## Jak to działa w skrócie

```text
[Agent w T3 Code] --(tools/t3-notify.mjs + T3CODE_THREAD_ID)--> [Webhook rutyny w Grok Bocie]
                                                                          |
                                                                   (powiadomienie na telefon)
                                                                          v
[Ten sam wątek T3] <--(t3_thread_send po thread_id + ask_id)--- [Grok Bot po Twojej odpowiedzi]
```

## Najprostszy start - interaktywna instrukcja (kolejność 1:1 z filmem)

👉 **Otwórz interaktywny konfigurator:** **https://szewowsky.github.io/t3-notify-starter/** *(wpisujesz nazwę projektu i bota, przełączasz Mac / VPS 24/7 i kopiujesz gotowe wklejki - nic nie musisz pobierać ręcznie).*

### Kolejność wdrożenia (ok. 10 minut)

1. **Krok 1 - Wystaw T3 Code przez MCP** (`Cmd+K` -> *Use T3 Code in another app (MCP)* -> włącz *T3 Connect* -> **Copy MCP URL**; na VPS: `t3 up --connect --lan --yes`).
2. **Krok 2 - Ustaw Grok Bota** (nowy dedykowany bot + MCP URL z Kroku 1 + instrukcja główna + rutyna Webhook na aplikacji desktopowej) → [GROK-BOT-PROMPT.md](GROK-BOT-PROMPT.md).
3. **Krok 3 - 1 wklejka do dowolnego agenta AI w T3 Code** (Claude Code, Codex albo Gemini - agent sam pobierze paczkę, zainstaluje pliki i posprząta `/tmp`):

```text
Pobierz paczkę t3-notify-starter z GitHuba poleceniem:
git clone --depth 1 https://github.com/Szewowsky/t3-notify-starter.git /tmp/t3-notify-starter

Następnie przeczytaj plik /tmp/t3-notify-starter/INSTALL-AGENT.md i przeprowadź mnie krok po kroku przez instalację i konfigurację powiadomień do mojego Grok Bota w tym projekcie. Po skopiowaniu plików usuń katalog tymczasowy /tmp/t3-notify-starter.
```

4. **Krok 4 - Zapisz sekrety poza czatem (`--setup`) i zrób test na żywo `QUESTION -> A`** (szczegóły: [docs/SETUP-DESKTOP.md](docs/SETUP-DESKTOP.md) dla macOS lub [docs/SETUP-VPS.md](docs/SETUP-VPS.md) dla VPS 24/7).

---

## Zawartość paczki

| Plik | Do czego służy |
|---|---|
| `INSTALL-AGENT.md` | **Instalator dla dowolnego agenta AI** (Claude Code / Codex / Gemini) — prowadzi użytkownika za rękę przez cały setup i test na żywo |
| `tools/t3-notify.mjs` | Samodzielny skrypt Node.js (`--setup`, `--check`, `--dry-run`, `done`/`question`/`review`, Keychain na macOS, plik `chmod 600` na VPS, anty-duplikat 10 min) |
| `.agents/skills/t3-notify/SKILL.md` | Model-invoked skill (jedna instrukcja dla Claude Code, Codexa i Antigravity; w Claude Code zrób symlink `.claude/skills/t3-notify` → `../../.agents/skills/t3-notify`) |
| `GROK-BOT-PROMPT.md` | Pełna instrukcja ustawienia bota i rutyny Webhook w Grok Bocie + gotowe prompty do wklejenia |
| `docs/SETUP-DESKTOP.md` | Instrukcja krok po kroku pod komputer (**macOS Desktop**) |
| `docs/SETUP-VPS.md` | Instrukcja krok po kroku pod serwer (**VPS Linux 24/7**) |

---

## Instalacja ręczna (bez agenta)

Uruchom w terminalu w katalogu swojego projektu:

```sh
git clone --depth 1 https://github.com/Szewowsky/t3-notify-starter.git /tmp/t3-notify-starter
mkdir -p tools .agents/skills/t3-notify .claude/skills
cp /tmp/t3-notify-starter/tools/t3-notify.mjs tools/ && chmod +x tools/t3-notify.mjs
cp /tmp/t3-notify-starter/.agents/skills/t3-notify/SKILL.md .agents/skills/t3-notify/
ln -sfn ../../.agents/skills/t3-notify .claude/skills/t3-notify
rm -rf /tmp/t3-notify-starter
```

Potem dopisz dokładnie 1 linijkę w `AGENTS.md` (lub `CLAUDE.md`):

```markdown
## Powiadomienia do bota
Przy pracy bez nadzoru (koniec zadania, decyzja, review) użyj skilla `t3-notify` z profilem `--bot <NAZWA_BOTA>`.
```

---

## Bezpieczeństwo

- **Zero sekretów w kodzie i czacie:** URL webhooka i Bearer token nigdy nie trafiają do projektu ani do rozmowy z AI — są trzymane w macOS Keychain albo w pliku `chmod 600` poza katalogiem projektu.
- **Minimalny koszt kontekstu:** `AGENTS.md` nosi tylko 1 linijkę z profilem bota, a pełny skill `t3-notify` ładuje się dopiero, gdy wystąpi jedna z 3 gałęzi (`done`, `question`, `review`).
- **Zero pętli nieskończonej:** `DONE` tylko powiadamia, a `t3_thread_send` działa wyłącznie po Twojej świeżej odpowiedzi w Grok Bocie.
- **Twarde granice:** kanał służy wyłącznie do powiadomień, wyboru opcji i feedbacku — nigdy do zatwierdzania `git push`, usuwania plików ani płatnych operacji.
- **Czyste odinstalowanie:** instrukcja usuwania profilu i odpinania MCP jest na końcu [docs/SETUP-DESKTOP.md](docs/SETUP-DESKTOP.md) (macOS) oraz [docs/SETUP-VPS.md](docs/SETUP-VPS.md) (VPS).
