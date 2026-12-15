# Publicação de vídeos no TikTok

O Alilu publica vídeos (Reels) também no **TikTok**, pela **Content Posting API** oficial, com a conta conectada pelo **Login Kit (OAuth 2.0)**. Nada de senha do TikTok, automação de navegador ou API não oficial.

A integração fica **desligada** até `TIKTOK_ENABLED=true` **e** as credenciais estarem configuradas. Com a flag desligada nada muda para o usuário: a seção do TikTok some das telas, as rotas `/api/tiktok/*` respondem "não habilitado" e o agendador não pega destinos do TikTok.

## 1. Arquitetura

| Item | Como ficou |
|---|---|
| Conta TikTok | Tabela nova `tiktok_accounts` (uma linha por usuário × `open_id`). Tokens só cifrados (AES-256-GCM, a mesma chave `INSTAGRAM_TOKEN_ENCRYPTION_KEY`). Nunca vão ao navegador. |
| OAuth | `state` assinado (HMAC, preso ao usuário, 10 min) e guardado só como SHA-256 em `tiktok_oauth_states`, uso único. Callback confere assinatura, validade, dono e escopos. |
| Publicação | O TikTok é **mais um destino** em `social_publication_destinations` (`platform = 'tiktok'`), ao lado das Páginas do Facebook. Mesmo claim atômico, lock, tentativas, auditoria (`social_publication_attempts`) e retry por destino. |
| Agendador | **O mesmo cron** `/api/cron/instagram-publish`. O laço de destinos (`lib/social/backend/destination-scheduler.ts`) agora pega Facebook **e** TikTok numa única consulta de claim. Nenhum cron novo, nenhuma consulta extra ao banco por disparo. Com a flag desligada, só Facebook (igual a antes). |
| Vídeo | O mesmo arquivo do Blob usado no Instagram/Facebook. Nada é reenviado ao Blob nem duplicado. O original é preservado. |
| Status final | Consultado em `/v2/post/publish/status/fetch/`. O webhook do TikTok só **antecipa** essa consulta, nunca decide o resultado sozinho. |

Isolamento entre as redes: falha no TikTok não reabre nem republica Instagram/Facebook. "Tentar novamente" reenvia só o destino que falhou.

### Duas modalidades

- **Publicação direta (Direct Post, escopo `video.publish`)**: o Alilu publica com a privacidade, interações e divulgação escolhidas. Antes de cada envio o `creator_info` é consultado de novo; se a privacidade escolhida deixou de existir, o destino vai para **"Aguardando confirmação do usuário"** e nada é enviado.
- **Enviar para finalizar no app (inbox, escopo `video.upload`)**: o vídeo vai para as notificações do app do TikTok e a pessoa conclui lá. Status **"Enviado ao TikTok — finalize no app"**. O Alilu nunca diz "publicado" nesse caso.
- **Alternativa manual**: na tela de publicação há "Baixar vídeo" e "Copiar legenda" para postar à mão.

**Enquanto o app não passar na auditoria do TikTok** (`TIKTOK_APP_AUDITED` diferente de `true`), a publicação direta só aceita **"Somente eu" (privado)**, e a conta precisa estar privada no TikTok. A tela avisa isso, e um post privado aparece como "Publicado (privado — somente você)", nunca como público.

### Envio do arquivo

- Padrão: **FILE_UPLOAD**. O servidor lê o vídeo do Blob em partes (HTTP Range) e envia ao TikTok. Abaixo de 10 MB vai inteiro; acima disso, partes de 10 MB (a última leva o resto, como o TikTok permite). Uma parte só começa se houver pelo menos 8 s de folga na execução. O progresso fica salvo (`transfer_state`) e continua no próximo disparo do cron se o tempo acabar. Sem baixar o arquivo inteiro na memória.
- **PULL_FROM_URL** só quando o endereço do vídeo começa com um prefixo **verificado** no TikTok Developers (`TIKTOK_PULL_FROM_URL_PREFIXES`). O domínio do Vercel Blob não pode ser verificado por nós, então por padrão fica FILE_UPLOAD.
- Proteções: só URLs `https://*.blob.vercel-storage.com` do próprio Alilu são lidas (sem SSRF), `redirect: "error"`, timeouts em todas as chamadas, o link de envio do TikTok fica cifrado e vence em 55 min (depois disso o envio recomeça do zero).
- A limpeza de armazenamento existente não apaga vídeos de publicações pendentes (não mudou).

### Validação do vídeo

Antes de enviar: formato (MP4/MOV/WebM), tamanho (≤ 4 GB), resolução (360–4096 px), duração (mínimo 3 s; máximo pelo `creator_info` na publicação direta ou 10 min no inbox) e presença de vídeo, via `ffprobe` (já usado no Facebook). Recomendado e mostrado na tela: MP4, H.264 + AAC, 9:16, 1080×1920. Vídeo fora do limite falha com mensagem clara e **sem chamar o TikTok**. Não há conversão automática nem marca d'água.

### Status por destino TikTok

| Status | Rótulo |
|---|---|
| `SCHEDULED` | Agendado / Pendente |
| `PROCESSING` | Processando (enviando ou o TikTok processando) |
| `AWAITING_USER` *(novo)* | Aguardando confirmação do usuário |
| `SENT_TO_INBOX` *(novo)* | Enviado ao TikTok — finalize no app |
| `PUBLISHED` | Publicado (ou "Publicado (privado — somente você)") |
| `FAILED` | Falha |
| `NEEDS_REVIEW` | Precisa de verificação (resultado desconhecido) |
| `CANCELLED` | Cancelado |

Idempotência: o `publish_id` é salvo assim que o TikTok o devolve. Antes do POST de inicialização o destino é marcado (`request_started_at`); se a resposta se perder, o agendador **não reenvia** e marca "Precisa de verificação". Só "Tentar novamente" manual, depois de a pessoa conferir o app, inicia de novo. Com `publish_id` salvo, a retomada só consulta o status.

Erros transitórios (limite de taxa, 5xx, rede) têm retry com backoff; limite diário de posts espera ao menos 1 h. Token inválido ou permissão retirada marcam a conta como "Precisa reconectar".

## 2. Arquivos

Novos:

- `db/migrations/0064_tiktok_integration.sql`
- `lib/tiktok/tiktok-rules.ts`: regras puras (escopos, privacidade, validação das configurações e do vídeo, partes do upload, textos de declaração)
- `lib/tiktok/backend/tiktok-config.ts`: flag, credenciais, redirect URI, URL de autorização, prefixos PULL
- `lib/tiktok/backend/tiktok-api-client.ts`: HTTP da API do TikTok (token, user info, creator_info, init, upload, status) com timeouts e ids int64 preservados
- `lib/tiktok/backend/tiktok-errors.ts`: classificação dos erros em pt-BR
- `lib/tiktok/backend/tiktok-account-repository.ts`, `tiktok-destination-repository.ts`
- `lib/tiktok/backend/tiktok-oauth-service.ts`: conectar, renovar token, verificar, desconectar
- `lib/tiktok/backend/tiktok-destinations-service.ts`: validação do destino (conta, modalidade, consentimento, creator_info)
- `lib/tiktok/backend/tiktok-media.ts`: leitura segura do Blob e validação do vídeo
- `lib/tiktok/backend/tiktok-publish-service.ts`: camada única de publicação (manual, retry e agendador)
- `lib/tiktok/backend/tiktok-webhook.ts`
- `lib/social/backend/destination-scheduler.ts`: laço único de destinos (Facebook + TikTok)
- Rotas `app/api/tiktok/**` (abaixo) e tela `app/instagram/tiktok/confirmar`
- Componentes `components/tiktok/{tiktok-client.ts,TikTokPublishSettings,TikTokConfirmDestination,TikTokAccountSection}.tsx`
- Testes `__tests__/lib/tiktok-rules.test.ts` e `__tests__/lib/tiktok-integration.test.ts`

Alterados (sem mudar o comportamento atual do Instagram/Facebook): rotas de criação/edição/publicação de posts e de retry, cron e "rodar agendador", `social-destination-repository.ts` (plataforma no claim, novos status), `social-destinations-service.ts` (lê `destinations.tiktok`), `destination-view.ts`, `SocialDestinationsPicker.tsx` (seção "Redes sociais para publicação"), `ReelsComposer.tsx`, `PublicationDestinationsStatus.tsx`, painel (`app/instagram/painel`), `.env.example`, `next.config.ts` (ffprobe na rota de confirmação).

## 3. Endpoints

| Método | Rota | Para quê |
|---|---|---|
| GET | `/api/tiktok/oauth/start` | Inicia a conexão (redireciona ao TikTok) |
| GET | `/api/tiktok/oauth/callback` | Callback do Login Kit |
| GET | `/api/tiktok/accounts` | Contas conectadas (sem tokens), modalidades, se o app é auditado |
| DELETE | `/api/tiktok/accounts/[id]` | Desconectar (revoga e apaga tokens) |
| POST | `/api/tiktok/accounts/[id]/verify` | Verificar a conexão |
| GET | `/api/tiktok/accounts/[id]/creator-info` | Privacidades, interações e duração máxima do criador |
| GET | `/api/tiktok/destinations/[id]` | Dados para "Revisar e confirmar" |
| POST | `/api/tiktok/destinations/[id]/confirm` | Confirma novas configurações (com consentimento) e, se pedido, envia |
| POST | `/api/tiktok/webhook` | Webhook do TikTok (assinatura `TikTok-Signature` obrigatória) |

Rotas existentes que passaram a aceitar TikTok: `POST /api/instagram/posts`, `PATCH /api/instagram/posts/[id]` (campo `destinations.tiktok`), `POST /api/instagram/posts/[id]/publish` (`platform=tiktok`), `POST /api/social/destinations/[id]/retry`.

`destinations.tiktok` no corpo: ausente = não mexe; `null` = remove; objeto = `{ accountId, caption?, settings: { mode, privacyLevel, allowComment, allowDuet, allowStitch, commercialContent, brandOrganic, brandedContent, isAigc }, consent: true }`.

## 4. Banco de dados (migração 0064, só aditiva)

- `tiktok_accounts`: conta conectada (tokens cifrados, validade, escopos, status `connected`/`needs_reconnect`/`revoked`, último erro sem credenciais). Único `(user_id, open_id)`.
- `tiktok_oauth_states`: hash do state, retorno, validade, uso.
- `social_publication_destinations`: aceita `platform = 'tiktok'` e os status `SENT_TO_INBOX` e `AWAITING_USER`; colunas novas `tiktok_account_ref`, `platform_settings` (jsonb), `consent_recorded_at`, `transfer_state` (jsonb). Índices para a conta, para `publish_id` (webhook) e para o claim por plataforma.

Nenhuma coluna ou linha existente é alterada ou apagada. **A migração não foi aplicada em produção.** Para aplicar (só com autorização): `npm run db:migrate` com o `DATABASE_URL` do ambiente desejado.

## 5. Variáveis de ambiente (Vercel)

| Variável | Valor |
|---|---|
| `TIKTOK_ENABLED` | `false` até validar; `true` para ligar |
| `TIKTOK_CLIENT_KEY` | Client key do app no TikTok Developers |
| `TIKTOK_CLIENT_SECRET` | Client secret (marcar como *Sensitive*) |
| `TIKTOK_REDIRECT_URI` | `https://alilu.com.br/api/tiktok/oauth/callback` |
| `TIKTOK_APP_AUDITED` *(opcional)* | `true` só depois da aprovação na auditoria |
| `TIKTOK_PULL_FROM_URL_PREFIXES` *(opcional)* | Prefixos de URL verificados no TikTok, separados por vírgula. Vazio = FILE_UPLOAD |
| `TIKTOK_ALLOWED_EMAILS` *(opcional)* | E-mails de contas do Alilu que enxergam o TikTok, separados por vírgula. Vazio = todos. Use no primeiro teste para liberar só para você |

As credenciais existentes (Instagram, Facebook, Blob, banco) não mudam. A cifra dos tokens usa a `INSTAGRAM_TOKEN_ENCRYPTION_KEY` que já existe.

## 6. Configuração no TikTok Developers (passo a passo)

1. **Criar o app**: entre em developers.tiktok.com com a conta da empresa → *Manage apps* → *Connect an app*. Tipo: *Web*. Preencha nome (Alilu), ícone, categoria, descrição, e as URLs de **Termos** (`https://alilu.com.br/termos-de-uso`) e **Privacidade** (`https://alilu.com.br/privacidade`).
2. **Login Kit**: em *Products* → *Add products* → **Login Kit**. Plataforma *Web*.
3. **Content Posting API**: *Add products* → **Content Posting API**.
4. **Direct Post**: dentro da Content Posting API, ative **Direct Post**. (O envio para o inbox funciona com `video.upload` sem essa opção.)
5. **Escopos**: em *Scopes*, adicione **`user.info.basic`**, **`video.publish`** e **`video.upload`**. Nenhum outro.
6. **Client key e client secret**: em *App details* (ou *Credentials*). Copie para o Vercel. Nunca coloque no código ou no chat.
7. **Redirect URI**: no Login Kit, cadastre exatamente `https://alilu.com.br/api/tiktok/oauth/callback` (sem barra extra, sem parâmetros). O Sandbox tem client key/secret **próprios**: use os do Sandbox enquanto testar nele.
8. **Verificação de domínio/URL de mídia**: só é exigida para PULL_FROM_URL. Os vídeos do Alilu ficam em `*.public.blob.vercel-storage.com`, domínio que não é nosso, então o Alilu usa **FILE_UPLOAD** (o servidor envia o arquivo) e **não precisa verificar nada** para testar nem para a auditoria. Verificar `alilu.com.br` (DNS TXT em *URL properties*) só faria sentido se, no futuro, os vídeos fossem servidos por esse domínio.
9. **Webhook** (recomendado): em *Webhooks*, URL `https://alilu.com.br/api/tiktok/webhook`. Use *Test* para conferir (deve responder 200).
10. **Variáveis no Vercel**: Projeto → *Settings* → *Environment Variables*. Cadastre as da seção 5 (comece por *Preview*). Faça um novo deploy do ambiente para elas valerem.
11. **Sandbox**: no app, crie um *Sandbox*, adicione a conta **Alilu Curiosidades** em *Target users* e aceite o convite no app do TikTok. Em sandbox/sem auditoria, o TikTok só permite posts **privados** e a conta precisa estar **privada**.
12. **Conectar a Alilu Curiosidades**: com `TIKTOK_ENABLED=true` no ambiente de teste, aplique a migração nesse banco, abra *Painel* → *TikTok* → *Conectar TikTok* e autorize todos os escopos.
13. **Testar**: publique um Reel curto com TikTok marcado, modo "Publicação direta", privacidade "Somente eu". Confira o status no Alilu e o vídeo (privado) no app. Teste também "Enviar para finalizar no app".
14. **Pedir auditoria**: em *Content Posting API* → *Submit for review*. Explique o uso (o criador publica os próprios vídeos, com prévia, escolha de privacidade, interações, divulgação comercial e consentimento explícito), anexe os links de Termos/Privacidade e a gravação de tela.
15. **Evidências / vídeo de demonstração**: grave a tela mostrando conexão da conta (tela de consentimento do TikTok), a seção "Redes sociais para publicação" com prévia, nome da conta, privacidade sem padrão, interações, divulgação comercial ("Sua marca" / "Conteúdo de marca"), declaração com links das políticas, caixa de consentimento, envio e o post no app do TikTok.
16. **Restrições antes da aprovação**: só posts privados ("Somente eu"), conta privada, limite de usuários do app e de posts por dia. Depois de aprovado, defina `TIKTOK_APP_AUDITED=true` para liberar as outras privacidades.

## 7. Primeiro teste (sandbox, publicação privada)

O Redirect URI cadastrado é o de produção, então o primeiro teste roda em **alilu.com.br**, liberado só para o seu e-mail:

1. **Vercel → Production → Environment Variables**: `TIKTOK_CLIENT_KEY` e `TIKTOK_CLIENT_SECRET` (as do **Sandbox**, que são diferentes das do app em produção), `TIKTOK_REDIRECT_URI=https://alilu.com.br/api/tiktok/oauth/callback`, `TIKTOK_ALLOWED_EMAILS=<seu e-mail de login no Alilu>`, `TIKTOK_APP_AUDITED=false` e por último `TIKTOK_ENABLED=true`.
2. **Banco de produção**: aplicar a migração 0064 (`npm run db:migrate` com o `DATABASE_URL` de produção). É aditiva: só cria tabelas/colunas novas.
3. **Deploy**: fazer o merge do PR e esperar o deploy de produção.
4. **No app do TikTok**: deixar a conta `alilu_curiosidades` **privada** (Configurações → Privacidade → Conta privada) e conferir que ela aceitou o convite de *Target user* do Sandbox.
5. **Conectar**: entrar no Alilu com o e-mail liberado → *Painel* (`/instagram/painel`) → seção TikTok → *Conectar TikTok* → autorizar no TikTok. Deve voltar com "Conta do TikTok conectada com sucesso." e o @ da conta.
6. **Publicar**: *Reels* (`/instagram/reels`) → escolher o vídeo → em "Redes sociais para publicação" marcar **só o TikTok** (ou Instagram + Facebook + TikTok, se quiser testar os três) → modo **Publicar direto no TikTok** → privacidade **Somente eu** → revisar a prévia e a legenda → marcar o consentimento → **Publicar agora**.
7. **Conferir**: o status do TikTok vai de "Processando" para "Publicado (privado — somente você)" em alguns minutos (o agendador continua se a página fechar). No app do TikTok o vídeo aparece no perfil, privado.
8. **Inbox (opcional)**: repetir com "Enviar para finalizar no app do TikTok"; a notificação chega no app do TikTok e o status fica "Enviado ao TikTok — finalize no app".
9. Para desligar a qualquer momento: `TIKTOK_ENABLED=false` (as telas voltam a ser como antes).

### Vídeo de demonstração para a auditoria

Grave a tela (navegador + celular, se possível), em uma tomada, mostrando:

1. Login no Alilu e o painel com o botão *Conectar TikTok*.
2. A tela de autorização do TikTok com os escopos (`user.info.basic`, `video.publish`, `video.upload`) e a volta ao Alilu com a conta conectada.
3. Na tela de Reels: escolha do vídeo, a seção "Redes sociais para publicação" com o TikTok marcado, o **nome/@ da conta** de destino, a **prévia do vídeo**, a **legenda editável**, a lista de **privacidade sem valor pré-escolhido**, as caixas de **comentários/dueto/stitch** (desmarcadas por padrão), a **divulgação de conteúdo comercial** ("Sua marca" / "Conteúdo de marca" e o aviso de rótulo), o texto de declaração com os links da **Confirmação de Uso de Música** e da **Política de Conteúdo de Marca** do TikTok, e a **caixa de consentimento**.
4. O envio, o aviso de que o processamento pode levar alguns minutos e o status final no Alilu.
5. O vídeo publicado no app do TikTok (privado).
6. A desconexão da conta no painel (mostra que a pessoa controla o acesso).

## 8. Custos estimados

- API do TikTok: gratuita.
- Vercel Functions: cada envio usa parte do tempo de uma execução do cron existente (o mesmo disparador externo que já chama `/api/cron/instagram-publish`) mais as consultas de status, que são rápidas. Para um volume de poucas dezenas de vídeos por dia, o aumento é pequeno e cabe no plano atual.
- Banda: o vídeo sai do Blob para o servidor e do servidor para o TikTok (FILE_UPLOAD). Cada vídeo gera um download do Blob do tamanho do arquivo (cobrado como *Blob data transfer*) e tráfego de saída da função. Com PULL_FROM_URL (domínio verificado) o TikTok baixa direto e o tráfego da função some.
- Banco: duas tabelas pequenas e algumas colunas; nenhuma consulta extra por disparo do cron.

## 9. Testes automatizados

- `__tests__/lib/tiktok-rules.test.ts`: regras puras, ids int64, assinatura do webhook, flag, redirect URI e prefixos.
- `__tests__/lib/tiktok-integration.test.ts`: banco Postgres real em memória com as migrações, API do TikTok simulada. Cobre conexão (state de uso único, isolamento, escopos ausentes), renovação persistindo o novo refresh token, refresh recusado, desconectar/reconectar, consentimento, restrição de app sem auditoria, flag desligada, somente TikTok (Direct Post FILE_UPLOAD até publicado), processamento retomado e webhook, inbox, privacidade que mudou, vídeo incompatível, Instagram + TikTok com falha e retry só do TikTok, três redes, resultado desconhecido sem reenvio, envio duplicado concorrente, isolamento entre usuários, token revogado e `authorization.removed`.

## 10. Checklist manual antes de ligar em produção

- [ ] App criado com Login Kit + Content Posting API (Direct Post) e os 3 escopos
- [ ] Redirect URI e webhook cadastrados
- [ ] Variáveis no Vercel (Preview primeiro) com `TIKTOK_ENABLED=true` só no ambiente de teste
- [ ] Migração 0064 aplicada no banco de teste (e, depois, em produção com autorização)
- [ ] Conta Alilu Curiosidades no sandbox, privada, conectada pelo Painel
- [ ] Publicação direta privada funcionou e aparece como "Publicado (privado — somente você)"
- [ ] Envio para o inbox funcionou e aparece como "Enviado ao TikTok — finalize no app"
- [ ] Instagram e Facebook continuam publicando normalmente na mesma publicação
- [ ] Vídeo de demonstração gravado e auditoria enviada
- [ ] Após aprovação: `TIKTOK_APP_AUDITED=true` e então `TIKTOK_ENABLED=true` em produção
