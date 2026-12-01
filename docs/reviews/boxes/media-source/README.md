# Revisão externa · Origem dos textos de mídia

A descrição, o texto da foto e a transcrição são o conteúdo principal. Antes, a procedência aparecia em chips pequenos nas listas, em texto solto no detalhe e como dois nomes de modelo sem indicar qual era local e qual estava na nuvem. Agora cada campo apresenta sua procedência abaixo do conteúdo, com o mesmo tratamento visual nos cartões e no detalhe.

| Superfície | Celular · 360 px · escuro | Desktop · 1440 px · claro |
| --- | --- | --- |
| Cartões de foto | [Antes](before-photos-360-dark.png) · [Depois](after-photos-360-dark.png) | [Antes](before-photos-1440-light.png) · [Depois](after-photos-1440-light.png) |
| Detalhe da foto | [Antes](before-detail-360-dark.png) · [Depois](after-detail-360-dark.png) | [Antes](before-detail-1440-light.png) · [Depois](after-detail-1440-light.png) |
| Cartões de áudio | [Antes](before-audios-360-dark.png) · [Depois](after-audios-360-dark.png) | [Antes](before-audios-1440-light.png) · [Depois](after-audios-1440-light.png) |

- A linha de origem usa texto secundário com quebra de linha em vez de truncar identificadores. A cor não é necessária para distinguir aparelho, nuvem, ferramenta externa (MCP) e edição manual.
- Um áudio híbrido mostra **No aparelho · gemini-nano** e **Na nuvem (Vertex AI) · gemini-3.8-flash** em linhas separadas. Textos antigos não ganham um modelo presumido; MCP só mostra o modelo se ele tiver sido informado.
- No detalhe, a procedência da descrição é associada ao campo de edição para tecnologias assistivas. Tanto OCR sem texto quanto áudio sem fala reconhecível mostram o resultado vazio e sua procedência quando registrada, em vez de parecerem pendentes.

## Validação

Chrome, Docker web existente em `localhost:5173`, com conta, foto, áudio e resultados sintéticos no emulador. Verificação em cinco larguras (360, 390, 768, 1024 e 1440 px), nos temas claro e escuro, em português e inglês. Sem inferência real e sem alterações no armazenamento ou na geração dos textos. Foram 60 verificações de superfície, sem rolagem horizontal. Escape fecha o detalhe e devolve o foco à miniatura.

Checks: lint, typecheck, build e paridade MCP/WebMCP passaram. Na suíte de hosting, 306 testes passaram e 17 foram ignorados.
