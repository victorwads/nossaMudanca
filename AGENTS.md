# Instruções para agentes

- Arquitetura: siga a skill de arquitetura modular (Pages + ViewModels, HTML só no Design System, i18n pt/en, linters) e o contrato em `docs/data-model.md`.
- Firestore: siga a [skill local-first](docs/skills/firestore-local-first.skill.md); telas, filtros e filas só consultam a réplica local, nunca fazem varreduras remotas recorrentes.
- Rotas sempre em inglês; textos visíveis traduzidos.
- Ferramentas MCP/WebMCP declaradas em `packages/app-tools`; `pnpm check:tools-parity` deve passar.
- O Victor testa no Docker em `localhost:5173`: não suba outro Docker nem use essa porta para outra coisa.
- **Revisão de UI/UX obrigatória**: após toda feature de tela, um agente revisor separado de quem implementou faz a revisão externa seguindo `docs/skills/ui-ux-critic.skill.md`, com `codex/gpt-6.2-sol`, nunca Astra. Reaproveite um revisor anterior que já tenha contexto da tela, trocando seu modelo, em vez de criar outro. O revisor critica e, se encontrar melhorias, ele mesmo as implementa, focando em espaçamento, UX e UI, dentro dos padrões do projeto.
- Skills do projeto: `docs/skills/` (validador de 5 min, transcrição local, crítico de UI/UX).
