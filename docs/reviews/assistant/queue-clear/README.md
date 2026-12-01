# Revisão externa · Limpeza de erros das filas

Em **Configurações → IA → Imagens / Áudios**, o botão anterior podia dizer “Limpar erros e tentar de novo” mesmo quando só abria uma confirmação. Com a fila pausada, a descrição ainda falava da próxima rodada, sem informar que a pausa continuaria. A revisão foi feita no Chrome sobre a implementação de `79e3893`.

| Estado | Celular · 360 px · escuro · pt | Desktop · 1440 px · claro · en |
| --- | --- | --- |
| Imagens · Fila com falha | [Antes](before-images-queue-360-dark-pt.png) · [Depois](after-images-queue-360-dark-pt.png) | [Antes](before-images-queue-1440-light-en.png) · [Depois](after-images-queue-1440-light-en.png) |
| Imagens · Confirmação · ativa | [Antes](before-images-active-360-dark-pt.png) · [Depois](after-images-active-360-dark-pt.png) | [Antes](before-images-active-1440-light-en.png) · [Depois](after-images-active-1440-light-en.png) |
| Imagens · Confirmação · pausada | [Antes](before-images-paused-360-dark-pt.png) · [Depois](after-images-paused-360-dark-pt.png) | [Antes](before-images-paused-1440-light-en.png) · [Depois](after-images-paused-1440-light-en.png) |
| Áudios · Fila com falha | [Antes](before-audio-queue-360-dark-pt.png) · [Depois](after-audio-queue-360-dark-pt.png) | [Antes](before-audio-queue-1440-light-en.png) · [Depois](after-audio-queue-1440-light-en.png) |
| Áudios · Confirmação · ativa | [Antes](before-audio-active-360-dark-pt.png) · [Depois](after-audio-active-360-dark-pt.png) | [Antes](before-audio-active-1440-light-en.png) · [Depois](after-audio-active-1440-light-en.png) |
| Áudios · Confirmação · pausada | [Antes](before-audio-paused-360-dark-pt.png) · [Depois](after-audio-paused-360-dark-pt.png) | [Antes](before-audio-paused-1440-light-en.png) · [Depois](after-audio-paused-1440-light-en.png) |

## O que mudou

- **Limpar erros** tem um rótulo estável e fica na mesma linha dos controles da fila, sem competir com **Retomar** quando há uma pausa.
- A confirmação separa **Só limpar** de **Limpar e recomeçar**. O texto explica que apenas os registros locais de erro e as tentativas são zerados: arquivos e resultados salvos permanecem. Com a fila pausada, há somente a opção de limpar, e o texto indica como retomar.
- O diálogo associa a descrição ao título para tecnologia assistiva. O foco começa em **Cancelar**; Escape volta ao botão de origem. Após confirmar, o foco vai para o título da fila e aparece o aviso de limpeza.

## Validação

Chrome em `localhost:5173`, no Docker existente, com conta e mudança de teste nos emuladores. Foram verificadas **80 combinações**: duas filas, dois estados, pt/en, claro/escuro, larguras de 360, 390, 768, 1024 e 1440 px. Não houve rolagem horizontal; os alvos do diálogo têm ao menos 44 × 44 px. Os erros esgotados foram preparados com registros sintéticos locais. Testei cancelamento, as duas formas de confirmar e a recarga com fila pausada — os erros limpos não voltaram, e a fila continuou pausada. Não foi usado leitor de tela físico.

A revisão não altera ViewModels, a lógica de repetição nem as permissões de acesso.
