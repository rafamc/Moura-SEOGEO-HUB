# Deploy em Produção — Hostinger Node.js App (hPanel) + GitHub + Supabase

Guia objetivo para publicar o **Moura SEO/GEO Hub** (`moura-content-hub`) no seu plano **Hostinger Business Web Hosting** com deploy automático via **GitHub**, banco/autenticação no **Supabase** e conexão **Google OAuth 2.0** (GA4 + Search Console).

---

## 1. Requisitos e Limites no Plano Hostinger Business

- **Runtime:** Node.js **20.x LTS** ou **22.x LTS** (selecionável no hPanel; `package.json` já declara `"engines": { "node": ">=20.0.0" }`).
- **SSR & API Routes:** suportados nativamente via **hPanel → Web Apps (Node.js)** (sem precisar de export estático).
- **Recursos do Business:** 3 GB RAM, 2 vCPU, timeout HTTP de **120 segundos** (o Auditor SEO/GEO v2 leva ~5–11s por site) e `images: { unoptimized: true }` configurado em `next.config.ts` para evitar picos de RAM com binários nativos.
- **Comportamento esperado:** em plano compartilhado, o app opera *on-demand* (após inatividade prolongada, o primeiro acesso do dia pode levar ~1–2s para acordar).

---

## 2. Publicação Recomendada: GitHub → Auto-Deploy na Hostinger

Conectar um repositório **privado** no GitHub permite atualizar produção com `git push`, sem subir `.zip` ou usar FTP manualmente.

### 2.1 Criar repositório vazio no GitHub
1. Acesse [github.com/new](https://github.com/new) logado na sua conta.
2. Crie um repositório **Privado** (ex.: `moura-content-hub`) **sem** marcar README, `.gitignore` ou licença.
3. No PowerShell, dentro da pasta do projeto, conecte e suba o código:

```powershell
Set-Location C:\Users\rafam\.gemini\antigravity\scratch\moura-content-hub
git status
# Confirme que .env.local e data/ NÃO aparecem na lista (já estão no .gitignore)
git add .
git commit -m "chore: ready for production deploy (Sprints 1-4)"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/moura-content-hub.git
git push -u origin main
```

> **Segurança:** nunca envie `.env.local` nem a pasta `data/` para o GitHub. O `.gitignore` já bloqueia `.env*.local`, `data/`, `node_modules/` e `.next/`.

### 2.2 Configurar no hPanel (Hostinger → Web Apps / Node.js)
1. Acesse **hPanel → Sites → Adicionar site → Aplicativo Web Node.js** (ou **Web Apps** no subdomínio criado, ex.: `hub.rafaelmoura.net`).
2. Escolha **Conectar repositório GitHub** e selecione `SEU_USUARIO/moura-content-hub` (branch `main`).
3. Configure os parâmetros da aplicação:
   - **Versão do Node.js:** `20.x` ou `22.x` (LTS)
   - **Diretório raiz:** `/` (raiz do repositório)
   - **Comando de Build:**
     ```bash
     npm install && npm run build
     ```
   - **Comando de Start:**
     ```bash
     npm run start
     ```
     *(O `next start` respeita automaticamente a variável `PORT` injetada pela Hostinger/Passenger.)*
4. Ative o **SSL (HTTPS)** automático no subdomínio (ex.: `https://hub.rafaelmoura.net`).

---

## 3. Variáveis de Ambiente para Colar no hPanel

No painel da aplicação Node.js na Hostinger (**Environment Variables**), adicione **todas** as variáveis abaixo antes de disparar o build:

| Variável | Valor em Produção | Obrigatória | Observação |
|---|---|:-:|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://sgvmikytghnwnhcupwyy.supabase.co` | Sim | URL do seu projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_...` (chave pública do projeto) | Sim | Chave `anon` / `publishable` do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | `sb_secret_...` (chave secreta do projeto) | Sim | **Somente servidor** — usada em OAuth e gestão de clientes |
| `NEXT_PUBLIC_APP_URL` | `https://hub.rafaelmoura.net` | Sim | **Sem barra `/` no final.** Substitua pelo seu subdomínio real |
| `TOKEN_ENCRYPTION_KEY` | `<64 caracteres hex de .env.local>` | Sim | Criptografia `AES-256-GCM` dos refresh tokens + assinatura `state` |
| `GOOGLE_OAUTH_CLIENT_ID` | `<seu-client-id>.apps.googleusercontent.com` | Sim | Cliente OAuth Web do projeto GCP `moura-seogeo-hub` |
| `GOOGLE_OAUTH_CLIENT_SECRET` | `<seu-client-secret>` | Sim | Segredo do cliente OAuth Web do GCP |
| `BOOTSTRAP_ADMIN_EMAIL` | `ola@rafaelmoura.net` | Recomendada | Garante promoção automática do admin principal |

> **Observação:** o código também aceita `OAUTH_ENCRYPTION_KEY` como apelido para `TOKEN_ENCRYPTION_KEY`. Mantenha a **mesma chave** entre local e produção se quiser reaproveitar tokens gravados no mesmo banco Supabase.

---

## 4. URLs de Callback de Produção (Google Cloud + Supabase)

Substitua `https://hub.rafaelmoura.net` pelo seu subdomínio exato com HTTPS.

### 4.1 Google Cloud Console (`moura-seogeo-hub`)
1. Em **APIs e serviços → Biblioteca**, confirme que as **3 APIs** estão ativadas:
   - **Google Search Console API**
   - **Google Analytics Data API**
   - **Google Analytics Admin API**
2. Em **APIs e serviços → Credenciais → ID do cliente OAuth 2.0 (Aplicativo da Web)**:
   - Em **Origens JavaScript autorizadas**, adicione:
     - `https://hub.rafaelmoura.net`
   - Em **URIs de redirecionamento autorizados**, mantenha o local e adicione o de produção:
     - `http://localhost:3000/api/integrations/google/callback`
     - `https://hub.rafaelmoura.net/api/integrations/google/callback`
3. Em **Tela de permissão OAuth (OAuth Consent Screen)**:
   - Enquanto estiver em modo *Teste*, adicione em **Usuários de teste** os e-mails Google que vão autorizar os 3 pilotos (seu e-mail, o da Aline e o da Calibratec), ou publique o app em produção.

### 4.2 Supabase Dashboard (`sgvmikytghnwnhcupwyy`)
1. Acesse **Authentication → URL Configuration**.
2. Defina **Site URL**:
   - `https://hub.rafaelmoura.net`
3. Em **Redirect URLs**, adicione:
   - `https://hub.rafaelmoura.net/auth/callback`
   - `https://hub.rafaelmoura.net/**`
   - `http://localhost:3000/auth/callback` *(para continuar testando localmente)*

---

## 5. Os 3 Sites Piloto & Convite de Clientes

Os 3 pilotos já estão cadastrados no Supabase com suas verticais plugáveis:

| Site | Vertical (`business_vertical`) | Tipo |
|---|---|---|
| `rafaelmoura.net` | `portfolio_senior` | `proprio` |
| `alinefrancis.com.br` | `clinica_especialista` | `cliente` |
| `calibratec.net.br` | `b2b_servicos_produtos` | `cliente` |

Para liberar o acesso real da **Aline** e da **Calibratec**:
1. Faça login como **admin** (`ola@rafaelmoura.net`) em `https://hub.rafaelmoura.net/login`.
2. Abra **Onboarding & APIs** (`/onboarding`) ou **Dados & Importação** (`/dados`) e role até o card **Gestão de Clientes & Acessos (RLS)**.
3. Clique no card de `alinefrancis.com.br` (ou `calibratec.net.br`), digite o e-mail da cliente e escolha:
   - **Convite / Magic Link:** envia convite e já exibe o link de 1º acesso pronto para copiar e mandar no WhatsApp.
   - **Definir Senha Inicial:** cria a conta já confirmada com senha pronta para entregar.

---

## 6. Roteiro de Validação RLS (Teste Obrigatório em Aba Anônima)

Antes de enviar o link aos clientes, valide o isolamento multi-tenant em **2 minutos**:

1. **Crie um cliente de teste** vinculado apenas a `alinefrancis.com.br` (ou use a própria conta cliente) no painel **Gestão de Clientes & Acessos (RLS)**.
2. Abra uma **janela anônima** do navegador e acesse `https://hub.rafaelmoura.net/login`.
3. Entre com o e-mail desse usuário `client` e confira cada item:
   - [ ] **Seletor de sites:** exibe **apenas** `alinefrancis.com.br` (nem `rafaelmoura.net`, nem `calibratec.net.br` aparecem).
   - [ ] **Menu lateral:** exibe apenas **Painel Cliente (4)**, **Auditoria SEO/GEO**, **Looker Studio** e **Conectar Conta Google** (`/onboarding`). As abas **Outbound**, **Conteúdo** e **Dados** não aparecem.
   - [ ] **Bloqueio de rotas diretas (middleware):** tentar acessar manualmente `/outbound`, `/conteudo` ou `/dados` redireciona de volta para `/`.
   - [ ] **Isolamento de APIs (RLS):** tentar abrir `/api/outbound`, `/api/bridge/export` ou `/api/sites/members` retorna `403 Forbidden`. Tentar chamar `/api/dashboard?siteId=<UUID-DA-CALIBRATEC>` retorna `403` (ou dados bloqueados por `resolveAuthorizedSiteId` + RLS).
   - [ ] **Auditoria somente-leitura:** em `/auditoria`, o cliente vê os 3 scores (`Score SEO`, `Score GEO`, `Score Conversão`) e os achados do próprio site, **sem** botões de editar status, **sem** botão `Exportar para o Claude` e **sem** ver vereditos internos do Claude.
   - [ ] **Google OAuth 2.0 do cliente:** em `/onboarding`, o cliente vê apenas o card de conectar a própria conta Google, selecionar sua propriedade GA4/GSC e clicar em **Sincronizar Dados Reais** — sem precisar compartilhar senha do Google com você.
4. Quando o teste passar nos 6 checks, remova o usuário de teste em **Gestão de Clientes & Acessos** e convide os e-mails definitivos da Aline e da Calibratec.
