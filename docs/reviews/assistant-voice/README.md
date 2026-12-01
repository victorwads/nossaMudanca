# Revisão dos controles de voz do Assistente

GPT-6.2 Astra · escopo: microfone, leitura de respostas e preferências de voz.

No Docker existente em `localhost:5173`, a revisão usou a `AssistantPage` e o hook de voz reais com uma conversa de exemplo isolada no navegador e reconhecimento simulado. Não houve captura de áudio físico nem envio a um provedor de IA.

- O texto parcial agora vem primeiro e se distingue das instruções para soltar ou cancelar. O ícone de leitura continua no lugar, desabilitado durante o ditado, sem encolher as mensagens.
- O comando **Ajustar voz** tem rótulo visível, além do ícone, para que seja descoberto em telas de toque. A leitura automática continua desligada por padrão.
- O microfone mediu 44 × 44 px, sem rolagem horizontal nas larguras 360, 390, 768, 1024 e 1440 px. Foram verificados clique curto, envio ao soltar, arrastar para cancelar e navegação pelo teclado; o seletor mostrou as vozes pt-BR instaladas.

| Contexto | Antes | Depois |
| --- | --- | --- |
| 390 px · claro | [Antes](before-390-light.png) | [Depois](after-390-light.png) |
| 1024 px · escuro | [Antes](before-1024-dark.png) | [Depois](after-1024-dark.png) |
