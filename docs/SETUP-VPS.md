# Konfiguracja na serwerze VPS (Linux — praca 24/7)

Ten poradnik ustawia dwukierunkową komunikację **T3 Code (VPS) ⇄ Grok Bot**, dzięki której agenci pracują i odbierają Twoje odpowiedzi nawet przy **zamkniętym laptopie**.

Na Linuxie nie ma macOS Keychain, więc `t3-notify.mjs` automatycznie zapisuje sekrety w prywatnym pliku `~/.config/t3-notify/<bot>.env` z twardą kontrolą uprawnień (`chmod 600` w katalogu `chmod 700`, blokada symlinków).

## Wymagania
- Serwer VPS z Linuxem (np. Ubuntu/Debian, min. 2 vCPU / 4–8 GB RAM — np. Hostinger KVM2).
- Zainstalowane **Node.js 22+**, **Git** oraz CLI agentów, z których korzystasz (`claude`, `codex` itp.) zalogowane na Twoje subskrypcje.

## Krok 1: Uruchom T3 Code w tle na VPS z T3 Connect
Zaloguj się przez SSH na VPS i postaw T3 Code jako usługę w tle:

```sh
t3 up --connect --lan --yes
```

1. Otwórz link logowania wydrukowany w terminalu na dowolnym urządzeniu i zaloguj się na swoje konto **T3 Connect** (darmowe konto pozwala podpiąć do 3 maszyn-hostów).
2. Sprawdź status usługi:
   ```sh
   t3 status
   ```
3. Skopiuj **MCP URL** tego środowiska VPS (w T3 Code na komputerze: **Settings → Environments → [Twój VPS] → Copy MCP URL** — adres `https://.../mcp`).
4. Podepnij ten MCP URL do bota w Grok Bocie według [../GROK-BOT-PROMPT.md](../GROK-BOT-PROMPT.md).
   *(Alternatywnie: jeśli chcesz używać jednego połączenia MCP dla Maca i VPS naraz, włącz na obu maszynach **Settings → Labs → Linked environments** i połącz je w T3 Code.)*

## Krok 2: Skopiuj pliki startera do repozytorium na VPS
Upewnij się, że w projekcie na VPS znajdują się:
- `tools/t3-notify.mjs`
- `.agents/skills/t3-notify/SKILL.md` (plus symlink w `.claude/skills/t3-notify` dla Claude Code)
- 1-linijkowy wpis w `AGENTS.md` / `CLAUDE.md` z nazwą profilu bota (patrz [../README.md](../README.md)).

## Krok 3: Zapisz dane webhooka na VPS (bezpieczny plik `chmod 600`)
Na VPS (przez SSH, nie w czacie z agentem) uruchom:

```sh
node tools/t3-notify.mjs --setup moj-bot
```

1. Wklej **POST URL** webhooka z rutyny bota w Grok Bocie.
2. Wklej **Bearer token** (wpisywanie ukryte).
3. Przy etykiecie maszyny naciśnij **Enter** (na Linuxie domyślnie wpisze `vps`; jeśli masz kilka serwerów, możesz podać np. `vps-eu`).

Skrypt sam utworzy:
- katalog `~/.config/t3-notify/` z uprawnieniami `700`,
- plik `~/.config/t3-notify/moj-bot.env` z uprawnieniami `600`.

> Jeśli kiedykolwiek uprawnienia pliku zostaną poluzowane (np. `644`), skrypt odmówi jego odczytu i poprosi o `chmod 600`.

## Krok 4: Weryfikacja 24/7
1. Sprawdź odczyt konfiguracji:
   ```sh
   node tools/t3-notify.mjs --check --bot moj-bot
   ```
   Powinno zwrócić `"source":"env-file"` i `"host":"vps"`.
2. Z telefonu (albo Grok Bota) zleć zadanie na środowisku VPS — albo odpal wątek w T3 Code na VPS, zamknij laptopa i poproś agenta o wysłanie testowego `question`.
3. Gdy w Grok Bocie pojawi się pytanie z etykietą `host: vps`, odpisz `A` — bot prześle odpowiedź prosto do wątku na VPS, mimo że Twój komputer jest wyłączony.

## Wskazówki i pułapki z życia na VPS (przetestowane w boju)

1. **Logowanie agentów na serwerze bez ekranu (headless):**
   - **Claude Code:** logujesz się przez OAuth interaktywnie. Jeśli długi URL w terminalu się urywa (błąd `Unknown scope`), naciśnij klawisz **`c`** — kopiuje pełny link.
   - **Codex:** użyj `codex login --device-auth` (dostajesz krótki kod do wpisania w przeglądarce na telefonie/kompie), a po zalogowaniu zrestartuj serwer T3.
2. **Izolacja agenta w kontenerze Docker (zalecane, jeśli na tym samym VPS masz n8n lub bazy):**
   - Nie dawaj agentowi dostępu do `docker.sock` ani sieci hosta (to w praktyce `root` na cały serwer).
   - Postaw osobny kontener (Ubuntu + Node 22 + `git` + `tmux` + CLI agentów + `t3`) z twardymi limitami: `cap_drop: ALL`, `no-new-privileges`, `mem_limit: 4g`, `cpus: 2`, `pids_limit: 512`, bez wystawionych portów — i tylko 2 trwałymi wolumenami (`home` na loginy OAuth + `projects` na repozytoria).
   - Bez limitów `cpus` / `mem_limit` jeden zapętlony agent potrafi zająć całe CPU i położyć resztę usług na VPS.
3. **Jeśli łączysz T3 Code przez Tailscale (zamiast samego T3 Connect) obok Traefika/n8n:**
   - **Nigdy nie odpalaj `tailscale serve` na porcie `443`**, jeśli na tym samym VPS działa Traefik/Caddy/Nginx — po restarcie serwera Tailscale może wstać pierwszy, zająć `443` i położyć Twoje strony. Użyj osobnego portu HTTPS w tailnecie (np. `9443`).
   - Pamiętaj: test `tailscale serve` z tego samego serwera bywa mylący (fałszywe `404`) — sprawdzaj z innego urządzenia w tailnecie.
   - **iPhone po kilku dniach usypia Tailscale w tle:** jeśli VPS „nie odpowiada”, najpierw włącz przełącznik w aplikacji Tailscale na telefonie.
4. **Linked environments (Mac ⇄ VPS):**
   - Przełącznik **Settings → Labs → Linked environments** włączysz w **webowym UI** serwera VPS (nie ma go w aplikacji mobilnej).
   - Wybór środowiska działa per projekt — repozytorium musi być sklonowane na VPS.
5. **Użytkownik i prywatność:**
   - Uruchamiaj T3 Code i `t3-notify.mjs` jako zwykły użytkownik systemowy (nie `root`); pamiętaj, że sesje `tmux` i `claude` są osobne dla każdego użytkownika.
   - Nie dodawaj `~/.config/t3-notify/` do publicznych backupów ani Git.
   - Gdy łączysz Mac + VPS przez `Linked environments`, dopisz w opisie bota w Grok Bocie, który `host` (`mac` vs `vps`) odpowiada któremu środowisku T3.

## Usuwanie profilu bota i odinstalowanie (VPS Linux)

1. **Usuń plik sekretów profilu na VPS** (podmień `moj-bot` na nazwę swojego profilu):
   ```sh
   rm -f ~/.config/t3-notify/moj-bot.env /tmp/t3-notify-seen-*
   rmdir ~/.config/t3-notify 2>/dev/null || true
   ```
   Sprawdzenie: `node tools/t3-notify.mjs --check --bot moj-bot` powinno zwrócić brak konfiguracji.
2. **Odepnij dostęp MCP w T3 Code:** **Settings → Sharing & access** (dla środowiska VPS) → **Revoke** przy sesji Grok Bota (lub na VPS `t3 auth --help`).
3. **Usuń bota lub rutynę w Grok Bocie:** w ustawieniach bota usuń rutynę Webhook albo całego bota.
4. **Usuń pliki z projektu** *(jeśli rezygnujesz z integracji w tym repo)*: usuń `tools/t3-notify.mjs`, `.agents/skills/t3-notify/`, ewentualny symlink `.claude/skills/t3-notify` oraz 1-linijkowy wpis z `AGENTS.md` / `CLAUDE.md`.
