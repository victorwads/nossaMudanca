import { z } from 'zod';
import { BOX_CODE_PATTERN, PHOTO_CONTENT_TYPES, parsePhotoPath } from './paths.js';
import type { AppToolsPort, ToolContext } from './port.js';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/, 'Identificador inválido.');
const moveId = id.describe('ID da mudança (de list_moves).');
const boxCode = z.string().regex(BOX_CODE_PATTERN, 'Código de caixa no formato CX-001.').describe('Código da caixa, ex.: CX-001.');
const itemId = id.describe('ID do item (de get_box).');
const photoPath = z
  .string()
  .max(600)
  .refine((value) => parsePhotoPath(value) !== null, 'Caminho de foto inválido.')
  .describe('Caminho do documento da foto (campo path de list_photos/get_box).');
const centimeters = z.number().positive().max(1000);
export const dimensionsSchema = z
  .object({ widthCm: centimeters, heightCm: centimeters, depthCm: centimeters })
  .describe('Dimensões externas em centímetros.');
const category = z.string().trim().max(80).describe('Categoria/cômodo, ex.: Cozinha.');
const itemName = z.string().trim().min(1).max(120);
const quantity = z.number().int().min(1).max(9999);
const description = z.string().trim().max(2000);

export const schemas = {
  list_moves: z.object({}),
  list_boxes: z.object({ moveId }),
  get_box: z.object({ moveId, boxCode }),
  create_box: z.object({ moveId, category: category.optional(), dimensions: dimensionsSchema.optional() }),
  update_box: z.object({
    moveId,
    boxCode,
    category: category.optional(),
    dimensions: dimensionsSchema.nullable().optional().describe('null remove as dimensões.'),
  }),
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
  upload_photo: z.object({
    moveId,
    boxCode,
    itemId: itemId.optional().describe('Se informado, a foto é do item; senão, da caixa.'),
    base64: z.string().min(1).max(14_000_000).describe('Conteúdo da imagem em base64 (até 10 MB).'),
    contentType: z.enum(PHOTO_CONTENT_TYPES),
    description: description.optional().describe('Descrição gerada pela IA (describedBy = ai).'),
  }),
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

export const appTools = [
  define({
    name: 'list_moves',
    title: 'Listar mudanças',
    description: 'Lista as mudanças em que o usuário autenticado é membro.',
    input: schemas.list_moves,
    annotations: read,
    result: 'json',
    run: (port, ctx) => port.listMoves(ctx),
  }),
  define({
    name: 'list_boxes',
    title: 'Listar caixas',
    description: 'Lista as caixas de uma mudança (sem itens; use get_box para detalhes).',
    input: schemas.list_boxes,
    annotations: read,
    result: 'json',
    run: (port, ctx, input) => port.listBoxes(ctx, input),
  }),
  define({
    name: 'get_box',
    title: 'Ver caixa',
    description: 'Detalha uma caixa com seus itens e as fotos (da caixa e de cada item).',
    input: schemas.get_box,
    annotations: read,
    result: 'json',
    run: (port, ctx, input) => port.getBox(ctx, input),
  }),
  define({
    name: 'create_box',
    title: 'Criar caixa',
    description: 'Cria a próxima caixa da mudança (código sequencial CX-NNN gerado pelo servidor).',
    input: schemas.create_box,
    annotations: {},
    result: 'json',
    run: (port, ctx, input) => port.createBox(ctx, input),
  }),
  define({
    name: 'update_box',
    title: 'Editar caixa',
    description: 'Altera categoria e/ou dimensões de uma caixa.',
    input: schemas.update_box,
    annotations: { idempotentHint: true },
    result: 'json',
    run: (port, ctx, input) => port.updateBox(ctx, input),
  }),
  define({
    name: 'add_item',
    title: 'Adicionar item',
    description:
      'Adiciona um item à caixa. Se já existir item com o mesmo nome (ignorando maiúsculas/acentos), soma a quantidade.',
    input: schemas.add_item,
    annotations: {},
    result: 'json',
    run: (port, ctx, input) => port.addItem(ctx, input),
  }),
  define({
    name: 'update_item',
    title: 'Editar item',
    description: 'Altera nome, quantidade ou descrição de um item.',
    input: schemas.update_item,
    annotations: { idempotentHint: true },
    result: 'json',
    run: (port, ctx, input) => port.updateItem(ctx, input),
  }),
  define({
    name: 'remove_item',
    title: 'Remover item',
    description: 'Remove um item da caixa, incluindo as fotos dele.',
    input: schemas.remove_item,
    annotations: { destructiveHint: true },
    result: 'json',
    run: (port, ctx, input) => port.removeItem(ctx, input),
  }),
  define({
    name: 'list_photos',
    title: 'Listar fotos',
    description:
      'Lista fotos da mudança (filtros opcionais por caixa, item e sem descrição), cada uma com URL temporária para visualizar a imagem.',
    input: schemas.list_photos,
    annotations: read,
    result: 'json',
    run: (port, ctx, input) => port.listPhotos(ctx, input),
  }),
  define({
    name: 'get_photo_image',
    title: 'Ver foto',
    description: 'Devolve a imagem de uma foto (bloco de imagem), para quem não consegue abrir a URL.',
    input: schemas.get_photo_image,
    annotations: read,
    result: 'image',
    run: (port, ctx, input) => port.getPhotoImage(ctx, input),
  }),
  define({
    name: 'set_photo_description',
    title: 'Descrever foto',
    description: 'Grava a descrição de uma foto, marcando describedBy = ai.',
    input: schemas.set_photo_description,
    annotations: { idempotentHint: true },
    result: 'json',
    run: (port, ctx, input) => port.setPhotoDescription(ctx, input),
  }),
  define({
    name: 'upload_photo',
    title: 'Enviar foto',
    description: 'Envia uma foto (base64) para a caixa ou para um item da caixa.',
    input: schemas.upload_photo,
    annotations: {},
    result: 'json',
    run: (port, ctx, input) => port.uploadPhoto(ctx, input),
  }),
] as const;

export type AnyAppTool = (typeof appTools)[number];
