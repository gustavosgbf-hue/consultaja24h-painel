# Sininho de notificações médicas (frontend, prévia local)

## Interface
Um sino discreto na barra superior abre opções de notificações com um único controle para avisos de mensagens do paciente. Avisos de pacientes novos continuam exclusivamente pelo e-mail já existente. A escolha fica associada ao endpoint Web Push e ao médico autenticado no backend, por dispositivo. Sem mensagens clínicas na tela bloqueada.

## Android
O médico acessa o painel por HTTPS no Chrome, toca no sino, ativa notificações e confirma a permissão nativa. É possível receber avisos enquanto a página não está aberta, sujeito a bateria, conectividade e configurações do SO.

## iOS/iPadOS
Web Push para web apps adicionados à Tela de Início em iOS/iPadOS 16.4+. No Safari, usar Compartilhar → Adicionar à Tela de Início; abrir pelo ícone instalado e tocar no sino para autorizar. Em aba comum do Safari não é possível habilitar push desse modo. O painel inclui manifest, ícones e service worker push existente.

## Backend
Publicar ANTES a branch `feat/medico-webpush-preferencias` do repositório `triagem-api`, commit descrito no próprio repositório. O endpoint existente `/api/web-push/public-key` precisa retornar uma chave VAPID válida; enquanto não publicado, a interface deve explicar que o serviço está indisponível e não ativar o toggle.

## Segurança
- Texto clínico não é copiado para o payload de notificação.
- O título de novas mensagens contém o primeiro nome do paciente, sem texto da mensagem.
- Sair da conta encerra localmente a assinatura do navegador.
- Não enviar notificações retroativas e não usar Web Push como garantia de atendimento urgente.
- A demo `demo-review.html` é totalmente fictícia: altera estados visuais sem solicitar permissão ou enviar solicitações à API.

## Homologação pendente
Testes com aparelhos reais, Android Chrome e iPhone via Tela de Início, permissões concedidas/negadas, tela bloqueada, app fechado, múltiplos médicos e múltiplos dispositivos. O teste automatizado da interface não comprova o recebimento de push em segundo plano.

## Avisos de nova consulta para generalistas (draft)

O sininho mantém a opção **Navegador** (mensagens de pacientes, inscrição Web Push por dispositivo). A seção **Novas consultas** tem E-mail e WhatsApp, preferências da conta que podem ser ativadas/desativadas independentemente. A fila normal permanece disponível mesmo sem os canais externos. A interface não assume consulta, não envia queixa/nome de paciente, e não faz envio automático por WhatsApp.

- GET/PATCH `/api/medico/notificacoes/preferencias` autenticado por JWT. GET e PATCH retornam `{ok,preferencias_disponiveis,email,whatsapp,whatsapp_disponivel,whatsapp_verificado,whatsapp_verificacao_disponivel,telefone_mascarado?}`.
- Enquanto `preferencias_disponiveis:false`, as opções de conta ficam desabilitadas, preservando Web Push e a fila.
- PATCH envia `{email,whatsapp}`; quando WhatsApp vai de false para true, acrescenta `whatsapp_consentimento:true` após gesto explícito do médico.
- WhatsApp desabilitado para opt-in se o canal não estiver disponível ou o número não estiver verificado. Permite opt-out de uma preferência antiga mesmo se a disponibilidade ou verificação mudou. Não altera o comportamento do e-mail ou Web Push quando o WhatsApp falha.
- Quando o servidor habilita a verificação, o médico pode solicitar o código para o número cadastrado (`POST /api/medico/notificacoes/whatsapp/verificar`, `{consentimento:true}`) e confirmar o código (`POST /api/medico/notificacoes/whatsapp/confirmar`, `{codigo}`). Confirmar a posse do número não ativa a preferência; o opt-in continua sendo escolha separada.
- Em falha de API, não presume novos estados nem confirma salvamento. Permite recarregar para obter as preferências confirmadas. Logout limpa somente a cópia local das preferências da conta e invalida requisições pendentes; preserva a preferência persistida.
- Não publicar sem homologar com a API correspondente e um template WhatsApp adequado aprovado no provedor. Nenhum número real ou mensagem externa foi usado no teste.

### Teste local (Chrome headless, API simulada)

Com Playwright disponível, execute:

```sh
node tests/generalist-notification-preferences.cjs
# opcional: PLAYWRIGHT_MODULE=/caminho/node_modules/playwright CHROME_BIN=/caminho/chrome node tests/generalist-notification-preferences.cjs
```

O teste serve o próprio index.html, abre uma conta fictícia, bloqueia conexões externas, simula autenticação e API, verifica dispositivos de 1440, 390 e 320 px, consentimento, verificação OTP, preferências independentes, falhas de carregamento/salvamento e logout durante requisição. Nenhum documento ou consulta real é criado.

### Homologação integrada local (23/12/2026)

O teste `tests/generalist-notification-backend-integration.cjs` usa o módulo real `medico-notificacoes.js` do PR 39 da API (commit d0143521), rotas Express reais montadas com autenticação-fake limitada à fixture, e um PostgreSQL separado e vazio acessível somente em loopback. O navegador acessa o painel real; o proxy de teste redireciona apenas as chamadas de API a esse Express local. O WhatsApp usa um provedor simulado, sem rede externa. 11 requisições reais à API: gate desligado, opt-out de e-mail enquanto WhatsApp indisponível, OTP inválido/válido, consentimento distinto, persistência dos canais independentes, opt-out durante indisponibilidade, logout sem apagar escolhas. Todos passaram. Nenhum dado de pacientes, credencial ou chamada real utilizado.

Para reproduzir, inicie uma instância PostgreSQL exclusivamente de homologação, crie um banco vazio cujo nome comece com `cj24_notif_integration_`, e use `CJ24_BACKEND_DIR` para o checkout do PR 39; a suíte recusa banco não-local ou já populado:

```sh
CJ24_BACKEND_DIR=/caminho/triagem-api \
CJ24_TEST_PG_URL=postgresql://127.0.0.1:55472/cj24_notif_integration_fixture \
node tests/generalist-notification-backend-integration.cjs
```

A validação não substitui a homologação da autenticação real e dos templates do provedor antes do lançamento.

### Preview Cloudflare

A verificação automática do PR 19 em 23/12 falhou com `Missing entry-point to Worker script or to assets directory`: o comando de preview configurado no projeto é `npx wrangler versions upload`, sem entrada/configuração Wrangler ou caminho de assets. PRs anteriores de V4 (17/18) também falharam no mesmo check de preview. Não é erro de sintaxe JavaScript nem regressão demonstrada pelo patch. O domínio de produção continua retornando a versão anterior `panel-notify-v1.js?v=1`, e o SHA-256 da resposta corresponde ao arquivo do main 394bb85. Nenhuma configuração Cloudflare, build ou implantação de produção foi alterada. Corrigir o pipeline de previews separadamente antes de usar esse check como critério de publicação.
