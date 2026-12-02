# Konfiguracja na komputerze (macOS Desktop)

Ten poradnik ustawia dwukierunkową komunikację **T3 Code (Mac) ⇄ Grok Bot**.
Sekrety (URL webhooka i Bearer token) zapisują się w systemowym **Pęku kluczy (Keychain)** — nigdy nie trafiają do repozytorium ani do historii terminala.

## Wymagania
- macOS z zainstalowanym **T3 Code** (desktop) oraz **Node.js 18+** (`node -v`).
- Konto **Grok Bot** (aplikacja desktopowa do utworzenia webhooka rutyny).

## Krok 1: Włącz T3 Connect i skopiuj MCP URL
1. W T3 Code naciśnij `Cmd + K` i wybierz **Use T3 Code in another app (MCP)** (albo **Settings → Sharing & access**).
2. Włącz **T3 Connect** (wymagane przez chmurowe boty — daje publiczny adres `https://.../mcp` pod OAuth).
3. Skopiuj **MCP URL** i podepnij go w nowym bocie w Grok Bocie według [../GROK-BOT-PROMPT.md](../GROK-BOT-PROMPT.md).

> **Ważne na Macu:** zamknięcie ostatniego okna aplikacji desktopowej T3 Code zatrzymuje serwer lokalny. Jeśli chcesz odchodzić od komputera na dłużej, zostaw T3 Code otwarte w tle (lub włącz background service) i nie usypiaj Maca — albo postaw T3 Code na VPS (patrz [SETUP-VPS.md](./SETUP-VPS.md)).

## Krok 2: Skopiuj pliki startera do swojego projektu
Skopiuj do katalogu głównego swojego projektu:
- `tools/t3-notify.mjs`
- `.agents/skills/t3-notify/SKILL.md` (dla Claude Code utwórz też symlink `.claude/skills/t3-notify` → `../../.agents/skills/t3-notify`)

*(Możesz też po prostu wkleić swojemu Claude Code / Codexowi prompt z sekcji „Konfiguracja po stronie agenta” w [../README.md](../README.md).)*

## Krok 3: Zapisz dane webhooka w Pęku kluczy (1 komenda w terminalu)
Otwórz Terminal (nie czat z agentem!) i uruchom:

```sh
node tools/t3-notify.mjs --setup moj-bot
```

1. Wklej **POST URL** webhooka z rutyny w Grok Bocie.
2. Wklej **Bearer token** (wpisywanie jest ukryte — znaki nie pojawiają się na ekranie).
3. Przy pytaniu o etykietę maszyny naciśnij **Enter** (zostanie domyślne `mac`).

## Krok 4: Sprawdź konfigurację
1. Weryfikacja odczytu z Pęku kluczy (bez wypisywania sekretów):
   ```sh
   node tools/t3-notify.mjs --check --bot moj-bot
   ```
2. Próba na sucho (bez wysyłania):
   ```sh
   node tools/t3-notify.mjs --bot moj-bot --dry-run question \
     "Test na sucho" --option "A: OK" --option "B: Zmiana" --recommended "A"
   ```
3. Żywy test z otwartego wątku w T3 Code — poproś agenta w wątku:
   > „Wyślij mi przez `tools/t3-notify.mjs --bot moj-bot` testowe `question` z opcjami A i B, a potem zakończ turę.”

   Odpisz botowi w Grok Bocie `A` i sprawdź, czy odpowiedź wróciła do tego samego wątku w T3 Code.

## Wiele botów na jednym Macu
Możesz zapisać osobny profil dla każdego projektu — wystarczy uruchomić `--setup` z inną nazwą:
```sh
node tools/t3-notify.mjs --setup bot-projekt-a
node tools/t3-notify.mjs --setup bot-projekt-b
```
Potem w `AGENTS.md` każdego repo wpisujesz tylko właściwe `--bot <nazwa>`.

## Usuwanie profilu bota i odinstalowanie (macOS)

1. **Usuń zapisany profil z Pęku kluczy** (podmień `moj-bot` na nazwę swojego profilu):
   ```sh
   security delete-generic-password -a "$USER" -s t3-notify-moj-bot-url
   security delete-generic-password -a "$USER" -s t3-notify-moj-bot-token
   security delete-generic-password -a "$USER" -s t3-notify-moj-bot-host
   rm -f "${TMPDIR:-/tmp}"/t3-notify-seen-*
   ```
   Sprawdzenie: `node tools/t3-notify.mjs --check --bot moj-bot` powinno zwrócić brak konfiguracji.
2. **Odepnij dostęp MCP w T3 Code:** **Settings → Sharing & access** → kliknij **Revoke** przy sesji Grok Bota.
3. **Usuń bota lub rutynę w Grok Bocie:** w ustawieniach bota usuń rutynę Webhook albo całego bota.
4. **Usuń pliki z projektu** *(jeśli rezygnujesz z integracji w tym repo)*: usuń `tools/t3-notify.mjs`, `.agents/skills/t3-notify/`, ewentualny symlink `.claude/skills/t3-notify` oraz 1-linijkowy wpis z `AGENTS.md` / `CLAUDE.md`.
