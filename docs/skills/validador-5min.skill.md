# Skill: validador recorrente do Nossa Mudança

Executado a cada 5 minutos por uma tarefa agendada. Releia este arquivo a cada execução: ele é a fonte da verdade.
Ferramentas: MCP `nossa-mudanca` (produção). Nunca exclua nada; remoções são sempre lógicas e não fazem parte desta rotina.

## 1. Mídias pendentes (por mudança)

1. `move_list`; para cada mudança, `boxes_list_pending_media`.
2. **Fotos** (de caixa e de item): `boxes_get_photo_image`.
   - `boxes_set_photo_description`: descrição objetiva do que aparece (objetos, marcas, estado, onde estão).
   - `boxes_set_photo_extracted_text` (parâmetro `text`): todo texto legível na imagem, separado por `; `. String vazia se não houver texto.
3. **Áudios**: transcreva com o Whisper local (ver `docs/skills/transcricao-local.md`):
   ```sh
   curl -s -o /tmp/a.webm "$URL"   # URL temporária do áudio
   ffmpeg -y -loglevel error -i /tmp/a.webm -ar 16000 -ac 1 /tmp/a.wav   # o Whisper não aceita webm
   curl -s -m 120 http://127.0.0.1:8001/inference -F file=@/tmp/a.wav -F language=pt -F response_format=json
   ```
   Grave com `boxes_set_audio_transcript` (`path`, `transcript`). Se o Whisper estiver fora do ar, deixe pendente.

## 2. Revisão dos itens das caixas

Uma caixa precisa de revisão quando `aiReview.status` é `pending` (qualquer foto/áudio novo ou removido) ou ausente com mídia.

1. `boxes_list_boxes_needing_review(moveId)` (se ainda não existir, use `boxes_list_boxes` + `boxes_get_box` e considere pendente quem tem mídia e não está `validated`).
2. Para cada caixa, ANTES de alterar qualquer coisa, leia tudo:
   - a lista atual de itens (nome, quantidade, descrição);
   - as transcrições de TODOS os áudios — o áudio é a fonte mais confiável: o usuário explica o que colocou, o que tirou e esclarece o que as fotos não mostram (ex.: "no final foi só um cabo HDMI");
   - as descrições e os textos extraídos de TODAS as fotos da caixa e dos itens.
3. Reconcilie: em caso de conflito, o áudio mais recente prevalece sobre fotos e áudios anteriores.
   - Adicione itens claramente presentes e ausentes da lista (`boxes_add_item`, com quantidade quando dita).
   - Ajuste nome/quantidade/descrição quando a evidência for clara (`boxes_update_item`).
   - Itens que o usuário disse que saíram da caixa: `boxes_remove_item` (lógico). Na dúvida, NÃO remova.
   - Não invente itens a partir de suposições; prefira descrições genéricas ("miudezas: chaveiros, tazos") a itens incertos.
   - **Dados da caixa ditos no áudio**: quando um áudio disser EXPLICITAMENTE o nome, a categoria ou as medidas da caixa (ex.: "essa é a caixa do ventilador, tem 60 por 40 por 50"), atualize com `boxes_update_box` (medidas em cm; largura × altura × profundidade na ordem falada). Só altere esses dados quando estiverem ditos claramente; não deduza medidas de fotos.
   - **Frágil**: se um áudio disser que a caixa tem vidro, louça, eletrônico sensível ou pedir "frágil", marque `boxes_update_box` com `fragile: true` e `fragileNote` curto (ex.: "Contém vidro"). Fotos mostrando claramente vidro/louça também justificam marcar.
   - **Carro / dentro de outra caixa**: se um áudio disser que a caixa vai no carro, grave `boxes_update_box` com `transport: 'car'` e troque o código para CR com `boxes_change_box_code(moveId, boxCode, prefix: 'CR')`. Se disser que a caixa está dentro de outra (ex.: "essa vai dentro da CX-003"), grave `boxes_update_box` com `parentBoxCode` da caixa mãe e troque para CI com `boxes_change_box_code(..., prefix: 'CI')`. Faça a troca de código por último na caixa (depois de itens e `boxes_update_box`) e use o código NOVO devolvido no `boxes_mark_box_ai_validated` (o antigo vira lápide; o `contentChangedAt` é mantido). Se `boxes_change_box_code` falhar no meio, repita a mesma chamada: ela retoma. Só faça isso quando o áudio disser claramente.
   - Sem instrução explícita: se a caixa não tiver nome nem categoria e o conteúdo for claro, preencha só o nome com algo descritivo curto. Nunca sobrescreva nome/medidas que o usuário já definiu sem um áudio mais recente pedindo.
4. Ao terminar a caixa, `boxes_mark_box_ai_validated` com o `contentChangedAt` lido no passo 1. Se recusar (mídia nova durante a revisão), deixe para a próxima rodada.

## 3. Resposta

- Nada a fazer: responda apenas com um único espaço.
- Caso contrário: uma frase curta (ex.: "Processei 2 fotos, 1 áudio e revisei a CX-004").
