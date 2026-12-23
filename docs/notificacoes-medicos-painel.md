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
