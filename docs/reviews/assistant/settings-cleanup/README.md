# Configurações de IA · revisão de interface

Antes, Geral misturava os controles da conta com os painéis de dois provedores, mesmo que só um fosse usado. Pesquisa também interrompia a preparação do modelo para pedir confirmação.

- **Geral:** mostra Nano ou OpenAI apenas quando o provedor selecionado usa esses painéis. Automático mostra ambos. OpenAI é o padrão quando não há escolha salva; as escolhas explícitas são preservadas. Sem chave, o cartão fica concentrado no campo e na ação de salvar, com um aviso curto e detalhes de privacidade recolhidos.
- **Imagens e Áudios:** cada aba tem um cartão compacto com o estado do Nano para sua modalidade.
- **Pesquisa:** o modelo se prepara automaticamente com IA e Busca inteligente ligadas, na aba líder e em uma mudança compartilhada. A tela mostra progresso sem botão de download, e o indicador de Pesquisa mostra o download antes de voltar a acompanhar a indexação. Não foram adicionadas leituras remotas ao Firestore.

| Aba | 360 px · escuro · pt | 1440 px · claro · en |
| --- | --- | --- |
| Geral | [Antes](before-general-360-pt.png) · [Depois](after-general-360-pt.png) | [Antes](before-general-1440-en.png) · [Depois](after-general-1440-en.png) |
| Pesquisa | [Antes](before-search-360-pt.png) · [Depois](after-search-360-pt.png) | [Antes](before-search-1440-en.png) · [Depois](after-search-1440-en.png) |
| Imagens | [Antes](before-images-360-pt.png) · [Depois](after-images-360-pt.png) | [Antes](before-images-1440-en.png) · [Depois](after-images-1440-en.png) |
| Áudios | [Antes](before-audio-360-pt.png) · [Depois](after-audio-360-pt.png) | [Antes](before-audio-1440-en.png) · [Depois](after-audio-1440-en.png) |

## Validação

Chrome no Docker existente em `localhost:2300`, com conta e mudança sintéticas no emulador. Matriz de 80 combinações (quatro abas × pt/en × claro/escuro × 360, 390, 768, 1024 e 1440 px). Também verifiquei as quatro escolhas de provedor e a persistência após recarregar. O teste substituiu o worker por uma resposta de progresso para confirmar a preparação automática e o indicador do cabeçalho, sem transferir o modelo real. O chat não foi editado; continua usando o aviso existente de falta de chave.

Na árvore compartilhada, lint, typecheck, build e paridade MCP/WebMCP concluíram. A execução da suíte chegou a alterações paralelas de chat/WebMCP; os checks finais podem ser reproduzidos a partir do commit desta tarefa.
