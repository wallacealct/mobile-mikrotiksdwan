# App mobile do Alert Monitor — plano

Status: rascunho para execução (2026-12-01). Base funcional: PWA `pwa-mikrotiksdwan` em `hotfix/ajustes-front` (ux-refresh #102, SSO #103, fix do menu ⋮ `fix/dropdown-card`).

## 1. Objetivo
App nativo Android/iOS com **todas as funcionalidades atuais do PWA** e **push nativo** (FCM/APNs), consumindo **a mesma API REST** (`api-mikrotiksdwan`, JWT próprio). Visual no padrão do PWA (laranja `#ff7707`, Nunito, claro/escuro, faixa por categoria).

## 2. Stack escolhida
| Item | Escolha | Por quê |
|---|---|---|
| Framework | **React Native + Expo (SDK atual, TypeScript)** | UI nativa de verdade (lista, gestos, teclado), um código para Android e iOS, build na nuvem (EAS) sem precisar de Mac para Android/iOS, OTA updates. A equipe já trabalha com JS. |
| Navegação | `expo-router` (rotas por arquivo) | Mesmo modelo mental das rotas do Laravel; deep link do push abre o alerta. |
| Push | `expo-notifications` + **Expo Push Service** | O app registra um *Expo push token*; a API envia por HTTP (`https://exp.host/--/api/v2/push/send`) e o Expo entrega via FCM/APNs. Sem SDK do Firebase no PHP; testável com `Http::fake()`. |
| Token/segredos | `expo-secure-store` | JWT no Keychain/Keystore (nunca AsyncStorage). |
| Dados/cache | `@tanstack/react-query` | Polling com intervalo configurável (30s–15min, igual ao PWA), refetch ao voltar ao app, estados carregando/erro/vazio. |
| Preferências | `@react-native-async-storage/async-storage` | Tema, idioma, empresas/tipos/subtipos selecionados, intervalo, áudio (o que hoje é cookie/localStorage). |
| i18n | `i18next` + `react-i18next` + `expo-localization` | pt-BR, en, es — chaves copiadas de `resources/lang/*/messages.php` e `dicionario-monitor.js`. |
| Gráficos (analytics) | `react-native-gifted-charts` (+ `react-native-svg`) | Barras, linha, rosca e barras empilhadas, como o Chart.js do PWA. |
| Compartilhar | `Share` do React Native | Substitui `navigator.share`/clipboard. |
| Áudio de alerta | `expo-audio` | Mesmo `new-alert.mp3` do PWA. |

Alternativas descartadas: **Capacitor** (reaproveitaria o HTML, mas o PWA é Blade com sessão PHP — teria que reescrever o front de qualquer forma e ficaria com UI de webview); **Flutter** (Dart, stack nova para a equipe).

## 3. Arquitetura
```
App (Expo)  ──HTTPS + Bearer JWT──▶  API Laravel (api-region1)
   ▲                                      │ NotificationService::store (alerta novo)
   │ push (FCM/APNs)                      ▼
Expo Push Service  ◀──HTTP── PushNotificationService (novo) ── job na fila
```
- O app fala **direto com a API** (como o JS do PWA já faz), sem passar pelo Laravel do PWA.
- Base URL por ambiente em `app.config.ts` (`extra.apiUrl`): prod `https://api-region1.mikrotiksdwan.com/api/`, staging separado. Nunca misturar (foi a causa do bug do SSO).

## 4. Mapa de funcionalidades (PWA → app → API)
| Funcionalidade do PWA | Tela no app | Endpoint da API |
|---|---|---|
| Login (email, senha, "confiar neste dispositivo") | `(auth)/login` | `POST auth/login` (sem captcha no backend; Turnstile é só do PWA) |
| 2FA | **sem etapa de 2FA** (igual ao PWA) | O `auth/login` já devolve o JWT completo; o 2FA hoje não é exigido pelo backend (ver seção 5, riscos) |
| Login Google | fase 3 (opcional) | `GET user/google/{id}`, `POST user/external` — exige OAuth nativo |
| Esqueci senha | `(auth)/forgot` | `auth/requestpassword`, `auth/recoverpassword` (no PWA a tela não funciona) |
| Lista de alertas ativos (cards) | `(app)/index` | `POST notification/company` `{companies:[ids]}` |
| Filtro por empresa / tipo / subtipo | sheet de filtros | `GET company` + filtro no cliente (igual PWA) |
| Ver dispensados | alternância "Ativos/Dispensados" | mesmo endpoint, `read == 1` |
| Dispensar / voltar | ações do card (menu + swipe) | `PUT notification/read/{id}`, `PUT notification/unread/{id}` |
| Compartilhar alerta | ação do card | — (texto montado no app) |
| Refresh automático + manual | pull-to-refresh + intervalo | idem |
| Contagem e "Atualizado às HH:MM" | cabeçalho | — |
| Analytics (KPIs + 5 gráficos, filtros) | `(app)/analytics` | `POST notification/analytics` |
| Histórico/logs (`/monitorlogs`) | `(app)/history` | `POST notification/company` (+ `notification/history` se servir) |
| Idioma, tema, áudio, logout | `(app)/settings` | `GET auth/logout` |
| Notificação do sistema e som em alerta novo | **push nativo** + som em foreground | novos endpoints (seção 5) |
| Abrir o alerta tocando na notificação | deep link `alertmonitor://alert/{id}` | — |

Títulos dos 13 tipos (`getAlertTitle`) e subtipos por categoria (hardware 6,7,8,13; connectivity 1,4,5,9–12; inventory 2,3) vão para `src/domain/alerts.ts`, com os mesmos textos do dicionário.

## 5. Mudanças na API (worktree própria, branch `feature/mobile-push`, base `origin/main`)
1. Migration `push_devices`: `id, user_id, token (unique), platform (android|ios), locale, app_version, enabled, last_seen_at, timestamps`.
2. Rotas **dentro do grupo `JWTToken`**: `POST push/devices` (upsert pelo token, dono = `user_id` do middleware) e `DELETE push/devices` (body `token`, só apaga se for do usuário). Usadas no login/abertura e no logout.
3. `app/Services/PushNotificationService.php` (novo, não engordar `NotificationService`): monta a mensagem (título pelo tipo, no `locale` do device), envia em lotes de até 100 para o Expo, trata `DeviceNotRegistered` desativando o token.
4. Gancho em `NotificationService::store()` logo após `Notification::create` (≈ linha 195): despacha um **job** (`SendAlertPushJob`) — não bloquear os checks do scheduler. Destinatários (**decidido pelo usuário em 2026-12-01**): todo usuário com acesso à empresa do alerta (paridade com o PWA), respeitando filtros guardados por device (empresas, categorias, subtipos) e o toggle existente `user/disable/notification`. Antes de fechar o schema, mapear como a API decide o acesso à empresa (`CompanyController::index`, `userCanAccessDeviceCompany`) em `origin/main`.
   **Regra de acesso mapeada em `origin/main` (2026-12-01):**
   - `GET company` (`CompanyService.php:15`) libera a empresa assim:
     - para o profile 2 (dono), quando `companies.user_id = U`;
     - para os profiles 3 e 4, quando existe a linha em `users_companies`;
     - nos dois casos, só se `company_delet = 0`;
     - qualquer outro perfil recebe 401.
   - `userCanAccessDeviceCompany` (`DeviceService.php:9084`) segue outra regra: também libera o profile 1.
   - Destinatários do push, espelhando o `GET company` (é a lista que o app mostra):
     - o dono `Company::value('user_id')`;
     - os usuários de `UserCompany::where('company_id', C)->pluck('user_id')`;
     - excluir usuários com soft delete.
   - O profile 1 fica de fora, porque o `GET company` não deixa ele usar o monitor.
   - `notifications` não tem `company_id`: a empresa vem de `devices.company_id`.
   - O Telegram já monta o mesmo público inline, em `NotificationService.php:205-250`.
   - O toggle `user/disable/notification` grava `users.noemail`, que é o liga/desliga do **e-mail**. O push terá controle próprio:
     - `push_devices.enabled`;
     - filtros por device.
   - Não reaproveitar o `noemail`, senão quem desligou o e-mail perde o push sem saber.
   - O usuário não tem coluna de idioma. O `locale` fica em `push_devices`, como já previsto.
   - `config/queue.php` tem o default `sync` quando nada está definido. Se produção não tiver um worker de fila, o job roda dentro do check:
     - definir timeout HTTP curto (5s);
     - nunca deixar exceção do Expo derrubar o `store`, com try/catch e log;
     - confirmar com o usuário o `QUEUE_CONNECTION` de produção (não ler `.env`).
5. Config em `config/services.php` (`expo.access_token` opcional) — `env()` só em `config/`.
6. Testes `tests/Feature/PushDevicesTest.php` e `PushNotificationServiceTest.php` (sqlite, `Http::fake()`): registro, IDOR (não apagar token de outro usuário), sem header → 401, envio e desativação em `DeviceNotRegistered`.

Riscos/achados da API para tratar à parte (não bloqueiam o app):
- **IDOR** em `POST notification/company`: não valida se `companies[]` pertence ao usuário. O app usa o mesmo endpoint; corrigir na API (prioridade alta).
- `PusherService::$beamsClient` nunca é inicializado (web push via Beams está quebrado) — o push nativo não depende dele.
- `auth/refresh` renova qualquer token que exista em `user_token`, sem prazo próprio, e **rotaciona** a linha (por isso o cliente do app faz refresh single-flight).
- **2FA/segredo exposto:** `AuthService::login` (origin/main ~94-172) devolve o JWT completo antes de qualquer 2FA e inclui `two_factor_secret` e `two_factor_recovery_codes` na resposta. O app descarta esses campos; a correção é na API (prioridade alta).

## 6. Estrutura do app (`mobile-mikrotiksdwan/`)
```
src/app/                 # expo-router (SDK 58 usa src/app)
  _layout.tsx            # providers (query, i18n, tema, auth)
  (auth)/login.tsx, forgot.tsx
  (app)/_layout.tsx      # tabs: Alertas, Analytics, Ajustes
  (app)/index.tsx        # alertas
  (app)/analytics.tsx
  (app)/settings.tsx
  alert/[id].tsx         # detalhe (deep link do push)
src/
  api/client.ts          # fetch + Bearer + 1 retry com auth/refresh
  api/endpoints.ts       # funções tipadas por endpoint
  auth/AuthContext.tsx   # sessão no SecureStore
  domain/alerts.ts       # tipos, categorias, títulos, subtipos
  i18n/{index.ts,pt-BR.json,en.json,es.json}
  theme/tokens.ts        # cores do monitor-pwa.css (claro/escuro)
  push/register.ts       # permissão + token + POST push/devices
  components/            # AlertCard, FilterSheet, EmptyState, ErrorState...
docs/PLANO.md
```

## 7. Fases
- **Fase 1, fatia 1 (FEITA em 2026-12-01, sem commit):** projeto Expo, tema, i18n, cliente da API com refresh single-flight, login, lista Ativos/Dispensados, dispensar/voltar (otimista), pull-to-refresh, polling 30s, ajustes (idioma, tema, sair). Verificado: `tsc`, jest 34/34, `expo-doctor` 18/18, export web/android, login renderizado na web. Não verificado: emulador/aparelho, login real, lista com dados reais.
- **Fase 1, fatia 2 (FEITA em 2026-12-01, sem commit):**
  - Funcionalidades:
    - filtros de empresa, tipo e subtipo (`FilterSheet`, `src/domain/filters.ts`);
    - intervalo de atualização de 30s, 1, 5, 10 e 15 min, nos Ajustes;
    - compartilhar com o mesmo texto do `monitor.js`;
    - som em alerta novo com `expo-audio`, o mesmo `new-alert.mp3`, com liga/desliga;
    - swipe para dispensar ou voltar (`ReanimatedSwipeable`).
  - As empresas enviadas à API são sempre a interseção das salvas com o `GET company` do usuário atual. Isso protege contra prefs de outro usuário no mesmo aparelho e contra o IDOR.
  - O login bloqueia os perfis fora de 2, 3 e 4 (`canUseMonitor`), com a mensagem `auth.profileNotAllowed`:
    - motivo: o `GET company` devolve 401 para esses perfis;
    - sem o bloqueio, o app faria um refresh à toa e mostraria um erro genérico.
  - Verificado: `tsc` OK, jest 67/67, lint sem erros, `expo-doctor` 18/18, export android OK.
  - Não verificado em aparelho: swipe, áudio, folha de compartilhar, área segura do Modal.
  - Diferenças em relação ao PWA:
    - o som não toca quando um alerta some;
    - o swipe funciona numa direção só;
    - no iOS o som toca mesmo no modo silencioso, que é o padrão do expo-audio. Dá para mudar.
- **Fase 2:** API `push/devices` + `PushNotificationService` + job; no app, registro do token, handler de foreground (som), deep link para o alerta. **Dependências do usuário já nesta fase:** conta Expo (`eas init`, `projectId` para o `getExpoPushTokenAsync`), credencial FCM no EAS, development build (o Expo Go não recebe push remoto no Android).
- **Fase 3:** analytics com gráficos, histórico, esqueci senha, detalhe do alerta, Google login (se quiserem).
- **Fase 4:** EAS Build (contas Apple Developer e Google Play, projeto Firebase para o FCM — **dependem do usuário**), ícone/splash com a marca, publicação interna (TestFlight / teste interno do Play).

## 7.1 Decisões técnicas tomadas na fatia 1
- Expo SDK 58: rotas em `src/app/` (não `app/`); `web.output: "single"`.
- Node ≥ 22.13 (ou 24 LTS) exigido pelo Metro; a máquina local está em 22.11 (só avisos até agora).
- URL da API em `app.config.ts` → `extra.apiUrl` (nada de `.env*`).
- Refresh: falha de **rede** mantém a sessão; erro **HTTP** ou resposta sem token desloga. No máximo 1 retry por requisição.
- Sessão no SecureStore só com id, name, email, profile_id, company_id, company_name e token.
- `date_start` em UTC (API `config/app.php` timezone UTC), convertido para o fuso do aparelho, igual ao `timezone()` do PWA.
- Sem `@testing-library/react-native` por enquanto (conflito `react-test-renderer@19.3.1` × `react@19.3.0`).

## 8. Decisões pendentes (do usuário)
1. ~~Quem recebe o push~~ → **decidido: todos os usuários com acesso à empresa** (2026-12-01).
2. Repositório remoto do app (ex.: `mikrotiksdwan/mobile-mikrotiksdwan`) e contas das lojas/Firebase.
3. Push também quando o alerta é resolvido?

## 9. Regras do workspace que valem aqui
- Nunca ler/commitar `.env*`; nada contra banco que não seja sqlite local.
- Commits só a pedido, `tipo(modulo): descrição` em português; API em worktree (o checkout principal da API está em `fix/timeout-tela-device` com trabalho de outra pessoa).
- Strings visíveis sempre por i18n nos 3 idiomas; nada de dado da API sem escape (no RN, `Text` já é seguro; sem WebView com HTML da API).
