import type ToolsTranslation from './base';

const pt: ToolsTranslation = {
  link: 'Ver ferramentas',
  title: 'Referência de ferramentas',
  subtitle: 'Para MCP, WebMCP e chat',
  search: 'Buscar ferramenta',
  placeholder: 'Nome ou título…',
  index: 'Domínios',
  empty: 'Nenhuma ferramenta encontrada.',
  clear: 'Limpar busca',
  fields: 'Campos de entrada',
  domains: {
    move: { title: 'Mudança', summary: 'Dados, endereços e participantes' },
    boxes: { title: 'Caixas', summary: 'Itens, fotos, áudios e revisão' },
    home: { title: 'Novo lar', summary: 'Planta, móveis, modelos 3D e materiais' },
    truck: { title: 'Transporte', summary: 'Veículo e plano de carga' },
    chat: { title: 'Chat', summary: 'Só no assistente, fora do MCP e do WebMCP' },
  },
  countLabel: 'Ferramentas',
  access: { read: 'Leitura', write: 'Grava', remove: 'Remove' },
  technical: 'Instruções enviadas à IA (em inglês)',
  labels: {
    move_list: { title: 'Listar mudanças', summary: 'Mostra as mudanças de que você participa.' },
    move_upsert: {
      title: 'Criar ou editar mudança',
      summary: 'Cria uma mudança (com nome) ou altera os dados de uma existente.',
    },
    move_get: {
      title: 'Ver mudança',
      summary: 'Datas, endereços, participantes e totais de caixas, itens e mídias.',
    },
    boxes_search: {
      title: 'Buscar itens guardados',
      summary: 'Acha onde algo está pelo sentido: itens, fotos, textos lidos e áudios.',
    },
    boxes_list_boxes: {
      title: 'Listar caixas',
      summary: 'Lista as caixas da mudança, sem os itens.',
    },
    boxes_get_box: {
      title: 'Ver caixa',
      summary: 'Itens, fotos, caixas internas e colaboradores de uma caixa.',
    },
    boxes_create_box: {
      title: 'Criar caixa',
      summary: 'Cria a próxima caixa com código automático (CX, CR ou CI).',
    },
    boxes_update_box: {
      title: 'Editar caixa',
      summary: 'Muda nome, categoria, medidas, destino, frágil e transporte.',
    },
    boxes_change_box_code: {
      title: 'Trocar o prefixo da caixa',
      summary: 'Passa a caixa para CX, CR ou CI e leva itens, fotos e áudios.',
    },
    boxes_upsert_item: {
      title: 'Criar ou editar item',
      summary: 'Adiciona um item (ou soma à quantidade) ou altera um existente.',
    },
    boxes_remove_item: {
      title: 'Remover item',
      summary: 'Tira o item da caixa; o histórico é preservado.',
    },
    boxes_list_media: {
      title: 'Listar fotos e áudios',
      summary: 'Filtra por caixa, item ou pelo que ainda falta descrever.',
    },
    boxes_get_media: {
      title: 'Abrir foto ou áudio',
      summary: 'Dados e link temporário; se pedir, também o conteúdo.',
    },
    boxes_set_media_text: {
      title: 'Salvar texto da mídia',
      summary: 'Grava a descrição da foto, o texto lido (OCR) ou a transcrição do áudio.',
    },
    boxes_list_pending_media: {
      title: 'Listar mídias sem texto',
      summary: 'Fotos e áudios que faltam descrever, ler ou transcrever.',
    },
    boxes_list_pending_review: {
      title: 'Próxima caixa a revisar',
      summary: 'Traz uma caixa por vez, com itens e mídias, e avisa se há outra.',
    },
    boxes_mark_reviewed: {
      title: 'Concluir revisão da caixa',
      summary: 'Grava os itens revisados e marca a caixa como revisada de uma vez.',
    },
    boxes_upload_photo: {
      title: 'Enviar foto',
      summary: 'Anexa uma foto a uma caixa ou a um item.',
    },
    home_get_plan: { title: 'Ver planta', summary: 'Resumo dos cômodos e móveis do Novo lar.' },
    home_search_furniture: {
      title: 'Buscar móveis',
      summary: 'Por nome, tipo, cômodo, transporte, modelo ou tamanho.',
    },
    home_upsert_room: {
      title: 'Criar ou editar cômodo',
      summary: 'Adiciona um cômodo retangular ou altera um existente, em metros.',
    },
    home_upsert_furniture: {
      title: 'Criar ou editar móvel',
      summary: 'Cria um móvel com nome e medidas ou altera um existente.',
    },
    home_remove_furniture: {
      title: 'Remover móvel',
      summary: 'Tira o móvel da planta; o histórico é preservado.',
    },
    home_list_materials: {
      title: 'Listar materiais',
      summary: 'Catálogo de acabamentos, com filtro por categoria.',
    },
    home_get_material: {
      title: 'Ver material',
      summary: 'Parâmetros físicos e texturas de um material.',
    },
    home_list_models: {
      title: 'Listar modelos 3D',
      summary: 'Modelos do app e da mudança, com as medidas padrão.',
    },
    home_upsert_model: {
      title: 'Criar ou editar modelo 3D',
      summary: 'Cria ou substitui um modelo da mudança; os do app não mudam.',
    },
    truck_get_plan: {
      title: 'Ver carga do veículo',
      summary: 'Configuração do veículo e o último plano de carga.',
    },
    truck_update_config: {
      title: 'Configurar veículo',
      summary: 'Muda o veículo, a área de carga e o tamanho padrão das caixas.',
    },
    tools_enable_domains: {
      title: 'Ativar domínios de ferramentas',
      summary: 'O chat liga só os domínios de que precisa em cada conversa.',
    },
    ui_show: {
      title: 'Mostrar na resposta',
      summary: 'Exibe fotos, áudios e links de caixas como evidência na conversa.',
    },
  },
  back: 'Assistente',
  noInput: 'Esta ferramenta não recebe campos de entrada.',
  example: 'Exemplo de entrada',
  copy: 'Copiar JSON',
  copied: 'Copiado!',
  copyFailed: 'Não foi possível copiar. Selecione o JSON e copie manualmente.',
  attributes: {
    attribute: 'Atributo',
    type: 'Tipo',
    required: 'Obrigatório',
    description: 'Descrição',
    yes: 'Sim',
    no: 'Não',
  },
};

export default pt;
