# Instruções para agentes

- Arquitetura: siga a skill de arquitetura modular (Pages + ViewModels, HTML só no Design System, i18n pt/en, linters) e o contrato em `docs/data-model.md`.
- Rotas sempre em inglês; textos visíveis traduzidos.
- Ferramentas MCP/WebMCP declaradas em `packages/app-tools`; `pnpm check:tools-parity` deve passar.
- O Victor testa no Docker em `localhost:5173`: não suba outro Docker nem use essa porta para outra coisa.
- **Revisão de UI/UX obrigatória**: após toda feature de tela, o próprio agente da feature realiza a revisão seguindo a skill `docs/skills/ui-ux-critic.skill.md`, com o modelo padrão `codex/gpt-6.2-sol`, sem delegar a outro modelo. A revisão só mexe em interface, questiona a intenção da tela e corrige dentro dos padrões do projeto.
- Skills do projeto: `docs/skills/` (validador de 5 min, transcrição local, crítico de UI/UX).
