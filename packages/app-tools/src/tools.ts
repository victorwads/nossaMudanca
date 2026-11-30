import { z } from 'zod';
import { FURNITURE_KINDS, FURNITURE_TRANSPORTS, ROOM_KINDS } from '@nossa-mudanca/planner-core';
import { BOX_CODE_PATTERN, BOX_PREFIXES, PHOTO_CONTENT_TYPES, parseAudioPath, parsePhotoPath } from './paths.js';
import type { AppToolsPort, ToolContext } from './port.js';
import { TRUCK_PRESET_IDS } from './truck.js';
import { BOX_TRANSPORTS, PENDING_KINDS } from './types.js';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/, 'Identificador inválido.');
const moveId = id.describe('ID da mudança (de list_moves).');
const boxCode = z
  .string()
  .regex(BOX_CODE_PATTERN, 'Código de caixa no formato CX-001 (prefixos CX, CR ou CI).')
  .describe('Código da caixa, ex.: CX-001 (CR-001 = carro, CI-001 = interna).');
const boxPrefix = z
  .enum(BOX_PREFIXES)
  .describe('Prefixo do código: CX = vai no caminhão (padrão), CR = vai no carro, CI = caixa interna (dentro de outra).');
const transport = z.enum(BOX_TRANSPORTS).describe('Como a caixa vai: truck (caminhão) ou car (carro).');
const itemId = id.describe('ID do item (de get_box).');
const roomId = id.describe('ID do cômodo (de get_apartment_plan).');
const furnitureId = id.describe('ID do móvel (de get_apartment_plan).');
const photoPath = z
  .string()
  .max(600)
  .refine((value) => parsePhotoPath(value) !== null, 'Caminho de foto inválido.')
  .describe('Caminho do documento da foto (campo path de list_photos/get_box).');
const audioPath = z
  .string()
  .max(600)
  .refine((value) => parseAudioPath(value) !== null, 'Caminho de áudio inválido.')
  .describe('Caminho do documento do áudio (campo path de list_audios).');
const centimeters = z.number().positive().max(1000);
export const dimensionsSchema = z
  .object({ widthCm: centimeters, heightCm: centimeters, depthCm: centimeters })
  .describe('Dimensões externas em centímetros.');
const category = z.string().trim().max(80).describe('Categoria/cômodo, ex.: Cozinha.');
const boxName = z.string().trim().max(80).describe('Nome livre da caixa, ex.: Panelas (não altera o código; para trocar o prefixo use change_box_code).');
const itemName = z.string().trim().min(1).max(120);
const quantity = z.number().int().min(1).max(9999);
const description = z.string().trim().max(2000);
const notes = z.string().trim().max(4000).describe('Notas livres descrevendo a mudança.');
const location = z
  .object({
    address: z.string().trim().max(300).optional(),
    scheduledAt: z.string().trim().max(40).optional().describe('Data/hora local, ex.: 2025-03-01T09:00 (vazio limpa).'),
  })
  .describe('Endereço e horário agendado; só os campos informados mudam.');
const meters = (max: number) => z.number().positive().max(max);
const coordinate = z.number().min(-1000).max(1000);
const roomFields = {
  name: z.string().trim().min(1).max(80),
  kind: z.enum(ROOM_KINDS),
  x: coordinate.describe('Canto superior esquerdo na planta (m).'),
  y: coordinate.describe('Canto superior esquerdo na planta (m, y para baixo).'),
  width: meters(100).describe('Largura (m).'),
  depth: meters(100).describe('Profundidade (m).'),
};
const furnitureFields = {
  name: z.string().trim().min(1).max(120),
  kind: z.enum(FURNITURE_KINDS),
  w: meters(20).describe('Largura (m).'),
  d: meters(20).describe('Profundidade (m).'),
  h: meters(20).describe('Altura (m).'),
  x: coordinate.describe('Centro na planta (m).'),
  z: coordinate.describe('Centro na planta (m; corresponde ao y da planta).'),
  rotation: z.number().min(-360).max(360).describe('Graus em torno do eixo vertical.'),
  transport: z.enum(FURNITURE_TRANSPORTS).describe('Destino do móvel: none (nenhum), truck (caminhão) ou car (carro).'),
  goesInTruck: z.boolean().describe('Legado: prefira transport; transport prevalece quando informado.'),
  modelId: id.describe('ID de modelo no catálogo público.'),
  materialId: id.describe('ID de material no catálogo público, padrão do móvel.'),
  materialOverrides: z.array(z.object({ slot: id, materialId: id })).max(64).describe('Materiais por slot; substitui a lista anterior.'),
  weightKg: z.number().nonnegative().max(2000),
  elevation: z.number().nonnegative().max(20).describe('Altura da base acima do piso (m).'),
  color: z.string().trim().max(40),
  notes: z.string().trim().max(2000),
};
const truckSize = z
  .object({ length: meters(20), width: meters(5), height: meters(5) })
  .describe('Medidas internas do baú em metros.');
const boxCm = z.number().positive().max(300);

export const schemas = {
  list_moves: z.object({}),
  create_move: z.object({
    name: z.string().trim().min(1).max(120),
    origin: location.optional(),
    destination: location.optional(),
    notes: notes.optional(),
  }),
  update_move: z.object({
    moveId,
    name: z.string().trim().min(1).max(120).optional(),
    origin: location.optional(),
    destination: location.optional(),
    notes: notes.optional(),
  }),
  list_boxes: z.object({ moveId }),
  get_box: z.object({ moveId, boxCode }),
  create_box: z.object({
    moveId,
    name: boxName.optional(),
    category: category.optional(),
    dimensions: dimensionsSchema.optional(),
    prefix: boxPrefix.optional().describe('Prefixo do código (padrão CX). CR já nasce com transport car.'),
  }),
  update_box: z.object({
    moveId,
    boxCode,
    name: boxName.optional(),
    category: category.optional(),
    dimensions: dimensionsSchema.nullable().optional().describe('null remove as dimensões.'),
    parentBoxCode: boxCode
      .nullable()
      .optional()
      .describe('Caixa mãe (esta caixa está dentro dela), mesma mudança; null tira de dentro. Não aceita a própria caixa nem ciclos.'),
    fragile: z.boolean().optional().describe('Caixa frágil (vidro, louça, eletrônico sensível): a etiqueta ganha o selo FRÁGIL.'),
    fragileNote: z
      .string()
      .trim()
      .max(80)
      .nullable()
      .optional()
      .describe('Observação curta da caixa frágil (ex.: "Contém vidro"); null ou vazio remove.'),
    transport: transport
      .optional()
      .describe('Como a caixa vai: truck (caminhão) ou car (carro). Não muda o código; para CR use change_box_code.'),
  }),
  change_box_code: z.object({
    moveId,
    boxCode,
    prefix: boxPrefix.describe('Novo prefixo (diferente do atual): CX caminhão, CR carro, CI interna.'),
  }),
  remove_box: z.object({ moveId, boxCode }),
  add_item: z.object({
    moveId,
    boxCode,
    name: itemName.describe('Nome do item.'),
    quantity: quantity.default(1),
    description: description.optional(),
  }),
  update_item: z.object({
    moveId,
    boxCode,
    itemId,
    name: itemName.optional(),
    quantity: quantity.optional(),
    description: description.optional(),
  }),
  remove_item: z.object({ moveId, boxCode, itemId }),
  list_photos: z
    .object({
      moveId,
      boxCode: boxCode.optional().describe('Filtra por caixa.'),
      itemId: itemId.optional().describe('Filtra por item (exige boxCode).'),
      onlyWithoutDescription: z.boolean().default(false).describe('Só fotos sem descrição.'),
    })
    .refine((input) => !input.itemId || input.boxCode, { message: 'itemId exige boxCode.', path: ['itemId'] }),
  get_photo_image: z.object({ path: photoPath }),
  set_photo_description: z.object({ path: photoPath, description: description.min(1) }),
  set_photo_extracted_text: z.object({
    path: photoPath,
    text: z.string().trim().max(20000).describe('Texto visível na imagem (OCR). String vazia = sem texto.'),
  }),
  list_pending_media: z.object({
    moveId,
    kinds: z
      .array(z.enum(PENDING_KINDS))
      .min(1)
      .optional()
      .describe('Pendências a buscar; padrão: todas (photo_description, photo_text, audio_transcript).'),
  }),
  get_move_overview: z.object({ moveId }),
  list_boxes_needing_review: z.object({ moveId }),
  mark_box_ai_validated: z.object({
    moveId,
    boxCode,
    expectedContentChangedAt: z
      .string()
      .max(40)
      .optional()
      .describe('aiReview.contentChangedAt lido em list_boxes_needing_review; recusa se a caixa mudou depois.'),
  }),
  upload_photo: z.object({
    moveId,
    boxCode,
    itemId: itemId.optional().describe('Se informado, a foto é do item; senão, da caixa.'),
    base64: z.string().min(1).max(14_000_000).describe('Conteúdo da imagem em base64 (até 10 MB).'),
    contentType: z.enum(PHOTO_CONTENT_TYPES),
    description: description.optional().describe('Descrição gerada pela IA (describedBy = ai).'),
  }),
  remove_photo: z.object({ path: photoPath }),
  list_audios: z.object({
    moveId,
    boxCode: boxCode.optional().describe('Filtra por caixa.'),
    onlyWithoutTranscript: z.boolean().default(false).describe('Só áudios sem transcrição.'),
  }),
  get_audio: z.object({
    path: audioPath,
    includeContent: z.boolean().default(false).describe('Inclui o áudio em base64 (até 20 MB) além da URL temporária.'),
  }),
  set_audio_transcript: z.object({ path: audioPath, transcript: z.string().trim().min(1).max(20000) }),
  remove_audio: z.object({ path: audioPath }),
  get_apartment_plan: z.object({ moveId }),
  search_furniture: z.object({ moveId, query: z.string().trim().min(1).max(200) }),
  add_room: z.object({ moveId, ...roomFields }),
  update_room: z.object({
    moveId,
    roomId,
    name: roomFields.name.optional(),
    kind: roomFields.kind.optional(),
    x: roomFields.x.optional(),
    y: roomFields.y.optional(),
    width: roomFields.width.optional(),
    depth: roomFields.depth.optional(),
    enabled: z.boolean().optional(),
  }),
  add_furniture: z.object({
    moveId,
    name: furnitureFields.name,
    kind: furnitureFields.kind.default('furniture'),
    w: furnitureFields.w,
    d: furnitureFields.d,
    h: furnitureFields.h,
    roomId: roomId.optional().describe('Cômodo do móvel; sem x/z, o móvel vai para o centro dele.'),
    x: furnitureFields.x.optional(),
    z: furnitureFields.z.optional(),
    rotation: furnitureFields.rotation.default(0),
    transport: furnitureFields.transport.optional(),
    goesInTruck: furnitureFields.goesInTruck.optional(),
    modelId: furnitureFields.modelId.optional(),
    materialId: furnitureFields.materialId.optional(),
    materialOverrides: furnitureFields.materialOverrides.optional(),
    weightKg: furnitureFields.weightKg.optional(),
    elevation: furnitureFields.elevation.optional(),
    color: furnitureFields.color.optional(),
    notes: furnitureFields.notes.optional(),
  }),
  update_furniture: z.object({
    moveId,
    furnitureId,
    name: furnitureFields.name.optional(),
    kind: furnitureFields.kind.optional(),
    w: furnitureFields.w.optional(),
    d: furnitureFields.d.optional(),
    h: furnitureFields.h.optional(),
    roomId: roomId.nullable().optional().describe('null tira o móvel do cômodo.'),
    x: furnitureFields.x.optional(),
    z: furnitureFields.z.optional(),
    rotation: furnitureFields.rotation.optional(),
    transport: furnitureFields.transport.optional(),
    goesInTruck: furnitureFields.goesInTruck.optional(),
    modelId: furnitureFields.modelId.nullable().optional().describe('null remove o modelo.'),
    materialId: furnitureFields.materialId.nullable().optional().describe('null remove o material geral.'),
    materialOverrides: furnitureFields.materialOverrides.nullable().optional().describe('null remove todos os materiais por slot.'),
    weightKg: furnitureFields.weightKg.optional(),
    elevation: furnitureFields.elevation.optional(),
    color: furnitureFields.color.optional(),
    notes: furnitureFields.notes.optional(),
  }),
  remove_furniture: z.object({ moveId, furnitureId }),
  get_truck_plan: z.object({ moveId }),
  update_truck_config: z
    .object({
      moveId,
      preset: z.enum(TRUCK_PRESET_IDS).optional().describe('Tamanho pronto do baú; ignorado se truck for informado.'),
      truck: truckSize.optional(),
      defaultBoxCm: z
        .object({ width: boxCm, height: boxCm, depth: boxCm })
        .optional()
        .describe('Medida (cm) usada para caixas sem dimensões.'),
    })
    .refine((input) => input.preset || input.truck || input.defaultBoxCm, 'Informe preset, truck ou defaultBoxCm.'),
} as const;

export type ToolName = keyof typeof schemas;
export type ToolInput<N extends ToolName> = z.output<(typeof schemas)[N]>;

export interface ToolAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
}

/** Declaração de uma ferramenta: metadados + schema + como chamar a porta. */
export interface AppToolDefinition<N extends ToolName = ToolName> {
  name: N;
  title: string;
  description: string;
  input: (typeof schemas)[N];
  annotations: ToolAnnotations;
  /** 'image' devolve um bloco de imagem; 'json' devolve o resultado serializado. */
  result: 'json' | 'image';
  run(port: AppToolsPort, ctx: ToolContext, input: ToolInput<N>): Promise<unknown>;
}

const define = <N extends ToolName>(definition: AppToolDefinition<N>) => definition;
const read: ToolAnnotations = { readOnlyHint: true };
const edit: ToolAnnotations = { idempotentHint: true };
/** Remoções são lógicas (deletedAt/deletedBy), mas somem das listagens do app e do MCP. */
const softDelete: ToolAnnotations = { destructiveHint: true, idempotentHint: true };

export const appTools = [
  define({ name: 'list_moves', title: 'Listar mudanças', annotations: read, result: 'json', input: schemas.list_moves,
    description: 'Lista as mudanças em que o usuário autenticado é membro.',
    run: (port, ctx) => port.listMoves(ctx) }),
  define({ name: 'create_move', title: 'Criar mudança', annotations: {}, result: 'json', input: schemas.create_move,
    description: 'Cria uma mudança; o usuário autenticado entra como membro e criador. Mudanças não podem ser excluídas.',
    run: (port, ctx, input) => port.createMove(ctx, input) }),
  define({ name: 'update_move', title: 'Editar mudança', annotations: edit, result: 'json', input: schemas.update_move,
    description: 'Altera nome, origem/destino (endereço e horário) e notas da mudança. Só os campos informados mudam.',
    run: (port, ctx, input) => port.updateMove(ctx, input) }),
  define({ name: 'list_boxes', title: 'Listar caixas', annotations: read, result: 'json', input: schemas.list_boxes,
    description: 'Lista as caixas de uma mudança (sem itens; use get_box para detalhes), com contributors (uids de quem escreveu na caixa; nomes em memberProfiles da mudança) e fragile/fragileNote (caixa frágil).',
    run: (port, ctx, input) => port.listBoxes(ctx, input) }),
  define({ name: 'get_box', title: 'Ver caixa', annotations: read, result: 'json', input: schemas.get_box,
    description: 'Detalha uma caixa com seus itens, as fotos (da caixa e de cada item), a caixa mãe (parentBoxCode), as caixas dentro dela (childBoxes) e contributors (uids de quem escreveu na caixa ou no conteúdo; nomes em memberProfiles).',
    run: (port, ctx, input) => port.getBox(ctx, input) }),
  define({ name: 'create_box', title: 'Criar caixa', annotations: {}, result: 'json', input: schemas.create_box,
    description:
      'Cria a próxima caixa da mudança. O código é sequencial por prefixo, gerado pelo servidor: CX-NNN (caminhão, padrão), CR-NNN (carro) ou CI-NNN (caixa interna).',
    run: (port, ctx, input) => port.createBox(ctx, input) }),
  define({ name: 'update_box', title: 'Editar caixa', annotations: edit, result: 'json', input: schemas.update_box,
    description: 'Altera nome, categoria, dimensões, a caixa mãe (parentBoxCode: caixa dentro de caixa), se é frágil (fragile, fragileNote) e/ou o transporte (transport: truck/car) de uma caixa. Caixa no carro deve usar CR e caixa dentro de outra, CI: troque com change_box_code.',
    run: (port, ctx, input) => port.updateBox(ctx, input) }),
  define({ name: 'change_box_code', title: 'Trocar código da caixa', annotations: { idempotentHint: true }, result: 'json', input: schemas.change_box_code,
    description:
      'Troca o prefixo do código da caixa (CX caminhão, CR carro, CI interna): gera o próximo código do prefixo, copia a caixa com itens, fotos e áudios para o novo código, atualiza as caixas filhas e o plano do caminhão, e deixa o código antigo como lápide (renamedTo). Retomável: repetir a chamada conclui uma troca interrompida. Devolve a caixa com o novo código (renamedFrom = código antigo).',
    run: (port, ctx, input) => port.changeBoxCode(ctx, input) }),
  define({ name: 'remove_box', title: 'Remover caixa', annotations: softDelete, result: 'json', input: schemas.remove_box,
    description: 'Remove a caixa (exclusão lógica: some do app e do MCP com seus itens e fotos; o código não é reutilizado).',
    run: (port, ctx, input) => port.removeBox(ctx, input) }),
  define({ name: 'add_item', title: 'Adicionar item', annotations: {}, result: 'json', input: schemas.add_item,
    description: 'Adiciona um item à caixa. Se já existir item com o mesmo nome (ignorando maiúsculas/acentos), soma a quantidade.',
    run: (port, ctx, input) => port.addItem(ctx, input) }),
  define({ name: 'update_item', title: 'Editar item', annotations: edit, result: 'json', input: schemas.update_item,
    description: 'Altera nome, quantidade ou descrição de um item.',
    run: (port, ctx, input) => port.updateItem(ctx, input) }),
  define({ name: 'remove_item', title: 'Remover item', annotations: softDelete, result: 'json', input: schemas.remove_item,
    description: 'Remove um item da caixa (exclusão lógica; as fotos dele somem junto).',
    run: (port, ctx, input) => port.removeItem(ctx, input) }),
  define({ name: 'list_photos', title: 'Listar fotos', annotations: read, result: 'json', input: schemas.list_photos,
    description:
      'Lista fotos da mudança (filtros opcionais por caixa, item e sem descrição), cada uma com URL temporária para visualizar a imagem.',
    run: (port, ctx, input) => port.listPhotos(ctx, input) }),
  define({ name: 'get_photo_image', title: 'Ver foto', annotations: read, result: 'image', input: schemas.get_photo_image,
    description: 'Devolve a imagem de uma foto (bloco de imagem), para quem não consegue abrir a URL.',
    run: (port, ctx, input) => port.getPhotoImage(ctx, input) }),
  define({ name: 'set_photo_description', title: 'Descrever foto', annotations: edit, result: 'json', input: schemas.set_photo_description,
    description: 'Grava a descrição de uma foto, marcando describedBy = ai.',
    run: (port, ctx, input) => port.setPhotoDescription(ctx, input) }),
  define({ name: 'set_photo_extracted_text', title: 'Gravar texto da foto', annotations: edit, result: 'json', input: schemas.set_photo_extracted_text,
    description: 'Grava o texto lido na imagem (OCR), marcando extractedBy = ai. Use string vazia quando não houver texto.',
    run: (port, ctx, input) => port.setPhotoExtractedText(ctx, input) }),
  define({ name: 'list_pending_media', title: 'Mídias pendentes', annotations: read, result: 'json', input: schemas.list_pending_media,
    description:
      'Varre a mudança inteira (todas as caixas, fotos de caixa e de item, áudios) e lista o que falta processar: descrição e texto das fotos, transcrição dos áudios. Cada pendência vem com caminho, caixa, item, campos faltantes e URL temporária.',
    run: (port, ctx, input) => port.listPendingMedia(ctx, input) }),
  define({ name: 'get_move_overview', title: 'Resumo da mudança', annotations: read, result: 'json', input: schemas.get_move_overview,
    description: 'Resumo da mudança inteira: dados, caixas com itens, contributors e updatedAt, contagens de fotos/áudios, pendências de IA, planta e caminhão.',
    run: (port, ctx, input) => port.getMoveOverview(ctx, input) }),
  define({ name: 'list_boxes_needing_review', title: 'Caixas para revisar', annotations: read, result: 'json', input: schemas.list_boxes_needing_review,
    description:
      'Caixas com revisão de itens pendente (mídia nova ou removida), com itens atuais, transcrições dos áudios e descrições/textos das fotos, para a IA reconciliar os itens.',
    run: (port, ctx, input) => port.listBoxesNeedingReview(ctx, input) }),
  define({ name: 'mark_box_ai_validated', title: 'Validar caixa (IA)', annotations: edit, result: 'json', input: schemas.mark_box_ai_validated,
    description:
      'Marca a revisão dos itens da caixa como concluída pela IA (aiReview.status = validated). Informe expectedContentChangedAt para recusar se chegou mídia nova no meio.',
    run: (port, ctx, input) => port.markBoxAiValidated(ctx, input) }),
  define({ name: 'upload_photo', title: 'Enviar foto', annotations: {}, result: 'json', input: schemas.upload_photo,
    description: 'Envia uma foto (base64) para a caixa ou para um item da caixa.',
    run: (port, ctx, input) => port.uploadPhoto(ctx, input) }),
  define({ name: 'remove_photo', title: 'Remover foto', annotations: softDelete, result: 'json', input: schemas.remove_photo,
    description: 'Remove uma foto da caixa ou do item (exclusão lógica).',
    run: (port, ctx, input) => port.removePhoto(ctx, input) }),
  define({ name: 'list_audios', title: 'Listar áudios', annotations: read, result: 'json', input: schemas.list_audios,
    description: 'Lista os áudios gravados nas caixas (filtros por caixa e sem transcrição), com URL temporária de download.',
    run: (port, ctx, input) => port.listAudios(ctx, input) }),
  define({ name: 'get_audio', title: 'Baixar áudio', annotations: read, result: 'json', input: schemas.get_audio,
    description: 'Devolve um áudio com URL temporária e, se includeContent, o conteúdo em base64 para transcrever.',
    run: (port, ctx, input) => port.getAudio(ctx, input) }),
  define({ name: 'set_audio_transcript', title: 'Transcrever áudio', annotations: edit, result: 'json', input: schemas.set_audio_transcript,
    description: 'Grava a transcrição de um áudio, marcando transcribedBy = ai.',
    run: (port, ctx, input) => port.setAudioTranscript(ctx, input) }),
  define({ name: 'remove_audio', title: 'Remover áudio', annotations: softDelete, result: 'json', input: schemas.remove_audio,
    description: 'Remove um áudio da caixa (exclusão lógica).',
    run: (port, ctx, input) => port.removeAudio(ctx, input) }),
  define({ name: 'get_apartment_plan', title: 'Ver planta do apartamento', annotations: read, result: 'json', input: schemas.get_apartment_plan,
    description: 'Planta do apartamento novo: cômodos (sem a geometria detalhada) e móveis com nome do cômodo, medidas em cm, transporte e aparência.',
    run: (port, ctx, input) => port.getApartmentPlan(ctx, input) }),
  define({ name: 'search_furniture', title: 'Buscar móveis', annotations: read, result: 'json', input: schemas.search_furniture,
    description: 'Encontra móveis por nome, tipo, cômodo, transporte, modelo ou medidas. Use para perguntas como “onde está o sofá?” e “o que vai no caminhão?”. Devolve o nome do cômodo, dimensões em centímetros e transporte (none/truck/car).',
    run: (port, ctx, input) => port.searchFurniture(ctx, input) }),
  define({ name: 'add_room', title: 'Adicionar cômodo', annotations: {}, result: 'json', input: schemas.add_room,
    description: 'Adiciona um cômodo retangular à planta (cria a planta manual se ainda não existir). Medidas em metros.',
    run: (port, ctx, input) => port.addRoom(ctx, input) }),
  define({ name: 'update_room', title: 'Editar cômodo', annotations: edit, result: 'json', input: schemas.update_room,
    description: 'Altera nome, tipo, posição, medidas (m) ou se o cômodo está ativo.',
    run: (port, ctx, input) => port.updateRoom(ctx, input) }),
  define({ name: 'add_furniture', title: 'Adicionar móvel', annotations: {}, result: 'json', input: schemas.add_furniture,
    description: 'Adiciona um móvel à planta (medidas em metros). Transporte padrão truck.',
    run: (port, ctx, input) => port.addFurniture(ctx, input) }),
  define({ name: 'update_furniture', title: 'Editar móvel', annotations: edit, result: 'json', input: schemas.update_furniture,
    description: 'Altera qualquer campo de um móvel: nome, tipo, medidas, posição, cômodo, transporte, modelo, materiais, peso e notas.',
    run: (port, ctx, input) => port.updateFurniture(ctx, input) }),
  define({ name: 'remove_furniture', title: 'Remover móvel', annotations: softDelete, result: 'json', input: schemas.remove_furniture,
    description: 'Remove um móvel da planta (exclusão lógica).',
    run: (port, ctx, input) => port.removeFurniture(ctx, input) }),
  define({ name: 'get_truck_plan', title: 'Ver caminhão', annotations: read, result: 'json', input: schemas.get_truck_plan,
    description: 'Configuração do caminhão (baú, preset, medida padrão de caixa) e o último resultado de carga salvo pelo app.',
    run: (port, ctx, input) => port.getTruckPlan(ctx, input) }),
  define({ name: 'update_truck_config', title: 'Configurar caminhão', annotations: edit, result: 'json', input: schemas.update_truck_config,
    description: 'Altera o baú (preset ou medidas em m) e/ou a medida padrão de caixa (cm). O cálculo da carga é feito no app.',
    run: (port, ctx, input) => port.updateTruckConfig(ctx, input) }),
] as const;

export type AnyAppTool = (typeof appTools)[number];
