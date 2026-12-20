# Especialistas V4 — homologação (não publicar)

## Entrega inicial
- V4 isolada no Ambiente de Testes, com dados simulados. HTML obtido por rota autenticada no backend e aberto em iframe sandbox; não há arquivo público no painel. Estado da simulação não persiste entre abas.
- Atalho Teste clínico abre apenas o modal de teste após autenticação administrativa; não cria nem assume atendimento automaticamente.
- A consulta existente (IDs negativos, Daily privada, Memed homologação, prontuário e PDF.js) é reutilizada pelo modal; a troca entre atendimentos fictícios usa as abas existentes no painel.
- Não altera o painel assistencial, pagamentos, fila real nem APIs.

## Pendências obrigatórias antes de liberar profissionais
1. Unificar sessão/permissões do médico com especialista credenciado, mantendo o painel habitual do admin.
2. Persistir agenda e bloqueios com reserva atômica, concorrência e cancelamento; conectar V4 real.
3. Integrar fila imediata e agendada com pagamento, repasse e reembolso; alinhar preço existente de R$99,90 ao novo modelo somente após aprovação.
4. Daily: autorizar por consulta real (especialista dono/paciente dono), sem usar rotas administrativas de teste, e impedir duas chamadas simultâneas.
5. Validar Memed e anexos por atendimento, incluindo alternância de abas.
6. Validar Android, iOS e web, notificação e recuperação de sessão.
7. Executar teste ponta a ponta com dois dispositivos reais, banco de homologação e Memed disponível em dia útil.

Nenhuma publicação ou alteração em produção autorizada por este documento.
