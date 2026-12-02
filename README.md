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

## Najprostszy start — niech Twój agent AI zainstaluje to za Ciebie

Działa z **Claude Code, Codexem, Gemini (Antigravity)** i każdym innym agentem w T3 Code. Pobierz tę paczkę obok swojego projektu i wklej agentowi jedno zdanie:

```text
Przeczytaj plik INSTALL-AGENT.md z paczki t3-notify-starter i przeprowadź mnie krok po kroku przez instalację i konfigurację powiadomień do mojego Grok Bota w tym projekcie.
```

Agent sam sprawdzi system (Mac vs VPS), skopiuje skrypt i skill, dopisze 1 linijkę w `AGENTS.md`/`CLAUDE.md`, przygotuje spersonalizowane prompty do Grok Bota, poda Ci bezpieczną komendę `--setup` do terminala i zrobi z Tobą żywy test w obie strony.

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

## Kolejność wdrożenia (10 minut)

1. **Ustaw Grok Bota** (nowy dedykowany bot + T3 Code MCP + rutyna Webhook) → [GROK-BOT-PROMPT.md](GROK-BOT-PROMPT.md).
2. **Wybierz środowisko** i zapisz dane webhooka bezpiecznie poza repo:
   - na komputerze → [docs/SETUP-DESKTOP.md](docs/SETUP-DESKTOP.md),
   - na serwerze VPS (24/7) → [docs/SETUP-VPS.md](docs/SETUP-VPS.md).
3. **Podepnij skill i 1 linijkę w `AGENTS.md` / `CLAUDE.md`** swojego projektu (poniżej — ręcznie albo jednym promptem).

---

## Konfiguracja po stronie agenta (w dowolnym projekcie)

### Opcja A: Jednym promptem (wklej swojemu Claude Code / Codexowi / Gemini)

```text
Podepnij paczkę t3-notify-starter do tego repozytorium:
1. Skopiuj tools/t3-notify.mjs oraz .agents/skills/t3-notify/SKILL.md do tego projektu (dla Claude Code utwórz też symlink .claude/skills/t3-notify -> ../../.agents/skills/t3-notify).
2. Dodaj do AGENTS.md (lub CLAUDE.md) jedną linijkę z profilem bota "<NAZWA_BOTA>" wskazującą skill `t3-notify`.
3. Uruchom próbę na sucho: node tools/t3-notify.mjs --bot <NAZWA_BOTA> --dry-run done "Test".
4. NIE pytaj mnie o URL ani token webhooka w czacie — na końcu podaj mi tylko gotową komendę `--setup <NAZWA_BOTA>`, którą sam uruchomię w terminalu.
```

### Opcja B: Ręcznie (1 linijka do `AGENTS.md` / `CLAUDE.md`)

Skopiuj `tools/t3-notify.mjs` oraz `.agents/skills/t3-notify/SKILL.md` do swojego projektu (dla Claude Code: `mkdir -p .claude/skills && ln -s ../../.agents/skills/t3-notify .claude/skills/t3-notify`) i dopisz w `AGENTS.md` (lub `CLAUDE.md`):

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
