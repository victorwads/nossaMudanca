import { z } from 'zod';

/** Prompt MCP (prompts/list): instruções prontas para a IA executar com as ferramentas. */
export interface AppPromptDefinition {
  name: string;
  title: string;
  description: string;
  args: z.ZodRawShape;
  build(args: Record<string, string>): string;
}

export const processPendingMediaPrompt: AppPromptDefinition = {
  name: 'processar_midias_pendentes',
  title: 'Processar mídias pendentes',
  description:
    'Descreve fotos, extrai o texto visível (OCR), transcreve áudios pendentes e revisa os itens das caixas de uma mudança.',
  args: { moveId: z.string().describe('ID da mudança (de move_list).') },
  build: ({ moveId }) =>
    [
      `Processe as mídias pendentes da mudança ${moveId} no Nossa Mudança, usando as ferramentas do MCP.`,
      '',
      '1. Chame boxes_list_pending_media com moveId = "' + moveId + '". Cada pendência traz path, caixa (código e nome), item (se houver) e os campos que faltam em missing.',
      '2. Para cada FOTO pendente:',
      '   a. Baixe a imagem com boxes_get_photo_image (path). Se não conseguir, abra a url da pendência.',
      '   b. Se faltar photo_description: escreva em português do Brasil uma descrição curta e objetiva do que aparece (objetos, quantidade, estado, cor, marca). Grave com boxes_set_photo_description.',
      '   c. Se faltar photo_text: transcreva exatamente o texto visível na imagem (etiquetas, rótulos, escrita à mão), mantendo quebras de linha. Se não houver texto, grave string vazia. Grave com boxes_set_photo_extracted_text.',
      '3. Para cada ÁUDIO pendente (audio_transcript):',
      '   a. Baixe com boxes_get_audio (path, includeContent = true) ou pela url.',
      '   b. Transcreva fielmente em português do Brasil, sem resumir. Grave com boxes_set_audio_transcript.',
      '4. Use o contexto da caixa e do item (nomes) só para ajudar a entender; não invente o que não está na mídia.',
      '5. As ferramentas já marcam describedBy/extractedBy/transcribedBy = "ai". Não altere caixas, itens nem outras mídias.',
      '6. Se uma mídia falhar, anote o path e continue com as próximas.',
      '7. Chame boxes_list_pending_media de novo para confirmar que não sobrou pendência de mídia.',
      '8. Revise os ITENS das caixas: chame boxes_list_pending_review com o mesmo moveId. Para cada caixa:',
      '   a. Compare os itens atuais com o que as transcrições dos áudios e as descrições/textos das fotos dizem que há na caixa.',
      '   b. Adicione itens que faltam (boxes_add_item, com quantidade), corrija nome/quantidade/descrição (boxes_update_item) e remova (boxes_remove_item) só o que a mídia diz claramente que saiu da caixa. Na dúvida, mantenha.',
      '   c. Chame boxes_mark_box_ai_validated com moveId, boxCode e o expectedContentChangedAt retornado para a caixa (use null se o campo estiver ausente). Em caso de conflito, refaça a listagem antes de revisar.',
      '   d. Nas próximas chamadas, passe includeInstructions:false e nextCursor como cursor, até não vir nextCursor.',
      '9. Ao final, informe: fotos descritas, textos extraídos, áudios transcritos, caixas revisadas (itens adicionados/alterados/removidos) e as falhas.',
    ].join('\n'),
};

export const appPrompts: readonly AppPromptDefinition[] = [processPendingMediaPrompt];

export interface PromptRegistrar {
  registerPrompt(
    name: string,
    config: { title?: string; description?: string; argsSchema?: z.ZodRawShape },
    handler: (args: Record<string, unknown>) => {
      messages: { role: 'user'; content: { type: 'text'; text: string } }[];
    },
  ): unknown;
}

/** Registra os prompts num servidor MCP (McpServer.registerPrompt). */
export function registerAppPrompts(server: PromptRegistrar): void {
  for (const prompt of appPrompts) {
    server.registerPrompt(
      prompt.name,
      { title: prompt.title, description: prompt.description, argsSchema: prompt.args },
      (args) => {
        const values = Object.fromEntries(Object.entries(args).map(([key, value]) => [key, String(value ?? '')]));
        return { messages: [{ role: 'user', content: { type: 'text', text: prompt.build(values) } }] };
      },
    );
  }
}
