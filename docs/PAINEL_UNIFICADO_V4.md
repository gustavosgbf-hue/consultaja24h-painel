# V4 — painel médico único (implantação gradual)

## Regra do produto

O único endereço de trabalho médico será `https://painel.consultaja24h.com.br/`.
`/medico-cadastro.html` continua sendo o formulário único. O backend calcula as modalidades disponíveis no login, e a navegação muda apenas o layout dentro da mesma página.

- **Generalista:** a fila e a operação atuais continuam intocadas.
- **Especialista:** agenda, perfil, consulta, chat, prontuário e Memed reutilizados como visualização interna do painel principal (`panel-v4-specialist-view.html`), sem segundo login e sem redirecionar para `/especialista`.
- **Duas modalidades:** duas abas de modo na mesma navegação; mudar para Especialista é bloqueado se houver consulta geral aberta. O último modo é lembrado.
- **Legado:** o arquivo `especialista.html` redireciona para a raiz. `?legacy=1` existe apenas como contingência operacional enquanto ocorre a migração; não divulgar.

O servidor usa `POST /api/medico/painel-unificado/login`, que compara senha com hashes existentes, valida `ativo`, bloqueios, e confirma e-mail + CRM + UF antes de ligar registros das duas tabelas. Os tokens JWT de médico e de especialista **permanecem distintos** e são verificados por seus middlewares originais; presença de botão no navegador **não concede acesso** ao outro fluxo.

O endpoint `/api/medico/painel-unificado/recuperar` envia **um** link de recuperação (conta médica ativa prioritária; especialista ativo em alternativa), sem revelar a existência da conta. A tela principal utiliza o endpoint de troca de senha correspondente à modalidade.

## Segurança e compatibilidade

- Preço, CRM, RQE, UF, especialidade e visibilidade deixam de ser editáveis pelo próprio especialista; exigem atualização/aprovação administrativa.
- Edições de nome, bio e foto retiram automaticamente a visibilidade pública até uma nova aprovação.
- O especialista sem permissão de generalista **não recebe JWT médico** e não acessa `/api/fila`.
- O login médico anterior e o login de especialistas legados na API permanecem para compatibilidade; não foram removidos endpoints nem sessões preexistentes.
- Não foi feito deploy, migração de banco nem alteração na API da Julie, em Pix, Meta ou nos apps.

## Para colocar no ar

1. Revisar as branches do painel e da API em conjunto e garantir que a main da Julie permaneça como base.
2. Testar login em ambiente de homologação com três identidades reais autorizadas: generalista, especialista e duplo. Confirmar que a conta pendente não entra e que o mesmo email com CRM/UF divergente não cruza os perfis.
3. Testar agenda, chat, prontuário, Memed, recuperação de senha, comportamento mobile e transferência de modo sem atendimento em aberto.
4. Validar o cadastro do novo especialista na rota única, vinculá-lo administrativamente e publicar **somente** após CRM/RQE, contrato, perfil, preço e agenda aprovados.
5. Fazer o deploy coordenado API primeiro, painel depois, com possibilidade de reversão. Atualizar links de onboarding apenas após validar a versão pública.

## Não confundir com a conclusão completa do V4

A interface unificada **reusa a agenda legada**, sem anunciar que o assistente de agenda por voz/texto do protótipo já funciona em produção. Persistência inteligente de agenda, concorrência, modelos financeiros de repasse individual, agenda imediata, reservas de V4, videochamadas reais iOS/Android↔painel e catálogo público novo permanecem em trabalho/homologação. A IA do protótipo não foi ativada por esta mudança.

## Testes

- API: `node --test test/*.test.js` (no worktree, usar dependências instaladas do projeto original ou instalar com lockfile; não carregar `node_modules` no Git).
- Permissões: `node --test test/painel-unificado-acesso.test.js`.
- Browser Chrome headless no Mac: `node scripts/test-v4-single-panel-browser.mjs` — ambiente HTTP local e `fetch` simulado, sem acessar dados de pacientes nem endpoints reais de saúde; valida especialista-only, generalista-only e alternância de perfil duplo.
